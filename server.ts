import 'dotenv/config';
import express from 'express';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fsSync from 'node:fs';
import fs from 'fs/promises';
import os from 'node:os';
import path from 'path';
import { fileURLToPath } from 'url';
import { GenerateContentResponse, GoogleGenAI, ThinkingLevel } from '@google/genai';

const CONFIG_PATH = path.resolve(process.cwd(), 'config.json');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const TONES: Record<string, string> = {
  Amable: 'cálida y cercana',
  Divertida: 'bromista y entretenida',
  Profesional: 'formal y precisa',
  Directa: 'breve y al grano',
  Chilena: 'informal, con modismos chilenos suaves',
};

const GEMINI_FAST_MODELS: Array<{ model: string; thinkingLevel: ThinkingLevel }> = [
  { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
  { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
];

const GEMINI_MULTIMODAL_MODELS: Array<{ model: string; thinkingLevel: ThinkingLevel }> = [
  { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
  { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
];

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as { status?: number; code?: number; message?: string };
  if (typeof e.status === 'number') return e.status;
  if (typeof e.code === 'number') return e.code;
  const msg = typeof e.message === 'string' ? e.message : '';
  const match = msg.match(/"code"\s*:\s*(\d{3})/);
  return match ? Number(match[1]) : undefined;
}

function isTransientGeminiError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /UNAVAILABLE|high demand|RESOURCE_EXHAUSTED|timeout|ECONNRESET|ETIMEDOUT/i.test(
    msg
  );
}

function formatFriendlyGeminiError(err: unknown): { statusCode: number; message: string } {
  const status = getErrorStatus(err);
  if (status === 400 || status === 401 || status === 403) {
    return {
      statusCode: status,
      message: 'Verifica tu GEMINI_API_KEY en Settings > Secrets.',
    };
  }
  if (status === 429) {
    return {
      statusCode: 429,
      message: 'Se alcanzó temporalmente el límite de consultas de Gemini. Espera unos segundos e intenta de nuevo.',
    };
  }
  if (status === 503 || isTransientGeminiError(err)) {
    return {
      statusCode: 503,
      message: 'Gemini está experimentando alta demanda temporal. Intenta de nuevo en unos segundos.',
    };
  }
  return {
    statusCode: 502,
    message: err instanceof Error ? err.message : 'Error al consultar Gemini.',
  };
}

async function generateWithRetry(
  ai: GoogleGenAI,
  request: {
    contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
    config?: Parameters<GoogleGenAI['models']['generateContent']>[0]['config'];
    hasAttachment?: boolean;
  }
): Promise<GenerateContentResponse> {
  const chain = request.hasAttachment ? GEMINI_MULTIMODAL_MODELS : GEMINI_FAST_MODELS;
  let lastErr: unknown;
  for (const entry of chain) {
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
      if (!isTransientGeminiError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

type GeminiChatPayload = {
  history?: Array<{ role?: string; text?: string }>;
  message?: string;
  tone?: string;
  name?: string;
  extra?: string;
  contextNote?: string;
  attachment?: {
    filename?: string;
    mimeType?: string;
    text?: string;
    imageData?: string;
  } | null;
};

function buildChatRequest(body: GeminiChatPayload) {
  const {
    history = [],
    message = '',
    tone = 'Amable',
    name = 'AENZORIA',
    extra = '',
    contextNote = '',
    attachment = null,
  } = body ?? {};

  const cleanMessage = String(message ?? '').trim();
  const toneDesc = TONES[tone] || TONES.Amable;
  const langRule =
    tone === 'Chilena'
      ? 'Responde en español de Chile'
      : 'Responde en español claro, natural y preciso';
  const ctxRule = contextNote ? ` Contexto actual del usuario: ${String(contextNote).trim()}.` : '';
  const systemInstruction = `Eres ${name || 'AENZORIA'}, una asistente inteligente de escritorio estilo notch. ${langRule}, con personalidad ${toneDesc}. Da respuestas reales, útiles, estructuradas (usa listas o bloques de código con lenguaje cuando ayuden) y directas sobre cualquier tema (estudios, programación, productividad, redacción, análisis de imágenes o documentos).${ctxRule} ${extra || ''}`.trim();

  type GeminiPart =
    | { text: string }
    | { inlineData: { mimeType: string; data: string } };
  const contents: Array<{ role: 'user' | 'model'; parts: GeminiPart[] }> = [];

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

  const lastParts: GeminiPart[] = [];
  let finalPrompt = cleanMessage;
  if (attachment?.text) {
    finalPrompt = `${cleanMessage || 'Analiza este archivo adjunto:'}\n\n[Archivo adjunto: ${attachment.filename || 'archivo'}]\n${String(attachment.text).slice(0, 30000)}`;
  }
  if (finalPrompt) {
    lastParts.push({ text: finalPrompt });
  }
  if (attachment?.imageData && attachment?.mimeType) {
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  const getValidSpotifyClientId = () => {
    const raw = (process.env.SPOTIFY_CLIENT_ID || '').trim();
    if (!/^[a-zA-Z0-9]{16,64}$/.test(raw)) return '';
    if (/^(invalid|null|undefined|placeholder|changeme|test|none)$/i.test(raw)) return '';
    return raw;
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'AENZORIA',
      version: '1.5.2',
      repository: 'https://github.com/Crt2026/AENZORIA',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      spotifyConfigured: Boolean(getValidSpotifyClientId()),
    });
  });

  app.get('/api/spotify/config', (_req, res) => {
    const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    res.json({
      clientId: getValidSpotifyClientId(),
      appUrl,
      callbackUrl: appUrl ? `${appUrl}/auth/spotify/callback` : '',
    });
  });

  app.get(['/auth/spotify/callback', '/auth/spotify/callback/'], (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const error = typeof req.query.error === 'string' ? req.query.error : '';
    const payloadJson = JSON.stringify({
      type: 'AENZORIA_SPOTIFY_OAUTH',
      code,
      state,
      error,
      ts: Date.now(),
    });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html lang="es">
  <head><meta charset="utf-8" /><title>AENZORIA · Spotify</title></head>
  <body style="background:#07070b;color:#f4f4f8;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
    <div style="text-align:center;padding:24px">
      <p style="font-size:14px">${error ? 'Error al conectar Spotify.' : 'Spotify conectado a AENZORIA. Esta ventana se cerrará automáticamente.'}</p>
    </div>
    <script>
      (function () {
        var payload = ${payloadJson};
        try {
          if (window.opener) {
            window.opener.postMessage(payload, window.location.origin);
          }
        } catch (e) {}
        try {
          localStorage.setItem('aenzoria_spotify_oauth_event', JSON.stringify(payload));
          setTimeout(function () {
            try { localStorage.removeItem('aenzoria_spotify_oauth_event'); } catch (e) {}
          }, 500);
        } catch (e) {}
        setTimeout(function () { window.close(); }, 350);
      })();
    </script>
  </body>
</html>`);
  });

  app.get('/api/config', async (_req, res) => {
    try {
      const raw = await fs.readFile(CONFIG_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      return res.json(parsed && typeof parsed === 'object' ? parsed : {});
    } catch {
      return res.json({});
    }
  });

  app.post('/api/config', async (req, res) => {
    try {
      const payload = req.body;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return res.status(400).json({ error: 'Configuración inválida' });
      }
      await fs.writeFile(CONFIG_PATH, JSON.stringify(payload, null, 2), 'utf-8');
      return res.json({ ok: true });
    } catch (err) {
      console.error('[AENZORIA /api/config]', err);
      return res.status(500).json({ error: 'No se pudo guardar config.json' });
    }
  });

  app.post('/api/chat', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY no está configurada en el entorno del servidor. Configúrala en Settings > Secrets.',
      });
    }

    try {
      const built = buildChatRequest(req.body ?? {});
      if (built.empty) {
        return res.status(400).json({ error: 'El mensaje está vacío.' });
      }

      const hasAttachment = Boolean(req.body?.attachment?.imageData || req.body?.attachment?.text);
      const response = await generateWithRetry(ai, {
        contents: built.contents,
        hasAttachment,
        config: {
          systemInstruction: built.systemInstruction,
        },
      });

      const reply = response.text?.trim() || 'No recibí texto de respuesta.';
      return res.json({ reply });
    } catch (err: unknown) {
      const { statusCode, message } = formatFriendlyGeminiError(err);
      console.error(`[AENZORIA /api/chat] (${statusCode})`, message);
      return res.status(statusCode).json({ error: message });
    }
  });

  app.post('/api/chat/stream', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY no está configurada en el entorno del servidor. Configúrala en Settings > Secrets.',
      });
    }

    const built = buildChatRequest(req.body ?? {});
    if (built.empty) {
      return res.status(400).json({ error: 'El mensaje está vacío.' });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      let emitted = false;
      let lastErr: unknown;
      const hasAttachment = Boolean(req.body?.attachment?.imageData || req.body?.attachment?.text);
      const chain = hasAttachment ? GEMINI_MULTIMODAL_MODELS : GEMINI_FAST_MODELS;

      for (const entry of chain) {
        if (clientClosed) break;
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
            if (clientClosed) break;
            const text = chunk.text || '';
            if (text) {
              emitted = true;
              sendEvent({ chunk: text });
            }
          }
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (clientClosed || emitted || !isTransientGeminiError(err)) {
            throw err;
          }
        }
      }

      if (lastErr && !emitted && !clientClosed) {
        throw lastErr;
      }
      sendEvent({ done: true });
      if (!res.writableEnded) return res.end();
      return;
    } catch (err: unknown) {
      const { statusCode, message } = formatFriendlyGeminiError(err);
      console.error(`[AENZORIA /api/chat/stream] (${statusCode})`, message);
      sendEvent({ error: message });
      if (!res.writableEnded) return res.end();
      return;
    }
  });

  app.get('/api/lyrics', async (req, res) => {
    const artist = String(req.query.artist ?? '').trim();
    const title = String(req.query.title ?? '').trim();
    const album = String(req.query.album ?? '').trim();
    const duration = Number(req.query.duration ?? 0);

    if (!title) {
      return res.status(400).json({ error: 'Se requiere título de canción.' });
    }

    const headers = { 'User-Agent': 'AENZORIA/1.5.2' };
    try {
      if (artist) {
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
          const d1 = (await r1.json()) as {
            syncedLyrics?: string;
            plainLyrics?: string;
          };
          if (d1?.syncedLyrics || d1?.plainLyrics) {
            return res.json({
              syncedLyrics: d1.syncedLyrics || '',
              plainLyrics: d1.plainLyrics || '',
            });
          }
        }
      }

      const q = `${artist} ${title}`.trim();
      const r2 = await fetch(
        `https://lrclib.net/api/search?${new URLSearchParams({ q }).toString()}`,
        {
          headers,
          signal: AbortSignal.timeout(6000),
        }
      );
      if (r2.ok) {
        const arr = (await r2.json()) as Array<{
          syncedLyrics?: string;
          plainLyrics?: string;
        }>;
        if (Array.isArray(arr)) {
          const hit =
            arr.find((it) => it.syncedLyrics) ||
            arr.find((it) => it.plainLyrics);
          if (hit) {
            return res.json({
              syncedLyrics: hit.syncedLyrics || '',
              plainLyrics: hit.plainLyrics || '',
            });
          }
        }
      } else if (r2.status >= 500) {
        return res
          .status(503)
          .json({ syncedLyrics: '', plainLyrics: '', offline: true });
      }

      return res.json({ syncedLyrics: '', plainLyrics: '' });
    } catch (err) {
      console.error('[AENZORIA /api/lyrics]', err);
      return res
        .status(503)
        .json({ syncedLyrics: '', plainLyrics: '', offline: true });
    }
  });

  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat ?? -33.4489);
    const lon = Number(req.query.lon ?? -70.6693);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      return res.status(400).json({ error: 'Coordenadas inválidas' });
    }
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
        lat
      )}&longitude=${encodeURIComponent(
        lon
      )}&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto`;
      const r = await fetch(url);
      if (!r.ok) {
        return res.status(502).json({ error: 'Clima no disponible' });
      }
      const data = await r.json();
      return res.json(data);
    } catch {
      return res.status(502).json({ error: 'Clima no disponible' });
    }
  });

  const ratesCache = new Map<string, { ts: number; rates: Record<string, number> }>();
  app.get('/api/rates', async (req, res) => {
    const base = String(req.query.base ?? 'USD').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(base)) {
      return res.status(400).json({ error: 'Divisa inválida' });
    }
    const cached = ratesCache.get(base);
    if (cached && Date.now() - cached.ts < 30 * 60 * 1000) {
      return res.json({ base, rates: cached.rates });
    }
    try {
      const r = await fetch(`https://open.er-api.com/v6/latest/${base}`);
      if (!r.ok) {
        return res.status(502).json({ error: 'Tasas de cambio no disponibles' });
      }
      const data = (await r.json()) as {
        result?: string;
        rates?: Record<string, number>;
      };
      if (!data.rates || typeof data.rates !== 'object') {
        return res.status(502).json({ error: 'Respuesta de divisas inválida' });
      }
      ratesCache.set(base, { ts: Date.now(), rates: data.rates });
      return res.json({ base, rates: data.rates });
    } catch {
      return res.status(502).json({ error: 'No se pudo consultar divisas' });
    }
  });

  app.post('/api/translate', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY no configurada en el servidor.',
      });
    }
    try {
      const text = String(req.body?.text ?? '').trim().slice(0, 4000);
      const targetLang = String(req.body?.targetLang ?? 'en').trim().slice(0, 24);
      if (!text) {
        return res.json({ detectedLang: 'Auto', translatedText: '' });
      }
      const response = await generateWithRetry(ai, {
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
        config: {
          responseMimeType: 'application/json',
        },
      });
      const raw = (response.text?.trim() || '{}')
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      let parsed: { detectedLang?: string; translatedText?: string } = {};
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = { detectedLang: 'Auto', translatedText: raw };
      }
      return res.json({
        detectedLang: parsed.detectedLang || 'Auto',
        translatedText: parsed.translatedText || '',
      });
    } catch (err: unknown) {
      const { statusCode, message } = formatFriendlyGeminiError(err);
      return res.status(statusCode).json({ error: message });
    }
  });

  app.get('/api/release', async (_req, res) => {
    const releaseDir = path.resolve(process.cwd(), 'release');
    const installerPath = path.join(releaseDir, 'AENZORIASetup.exe');
    const zipPath = path.join(releaseDir, 'AENZORIA-1.5.2-win.zip');
    const metaPath = path.join(releaseDir, 'release-info.json');
    const shaTxtPath = path.join(releaseDir, 'SHA256.txt');

    let sha256: string | null = null;
    let builtAt: string | null = null;
    let installerBytes: number | null = null;
    let zipBytes: number | null = null;

    try {
      const rawMeta = await fs.readFile(metaPath, 'utf-8');
      const parsed = JSON.parse(rawMeta) as {
        sha256?: string;
        builtAt?: string;
        installerBytes?: number;
        zipBytes?: number;
      };
      if (parsed.sha256 && /^[a-f0-9]{64}$/i.test(parsed.sha256)) {
        sha256 = parsed.sha256.toLowerCase();
      }
      builtAt = parsed.builtAt || null;
      installerBytes = parsed.installerBytes ?? null;
      zipBytes = parsed.zipBytes ?? null;
    } catch {
      // fallback to SHA256.txt or live exe hashing
    }

    if (!sha256) {
      try {
        const txt = await fs.readFile(shaTxtPath, 'utf-8');
        const m = txt.match(/\b([a-f0-9]{64})\b/i);
        if (m) sha256 = m[1].toLowerCase();
      } catch {
        // ignore if SHA256.txt not present
      }
    }

    const zipExists = fsSync.existsSync(zipPath);
    const exeExists = fsSync.existsSync(installerPath);

    if (zipExists && zipBytes === null) {
      try {
        zipBytes = (await fs.stat(zipPath)).size;
      } catch {
        // ignore
      }
    }
    if (exeExists) {
      try {
        const st = await fs.stat(installerPath);
        if (installerBytes === null) installerBytes = st.size;
        if (!sha256) {
          sha256 = await new Promise<string>((resolve, reject) => {
            const hash = crypto.createHash('sha256');
            const stream = fsSync.createReadStream(installerPath);
            stream.on('data', (chunk) => hash.update(chunk));
            stream.on('end', () => resolve(hash.digest('hex')));
            stream.on('error', reject);
          });
        }
      } catch {
        // ignore
      }
    }

    return res.json({
      app: 'AENZORIA',
      version: '1.5.2',
      installerName: 'AENZORIASetup.exe',
      zipName: 'AENZORIA-1.5.2-win.zip',
      downloadUrl: '/download/AENZORIA-1.5.2-win.zip',
      available: zipExists,
      sha256,
      installerBytes,
      zipBytes,
      builtAt,
    });
  });

  app.get('/download/AENZORIA-1.5.2-win.zip', (_req, res) => {
    const zipPath = path.resolve(
      process.cwd(),
      'release',
      'AENZORIA-1.5.2-win.zip'
    );
    if (!fsSync.existsSync(zipPath)) {
      return res.status(404).json({
        error:
          'AENZORIA-1.5.2-win.zip aún no está compilado. Ejecuta npm run release:win en Windows.',
      });
    }
    return res.download(zipPath, 'AENZORIA-1.5.2-win.zip');
  });

  app.get('/download/AENZORIA-1.5.2-proyecto.zip', (_req, res) => {
    const tmpZip = path.join(
      os.tmpdir(),
      `aenzoria-1.5.2-src-${Date.now()}.zip`
    );
    const rootDir = process.cwd();
    const pyScript = [
      'import os, sys, zipfile',
      'root = os.path.abspath(sys.argv[1])',
      'out_zip = sys.argv[2]',
      "skip_dirs = {'node_modules', 'dist', 'release', '.git', '.aistudio', 'coverage'}",
      "skip_files = {'config.json'}",
      "with zipfile.ZipFile(out_zip, 'w', zipfile.ZIP_DEFLATED) as zf:",
      '    for cur, dirs, files in os.walk(root):',
      '        dirs[:] = [d for d in dirs if d not in skip_dirs]',
      '        for fn in files:',
      "            if fn in skip_files or (fn.startswith('.env') and fn != '.env.example') or fn.endswith('.log'):",
      '                continue',
      '            full = os.path.join(cur, fn)',
      "            rel = os.path.join('AENZORIA', os.path.relpath(full, root))",
      '            zf.write(full, rel)',
    ].join('\n');

    execFile('python3', ['-c', pyScript, rootDir, tmpZip], (err) => {
      if (err || !fsSync.existsSync(tmpZip)) {
        console.error('[AENZORIA source zip]', err);
        return res
          .status(500)
          .json({ error: 'No se pudo empaquetar el proyecto .zip.' });
      }
      return res.download(tmpZip, 'AENZORIA-1.5.2-proyecto.zip', () => {
        fs.unlink(tmpZip).catch(() => {});
      });
    });
  });

  app.get('/download', (_req, res) => {
    const webLanding = path.resolve(__dirname, 'web', 'index.html');
    if (fsSync.existsSync(webLanding)) {
      return res.sendFile(webLanding);
    }
    return res.redirect('/');
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AENZORIA Web listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
