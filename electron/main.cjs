const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  desktopCapturer,
  globalShortcut,
  ipcMain,
  nativeImage,
  screen,
  shell,
} = require('electron');
const { spawn } = require('child_process');
const dotenv = require('dotenv');
const fs = require('fs');
const http = require('http');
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

const GEMINI_MODEL_CHAIN = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
const AI_TONES = {
  Amable: 'cálida y cercana',
  Divertida: 'bromista y entretenida',
  Profesional: 'formal y precisa',
  Directa: 'breve y al grano',
  Chilena: 'informal, con modismos chilenos suaves',
};

function getGeminiApiKey() {
  loadDesktopEnv();
  return String(process.env.GEMINI_API_KEY || '').trim();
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
      error: 'Verifica tu GEMINI_API_KEY en Settings > Secrets o en el entorno del sistema.',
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

async function generateGeminiWithRetry(request) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY no configurada en el entorno del sistema o .env.');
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
  const modelChain = request.hasAttachment
    ? [
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
        { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
      ]
    : [
        { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
      ];
  let lastErr;
  for (const entry of modelChain) {
    try {
      return await ai.models.generateContent({
        model: entry.model,
        contents: request.contents,
        config: {
          ...request.config,
          thinkingConfig: { thinkingLevel: entry.thinkingLevel },
        },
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
  const systemInstruction = `Eres ${name || 'AENZORIA'}, una asistente inteligente de escritorio estilo notch. ${langRule}, con personalidad ${toneDesc}. Da respuestas reales, útiles, estructuradas (usa listas o bloques de código con lenguaje cuando ayuden) y directas sobre cualquier tema (estudios, programación, productividad, redacción, análisis de imágenes o documentos).${ctxRule} ${extra || ''}`.trim();

  const contents = [];
  if (Array.isArray(history)) {
    for (const item of history.slice(-12)) {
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

// Low-footprint Chromium flags for Windows desktop widget & audio playback
app.commandLine.appendSwitch('disable-renderer-backgrounding', 'false');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=192');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let mainWindow = null;
let tray = null;
let bridgeProc = null;
let bridgeBuffer = '';
let lastNotchMode = 'compact';
let lastNotchOptions = { width: 210, height: 38 };
let cursorTrackTimer = null;
let lastCursorPt = { x: -1, y: -1 };
const activeLoopbackServers = new Map();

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

  const isFloating = options.style === 'Floating';
  const topPad = isFloating ? 6 : 0;

  const width =
    mode === 'expanded'
      ? Math.min(Math.max(360, Math.round(options.width || 420) + 4), workArea.width)
      : Math.min(Math.max(190, Math.round(options.width || 210) + 4), workArea.width);

  const hudExtra = mode === 'expanded' && options.hud ? 78 : 0;
  const height =
    mode === 'expanded'
      ? Math.min(Math.max(190, Math.round(options.height || 215) + topPad + 4 + hudExtra), workArea.height)
      : Math.min(Math.max(36, Math.round(options.height || 38) + topPad), workArea.height);

  const pos = options.pos || 'Centro';
  let x = workArea.x + Math.round((workArea.width - width) / 2);
  if (pos === 'Izquierda') {
    x = workArea.x + 12;
  } else if (pos === 'Derecha') {
    x = workArea.x + workArea.width - width - 12;
  }

  return { x, y: workArea.y, width, height };
}

function applyWindowBounds(mode, options = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  lastNotchMode = mode;
  lastNotchOptions = options;
  const bounds = computeWindowBounds(mode, options);
  mainWindow.setBounds(bounds, false);
}

// Persistent Event-Driven Windows WinRT / CoreAudio / WMI / Radio Bridge (~0% idle CPU)
function startWindowsBridge() {
  if (process.platform !== 'win32' || bridgeProc) return;
  const rawScriptPath = path.join(__dirname, 'win-bridge.ps1');
  const unpackedScriptPath = rawScriptPath.replace(
    'app.asar',
    'app.asar.unpacked'
  );
  const scriptPath = fs.existsSync(unpackedScriptPath)
    ? unpackedScriptPath
    : rawScriptPath;
  if (!fs.existsSync(scriptPath)) return;

  bridgeProc = spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
    {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
    }
  );

  bridgeProc.stdout.setEncoding('utf8');
  bridgeProc.stdout.on('data', (chunk) => {
    bridgeBuffer += chunk;
    let idx = bridgeBuffer.indexOf('\n');
    while (idx !== -1) {
      const line = bridgeBuffer.slice(0, idx).trim();
      bridgeBuffer = bridgeBuffer.slice(idx + 1);
      if (line && mainWindow && !mainWindow.isDestroyed()) {
        try {
          const msg = JSON.parse(line);
          if (msg.type === 'smtc') {
            mainWindow.webContents.send('smtc:update', msg);
          } else if (msg.type === 'audio') {
            mainWindow.webContents.send('system:audio-update', {
              volume: msg.volume,
              muted: msg.muted,
            });
          } else if (msg.type === 'system') {
            mainWindow.webContents.send('system:hardware-update', {
              brightness: msg.brightness,
              wifi: msg.wifi,
              lan: msg.lan,
              bluetooth: msg.bluetooth,
              power: msg.power,
            });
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
  });
}

function sendBridgeCommand(payload) {
  if (process.platform !== 'win32') return false;
  if (!bridgeProc) startWindowsBridge();
  if (!bridgeProc || !bridgeProc.stdin || !bridgeProc.stdin.writable) return false;
  try {
    bridgeProc.stdin.write(`${JSON.stringify(payload)}\n`);
    return true;
  } catch {
    return false;
  }
}

function createWindow() {
  const iconPath = resolveAssetPath('assets', 'aenzoria_icono.png');
  const initialBounds = computeWindowBounds('compact', { width: 210, height: 38 });

  mainWindow = new BrowserWindow({
    x: initialBounds.x,
    y: initialBounds.y,
    width: initialBounds.width,
    height: initialBounds.height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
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

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  const devUrl = process.env.AENZORIA_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.on('did-finish-load', () => {
    broadcastDisplays();
    sendBridgeCommand({ cmd: 'refreshSystem', scanWifi: false });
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
    mainWindow.show();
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
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('app:global-action', { type: 'open-chat' });
  });

  globalShortcut.register('CommandOrControl+Alt+T', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('app:global-action', { type: 'open-ocr' });
  });
}

function registerIpc() {
  ipcMain.on('notch:set-bounds', (_event, payload) => {
    if (!payload) return;
    applyWindowBounds(payload.mode || lastNotchMode, payload.options || lastNotchOptions);
  });

  ipcMain.handle('display:get-all', () => getDisplaysSnapshot());

  ipcMain.handle('display:sync', (_event, options) => {
    applyWindowBounds(lastNotchMode, options ? { ...lastNotchOptions, ...options } : lastNotchOptions);
    return getDisplaysSnapshot();
  });

  ipcMain.on('notch:ignore-mouse-events', (_event, payload) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const ignore = Boolean(payload?.ignore);
    const forward = payload?.forward !== false;
    mainWindow.setIgnoreMouseEvents(ignore, ignore ? { forward } : undefined);
  });

  ipcMain.handle('app:set-auto-launch', (_event, enabled) => {
    try {
      app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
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

  ipcMain.handle('smtc:control', (_event, payload) => {
    const action = String(payload?.command || '');
    if (!['playPause', 'play', 'pause', 'next', 'prev', 'seek', 'shuffle', 'repeat', 'refresh'].includes(action)) {
      return false;
    }
    const rawVal = payload?.value;
    const value =
      typeof rawVal === 'boolean'
        ? rawVal
        : Number.isFinite(Number(rawVal))
        ? Number(rawVal)
        : 0;
    return sendBridgeCommand({
      cmd: 'smtc',
      action,
      value,
    });
  });

  ipcMain.handle('system:command', (_event, payload) => {
    if (!payload || typeof payload.cmd !== 'string') return false;
    const allowed = [
      'setVolume',
      'toggleMute',
      'setBrightness',
      'toggleWifi',
      'scanWifi',
      'connectWifi',
      'toggleBluetooth',
      'toggleBluetoothDevice',
      'refreshSystem',
    ];
    if (!allowed.includes(payload.cmd)) return false;
    return sendBridgeCommand(payload);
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
        Math.abs(pt.x - lastCursorPt.x) < 14 &&
        Math.abs(pt.y - lastCursorPt.y) < 14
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
    }, 120);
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
    };
    const uriMap = {
      spotify: 'spotify:',
      settings: 'ms-settings:',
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
      { authUrl, callbackPath = '/callback', port = 43821, allowDynamicFallback = false }
    ) => {
      const parsedAuth = new URL(String(authUrl || ''));
      if (parsedAuth.protocol !== 'https:') {
        throw new Error('URL de autenticación inválida.');
      }

      // Close any previously dangling loopback server (prevents EADDRINUSE)
      const prevKey = Number(port) || 0;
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
        let boundPort = Number(port) || 0;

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
                  url: `http://127.0.0.1:${activePort}${callbackPath}#${body}`,
                });
              }
            });
            return;
          }

          if (
            reqUrl.pathname.replace(/\/+$/, '') ===
            callbackPath.replace(/\/+$/, '')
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
                resolve({ url: reqUrl.toString() });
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
                activeLoopbackServers.set(prevKey, server);
                const finalUrl = new URL(parsedAuth.toString());
                const redir = finalUrl.searchParams.get('redirect_uri');
                if (redir) {
                  try {
                    const parsedRedir = new URL(redir);
                    parsedRedir.port = String(actualPort);
                    finalUrl.searchParams.set('redirect_uri', parsedRedir.toString());
                  } catch {
                    // keep original redirect_uri
                  }
                }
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
          activeLoopbackServers.set(prevKey, server);
          shell.openExternal(parsedAuth.toString());
        });
      });
    }
  );

  ipcMain.handle('ai:status', () => {
    return {
      configured: Boolean(getGeminiApiKey()),
      model: GEMINI_MODEL_CHAIN[0],
    };
  });

  ipcMain.handle('ai:chat', async (_event, payload) => {
    try {
      const built = buildDesktopChatRequest(payload);
      if (built.empty) {
        return { statusCode: 400, error: 'El mensaje está vacío.' };
      }
      const hasAttachment = Boolean(payload?.attachment?.imageData || payload?.attachment?.text);
      const response = await generateGeminiWithRetry({
        contents: built.contents,
        hasAttachment,
        config: { systemInstruction: built.systemInstruction },
      });
      return { reply: (response.text && response.text.trim()) || 'No recibí texto de respuesta.' };
    } catch (err) {
      return formatFriendlyAiError(err);
    }
  });

  ipcMain.handle('ai:chat-stream', async (event, payload) => {
    const streamId = String(payload?.streamId || '');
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

    try {
      const { GoogleGenAI, ThinkingLevel } = await import('@google/genai');
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const hasAttachment = Boolean(payload?.attachment?.imageData || payload?.attachment?.text);
      const modelChain = hasAttachment
        ? [
            { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
            { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
          ]
        : [
            { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
            { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
          ];
      let emitted = false;
      let fullReply = '';
      let lastErr;
      for (const entry of modelChain) {
        try {
          const stream = await ai.models.generateContentStream({
            model: entry.model,
            contents: built.contents,
            config: {
              systemInstruction: built.systemInstruction,
              thinkingConfig: { thinkingLevel: entry.thinkingLevel },
            },
          });
          for await (const chunk of stream) {
            const text = chunk.text || '';
            if (text) {
              emitted = true;
              fullReply += text;
              if (!event.sender.isDestroyed()) {
                event.sender.send('ai:chat-chunk', { streamId, chunk: text });
              }
            }
          }
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (emitted || !isTransientAiError(err)) throw err;
        }
      }
      if (lastErr && !emitted) throw lastErr;
      return { reply: fullReply.trim() || 'No recibí texto de respuesta.' };
    } catch (err) {
      return formatFriendlyAiError(err);
    }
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

  ipcMain.on('app:restart', () => {
    app.relaunch();
    app.exit(0);
  });

  ipcMain.on('app:quit', () => {
    app.quit();
  });
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();
  createTray();
  registerShortcuts();
  startWindowsBridge();
  screen.on('display-added', broadcastDisplays);
  screen.on('display-removed', broadcastDisplays);
  screen.on('display-metrics-changed', broadcastDisplays);
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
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
