import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));

// In-memory access token cache ONLY (never persisted to localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;
const authListeners = new Set<(user: User | null, hasToken: boolean) => void>();

function notifyTokenExpired(): void {
  cachedAccessToken = null;
  const currentUser = auth.currentUser;
  authListeners.forEach((cb) => cb(currentUser, false));
}

export function subscribeGoogleAuth(
  onUpdate: (user: User | null, hasToken: boolean) => void
): () => void {
  authListeners.add(onUpdate);
  const unsub = onAuthStateChanged(auth, (user) => {
    if (!user) {
      if (!cachedAccessToken) {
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

async function runElectronLoopbackGoogleAuth(): Promise<{
  user: User;
  accessToken: string;
}> {
  const clientId = firebaseConfig.oAuthClientId;
  if (!clientId) {
    throw new Error('Falta oAuthClientId en firebase-applet-config.json');
  }
  const redirectUri = 'http://127.0.0.1:43822/oauth2callback';
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'token',
    scope: ['openid', 'email', 'profile', ...WORKSPACE_SCOPES].join(' '),
    prompt: 'select_account',
  });
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  const callback = await window.aenzoriaElectron!.startLoopbackAuth(
    authUrl,
    '/oauth2callback',
    43822,
    true
  );
  const parsed = new URL(callback.url);
  const hashParams = new URLSearchParams(
    parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.search
  );
  const accessToken = hashParams.get('access_token');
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

    if (isElectron && window.location.protocol === 'file:') {
      return await runElectronLoopbackGoogleAuth();
    }

    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('No se recibió el token de acceso de Google.');
      }
      cachedAccessToken = credential.accessToken;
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
  await signOut(auth).catch(() => {});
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
