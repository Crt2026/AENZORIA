import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  Auth,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';

interface FirebaseAppletConfig {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
  oAuthClientId?: string;
}

const configModules = import.meta.glob<{ default: FirebaseAppletConfig }>(
  '../../firebase-applet-config.json',
  { eager: true }
);
const firebaseConfig: FirebaseAppletConfig =
  configModules['../../firebase-applet-config.json']?.default ?? {};

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
];

const app = firebaseConfig.apiKey
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;
const auth: Auth | null = app ? getAuth(app) : null;

const provider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));

export const ELECTRON_GOOGLE_REDIRECT_URI =
  'http://127.0.0.1:42813/oauth2callback';
const GOOGLE_CLIENT_ID_STORAGE_KEY = 'aenzoria_google_client_id';

export function getStoredGoogleClientId(): string {
  try {
    return (window.localStorage.getItem(GOOGLE_CLIENT_ID_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredGoogleClientId(clientId: string): string {
  const clean = clientId.trim();
  try {
    if (clean) {
      window.localStorage.setItem(GOOGLE_CLIENT_ID_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(GOOGLE_CLIENT_ID_STORAGE_KEY);
    }
  } catch {
    // ignore storage restriction
  }
  window.aenzoriaElectron
    ?.saveGeminiConfig?.({ googleClientId: clean })
    .catch(() => {});
  return clean;
}

// In-memory access token cache ONLY (never persisted to localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let cachedDesktopUser: User | null = null;
let isSigningIn = false;
const authListeners = new Set<(user: User | null, hasToken: boolean) => void>();

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generatePkceVerifier(): string {
  const arr = new Uint8Array(48);
  window.crypto.getRandomValues(arr);
  return base64UrlEncode(arr);
}

async function generatePkceChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return base64UrlEncode(new Uint8Array(digest));
}

function notifyTokenExpired(): void {
  cachedAccessToken = null;
  const currentUser = cachedDesktopUser ?? auth?.currentUser ?? null;
  authListeners.forEach((cb) => cb(currentUser, false));
}

export function subscribeGoogleAuth(
  onUpdate: (user: User | null, hasToken: boolean) => void
): () => void {
  authListeners.add(onUpdate);
  if (cachedDesktopUser && cachedAccessToken) {
    onUpdate(cachedDesktopUser, true);
  }
  if (!auth) {
    if (!cachedAccessToken) onUpdate(null, false);
    return () => {
      authListeners.delete(onUpdate);
    };
  }
  const unsub = onAuthStateChanged(auth, (user) => {
    if (!user) {
      if (!cachedAccessToken && !cachedDesktopUser) {
        onUpdate(null, false);
      }
      return;
    }
    if (!isSigningIn && !cachedAccessToken) {
      onUpdate(user, false);
      return;
    }
    onUpdate(user, Boolean(cachedAccessToken));
  });
  return () => {
    authListeners.delete(onUpdate);
    unsub();
  };
}

async function resolveElectronGoogleClientId(): Promise<string> {
  const local = getStoredGoogleClientId();
  if (local) return local;
  try {
    const diskCfg = await window.aenzoriaElectron?.loadGeminiConfig?.();
    const diskId = (diskCfg?.googleClientId || '').trim();
    if (diskId) {
      setStoredGoogleClientId(diskId);
      return diskId;
    }
  } catch {
    // ignore IPC load failure
  }
  return '';
}

async function runElectronLoopbackGoogleAuth(): Promise<{
  user: User;
  accessToken: string;
}> {
  const customClientId = await resolveElectronGoogleClientId();
  if (!customClientId) {
    throw new Error(
      `DESKTOP_CLIENT_REQUIRED: Para evitar Error 400 (redirect_uri_mismatch) en Windows, crea un OAuth Client ID de tipo "Aplicación de escritorio" en Google Cloud Console y pégalo en Settings > Ask AENZORIA > Cuenta de Google (URL loopback: ${ELECTRON_GOOGLE_REDIRECT_URI}).`
    );
  }
  const clientId = customClientId;

  const codeVerifier = generatePkceVerifier();
  const codeChallenge = await generatePkceChallenge(codeVerifier);
  const state = generatePkceVerifier().slice(0, 24);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: ELECTRON_GOOGLE_REDIRECT_URI,
    response_type: 'code',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    scope: ['openid', 'email', 'profile', ...WORKSPACE_SCOPES].join(' '),
    access_type: 'offline',
    prompt: 'select_account consent',
    state,
  });
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  const callback = await window.aenzoriaElectron!.startLoopbackAuth(
    authUrl,
    '/oauth2callback',
    42813,
    true
  );

  const parsed = new URL(callback.url);
  const oauthErr = parsed.searchParams.get('error');
  const oauthErrDesc = parsed.searchParams.get('error_description') || '';
  if (oauthErr) {
    if (/redirect_uri_mismatch/i.test(`${oauthErr} ${oauthErrDesc}`)) {
      throw new Error(
        `redirect_uri_mismatch: usa un Client ID de tipo "Aplicación de escritorio" en Settings > Ask AENZORIA > Cuenta de Google o autoriza ${ELECTRON_GOOGLE_REDIRECT_URI}.`
      );
    }
    throw new Error(`Google OAuth error: ${oauthErrDesc || oauthErr}`);
  }

  const returnedState = parsed.searchParams.get('state');
  if (returnedState && returnedState !== state) {
    throw new Error('Validación de estado OAuth inválida. Intenta de nuevo.');
  }

  let accessToken = '';
  const code = parsed.searchParams.get('code');
  if (code) {
    const usedRedirectUri = callback.redirectUri || ELECTRON_GOOGLE_REDIRECT_URI;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        code,
        code_verifier: codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: usedRedirectUri,
      }),
    });
    const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };
    if (!tokenRes.ok || !tokenJson.access_token) {
      const desc = `${tokenJson.error || ''} ${tokenJson.error_description || ''}`.trim();
      if (/client_secret/i.test(desc)) {
        throw new Error(
          'El Client ID actual es de tipo Web y requiere client_secret. Crea un OAuth Client ID de tipo "Aplicación de escritorio" en Google Cloud Console y pégalo en Settings > Ask AENZORIA > Cuenta de Google.'
        );
      }
      throw new Error(desc || 'No se pudo intercambiar el código OAuth por token.');
    }
    accessToken = tokenJson.access_token;
  } else {
    const hashParams = new URLSearchParams(
      parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.search
    );
    accessToken = hashParams.get('access_token') || '';
  }

  if (!accessToken) {
    throw new Error('No se recibió el token de acceso de Google.');
  }

  cachedAccessToken = accessToken;
  const profileRes = await fetch(
    'https://www.googleapis.com/oauth2/v3/userinfo',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const profile = profileRes.ok
    ? ((await profileRes.json()) as {
        sub?: string;
        name?: string;
        email?: string;
        picture?: string;
      })
    : {};
  const desktopUser = {
    uid: profile.sub || 'google-desktop',
    displayName: profile.name || 'Usuario Google',
    email: profile.email || '',
    photoURL: profile.picture || null,
  } as unknown as User;
  cachedDesktopUser = desktopUser;
  authListeners.forEach((cb) => cb(desktopUser, true));
  return { user: desktopUser, accessToken };
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const isElectron =
      typeof window !== 'undefined' && Boolean(window.aenzoriaElectron?.isElectron);
    const customDesktopClient = isElectron ? await resolveElectronGoogleClientId() : '';

    if (isElectron && (customDesktopClient || window.location.protocol === 'file:')) {
      return await runElectronLoopbackGoogleAuth();
    }

    try {
      if (!auth) {
        throw new Error('Falta firebase-applet-config.json para iniciar sesión.');
      }
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('No se recibió el token de acceso de Google.');
      }
      cachedAccessToken = credential.accessToken;
      cachedDesktopUser = result.user;
      return { user: result.user, accessToken: cachedAccessToken };
    } catch (popupErr) {
      if (isElectron) {
        return await runElectronLoopbackGoogleAuth();
      }
      throw popupErr;
    }
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleWorkspace(): Promise<void> {
  cachedAccessToken = null;
  cachedDesktopUser = null;
  authListeners.forEach((cb) => cb(null, false));
  if (auth) {
    await signOut(auth).catch(() => {});
  }
}

export function getWorkspaceAccessToken(): string | null {
  return cachedAccessToken;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  start: string;
  end?: string;
  htmlLink?: string;
}

export async function fetchUpcomingCalendarEvents(
  maxResults = 8
): Promise<CalendarEventItem[]> {
  const token = cachedAccessToken;
  if (!token) throw new Error('Sesión de Google no conectada.');

  const now = new Date();
  const inSevenDays = new Date(now.getTime() + 14 * 86400 * 1000);
  const params = new URLSearchParams({
    timeMin: now.toISOString(),
    timeMax: inSevenDays.toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: String(maxResults),
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (res.status === 401) {
    notifyTokenExpired();
    throw new Error('Tu sesión de Google expiró. Vuelve a conectarla en Ajustes.');
  }
  if (!res.ok) {
    throw new Error(`Calendar API (${res.status})`);
  }
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      htmlLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  };
  return (data.items || []).map((ev) => ({
    id: ev.id,
    summary: ev.summary || '(Sin título)',
    start: ev.start?.dateTime || ev.start?.date || '',
    end: ev.end?.dateTime || ev.end?.date || '',
    htmlLink: ev.htmlLink,
  }));
}

export async function createGoogleCalendarEvent(input: {
  summary: string;
  startIso: string;
  endIso?: string;
  description?: string;
}): Promise<CalendarEventItem> {
  const token = cachedAccessToken;
  if (!token) throw new Error('Sesión de Google no conectada.');

  const startDate = new Date(input.startIso);
  const endDate = input.endIso
    ? new Date(input.endIso)
    : new Date(startDate.getTime() + 60 * 60 * 1000);

  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: input.summary,
        description: input.description || '',
        start: { dateTime: startDate.toISOString() },
        end: { dateTime: endDate.toISOString() },
      }),
    }
  );
  if (res.status === 401) {
    notifyTokenExpired();
    throw new Error('Tu sesión de Google expiró. Vuelve a conectarla en Ajustes.');
  }
  if (!res.ok) {
    throw new Error(`No se pudo crear el evento (${res.status})`);
  }
  const ev = (await res.json()) as {
    id: string;
    summary?: string;
    htmlLink?: string;
    start?: { dateTime?: string; date?: string };
  };
  return {
    id: ev.id,
    summary: ev.summary || input.summary,
    start: ev.start?.dateTime || ev.start?.date || input.startIso,
    htmlLink: ev.htmlLink,
  };
}

export interface GmailSummary {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
}

export async function fetchUnreadGmailMessages(
  maxResults = 6
): Promise<GmailSummary[]> {
  const token = cachedAccessToken;
  if (!token) throw new Error('Sesión de Google no conectada.');

  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(
      'in:inbox'
    )}&maxResults=${maxResults}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (listRes.status === 401) {
    notifyTokenExpired();
    throw new Error('Tu sesión de Google expiró. Vuelve a conectarla en Ajustes.');
  }
  if (!listRes.ok) {
    throw new Error(`Gmail API (${listRes.status})`);
  }
  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string }>;
  };
  const ids = (listData.messages || []).slice(0, maxResults);

  const details = await Promise.all(
    ids.map(async (m) => {
      const r = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!r.ok) return null;
      const d = (await r.json()) as {
        id: string;
        snippet?: string;
        payload?: { headers?: Array<{ name: string; value: string }> };
      };
      const hdrs = d.payload?.headers || [];
      const getH = (name: string) =>
        hdrs.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ||
        '';
      return {
        id: d.id,
        from: getH('From'),
        subject: getH('Subject') || '(Sin asunto)',
        date: getH('Date'),
        snippet: d.snippet || '',
      };
    })
  );

  return details.filter((x): x is GmailSummary => x !== null);
}

export async function sendGmailMessage(input: {
  to: string;
  subject: string;
  body: string;
}): Promise<void> {
  const token = cachedAccessToken;
  if (!token) throw new Error('Sesión de Google no conectada.');

  const mime = [
    `To: ${input.to}`,
    `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(input.subject)))}?=`,
    'Content-Type: text/plain; charset=utf-8',
    '',
    input.body,
  ].join('\r\n');

  const raw = btoa(unescape(encodeURIComponent(mime)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const res = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    }
  );
  if (res.status === 401) {
    notifyTokenExpired();
    throw new Error('Tu sesión de Google expiró. Vuelve a conectarla en Ajustes.');
  }
  if (!res.ok) {
    throw new Error(`No se pudo enviar el correo (${res.status})`);
  }
}
