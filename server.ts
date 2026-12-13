import 'dotenv/config';
import express from 'express';
import { Archiver, ArchiverError, ZipArchive } from 'archiver';
import crypto from 'node:crypto';
import fsSync from 'node:fs';
import http from 'node:http';
import fs from 'fs/promises';
import os from 'node:os';
import path from 'path';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'url';
import {
  FunctionDeclaration,
  GenerateContentResponse,
  GoogleGenAI,
  ThinkingLevel,
  Type,
} from '@google/genai';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const CONFIG_PATH = path.resolve(process.cwd(), 'config.json');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const isCloudEnv =
  process.env.DISABLE_HMR === 'true' ||
  Boolean(process.env.K_SERVICE) ||
  Boolean(process.env.CLOUD_RUN_JOB) ||
  /\.run\.app/i.test(process.env.APP_URL || '');

const TONES: Record<string, string> = {
  Amable: 'cálida y cercana',
  Divertida: 'bromista y entretenida',
  Profesional: 'formal y precisa',
  Directa: 'breve y al grano',
  Chilena: 'informal, con modismos chilenos suaves',
};

const DEFAULT_WEB_GEMINI_MODEL = 'gemini-2.5-flash-lite';
const ALLOWED_WEB_GEMINI_MODELS = new Set([
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
  'gemini-3-flash-preview',
]);

function normalizeWebGeminiModel(rawModel: unknown): string {
  const clean = typeof rawModel === 'string' ? rawModel.trim() : '';
  if (!clean) return DEFAULT_WEB_GEMINI_MODEL;
  return ALLOWED_WEB_GEMINI_MODELS.has(clean) ? clean : DEFAULT_WEB_GEMINI_MODEL;
}

const GEMINI_FAST_MODELS: Array<{ model: string; thinkingLevel?: ThinkingLevel }> = [
  { model: 'gemini-2.5-flash-lite' },
  { model: 'gemini-3-flash-preview', thinkingLevel: ThinkingLevel.LOW },
  { model: 'gemini-2.5-pro' },
];

const GEMINI_MULTIMODAL_MODELS: Array<{ model: string; thinkingLevel?: ThinkingLevel }> = [
  { model: 'gemini-2.5-flash-lite' },
  { model: 'gemini-2.5-pro' },
  { model: 'gemini-3-flash-preview', thinkingLevel: ThinkingLevel.LOW },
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
      const cfg: Parameters<GoogleGenAI['models']['generateContent']>[0]['config'] = {
        ...request.config,
      };
      if (entry.thinkingLevel && /^gemini-[34]/i.test(entry.model)) {
        cfg.thinkingConfig = { thinkingLevel: entry.thinkingLevel };
      }
      return await ai.models.generateContent({
        model: entry.model,
        contents: request.contents,
        config: cfg,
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
  const systemInstruction = `Eres ${name || 'AENZORIA'}, una asistente femenina inteligente, cálida y resolutiva estilo Dynamic Island. ${langRule}, con personalidad ${toneDesc}. Habla en español natural, cercano y directo, sin respuestas robóticas ni excusas innecesarias. Tienes herramientas para controlar música/Spotify, abrir URLs o búsquedas web, consultar estado del sistema, crear tareas en To-do, agendar eventos en Today, iniciar Pomodoro y abrir captura OCR. Cuando el usuario pida acciones en AENZORIA o web, ejecuta la herramienta de inmediato y confirma de forma breve, natural y amigable.${ctxRule} ${extra || ''}`.trim();

  type GeminiPart =
    | { text: string }
    | { inlineData: { mimeType: string; data: string } };
  const contents: Array<{ role: 'user' | 'model'; parts: GeminiPart[] }> = [];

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

  let runtimeWebGeminiModel = DEFAULT_WEB_GEMINI_MODEL;

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'AENZORIA',
      version: '1.5.2',
      repository: 'https://github.com/Crt2026/AENZORIA',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      geminiModel: runtimeWebGeminiModel,
      spotifyConfigured: Boolean(getValidSpotifyClientId()),
    });
  });

  app.get('/api/ai/settings', (_req, res) => {
    const key = (process.env.GEMINI_API_KEY || '').trim();
    const masked = !key
      ? ''
      : key.length <= 8
        ? '••••••••'
        : `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
    res.json({
      configured: Boolean(key),
      maskedKey: masked,
      model: runtimeWebGeminiModel,
      source: key ? 'env' : 'none',
    });
  });

  app.post('/api/ai/test-and-save', async (req, res) => {
    const reqKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
    const reqModel = typeof req.body?.model === 'string' ? req.body.model.trim() : runtimeWebGeminiModel;
    const chosenModel = normalizeWebGeminiModel(reqModel);
    const keyToTest = reqKey || (process.env.GEMINI_API_KEY || '').trim();
    if (!keyToTest) {
      return res.status(400).json({ ok: false, connected: false, error: 'Ingresa una API Key de Gemini.' });
    }
    try {
      const testAi = new GoogleGenAI({
        apiKey: keyToTest,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      await testAi.models.generateContent({
        model: chosenModel,
        contents: 'Responde únicamente: OK',
      });
      if (reqKey) {
        process.env.GEMINI_API_KEY = reqKey;
      }
      runtimeWebGeminiModel = chosenModel;
      const masked =
        keyToTest.length <= 8 ? '••••••••' : `${keyToTest.slice(0, 4)}••••••••${keyToTest.slice(-4)}`;
      return res.json({
        ok: true,
        connected: true,
        model: chosenModel,
        maskedKey: masked,
      });
    } catch (err) {
      const { message, statusCode } = formatFriendlyGeminiError(err);
      return res.status(statusCode || 400).json({ ok: false, connected: false, error: message });
    }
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

  const webAssistantTools: FunctionDeclaration[] = [
    {
      name: 'media_control',
      description: 'Controla reproducción multimedia, volumen, Spotify o reproducción de canciones en YouTube.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            enum: ['playPause', 'play', 'pause', 'next', 'prev', 'setVolume', 'volumeUp', 'volumeDown', 'mute', 'unmute', 'searchPlaySpotify', 'playYouTube'],
          },
          query: { type: Type.STRING },
          value: { type: Type.NUMBER },
        },
        required: ['action'],
      },
    },
    {
      name: 'open_url',
      description: 'Abre páginas web, búsquedas en Google o búsquedas en YouTube.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          targetType: { type: Type.STRING, enum: ['url', 'web_search', 'youtube_search'] },
          query: { type: Type.STRING },
        },
        required: ['query'],
      },
    },
    {
      name: 'manage_todo_and_calendar',
      description: 'Gestiona tareas, eventos, temporizador Pomodoro y navegación de AENZORIA.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            enum: ['addTask', 'toggleTask', 'addEvent', 'startPomodoro', 'navigateNotch'],
          },
          title: { type: Type.STRING },
          dueOrTime: { type: Type.STRING },
          minutes: { type: Type.NUMBER },
          page: { type: Type.STRING },
        },
        required: ['action'],
      },
    },
    {
      name: 'system_setting',
      description: 'Consulta telemetría del sistema o abre el escáner de pantalla.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            enum: ['getSystemInfo', 'openOcr'],
          },
        },
        required: ['action'],
      },
    },
  ];

  async function runWebAssistantAgent(
    ai: GoogleGenAI,
    body: GeminiChatPayload & { systemVolume?: number },
    onChunk?: (chunk: string) => void
  ) {
    const built = buildChatRequest(body ?? {});
    if (built.empty) {
      return { empty: true as const, reply: '', uiActions: [] as Array<Record<string, unknown>> };
    }
    const hasAttachment = Boolean(body?.attachment?.imageData || body?.attachment?.text);
    const chain = hasAttachment ? GEMINI_MULTIMODAL_MODELS : GEMINI_FAST_MODELS;
    const uiActions: Array<Record<string, unknown>> = [];

    const runWebTool = (name: string, args: Record<string, unknown>) => {
      if (name === 'media_control') {
        const act = String(args.action || '');
        if (act === 'searchPlaySpotify') {
          uiActions.push({ type: 'spotify_search_play', query: String(args.query || '') });
          return { ok: true, action: 'spotify_search_play', query: args.query || '' };
        }
        if (act === 'playYouTube') {
          const q = String(args.query || '').trim();
          const ytUrl = q
            ? `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
            : 'https://www.youtube.com/';
          uiActions.push({ type: 'open_url', url: ytUrl });
          return { ok: true, action: 'playYouTube', openedUrl: ytUrl };
        }
        if (['playPause', 'play', 'pause', 'next', 'prev'].includes(act)) {
          uiActions.push({ type: 'smtc_control', command: act });
          return { ok: true, action: act };
        }
        return { ok: false, error: 'El control maestro de audio requiere la app de escritorio Windows.' };
      }
      if (name === 'open_url' || name === 'open_path_or_url') {
        const q = String(args.query || '').trim();
        const t = String(args.targetType || 'url');
        const rawUrl =
          t === 'youtube_search'
            ? `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
            : t === 'web_search' || !/^https?:\/\//i.test(q)
              ? /\s/.test(q) || t === 'web_search'
                ? `https://www.google.com/search?q=${encodeURIComponent(q)}`
                : `https://${q}`
              : q;
        uiActions.push({ type: 'open_url', url: rawUrl });
        return { ok: true, openedUrl: rawUrl };
      }
      if (name === 'manage_todo_and_calendar' || name === 'system_setting' || name === 'system_and_notch_control') {
        const act = String(args.action || '');
        if (act === 'getSystemInfo') {
          const totalGb = Math.round((os.totalmem() / 1073741824) * 10) / 10;
          const freeGb = Math.round((os.freemem() / 1073741824) * 10) / 10;
          return {
            ok: true,
            stats: {
              cpus: os.cpus()?.length || 0,
              ramUsedGb: Math.round((totalGb - freeGb) * 10) / 10,
              ramTotalGb: totalGb,
            },
          };
        }
        if (act === 'addTask') {
          uiActions.push({
            type: 'add_task',
            title: String(args.title || ''),
            dueOrTime: String(args.dueOrTime || ''),
          });
          return { ok: true, addedTask: args.title };
        }
        if (act === 'toggleTask') {
          uiActions.push({
            type: 'toggle_task',
            title: String(args.title || ''),
          });
          return { ok: true, toggledTask: args.title };
        }
        if (act === 'addEvent') {
          uiActions.push({
            type: 'add_event',
            title: String(args.title || ''),
            dueOrTime: String(args.dueOrTime || ''),
          });
          return { ok: true, addedEvent: args.title };
        }
        if (act === 'startPomodoro') {
          uiActions.push({ type: 'start_pomodoro', minutes: args.minutes });
          return { ok: true, startedPomodoro: true };
        }
        if (act === 'openOcr') {
          uiActions.push({ type: 'open_ocr' });
          return { ok: true, openedOcr: true };
        }
        if (act === 'navigateNotch') {
          uiActions.push({ type: 'go_page', page: String(args.page || 'chat') });
          return { ok: true, navigatedTo: args.page };
        }
      }
      return { ok: false, error: 'Herramienta disponible solo en la app de escritorio Windows.' };
    };

    let lastErr: unknown;
    for (const entry of chain) {
      try {
        const conversation: Array<{ role: 'user' | 'model'; parts: Array<Record<string, unknown>> }> =
          built.contents.map((c) => ({ role: c.role, parts: [...c.parts] }));
        let finalReply = '';
        for (let round = 0; round < 4; round += 1) {
          const genCfg: Parameters<GoogleGenAI['models']['generateContent']>[0]['config'] = {
            systemInstruction: built.systemInstruction,
            tools: [{ functionDeclarations: webAssistantTools }],
          };
          if (entry.thinkingLevel && /^gemini-[34]/i.test(entry.model)) {
            genCfg.thinkingConfig = { thinkingLevel: entry.thinkingLevel };
          }
          const streamResp = await ai.models.generateContentStream({
            model: entry.model,
            contents: conversation as Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'],
            config: genCfg,
          });

          let turnText = '';
          const turnCalls: Array<{ id?: string; name?: string; args?: Record<string, unknown> }> = [];
          const modelParts: Array<Record<string, unknown>> = [];

          for await (const chunk of streamResp) {
            const cParts = chunk?.candidates?.[0]?.content?.parts;
            if (Array.isArray(cParts) && cParts.length > 0) {
              for (const p of cParts) {
                if (p.functionCall) {
                  modelParts.push(p as unknown as Record<string, unknown>);
                }
              }
            }
            if (Array.isArray(chunk.functionCalls) && chunk.functionCalls.length > 0) {
              for (const fc of chunk.functionCalls) {
                turnCalls.push({
                  id: fc.id,
                  name: fc.name,
                  args: (fc.args || {}) as Record<string, unknown>,
                });
              }
            }
            const delta = typeof chunk.text === 'string' ? chunk.text : '';
            if (delta) {
              turnText += delta;
              if (turnCalls.length === 0 && onChunk) {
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
            const responseParts = turnCalls.map((fc) => ({
              functionResponse: {
                id: fc.id,
                name: fc.name,
                response: runWebTool(fc.name || '', (fc.args || {}) as Record<string, unknown>),
              },
            }));
            conversation.push({ role: 'user', parts: responseParts });
            continue;
          }
          finalReply = turnText.trim();
          break;
        }
        const safeReply = finalReply || 'Listo.';
        if (!finalReply && onChunk) {
          onChunk(safeReply);
        }
        return { empty: false as const, reply: safeReply, uiActions };
      } catch (err) {
        lastErr = err;
        if (!isTransientGeminiError(err)) throw err;
      }
    }
    throw lastErr;
  }

  app.post('/api/chat', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY no está configurada en el entorno del servidor. Configúrala en Settings > Secrets.',
      });
    }

    try {
      const result = await runWebAssistantAgent(ai, req.body ?? {});
      if (result.empty) {
        return res.status(400).json({ error: 'El mensaje está vacío.' });
      }
      return res.json({ reply: result.reply, uiActions: result.uiActions });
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
      const result = await runWebAssistantAgent(ai, req.body ?? {}, (chunk) => {
        if (!clientClosed) sendEvent({ chunk });
      });
      sendEvent({ done: true, uiActions: result.uiActions });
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

  app.post('/api/tts', async (req, res) => {
    let text = String(req.body?.text ?? '');
    text = text
      .replace(/```[\s\S]*?```/g, ', te dejé el código listo en el chat. ')
      .replace(/```[\s\S]*$/g, ', te dejé el código listo en el chat. ')
      .replace(/(?:^|\n)\s*\|[^\n]+\|\s*(?:\n\s*\|[^\n]+\|\s*)+/g, ', te dejé la tabla lista en el chat. ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
      .replace(/https?:\/\/\S+/gi, '')
      .replace(/^#{1,6}\s+(.+)$/gm, '$1. ')
      .replace(/^\s*(?:[-*•]|\d+\.)\s+/gm, ', ')
      .replace(/[*_~>|`#]/g, '')
      .replace(/\s*[;:]\s*/g, ', ')
      .replace(/\s*[—–]\s*/g, ', ')
      .replace(/\n+/g, '. ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1600);
    if (!text) {
      return res.status(400).json({ error: 'Texto vacío.' });
    }
    const allowedVoices = new Set([
      'es-CL-CatalinaNeural',
      'es-MX-DaliaNeural',
      'es-ES-ElviraNeural',
    ]);
    const voice = allowedVoices.has(String(req.body?.voice ?? ''))
      ? String(req.body.voice)
      : 'es-CL-CatalinaNeural';
    const rawRate = String(req.body?.rate ?? '+2%');
    const rate = /^[+-]\d{1,2}%$/.test(rawRate) ? rawRate : '+2%';

    let tts: MsEdgeTTS | null = null;
    try {
      tts = new MsEdgeTTS({ connectionTimeoutMs: 6000, synthesisTimeoutMs: 12000 });
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, { rate });
      const chunks: Buffer[] = [];
      for await (const c of audioStream) {
        chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      }
      const buf = Buffer.concat(chunks);
      if (!buf.length) {
        return res.status(502).json({ error: 'Audio vacío de Edge TTS.' });
      }
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      return res.send(buf);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error en Edge TTS.';
      return res.status(502).json({ error: msg });
    } finally {
      try {
        tts?.close?.();
      } catch {
        // ignore close error
      }
    }
  });

  app.post('/api/transcribe', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY no configurada.' });
    }
    try {
      const audioBase64 = String(req.body?.audioBase64 ?? '').trim();
      const mimeType = String(req.body?.mimeType ?? 'audio/webm').split(';')[0].trim();
      if (!audioBase64) {
        return res.status(400).json({ error: 'Audio vacío.' });
      }
      const response = await ai.models.generateContent({
        model: runtimeWebGeminiModel || DEFAULT_WEB_GEMINI_MODEL,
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
      return res.json({ text: String(response.text || '').trim() });
    } catch (err: unknown) {
      const { statusCode, message } = formatFriendlyGeminiError(err);
      return res.status(statusCode).json({ error: message });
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

  app.get('/api/artwork', async (req, res) => {
    const cleanTitle = String(req.query.title ?? '')
      .replace(/\(feat\.[^)]+\)/gi, '')
      .replace(/\[[^\]]+\]/g, '')
      .trim()
      .slice(0, 160);
    const cleanArtist = String(req.query.artist ?? '')
      .split(',')[0]
      .replace(/\(.*?\)/g, '')
      .trim()
      .slice(0, 120);

    if (!cleanTitle) {
      return res.status(400).json({ artworkUrl: null });
    }

    const term = [cleanTitle, cleanArtist].filter(Boolean).join(' ');
    try {
      const r1 = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=1`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (r1.ok) {
        const d1 = (await r1.json()) as {
          results?: Array<{ artworkUrl100?: string; artworkUrl60?: string }>;
        };
        const hit = d1?.results?.[0];
        const rawArt = String(hit?.artworkUrl100 || hit?.artworkUrl60 || '');
        if (rawArt) {
          return res.json({
            artworkUrl: rawArt.replace(/\/\d+x\d+bb\./, '/600x600bb.'),
          });
        }
      }
    } catch {
      // fall through to Deezer
    }

    try {
      const dzQuery = cleanArtist
        ? `artist:"${cleanArtist}" track:"${cleanTitle}"`
        : term;
      const r2 = await fetch(
        `https://api.deezer.com/search?q=${encodeURIComponent(dzQuery)}&limit=1`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (r2.ok) {
        const d2 = (await r2.json()) as {
          data?: Array<{
            album?: { cover_xl?: string; cover_big?: string; cover_medium?: string };
          }>;
        };
        const hit = d2?.data?.[0];
        const dzUrl = String(
          hit?.album?.cover_xl ||
            hit?.album?.cover_big ||
            hit?.album?.cover_medium ||
            ''
        );
        if (dzUrl.startsWith('https://')) {
          return res.json({ artworkUrl: dzUrl });
        }
      }
    } catch {
      // ignore offline
    }

    return res.json({ artworkUrl: null });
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
    const primaryInstaller = path.join(releaseDir, 'AENZORIA-Setup-1.5.2.exe');
    const legacyInstaller = path.join(releaseDir, 'AENZORIASetup.exe');
    const installerPath = fsSync.existsSync(primaryInstaller) ? primaryInstaller : legacyInstaller;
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
      installerName: 'AENZORIA-Setup-1.5.2.exe',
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

  const ZIP_CACHE_TTL_MS = 60_000;
  let zipCache: { buffer: Buffer; builtAt: number } | null = null;
  let zipBuildInFlight: Promise<Buffer> | null = null;

  async function addDirectoryToArchive(
    archive: Archiver,
    absDir: string,
    zipPrefix: string,
    excludedDirs: Set<string>,
    excludedRelPaths: Set<string>,
    baseDir: string
  ): Promise<void> {
    const entries = await fs.readdir(absDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(absDir, entry.name);
      const relFromRoot = path.relative(baseDir, fullPath).replace(/\\/g, '/');
      if (excludedDirs.has(entry.name) || excludedRelPaths.has(relFromRoot)) {
        continue;
      }
      if (entry.isDirectory()) {
        await addDirectoryToArchive(
          archive,
          fullPath,
          `${zipPrefix}/${entry.name}`,
          excludedDirs,
          excludedRelPaths,
          baseDir
        );
      } else if (entry.isFile()) {
        if (
          entry.name === 'config.json' ||
          (entry.name.startsWith('.env') && entry.name !== '.env.example') ||
          entry.name.endsWith('.log')
        ) {
          continue;
        }
        archive.file(fullPath, { name: `${zipPrefix}/${entry.name}` });
      }
    }
  }

  async function buildProjectZipBuffer(): Promise<Buffer> {
    const rootDir = process.cwd();
    const archive = new ZipArchive({ zlib: { level: 6 } });
    const pass = new PassThrough();
    const chunks: Buffer[] = [];

    const bufferPromise = new Promise<Buffer>((resolve, reject) => {
      pass.on('data', (chunk: Buffer) => chunks.push(chunk));
      pass.on('end', () => resolve(Buffer.concat(chunks)));
      pass.on('error', reject);
      archive.on('error', reject);
      archive.on('warning', (err: ArchiverError) => {
        if (err.code !== 'ENOENT') {
          reject(err);
        }
      });
    });

    archive.pipe(pass);

    const rootFiles = [
      'README.md',
      'package.json',
      'tsconfig.json',
      'vite.config.ts',
      'index.html',
      'server.ts',
      'metadata.json',
      'firebase-applet-config.json',
      '.env.example',
      'INSTALAR_AENZORIA.bat',
      'ABRIR_AENZORIA.bat',
      'COMPILAR_AENZORIA.bat',
      'DESINSTALAR_AENZORIA.bat',
    ];

    for (const fileName of rootFiles) {
      const absPath = path.join(rootDir, fileName);
      if (fsSync.existsSync(absPath) && fsSync.statSync(absPath).isFile()) {
        archive.file(absPath, { name: `AENZORIA/${fileName}` });
      }
    }

    const excludedDirs = new Set([
      'node_modules',
      '.git',
      'dist',
      'release',
      '.aistudio',
      'coverage',
    ]);
    // Exclude raw offline sprite sheets / screen captures so the project archive stays compact and fast
    const excludedRelPaths = new Set(['public/assets/aistudio']);

    const dirsToPackage = ['electron', 'src', 'public', 'scripts', 'web'];
    for (const dirName of dirsToPackage) {
      const absDir = path.join(rootDir, dirName);
      if (fsSync.existsSync(absDir) && fsSync.statSync(absDir).isDirectory()) {
        await addDirectoryToArchive(
          archive,
          absDir,
          `AENZORIA/${dirName}`,
          excludedDirs,
          excludedRelPaths,
          rootDir
        );
      }
    }

    await archive.finalize();
    return bufferPromise;
  }

  async function getProjectZipBuffer(): Promise<Buffer> {
    if (zipCache && Date.now() - zipCache.builtAt < ZIP_CACHE_TTL_MS) {
      return zipCache.buffer;
    }
    if (!zipBuildInFlight) {
      zipBuildInFlight = buildProjectZipBuffer()
        .then((buffer) => {
          zipCache = { buffer, builtAt: Date.now() };
          return buffer;
        })
        .finally(() => {
          zipBuildInFlight = null;
        });
    }
    return zipBuildInFlight;
  }

  const handleDynamicZipDownload = async (
    _req: express.Request,
    res: express.Response
  ) => {
    try {
      const zipBuffer = await getProjectZipBuffer();
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="AENZORIA-1.5.2-win.zip"'
      );
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(zipBuffer);
    } catch (err) {
      console.error('[AENZORIA /api/download-zip]', err);
      if (!res.headersSent) {
        return res
          .status(500)
          .json({ error: 'No se pudo generar el archivo AENZORIA-1.5.2-win.zip.' });
      }
    }
  };

  app.get('/api/download-zip', handleDynamicZipDownload);
  app.get('/download/AENZORIA-1.5.2-proyecto.zip', handleDynamicZipDownload);

  app.get('/download', (_req, res) => {
    const webLanding = path.resolve(__dirname, 'web', 'index.html');
    if (fsSync.existsSync(webLanding)) {
      return res.sendFile(webLanding);
    }
    return res.redirect('/');
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: isCloudEnv ? false : { server: httpServer },
        ws: isCloudEnv ? (false as const) : undefined,
        watch: isCloudEnv ? null : undefined,
      },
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

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AENZORIA Web listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
