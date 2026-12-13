const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  clipboard,
  desktopCapturer,
  dialog,
  globalShortcut,
  ipcMain,
  nativeImage,
  powerMonitor,
  safeStorage,
  screen,
  session,
  shell,
} = require('electron');
const { spawn } = require('child_process');
const crypto = require('crypto');
const dotenv = require('dotenv');
const fs = require('fs');
const http = require('http');
const https = require('https');
const os = require('os');
const path = require('path');

function loadDesktopEnv() {
  const candidates = [];
  try {
    candidates.push(path.join(app.getPath('userData'), '.env'));
  } catch {
    // app not ready yet
  }
  try {
    candidates.push(path.join(path.dirname(process.execPath), '.env'));
  } catch {
    // ignore
  }
  candidates.push(path.join(__dirname, '..', '.env'));
  for (const envPath of candidates) {
    try {
      if (fs.existsSync(envPath)) {
        dotenv.config({ path: envPath, override: false });
      }
    } catch {
      // ignore invalid .env
    }
  }
}

loadDesktopEnv();

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash-lite';
const GEMINI_MODEL_CHAIN = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
  'gemini-3-flash-preview',
];
const VALID_GEMINI_MODELS = new Set([
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
  'gemini-3-flash-preview',
]);

function normalizeGeminiModel(rawModel) {
  const clean = String(rawModel || '').trim();
  if (!clean) return DEFAULT_GEMINI_MODEL;
  return VALID_GEMINI_MODELS.has(clean) ? clean : DEFAULT_GEMINI_MODEL;
}
const AI_TONES = {
  Amable: 'cálida y cercana',
  Divertida: 'bromista y entretenida',
  Profesional: 'formal y precisa',
  Directa: 'breve y al grano',
  Chilena: 'informal, con modismos chilenos suaves',
};

let cachedUserSecrets = null;

function getPersistentGeminiConfigPath() {
  try {
    const appData = app.getPath('appData');
    if (appData) return path.join(appData, 'AENZORIA', 'config.json');
  } catch {
    // app not ready yet
  }
  try {
    return path.join(app.getPath('userData'), 'config.json');
  } catch {
    return path.join(os.homedir(), 'AppData', 'Roaming', 'AENZORIA', 'config.json');
  }
}

function getSecretsFilePath() {
  try {
    return path.join(app.getPath('userData'), 'aenzoria-secrets.json');
  } catch {
    return path.join(os.homedir(), '.aenzoria-secrets.json');
  }
}

function extractKeyFromParsedConfig(raw) {
  let apiKey = '';
  let model = '';
  let googleClientId = '';
  if (!raw || typeof raw !== 'object') return { apiKey, model, googleClientId };
  if (raw.model) {
    model = normalizeGeminiModel(raw.model);
  } else if (raw.geminiModel) {
    model = normalizeGeminiModel(raw.geminiModel);
  }
  if (typeof raw.googleClientId === 'string') {
    googleClientId = raw.googleClientId.trim();
  }
  const enc = raw.geminiEncryptedKeyBase64 || raw.encryptedKeyBase64;
  if (typeof enc === 'string' && enc) {
    try {
      if (safeStorage && safeStorage.isEncryptionAvailable()) {
        apiKey = safeStorage.decryptString(Buffer.from(enc, 'base64')).trim();
      }
    } catch {
      // fallback to plain key below
    }
  }
  if (!apiKey) {
    const plain = raw.geminiApiKey || raw.plainKey || raw.apiKey;
    if (typeof plain === 'string') {
      apiKey = plain.trim();
    }
  }
  return { apiKey, model, googleClientId };
}

function loadUserSecrets() {
  if (cachedUserSecrets) return cachedUserSecrets;
  const result = { apiKey: '', model: DEFAULT_GEMINI_MODEL, googleClientId: '' };
  const candidates = [getPersistentGeminiConfigPath(), getSecretsFilePath()];
  for (const filePath of candidates) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      const parsed = extractKeyFromParsedConfig(raw);
      if (parsed.model && result.model === DEFAULT_GEMINI_MODEL) {
        result.model = parsed.model;
      }
      if (parsed.googleClientId && !result.googleClientId) {
        result.googleClientId = parsed.googleClientId;
      }
      if (parsed.apiKey) {
        result.apiKey = parsed.apiKey;
        if (parsed.model) result.model = parsed.model;
        if (parsed.googleClientId) result.googleClientId = parsed.googleClientId;
        break;
      }
    } catch {
      // ignore corrupt file
    }
  }
  cachedUserSecrets = result;
  if (result.apiKey) {
    process.env.GEMINI_API_KEY = result.apiKey;
  }
  return result;
}

function saveUserSecrets({ apiKey, model, googleClientId }) {
  const current = loadUserSecrets();
  const nextModel = model
    ? normalizeGeminiModel(model)
    : current.model || DEFAULT_GEMINI_MODEL;
  const nextKey = typeof apiKey === 'string' ? apiKey.trim() : current.apiKey;
  const nextGoogleClientId =
    typeof googleClientId === 'string'
      ? googleClientId.trim()
      : current.googleClientId || '';
  const filePath = getPersistentGeminiConfigPath();

  let existing = {};
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        existing = parsed;
      }
    }
  } catch {
    existing = {};
  }

  delete existing.geminiEncryptedKeyBase64;
  delete existing.geminiApiKey;
  existing.geminiModel = nextModel;
  existing.model = nextModel;
  if (nextGoogleClientId) {
    existing.googleClientId = nextGoogleClientId;
  } else {
    delete existing.googleClientId;
  }
  existing.updatedAt = new Date().toISOString();

  if (nextKey) {
    let encryptedSaved = false;
    try {
      if (safeStorage && safeStorage.isEncryptionAvailable()) {
        existing.geminiEncryptedKeyBase64 = safeStorage.encryptString(nextKey).toString('base64');
        encryptedSaved = true;
      }
    } catch {
      encryptedSaved = false;
    }
    if (!encryptedSaved) {
      existing.geminiApiKey = nextKey;
    }
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), {
    encoding: 'utf-8',
    mode: 0o600,
  });

  cachedUserSecrets = { apiKey: nextKey, model: nextModel, googleClientId: nextGoogleClientId };
  if (nextKey) {
    process.env.GEMINI_API_KEY = nextKey;
  } else {
    delete process.env.GEMINI_API_KEY;
  }
  return cachedUserSecrets;
}

function clearUserGeminiKey() {
  const current = loadUserSecrets();
  for (const filePath of [getPersistentGeminiConfigPath(), getSecretsFilePath()]) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (raw && typeof raw === 'object') {
        delete raw.geminiApiKey;
        delete raw.geminiEncryptedKeyBase64;
        delete raw.plainKey;
        delete raw.encryptedKeyBase64;
        raw.geminiModel = current.model || DEFAULT_GEMINI_MODEL;
        raw.updatedAt = new Date().toISOString();
        fs.writeFileSync(filePath, JSON.stringify(raw, null, 2), 'utf-8');
      }
    } catch {
      // ignore
    }
  }
  cachedUserSecrets = { apiKey: '', model: current.model || DEFAULT_GEMINI_MODEL };
  delete process.env.GEMINI_API_KEY;
  loadDesktopEnv();
}

function maskApiKey(key) {
  const clean = String(key || '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return '••••••••';
  return `${clean.slice(0, 4)}••••••••${clean.slice(-4)}`;
}

function getGeminiApiKey() {
  const secrets = loadUserSecrets();
  if (secrets.apiKey) {
    process.env.GEMINI_API_KEY = secrets.apiKey;
    return secrets.apiKey;
  }
  loadDesktopEnv();
  return String(process.env.GEMINI_API_KEY || '').trim();
}

function getPreferredGeminiModel() {
  const secrets = loadUserSecrets();
  return normalizeGeminiModel(secrets.model);
}

function buildGeminiModelChain(ThinkingLevel, hasAttachment, requestedModel) {
  const primary = requestedModel
    ? normalizeGeminiModel(requestedModel)
    : getPreferredGeminiModel();
  const candidates = hasAttachment
    ? [primary, DEFAULT_GEMINI_MODEL, 'gemini-2.5-pro', 'gemini-3-flash-preview']
    : [primary, DEFAULT_GEMINI_MODEL, 'gemini-3-flash-preview', 'gemini-2.5-pro'];
  const seen = new Set();
  const chain = [];
  for (const m of candidates) {
    if (!m || seen.has(m)) continue;
    seen.add(m);
    const supportsThinkingLevel = /^gemini-[34]/i.test(m);
    chain.push({
      model: m,
      thinkingLevel: supportsThinkingLevel ? ThinkingLevel.LOW : null,
    });
  }
  return chain;
}

function getAiErrorStatus(err) {
  if (!err || typeof err !== 'object') return undefined;
  if (typeof err.status === 'number') return err.status;
  if (typeof err.code === 'number') return err.code;
  const msg = typeof err.message === 'string' ? err.message : '';
  const m = msg.match(/"code"\s*:\s*(\d{3})/);
  return m ? Number(m[1]) : undefined;
}

function isTransientAiError(err) {
  const status = getAiErrorStatus(err);
  if ([429, 500, 502, 503, 504].includes(status)) return true;
  const msg = err instanceof Error ? err.message : String(err || '');
  return /UNAVAILABLE|high demand|RESOURCE_EXHAUSTED|timeout|ECONNRESET|ETIMEDOUT/i.test(msg);
}

function formatFriendlyAiError(err) {
  const status = getAiErrorStatus(err);
  if (status === 400 || status === 401 || status === 403) {
    return {
      statusCode: status,
      error: 'API Key inválida o sin permisos. Configúrala y pruébala en Settings > Ask AENZORIA.',
    };
  }
  if (status === 429) {
    return {
      statusCode: 429,
      error: 'Se alcanzó temporalmente el límite de consultas de Gemini. Intenta en unos segundos.',
    };
  }
  if (status === 503 || isTransientAiError(err)) {
    return {
      statusCode: 503,
      error: 'Gemini está experimentando alta demanda temporal. Intenta de nuevo en unos segundos.',
    };
  }
  return {
    statusCode: 502,
    error: err instanceof Error ? err.message : 'Error al consultar Gemini.',
  };
}

async function validateGeminiApiKey(candidateKey, candidateModel) {
  const key = String(candidateKey || '').trim() || getGeminiApiKey();
  const model = candidateModel
    ? normalizeGeminiModel(candidateModel)
    : getPreferredGeminiModel();
  if (!key) {
    return { ok: false, connected: false, error: 'Ingresa una API Key de Gemini.' };
  }
  try {
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    const response = await ai.models.generateContent({
      model,
      contents: 'Responde únicamente: OK',
    });
    const replyText = String(response?.text || '').trim();
    const saved = saveUserSecrets({ apiKey: key, model });
    return {
      ok: true,
      connected: true,
      model: saved.model,
      maskedKey: maskApiKey(saved.apiKey),
      sample: replyText || 'OK',
    };
  } catch (err) {
    const formatted = formatFriendlyAiError(err);
    return {
      ok: false,
      connected: false,
      error: formatted.error || 'No se pudo validar la API Key con Gemini.',
    };
  }
}

async function generateGeminiWithRetry(request) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY no configurada. Agrégala en Settings > Ask AENZORIA.');
    err.status = 503;
    throw err;
  }
  const { GoogleGenAI, ThinkingLevel } = await import('@google/genai');
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  const modelChain = buildGeminiModelChain(ThinkingLevel, Boolean(request.hasAttachment));
  let lastErr;
  for (const entry of modelChain) {
    try {
      const cfg = { ...(request.config || {}) };
      if (entry.thinkingLevel) {
        cfg.thinkingConfig = { thinkingLevel: entry.thinkingLevel };
      }
      return await ai.models.generateContent({
        model: entry.model,
        contents: request.contents,
        config: cfg,
      });
    } catch (err) {
      lastErr = err;
      if (!isTransientAiError(err)) throw err;
    }
  }
  throw lastErr;
}

function buildDesktopChatRequest(payload) {
  const {
    history = [],
    message = '',
    tone = 'Amable',
    name = 'AENZORIA',
    extra = '',
    contextNote = '',
    attachment = null,
  } = payload || {};

  const cleanMessage = String(message || '').trim();
  const toneDesc = AI_TONES[tone] || AI_TONES.Amable;
  const langRule =
    tone === 'Chilena'
      ? 'Responde en español de Chile'
      : 'Responde en español claro, natural y preciso';
  const ctxRule = contextNote
    ? ` Contexto actual del usuario: ${String(contextNote).trim()}.`
    : '';
  const systemInstruction = `Eres ${name || 'AENZORIA'}, una asistente femenina inteligente, cálida y resolutiva en Windows 11, integrada en una cápsula estilo Dynamic Island. ${langRule}, con personalidad ${toneDesc}. Habla como una persona cercana y natural: directa, amigable, clara y sin respuestas robóticas ni excusas innecesarias.

Tienes control real y completo del PC Windows 11 mediante tus herramientas:
- open_app: abre o enfoca cualquier aplicación, juego, acceso directo o app de Microsoft Store (Spotify, Word, Excel, PowerPoint, Chrome, Edge, VS Code, Discord, Steam, Calculadora, Explorador, Terminal, ejecutables .exe).
- close_app: lista los programas/ventanas abiertas actualmente y permite enfocar, cambiar de ventana, minimizar, maximizar o cerrar aplicaciones.
- search_and_open_file: busca archivos por nombre o extensión en todo el usuario y discos locales, abre archivos/carpetas (Escritorio, Descargas, Documentos, Imágenes, Música, Videos), lista contenido de carpetas, crea carpetas nuevas, lee archivos de texto/código o mueve/renombra archivos.
- system_setting: controla el hardware y ajustes reales de Windows 11: volumen (0-100 / silencio), brillo de pantalla (0-100), Wi-Fi (ON/OFF), Bluetooth (ON/OFF), Modo No Molestar, Luz Nocturna, bloquear pantalla, suspender el PC y consultar CPU/RAM/disco/batería.
- media_control: controla Spotify, Chrome o Windows Media SMTC (play, pausa, siguiente, anterior, subir/bajar/poner volumen, silenciar, buscar y reproducir música en Spotify o YouTube).
- read_screen: toma una captura real de la pantalla actual del usuario para ver lo que tiene abierto y ayudarle con lo que aparece en pantalla.
- clipboard_action: lee o escribe texto en el portapapeles de Windows.
- open_url: abre sitios web o realiza búsquedas en Google o YouTube en Chrome o en el navegador predeterminado.
- manage_todo_and_calendar: agrega o completa tareas en To-do, agenda eventos en Today, inicia Pomodoro o navega entre pestañas del notch.
- request_destructive_action: ÚNICAMENTE úsala antes de enviar un archivo a la Papelera de reciclaje (delete_file), apagar (shutdown_pc) o reiniciar (restart_pc) el PC; esto mostrará una confirmación rápida en pantalla.

Reglas clave:
1. Cuando el usuario te pida cualquier acción en el PC o en AENZORIA (por texto o por voz), EJECUTA la herramienta real de inmediato sin excusas ni rodeos.
2. Si pregunta por algo que está viendo ("mira mi pantalla", "qué ves", "ayúdame con esto"), usa read_screen primero. Si adjunta o pega una imagen, analízala directamente con detalle.
3. Mantén el hilo de la conversación recordando los mensajes recientes. Confirma de forma breve y humana lo que hiciste; si una herramienta falla, explica el motivo real con honestidad.${ctxRule} ${extra || ''}`.trim();

  const contents = [];
  if (Array.isArray(history)) {
    for (const item of history.slice(-10)) {
      if (!item || typeof item.text !== 'string') continue;
      const cleanHist = item.text.trim();
      if (!cleanHist) continue;
      const role = item.role === 'assistant' ? 'model' : 'user';
      if (contents.length === 0 && role === 'model') continue;
      const prev = contents[contents.length - 1];
      if (prev && prev.role === role) {
        prev.parts.push({ text: cleanHist });
      } else {
        contents.push({ role, parts: [{ text: cleanHist }] });
      }
    }
  }

  const lastParts = [];
  let finalPrompt = cleanMessage;
  if (attachment && attachment.text) {
    finalPrompt = `${cleanMessage || 'Analiza este archivo adjunto:'}\n\n[Archivo adjunto: ${attachment.filename || 'archivo'}]\n${String(attachment.text).slice(0, 30000)}`;
  }
  if (finalPrompt) {
    lastParts.push({ text: finalPrompt });
  }
  if (attachment && attachment.imageData && attachment.mimeType) {
    lastParts.push({
      inlineData: {
        mimeType: String(attachment.mimeType),
        data: String(attachment.imageData),
      },
    });
  }
  if (lastParts.length === 0) {
    lastParts.push({ text: 'Analiza este contenido.' });
  }

  const prevLast = contents[contents.length - 1];
  if (prevLast && prevLast.role === 'user') {
    prevLast.parts.push(...lastParts);
  } else {
    contents.push({ role: 'user', parts: lastParts });
  }

  return {
    empty: !cleanMessage && !attachment,
    contents,
    systemInstruction,
  };
}

// Ultra-low CPU & RAM Chromium configuration for persistent Windows notch widget
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=96 --optimize-for-size');
app.commandLine.appendSwitch('enable-features', 'QuickIntensiveWakeUpThrottlingAfterLoading');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let mainWindow = null;
let tray = null;
let bridgeProc = null;
let bridgeBuffer = '';
let isQuitting = false;
let bridgeRestartTimer = null;
let bridgeRestartAttempts = 0;
let lastBridgeStartAt = 0;
const desktopArtworkCache = new Map();
const desktopLyricsCache = new Map();
let lastBridgeSmtcAt = 0;
let lastSmtcSnapshot = null;
let smtcEmitSeq = 0;
let preferredSmtcAppId = '';
let directSmtcPollInFlight = false;
let lastBridgeAudioAt = 0;
let lastAudioSnapshot = null;
let directAudioPollInFlight = false;
let lastBridgePowerAt = 0;
let directBatteryPollInFlight = false;
let lastPowerAcOverride = null;
let lastPowerAcOverrideAt = 0;
let directHardwareTimer = null;
let telemetryTimer = null;
let unifiedTelemetryPollInFlight = false;
const CLOSED_HIT_WIDTH = 180;
const CLOSED_HIT_HEIGHT = 30;
const OPEN_HIT_WIDTH = 410;
const OPEN_HIT_HEIGHT = 205;
const HOVER_OPEN_DWELL_MS = 140;
const HOVER_CLOSE_DELAY_MS = 220;
const OPEN_SAFETY_MARGIN_PX = 18;
const HIT_TEST_INTERVAL_MS = 60;

let lastNotchMode = 'compact';
let lastCompactOptions = {
  width: 200,
  height: CLOSED_HIT_HEIGHT,
  cardWidth: CLOSED_HIT_WIDTH,
  cardHeight: CLOSED_HIT_HEIGHT,
  pos: 'Centro',
  style: 'Classic',
  offsetY: 0,
  openMode: 'Hover',
  autoClose: true,
};
let lastExpandedOptions = {
  width: OPEN_HIT_WIDTH,
  height: OPEN_HIT_HEIGHT,
  cardWidth: OPEN_HIT_WIDTH,
  cardHeight: OPEN_HIT_HEIGHT,
  pos: 'Centro',
  style: 'Classic',
  offsetY: 0,
  openMode: 'Hover',
  autoClose: true,
};
let lastNotchOptions = { ...lastCompactOptions };
let isNotchExpanded = false;
let isNotchPinned = false;
let isRendererInputFocused = false;
let forceCollapseBoundsTimer = null;
let collapsingUntilMs = 0;
let suppressNextBlurCollapseUntil = 0;
let suppressAutoExpandUntilMs = 0;
let lastForegroundHwnd = '';
let lastForegroundProc = '';
let prevChromeFocused = false;
let lastCardRect = null;
let cursorTrackTimer = null;
let lastCursorPt = { x: -1, y: -1 };
let lastHardwareSnapshot = null;
let lastTimeConfig = null;
let lastIgnoreMouse = true;
let lastIgnoreForward = true;
let lastWindowFocusable = false;
let nusaHitTestTimer = null;
let hitEnterSinceMs = 0;
let hitOutsideSinceMs = 0;
let expandedAtMs = 0;
let touchActiveUntil = 0;
const activeLoopbackServers = new Map();

function isTouchActive() {
  return Date.now() < touchActiveUntil;
}

function isWindowsTouchKeyboardProc(procName = '') {
  const p = String(procName || '').toLowerCase();
  return (
    p.includes('textinputhost') ||
    p.includes('tabtip') ||
    p.includes('ctfmon') ||
    p.includes('touchkeyboard')
  );
}

function shouldAllowCompactDirectTouch() {
  return false;
}

function applyIgnoreMouse(ignore, forward = true, force = false) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const nextIgnore = Boolean(ignore);
  const nextForward = Boolean(forward);
  if (
    !force &&
    nextIgnore === lastIgnoreMouse &&
    (!nextIgnore || nextForward === lastIgnoreForward)
  ) {
    return;
  }
  lastIgnoreMouse = nextIgnore;
  lastIgnoreForward = nextForward;
  try {
    if (nextIgnore) {
      mainWindow.setIgnoreMouseEvents(true, { forward: nextForward });
    } else {
      mainWindow.setIgnoreMouseEvents(false);
    }
  } catch {
    // ignore
  }
}

function getNotchHitRect(forExpanded = isNotchExpanded) {
  const opts = forExpanded ? lastExpandedOptions : lastCompactOptions;
  const display = getTargetDisplay(opts?.monitor ?? lastNotchOptions?.monitor ?? 0);
  const workArea = display.workArea;

  if (!forExpanded && lastNotchOptions?.hapticMenu && mainWindow && !mainWindow.isDestroyed()) {
    return mainWindow.getBounds();
  }

  const isClassicAttached =
    (opts?.style || lastNotchOptions?.style || 'Classic') === 'Classic' &&
    (Number(opts?.offsetY ?? lastNotchOptions?.offsetY) || 0) === 0;
  const earPad = isClassicAttached ? (forExpanded ? 36 : 20) : 0;

  const width = forExpanded
    ? Math.min(
        Math.max(
          OPEN_HIT_WIDTH,
          Math.round(
            Number(opts?.cardWidth) ||
              (Number(opts?.width) ? Number(opts.width) - earPad : OPEN_HIT_WIDTH)
          )
        ),
        workArea.width
      )
    : Math.min(
        Math.max(
          116,
          Math.round(
            Number(opts?.cardWidth) ||
              (Number(opts?.width) ? Number(opts.width) - earPad : CLOSED_HIT_WIDTH)
          )
        ),
        workArea.width
      );

  const height = forExpanded
    ? Math.min(
        Math.max(
          OPEN_HIT_HEIGHT,
          Math.round(Number(opts?.cardHeight) || Number(opts?.height) || OPEN_HIT_HEIGHT)
        ),
        workArea.height
      )
    : Math.min(
        Math.max(
          28,
          Math.round(
            !lastNotchOptions?.hud
              ? Number(opts?.cardHeight) || Number(opts?.height) || CLOSED_HIT_HEIGHT
              : CLOSED_HIT_HEIGHT
          )
        ),
        workArea.height
      );

  const pos = opts?.pos || lastNotchOptions?.pos || 'Centro';
  let x = workArea.x + Math.round((workArea.width - width) / 2);
  if (pos === 'Izquierda') {
    x = workArea.x + Math.round(earPad / 2);
  } else if (pos === 'Derecha') {
    x = workArea.x + workArea.width - width - Math.round(earPad / 2);
  }

  const offsetY = Math.max(
    0,
    Math.min(48, Math.round(Number(opts?.offsetY ?? lastNotchOptions?.offsetY) || 0))
  );
  const topPad = isClassicAttached
    ? 0
    : forExpanded
    ? 8
    : (opts?.style || lastNotchOptions?.style) === 'Floating'
    ? 6
    : 0;
  const maxY = workArea.y + Math.max(0, workArea.height - height);
  const y = Math.min(maxY, workArea.y + offsetY + topPad);

  return { x, y, width, height };
}

function isPointInRect(pt, rect, margin = 0) {
  if (!pt || !rect) return false;
  const m = Math.max(0, Number(margin) || 0);
  return (
    pt.x >= rect.x - m &&
    pt.x <= rect.x + rect.width + m &&
    pt.y >= rect.y - m &&
    pt.y <= rect.y + rect.height + m
  );
}

function isCursorInsideNotchCard(marginPx = isNotchExpanded ? OPEN_SAFETY_MARGIN_PX : 0) {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  try {
    const pt = screen.getCursorScreenPoint();
    const rect = getNotchHitRect(isNotchExpanded);
    return isPointInRect(pt, rect, marginPx);
  } catch {
    return false;
  }
}

function setNotchExpandedFromMain(nextExpanded, reason = 'hit-test', procName = '') {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (lastNotchMode === 'overlay') return;

  if (nextExpanded) {
    if (forceCollapseBoundsTimer) {
      clearTimeout(forceCollapseBoundsTimer);
      forceCollapseBoundsTimer = null;
    }
    const wasExpanded = isNotchExpanded;
    isNotchExpanded = true;
    collapsingUntilMs = 0;
    expandedAtMs = Date.now();
    hitEnterSinceMs = 0;
    hitOutsideSinceMs = 0;
    applyWindowBounds('expanded', lastExpandedOptions);
    applyIgnoreMouse(false);
    if (!wasExpanded) {
      try {
        mainWindow.webContents.send('set-expanded', true);
      } catch {
        // ignore
      }
    }
    return;
  }

  if (isNotchPinned && reason !== 'manual') return;
  const wasExpanded = isNotchExpanded || lastNotchMode === 'expanded';
  isNotchExpanded = false;
  collapsingUntilMs = Date.now() + 340;
  isRendererInputFocused = false;
  hitEnterSinceMs = 0;
  hitOutsideSinceMs = 0;
  suppressAutoExpandUntilMs =
    Date.now() + (reason === 'cursor-outside' ? 280 : 650);

  if (lastWindowFocusable) {
    suppressNextBlurCollapseUntil = Date.now() + 300;
    lastWindowFocusable = false;
    try {
      mainWindow.setFocusable(false);
      mainWindow.setSkipTaskbar(true);
    } catch {
      // ignore
    }
  }

  applyIgnoreMouse(true, true, true);

  if (wasExpanded) {
    try {
      mainWindow.webContents.send('set-expanded', false);
      mainWindow.webContents.send('force-collapse-notch', { reason, procName });
    } catch {
      // ignore
    }
    if (forceCollapseBoundsTimer) {
      clearTimeout(forceCollapseBoundsTimer);
    }
    forceCollapseBoundsTimer = setTimeout(() => {
      forceCollapseBoundsTimer = null;
      if (!isNotchExpanded && lastNotchMode !== 'overlay') {
        applyWindowBounds('compact', lastCompactOptions);
        applyIgnoreMouse(true, true, true);
      }
    }, 300);
  }
}

function collapseNotchFromExternalTrigger(reason = 'blur', procName = '') {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (lastNotchMode === 'overlay') return;
  if (isWindowsTouchKeyboardProc(procName)) return;
  setNotchExpandedFromMain(false, reason, procName);
}

function stopNusaHitTestLoop() {
  hitEnterSinceMs = 0;
  hitOutsideSinceMs = 0;
  if (nusaHitTestTimer) {
    clearInterval(nusaHitTestTimer);
    nusaHitTestTimer = null;
  }
}

function startNusaHitTestLoop() {
  if (nusaHitTestTimer) return;
  nusaHitTestTimer = setInterval(() => {
    if (isQuitting || !mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible()) {
      return;
    }

    if (lastNotchMode === 'overlay') {
      hitEnterSinceMs = 0;
      hitOutsideSinceMs = 0;
      applyIgnoreMouse(false);
      return;
    }

    try {
      const now = Date.now();
      const cursor = screen.getCursorScreenPoint();

      // CERRADO (isExpanded === false): Cápsula Compacta 180x30 centrada arriba (y = 0)
      if (!isNotchExpanded) {
        hitOutsideSinceMs = 0;

        if (lastNotchOptions?.hapticMenu) {
          const menuRect = mainWindow.getBounds();
          const insideMenu = isPointInRect(cursor, menuRect, 4);
          applyIgnoreMouse(!insideMenu, true);
          return;
        }

        const closedRect = getNotchHitRect(false);
        const insideClosed = isPointInRect(cursor, closedRect, 0);
        const fullscreenBlocked = Boolean(lastHardwareSnapshot?.chrome?.fullscreen);
        const clickOnlyMode = (lastCompactOptions?.openMode || lastNotchOptions?.openMode) === 'Click';

        if (insideClosed && !fullscreenBlocked) {
          if (clickOnlyMode) {
            hitEnterSinceMs = 0;
            applyIgnoreMouse(false);
            return;
          }
          if (now < suppressAutoExpandUntilMs) {
            hitEnterSinceMs = 0;
            applyIgnoreMouse(true, true);
            return;
          }
          if (!hitEnterSinceMs) {
            hitEnterSinceMs = now;
          }
          if (now - hitEnterSinceMs >= HOVER_OPEN_DWELL_MS) {
            setNotchExpandedFromMain(true, 'cursor-enter');
          } else {
            // Mientras no supere 140 ms, mantiene click-through para no estorbar Chrome
            applyIgnoreMouse(true, true);
          }
        } else {
          hitEnterSinceMs = 0;
          applyIgnoreMouse(true, true);
        }
        return;
      }

      // ABIERTO (isExpanded === true): Tarjeta Desplegada 410x205 centrada arriba (y = 0) + 18 px margen
      hitEnterSinceMs = 0;
      const openRect = getNotchHitRect(true);
      const insideOpenWithMargin = isPointInRect(cursor, openRect, OPEN_SAFETY_MARGIN_PX);

      if (isNotchPinned) {
        // Fijado con Pin 📌: nunca se cierra solo, pero fuera de la tarjeta deja pasar clics
        hitOutsideSinceMs = 0;
        applyIgnoreMouse(!insideOpenWithMargin, true);
        return;
      }

      if (isTouchActive() || isWindowsTouchKeyboardProc(lastForegroundProc) || isRendererInputFocused) {
        hitOutsideSinceMs = 0;
        if (insideOpenWithMargin) {
          applyIgnoreMouse(false);
        }
        return;
      }

      if (insideOpenWithMargin) {
        hitOutsideSinceMs = 0;
        applyIgnoreMouse(false);
      } else {
        if (!hitOutsideSinceMs) {
          hitOutsideSinceMs = now;
        }
        // Fuera del rectángulo abierto durante más de 220 ms -> pasa a click-through y cierra
        applyIgnoreMouse(true, true);
        if (
          now - hitOutsideSinceMs >= HOVER_CLOSE_DELAY_MS &&
          now - expandedAtMs >= 160 &&
          (lastExpandedOptions?.autoClose ?? lastNotchOptions?.autoClose) !== false
        ) {
          setNotchExpandedFromMain(false, 'cursor-outside', 'cursor');
        }
      }
    } catch {
      // ignore transient screen cursor read errors
    }
  }, HIT_TEST_INTERVAL_MS);
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.showInactive();
      mainWindow.webContents.send('app:global-action', { type: 'toggle-notch' });
    }
  });
}

function resolveAssetPath(...segments) {
  const candidates = [
    path.join(__dirname, '..', 'dist', ...segments),
    path.join(__dirname, '..', 'public', ...segments),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[1];
}

function getOrderedDisplays() {
  const primary = screen.getPrimaryDisplay();
  const others = screen
    .getAllDisplays()
    .filter((d) => d.id !== primary.id)
    .sort((a, b) => a.bounds.x - b.bounds.x);
  return [primary, ...others];
}

function getTargetDisplay(monitorIdx = 0) {
  const ordered = getOrderedDisplays();
  if (monitorIdx > 0 && ordered[monitorIdx]) {
    return ordered[monitorIdx];
  }
  return ordered[0] || screen.getPrimaryDisplay();
}

function getDisplaysSnapshot() {
  const primary = screen.getPrimaryDisplay();
  return getOrderedDisplays().map((d, index) => {
    const sf = d.scaleFactor || 1;
    const physicalWidth = Math.round((d.size?.width || d.bounds.width) * sf);
    const physicalHeight = Math.round((d.size?.height || d.bounds.height) * sf);
    const isMain = d.id === primary.id || index === 0;
    return {
      index,
      id: d.id,
      isPrimary: isMain,
      label: isMain
        ? `${physicalWidth} × ${physicalHeight} · Main`
        : `${physicalWidth} × ${physicalHeight} · Display ${index + 1}`,
      physicalWidth,
      physicalHeight,
      logicalWidth: d.bounds.width,
      logicalHeight: d.bounds.height,
      scaleFactor: sf,
      refreshHz: d.displayFrequency || 60,
    };
  });
}

function broadcastDisplays() {
  applyWindowBounds(lastNotchMode, lastNotchOptions);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('display:update', getDisplaysSnapshot());
  }
}

function computeWindowBounds(mode, options = {}) {
  const display = getTargetDisplay(options.monitor || 0);
  const workArea = display.workArea;

  if (mode === 'overlay') {
    return {
      x: workArea.x,
      y: workArea.y,
      width: workArea.width,
      height: workArea.height,
    };
  }

  const isExpandedMode = mode === 'expanded';
  const offsetYVal = Math.max(0, Math.min(48, Math.round(Number(options.offsetY) || 0)));
  const isClassicAttached = (options.style || 'Classic') === 'Classic' && offsetYVal === 0;
  const topPad = isClassicAttached ? 0 : isExpandedMode ? 8 : options.style === 'Floating' ? 6 : 0;
  const width = isExpandedMode
    ? Math.min(Math.max(320, Math.round(options.width || OPEN_HIT_WIDTH)), workArea.width)
    : Math.min(Math.max(116, Math.round(options.width || CLOSED_HIT_WIDTH)), workArea.width);
  const height = isExpandedMode
    ? Math.min(Math.max(200, Math.round((options.height || OPEN_HIT_HEIGHT) + topPad + 2)), workArea.height)
    : Math.min(
        Math.max(
          CLOSED_HIT_HEIGHT,
          Math.round((options.height || CLOSED_HIT_HEIGHT) + topPad + (options.hud || options.hapticMenu ? 2 : 0))
        ),
        workArea.height
      );

  const pos = options.pos || 'Centro';
  let x = workArea.x + Math.round((workArea.width - width) / 2);
  if (pos === 'Izquierda') {
    x = workArea.x;
  } else if (pos === 'Derecha') {
    x = workArea.x + workArea.width - width;
  }

  const offsetY = Math.max(0, Math.min(48, Math.round(Number(options.offsetY) || 0)));
  const maxY = workArea.y + Math.max(0, workArea.height - height);
  const y = Math.min(maxY, workArea.y + offsetY);

  return { x, y, width, height };
}

function applyWindowBounds(mode, options = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  lastNotchMode = mode;
  lastNotchOptions = options;
  const bounds = computeWindowBounds(mode, options);
  const current = mainWindow.getBounds();
  if (
    current.x === bounds.x &&
    current.y === bounds.y &&
    current.width === bounds.width &&
    current.height === bounds.height
  ) {
    return;
  }
  mainWindow.setBounds(bounds, false);
}

// Persistent Event-Driven Windows WinRT / CoreAudio / WMI / Radio Bridge (~0% idle CPU)
function startWindowsBridge() {
  if (process.platform !== 'win32' || bridgeProc || isQuitting) return;
  if (bridgeRestartTimer) {
    clearTimeout(bridgeRestartTimer);
    bridgeRestartTimer = null;
  }
  const rawScriptPath = path.join(__dirname, 'win-bridge.ps1');
  const unpackedScriptPath = rawScriptPath.replace(
    'app.asar',
    'app.asar.unpacked'
  );
  const scriptPath = fs.existsSync(unpackedScriptPath)
    ? unpackedScriptPath
    : rawScriptPath;
  if (!fs.existsSync(scriptPath)) return;

  lastBridgeStartAt = Date.now();
  bridgeProc = spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
    {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    }
  );

  bridgeProc.stdin?.setDefaultEncoding?.('utf8');
  bridgeProc.stderr?.setEncoding?.('utf8');
  bridgeProc.stderr?.on?.('data', (errChunk) => {
    const msg = String(errChunk || '').trim();
    if (msg) console.warn('[win-bridge stderr]', msg.slice(0, 400));
  });
  bridgeProc.stdout.setEncoding('utf8');
  bridgeProc.stdout.on('data', (chunk) => {
    bridgeRestartAttempts = 0;
    bridgeBuffer += chunk;
    let idx = bridgeBuffer.indexOf('\n');
    while (idx !== -1) {
      const line = bridgeBuffer.slice(0, idx).replace(/^\uFEFF/, '').trim();
      bridgeBuffer = bridgeBuffer.slice(idx + 1);
      if (line && mainWindow && !mainWindow.isDestroyed()) {
        try {
          const msg = JSON.parse(line);
          if (msg.type === 'smtc') {
            lastBridgeSmtcAt = Date.now();
            void enrichAndEmitSmtc(msg);
          } else if (msg.type === 'audio') {
            lastBridgeAudioAt = Date.now();
            lastAudioSnapshot = {
              volume: msg.volume,
              muted: Boolean(msg.muted),
              outputName: msg.outputName || '',
              outputs: Array.isArray(msg.outputs) ? msg.outputs : [],
            };
            mainWindow.webContents.send('system:audio-update', lastAudioSnapshot);
            emitUnifiedTelemetry();
          } else if (msg.type === 'system') {
            lastBridgePowerAt = Date.now();
            lastHardwareSnapshot = {
              brightness: msg.brightness,
              wifi: msg.wifi,
              lan: msg.lan,
              bluetooth: msg.bluetooth,
              power: mergePowerWithElectronMonitor(msg.power),
              chrome: msg.chrome,
            };
            mainWindow.webContents.send('system:hardware-update', lastHardwareSnapshot);
            emitUnifiedTelemetry();
          } else if (msg.type === 'brightness') {
            const base = lastHardwareSnapshot || {
              brightness: { supported: true, value: 100 },
              wifi: { enabled: false, connected: false, ssid: '', signal: 0, ip: '', adapterName: 'Wi-Fi', networks: [] },
              bluetooth: { supported: false, enabled: false, devices: [] },
            };
            lastHardwareSnapshot = {
              ...base,
              brightness: msg.brightness || base.brightness,
            };
            mainWindow.webContents.send('system:hardware-update', lastHardwareSnapshot);
            emitUnifiedTelemetry();
          } else if (msg.type === 'chrome') {
            const base = lastHardwareSnapshot || {
              brightness: { supported: false, value: 100 },
              wifi: { enabled: false, connected: false, ssid: '', signal: 0, ip: '', adapterName: 'Wi-Fi', networks: [] },
              bluetooth: { supported: false, enabled: false, devices: [] },
            };
            const nextHwnd = String(msg.fgHwnd || '');
            const nextProc = String(msg.fgProc || '').toLowerCase();
            lastForegroundHwnd = nextHwnd;
            lastForegroundProc = nextProc;
            prevChromeFocused = Boolean(msg.focused);
            lastHardwareSnapshot = {
              ...base,
              chrome: {
                open: Boolean(msg.open),
                focused: Boolean(msg.focused),
                fullscreen: Boolean(msg.fullscreen),
                maximized: Boolean(msg.maximized),
                desktopFocused:
                  typeof msg.desktopFocused === 'boolean' ? msg.desktopFocused : true,
                fgProc: nextProc,
                fgHwnd: nextHwnd,
              },
            };
            mainWindow.webContents.send('system:hardware-update', lastHardwareSnapshot);
          } else if (msg.type === 'mouseClick') {
            if (
              lastNotchMode !== 'overlay' &&
              !isNotchPinned &&
              !isWindowsTouchKeyboardProc(String(msg.fgProc || '')) &&
              (isNotchExpanded || lastNotchMode === 'expanded') &&
              Date.now() - expandedAtMs > 220 &&
              !isCursorInsideNotchCard(2)
            ) {
              collapseNotchFromExternalTrigger('outside-click', String(msg.fgProc || ''));
            } else if (
              lastNotchMode === 'compact' &&
              !isNotchExpanded &&
              !lastNotchOptions?.hapticMenu &&
              !lastHardwareSnapshot?.chrome?.fullscreen &&
              Number(msg.button) === 1 &&
              isCursorInsideNotchCard(0)
            ) {
              touchActiveUntil = Date.now() + 900;
              setNotchExpandedFromMain(true, 'compact-click');
            }
          } else if (msg.type === 'power') {
            lastBridgePowerAt = Date.now();
            const base = lastHardwareSnapshot || {
              brightness: { supported: false, value: 100 },
              wifi: { enabled: false, connected: false, ssid: '', signal: 0, ip: '', adapterName: 'Wi-Fi', networks: [] },
              bluetooth: { supported: false, enabled: false, devices: [] },
            };
            lastHardwareSnapshot = {
              ...base,
              power: mergePowerWithElectronMonitor(msg.power),
            };
            mainWindow.webContents.send('system:hardware-update', lastHardwareSnapshot);
            emitUnifiedTelemetry();
          } else if (msg.type === 'inputHud') {
            mainWindow.webContents.send('system:input-hud', {
              capslock: typeof msg.capslock === 'boolean' ? msg.capslock : undefined,
              inputLang: typeof msg.inputLang === 'string' ? msg.inputLang : undefined,
            });
          } else if (msg.type === 'timeSync') {
            lastTimeConfig = {
              hour12: typeof msg.hour12 === 'boolean' ? msg.hour12 : undefined,
              pattern: typeof msg.pattern === 'string' ? msg.pattern : undefined,
              zeroPad: typeof msg.zeroPad === 'boolean' ? msg.zeroPad : undefined,
              tzOffsetMin: typeof msg.tzOffsetMin === 'number' ? msg.tzOffsetMin : undefined,
            };
            mainWindow.webContents.send('system:time-sync', lastTimeConfig);
          } else if (msg.type === 'rpc' && msg.id) {
            const pending = pendingBridgeRpcs.get(String(msg.id));
            if (pending) {
              pendingBridgeRpcs.delete(String(msg.id));
              clearTimeout(pending.timer);
              pending.resolve({
                ok: Boolean(msg.ok),
                data: msg.data,
                error: msg.error,
              });
            }
          }
        } catch {
          // ignore malformed bridge line
        }
      }
      idx = bridgeBuffer.indexOf('\n');
    }
  });

  bridgeProc.on('exit', () => {
    bridgeProc = null;
    bridgeBuffer = '';
    for (const [id, pending] of pendingBridgeRpcs) {
      clearTimeout(pending.timer);
      pending.resolve({ ok: false, error: 'Puente Windows reiniciándose.' });
      pendingBridgeRpcs.delete(id);
    }
    if (isQuitting) return;
    if (Date.now() - lastBridgeStartAt > 45000) {
      bridgeRestartAttempts = 0;
    } else {
      bridgeRestartAttempts += 1;
    }
    if (bridgeRestartAttempts <= 8) {
      const delayMs = Math.min(12000, 1800 * Math.max(1, bridgeRestartAttempts));
      bridgeRestartTimer = setTimeout(() => {
        bridgeRestartTimer = null;
        startWindowsBridge();
      }, delayMs);
    }
  });
}

const pendingBridgeRpcs = new Map();
const pendingDestructiveActions = new Map();

function sendBridgeCommand(payload) {
  if (process.platform !== 'win32' || isQuitting) return false;
  if (!bridgeProc) startWindowsBridge();
  if (!bridgeProc || !bridgeProc.stdin || !bridgeProc.stdin.writable) return false;
  try {
    bridgeProc.stdin.write(`${JSON.stringify(payload)}\n`);
    return true;
  } catch {
    return false;
  }
}

function sendBridgeRpc(op, rpcArgs = {}, timeoutMs = 6500) {
  if (process.platform !== 'win32' || isQuitting) {
    return Promise.resolve({
      ok: false,
      error: 'Esta función de control del sistema requiere Windows 11.',
    });
  }
  if (!bridgeProc) startWindowsBridge();
  if (!bridgeProc || !bridgeProc.stdin || !bridgeProc.stdin.writable) {
    return Promise.resolve({
      ok: false,
      error: 'El puente de Windows aún no está disponible.',
    });
  }
  const id = `rpc-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (pendingBridgeRpcs.has(id)) {
        pendingBridgeRpcs.delete(id);
        resolve({ ok: false, error: 'Tiempo de espera agotado en Windows.' });
      }
    }, timeoutMs);
    pendingBridgeRpcs.set(id, { resolve, timer });
    try {
      bridgeProc.stdin.write(
        `${JSON.stringify({ cmd: 'rpc', id, op, args: rpcArgs })}\n`
      );
    } catch (err) {
      clearTimeout(timer);
      pendingBridgeRpcs.delete(id);
      resolve({ ok: false, error: err?.message || 'Error escribiendo al puente Windows.' });
    }
  });
}

const ALLOWED_TTS_VOICES = new Set([
  'es-CL-CatalinaNeural',
  'es-MX-DaliaNeural',
  'es-ES-ElviraNeural',
]);

function cleanSpeechTextDesktop(raw) {
  let text = String(raw || '');
  text = text.replace(/```[\s\S]*?```/g, ', te dejé el código listo en el chat. ');
  text = text.replace(/```[\s\S]*$/g, ', te dejé el código listo en el chat. ');
  text = text.replace(/(?:^|\n)\s*\|[^\n]+\|\s*(?:\n\s*\|[^\n]+\|\s*)+/g, ', te dejé la tabla lista en el chat. ');
  text = text.replace(/`([^`]+)`/g, '$1');
  text = text.replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1');
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1');
  text = text.replace(/https?:\/\/\S+/gi, '');
  text = text.replace(/^#{1,6}\s+(.+)$/gm, '$1. ');
  text = text.replace(/^\s*(?:[-*•]|\d+\.)\s+/gm, ', ');
  text = text.replace(/[*_~>|`#]/g, '');
  text = text.replace(/\s*[;:]\s*/g, ', ');
  text = text.replace(/\s*[—–]\s*/g, ', ');
  text = text.replace(/\n+/g, '. ');
  text = text.replace(/\s+/g, ' ').trim();
  text = text.replace(/([.!?])\s*,+/g, '$1').replace(/,\s*([.!?])/g, '$1').replace(/,{2,}/g, ',').replace(/\.{2,}/g, '.');
  return text.replace(/^[,.\s]+/, '').trim().slice(0, 1600);
}

async function synthesizeEdgeTts({ text, voice, rate }) {
  const cleanText = cleanSpeechTextDesktop(text);
  if (!cleanText) {
    return { ok: false, error: 'Texto vacío para síntesis.' };
  }
  const selectedVoice = ALLOWED_TTS_VOICES.has(String(voice || ''))
    ? String(voice)
    : 'es-CL-CatalinaNeural';
  const safeRate = typeof rate === 'string' && /^[+-]\d{1,2}%$/.test(rate) ? rate : '+2%';

  let tts = null;
  try {
    const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
    tts = new MsEdgeTTS({ connectionTimeoutMs: 6000, synthesisTimeoutMs: 12000 });
    await tts.setMetadata(
      selectedVoice,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );
    const { audioStream } = tts.toStream(cleanText, { rate: safeRate });
    const chunks = [];
    for await (const chunk of audioStream) {
      chunks.push(chunk);
    }
    const buf = Buffer.concat(chunks);
    if (!buf.length) {
      return { ok: false, error: 'Audio vacío recibido de Edge TTS.' };
    }
    return {
      ok: true,
      voice: selectedVoice,
      mimeType: 'audio/mpeg',
      audioBase64: buf.toString('base64'),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error en Edge TTS.',
    };
  } finally {
    try {
      tts?.close?.();
    } catch {
      // ignore close error
    }
  }
}

function findChromeExecutable() {
  if (process.platform !== 'win32') return null;
  const candidates = [
    path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  ];
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p)) return p;
    } catch {
      // ignore
    }
  }
  return null;
}

function findStartMenuShortcut(rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return null;
  const dirs = [
    path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
  ].filter((d) => d && fs.existsSync(d));

  const matches = [];
  const walk = (dir, depth) => {
    if (depth > 4 || matches.length > 40) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full, depth + 1);
      } else if (/\.(lnk|url|appref-ms)$/i.test(ent.name)) {
        const base = ent.name.replace(/\.(lnk|url|appref-ms)$/i, '');
        const lowerBase = base.toLowerCase();
        if (lowerBase.includes('uninstall') || lowerBase.includes('desinstalar')) continue;
        let score = 0;
        if (lowerBase === q) score = 100;
        else if (lowerBase.startsWith(q)) score = 75;
        else if (lowerBase.includes(q)) score = 50;
        if (score > 0) {
          matches.push({ name: base, path: full, score });
        }
      }
    }
  };
  for (const d of dirs) walk(d, 0);
  matches.sort((a, b) => b.score - a.score || a.name.length - b.name.length);
  return matches[0] || null;
}

function resolveUserFolderPath(rawFolder) {
  const low = String(rawFolder || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  const folderMap = {
    escritorio: 'desktop',
    desktop: 'desktop',
    descargas: 'downloads',
    downloads: 'downloads',
    documentos: 'documents',
    documents: 'documents',
    imagenes: 'pictures',
    pictures: 'pictures',
    fotos: 'pictures',
    musica: 'music',
    music: 'music',
    videos: 'videos',
    inicio: 'home',
    usuario: 'home',
    home: 'home',
  };
  for (const [k, electronKey] of Object.entries(folderMap)) {
    if (low === k || low.includes(k)) {
      try {
        return { key: electronKey, path: app.getPath(electronKey) };
      } catch {
        // ignore
      }
    }
  }
  return null;
}

function findMatchingUserFiles(query, maxResults = 8) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const roots = ['desktop', 'downloads', 'documents', 'pictures', 'music', 'videos', 'home']
    .map((k) => {
      try {
        return app.getPath(k);
      } catch {
        return '';
      }
    })
    .filter((p, idx, arr) => p && arr.indexOf(p) === idx && fs.existsSync(p));

  const hits = [];
  const seen = new Set();
  let visited = 0;
  const skipDirs = new Set([
    'node_modules',
    '.git',
    '.venv',
    'dist',
    'build',
    '$RECYCLE.BIN',
    'AppData',
  ]);
  const cleanExt = q.startsWith('.') ? q : null;

  const walk = (dir, depth, maxDepth) => {
    if (depth > maxDepth || visited > 4500) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (visited > 4500) break;
      visited += 1;
      if (ent.name.startsWith('.')) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (!skipDirs.has(ent.name)) {
          const lowerDir = ent.name.toLowerCase();
          if (lowerDir === q || lowerDir.includes(q)) {
            if (!seen.has(full)) {
              seen.add(full);
              hits.push({
                name: ent.name,
                path: full,
                isDir: true,
                score: lowerDir === q ? 92 : 60,
                mtimeMs: 0,
              });
            }
          }
          walk(full, depth + 1, maxDepth);
        }
      } else {
        const lowerName = ent.name.toLowerCase();
        const stem = lowerName.replace(/\.[^.]+$/, '');
        let score = 0;
        if (cleanExt) {
          if (lowerName.endsWith(cleanExt)) score = 75;
        } else if (lowerName === q || stem === q) {
          score = 100;
        } else if (lowerName.startsWith(q)) {
          score = 80;
        } else if (lowerName.includes(q)) {
          score = 55;
        }
        if (score > 0 && !seen.has(full)) {
          seen.add(full);
          let mtimeMs = 0;
          try {
            mtimeMs = fs.statSync(full).mtimeMs || 0;
          } catch {
            // ignore
          }
          hits.push({ name: ent.name, path: full, isDir: false, score, mtimeMs });
        }
      }
    }
  };

  for (let i = 0; i < roots.length; i += 1) {
    const isHomeRoot = i === roots.length - 1;
    walk(roots[i], 0, isHomeRoot ? 1 : 4);
  }
  hits.sort((a, b) => b.score - a.score || b.mtimeMs - a.mtimeMs);
  return hits.slice(0, maxResults);
}

function resolveUserTargetPath(rawPathOrAlias) {
  const raw = String(rawPathOrAlias || '').trim();
  if (!raw) return '';
  if (path.isAbsolute(raw)) return raw;
  const parts = raw.split(/[\\/]+/).filter(Boolean);
  if (parts.length > 0) {
    const head = resolveUserFolderPath(parts[0]);
    if (head) {
      return parts.length === 1 ? head.path : path.join(head.path, ...parts.slice(1));
    }
  }
  try {
    return path.join(app.getPath('desktop'), raw);
  } catch {
    return raw;
  }
}

async function executeOpenApp(appName) {
  const raw = String(appName || '').trim();
  const norm = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!norm) return { ok: false, error: 'Nombre de aplicación vacío.' };

  if (process.platform === 'win32' && /^[a-z]:\\/i.test(raw) && fs.existsSync(raw)) {
    const errMsg = await shell.openPath(raw);
    if (!errMsg) {
      return { ok: true, launched: path.basename(raw), method: 'direct-path' };
    }
  }

  const uriAliases = [
    { re: /\bspotify\b/, uri: 'spotify:', label: 'Spotify' },
    { re: /\b(configuracion|ajustes|windows settings|settings)\b/, uri: 'ms-settings:', label: 'Configuración de Windows' },
    { re: /\bwhatsapp\b/, uri: 'whatsapp:', label: 'WhatsApp', searchName: 'WhatsApp' },
    { re: /\bdiscord\b/, uri: 'discord:', label: 'Discord', searchName: 'Discord' },
    { re: /\bsteam\b/, uri: 'steam:', label: 'Steam', searchName: 'Steam' },
    { re: /\b(epic games|epic)\b/, uri: 'com.epicgames.launcher:', label: 'Epic Games', searchName: 'Epic Games Launcher' },
    { re: /\bxbox\b/, uri: 'xbox:', label: 'Xbox', searchName: 'Xbox' },
    { re: /\btelegram\b/, uri: 'tg:', label: 'Telegram', searchName: 'Telegram' },
  ];

  const exeAliases = [
    { re: /\b(word|microsoft word|winword)\b/, exes: ['winword.exe'], label: 'Microsoft Word', shortcut: 'Word' },
    { re: /\b(excel|microsoft excel)\b/, exes: ['excel.exe'], label: 'Microsoft Excel', shortcut: 'Excel' },
    { re: /\b(powerpoint|power point|powerpnt)\b/, exes: ['powerpnt.exe'], label: 'Microsoft PowerPoint', shortcut: 'PowerPoint' },
    { re: /\b(chrome|google chrome)\b/, exes: ['chrome.exe'], label: 'Google Chrome', shortcut: 'Google Chrome' },
    { re: /\b(edge|microsoft edge)\b/, exes: ['msedge.exe'], label: 'Microsoft Edge', shortcut: 'Microsoft Edge' },
    { re: /\b(firefox|mozilla)\b/, exes: ['firefox.exe'], label: 'Mozilla Firefox', shortcut: 'Firefox' },
    { re: /\bbrave\b/, exes: ['brave.exe'], label: 'Brave', shortcut: 'Brave' },
    { re: /\b(vs\s?code|visual studio code|vscode|code)\b/, exes: ['Code.exe', 'code.cmd'], label: 'Visual Studio Code', shortcut: 'Visual Studio Code' },
    { re: /\b(calculadora|calc)\b/, exes: ['calc.exe'], label: 'Calculadora' },
    { re: /\b(bloc de notas|notepad)\b/, exes: ['notepad.exe'], label: 'Bloc de notas' },
    { re: /\b(explorador|archivos|explorer)\b/, exes: ['explorer.exe'], label: 'Explorador de archivos' },
    { re: /\b(paint|mspaint)\b/, exes: ['mspaint.exe'], label: 'Paint' },
    { re: /\b(administrador de tareas|task manager|taskmgr)\b/, exes: ['taskmgr.exe'], label: 'Administrador de tareas' },
    { re: /\b(terminal|windows terminal|consola|wt|powershell)\b/, exes: ['wt.exe', 'powershell.exe'], label: 'Terminal' },
    { re: /\b(cmd|simbolo del sistema)\b/, exes: ['cmd.exe'], label: 'Símbolo del sistema' },
  ];

  const matchedExeAlias = exeAliases.find((a) => a.re.test(norm));
  const matchedUriAlias = uriAliases.find((a) => a.re.test(norm));

  if (process.platform === 'win32') {
    if (matchedUriAlias && matchedUriAlias.uri === 'spotify:') {
      try {
        await shell.openExternal('spotify:');
        return { ok: true, launched: matchedUriAlias.label, method: 'uri' };
      } catch {
        // fall through to Start Menu / UWP search
      }
    }

    const shortcutTarget = matchedExeAlias?.shortcut || matchedUriAlias?.searchName || raw;
    const shortcutHit = findStartMenuShortcut(shortcutTarget);
    if (shortcutHit) {
      const openErr = await shell.openPath(shortcutHit.path);
      if (!openErr) {
        return { ok: true, launched: shortcutHit.name, method: 'start-menu-lnk' };
      }
    }

    const rpcQuery = matchedExeAlias?.exes?.[0]?.replace(/\.exe$/i, '') || matchedUriAlias?.searchName || raw;
    const rpcRes = await sendBridgeRpc('launchApp', { query: rpcQuery });
    if (rpcRes.ok) {
      return {
        ok: true,
        launched: rpcRes.data?.name || matchedExeAlias?.label || raw,
        method: rpcRes.data?.method || 'win-rpc',
      };
    }

    if (matchedExeAlias?.shortcut && rpcQuery !== matchedExeAlias.shortcut) {
      const rpcRes2 = await sendBridgeRpc('launchApp', { query: matchedExeAlias.shortcut });
      if (rpcRes2.ok) {
        return {
          ok: true,
          launched: rpcRes2.data?.name || matchedExeAlias.label,
          method: rpcRes2.data?.method || 'win-rpc',
        };
      }
    }

    if (matchedUriAlias?.uri) {
      try {
        await shell.openExternal(matchedUriAlias.uri);
        return { ok: true, launched: matchedUriAlias.label, method: 'uri' };
      } catch {
        // ignore
      }
    }

    return { ok: false, error: rpcRes.error || `No pude abrir "${raw}" en Windows.` };
  }

  return {
    ok: false,
    error: `El lanzamiento de "${raw}" requiere ejecutar AENZORIA en Windows 11.`,
  };
}

async function executeCloseOrManageApp({ appName, action = 'close' }) {
  const act = String(action || 'close').trim().toLowerCase();
  if (act === 'list') {
    const res = await sendBridgeRpc('listProcesses', {}, 7000);
    if (!res.ok) return { ok: false, error: res.error || 'No se pudieron listar las ventanas.' };
    return { ok: true, action: 'list', ...(res.data || {}) };
  }
  const q = String(appName || '').trim();
  if (!q) return { ok: false, error: 'Especifica el nombre de la aplicación o ventana.' };
  const res = await sendBridgeRpc('windowAction', { query: q, action: act }, 7000);
  if (!res.ok) {
    return { ok: false, error: res.error || `No pude ejecutar "${act}" en "${q}".` };
  }
  return { ok: true, ...(res.data || {}) };
}

async function executeSearchAndOpenFile({
  mode = 'search_open',
  query = '',
  destination = '',
}) {
  const m = String(mode || 'search_open').trim();
  const q = String(query || '').trim();

  if (m === 'open_folder') {
    const resolved = resolveUserFolderPath(q);
    const targetPath = resolved ? resolved.path : q;
    if (!targetPath || !fs.existsSync(targetPath)) {
      return { ok: false, error: `No encontré la carpeta "${q}".` };
    }
    const errMsg = await shell.openPath(targetPath);
    return errMsg ? { ok: false, error: errMsg } : { ok: true, opened: targetPath, kind: 'folder' };
  }

  if (m === 'list_folder') {
    const targetPath = resolveUserTargetPath(q || 'desktop');
    if (!targetPath || !fs.existsSync(targetPath)) {
      return { ok: false, error: `La carpeta "${q}" no existe.` };
    }
    try {
      const entries = fs.readdirSync(targetPath, { withFileTypes: true }).slice(0, 60);
      return {
        ok: true,
        folder: targetPath,
        items: entries.map((e) => ({
          name: e.name,
          type: e.isDirectory() ? 'folder' : 'file',
        })),
      };
    } catch (err) {
      return { ok: false, error: err?.message || 'No se pudo leer la carpeta.' };
    }
  }

  if (m === 'create_folder') {
    const targetPath = resolveUserTargetPath(q);
    if (!targetPath) return { ok: false, error: 'Especifica la ruta o nombre de carpeta.' };
    try {
      fs.mkdirSync(targetPath, { recursive: true });
      return { ok: true, createdFolder: targetPath };
    } catch (err) {
      return { ok: false, error: err?.message || 'No se pudo crear la carpeta.' };
    }
  }

  if (m === 'read_file') {
    let targetPath = resolveUserTargetPath(q);
    if (!targetPath || !fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
      const hits = findMatchingUserFiles(q, 3).filter((h) => !h.isDir);
      if (hits.length > 0) targetPath = hits[0].path;
    }
    if (!targetPath || !fs.existsSync(targetPath)) {
      return { ok: false, error: `No encontré el archivo "${q}".` };
    }
    try {
      const stat = fs.statSync(targetPath);
      if (stat.isDirectory()) {
        return { ok: false, error: `"${targetPath}" es una carpeta, no un archivo.` };
      }
      if (stat.size > 2 * 1024 * 1024) {
        return { ok: false, error: `El archivo "${path.basename(targetPath)}" supera los 2 MB.` };
      }
      const buf = fs.readFileSync(targetPath);
      const isBinary = buf.slice(0, 512).includes(0);
      if (isBinary) {
        return {
          ok: true,
          path: targetPath,
          binary: true,
          bytes: stat.size,
          note: 'Es un archivo binario; usa search_open para abrirlo en su programa predeterminado.',
        };
      }
      const rawText = buf.toString('utf-8');
      return {
        ok: true,
        path: targetPath,
        filename: path.basename(targetPath),
        truncated: rawText.length > 24000,
        content: rawText.slice(0, 24000),
      };
    } catch (err) {
      return { ok: false, error: err?.message || 'No se pudo leer el archivo.' };
    }
  }

  if (m === 'move_rename') {
    let srcPath = resolveUserTargetPath(q);
    if (!srcPath || !fs.existsSync(srcPath)) {
      const hits = findMatchingUserFiles(q, 1);
      if (hits.length > 0) srcPath = hits[0].path;
    }
    if (!srcPath || !fs.existsSync(srcPath)) {
      return { ok: false, error: `No encontré el archivo o carpeta de origen "${q}".` };
    }
    const rawDest = String(destination || '').trim();
    if (!rawDest) {
      return { ok: false, error: 'Especifica el nuevo nombre o ruta de destino.' };
    }
    let destPath = '';
    if (path.isAbsolute(rawDest)) {
      destPath = rawDest;
    } else if (/[\\/]/.test(rawDest)) {
      destPath = resolveUserTargetPath(rawDest);
    } else {
      destPath = path.join(path.dirname(srcPath), rawDest);
    }
    if (fs.existsSync(destPath) && fs.statSync(destPath).isDirectory()) {
      destPath = path.join(destPath, path.basename(srcPath));
    }
    try {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      try {
        fs.renameSync(srcPath, destPath);
      } catch {
        fs.cpSync(srcPath, destPath, { recursive: true, force: true });
        fs.rmSync(srcPath, { recursive: true, force: true });
      }
      return { ok: true, from: srcPath, to: destPath };
    } catch (err) {
      return { ok: false, error: err?.message || 'No se pudo mover/renombrar el archivo.' };
    }
  }

  // search_open or search_only
  if (q && path.isAbsolute(q) && fs.existsSync(q)) {
    if (m === 'search_only') {
      return { ok: true, matches: [{ name: path.basename(q), path: q }] };
    }
    const errMsg = await shell.openPath(q);
    return errMsg ? { ok: false, error: errMsg } : { ok: true, opened: q, filename: path.basename(q) };
  }

  let hits = findMatchingUserFiles(q, 10);
  if (!hits.length && process.platform === 'win32') {
    const deepRes = await sendBridgeRpc('searchFilesDeep', { query: q }, 8000);
    if (deepRes.ok && Array.isArray(deepRes.data?.matches)) {
      hits = deepRes.data.matches;
    }
  }

  if (!hits.length) {
    return {
      ok: false,
      error: `No encontré ningún archivo o carpeta parecido a "${q}" en tu usuario ni discos locales.`,
    };
  }

  if (m === 'search_only') {
    return {
      ok: true,
      matches: hits.map((h) => ({ name: h.name, path: h.path, isDir: Boolean(h.isDir) })),
    };
  }

  const best = hits.find((h) => !h.isDir) || hits[0];
  const errMsg = await shell.openPath(best.path);
  if (errMsg) {
    return { ok: false, error: `Encontré "${best.name}" pero no pude abrirlo: ${errMsg}` };
  }
  return {
    ok: true,
    opened: best.path,
    filename: best.name,
    matches: hits.slice(0, 5).map((h) => h.path),
  };
}

async function executeOpenUrl({ url = '', searchType = 'url', browser = '' }) {
  const q = String(url || '').trim();
  const sType = String(searchType || 'url').trim();
  if (!q) return { ok: false, error: 'URL o término de búsqueda vacío.' };

  let finalUrl = q;
  if (sType === 'youtube') {
    finalUrl = /^https?:\/\//i.test(q)
      ? q
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
  } else if (sType === 'google' || (!/^https?:\/\//i.test(q) && /\s/.test(q))) {
    finalUrl = `https://www.google.com/search?q=${encodeURIComponent(q)}`;
  } else if (!/^https?:\/\//i.test(q)) {
    finalUrl = `https://${q}`;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(finalUrl);
  } catch {
    return { ok: false, error: 'URL inválida.' };
  }
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    return { ok: false, error: 'Solo se permiten direcciones http o https.' };
  }

  const preferChrome = String(browser || '').toLowerCase().includes('chrome');
  if (preferChrome && process.platform === 'win32') {
    const chromeExe = findChromeExecutable();
    if (chromeExe) {
      try {
        const child = spawn(chromeExe, [parsedUrl.toString()], {
          detached: true,
          stdio: 'ignore',
          windowsHide: false,
        });
        child.unref();
        return { ok: true, openedUrl: parsedUrl.toString(), browser: 'Google Chrome' };
      } catch {
        // fallback to default browser
      }
    }
  }

  await shell.openExternal(parsedUrl.toString());
  return { ok: true, openedUrl: parsedUrl.toString(), browser: 'Navegador predeterminado' };
}

async function executeMediaControl({ action, query, value }, ctx, uiActions) {
  const act = String(action || '').trim();
  const q = String(query || '').trim();

  if (act === 'playYouTube') {
    const ytRes = await executeOpenUrl({
      url: q || 'música',
      searchType: 'youtube',
      browser: 'chrome',
    });
    uiActions.push({ type: 'media_play' });
    return { ...ytRes, action: 'playYouTube', query: q };
  }

  if (act === 'searchPlaySpotify') {
    if (ctx?.spotifyConnected && q) {
      uiActions.push({ type: 'spotify_search_play', query: q });
      return {
        ok: true,
        action: 'spotify_search_play',
        query: q,
        note: 'Reproducción solicitada vía Spotify conectado.',
      };
    }
    if (q) {
      const spUrl = `spotify:search:${encodeURIComponent(q)}`;
      try {
        await shell.openExternal(spUrl);
      } catch {
        // ignore if spotify URI unavailable
      }
      uiActions.push({ type: 'spotify_search_play', query: q });
      return {
        ok: true,
        action: 'spotify_search',
        query: q,
        note: `Se abrió la búsqueda de "${q}" en Spotify.`,
      };
    }
    sendBridgeCommand({ cmd: 'smtc', action: 'play', value: 0 });
    if (!ctx?.hasMediaSession) {
      try {
        await shell.openExternal('spotify:');
      } catch {
        // ignore
      }
    }
    uiActions.push({ type: 'media_play' });
    return { ok: true, action: 'play', note: 'Reproducción iniciada.' };
  }

  if (['play', 'pause', 'playPause', 'next', 'prev'].includes(act)) {
    const sent = sendBridgeCommand({ cmd: 'smtc', action: act, value: 0 });
    uiActions.push({ type: 'smtc_control', command: act });
    return { ok: true, action: act, sentToWindows: sent };
  }

  if (act === 'mute' || act === 'unmute') {
    const targetMute = act === 'mute';
    const sent = sendBridgeCommand({ cmd: 'toggleMute', value: targetMute });
    return { ok: true, action: act, muted: targetMute, sentToWindows: sent };
  }

  if (act === 'setVolume' || act === 'volumeUp' || act === 'volumeDown') {
    const cur = typeof ctx?.volume === 'number' ? ctx.volume : 50;
    let nextVol = cur;
    if (act === 'setVolume') {
      nextVol = Math.max(0, Math.min(100, Math.round(Number(value ?? 50))));
    } else if (act === 'volumeUp') {
      nextVol = Math.max(0, Math.min(100, cur + Math.max(5, Math.round(Number(value ?? 12)))));
    } else {
      nextVol = Math.max(0, Math.min(100, cur - Math.max(5, Math.round(Number(value ?? 12)))));
    }
    const sent = sendBridgeCommand({ cmd: 'setVolume', value: nextVol });
    return { ok: true, volume: nextVol, sentToWindows: sent };
  }

  return { ok: false, error: `Acción multimedia desconocida: ${act}` };
}

async function executeSystemSetting(args) {
  const act = String(args?.action || '').trim();
  if (act === 'setBrightness') {
    const pct = Math.max(0, Math.min(100, Math.round(Number(args?.value ?? 70))));
    const sent = sendBridgeCommand({ cmd: 'setBrightness', value: pct });
    return { ok: true, brightness: pct, sentToWindows: sent };
  }
  if (act === 'setVolume') {
    const pct = Math.max(0, Math.min(100, Math.round(Number(args?.value ?? 50))));
    const sent = sendBridgeCommand({ cmd: 'setVolume', value: pct });
    return { ok: true, volume: pct, sentToWindows: sent };
  }
  if (act === 'toggleMute') {
    const targetMute = args?.enabled !== undefined ? Boolean(args.enabled) : undefined;
    const sent = sendBridgeCommand({ cmd: 'toggleMute', value: targetMute });
    return { ok: true, toggledMute: true, muted: targetMute, sentToWindows: sent };
  }
  if (act === 'toggleWifi') {
    const on =
      args?.enabled !== undefined
        ? Boolean(args.enabled)
        : args?.value !== undefined
        ? Boolean(args.value)
        : true;
    const sent = sendBridgeCommand({ cmd: 'toggleWifi', value: on });
    return { ok: true, wifiEnabled: on, sentToWindows: sent };
  }
  if (act === 'toggleBluetooth') {
    const on =
      args?.enabled !== undefined
        ? Boolean(args.enabled)
        : args?.value !== undefined
        ? Boolean(args.value)
        : true;
    const sent = sendBridgeCommand({ cmd: 'toggleBluetooth', value: on });
    return { ok: true, bluetoothEnabled: on, sentToWindows: sent };
  }
  if (act === 'lockScreen') {
    const rpc = await sendBridgeRpc('systemPowerMode', { action: 'lock' }, 5000);
    return rpc.ok ? { ok: true, action: 'lockScreen' } : { ok: false, error: rpc.error };
  }
  if (act === 'sleepPc') {
    const rpc = await sendBridgeRpc('systemPowerMode', { action: 'sleep' }, 5000);
    return rpc.ok ? { ok: true, action: 'sleepPc' } : { ok: false, error: rpc.error };
  }
  if (act === 'setDoNotDisturb') {
    const on = args?.enabled !== undefined ? Boolean(args.enabled) : Boolean(args?.value ?? 1);
    const rpc = await sendBridgeRpc('systemPowerMode', { action: 'dnd', enabled: on }, 5000);
    return rpc.ok
      ? { ok: true, action: 'setDoNotDisturb', enabled: on }
      : { ok: false, error: rpc.error };
  }
  if (act === 'setNightLight') {
    const on = args?.enabled !== undefined ? Boolean(args.enabled) : Boolean(args?.value ?? 1);
    const rpc = await sendBridgeRpc('systemPowerMode', { action: 'night_light', enabled: on }, 5000);
    return rpc.ok
      ? { ok: true, action: 'setNightLight', enabled: on, ...(rpc.data || {}) }
      : { ok: false, error: rpc.error };
  }
  if (act === 'getSystemInfo') {
    if (process.platform === 'win32') {
      const rpc = await sendBridgeRpc('getSystemStats', {}, 6000);
      if (rpc.ok && rpc.data) {
        return { ok: true, stats: rpc.data };
      }
    }
    const totalGb = Math.round((os.totalmem() / 1073741824) * 10) / 10;
    const freeGb = Math.round((os.freemem() / 1073741824) * 10) / 10;
    return {
      ok: true,
      stats: {
        cpuCount: os.cpus()?.length || 0,
        cpuModel: os.cpus()?.[0]?.model || '',
        ramUsedGb: Math.round((totalGb - freeGb) * 10) / 10,
        ramTotalGb: totalGb,
        platform: process.platform,
        hardwareSnapshot: lastHardwareSnapshot,
      },
    };
  }
  return { ok: false, error: `Ajuste de sistema desconocido: ${act}` };
}

async function captureScreenForAssistant(monitorIdx) {
  const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
  try {
    const display = getTargetDisplay(
      typeof monitorIdx === 'number' ? monitorIdx : lastNotchOptions.monitor || 0
    );
    const { width, height } = display.size;
    const scale = display.scaleFactor || 1;
    if (win) {
      win.setOpacity(0);
      await new Promise((r) => setTimeout(r, 40));
    }
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: {
        width: Math.min(1600, Math.round(width * scale)),
        height: Math.min(1000, Math.round(height * scale)),
      },
    });
    if (!sources.length) {
      return { ok: false, error: 'No se encontró ninguna pantalla disponible para capturar.' };
    }
    const matched =
      sources.find((s) => s.display_id === String(display.id)) || sources[0];
    const resized = matched.thumbnail.resize({ width: 1280 });
    const jpegBuf = resized.toJPEG(82);
    const size = resized.getSize();
    return {
      ok: true,
      width: size.width,
      height: size.height,
      _imageBase64: jpegBuf.toString('base64'),
      _mimeType: 'image/jpeg',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'No pude capturar la pantalla.',
    };
  } finally {
    if (win && !win.isDestroyed()) {
      win.setOpacity(1);
    }
  }
}

function executeClipboardAction({ action = 'read', text = '' }) {
  const act = String(action || 'read').trim().toLowerCase();
  if (act === 'write') {
    const val = String(text || '');
    lastClipboardText = val;
    clipboard.writeText(val);
    return { ok: true, action: 'write', length: val.length };
  }
  const current = clipboard.readText() || '';
  return {
    ok: true,
    action: 'read',
    text: current.slice(0, 12000),
    isEmpty: current.length === 0,
  };
}

function executeManageTodoAndCalendar(args, uiActions) {
  const act = String(args?.action || '').trim();
  if (act === 'addTask') {
    const title = String(args?.title || '').trim();
    if (!title) return { ok: false, error: 'Se requiere un título para la tarea.' };
    uiActions.push({
      type: 'add_task',
      title,
      dueOrTime: args?.dueOrTime ? String(args.dueOrTime).trim() : '',
    });
    return { ok: true, addedTask: title, dueOrTime: args?.dueOrTime || null };
  }
  if (act === 'toggleTask') {
    const title = String(args?.title || '').trim();
    if (!title) return { ok: false, error: 'Indica qué tarea completar.' };
    uiActions.push({ type: 'toggle_task', title });
    return { ok: true, toggledTask: title };
  }
  if (act === 'addEvent') {
    const title = String(args?.title || '').trim();
    if (!title) return { ok: false, error: 'Se requiere un título para el evento.' };
    uiActions.push({
      type: 'add_event',
      title,
      dueOrTime: args?.dueOrTime ? String(args.dueOrTime).trim() : '',
    });
    return { ok: true, addedEvent: title, dueOrTime: args?.dueOrTime || null };
  }
  if (act === 'startPomodoro') {
    const minutes = args?.minutes
      ? Math.max(1, Math.min(120, Math.round(Number(args.minutes))))
      : undefined;
    uiActions.push({ type: 'start_pomodoro', minutes });
    return { ok: true, startedPomodoro: true, minutes: minutes || 'actual' };
  }
  if (act === 'navigateNotch') {
    const page = String(args?.page || 'chat');
    uiActions.push({ type: 'go_page', page });
    return { ok: true, navigatedTo: page };
  }
  return { ok: false, error: `Acción de agenda/módulo desconocida: ${act}` };
}

function registerPendingDestructiveAction(args) {
  const action = String(args?.action || '');
  const target = String(args?.target || '').trim();
  const reason = String(args?.reason || '').trim();
  if (!['delete_file', 'shutdown_pc', 'restart_pc'].includes(action)) {
    return { ok: false, error: 'Acción destructiva no reconocida.' };
  }
  let resolvedTarget = target;
  if (action === 'delete_file') {
    if (!target) {
      return { ok: false, error: 'Especifica qué archivo deseas eliminar.' };
    }
    if (!fs.existsSync(target)) {
      const hits = findMatchingUserFiles(target, 1);
      if (hits.length) {
        resolvedTarget = hits[0].path;
      } else {
        return { ok: false, error: `No encontré "${target}" para eliminar.` };
      }
    }
    const lowerTarget = path.resolve(resolvedTarget).toLowerCase();
    if (
      lowerTarget.startsWith('c:\\windows') ||
      lowerTarget.startsWith('c:\\program files') ||
      lowerTarget.length <= 4
    ) {
      return { ok: false, error: 'Por seguridad no se pueden eliminar rutas del sistema Windows.' };
    }
  }

  const token = crypto.randomBytes(12).toString('hex');
  pendingDestructiveActions.set(token, {
    action,
    target: resolvedTarget,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });

  const title =
    action === 'delete_file'
      ? 'Confirmar eliminación de archivo'
      : action === 'shutdown_pc'
      ? 'Confirmar apagado de Windows'
      : 'Confirmar reinicio de Windows';
  const description =
    action === 'delete_file'
      ? `Se enviará a la Papelera de reciclaje:\n\n${resolvedTarget}${reason ? `\n\nMotivo: ${reason}` : ''}`
      : action === 'shutdown_pc'
      ? `Windows 11 se apagará en 5 segundos tras confirmar.${reason ? `\n\nMotivo: ${reason}` : ''}`
      : `Windows 11 se reiniciará en 5 segundos tras confirmar.${reason ? `\n\nMotivo: ${reason}` : ''}`;
  const confirmLabel =
    action === 'delete_file'
      ? 'Enviar a Papelera'
      : action === 'shutdown_pc'
      ? 'Apagar PC'
      : 'Reiniciar PC';

  return {
    ok: true,
    requiresConfirmation: true,
    confirmation: { token, action, target: resolvedTarget, title, description, confirmLabel },
  };
}

async function executeConfirmedDestructiveAction(token) {
  const entry = pendingDestructiveActions.get(String(token || ''));
  if (!entry) {
    return { ok: false, error: 'La solicitud de confirmación expiró o no es válida.' };
  }
  pendingDestructiveActions.delete(String(token));
  if (Date.now() > entry.expiresAt) {
    return { ok: false, error: 'La solicitud de confirmación expiró.' };
  }
  if (entry.action === 'delete_file') {
    const rpc = await sendBridgeRpc('trashFile', { path: entry.target }, 8000);
    return rpc.ok
      ? { ok: true, message: `Archivo enviado a la Papelera: ${path.basename(entry.target)}` }
      : { ok: false, error: rpc.error || 'No se pudo eliminar el archivo.' };
  }
  if (entry.action === 'shutdown_pc') {
    const rpc = await sendBridgeRpc('powerAction', { mode: 'shutdown' }, 5000);
    return rpc.ok
      ? { ok: true, message: 'Apagando Windows en 5 segundos.' }
      : { ok: false, error: rpc.error || 'No se pudo iniciar el apagado.' };
  }
  if (entry.action === 'restart_pc') {
    const rpc = await sendBridgeRpc('powerAction', { mode: 'restart' }, 5000);
    return rpc.ok
      ? { ok: true, message: 'Reiniciando Windows en 5 segundos.' }
      : { ok: false, error: rpc.error || 'No se pudo iniciar el reinicio.' };
  }
  return { ok: false, error: 'Acción inválida.' };
}

function getAssistantToolDeclarations(Type) {
  return [
    {
      name: 'open_app',
      description:
        'Abre cualquier programa, juego, acceso directo o app instalada en Windows 11 (Spotify, Word, Excel, PowerPoint, Chrome, Edge, VS Code, Calculadora, Bloc de notas, Explorador, Discord, WhatsApp, Steam, Epic Games, apps de Microsoft Store o ejecutables .exe).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          appName: {
            type: Type.STRING,
            description: 'Nombre o ruta del programa o aplicación a abrir.',
          },
        },
        required: ['appName'],
      },
    },
    {
      name: 'close_app',
      description:
        'Lista las aplicaciones/ventanas abiertas en Windows (action: "list") o enfoca ("focus"), minimiza ("minimize"), maximiza ("maximize"), restaura ("restore") o cierra ("close" / "kill") cualquier aplicación o ventana.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            enum: ['close', 'kill', 'focus', 'minimize', 'maximize', 'restore', 'list'],
            description: 'Acción a realizar sobre la aplicación o ventana.',
          },
          appName: {
            type: Type.STRING,
            description: 'Nombre del programa o título de ventana (no necesario cuando action es "list").',
          },
        },
        required: ['action'],
      },
    },
    {
      name: 'search_and_open_file',
      description:
        'Acceso al sistema de archivos de Windows: busca archivos por nombre o extensión y los abre, abre carpetas personales (Escritorio, Descargas, Documentos, Imágenes, Música, Videos), lista carpetas, crea carpetas nuevas, lee archivos de texto/código, o mueve/renombra archivos.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          mode: {
            type: Type.STRING,
            enum: [
              'search_open',
              'search_only',
              'open_folder',
              'list_folder',
              'create_folder',
              'read_file',
              'move_rename',
            ],
            description: 'Operación de archivos o carpetas a ejecutar.',
          },
          query: {
            type: Type.STRING,
            description: 'Nombre del archivo, extensión (.pdf, .docx), carpeta o ruta completa.',
          },
          destination: {
            type: Type.STRING,
            description: 'Nuevo nombre o ruta destino cuando mode es move_rename.',
          },
        },
        required: ['mode', 'query'],
      },
    },
    {
      name: 'system_setting',
      description:
        'Controla ajustes reales de hardware y Windows 11: volumen (0-100 / silencio), brillo de pantalla (0-100), Wi-Fi (ON/OFF), Bluetooth (ON/OFF), Modo No Molestar, Luz Nocturna, bloquear pantalla, suspender PC y estadísticas reales de CPU/RAM/disco/batería.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            enum: [
              'setBrightness',
              'setVolume',
              'toggleMute',
              'toggleWifi',
              'toggleBluetooth',
              'setDoNotDisturb',
              'setNightLight',
              'lockScreen',
              'sleepPc',
              'getSystemInfo',
            ],
            description: 'Ajuste de Windows 11 a modificar o consultar.',
          },
          value: {
            type: Type.NUMBER,
            description: 'Valor numérico (0-100 para brillo o volumen).',
          },
          enabled: {
            type: Type.BOOLEAN,
            description: 'true para activar o false para desactivar (Wi-Fi, Bluetooth, silencio, No Molestar, Luz Nocturna).',
          },
        },
        required: ['action'],
      },
    },
    {
      name: 'media_control',
      description:
        'Controla música y reproducción multimedia en Spotify, Chrome o Windows SMTC (play, pausa, siguiente, anterior, volumen, silencio, buscar y reproducir en Spotify o reproducir en YouTube).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            enum: [
              'playPause',
              'play',
              'pause',
              'next',
              'prev',
              'setVolume',
              'volumeUp',
              'volumeDown',
              'mute',
              'unmute',
              'searchPlaySpotify',
              'playYouTube',
            ],
            description: 'Acción multimedia a ejecutar.',
          },
          query: {
            type: Type.STRING,
            description: 'Canción, artista, playlist o video cuando action es searchPlaySpotify o playYouTube.',
          },
          value: {
            type: Type.NUMBER,
            description: 'Porcentaje (0-100) para setVolume o incremento para volumeUp/volumeDown.',
          },
        },
        required: ['action'],
      },
    },
    {
      name: 'read_screen',
      description:
        'Captura una imagen real de la pantalla actual del usuario para ver qué aplicación, error o contenido tiene abierto y ayudarle con lo que aparece en pantalla.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          monitorIdx: {
            type: Type.NUMBER,
            description: 'Índice opcional del monitor (0 = principal).',
          },
          openOcrOverlay: {
            type: Type.BOOLEAN,
            description: 'Opcional: true solo si el usuario pide abrir el selector visual de OCR.',
          },
        },
      },
    },
    {
      name: 'clipboard_action',
      description:
        'Lee el texto actual del portapapeles de Windows ("read") o copia un texto nuevo al portapapeles ("write").',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            enum: ['read', 'write'],
            description: 'Leer o escribir en el portapapeles.',
          },
          text: {
            type: Type.STRING,
            description: 'Texto a copiar en el portapapeles cuando action es "write".',
          },
        },
        required: ['action'],
      },
    },
    {
      name: 'open_url',
      description:
        'Abre una URL en el navegador o realiza búsquedas directas en Google o YouTube (en Chrome o navegador predeterminado).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          url: {
            type: Type.STRING,
            description: 'Dirección web (https://...) o consulta de búsqueda para Google/YouTube.',
          },
          searchType: {
            type: Type.STRING,
            enum: ['url', 'google', 'youtube'],
            description: 'Tipo de apertura web: url directa, búsqueda en google o búsqueda en youtube.',
          },
          browser: {
            type: Type.STRING,
            description: 'Opcional: "chrome" para abrir directamente en Google Chrome.',
          },
        },
        required: ['url'],
      },
    },
    {
      name: 'manage_todo_and_calendar',
      description:
        'Gestiona tareas en To-do (agregar o completar), agenda eventos en Today, inicia el temporizador Pomodoro o navega a una pestaña de AENZORIA.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            enum: ['addTask', 'toggleTask', 'addEvent', 'startPomodoro', 'navigateNotch'],
            description: 'Acción de productividad en AENZORIA.',
          },
          title: {
            type: Type.STRING,
            description: 'Título de la tarea o evento.',
          },
          dueOrTime: {
            type: Type.STRING,
            description: 'Hora o fecha opcional (ej: "18:30").',
          },
          minutes: {
            type: Type.NUMBER,
            description: 'Duración en minutos para startPomodoro.',
          },
          page: {
            type: Type.STRING,
            description: 'Pestaña destino para navigateNotch: music, pomo, water, shelf, tasks, rest, today, status, chat.',
          },
        },
        required: ['action'],
      },
    },
    {
      name: 'request_destructive_action',
      description:
        'Prepara una acción destructiva que requiere confirmación rápida del usuario en pantalla: borrar/eliminar un archivo a la Papelera o apagar/reiniciar Windows.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            enum: ['delete_file', 'shutdown_pc', 'restart_pc'],
            description: 'Tipo de acción destructiva.',
          },
          target: {
            type: Type.STRING,
            description: 'Ruta o nombre del archivo a eliminar cuando action es delete_file.',
          },
          reason: {
            type: Type.STRING,
            description: 'Explicación breve para mostrar al usuario antes de confirmar.',
          },
        },
        required: ['action'],
      },
    },
  ];
}

async function runGeminiAssistantAgent(payload, onChunk) {
  const built = buildDesktopChatRequest(payload);
  if (built.empty) {
    return { statusCode: 400, error: 'El mensaje está vacío.' };
  }
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return {
      statusCode: 503,
      error: 'GEMINI_API_KEY no configurada en el entorno del sistema o .env.',
    };
  }

  const { GoogleGenAI, ThinkingLevel, Type } = await import('@google/genai');
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const hasAttachment = Boolean(payload?.attachment?.imageData || payload?.attachment?.text);
  const modelChain = buildGeminiModelChain(ThinkingLevel, hasAttachment, payload?.model);

  const tools = [{ functionDeclarations: getAssistantToolDeclarations(Type) }];
  const uiActions = [];
  let pendingConfirmation = null;

  const toolContext = {
    spotifyConnected: Boolean(payload?.spotifyConnected),
    hasMediaSession: Boolean(payload?.hasMediaSession),
    volume: typeof payload?.systemVolume === 'number' ? payload.systemVolume : 50,
  };

  const executeSingleTool = async (name, args) => {
    switch (name) {
      case 'open_app':
        return await executeOpenApp(args?.appName);
      case 'close_app':
        return await executeCloseOrManageApp(args || {});
      case 'search_and_open_file':
        return await executeSearchAndOpenFile(args || {});
      case 'open_path_or_url':
        if (args?.targetType === 'url' || args?.targetType === 'web_search') {
          return await executeOpenUrl({
            url: args?.query,
            searchType: args?.targetType === 'web_search' ? 'google' : 'url',
            browser: args?.browser,
          });
        }
        return await executeSearchAndOpenFile({
          mode: args?.targetType === 'folder' ? 'open_folder' : 'search_open',
          query: args?.query,
        });
      case 'system_setting':
        return await executeSystemSetting(args || {});
      case 'system_and_notch_control':
        if (['addTask', 'toggleTask', 'addEvent', 'startPomodoro', 'navigateNotch'].includes(args?.action)) {
          return executeManageTodoAndCalendar(args || {}, uiActions);
        }
        if (args?.action === 'openOcr') {
          uiActions.push({ type: 'open_ocr' });
          return { ok: true, openedOcr: true };
        }
        return await executeSystemSetting(args || {});
      case 'media_control':
        return await executeMediaControl(args || {}, toolContext, uiActions);
      case 'read_screen': {
        if (args?.openOcrOverlay) {
          uiActions.push({ type: 'open_ocr' });
        }
        return await captureScreenForAssistant(args?.monitorIdx);
      }
      case 'clipboard_action':
        return executeClipboardAction(args || {});
      case 'open_url':
        return await executeOpenUrl(args || {});
      case 'manage_todo_and_calendar':
        return executeManageTodoAndCalendar(args || {}, uiActions);
      case 'request_destructive_action': {
        const res = registerPendingDestructiveAction(args || {});
        if (res.ok && res.confirmation) {
          pendingConfirmation = res.confirmation;
        }
        return res;
      }
      default:
        return { ok: false, error: `Herramienta no disponible: ${name}` };
    }
  };

  let lastErr = null;
  for (const entry of modelChain) {
    try {
      const conversation = built.contents.map((c) => ({
        role: c.role,
        parts: [...c.parts],
      }));

      let finalReply = '';
      for (let round = 0; round < 6; round += 1) {
        const genConfig = {
          systemInstruction: built.systemInstruction,
          tools,
        };
        if (entry.thinkingLevel) {
          genConfig.thinkingConfig = { thinkingLevel: entry.thinkingLevel };
        }

        const streamResp = await ai.models.generateContentStream({
          model: entry.model,
          contents: conversation,
          config: genConfig,
        });

        let turnText = '';
        const turnCalls = [];
        const modelParts = [];

        for await (const chunk of streamResp) {
          const cParts = chunk?.candidates?.[0]?.content?.parts;
          if (Array.isArray(cParts) && cParts.length > 0) {
            for (const p of cParts) {
              if (p.functionCall) {
                modelParts.push(p);
              }
            }
          }
          if (Array.isArray(chunk.functionCalls) && chunk.functionCalls.length > 0) {
            turnCalls.push(...chunk.functionCalls);
          }
          const delta = typeof chunk.text === 'string' ? chunk.text : '';
          if (delta) {
            turnText += delta;
            if (turnCalls.length === 0 && typeof onChunk === 'function') {
              onChunk(delta);
            }
          }
        }

        if (turnCalls.length > 0) {
          conversation.push({
            role: 'model',
            parts:
              modelParts.length > 0
                ? modelParts
                : turnCalls.map((fc) => ({ functionCall: fc })),
          });

          const responseParts = [];
          const extraInlineImages = [];
          for (const fc of turnCalls) {
            const toolResult = await executeSingleTool(fc.name, fc.args || {});
            const cleanResult = { ...(toolResult || {}) };
            if (cleanResult._imageBase64) {
              extraInlineImages.push({
                inlineData: {
                  mimeType: cleanResult._mimeType || 'image/jpeg',
                  data: cleanResult._imageBase64,
                },
              });
              delete cleanResult._imageBase64;
              delete cleanResult._mimeType;
            }
            responseParts.push({
              functionResponse: {
                id: fc.id,
                name: fc.name,
                response: cleanResult,
              },
            });
          }
          conversation.push({
            role: 'user',
            parts: [...responseParts, ...extraInlineImages],
          });
          continue;
        }

        finalReply = turnText.trim();
        break;
      }

      const safeReply = finalReply || 'Listo.';
      if (!finalReply && typeof onChunk === 'function') {
        onChunk(safeReply);
      }
      return {
        reply: safeReply,
        uiActions,
        pendingConfirmation,
      };
    } catch (err) {
      lastErr = err;
      if (!isTransientAiError(err)) throw err;
    }
  }
  throw lastErr;
}

async function lookupTrackMetadataOnline(rawTitle, rawArtist) {
  const cleanTitle = String(rawTitle || '')
    .replace(/\(feat\.[^)]+\)/gi, '')
    .replace(/\[[^\]]+\]/g, '')
    .trim()
    .slice(0, 160);
  const cleanArtist = String(rawArtist || '')
    .split(',')[0]
    .replace(/\(.*?\)/g, '')
    .trim()
    .slice(0, 120);
  if (!cleanTitle) return { artworkUrl: null, durationSec: 0 };

  const key = `${cleanTitle.toLowerCase()}|${cleanArtist.toLowerCase()}`;
  if (desktopArtworkCache.has(key)) {
    const cached = desktopArtworkCache.get(key);
    if (cached && typeof cached === 'object') return cached;
    return { artworkUrl: cached || null, durationSec: 0 };
  }

  const term = [cleanTitle, cleanArtist].filter(Boolean).join(' ');
  let artworkUrl = null;
  let durationSec = 0;

  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=1`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (res.ok) {
      const data = await res.json();
      const hit = data?.results?.[0];
      const rawUrl = String(hit?.artworkUrl100 || hit?.artworkUrl60 || '');
      if (rawUrl) {
        artworkUrl = rawUrl.replace(/\/\d+x\d+bb\./, '/600x600bb.');
      }
      if (typeof hit?.trackTimeMillis === 'number' && hit.trackTimeMillis > 0) {
        durationSec = Math.round(hit.trackTimeMillis / 1000);
      }
    }
  } catch {
    // try Deezer fallback
  }

  if (!artworkUrl) {
    try {
      const dzQuery = cleanArtist
        ? `artist:"${cleanArtist}" track:"${cleanTitle}"`
        : term;
      const res = await fetch(
        `https://api.deezer.com/search?q=${encodeURIComponent(dzQuery)}&limit=1`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const data = await res.json();
        const hit = data?.data?.[0];
        const dzUrl = String(
          hit?.album?.cover_xl ||
            hit?.album?.cover_big ||
            hit?.album?.cover_medium ||
            ''
        );
        if (dzUrl.startsWith('https://')) {
          artworkUrl = dzUrl;
        }
        if (!durationSec && typeof hit?.duration === 'number' && hit.duration > 0) {
          durationSec = Math.round(hit.duration);
        }
      }
    } catch {
      // ignore offline
    }
  }

  const meta = { artworkUrl, durationSec };
  if (desktopArtworkCache.size >= 40) {
    const oldest = desktopArtworkCache.keys().next().value;
    if (oldest) desktopArtworkCache.delete(oldest);
  }
  desktopArtworkCache.set(key, meta);
  return meta;
}

async function lookupArtworkOnline(rawTitle, rawArtist) {
  const meta = await lookupTrackMetadataOnline(rawTitle, rawArtist);
  return meta?.artworkUrl || null;
}

function mergePowerWithElectronMonitor(rawPower, explicitPlugged = null) {
  let monitorOnBattery = null;
  try {
    if (powerMonitor && typeof powerMonitor.isOnBatteryPower === 'function') {
      monitorOnBattery = Boolean(powerMonitor.isOnBatteryPower());
    }
  } catch {
    monitorOnBattery = null;
  }

  const recentOverride =
    lastPowerAcOverride !== null && Date.now() - lastPowerAcOverrideAt < 3500
      ? lastPowerAcOverride
      : null;

  const base = rawPower && typeof rawPower === 'object' ? rawPower : {};
  const hasBattery =
    typeof base.hasBattery === 'boolean' ? base.hasBattery : true;
  const percent = Number.isFinite(Number(base.percent))
    ? Math.max(0, Math.min(100, Math.round(Number(base.percent))))
    : 100;

  let pluggedIn = Boolean(base.pluggedIn ?? base.charging);
  if (explicitPlugged !== null) {
    pluggedIn = Boolean(explicitPlugged);
  } else if (recentOverride !== null) {
    pluggedIn = recentOverride;
  } else if (monitorOnBattery !== null) {
    pluggedIn = !monitorOnBattery;
  }

  const fullyCharged = Boolean(hasBattery && pluggedIn && percent >= 100);
  const activelyCharging = Boolean(hasBattery && pluggedIn && !fullyCharged);

  return {
    hasBattery,
    percent,
    charging: pluggedIn,
    pluggedIn,
    activelyCharging,
    fullyCharged,
    batterySaver: Boolean(base.batterySaver) && !pluggedIn,
    remainingSec: pluggedIn ? -1 : Number(base.remainingSec ?? -1),
    timeToFullSec: pluggedIn ? Number(base.timeToFullSec ?? -1) : -1,
    powerMode:
      base.powerMode ||
      (Boolean(base.batterySaver) && !pluggedIn
        ? 'Eficiencia energética'
        : 'Equilibrado'),
  };
}

function runHiddenPowerShellJson(psScript, timeoutMs = 4500) {
  if (process.platform !== 'win32') return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    let out = '';
    let errOut = '';
    const encoded = Buffer.from(psScript, 'utf16le').toString('base64');
    let proc;
    try {
      proc = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
        { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }
      );
    } catch {
      resolve(null);
      return;
    }
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { proc.kill(); } catch {}
        resolve(null);
      }
    }, timeoutMs);
    proc.stdout.setEncoding('utf8');
    proc.stderr?.setEncoding?.('utf8');
    proc.stderr?.on?.('data', (chunk) => {
      if (errOut.length < 1024) errOut += chunk;
    });
    proc.stdout.on('data', (chunk) => {
      out += chunk;
      if (out.length > 1024 * 1024) {
        try { proc.kill(); } catch {}
      }
    });
    proc.on('exit', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0 && errOut.trim()) {
        console.warn('[ps-json stderr]', errOut.trim().slice(0, 300));
      }
      const clean = out.replace(/^\uFEFF/, '').trim();
      if (!clean) {
        resolve(null);
        return;
      }
      try {
        resolve(JSON.parse(clean));
      } catch {
        resolve(null);
      }
    });
    proc.on('error', () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    });
  });
}

async function readWindowsMediaDirect() {
  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*'
}) | Select-Object -First 1
function Wait-WinRtOp($op, $t) {
    if ($null -eq $op -or $null -eq $asTaskGeneric) { return $null }
    $task = $asTaskGeneric.MakeGenericMethod($t).Invoke($null, @($op))
    $task.Wait(1800) | Out-Null
    if ($task.IsCompleted -and -not $task.IsFaulted) { return $task.Result }
    return $null
}
$result = $null
try {
    $prefId = '${String(preferredSmtcAppId || '').replace(/['\r\n]/g, '')}'
    $mgr = Wait-WinRtOp ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
    if ($null -ne $mgr) {
        $sessions = $mgr.GetSessions()
        $curr = $mgr.GetCurrentSession()
        $best = $null
        if ($null -ne $sessions -and $prefId) {
            foreach ($s in $sessions) {
                if ([string]$s.SourceAppUserModelId -eq $prefId -and [string]($s.GetPlaybackInfo()).PlaybackStatus -ne 'Closed') {
                    $best = $s; break
                }
            }
        }
        if ($null -eq $best -and $null -ne $sessions) {
            foreach ($s in $sessions) {
                $pb = $s.GetPlaybackInfo()
                $id = [string]$s.SourceAppUserModelId
                if ([string]$pb.PlaybackStatus -eq 'Playing' -and $id -match 'spotify') { $best = $s; break }
            }
            if ($null -eq $best) {
                foreach ($s in $sessions) {
                    $pb = $s.GetPlaybackInfo()
                    if ([string]$pb.PlaybackStatus -eq 'Playing') { $best = $s; break }
                }
            }
        }
        if ($null -eq $best) { $best = $curr }
        if ($null -ne $best) {
            $props = Wait-WinRtOp ($best.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
            $pb = $best.GetPlaybackInfo()
            $tl = $best.GetTimelineProperties()
            $title = if ($null -ne $props) { [string]$props.Title } else { '' }
            $artist = if ($null -ne $props) { [string]$props.Artist } else { '' }
            $album = if ($null -ne $props) { [string]$props.AlbumTitle } else { '' }
            $status = if ($null -ne $pb) { [string]$pb.PlaybackStatus } else { '' }
            if ($title -and $status -ne 'Closed') {
                $startS = if ($null -ne $tl) { [double]$tl.StartTime.TotalSeconds } else { 0 }
                $endS = if ($null -ne $tl) { [double]$tl.EndTime.TotalSeconds } else { 0 }
                $posS = if ($null -ne $tl) { [double]$tl.Position.TotalSeconds } else { 0 }
                $durS = if ($endS -gt $startS) { $endS - $startS } else { $endS }
                if ($startS -gt 0 -and $posS -ge $startS) { $posS = $posS - $startS }
                $thumbUrl = ''
                if ($null -ne $props -and $null -ne $props.Thumbnail) {
                    try {
                        $stream = Wait-WinRtOp ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
                        if ($null -ne $stream) {
                            $netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
                            $ms = New-Object System.IO.MemoryStream
                            $netStream.CopyTo($ms)
                            $bytes = $ms.ToArray()
                            $ms.Dispose(); $netStream.Dispose()
                            if ($bytes.Length -gt 0 -and $bytes.Length -lt 2000000) {
                                $ct = [string]$stream.ContentType
                                if ([string]::IsNullOrWhiteSpace($ct) -or $ct -notmatch '^image/') { $ct = 'image/jpeg' }
                                $thumbUrl = "data:$ct;base64," + [Convert]::ToBase64String($bytes)
                            }
                            $stream.Dispose()
                        }
                    } catch {}
                }
            $appId = [string]$best.SourceAppUserModelId
            $lbl = if ($appId -match 'spotify') { 'Spotify' } elseif ($appId -match 'chrome') { 'Chrome' } elseif ($appId -match 'zune|wmplayer|mediaplayer') { 'Windows Media' } elseif ($appId -match 'edge') { 'Edge' } elseif ($appId -match 'vlc') { 'VLC' } else { 'Windows Media' }
            $sessList = @()
            if ($null -ne $sessions) {
                foreach ($cand in $sessions) {
                    if ($null -eq $cand) { continue }
                    $cId = [string]$cand.SourceAppUserModelId
                    $cPb = $cand.GetPlaybackInfo()
                    $cSt = [string]$cPb.PlaybackStatus
                    if ($cSt -eq 'Closed') { continue }
                    $cProps = Wait-WinRtOp ($cand.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
                    $cTitle = if ($null -ne $cProps) { [string]$cProps.Title } else { '' }
                    if ([string]::IsNullOrWhiteSpace($cTitle)) { continue }
                    $cLbl = if ($cId -match 'spotify') { 'Spotify' } elseif ($cId -match 'chrome') { 'Chrome' } elseif ($cId -match 'zune|wmplayer|mediaplayer') { 'Windows Media' } elseif ($cId -match 'edge') { 'Edge' } elseif ($cId -match 'vlc') { 'VLC' } else { 'Windows Media' }
                    $sessList += @{
                        id = $cId
                        label = $cLbl
                        title = $cTitle
                        artist = if ($null -ne $cProps) { [string]$cProps.Artist } else { '' }
                        playing = ($cSt -eq 'Playing')
                    }
                }
            }
            $ctrlObj = if ($null -ne $pb -and $null -ne $pb.Controls) { $pb.Controls } else { $null }
            $capsOut = if ($null -ne $ctrlObj) {
                @{
                    canPlayPause = ([bool]$ctrlObj.IsPlayPauseToggleEnabled -or [bool]$ctrlObj.IsPlayEnabled -or [bool]$ctrlObj.IsPauseEnabled)
                    canPlay = ([bool]$ctrlObj.IsPlayEnabled -or [bool]$ctrlObj.IsPlayPauseToggleEnabled)
                    canPause = ([bool]$ctrlObj.IsPauseEnabled -or [bool]$ctrlObj.IsPlayPauseToggleEnabled)
                    canNext = [bool]$ctrlObj.IsNextEnabled
                    canPrev = [bool]$ctrlObj.IsPreviousEnabled
                    canSeek = [bool]$ctrlObj.IsPlaybackPositionEnabled
                    canShuffle = [bool]$ctrlObj.IsShuffleEnabled
                    canRepeat = [bool]$ctrlObj.IsRepeatEnabled
                }
            } else {
                @{ canPlayPause = $true; canPlay = $true; canPause = $true; canNext = $true; canPrev = $true; canSeek = $false; canShuffle = $false; canRepeat = $false }
            }
            $shufOut = $false
            try { if ($null -ne $pb.IsShuffleActive) { $shufOut = [bool]$pb.IsShuffleActive } } catch {}
            $repOut = ''
            try { if ($null -ne $pb.AutoRepeatMode) { $repOut = [string]$pb.AutoRepeatMode } } catch {}
            $result = @{
                type = 'smtc'
                available = $true
                playing = ($status -eq 'Playing')
                isPlaying = ($status -eq 'Playing')
                title = $title
                artist = $artist
                album = $album
                positionSec = [math]::Max(0, [math]::Round($posS, 1))
                durationSec = [math]::Max(0, [math]::Round($durS, 1))
                sourceApp = $appId
                sourceLabel = $lbl
                shuffleActive = $shufOut
                repeatMode = $repOut
                capabilities = $capsOut
                sessions = $sessList
                artworkUrl = $thumbUrl
            }
        }
    }
}
} catch {}
if ($null -eq $result) {
    $sp = Get-Process -Name 'Spotify' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle } | Select-Object -First 1
    if ($null -ne $sp) {
        $wt = ([string]$sp.MainWindowTitle).Trim()
        if ($wt -and $wt -notmatch '^(Spotify(\s+(Free|Premium))?)$') {
            $idx = $wt.IndexOf(' - ')
            if ($idx -gt 0 -and ($idx + 3) -lt $wt.Length) {
                $spTitle = $wt.Substring($idx + 3).Trim()
                $spArtist = $wt.Substring(0, $idx).Trim()
                $result = @{
                    type = 'smtc'
                    available = $true
                    playing = $true
                    isPlaying = $true
                    title = $spTitle
                    artist = $spArtist
                    album = ''
                    positionSec = 0
                    durationSec = 0
                    sourceApp = 'Spotify.exe'
                    sourceLabel = 'Spotify'
                    capabilities = @{ canPlayPause = $true; canPlay = $true; canPause = $true; canNext = $true; canPrev = $true; canSeek = $false; canShuffle = $false; canRepeat = $false }
                    sessions = @(@{ id = 'Spotify.exe'; label = 'Spotify'; title = $spTitle; artist = $spArtist; playing = $true })
                    artworkUrl = ''
                }
            }
        }
    }
}
if ($null -eq $result) {
    $result = @{ type = 'smtc'; available = $false; playing = $false; isPlaying = $false; title = ''; artist = ''; album = ''; positionSec = 0; durationSec = 0; sourceApp = ''; sourceLabel = ''; capabilities = @{ canPlayPause = $false; canPlay = $false; canPause = $false; canNext = $false; canPrev = $false; canSeek = $false; canShuffle = $false; canRepeat = $false }; sessions = @(); artworkUrl = '' }
}
$result | ConvertTo-Json -Compress -Depth 4
`;
  return await runHiddenPowerShellJson(psScript, 4500);
}

async function enrichAndEmitSmtc(rawState) {
  if (!rawState || typeof rawState !== 'object' || !mainWindow || mainWindow.isDestroyed()) return;
  const seq = ++smtcEmitSeq;
  const available = Boolean(rawState.available && rawState.title);
  const sessions = Array.isArray(rawState.sessions) ? rawState.sessions : [];
  let state = {
    ...rawState,
    type: 'smtc',
    available,
    playing: Boolean(rawState.playing ?? rawState.isPlaying),
    isPlaying: Boolean(rawState.playing ?? rawState.isPlaying),
    positionSec: Number(rawState.positionSec ?? rawState.position ?? 0) || 0,
    durationSec: Number(rawState.durationSec ?? rawState.duration ?? 0) || 0,
    capabilities: rawState.capabilities || null,
    sessions,
    artworkUrl: String(rawState.artworkUrl || rawState.thumbnail || ''),
  };

  if (available && (!state.artworkUrl || state.durationSec <= 0)) {
    try {
      const meta = await lookupTrackMetadataOnline(state.title, state.artist);
      if (seq !== smtcEmitSeq) return;
      if (meta?.artworkUrl && !state.artworkUrl) {
        state = { ...state, artworkUrl: meta.artworkUrl, thumbnail: meta.artworkUrl };
      }
      if (meta?.durationSec > 0 && state.durationSec <= 0) {
        state = { ...state, durationSec: meta.durationSec, duration: meta.durationSec };
      }
    } catch {
      // keep base state
    }
  }

  if (seq !== smtcEmitSeq) return;
  lastSmtcSnapshot = state;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('smtc:update', state);
    emitUnifiedTelemetry();
  }
}

async function pollDirectSmtcAndEmit() {
  if (process.platform !== 'win32' || directSmtcPollInFlight) return;
  directSmtcPollInFlight = true;
  try {
    const direct = await readWindowsMediaDirect();
    if (direct && (direct.available || lastSmtcSnapshot?.available)) {
      await enrichAndEmitSmtc(direct);
    }
  } finally {
    directSmtcPollInFlight = false;
  }
}

async function controlWindowsMediaDirect(action, value = 0) {
  if (process.platform !== 'win32') return false;
  const safeAction = String(action || '').replace(/[^a-zA-Z]/g, '');
  const boolVal = typeof value === 'boolean' ? value : false;
  const numVal = Number.isFinite(Number(value)) ? Number(value) : 0;
  const prefIdSafe = String(preferredSmtcAppId || '').replace(/['\r\n]/g, '');
  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
public static class AenzoriaDirectKey {
    [StructLayout(LayoutKind.Sequential)]
    private struct KEYBDINPUT {
        public ushort wVk;
        public ushort wScan;
        public uint dwFlags;
        public uint time;
        public UIntPtr dwExtraInfo;
    }
    [StructLayout(LayoutKind.Explicit)]
    private struct INPUTUNION {
        [FieldOffset(0)] public KEYBDINPUT ki;
        [FieldOffset(0)] public long p0;
        [FieldOffset(8)] public long p1;
        [FieldOffset(16)] public long p2;
        [FieldOffset(24)] public long p3;
    }
    [StructLayout(LayoutKind.Sequential)]
    private struct INPUT {
        public uint type;
        public INPUTUNION U;
    }
    private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")]
    private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);
    [DllImport("user32.dll")]
    private static extern uint MapVirtualKey(uint uCode, uint uMapType);
    [DllImport("user32.dll")]
    private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
    [DllImport("user32.dll")]
    private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")]
    private static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam, uint fuFlags, uint uTimeout, out IntPtr lpdwResult);
    public static void Send(byte vk) {
        byte scan = (byte)(MapVirtualKey(vk, 0) & 0xFF);
        try {
            INPUT[] inputs = new INPUT[2];
            inputs[0].type = 1;
            inputs[0].U.ki.wVk = vk;
            inputs[0].U.ki.wScan = scan;
            inputs[0].U.ki.dwFlags = 0x0001;
            inputs[1].type = 1;
            inputs[1].U.ki.wVk = vk;
            inputs[1].U.ki.wScan = scan;
            inputs[1].U.ki.dwFlags = 0x0003;
            if (SendInput(2, inputs, Marshal.SizeOf(typeof(INPUT))) > 0) return;
        } catch {}
        keybd_event(vk, scan, 0x0001, UIntPtr.Zero);
        System.Threading.Thread.Sleep(22);
        keybd_event(vk, scan, 0x0003, UIntPtr.Zero);
    }
    public static bool SendAppCmd(string hint, int appCmd) {
        string h = (hint ?? "").Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(h)) return false;
        IntPtr lParam = new IntPtr(appCmd << 16);
        bool okAny = false;
        try {
            EnumWindows((hwnd, _) => {
                if (!IsWindowVisible(hwnd)) return true;
                uint pid = 0;
                GetWindowThreadProcessId(hwnd, out pid);
                if (pid == 0) return true;
                Process p = null;
                try {
                    p = Process.GetProcessById((int)pid);
                    string pn = (p != null && p.ProcessName != null) ? p.ProcessName.ToLowerInvariant() : "";
                    if (!string.IsNullOrEmpty(pn) && (pn.Contains(h) || h.Contains(pn))) {
                        IntPtr res;
                        if (SendMessageTimeout(hwnd, 0x0319, hwnd, lParam, 0x0002, 160, out res) != IntPtr.Zero) okAny = true;
                    }
                } catch {
                } finally {
                    if (p != null) { try { p.Dispose(); } catch {} }
                }
                return true;
            }, IntPtr.Zero);
        } catch {}
        return okAny;
    }
}
"@
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*'
}) | Select-Object -First 1
function Wait-WinRtOp($op, $t) {
    if ($null -eq $op -or $null -eq $asTaskGeneric) { return $null }
    $task = $asTaskGeneric.MakeGenericMethod($t).Invoke($null, @($op))
    $task.Wait(1800) | Out-Null
    if ($task.IsCompleted -and -not $task.IsFaulted) { return $task.Result }
    return $null
}
$sub = '${safeAction}'
$val = ${numVal}
$bVal = $${boolVal}
$prefId = '${prefIdSafe}'
$handled = $false
$changed = $false
$multiSessions = $false
$s = $null
$targetId = $prefId
try {
    $mgr = Wait-WinRtOp ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
    if ($null -ne $mgr) {
        $sessions = $mgr.GetSessions()
        if ($null -ne $sessions) {
            $multiSessions = ($sessions.Count -gt 1)
            if ($prefId) {
                foreach ($cand in $sessions) {
                    if ([string]$cand.SourceAppUserModelId -eq $prefId -and [string]($cand.GetPlaybackInfo()).PlaybackStatus -ne 'Closed') { $s = $cand; break }
                }
            }
            if ($null -eq $s) {
                foreach ($cand in $sessions) {
                    if ([string]$cand.SourceAppUserModelId -match 'spotify' -and [string]($cand.GetPlaybackInfo()).PlaybackStatus -eq 'Playing') { $s = $cand; break }
                }
            }
            if ($null -eq $s) {
                foreach ($cand in $sessions) {
                    if ([string]($cand.GetPlaybackInfo()).PlaybackStatus -eq 'Playing') { $s = $cand; break }
                }
            }
        }
        if ($null -eq $s) { $s = $mgr.GetCurrentSession() }
    }
    if ($null -ne $s) {
        $targetId = [string]$s.SourceAppUserModelId
        $beforeStatus = [string]($s.GetPlaybackInfo()).PlaybackStatus
        $beforeProps = Wait-WinRtOp ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
        $beforeTitle = if ($null -ne $beforeProps) { [string]$beforeProps.Title } else { '' }
        $beforePosS = try { [double]($s.GetTimelineProperties()).Position.TotalSeconds } catch { 0 }
        if ($sub -eq 'playPause' -or $sub -eq 'play' -or $sub -eq 'pause') {
            $already = ($sub -eq 'play' -and $beforeStatus -eq 'Playing') -or ($sub -eq 'pause' -and $beforeStatus -ne 'Playing')
            if ($already) {
                $changed = $true; $handled = $true
            } else {
                if ($sub -eq 'play') { $handled = [bool](Wait-WinRtOp ($s.TryPlayAsync()) ([bool])) }
                elseif ($sub -eq 'pause') { $handled = [bool](Wait-WinRtOp ($s.TryPauseAsync()) ([bool])) }
                else { $handled = [bool](Wait-WinRtOp ($s.TryTogglePlayPauseAsync()) ([bool])) }
                if (-not $handled) {
                    $handled = [bool](Wait-WinRtOp ($s.TryTogglePlayPauseAsync()) ([bool]))
                }
                Start-Sleep -Milliseconds 85
                $afterStatus = [string]($s.GetPlaybackInfo()).PlaybackStatus
                $changed = if ($sub -eq 'play') { $afterStatus -eq 'Playing' } elseif ($sub -eq 'pause') { $afterStatus -ne 'Playing' } else { $afterStatus -ne $beforeStatus }
            }
        } elseif ($sub -eq 'next' -or $sub -eq 'prev') {
            if ($sub -eq 'next') { $handled = [bool](Wait-WinRtOp ($s.TrySkipNextAsync()) ([bool])) }
            else { $handled = [bool](Wait-WinRtOp ($s.TrySkipPreviousAsync()) ([bool])) }
            Start-Sleep -Milliseconds 95
            $afterProps = Wait-WinRtOp ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
            $afterTitle = if ($null -ne $afterProps) { [string]$afterProps.Title } else { '' }
            $afterPosS = try { [double]($s.GetTimelineProperties()).Position.TotalSeconds } catch { $beforePosS }
            $changed = ($afterTitle -and $afterTitle -ne $beforeTitle) -or ($sub -eq 'prev' -and $beforePosS -gt 2 -and $afterPosS -lt ($beforePosS - 1.5))
        } elseif ($sub -eq 'seek') {
            $tl = $s.GetTimelineProperties()
            $baseSec = if ($tl.StartTime.TotalSeconds -gt 0) { [double]$tl.StartTime.TotalSeconds } else { 0 }
            $ticks = [int64](($baseSec + [math]::Max(0, $val)) * 10000000)
            $handled = [bool](Wait-WinRtOp ($s.TryChangePlaybackPositionAsync($ticks)) ([bool]))
            $changed = $handled
        } elseif ($sub -eq 'shuffle') {
            $handled = [bool](Wait-WinRtOp ($s.TryChangeShuffleActiveAsync($bVal)) ([bool]))
            $changed = $handled
        } elseif ($sub -eq 'repeat') {
            $mode = if ($bVal) { [Windows.Media.MediaPlaybackAutoRepeatMode]::Track } else { [Windows.Media.MediaPlaybackAutoRepeatMode]::None }
            $handled = [bool](Wait-WinRtOp ($s.TryChangeAutoRepeatModeAsync($mode)) ([bool]))
            if (-not $handled -and $bVal) {
                $handled = [bool](Wait-WinRtOp ($s.TryChangeAutoRepeatModeAsync([Windows.Media.MediaPlaybackAutoRepeatMode]::List)) ([bool]))
            }
            $changed = $handled
        }
    }
} catch {}
if (-not $changed -and ($sub -eq 'playPause' -or $sub -eq 'play' -or $sub -eq 'pause' -or $sub -eq 'next' -or $sub -eq 'prev')) {
    $procHint = if ($targetId -match 'spotify') { 'spotify' } elseif ($targetId -match 'chrome') { 'chrome' } elseif ($targetId -match 'edge|msedge') { 'msedge' } elseif ($targetId -match 'vlc') { 'vlc' } else { 'spotify' }
    $appCmd = if ($sub -eq 'next') { 11 } elseif ($sub -eq 'prev') { 12 } elseif ($sub -eq 'play') { 46 } elseif ($sub -eq 'pause') { 47 } else { 14 }
    $sentApp = [AenzoriaDirectKey]::SendAppCmd($procHint, $appCmd)
    if ($sentApp -and $null -ne $s) {
        Start-Sleep -Milliseconds 80
        if ($sub -eq 'playPause' -or $sub -eq 'play' -or $sub -eq 'pause') {
            $st2 = [string]($s.GetPlaybackInfo()).PlaybackStatus
            $changed = if ($sub -eq 'play') { $st2 -eq 'Playing' } elseif ($sub -eq 'pause') { $st2 -ne 'Playing' } else { $st2 -ne $beforeStatus }
        } else {
            $p2 = Wait-WinRtOp ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
            $t2 = if ($null -ne $p2) { [string]$p2.Title } else { '' }
            $changed = ($t2 -and $t2 -ne $beforeTitle)
        }
    }
    if (-not $changed -and (-not $multiSessions -or $null -eq $s -or $procHint -eq 'spotify')) {
        if ($sub -eq 'next') { [AenzoriaDirectKey]::Send(0xB0) }
        elseif ($sub -eq 'prev') { [AenzoriaDirectKey]::Send(0xB1) }
        else { [AenzoriaDirectKey]::Send(0xB3) }
    }
}
@{ ok = $true } | ConvertTo-Json -Compress
`;
  const res = await runHiddenPowerShellJson(psScript, 4500);
  return Boolean(res?.ok);
}

async function readWin32BatteryDirect() {
  if (process.platform !== 'win32' || directBatteryPollInFlight) return null;
  directBatteryPollInFlight = true;
  try {
    const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
$b = Get-CimInstance -ClassName Win32_Battery | Select-Object -First 1 EstimatedChargeRemaining, BatteryStatus, EstimatedRunTime, TimeToFullCharge
$has = $null -ne $b
$pct = if ($has -and $null -ne $b.EstimatedChargeRemaining) { [math]::Max(0, [math]::Min(100, [int]$b.EstimatedChargeRemaining)) } else { 100 }
$bs = if ($has -and $null -ne $b.BatteryStatus) { [int]$b.BatteryStatus } else { 0 }
$ert = if ($has -and $null -ne $b.EstimatedRunTime -and [int]$b.EstimatedRunTime -lt 14400) { [int]$b.EstimatedRunTime * 60 } else { -1 }
$ttf = if ($has -and $null -ne $b.TimeToFullCharge -and [int]$b.TimeToFullCharge -lt 3600) { [int]$b.TimeToFullCharge * 60 } else { -1 }
$charging = ($bs -eq 2 -or $bs -eq 3 -or $bs -eq 6 -or $bs -eq 7 -or $bs -eq 8 -or $bs -eq 9)
@{ hasBattery = $has; percent = $pct; batteryStatus = $bs; charging = $charging; pluggedIn = $charging; remainingSec = $ert; timeToFullSec = $ttf } | ConvertTo-Json -Compress
`;
    const raw = await runHiddenPowerShellJson(psScript, 3500);
    if (!raw || typeof raw !== 'object') return null;
    const merged = mergePowerWithElectronMonitor(raw);
    const base = lastHardwareSnapshot || {
      brightness: { supported: false, value: 100 },
      wifi: { enabled: false, connected: false, ssid: '', signal: 0, ip: '', adapterName: 'Wi-Fi', networks: [] },
      bluetooth: { supported: false, enabled: false, devices: [] },
    };
    lastHardwareSnapshot = {
      ...base,
      power: merged,
    };
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('system:hardware-update', lastHardwareSnapshot);
    }
    return merged;
  } finally {
    directBatteryPollInFlight = false;
  }
}

const DIRECT_CORE_AUDIO_CS = `
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAudioEndpointVolumeDirect {
    int RegisterControlChangeNotify(IntPtr pNotify);
    int UnregisterControlChangeNotify(IntPtr pNotify);
    int GetChannelCount(out uint pnChannelCount);
    int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
    int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
    int GetMasterVolumeLevel(out float pfLevelDB);
    int GetMasterVolumeLevelScalar(out float pfLevel);
    int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
    int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
    int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
    int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
    int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);
    int GetMute(out bool pbMute);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDeviceDirect {
    int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
}
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDeviceEnumeratorDirect {
    int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices);
    int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDeviceDirect ppEndpoint);
}
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
public class MMDeviceEnumeratorDirectCom {}
public static class AenzoriaCoreAudioDirect {
    private static IAudioEndpointVolumeDirect OpenEp() {
        var enumObj = (IMMDeviceEnumeratorDirect)(new MMDeviceEnumeratorDirectCom());
        IMMDeviceDirect dev = null;
        try { enumObj.GetDefaultAudioEndpoint(0, 1, out dev); } catch { dev = null; }
        if (dev == null) { try { enumObj.GetDefaultAudioEndpoint(0, 0, out dev); } catch { dev = null; } }
        if (dev == null) return null;
        Guid iid = typeof(IAudioEndpointVolumeDirect).GUID;
        object obj;
        dev.Activate(ref iid, 23, IntPtr.Zero, out obj);
        return (IAudioEndpointVolumeDirect)obj;
    }
    public static int GetVol() {
        try {
            var ep = OpenEp();
            if (ep == null) return -1;
            float s; ep.GetMasterVolumeLevelScalar(out s);
            return Math.Max(0, Math.Min(100, (int)Math.Round(s * 100.0)));
        } catch {
            return -1;
        }
    }
    public static bool GetMute() {
        var ep = OpenEp();
        if (ep == null) return false;
        bool m; ep.GetMute(out m);
        return m;
    }
    public static void SetVol(int pct) {
        var ep = OpenEp();
        if (ep == null) return;
        int c = Math.Max(0, Math.Min(100, pct));
        Guid g = Guid.Empty;
        ep.SetMasterVolumeLevelScalar(c / 100.0f, ref g);
        if (c > 0) {
            bool m = false; ep.GetMute(out m);
            if (m) ep.SetMute(false, ref g);
        }
    }
    public static void SetMute(bool m) {
        var ep = OpenEp();
        if (ep == null) return;
        Guid g = Guid.Empty;
        ep.SetMute(m, ref g);
    }
}
`;

async function readWindowsAudioDirect() {
  if (process.platform !== 'win32') return null;
  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -TypeDefinition @'
${DIRECT_CORE_AUDIO_CS}
'@
@{ volume = [AenzoriaCoreAudioDirect]::GetVol(); muted = [AenzoriaCoreAudioDirect]::GetMute() } | ConvertTo-Json -Compress
`;
  return await runHiddenPowerShellJson(psScript, 3000);
}

async function writeWindowsAudioDirect(cmd, value) {
  if (process.platform !== 'win32') return null;
  const isSetVol = cmd === 'setVolume';
  const pct = isSetVol ? Math.max(0, Math.min(100, Math.round(Number(value ?? 50)))) : 0;
  const muteMode =
    cmd === 'toggleMute'
      ? value === true
        ? 'true'
        : value === false
        ? 'false'
        : 'toggle'
      : 'none';
  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -TypeDefinition @'
${DIRECT_CORE_AUDIO_CS}
'@
if ('${isSetVol ? '1' : '0'}' -eq '1') {
    [AenzoriaCoreAudioDirect]::SetVol(${pct})
} elseif ('${muteMode}' -ne 'none') {
    if ('${muteMode}' -eq 'toggle') {
        $cur = [AenzoriaCoreAudioDirect]::GetMute()
        [AenzoriaCoreAudioDirect]::SetMute((-not $cur))
    } elseif ('${muteMode}' -eq 'true') {
        [AenzoriaCoreAudioDirect]::SetMute($true)
    } else {
        [AenzoriaCoreAudioDirect]::SetMute($false)
    }
}
@{ volume = [AenzoriaCoreAudioDirect]::GetVol(); muted = [AenzoriaCoreAudioDirect]::GetMute() } | ConvertTo-Json -Compress
`;
  return await runHiddenPowerShellJson(psScript, 3500);
}

async function pollDirectAudioAndEmit(force = false) {
  if (process.platform !== 'win32' || directAudioPollInFlight) return;
  directAudioPollInFlight = true;
  try {
    const res = await readWindowsAudioDirect();
    if (!res || typeof res.volume !== 'number' || res.volume < 0 || res.volume > 100) return;
    const nextVol = Math.max(0, Math.min(100, Math.round(res.volume)));
    const nextMuted = Boolean(res.muted);
    const changed =
      force ||
      !lastAudioSnapshot ||
      lastAudioSnapshot.volume !== nextVol ||
      Boolean(lastAudioSnapshot.muted) !== nextMuted;
    if (changed) {
      lastAudioSnapshot = {
        volume: nextVol,
        muted: nextMuted,
        outputName: lastAudioSnapshot?.outputName || '',
        outputs: Array.isArray(lastAudioSnapshot?.outputs) ? lastAudioSnapshot.outputs : [],
      };
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('system:audio-update', lastAudioSnapshot);
        emitUnifiedTelemetry();
      }
    }
  } finally {
    directAudioPollInFlight = false;
  }
}

function buildUnifiedTelemetrySnapshot() {
  const power = mergePowerWithElectronMonitor(lastHardwareSnapshot?.power || null);
  const audio = lastAudioSnapshot || { volume: 75, muted: false };
  const mediaSnap = lastSmtcSnapshot || {
    available: false,
    playing: false,
    title: '',
    artist: '',
    artworkUrl: '',
    sourceLabel: '',
    positionSec: 0,
    durationSec: 0,
  };
  const wifi = lastHardwareSnapshot?.wifi || {
    enabled: true,
    connected: false,
    ssid: '',
    signal: 0,
  };
  const brightness =
    typeof lastHardwareSnapshot?.brightness?.value === 'number'
      ? Math.max(0, Math.min(100, Math.round(lastHardwareSnapshot.brightness.value)))
      : 100;

  return {
    battery: {
      percent: power.percent,
      isCharging: Boolean(power.pluggedIn ?? power.charging),
      hasBattery: Boolean(power.hasBattery),
      pluggedIn: Boolean(power.pluggedIn ?? power.charging),
      remainingSec: Number(power.remainingSec ?? -1),
      timeToFullSec: Number(power.timeToFullSec ?? -1),
    },
    volume: {
      level: Math.max(0, Math.min(100, Math.round(Number(audio.volume ?? 100)))),
      muted: Boolean(audio.muted),
    },
    media: {
      isPlaying: Boolean(mediaSnap.playing ?? mediaSnap.isPlaying),
      playing: Boolean(mediaSnap.playing ?? mediaSnap.isPlaying),
      available: Boolean(mediaSnap.available && mediaSnap.title),
      title: String(mediaSnap.title || ''),
      artist: String(mediaSnap.artist || ''),
      album: String(mediaSnap.album || ''),
      coverUrl: String(mediaSnap.artworkUrl || mediaSnap.thumbnail || ''),
      app: String(mediaSnap.sourceLabel || mediaSnap.sourceApp || ''),
      sourceApp: String(mediaSnap.sourceApp || ''),
      sourceLabel: String(mediaSnap.sourceLabel || ''),
      shuffleActive: typeof mediaSnap.shuffleActive === 'boolean' ? mediaSnap.shuffleActive : undefined,
      repeatMode: typeof mediaSnap.repeatMode === 'string' ? mediaSnap.repeatMode : undefined,
      capabilities: mediaSnap.capabilities || undefined,
      sessions: Array.isArray(mediaSnap.sessions) ? mediaSnap.sessions : [],
      positionSec: Number(mediaSnap.positionSec ?? 0) || 0,
      durationSec: Number(mediaSnap.durationSec ?? 0) || 0,
    },
    wifi: {
      enabled: Boolean(wifi.enabled),
      connected: Boolean(wifi.connected),
      ssid: String(wifi.ssid || ''),
      signal: Number(wifi.signal ?? 0) || 0,
    },
    brightness,
  };
}

function emitUnifiedTelemetry() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    mainWindow.webContents.send('telemetry-update', buildUnifiedTelemetrySnapshot());
  } catch {
    // ignore closed renderer
  }
}

async function pollUnifiedTelemetryDirect() {
  if (process.platform !== 'win32') return buildUnifiedTelemetrySnapshot();
  if (unifiedTelemetryPollInFlight) return buildUnifiedTelemetrySnapshot();
  unifiedTelemetryPollInFlight = true;
  try {
    const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -TypeDefinition @'
${DIRECT_CORE_AUDIO_CS}
'@
$b = Get-CimInstance -ClassName Win32_Battery | Select-Object -First 1 EstimatedChargeRemaining, BatteryStatus, EstimatedRunTime, TimeToFullCharge
$hasBat = $null -ne $b
$batPct = if ($hasBat -and $null -ne $b.EstimatedChargeRemaining) { [math]::Max(0, [math]::Min(100, [int]$b.EstimatedChargeRemaining)) } else { 100 }
$batSt = if ($hasBat -and $null -ne $b.BatteryStatus) { [int]$b.BatteryStatus } else { 0 }
$batErt = if ($hasBat -and $null -ne $b.EstimatedRunTime -and [int]$b.EstimatedRunTime -lt 14400) { [int]$b.EstimatedRunTime * 60 } else { -1 }
$batTtf = if ($hasBat -and $null -ne $b.TimeToFullCharge -and [int]$b.TimeToFullCharge -lt 3600) { [int]$b.TimeToFullCharge * 60 } else { -1 }
$batChg = ($batSt -eq 2 -or $batSt -eq 3 -or $batSt -eq 6 -or $batSt -eq 7 -or $batSt -eq 8 -or $batSt -eq 9)

$vol = [AenzoriaCoreAudioDirect]::GetVol()
$muted = [AenzoriaCoreAudioDirect]::GetMute()

$bright = 100
$brightSupported = $false
try {
    $brObj = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness | Where-Object { $_.Active -ne $false } | Select-Object -First 1
    if ($null -ne $brObj) { $bright = [int]$brObj.CurrentBrightness; $brightSupported = $true }
} catch {}

$wifiEnabled = $true
$wifiConnected = $false
$wifiSsid = ''
$wifiSignal = 0
try {
    $wlan = (netsh wlan show interfaces) -join "\`n"
    if ($wlan -match '(?i)(?:State|Estado)\s*:\s*(?:connected|conectado)') {
        $wifiConnected = $true
        if ($wlan -match '(?m)^\s*SSID\s*:\s*(.+)$') { $wifiSsid = $Matches[1].Trim() }
        if ($wlan -match '(?m)^\s*(?:Signal|Se[^\r\n:]*al)\s*:\s*(\d+)\s*%') { $wifiSignal = [int]$Matches[1] }
    } elseif ($wlan -match '(?i)disconnected|desconectado') {
        $wifiConnected = $false
    }
} catch {}

$mediaOut = @{ available = $false; playing = $false; title = ''; artist = ''; album = ''; positionSec = 0; durationSec = 0; sourceApp = ''; sourceLabel = ''; artworkUrl = '' }
try {
    $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
    $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*'
    }) | Select-Object -First 1
    function Wait-WinRtOp($op, $t) {
        if ($null -eq $op -or $null -eq $asTaskGeneric) { return $null }
        $task = $asTaskGeneric.MakeGenericMethod($t).Invoke($null, @($op))
        $task.Wait(1200) | Out-Null
        if ($task.IsCompleted -and -not $task.IsFaulted) { return $task.Result }
        return $null
    }
    $mgr = Wait-WinRtOp ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
    if ($null -ne $mgr) {
        $sessions = $mgr.GetSessions()
        $curr = $mgr.GetCurrentSession()
        $best = $null
        if ($null -ne $sessions) {
            foreach ($s in $sessions) {
                $pb = $s.GetPlaybackInfo()
                $id = [string]$s.SourceAppUserModelId
                if ([string]$pb.PlaybackStatus -eq 'Playing' -and $id -match 'spotify') { $best = $s; break }
            }
            if ($null -eq $best) {
                foreach ($s in $sessions) {
                    $pb = $s.GetPlaybackInfo()
                    if ([string]$pb.PlaybackStatus -eq 'Playing') { $best = $s; break }
                }
            }
        }
        if ($null -eq $best) { $best = $curr }
        if ($null -ne $best) {
            $props = Wait-WinRtOp ($best.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
            $pb = $best.GetPlaybackInfo()
            $tl = $best.GetTimelineProperties()
            $title = if ($null -ne $props) { [string]$props.Title } else { '' }
            $artist = if ($null -ne $props) { [string]$props.Artist } else { '' }
            $album = if ($null -ne $props) { [string]$props.AlbumTitle } else { '' }
            $status = if ($null -ne $pb) { [string]$pb.PlaybackStatus } else { '' }
            if ($title -and $status -ne 'Closed') {
                $startS = if ($null -ne $tl) { [double]$tl.StartTime.TotalSeconds } else { 0 }
                $endS = if ($null -ne $tl) { [double]$tl.EndTime.TotalSeconds } else { 0 }
                $posS = if ($null -ne $tl) { [double]$tl.Position.TotalSeconds } else { 0 }
                $durS = if ($endS -gt $startS) { $endS - $startS } else { $endS }
                if ($startS -gt 0 -and $posS -ge $startS) { $posS = $posS - $startS }
                $appId = [string]$best.SourceAppUserModelId
                $lbl = if ($appId -match 'spotify') { 'Spotify' } elseif ($appId -match 'chrome') { 'Chrome' } elseif ($appId -match 'edge') { 'Edge' } else { 'Windows' }
                $mediaOut = @{
                    available = $true
                    playing = ($status -eq 'Playing')
                    title = $title
                    artist = $artist
                    album = $album
                    positionSec = [math]::Max(0, [math]::Round($posS, 1))
                    durationSec = [math]::Max(0, [math]::Round($durS, 1))
                    sourceApp = $appId
                    sourceLabel = $lbl
                    artworkUrl = ''
                }
            }
        }
    }
} catch {}
if (-not $mediaOut.available) {
    $sp = Get-Process -Name 'Spotify' | Where-Object { $_.MainWindowTitle } | Select-Object -First 1
    if ($null -ne $sp) {
        $wt = ([string]$sp.MainWindowTitle).Trim()
        if ($wt -and $wt -notmatch '^(Spotify(\s+(Free|Premium))?)$') {
            $idx = $wt.IndexOf(' - ')
            if ($idx -gt 0 -and ($idx + 3) -lt $wt.Length) {
                $mediaOut = @{
                    available = $true
                    playing = $true
                    title = $wt.Substring($idx + 3).Trim()
                    artist = $wt.Substring(0, $idx).Trim()
                    album = ''
                    positionSec = 0
                    durationSec = 0
                    sourceApp = 'Spotify.exe'
                    sourceLabel = 'Spotify'
                    artworkUrl = ''
                }
            }
        }
    }
}
@{
    battery = @{ hasBattery = $hasBat; percent = $batPct; batteryStatus = $batSt; charging = $batChg; pluggedIn = $batChg; remainingSec = $batErt; timeToFullSec = $batTtf }
    volume = @{ level = $vol; muted = $muted }
    media = $mediaOut
    wifi = @{ enabled = $wifiEnabled; connected = $wifiConnected; ssid = $wifiSsid; signal = $wifiSignal }
    brightness = @{ supported = $brightSupported; value = $bright }
} | ConvertTo-Json -Compress -Depth 4
`;
    const raw = await runHiddenPowerShellJson(psScript, 4200);
    if (raw && typeof raw === 'object') {
      if (raw.battery) {
        const mergedPower = mergePowerWithElectronMonitor(raw.battery);
        const base = lastHardwareSnapshot || {
          brightness: { supported: false, value: 100 },
          wifi: { enabled: true, connected: false, ssid: '', signal: 0, ip: '', adapterName: 'Wi-Fi', networks: [] },
          bluetooth: { supported: false, enabled: false, devices: [] },
        };
        lastHardwareSnapshot = {
          ...base,
          power: mergedPower,
          brightness: raw.brightness
            ? { supported: Boolean(raw.brightness.supported), value: Number(raw.brightness.value ?? base.brightness?.value ?? 100) }
            : base.brightness,
          wifi: raw.wifi
            ? {
                ...(base.wifi || {}),
                enabled: Boolean(raw.wifi.enabled),
                connected: Boolean(raw.wifi.connected),
                ssid: String(raw.wifi.ssid || ''),
                signal: Number(raw.wifi.signal ?? 0) || 0,
              }
            : base.wifi,
        };
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('system:hardware-update', lastHardwareSnapshot);
        }
      }
      if (raw.volume && typeof raw.volume.level === 'number' && raw.volume.level >= 0 && raw.volume.level <= 100) {
        lastAudioSnapshot = {
          volume: Math.max(0, Math.min(100, Math.round(raw.volume.level))),
          muted: Boolean(raw.volume.muted),
          outputName: lastAudioSnapshot?.outputName || '',
          outputs: Array.isArray(lastAudioSnapshot?.outputs) ? lastAudioSnapshot.outputs : [],
        };
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('system:audio-update', lastAudioSnapshot);
        }
      }
      if (raw.media && (raw.media.available || lastSmtcSnapshot?.available)) {
        await enrichAndEmitSmtc(raw.media);
      }
      emitUnifiedTelemetry();
    }
    return buildUnifiedTelemetrySnapshot();
  } finally {
    unifiedTelemetryPollInFlight = false;
  }
}

async function lookupLyricsOnline(rawArtist, rawTitle, rawAlbum, rawDuration) {
  const title = String(rawTitle || '').trim().slice(0, 180);
  const artist = String(rawArtist || '').trim().slice(0, 160);
  const album = String(rawAlbum || '').trim().slice(0, 160);
  const duration = Number(rawDuration || 0);
  if (!title) return { syncedLyrics: '', plainLyrics: '' };

  const key = `${artist.toLowerCase()}::${title.toLowerCase()}::${Math.round(duration || 0)}`;
  if (desktopLyricsCache.has(key)) {
    return desktopLyricsCache.get(key);
  }

  const headers = { 'User-Agent': 'AENZORIA/1.5.2' };
  let networkFailed = false;

  if (artist) {
    try {
      const params = new URLSearchParams({
        artist_name: artist,
        track_name: title,
      });
      if (album) params.set('album_name', album);
      if (duration > 0) params.set('duration', String(Math.round(duration)));
      const r1 = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
        headers,
        signal: AbortSignal.timeout(6000),
      });
      if (r1.ok) {
        const d1 = await r1.json();
        if (d1?.syncedLyrics || d1?.plainLyrics) {
          const out = {
            syncedLyrics: String(d1.syncedLyrics || ''),
            plainLyrics: String(d1.plainLyrics || ''),
          };
          if (desktopLyricsCache.size >= 25) {
            const oldest = desktopLyricsCache.keys().next().value;
            if (oldest) desktopLyricsCache.delete(oldest);
          }
          desktopLyricsCache.set(key, out);
          return out;
        }
      } else if (r1.status >= 500) {
        networkFailed = true;
      }
    } catch {
      networkFailed = true;
    }
  }

  try {
    const q = `${artist} ${title}`.trim();
    const r2 = await fetch(
      `https://lrclib.net/api/search?${new URLSearchParams({ q }).toString()}`,
      {
        headers,
        signal: AbortSignal.timeout(6000),
      }
    );
    if (r2.ok) {
      const arr = await r2.json();
      if (Array.isArray(arr)) {
        const hit =
          arr.find((it) => it && it.syncedLyrics) ||
          arr.find((it) => it && it.plainLyrics);
        if (hit) {
          const out = {
            syncedLyrics: String(hit.syncedLyrics || ''),
            plainLyrics: String(hit.plainLyrics || ''),
          };
          if (desktopLyricsCache.size >= 25) {
            const oldest = desktopLyricsCache.keys().next().value;
            if (oldest) desktopLyricsCache.delete(oldest);
          }
          desktopLyricsCache.set(key, out);
          return out;
        }
      }
      const emptyOut = { syncedLyrics: '', plainLyrics: '' };
      if (desktopLyricsCache.size >= 25) {
        const oldest = desktopLyricsCache.keys().next().value;
        if (oldest) desktopLyricsCache.delete(oldest);
      }
      desktopLyricsCache.set(key, emptyOut);
      return emptyOut;
    } else if (r2.status >= 500) {
      networkFailed = true;
    }
  } catch {
    networkFailed = true;
  }

  return networkFailed
    ? { syncedLyrics: '', plainLyrics: '', offline: true }
    : { syncedLyrics: '', plainLyrics: '' };
}

function createWindow() {
  const iconPath = resolveAssetPath('assets', 'aenzoria_icono.png');
  const initialBounds = computeWindowBounds('compact', {
    width: CLOSED_HIT_WIDTH,
    height: CLOSED_HIT_HEIGHT,
  });

  mainWindow = new BrowserWindow({
    x: initialBounds.x,
    y: initialBounds.y,
    width: initialBounds.width,
    height: initialBounds.height,
    show: false,
    focusable: false,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    autoHideMenuBar: true,
    title: '',
    backgroundColor: '#00000000',
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: true,
    },
  });

  mainWindow.removeMenu?.();
  mainWindow.setMenuBarVisibility(false);
  mainWindow.setBackgroundColor('#00000000');
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setSkipTaskbar(true);
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  applyIgnoreMouse(true, true, true);

  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault();
  });

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.setTitle('');
    mainWindow.removeMenu?.();
    mainWindow.setMenuBarVisibility(false);
    mainWindow.setBackgroundColor('#00000000');
    mainWindow.showInactive();
    mainWindow.setAlwaysOnTop(true, 'screen-saver');
    mainWindow.setSkipTaskbar(true);
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    startNusaHitTestLoop();
  });

  mainWindow.on('blur', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (lastNotchMode === 'overlay') return;
    if (isWindowsTouchKeyboardProc(lastForegroundProc)) return;
    isRendererInputFocused = false;
    if (lastWindowFocusable) {
      lastWindowFocusable = false;
      mainWindow.setFocusable(false);
      mainWindow.setSkipTaskbar(true);
    }
    const cursorOutside = !isCursorInsideNotchCard(0);
    if (
      isNotchExpanded &&
      !isNotchPinned &&
      Date.now() > suppressNextBlurCollapseUntil &&
      cursorOutside
    ) {
      collapseNotchFromExternalTrigger('blur', lastForegroundProc);
    } else if (cursorOutside) {
      applyIgnoreMouse(true, true);
    }
  });

  const devUrl = process.env.AENZORIA_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.on('did-finish-load', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setTitle('');
    }
    broadcastDisplays();
    if (lastTimeConfig && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('system:time-sync', lastTimeConfig);
    }
    if (lastAudioSnapshot && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('system:audio-update', lastAudioSnapshot);
    }
    if (lastHardwareSnapshot && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('system:hardware-update', lastHardwareSnapshot);
    }
    emitUnifiedTelemetry();
    sendBridgeCommand({ cmd: 'refreshSystem', scanWifi: false });
  });

  mainWindow.webContents.on('render-process-gone', (_ev, details) => {
    if (details.reason !== 'clean-exit' && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.reload();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      const h = parsed.hostname.toLowerCase();
      const allowedHost = ['google.com', 'firebaseapp.com', 'spotify.com'].some(
        (d) => h === d || h.endsWith(`.${d}`)
      );
      if (parsed.protocol === 'https:' && allowedHost) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            frame: true,
            transparent: false,
            alwaysOnTop: false,
            skipTaskbar: false,
            center: true,
            resizable: true,
            backgroundColor: '#111218',
          },
        };
      }
      if (parsed.protocol === 'https:') {
        shell.openExternal(url);
      }
    } catch {
      // ignore invalid url
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  const iconPath = resolveAssetPath('assets', 'aenzoria_icono.png');
  const iconImg = nativeImage.createFromPath(iconPath);
  tray = new Tray(
    iconImg.isEmpty()
      ? nativeImage.createEmpty()
      : iconImg.resize({ width: 16, height: 16 })
  );
  tray.setToolTip('AENZORIA — Dynamic Island Desktop');

  const sendAction = (action) => {
    if (!mainWindow || mainWindow.isDestroyed()) createWindow();
    if (action?.type === 'open-settings' || action?.type === 'open-ocr') {
      lastWindowFocusable = true;
      mainWindow.setFocusable(true);
      mainWindow.setSkipTaskbar(true);
      mainWindow.show();
      mainWindow.focus();
    } else {
      mainWindow.showInactive();
    }
    mainWindow.webContents.send('app:global-action', action);
  };

  const menu = Menu.buildFromTemplate([
    {
      label: 'Abrir AENZORIA',
      click: () => sendAction({ type: 'toggle-notch' }),
    },
    {
      label: 'Mascota y poses',
      click: () => sendAction({ type: 'open-settings', section: 'mascot' }),
    },
    {
      label: 'Configuración',
      click: () => sendAction({ type: 'open-settings', section: 'general' }),
    },
    {
      label: 'Capturar texto (Ctrl+Alt+T)',
      click: () => sendAction({ type: 'open-ocr' }),
    },
    { type: 'separator' },
    {
      label: 'Reiniciar',
      click: () => {
        app.relaunch();
        app.exit(0);
      },
    },
    {
      label: 'Salir',
      click: () => app.quit(),
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('click', () => {
    sendAction({ type: 'toggle-notch' });
  });
}

function registerShortcuts() {
  globalShortcut.unregisterAll();
  globalShortcut.register('CommandOrControl+Alt+Space', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    lastWindowFocusable = true;
    mainWindow.setFocusable(true);
    mainWindow.setSkipTaskbar(true);
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('app:global-action', { type: 'open-chat' });
  });

  globalShortcut.register('CommandOrControl+Alt+T', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    lastWindowFocusable = true;
    mainWindow.setFocusable(true);
    mainWindow.setSkipTaskbar(true);
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('app:global-action', { type: 'open-ocr' });
  });
}

function registerIpc() {
  ipcMain.on('notch:set-bounds', (_event, payload) => {
    if (!payload) return;
    const mode = payload.mode || lastNotchMode;
    const opts = payload.options || lastNotchOptions;
    // Prevent stale expanded bounds IPC from re-opening right after a collapse began
    if (mode === 'expanded' && !isNotchExpanded && Date.now() < collapsingUntilMs) {
      return;
    }
    const prevExpanded = isNotchExpanded;
    isNotchExpanded = mode === 'expanded';
    if (mode === 'expanded') {
      collapsingUntilMs = 0;
      lastExpandedOptions = { ...lastExpandedOptions, ...opts };
      if (!prevExpanded) {
        expandedAtMs = Date.now();
        hitEnterSinceMs = 0;
        hitOutsideSinceMs = 0;
      }
    } else if (mode === 'compact') {
      if (forceCollapseBoundsTimer) {
        clearTimeout(forceCollapseBoundsTimer);
        forceCollapseBoundsTimer = null;
      }
      if (!opts?.hud && !opts?.hapticMenu) {
        lastCompactOptions = { ...lastCompactOptions, ...opts };
      } else {
        lastCompactOptions = {
          ...lastCompactOptions,
          pos: opts.pos || lastCompactOptions.pos,
          style: opts.style || lastCompactOptions.style,
          monitor: opts.monitor ?? lastCompactOptions.monitor,
          offsetY: opts.offsetY ?? lastCompactOptions.offsetY,
          openMode: opts.openMode || lastCompactOptions.openMode,
          autoClose: opts.autoClose ?? lastCompactOptions.autoClose,
        };
      }
      if (prevExpanded) {
        hitEnterSinceMs = 0;
        hitOutsideSinceMs = 0;
        suppressAutoExpandUntilMs = Date.now() + 700;
      }
    }
    if (typeof opts?.pinned === 'boolean') {
      isNotchPinned = opts.pinned;
    }
    if (isNotchExpanded && forceCollapseBoundsTimer) {
      clearTimeout(forceCollapseBoundsTimer);
      forceCollapseBoundsTimer = null;
    }
    applyWindowBounds(mode, opts);
    if (mode === 'overlay' || isNotchExpanded) {
      applyIgnoreMouse(false);
    } else if (!opts?.hapticMenu) {
      applyIgnoreMouse(true, true);
    }
  });

  ipcMain.on('notch:set-pinned', (_event, pinned) => {
    isNotchPinned = Boolean(pinned);
    hitOutsideSinceMs = 0;
    if (
      !isNotchPinned &&
      isNotchExpanded &&
      lastNotchMode !== 'overlay' &&
      !isCursorInsideNotchCard(OPEN_SAFETY_MARGIN_PX)
    ) {
      setNotchExpandedFromMain(false, 'unpin-outside');
    }
  });

  ipcMain.on('notch:card-rect', (_event, rect) => {
    if (
      rect &&
      typeof rect.left === 'number' &&
      typeof rect.top === 'number' &&
      typeof rect.right === 'number' &&
      typeof rect.bottom === 'number'
    ) {
      lastCardRect = {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      };
    } else {
      lastCardRect = null;
    }
  });

  ipcMain.handle('display:get-all', () => getDisplaysSnapshot());

  ipcMain.handle('display:sync', (_event, options) => {
    applyWindowBounds(lastNotchMode, options ? { ...lastNotchOptions, ...options } : lastNotchOptions);
    return getDisplaysSnapshot();
  });

  ipcMain.on('notch:ignore-mouse-events', (_event, payload) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (lastNotchMode === 'overlay') {
      applyIgnoreMouse(false);
      return;
    }
    let ignore = Boolean(payload?.ignore);
    if (ignore && (isTouchActive() || (isNotchExpanded && isCursorInsideNotchCard(OPEN_SAFETY_MARGIN_PX)))) {
      ignore = false;
    }
    const forward = payload?.forward !== false;
    if (ignore && mainWindow.isFocused() && !isCursorInsideNotchCard() && !isNotchExpanded) {
      mainWindow.blur();
    }
    applyIgnoreMouse(ignore, forward, Boolean(payload?.force));
  });

  ipcMain.on('notch:touch-active', (_event, active) => {
    touchActiveUntil = active ? Date.now() + 2500 : 0;
    if (active && mainWindow && !mainWindow.isDestroyed()) {
      applyIgnoreMouse(false);
    }
  });

  ipcMain.on('notch:set-focusable', (_event, payload) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const allow =
      typeof payload === 'object' && payload !== null
        ? Boolean(payload.focusable)
        : Boolean(payload);
    const focusNow =
      typeof payload === 'object' &&
      payload !== null &&
      Boolean(payload.focusNow);
    isRendererInputFocused = allow && isNotchExpanded;
    if (allow !== lastWindowFocusable) {
      if (!allow) {
        suppressNextBlurCollapseUntil = Date.now() + 300;
      }
      lastWindowFocusable = allow;
      if (!allow && mainWindow.isFocused() && !isCursorInsideNotchCard()) {
        mainWindow.blur();
      }
      mainWindow.setFocusable(allow);
      mainWindow.setSkipTaskbar(true);
    }
    if (allow && focusNow && !mainWindow.isFocused()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  ipcMain.handle('app:set-auto-launch', (_event, enabled) => {
    try {
      app.setLoginItemSettings({
        openAtLogin: Boolean(enabled),
        path: process.execPath,
      });
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('app:get-auto-launch', () => {
    try {
      return Boolean(app.getLoginItemSettings().openAtLogin);
    } catch {
      return false;
    }
  });

  ipcMain.handle('smtc:control', async (_event, payload) => {
    const action = String(payload?.command || '');
    if (
      ![
        'playPause',
        'play',
        'pause',
        'next',
        'prev',
        'seek',
        'shuffle',
        'repeat',
        'refresh',
        'selectSession',
      ].includes(action)
    ) {
      return false;
    }
    const rawVal = payload?.value;
    const value =
      typeof rawVal === 'boolean' || typeof rawVal === 'string'
        ? rawVal
        : Number.isFinite(Number(rawVal))
        ? Number(rawVal)
        : 0;
    if (action === 'selectSession') {
      preferredSmtcAppId = String(value || '');
    }
    const sent = sendBridgeCommand({
      cmd: 'smtc',
      action,
      value,
    });
    if (!sent && action !== 'refresh' && action !== 'selectSession') {
      await controlWindowsMediaDirect(action, value);
    }
    if (action === 'refresh' || !sent) {
      void pollDirectSmtcAndEmit();
    } else {
      setTimeout(() => {
        if (!sendBridgeCommand({ cmd: 'smtc', action: 'refresh', value: 0 })) {
          void pollDirectSmtcAndEmit();
        }
      }, 150);
    }
    return sent || action === 'refresh' || (action === 'selectSession' && Boolean(preferredSmtcAppId));
  });

  ipcMain.handle('media:lookup-artwork', async (_event, payload) => {
    try {
      return await lookupArtworkOnline(payload?.title, payload?.artist);
    } catch {
      return null;
    }
  });

  ipcMain.handle('media:lookup-lyrics', async (_event, payload) => {
    try {
      return await lookupLyricsOnline(
        payload?.artist,
        payload?.title,
        payload?.album,
        payload?.duration
      );
    } catch {
      return { syncedLyrics: '', plainLyrics: '', offline: true };
    }
  });

  ipcMain.handle('system:command', async (_event, payload) => {
    if (!payload || typeof payload.cmd !== 'string') return false;
    const allowed = [
      'setVolume',
      'toggleMute',
      'setAudioOutput',
      'setBrightness',
      'toggleWifi',
      'scanWifi',
      'connectWifi',
      'toggleBluetooth',
      'toggleBluetoothDevice',
      'refreshPower',
      'refreshSystem',
    ];
    if (!allowed.includes(payload.cmd)) return false;
    const sent = sendBridgeCommand(payload);
    if (payload.cmd === 'setVolume' || payload.cmd === 'toggleMute') {
      if (!sent) {
        const res = await writeWindowsAudioDirect(payload.cmd, payload.value);
        if (res && typeof res.volume === 'number' && res.volume >= 0 && res.volume <= 100 && mainWindow && !mainWindow.isDestroyed()) {
          lastAudioSnapshot = {
            volume: Math.max(0, Math.min(100, Math.round(res.volume))),
            muted: Boolean(res.muted),
            outputName: lastAudioSnapshot?.outputName || '',
            outputs: Array.isArray(lastAudioSnapshot?.outputs) ? lastAudioSnapshot.outputs : [],
          };
          mainWindow.webContents.send('system:audio-update', lastAudioSnapshot);
        }
        return Boolean(res);
      }
      return true;
    }
    if (payload.cmd === 'refreshPower' && !sent) {
      void readWin32BatteryDirect();
      return true;
    }
    if (payload.cmd === 'refreshSystem' && !sent) {
      void pollUnifiedTelemetryDirect();
      return true;
    }
    return sent;
  });

  ipcMain.handle('telemetry:get', async () => {
    if (!lastHardwareSnapshot?.power || !lastAudioSnapshot) {
      return await pollUnifiedTelemetryDirect();
    }
    return buildUnifiedTelemetrySnapshot();
  });

  ipcMain.handle('media:command', async (_event, cmd) => {
    const raw = String(cmd || '').trim();
    const action =
      raw === 'play-pause'
        ? 'playPause'
        : ['playPause', 'play', 'pause', 'next', 'prev', 'refresh'].includes(raw)
        ? raw
        : 'playPause';
    const sent = sendBridgeCommand({ cmd: 'smtc', action, value: 0 });
    if (!sent && action !== 'refresh') {
      await controlWindowsMediaDirect(action, 0);
    }
    setTimeout(() => {
      if (!sendBridgeCommand({ cmd: 'smtc', action: 'refresh', value: 0 })) {
        void pollUnifiedTelemetryDirect();
      } else {
        emitUnifiedTelemetry();
      }
    }, 150);
    return true;
  });

  ipcMain.handle('network:toggle', async (_event, payload) => {
    const kind = String(payload?.type || 'wifi').toLowerCase();
    if (kind === 'bluetooth') {
      const target =
        typeof payload?.enabled === 'boolean'
          ? payload.enabled
          : !Boolean(lastHardwareSnapshot?.bluetooth?.enabled);
      return sendBridgeCommand({ cmd: 'toggleBluetooth', value: Boolean(target) });
    }
    const target =
      typeof payload?.enabled === 'boolean'
        ? payload.enabled
        : !Boolean(lastHardwareSnapshot?.wifi?.enabled);
    return sendBridgeCommand({ cmd: 'toggleWifi', value: Boolean(target) });
  });

  ipcMain.on('notch:cursor-tracking', (_event, enabled) => {
    if (cursorTrackTimer) {
      clearInterval(cursorTrackTimer);
      cursorTrackTimer = null;
    }
    if (!enabled) return;

    cursorTrackTimer = setInterval(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const pt = screen.getCursorScreenPoint();
      if (
        Math.abs(pt.x - lastCursorPt.x) < 20 &&
        Math.abs(pt.y - lastCursorPt.y) < 20
      ) {
        return;
      }
      lastCursorPt = pt;
      const disp = getTargetDisplay(lastNotchOptions.monitor || 0);
      const wa = disp.workArea;
      const winBounds = mainWindow.getBounds();
      const originX = winBounds.x + winBounds.width / 2;
      const originY = winBounds.y + 20;
      const nx = Math.max(-1, Math.min(1, (pt.x - originX) / Math.max(220, wa.width * 0.42)));
      const ny = Math.max(-1, Math.min(1, (pt.y - originY) / Math.max(180, wa.height * 0.45)));
      mainWindow.webContents.send('cursor:move', { nx, ny });
    }, 180);
  });

  ipcMain.on('shelf:start-drag', (event, { filePath, previewUrl }) => {
    try {
      const target = String(filePath || '');
      if (!target || !path.isAbsolute(target) || !fs.existsSync(target)) return;
      let icon = nativeImage.createEmpty();
      if (typeof previewUrl === 'string' && previewUrl.startsWith('data:image/')) {
        icon = nativeImage.createFromDataURL(previewUrl).resize({ width: 48, height: 48 });
      } else {
        const fallback = resolveAssetPath('assets', 'aenzoria_icono.png');
        icon = nativeImage.createFromPath(fallback).resize({ width: 32, height: 32 });
      }
      event.sender.startDrag({ file: target, icon });
    } catch {
      // ignore drag errors
    }
  });

  ipcMain.handle('system:launch-app', async (_event, appKey) => {
    const key = String(appKey || '');
    const exeMap = {
      calculator: 'calc.exe',
      notepad: 'notepad.exe',
      explorer: 'explorer.exe',
      paint: 'mspaint.exe',
      taskmgr: 'taskmgr.exe',
      terminal: 'wt.exe',
      sndvol: 'sndvol.exe',
    };
    const uriMap = {
      spotify: 'spotify:',
      settings: 'ms-settings:',
      bluetooth: 'ms-settings:bluetooth',
      wifi: 'ms-settings:network-wifi',
      sound: 'ms-settings:sound',
      display: 'ms-settings:display',
    };

    try {
      if (uriMap[key]) {
        await shell.openExternal(uriMap[key]);
        return true;
      }
      if (exeMap[key] && process.platform === 'win32') {
        const child = spawn(exeMap[key], [], {
          detached: true,
          stdio: 'ignore',
          windowsHide: false,
        });
        child.unref();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  });

  ipcMain.on('app:trim-memory', () => {
    try {
      mainWindow?.webContents.session.clearCodeCaches({}).catch(() => {});
    } catch {
      // ignore
    }
  });

  ipcMain.handle('ocr:capture-screen', async (_event, monitorIdx) => {
    const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
    try {
      const display = getTargetDisplay(
        typeof monitorIdx === 'number' ? monitorIdx : lastNotchOptions.monitor || 0
      );
      const { width, height } = display.size;
      const scale = display.scaleFactor || 1;
      if (win) {
        win.setOpacity(0);
        await new Promise((r) => setTimeout(r, 35));
      }
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: {
          width: Math.round(width * scale),
          height: Math.round(height * scale),
        },
      });
      if (!sources.length) return null;
      const matched =
        sources.find((s) => s.display_id === String(display.id)) || sources[0];
      return matched.thumbnail.toDataURL();
    } catch {
      return null;
    } finally {
      if (win && !win.isDestroyed()) {
        win.setOpacity(1);
      }
    }
  });

  ipcMain.handle('app:open-external', async (_event, url) => {
    try {
      const parsed = new URL(String(url || ''));
      if (
        parsed.protocol === 'https:' ||
        parsed.protocol === 'http:' ||
        parsed.protocol === 'spotify:'
      ) {
        await shell.openExternal(parsed.toString());
      }
    } catch {
      // ignore invalid url
    }
  });

  ipcMain.handle('mascot:save-custom', async (_event, { filename, dataUrl }) => {
    try {
      const safeName = `${Date.now()}-${String(filename || 'mascot.png').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const dir = path.join(app.getPath('userData'), 'mascots');
      fs.mkdirSync(dir, { recursive: true });
      const match = String(dataUrl || '').match(/^data:image\/[a-zA-Z0-9+]+;base64,(.+)$/);
      if (!match) return null;
      const target = path.resolve(dir, safeName);
      const resolvedDir = path.resolve(dir) + path.sep;
      if (!target.startsWith(resolvedDir)) return null;
      fs.writeFileSync(target, Buffer.from(match[1], 'base64'));
      return target;
    } catch {
      return null;
    }
  });

  ipcMain.handle(
    'auth:loopback',
    async (
      _event,
      { authUrl, callbackPath = '/oauth2callback', port = 42813, allowDynamicFallback = true }
    ) => {
      const parsedAuth = new URL(String(authUrl || ''));
      if (parsedAuth.protocol !== 'https:') {
        throw new Error('URL de autenticación inválida.');
      }

      // Close any previously dangling loopback server (prevents EADDRINUSE)
      const prevKey = Number(port) || 42813;
      const existing = activeLoopbackServers.get(prevKey);
      if (existing) {
        activeLoopbackServers.delete(prevKey);
        await new Promise((res) => {
          let done = false;
          const finish = () => {
            if (!done) {
              done = true;
              res();
            }
          };
          try {
            existing.closeAllConnections?.();
            existing.close(finish);
            setTimeout(finish, 180);
          } catch {
            finish();
          }
        });
      }

      return new Promise((resolve, reject) => {
        let settled = false;
        let boundPort = Number(port) || 42813;
        const normalizedCallbackPath = callbackPath.startsWith('/') ? callbackPath : `/${callbackPath}`;
        let activeRedirectUri =
          parsedAuth.searchParams.get('redirect_uri') ||
          `http://127.0.0.1:${boundPort}${normalizedCallbackPath}`;

        const buildFinalRedirectUri = (actualPort) => {
          try {
            const parsedRedir = new URL(activeRedirectUri);
            parsedRedir.port = String(actualPort);
            return parsedRedir.toString();
          } catch {
            return `http://127.0.0.1:${actualPort}${normalizedCallbackPath}`;
          }
        };

        const server = http.createServer((req, res) => {
          const activePort = server.address()?.port || boundPort;
          const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${activePort}`);
          if (reqUrl.pathname === '/oauth2token' && req.method === 'POST') {
            let body = '';
            let tooLarge = false;
            req.on('data', (c) => {
              body += c;
              if (body.length > 16384 && !tooLarge) {
                tooLarge = true;
                res.writeHead(413, { 'Content-Type': 'application/json' });
                res.end('{"error":"payload_too_large"}');
                req.destroy();
              }
            });
            req.on('end', () => {
              if (tooLarge) return;
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end('{"ok":true}');
              if (!settled) {
                settled = true;
                clearTimeout(timer);
                activeLoopbackServers.delete(prevKey);
                server.closeAllConnections?.();
                server.close();
                if (mainWindow && !mainWindow.isDestroyed()) {
                  mainWindow.show();
                }
                resolve({
                  url: `http://127.0.0.1:${activePort}${normalizedCallbackPath}#${body}`,
                  redirectUri: activeRedirectUri,
                });
              }
            });
            return;
          }

          if (
            reqUrl.pathname.replace(/\/+$/, '') ===
            normalizedCallbackPath.replace(/\/+$/, '')
          ) {
            if (reqUrl.searchParams.has('code') || reqUrl.searchParams.has('error')) {
              const hasErr = reqUrl.searchParams.has('error');
              res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
              res.end(
                hasErr
                  ? '<!doctype html><html><body style="background:#07070b;color:#f4f4f8;font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh"><h3>Inicio de sesión cancelado o con error. Puedes cerrar esta pestaña y volver a AENZORIA.</h3></body></html>'
                  : '<!doctype html><html><body style="background:#07070b;color:#f4f4f8;font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh"><h3>AENZORIA conectada. Ya puedes volver a la app y cerrar esta pestaña.</h3></body></html>'
              );
              if (!settled) {
                settled = true;
                clearTimeout(timer);
                activeLoopbackServers.delete(prevKey);
                server.closeAllConnections?.();
                server.close();
                if (mainWindow && !mainWindow.isDestroyed()) {
                  mainWindow.show();
                }
                resolve({ url: reqUrl.toString(), redirectUri: activeRedirectUri });
              }
              return;
            }

            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(`<!doctype html><html><body style="background:#07070b;color:#f4f4f8;font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh"><h3>Completando inicio de sesión con AENZORIA...</h3><script>
              const h = window.location.hash ? window.location.hash.slice(1) : '';
              fetch('/oauth2token', { method: 'POST', body: h }).then(() => {
                document.body.innerHTML = '<h3>AENZORIA conectada. Ya puedes cerrar esta pestaña.</h3>';
              });
            </script></body></html>`);
            return;
          }

          res.writeHead(404);
          res.end();
        });

        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            activeLoopbackServers.delete(prevKey);
            server.closeAllConnections?.();
            server.close();
            reject(new Error('Tiempo de espera agotado en autenticación OAuth.'));
          }
        }, 120000);

        let retriedDynamic = false;
        server.on('error', (err) => {
          if (err && err.code === 'EADDRINUSE' && !retriedDynamic && allowDynamicFallback) {
            retriedDynamic = true;
            try {
              server.listen(0, '127.0.0.1', () => {
                const actualPort = server.address()?.port || boundPort;
                boundPort = actualPort;
                activeRedirectUri = buildFinalRedirectUri(actualPort);
                activeLoopbackServers.set(prevKey, server);
                const finalUrl = new URL(parsedAuth.toString());
                finalUrl.searchParams.set('redirect_uri', activeRedirectUri);
                shell.openExternal(finalUrl.toString());
              });
              return;
            } catch {
              // fall through to reject
            }
          }
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            activeLoopbackServers.delete(prevKey);
            reject(err);
          }
        });

        server.listen(boundPort, '127.0.0.1', () => {
          const actualPort = server.address()?.port || boundPort;
          boundPort = actualPort;
          activeRedirectUri = buildFinalRedirectUri(actualPort);
          activeLoopbackServers.set(prevKey, server);
          const finalUrl = new URL(parsedAuth.toString());
          finalUrl.searchParams.set('redirect_uri', activeRedirectUri);
          shell.openExternal(finalUrl.toString());
        });
      });
    }
  );

  ipcMain.handle(
    'auth:oauth-window',
    async (_event, { authUrl, redirectUri }) => {
      const parsedAuth = new URL(String(authUrl || ''));
      const parsedRedirect = new URL(String(redirectUri || ''));
      if (parsedAuth.protocol !== 'https:' || parsedRedirect.protocol !== 'https:') {
        throw new Error('URL OAuth inválida: se requiere HTTPS.');
      }
      const redirectBase = `${parsedRedirect.origin}${parsedRedirect.pathname.replace(/\/+$/, '')}`;

      return new Promise((resolve, reject) => {
        let settled = false;
        const authWin = new BrowserWindow({
          width: 520,
          height: 700,
          frame: true,
          transparent: false,
          alwaysOnTop: true,
          center: true,
          resizable: true,
          backgroundColor: '#07070b',
          title: 'AENZORIA · Conectar Spotify',
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        });

        const cleanup = () => {
          clearTimeout(timer);
          if (!authWin.isDestroyed()) {
            authWin.close();
          }
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.show();
          }
        };

        const checkRedirectUrl = (candidate) => {
          if (settled || !candidate) return false;
          try {
            const parsed = new URL(candidate);
            const normalized = `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
            if (
              normalized === redirectBase &&
              (parsed.searchParams.has('code') ||
                parsed.searchParams.has('error') ||
                parsed.hash)
            ) {
              settled = true;
              cleanup();
              resolve({ url: parsed.toString() });
              return true;
            }
          } catch {
            // ignore unparseable navigation target
          }
          return false;
        };

        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            cleanup();
            reject(new Error('Tiempo de espera agotado en autenticación con Spotify.'));
          }
        }, 120000);

        authWin.webContents.on('will-redirect', (ev, navUrl) => {
          if (checkRedirectUrl(navUrl)) {
            ev.preventDefault();
          }
        });
        authWin.webContents.on('will-navigate', (ev, navUrl) => {
          if (checkRedirectUrl(navUrl)) {
            ev.preventDefault();
          }
        });
        authWin.webContents.on('did-navigate', (_ev, navUrl) => {
          checkRedirectUrl(navUrl);
        });

        authWin.on('closed', () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            reject(new Error('Inicio de sesión en Spotify cancelado.'));
          }
        });

        authWin.loadURL(parsedAuth.toString()).catch((err) => {
          if (!settled) {
            settled = true;
            cleanup();
            reject(err);
          }
        });
      });
    }
  );

  ipcMain.handle('ai:status', () => {
    const secrets = loadUserSecrets();
    const key = getGeminiApiKey();
    return {
      configured: Boolean(key),
      model: getPreferredGeminiModel(),
      maskedKey: maskApiKey(key),
      source: secrets.apiKey ? 'userData' : key ? 'env' : 'none',
    };
  });

  ipcMain.handle('load-gemini-config', () => {
    const secrets = loadUserSecrets();
    const key = getGeminiApiKey();
    let encryptionAvailable = false;
    try {
      encryptionAvailable = Boolean(safeStorage?.isEncryptionAvailable?.());
    } catch {
      encryptionAvailable = false;
    }
    return {
      ok: true,
      configured: Boolean(key),
      apiKey: key,
      maskedKey: maskApiKey(key),
      model: getPreferredGeminiModel(),
      googleClientId: secrets.googleClientId || '',
      source: secrets.apiKey ? 'userData' : key ? 'env' : 'none',
      encryptionAvailable,
      configPath: getPersistentGeminiConfigPath(),
    };
  });

  ipcMain.handle('save-gemini-config', (_event, payload) => {
    try {
      const apiKey = typeof payload?.apiKey === 'string' ? payload.apiKey.trim() : undefined;
      const model = typeof payload?.model === 'string' ? payload.model.trim() : undefined;
      const googleClientId =
        typeof payload?.googleClientId === 'string'
          ? payload.googleClientId.trim()
          : undefined;
      const saved = saveUserSecrets({ apiKey, model, googleClientId });
      let encryptionAvailable = false;
      try {
        encryptionAvailable = Boolean(safeStorage?.isEncryptionAvailable?.());
      } catch {
        encryptionAvailable = false;
      }
      return {
        ok: true,
        configured: Boolean(saved.apiKey),
        apiKey: saved.apiKey,
        maskedKey: maskApiKey(saved.apiKey),
        model: saved.model,
        googleClientId: saved.googleClientId || '',
        encryptionAvailable,
        configPath: getPersistentGeminiConfigPath(),
      };
    } catch (err) {
      return {
        ok: false,
        configured: false,
        error: err instanceof Error ? err.message : 'No se pudo guardar config.json',
      };
    }
  });

  ipcMain.handle('ai:get-settings', () => {
    const secrets = loadUserSecrets();
    const key = getGeminiApiKey();
    let encryptionAvailable = false;
    try {
      encryptionAvailable = Boolean(safeStorage?.isEncryptionAvailable?.());
    } catch {
      encryptionAvailable = false;
    }
    return {
      configured: Boolean(key),
      apiKey: key,
      maskedKey: maskApiKey(key),
      model: getPreferredGeminiModel(),
      source: secrets.apiKey ? 'userData' : key ? 'env' : 'none',
      encryptionAvailable,
      userDataPath: getPersistentGeminiConfigPath(),
    };
  });

  ipcMain.handle('ai:test-and-save-key', async (_event, payload) => {
    return await validateGeminiApiKey(payload?.apiKey, payload?.model);
  });

  ipcMain.handle('ai:clear-key', () => {
    clearUserGeminiKey();
    const key = getGeminiApiKey();
    return {
      ok: true,
      configured: Boolean(key),
      maskedKey: maskApiKey(key),
      model: getPreferredGeminiModel(),
    };
  });

  ipcMain.handle('ai:chat', async (_event, payload) => {
    try {
      return await runGeminiAssistantAgent(payload);
    } catch (err) {
      return formatFriendlyAiError(err);
    }
  });

  ipcMain.handle('ai:chat-stream', async (event, payload) => {
    const streamId = String(payload?.streamId || '');
    try {
      return await runGeminiAssistantAgent(payload, (chunkText) => {
        if (!event.sender.isDestroyed()) {
          event.sender.send('ai:chat-chunk', { streamId, chunk: chunkText });
        }
      });
    } catch (err) {
      return formatFriendlyAiError(err);
    }
  });

  ipcMain.handle('tts:synthesize', async (_event, payload) => {
    return await synthesizeEdgeTts({
      text: payload?.text,
      voice: payload?.voice,
      rate: payload?.rate,
    });
  });

  ipcMain.handle('ai:transcribe', async (_event, payload) => {
    try {
      const audioBase64 = String(payload?.audioBase64 || '').trim();
      const mimeType = String(payload?.mimeType || 'audio/webm').split(';')[0].trim();
      if (!audioBase64) return { error: 'Audio vacío.' };
      const apiKey = getGeminiApiKey();
      if (!apiKey) {
        return { error: 'GEMINI_API_KEY no configurada.' };
      }
      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const response = await ai.models.generateContent({
        model: getPreferredGeminiModel() || DEFAULT_GEMINI_MODEL,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Transcribe exactamente lo que dice el usuario en español. Devuelve solo la transcripción literal sin comillas ni explicaciones.',
              },
              {
                inlineData: {
                  mimeType: mimeType || 'audio/webm',
                  data: audioBase64,
                },
              },
            ],
          },
        ],
      });
      return { text: String(response.text || '').trim() };
    } catch (err) {
      return formatFriendlyAiError(err);
    }
  });

  ipcMain.handle('assistant:execute-confirmed', async (_event, payload) => {
    return await executeConfirmedDestructiveAction(payload?.token);
  });

  ipcMain.handle('ai:translate', async (_event, payload) => {
    try {
      const text = String(payload?.text || '').trim().slice(0, 4000);
      const targetLang = String(payload?.targetLang || 'en').trim().slice(0, 24);
      if (!text) return { detectedLang: 'Auto', translatedText: '' };

      const response = await generateGeminiWithRetry({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Detecta el idioma del texto y tradúcelo fielmente al idioma "${targetLang}". Responde SOLO en JSON válido con el formato {"detectedLang":"Nombre del idioma detectado en español","translatedText":"traducción"}. Texto:\n${text}`,
              },
            ],
          },
        ],
        config: { responseMimeType: 'application/json' },
      });
      const raw = String(response.text || '{}')
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      let parsed = {};
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = { detectedLang: 'Auto', translatedText: raw };
      }
      return {
        detectedLang: parsed.detectedLang || 'Auto',
        translatedText: parsed.translatedText || '',
      };
    } catch (err) {
      return formatFriendlyAiError(err);
    }
  });

  ipcMain.handle('clipboard:get', () => {
    try {
      return clipboard.readText() || '';
    } catch {
      return '';
    }
  });

  ipcMain.handle('clipboard:write', (_event, text) => {
    try {
      const val = String(text || '');
      lastClipboardText = val;
      clipboard.writeText(val);
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('apps:list', async () => {
    return await executeCloseOrManageApp({ action: 'list' });
  });

  ipcMain.handle('apps:window-action', async (_event, payload) => {
    return await executeCloseOrManageApp({
      appName: payload?.appName,
      action: payload?.action || 'focus',
    });
  });

  ipcMain.handle('files:action', async (_event, payload) => {
    return await executeSearchAndOpenFile(payload || {});
  });

  ipcMain.handle('system:power-mode', async (_event, payload) => {
    return await executeSystemSetting(payload || {});
  });

  ipcMain.handle('updater:get-state', () => {
    return getUpdaterStateSnapshot();
  });

  ipcMain.handle('updater:check', async () => {
    return await checkForAenzoriaUpdates({ silent: false });
  });

  ipcMain.handle('updater:download', async () => {
    return await downloadPendingAenzoriaUpdate();
  });

  ipcMain.handle('updater:pick-local', async () => {
    return await pickAndStageLocalUpdatePackage();
  });

  ipcMain.handle('updater:install-restart', async () => {
    return await installAenzoriaUpdateAndRestart();
  });

  ipcMain.on('app:restart', () => {
    app.relaunch();
    app.exit(0);
  });

  ipcMain.on('app:quit', () => {
    app.quit();
  });
}

// ============================================================
// Auto-Updater (electron-updater + GitHub Releases + Local Package)
// ============================================================
let autoUpdaterInstance = null;

function readAppPackageVersion() {
  try {
    const pkgPath = path.join(__dirname, '..', 'package.json');
    if (fs.existsSync(pkgPath)) {
      const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      if (parsed?.version) return String(parsed.version);
    }
  } catch {
    // ignore
  }
  try {
    return app.getVersion() || '1.5.2';
  } catch {
    return '1.5.2';
  }
}

const updaterState = {
  status: 'idle', // 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error'
  currentVersion: readAppPackageVersion(),
  availableVersion: null,
  releaseNotes: '',
  progress: 0,
  transferred: 0,
  total: 0,
  bytesPerSecond: 0,
  source: 'github', // 'github' | 'local-exe' | 'local-zip'
  downloadUrl: '',
  assetName: '',
  localPackagePath: '',
  error: '',
  lastCheckedAt: null,
};

function getUpdaterStateSnapshot() {
  return { ...updaterState, currentVersion: readAppPackageVersion() };
}

function broadcastUpdaterState() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', getUpdaterStateSnapshot());
  }
}

function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split(/[-+]/)[0].split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split(/[-+]/)[0].split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

function hasNativeAutoUpdaterFeed() {
  if (!app.isPackaged) return false;
  try {
    return fs.existsSync(path.join(process.resourcesPath || '', 'app-update.yml'));
  } catch {
    return false;
  }
}

function initAutoUpdater() {
  if (autoUpdaterInstance) return autoUpdaterInstance;
  try {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('checking-for-update', () => {
      updaterState.status = 'checking';
      updaterState.error = '';
      broadcastUpdaterState();
    });

    autoUpdater.on('update-available', (info) => {
      updaterState.status = 'available';
      updaterState.availableVersion = String(info?.version || '');
      updaterState.releaseNotes = typeof info?.releaseNotes === 'string'
        ? info.releaseNotes
        : Array.isArray(info?.releaseNotes)
          ? info.releaseNotes.map((r) => r?.note || '').filter(Boolean).join('\n')
          : '';
      updaterState.source = 'github';
      updaterState.progress = 0;
      updaterState.error = '';
      updaterState.lastCheckedAt = new Date().toISOString();
      broadcastUpdaterState();
    });

    autoUpdater.on('update-not-available', () => {
      updaterState.status = 'not-available';
      updaterState.availableVersion = null;
      updaterState.progress = 0;
      updaterState.error = '';
      updaterState.lastCheckedAt = new Date().toISOString();
      broadcastUpdaterState();
    });

    autoUpdater.on('download-progress', (p) => {
      updaterState.status = 'downloading';
      updaterState.progress = Math.max(0, Math.min(100, Math.round(Number(p?.percent || 0))));
      updaterState.transferred = Number(p?.transferred || 0);
      updaterState.total = Number(p?.total || 0);
      updaterState.bytesPerSecond = Number(p?.bytesPerSecond || 0);
      broadcastUpdaterState();
    });

    autoUpdater.on('update-downloaded', (info) => {
      updaterState.status = 'downloaded';
      updaterState.availableVersion = String(info?.version || updaterState.availableVersion || '');
      updaterState.progress = 100;
      updaterState.source = 'github';
      updaterState.error = '';
      broadcastUpdaterState();
    });

    autoUpdater.on('error', (err) => {
      updaterState.status = 'error';
      updaterState.error = err instanceof Error ? err.message : 'Error al buscar actualizaciones.';
      broadcastUpdaterState();
    });

    autoUpdaterInstance = autoUpdater;
  } catch {
    autoUpdaterInstance = null;
  }
  return autoUpdaterInstance;
}

function fetchJsonHttps(urlStr, redirectDepth = 0) {
  return new Promise((resolve, reject) => {
    if (redirectDepth > 5) {
      reject(new Error('Demasiadas redirecciones.'));
      return;
    }
    const req = https.get(
      urlStr,
      {
        headers: {
          'User-Agent': 'AENZORIA-Updater/1.5.2',
          Accept: 'application/vnd.github+json',
        },
        timeout: 12000,
      },
      (res) => {
        if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          fetchJsonHttps(res.headers.location, redirectDepth + 1).then(resolve).catch(reject);
          return;
        }
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          if (res.statusCode >= 400) {
            reject(new Error(`HTTP ${res.statusCode}`));
            return;
          }
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('Tiempo de espera agotado al consultar actualizaciones.'));
    });
  });
}

function downloadFileWithProgress(urlStr, destPath, onProgress, redirectDepth = 0) {
  return new Promise((resolve, reject) => {
    if (redirectDepth > 6) {
      reject(new Error('Demasiadas redirecciones al descargar.'));
      return;
    }
    const req = https.get(
      urlStr,
      {
        headers: { 'User-Agent': 'AENZORIA-Updater/1.5.2' },
        timeout: 60000,
      },
      (res) => {
        if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          downloadFileWithProgress(res.headers.location, destPath, onProgress, redirectDepth + 1)
            .then(resolve)
            .catch(reject);
          return;
        }
        if (res.statusCode >= 400) {
          res.resume();
          reject(new Error(`Error de descarga HTTP ${res.statusCode}`));
          return;
        }
        const total = Number(res.headers['content-length'] || 0);
        let transferred = 0;
        const startedAt = Date.now();
        const fileStream = fs.createWriteStream(destPath);
        res.on('data', (chunk) => {
          transferred += chunk.length;
          const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1000);
          const percent = total > 0 ? Math.min(99, Math.round((transferred / total) * 100)) : 50;
          onProgress({
            percent,
            transferred,
            total,
            bytesPerSecond: Math.round(transferred / elapsedSec),
          });
        });
        res.pipe(fileStream);
        fileStream.on('finish', () => {
          fileStream.close(() => resolve(destPath));
        });
        fileStream.on('error', (err) => {
          try {
            fs.unlinkSync(destPath);
          } catch {
            // ignore
          }
          reject(err);
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('Tiempo de espera agotado durante la descarga.'));
    });
  });
}

async function checkForAenzoriaUpdates({ silent = false } = {}) {
  updaterState.currentVersion = readAppPackageVersion();
  updaterState.status = 'checking';
  updaterState.error = '';
  updaterState.progress = 0;
  broadcastUpdaterState();

  const updater = initAutoUpdater();
  if (updater && hasNativeAutoUpdaterFeed()) {
    try {
      await updater.checkForUpdates();
      return getUpdaterStateSnapshot();
    } catch (err) {
      if (silent) {
        updaterState.status = 'idle';
        updaterState.error = '';
        broadcastUpdaterState();
        return getUpdaterStateSnapshot();
      }
      updaterState.status = 'error';
      updaterState.error = err instanceof Error ? err.message : 'No se pudo comprobar actualizaciones.';
      broadcastUpdaterState();
      return getUpdaterStateSnapshot();
    }
  }

  // Fallback for unpackaged / portable Windows installs: query GitHub Releases directly
  try {
    const rel = await fetchJsonHttps('https://api.github.com/repos/Crt2026/AENZORIA/releases/latest');
    const latestTag = String(rel?.tag_name || rel?.name || '').replace(/^v/i, '').trim();
    const assets = Array.isArray(rel?.assets) ? rel.assets : [];
    const exeAsset = assets.find((a) => /\.exe$/i.test(String(a?.name || '')));
    const zipAsset = assets.find((a) => /\.zip$/i.test(String(a?.name || '')));
    const chosen = exeAsset || zipAsset;
    updaterState.lastCheckedAt = new Date().toISOString();

    if (latestTag && compareSemver(latestTag, updaterState.currentVersion) > 0 && chosen?.browser_download_url) {
      updaterState.status = 'available';
      updaterState.availableVersion = latestTag;
      updaterState.releaseNotes = String(rel?.body || '').slice(0, 600);
      updaterState.downloadUrl = String(chosen.browser_download_url);
      updaterState.assetName = String(chosen.name || `AENZORIA-Setup-${latestTag}.exe`);
      updaterState.source = /\.exe$/i.test(updaterState.assetName) ? 'github' : 'local-zip';
      updaterState.error = '';
    } else {
      updaterState.status = 'not-available';
      updaterState.availableVersion = null;
      updaterState.downloadUrl = '';
      updaterState.error = '';
    }
  } catch (err) {
    updaterState.lastCheckedAt = new Date().toISOString();
    if (silent) {
      updaterState.status = 'idle';
      updaterState.error = '';
    } else {
      const msg = err instanceof Error ? err.message : '';
      updaterState.status = /HTTP 404/i.test(msg) ? 'not-available' : 'error';
      updaterState.error = /HTTP 404/i.test(msg)
        ? ''
        : 'No hay conexión o el repositorio aún no tiene una versión nueva publicada. También puedes cargar un paquete local (.exe / .zip).';
    }
  }
  broadcastUpdaterState();
  return getUpdaterStateSnapshot();
}

async function downloadPendingAenzoriaUpdate() {
  const updater = initAutoUpdater();
  if (updater && hasNativeAutoUpdaterFeed()) {
    try {
      updaterState.status = 'downloading';
      updaterState.progress = 1;
      broadcastUpdaterState();
      await updater.downloadUpdate();
      return getUpdaterStateSnapshot();
    } catch (err) {
      updaterState.status = 'error';
      updaterState.error = err instanceof Error ? err.message : 'Error descargando actualización.';
      broadcastUpdaterState();
      return getUpdaterStateSnapshot();
    }
  }

  if (!updaterState.downloadUrl) {
    return {
      ...getUpdaterStateSnapshot(),
      error: 'No hay paquete remoto listo para descargar.',
    };
  }

  try {
    const safeName = (updaterState.assetName || `AENZORIA-update-${Date.now()}.exe`).replace(/[^\w.-]/g, '_');
    const dest = path.join(os.tmpdir(), safeName);
    updaterState.status = 'downloading';
    updaterState.progress = 2;
    updaterState.error = '';
    broadcastUpdaterState();

    await downloadFileWithProgress(updaterState.downloadUrl, dest, (p) => {
      updaterState.status = 'downloading';
      updaterState.progress = p.percent;
      updaterState.transferred = p.transferred;
      updaterState.total = p.total;
      updaterState.bytesPerSecond = p.bytesPerSecond;
      broadcastUpdaterState();
    });

    updaterState.localPackagePath = dest;
    updaterState.source = /\.exe$/i.test(dest) ? 'local-exe' : 'local-zip';
    updaterState.status = 'downloaded';
    updaterState.progress = 100;
    broadcastUpdaterState();
    return getUpdaterStateSnapshot();
  } catch (err) {
    updaterState.status = 'error';
    updaterState.error = err instanceof Error ? err.message : 'No se pudo descargar la actualización.';
    broadcastUpdaterState();
    return getUpdaterStateSnapshot();
  }
}

async function pickAndStageLocalUpdatePackage() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return getUpdaterStateSnapshot();
  }
  const picked = await dialog.showOpenDialog(mainWindow, {
    title: 'Seleccionar paquete de actualización de AENZORIA (.exe o .zip)',
    properties: ['openFile'],
    filters: [{ name: 'Instalador o paquete AENZORIA', extensions: ['exe', 'zip'] }],
  });
  if (picked.canceled || !picked.filePaths?.[0]) {
    return getUpdaterStateSnapshot();
  }

  const chosenPath = picked.filePaths[0];
  const ext = path.extname(chosenPath).toLowerCase();
  const baseName = path.basename(chosenPath);
  const verMatch = baseName.match(/(\d+\.\d+\.\d+)/);

  updaterState.status = 'downloading';
  updaterState.progress = 35;
  updaterState.error = '';
  updaterState.assetName = baseName;
  updaterState.availableVersion = verMatch ? verMatch[1] : 'Paquete local';
  updaterState.source = ext === '.exe' ? 'local-exe' : 'local-zip';
  broadcastUpdaterState();

  await new Promise((r) => setTimeout(r, 220));
  updaterState.progress = 100;
  updaterState.localPackagePath = chosenPath;
  updaterState.status = 'downloaded';
  broadcastUpdaterState();
  return getUpdaterStateSnapshot();
}

async function installAenzoriaUpdateAndRestart() {
  if (updaterState.status !== 'downloaded') {
    return { ok: false, error: 'Primero descarga o selecciona una actualización.' };
  }

  const updater = initAutoUpdater();
  if (updater && hasNativeAutoUpdaterFeed() && updaterState.source === 'github' && !updaterState.localPackagePath) {
    setImmediate(() => {
      isQuitting = true;
      updater.quitAndInstall(false, true);
    });
    return { ok: true };
  }

  const pkgPath = updaterState.localPackagePath;
  if (!pkgPath || !fs.existsSync(pkgPath)) {
    return { ok: false, error: 'No se encontró el archivo de actualización descargado.' };
  }

  if (/\.exe$/i.test(pkgPath)) {
    try {
      spawn(pkgPath, [], { detached: true, stdio: 'ignore' }).unref();
      setTimeout(() => {
        isQuitting = true;
        app.quit();
      }, 300);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'No se pudo iniciar el instalador.' };
    }
  }

  if (/\.zip$/i.test(pkgPath)) {
    try {
      const appRoot = path.resolve(__dirname, '..');
      const psScript = path.join(os.tmpdir(), `aenzoria_zip_update_${Date.now()}.ps1`);
      const escapedZip = pkgPath.replace(/'/g, "''");
      const escapedDest = appRoot.replace(/'/g, "''");
      const escapedExe = process.execPath.replace(/'/g, "''");
      const scriptBody = [
        "$ErrorActionPreference = 'Stop'",
        'Start-Sleep -Milliseconds 900',
        `$stage = Join-Path $env:TEMP ('aenzoria_upd_' + [guid]::NewGuid().ToString('N'))`,
        `Expand-Archive -LiteralPath '${escapedZip}' -DestinationPath $stage -Force`,
        '$src = $stage',
        `$sub = Join-Path $stage 'AENZORIA'`,
        'if (Test-Path $sub) { $src = $sub }',
        `robocopy "$src" "${escapedDest}" /E /R:2 /W:1 /XD node_modules .git release .aistudio /NFL /NDL /NJH /NJS /NC /NS /NP | Out-Null`,
        'Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue',
        `Set-Location "${escapedDest}"`,
        '$vite = Join-Path "' + escapedDest + '" "node_modules\\vite\\bin\\vite.js"',
        'if (Test-Path $vite) { & node $vite build | Out-Null }',
        `Start-Process -FilePath '${escapedExe}' -ArgumentList '.' -WorkingDirectory "${escapedDest}"`,
      ].join('\r\n');
      fs.writeFileSync(psScript, scriptBody, 'utf-8');
      spawn(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', psScript],
        { detached: true, stdio: 'ignore' }
      ).unref();
      setTimeout(() => {
        isQuitting = true;
        app.quit();
      }, 250);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'No se pudo aplicar el paquete .zip.' };
    }
  }

  return { ok: false, error: 'Formato de actualización no compatible.' };
}

let clipboardTimer = null;
let lastClipboardText = '';

function startClipboardWatcher() {
  if (clipboardTimer) return;
  try {
    lastClipboardText = clipboard.readText() || '';
  } catch {
    lastClipboardText = '';
  }
  clipboardTimer = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      const current = clipboard.readText() || '';
      if (current !== lastClipboardText) {
        lastClipboardText = current;
        if (current.trim().length > 0 && current.length <= 4000) {
          mainWindow.webContents.send('clipboard:update', current);
        }
      }
    } catch {
      // ignore clipboard read contention
    }
  }, 2600);
}

function configureDesktopPermissions() {
  const ses = session.defaultSession;
  if (!ses) return;

  const allowedPermissions = new Set([
    'media',
    'mediaKeySystem',
    'microphone',
    'camera',
    'audioCapture',
    'clipboard-read',
    'clipboard-sanitized-write',
    'notifications',
    'fullscreen',
    'display-capture',
    'openExternal',
  ]);

  ses.setPermissionCheckHandler((_webContents, permission) => {
    return allowedPermissions.has(permission);
  });

  ses.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowedPermissions.has(permission));
  });

  if (typeof ses.setDisplayMediaRequestHandler === 'function') {
    ses.setDisplayMediaRequestHandler(async (_request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({ types: ['screen'] });
        callback({ video: sources[0] });
      } catch {
        callback({});
      }
    });
  }
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  configureDesktopPermissions();
  registerIpc();
  createWindow();
  createTray();
  registerShortcuts();
  startWindowsBridge();
  startClipboardWatcher();
  initAutoUpdater();
  setTimeout(() => {
    void checkForAenzoriaUpdates({ silent: true });
  }, 8500);
  screen.on('display-added', broadcastDisplays);
  screen.on('display-removed', broadcastDisplays);
  screen.on('display-metrics-changed', broadcastDisplays);

  const notifyTimeSync = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('system:time-sync', lastTimeConfig || undefined);
    }
    sendBridgeCommand({ cmd: 'refreshSystem', scanWifi: false });
  };
  const notifyPowerChange = (isAc) => {
    lastPowerAcOverride = isAc;
    lastPowerAcOverrideAt = Date.now();
    const base = lastHardwareSnapshot || {
      brightness: { supported: false, value: 100 },
      wifi: { enabled: false, connected: false, ssid: '', signal: 0, ip: '', adapterName: 'Wi-Fi', networks: [] },
      bluetooth: { supported: false, enabled: false, devices: [] },
    };
    const nextPower = mergePowerWithElectronMonitor(base.power || null, isAc);
    lastHardwareSnapshot = {
      ...base,
      power: nextPower,
    };
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('system:hardware-update', lastHardwareSnapshot);
    }
    sendBridgeCommand({ cmd: 'refreshPower' });
    setTimeout(() => {
      void readWin32BatteryDirect();
    }, 450);
  };
  powerMonitor.on('resume', notifyTimeSync);
  powerMonitor.on('unlock-screen', notifyTimeSync);
  powerMonitor.on('on-ac', () => notifyPowerChange(true));
  powerMonitor.on('on-battery', () => notifyPowerChange(false));

  setTimeout(() => {
    void pollUnifiedTelemetryDirect();
  }, 500);

  telemetryTimer = setInterval(() => {
    if (isQuitting) return;
    emitUnifiedTelemetry();
  }, 1000);

  directHardwareTimer = setInterval(() => {
    if (isQuitting) return;
    const bridgeSmtcAge = Date.now() - lastBridgeSmtcAt;
    const bridgeAudioAge = Date.now() - lastBridgeAudioAt;
    const bridgePowerAge = Date.now() - lastBridgePowerAt;
    if (
      !bridgeProc ||
      !lastHardwareSnapshot?.power ||
      !lastAudioSnapshot ||
      bridgeAudioAge > 2000 ||
      bridgePowerAge > 3000 ||
      bridgeSmtcAge > 2500
    ) {
      void pollUnifiedTelemetryDirect();
    }
  }, 1500);
});

app.on('before-quit', () => {
  isQuitting = true;
  if (bridgeRestartTimer) {
    clearTimeout(bridgeRestartTimer);
    bridgeRestartTimer = null;
  }
  if (directHardwareTimer) {
    clearInterval(directHardwareTimer);
    directHardwareTimer = null;
  }
  if (telemetryTimer) {
    clearInterval(telemetryTimer);
    telemetryTimer = null;
  }
});

app.on('will-quit', () => {
  isQuitting = true;
  if (bridgeRestartTimer) {
    clearTimeout(bridgeRestartTimer);
    bridgeRestartTimer = null;
  }
  globalShortcut.unregisterAll();
  stopNusaHitTestLoop();
  if (clipboardTimer) {
    clearInterval(clipboardTimer);
    clipboardTimer = null;
  }
  if (cursorTrackTimer) {
    clearInterval(cursorTrackTimer);
    cursorTrackTimer = null;
  }
  for (const [, srv] of activeLoopbackServers) {
    try {
      srv.closeAllConnections?.();
      srv.close();
    } catch {
      // ignore
    }
  }
  activeLoopbackServers.clear();
  if (bridgeProc) {
    try {
      bridgeProc.stdin.write('{"cmd":"__exit"}\n');
      bridgeProc.kill();
    } catch {
      // ignore
    }
    bridgeProc = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
