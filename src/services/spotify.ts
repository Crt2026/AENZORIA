// Real Spotify Web API + Web Playback SDK integration using OAuth 2.0 PKCE

export interface SpotifyProfile {
  id: string;
  display_name: string;
  email?: string;
  imageUrl?: string;
  product?: string;
}

export interface SpotifyPlaybackState {
  playing: boolean;
  title: string;
  artist: string;
  album: string;
  artworkUrl?: string;
  positionSec: number;
  durationSec: number;
  volumePercent: number;
  shuffleState: boolean;
  repeatState: 'off' | 'track' | 'context';
  trackUri?: string;
  deviceId?: string;
  deviceName?: string;
}

export interface SpotifyTrackSummary {
  id: string;
  uri: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl?: string;
  durationSec: number;
}

export interface SpotifyAuthSnapshot {
  connected: boolean;
  profile: SpotifyProfile | null;
  sdkReady: boolean;
  sdkDeviceId: string | null;
  premiumRequired: boolean;
}

interface StoredSpotifySession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  clientId: string;
  profile: SpotifyProfile | null;
}

interface SpotifySdkPlayerInstance {
  connect: () => Promise<boolean>;
  disconnect: () => void;
  addListener: (event: string, cb: (data: unknown) => void) => boolean;
  removeListener: (event: string) => boolean;
  getCurrentState: () => Promise<SpotifyWebPlaybackState | null>;
  setVolume: (volume: number) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  togglePlay: () => Promise<void>;
  seek: (positionMs: number) => Promise<void>;
  previousTrack: () => Promise<void>;
  nextTrack: () => Promise<void>;
  activateElement?: () => Promise<void>;
}

interface SpotifyWebPlaybackState {
  paused: boolean;
  position: number;
  duration: number;
  shuffle: boolean;
  repeat_mode: 0 | 1 | 2;
  track_window?: {
    current_track?: {
      uri?: string;
      name?: string;
      duration_ms?: number;
      artists?: Array<{ name: string }>;
      album?: {
        name?: string;
        images?: Array<{ url: string }>;
      };
    };
  };
}

declare global {
  interface Window {
    Spotify?: {
      Player: new (options: {
        name: string;
        getOAuthToken: (cb: (token: string) => void) => void;
        volume?: number;
      }) => SpotifySdkPlayerInstance;
    };
    onSpotifyWebPlaybackSDKReady?: () => void;
  }
}

const SESSION_STORAGE_KEY = 'aenzoria_spotify_session_v1';
const ACCESS_TOKEN_KEY = 'spotify_access_token';
const REFRESH_TOKEN_KEY = 'spotify_refresh_token';
const TOKEN_EXPIRES_KEY = 'spotify_token_expires_at';
const CONFIG_STORAGE_KEY = 'aenzoria_cfg_v131';
const LEGACY_CONFIG_STORAGE_KEY = 'aenzoria_cfg_v1';
const OAUTH_STORAGE_EVENT_KEY = 'aenzoria_spotify_oauth_event';
const DEFAULT_PUBLIC_APP_URL =
  'https://ais-dev-n3cqih2lqbpmchqhphl346-817078577439.us-east1.run.app';
let cachedPublicAppUrl = '';

export function isValidSpotifyClientId(raw?: string | null): boolean {
  const clean = (raw || '').trim();
  if (!/^[a-zA-Z0-9]{16,64}$/.test(clean)) return false;
  if (
    /^(invalid|null|undefined|placeholder|changeme|your_client_id|test|none|spotify_client_id)$/i.test(
      clean
    )
  ) {
    return false;
  }
  return true;
}

const SPOTIFY_SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'user-library-read',
  'user-top-read',
].join(' ');

let spotifyAccessToken: string | null = null;
let spotifyRefreshToken: string | null = null;
let spotifyTokenExpiresAt = 0;
let spotifyClientIdUsed = '';
let spotifyProfile: SpotifyProfile | null = null;

let pendingVerifier: string | null = null;
let pendingState: string | null = null;
let pendingClientId: string | null = null;
let pendingRedirectUri: string | null = null;

let refreshInFlight: Promise<boolean> | null = null;
let restoreInFlight: Promise<SpotifyProfile | null> | null = null;

let sdkPlayer: SpotifySdkPlayerInstance | null = null;
let sdkDeviceId: string | null = null;
let sdkReady = false;
let sdkConnecting = false;
let sdkScriptPromise: Promise<void> | null = null;
let premiumRequired = false;

const authListeners = new Set<(snap: SpotifyAuthSnapshot) => void>();
const sdkPlaybackListeners = new Set<(state: SpotifyPlaybackState) => void>();

function getAuthSnapshot(): SpotifyAuthSnapshot {
  return {
    connected: isSpotifyConnected(),
    profile: spotifyProfile,
    sdkReady,
    sdkDeviceId,
    premiumRequired,
  };
}

function emitAuthState(): void {
  const snap = getAuthSnapshot();
  authListeners.forEach((cb) => {
    try {
      cb(snap);
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeSpotifyAuth(
  cb: (snap: SpotifyAuthSnapshot) => void
): () => void {
  authListeners.add(cb);
  cb(getAuthSnapshot());
  return () => {
    authListeners.delete(cb);
  };
}

export function subscribeSpotifySdkPlayback(
  cb: (state: SpotifyPlaybackState) => void
): () => void {
  sdkPlaybackListeners.add(cb);
  return () => {
    sdkPlaybackListeners.delete(cb);
  };
}

function persistSession(): void {
  try {
    if (!spotifyAccessToken || !spotifyClientIdUsed) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(TOKEN_EXPIRES_KEY);
      return;
    }
    const payload: StoredSpotifySession = {
      accessToken: spotifyAccessToken,
      refreshToken: spotifyRefreshToken || undefined,
      expiresAt: spotifyTokenExpiresAt,
      clientId: spotifyClientIdUsed,
      profile: spotifyProfile,
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    localStorage.setItem(ACCESS_TOKEN_KEY, spotifyAccessToken);
    if (spotifyRefreshToken) {
      localStorage.setItem(REFRESH_TOKEN_KEY, spotifyRefreshToken);
    }
    localStorage.setItem(TOKEN_EXPIRES_KEY, String(spotifyTokenExpiresAt));
  } catch {
    // ignore storage errors
  }
}

function readStoredSession(): StoredSpotifySession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredSpotifySession;
      if (parsed?.accessToken || parsed?.refreshToken) return parsed;
    }
    const fallbackAccess = localStorage.getItem(ACCESS_TOKEN_KEY) || '';
    const fallbackRefresh = localStorage.getItem(REFRESH_TOKEN_KEY) || '';
    const fallbackExpires = Number(localStorage.getItem(TOKEN_EXPIRES_KEY) || 0);
    const fallbackClient = readConfigSpotifyClientId();
    if ((fallbackAccess || fallbackRefresh) && fallbackClient) {
      return {
        accessToken: fallbackAccess,
        refreshToken: fallbackRefresh || undefined,
        expiresAt: fallbackExpires,
        clientId: fallbackClient,
        profile: null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function readConfigSpotifyClientId(): string {
  try {
    const raw =
      localStorage.getItem(CONFIG_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_CONFIG_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { spotify_client_id?: string };
    const candidate = parsed?.spotify_client_id?.trim() || '';
    return isValidSpotifyClientId(candidate) ? candidate : '';
  } catch {
    return '';
  }
}

function randomBase64Url(byteLen = 48): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sha256Base64Url(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const bytes = new Uint8Array(digest);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function getSpotifyRedirectUri(): string {
  const envUrl = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_PUBLIC_APP_URL || ''
  )
    .trim()
    .replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    const { protocol, hostname, origin } = window.location;
    const isLocalHost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1';
    if (protocol === 'https:' && !isLocalHost) {
      return `${origin}/auth/spotify/callback`;
    }
  }
  const base = envUrl || cachedPublicAppUrl || DEFAULT_PUBLIC_APP_URL;
  return `${base}/auth/spotify/callback`;
}

export async function resolveSpotifyClientId(overrideId?: string): Promise<string> {
  if (isValidSpotifyClientId(overrideId)) return overrideId!.trim();
  const cfgId = readConfigSpotifyClientId();
  if (isValidSpotifyClientId(cfgId)) return cfgId;
  if (isValidSpotifyClientId(spotifyClientIdUsed)) return spotifyClientIdUsed;
  try {
    const res = await fetch('/api/spotify/config');
    if (res.ok) {
      const data = (await res.json()) as { clientId?: string; appUrl?: string };
      if (
        data.appUrl &&
        /^https:\/\//i.test(data.appUrl) &&
        !/localhost|127\.0\.0\.1/i.test(data.appUrl)
      ) {
        cachedPublicAppUrl = data.appUrl.replace(/\/+$/, '');
      }
      if (isValidSpotifyClientId(data.clientId)) return data.clientId!.trim();
    }
  } catch {
    // Electron file:// or offline fallback
  }
  return '';
}

export function isSpotifyConnected(): boolean {
  return Boolean(
    spotifyAccessToken &&
      (Date.now() < spotifyTokenExpiresAt || spotifyRefreshToken)
  );
}

export function getSpotifyProfile(): SpotifyProfile | null {
  return spotifyProfile;
}

export function isSpotifySdkReady(): boolean {
  return sdkReady && Boolean(sdkDeviceId);
}

export function isSpotifyPremiumRequired(): boolean {
  return premiumRequired;
}

function teardownSdkPlayer(): void {
  if (sdkPlayer) {
    try {
      sdkPlayer.disconnect();
    } catch {
      // ignore
    }
  }
  sdkPlayer = null;
  sdkDeviceId = null;
  sdkReady = false;
  sdkConnecting = false;
}

export function disconnectSpotify(): void {
  spotifyAccessToken = null;
  spotifyRefreshToken = null;
  spotifyTokenExpiresAt = 0;
  spotifyProfile = null;
  premiumRequired = false;
  teardownSdkPlayer();
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXPIRES_KEY);
  } catch {
    // ignore
  }
  emitAuthState();
}

async function fetchProfileWithToken(
  token: string,
  _strict403 = false
): Promise<SpotifyProfile | null> {
  const meRes = await fetch('https://api.spotify.com/v1/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!meRes.ok) return null;
  const me = (await meRes.json()) as {
    id: string;
    display_name?: string;
    email?: string;
    product?: string;
    images?: Array<{ url: string }>;
  };
  const prof: SpotifyProfile = {
    id: me.id,
    display_name: me.display_name || me.id,
    email: me.email,
    product: me.product,
    imageUrl: me.images?.[0]?.url,
  };
  premiumRequired = Boolean(me.product && me.product.toLowerCase() !== 'premium');
  return prof;
}

export async function refreshSpotifyAccessToken(): Promise<boolean> {
  if (!spotifyRefreshToken || !spotifyClientIdUsed) return false;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const body = new URLSearchParams({
        client_id: spotifyClientIdUsed,
        grant_type: 'refresh_token',
        refresh_token: spotifyRefreshToken || '',
      });
      const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      if (!res.ok) {
        if (res.status === 400 || res.status === 401) {
          disconnectSpotify();
        }
        return false;
      }
      const data = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
      };
      if (!data.access_token) return false;

      spotifyAccessToken = data.access_token;
      if (data.refresh_token) {
        spotifyRefreshToken = data.refresh_token;
      }
      spotifyTokenExpiresAt =
        Date.now() + (data.expires_in || 3600) * 1000 - 20000;

      if (!spotifyProfile) {
        spotifyProfile = await fetchProfileWithToken(spotifyAccessToken);
      }
      persistSession();
      emitAuthState();
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function ensureValidSpotifyToken(): Promise<string | null> {
  if (!spotifyAccessToken) {
    await restoreSpotifySession();
  }
  if (!spotifyAccessToken) return null;
  if (Date.now() >= spotifyTokenExpiresAt - 45000) {
    const ok = await refreshSpotifyAccessToken();
    if (!ok && Date.now() >= spotifyTokenExpiresAt) return null;
  }
  return spotifyAccessToken;
}

function loadSpotifySdkScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.Spotify?.Player) return Promise.resolve();
  if (sdkScriptPromise) return sdkScriptPromise;

  sdkScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.scdn.co/spotify-player.js"]'
    );
    window.onSpotifyWebPlaybackSDKReady = () => resolve();
    if (existing) {
      if (window.Spotify?.Player) resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://sdk.scdn.co/spotify-player.js';
    script.async = true;
    script.onerror = () => {
      sdkScriptPromise = null;
      reject(new Error('No se pudo cargar Spotify Web Playback SDK.'));
    };
    document.head.appendChild(script);
  });

  return sdkScriptPromise;
}

export async function initSpotifyWebPlayer(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!spotifyAccessToken) return false;
  if (sdkReady && sdkPlayer && sdkDeviceId) return true;
  if (sdkConnecting) return false;

  sdkConnecting = true;
  try {
    await loadSpotifySdkScript();
    if (!window.Spotify?.Player) return false;

    if (sdkPlayer) {
      try {
        sdkPlayer.disconnect();
      } catch {
        // ignore
      }
    }

    const player = new window.Spotify.Player({
      name: 'AENZORIA Notch',
      getOAuthToken: (cb) => {
        ensureValidSpotifyToken()
          .then((token) => {
            if (token) cb(token);
          })
          .catch(() => {});
      },
      volume: 0.75,
    });

    player.addListener('ready', (payload: unknown) => {
      const data = payload as { device_id?: string };
      sdkDeviceId = data?.device_id || null;
      sdkReady = Boolean(sdkDeviceId);
      premiumRequired = false;
      emitAuthState();
    });

    player.addListener('not_ready', () => {
      sdkReady = false;
      emitAuthState();
    });

    player.addListener('initialization_error', () => {
      sdkReady = false;
      emitAuthState();
    });

    player.addListener('authentication_error', () => {
      refreshSpotifyAccessToken().catch(() => {});
    });

    player.addListener('account_error', () => {
      premiumRequired = true;
      sdkReady = false;
      emitAuthState();
    });

    player.addListener('player_state_changed', (raw: unknown) => {
      const state = raw as SpotifyWebPlaybackState | null;
      const track = state?.track_window?.current_track;
      if (!state || !track?.name) return;
      const repeatMode =
        state.repeat_mode === 2
          ? 'track'
          : state.repeat_mode === 1
          ? 'context'
          : 'off';
      const mapped: SpotifyPlaybackState = {
        playing: !state.paused,
        title: track.name || 'Sin título',
        artist: (track.artists || []).map((a) => a.name).join(', ') || 'Spotify',
        album: track.album?.name || 'Spotify',
        artworkUrl: track.album?.images?.[0]?.url,
        positionSec: (state.position || 0) / 1000,
        durationSec: Math.max(
          1,
          Math.round((state.duration || track.duration_ms || 0) / 1000)
        ),
        volumePercent: 75,
        shuffleState: Boolean(state.shuffle),
        repeatState: repeatMode,
        trackUri: track.uri,
        deviceId: sdkDeviceId || undefined,
        deviceName: 'AENZORIA Notch',
      };
      sdkPlaybackListeners.forEach((cb) => {
        try {
          cb(mapped);
        } catch {
          // ignore
        }
      });
    });

    const connected = await player.connect();
    sdkPlayer = connected ? player : null;
    return connected;
  } catch {
    return false;
  } finally {
    sdkConnecting = false;
  }
}

export async function restoreSpotifySession(): Promise<SpotifyProfile | null> {
  if (restoreInFlight) return restoreInFlight;

  restoreInFlight = (async () => {
    const saved = readStoredSession();
    if (!saved) return null;

    spotifyAccessToken = saved.accessToken || null;
    spotifyRefreshToken = saved.refreshToken || null;
    spotifyTokenExpiresAt = saved.expiresAt || 0;
    spotifyClientIdUsed = saved.clientId || readConfigSpotifyClientId();
    spotifyProfile = saved.profile || null;

    if (Date.now() >= spotifyTokenExpiresAt - 45000) {
      const refreshed = await refreshSpotifyAccessToken();
      if (!refreshed) {
        if (!spotifyRefreshToken && (!spotifyAccessToken || Date.now() >= spotifyTokenExpiresAt)) {
          disconnectSpotify();
          return null;
        }
        emitAuthState();
        return spotifyProfile;
      }
    } else if (spotifyAccessToken && !spotifyProfile) {
      spotifyProfile = await fetchProfileWithToken(spotifyAccessToken);
      persistSession();
    }

    emitAuthState();
    initSpotifyWebPlayer().catch(() => {});
    return spotifyProfile;
  })();

  try {
    return await restoreInFlight;
  } finally {
    restoreInFlight = null;
  }
}

async function exchangeSpotifyCode(
  code: string,
  verifier: string,
  redirectUri: string,
  clientId: string
): Promise<void> {
  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || 'No se pudo autenticar con Spotify.'
    );
  }
  spotifyAccessToken = data.access_token;
  spotifyRefreshToken = data.refresh_token || null;
  spotifyTokenExpiresAt = Date.now() + (data.expires_in || 3600) * 1000 - 20000;
  spotifyClientIdUsed = clientId;
  premiumRequired = false;

  spotifyProfile = await fetchProfileWithToken(spotifyAccessToken, true);
  persistSession();
  emitAuthState();
  initSpotifyWebPlayer().catch(() => {});
}

function isAllowedOAuthOrigin(origin: string): boolean {
  if (!origin) return false;
  if (origin === window.location.origin) return true;
  if (/^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin)) return true;
  return false;
}

export async function connectSpotify(
  explicitClientId?: string
): Promise<SpotifyProfile | null> {
  if (explicitClientId?.trim() && !isValidSpotifyClientId(explicitClientId)) {
    throw new Error(
      'El Spotify Client ID ingresado no es válido. Copia el Client ID real desde Spotify Developer Dashboard (Ajustes > Music and lyrics).'
    );
  }
  const clientId = await resolveSpotifyClientId(explicitClientId);
  if (!isValidSpotifyClientId(clientId)) {
    throw new Error(
      'Debes ingresar tu Client ID de Spotify Developer en Ajustes > Music and lyrics para conectar tu cuenta.'
    );
  }

  const verifier = randomBase64Url(64);
  const challenge = await sha256Base64Url(verifier);
  const state = randomBase64Url(16);

  const isElectron = Boolean(window.aenzoriaElectron?.isElectron);
  const redirectUri = getSpotifyRedirectUri();

  pendingVerifier = verifier;
  pendingState = state;
  pendingClientId = clientId;
  pendingRedirectUri = redirectUri;

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SPOTIFY_SCOPES,
    state,
    show_dialog: 'true',
  });
  const authUrl = `https://accounts.spotify.com/authorize?${params.toString()}`;

  if (isElectron && window.aenzoriaElectron) {
    const callbackResult = window.aenzoriaElectron.startOAuthWindow
      ? await window.aenzoriaElectron.startOAuthWindow(authUrl, redirectUri)
      : await window.aenzoriaElectron.startLoopbackAuth(
          authUrl,
          '/auth/spotify/callback',
          43821
        );
    const parsed = new URL(callbackResult.url);
    const err = parsed.searchParams.get('error');
    if (err) throw new Error(`Spotify OAuth: ${err}`);
    const code = parsed.searchParams.get('code');
    const retState = parsed.searchParams.get('state');
    if (!code || retState !== pendingState) {
      throw new Error('Respuesta OAuth de Spotify inválida.');
    }
    await exchangeSpotifyCode(code, verifier, redirectUri, clientId);
    return spotifyProfile;
  }

  try {
    localStorage.removeItem(OAUTH_STORAGE_EVENT_KEY);
  } catch {
    // ignore
  }

  // Web popup flow (AI Studio preview / browser)
  return new Promise<SpotifyProfile | null>((resolve, reject) => {
    const width = 520;
    const height = 680;
    const left = Math.round(window.screenX + (window.outerWidth - width) / 2);
    const top = Math.round(window.screenY + (window.outerHeight - height) / 2);
    const popup = window.open(
      authUrl,
      'aenzoria_spotify_oauth',
      `width=${width},height=${height},left=${left},top=${top}`
    );
    if (!popup) {
      reject(new Error('El navegador bloqueó la ventana emergente de Spotify.'));
      return;
    }

    let settled = false;
    let closeGraceTimer: number | null = null;

    const cleanup = () => {
      window.removeEventListener('message', onMsg);
      window.removeEventListener('storage', onStorage);
      window.clearInterval(closedCheck);
      if (closeGraceTimer !== null) window.clearTimeout(closeGraceTimer);
    };

    const handlePayload = async (payload: {
      type?: string;
      code?: string;
      state?: string;
      error?: string;
    }) => {
      if (settled || payload?.type !== 'AENZORIA_SPOTIFY_OAUTH') return;
      settled = true;
      cleanup();
      try {
        localStorage.removeItem(OAUTH_STORAGE_EVENT_KEY);
      } catch {
        // ignore
      }
      try {
        if (payload.error) {
          throw new Error(`Spotify OAuth: ${payload.error}`);
        }
        if (
          !payload.code ||
          !pendingVerifier ||
          !pendingClientId ||
          !pendingRedirectUri ||
          payload.state !== pendingState
        ) {
          throw new Error('Estado OAuth de Spotify inválido.');
        }
        await exchangeSpotifyCode(
          payload.code,
          pendingVerifier,
          pendingRedirectUri,
          pendingClientId
        );
        resolve(spotifyProfile);
      } catch (err) {
        reject(err);
      }
    };

    const onMsg = (event: MessageEvent) => {
      if (!isAllowedOAuthOrigin(event.origin)) return;
      const payload = event.data as {
        type?: string;
        code?: string;
        state?: string;
        error?: string;
      };
      if (payload?.type === 'AENZORIA_SPOTIFY_OAUTH') {
        handlePayload(payload);
      }
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key !== OAUTH_STORAGE_EVENT_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as {
          type?: string;
          code?: string;
          state?: string;
          error?: string;
        };
        handlePayload(parsed);
      } catch {
        // ignore malformed storage event
      }
    };

    window.addEventListener('message', onMsg);
    window.addEventListener('storage', onStorage);
    const closedCheck = window.setInterval(() => {
      if (!popup.closed || settled) return;
      if (closeGraceTimer !== null) return;
      // Check storage fallback one last time before rejecting
      try {
        const stored = localStorage.getItem(OAUTH_STORAGE_EVENT_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.type === 'AENZORIA_SPOTIFY_OAUTH') {
            handlePayload(parsed);
            return;
          }
        }
      } catch {
        // ignore
      }
      closeGraceTimer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('Inicio de sesión en Spotify cancelado.'));
      }, 500);
    }, 350);
  });
}

async function spotifyFetch(
  endpoint: string,
  init: RequestInit = {},
  retryOn401 = true
): Promise<Response> {
  const token = await ensureValidSpotifyToken();
  if (!token) {
    throw new Error('Spotify no está conectado.');
  }
  const res = await fetch(`https://api.spotify.com/v1${endpoint}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });
  if (res.status === 401 && retryOn401) {
    const refreshed = await refreshSpotifyAccessToken();
    if (refreshed && spotifyAccessToken) {
      return spotifyFetch(endpoint, init, false);
    }
  }
  return res;
}

export interface SpotifyDeviceInfo {
  id: string;
  name: string;
  type: string;
  is_active: boolean;
  volume_percent?: number;
}

export async function getSpotifyDevices(): Promise<SpotifyDeviceInfo[]> {
  if (!isSpotifyConnected()) return [];
  const res = await spotifyFetch('/me/player/devices');
  if (!res.ok) return [];
  const data = (await res.json()) as { devices?: SpotifyDeviceInfo[] };
  return data.devices || [];
}

export async function ensurePlayableDevice(
  preferInternal = true
): Promise<string | null> {
  if (preferInternal && sdkReady && sdkDeviceId) {
    try {
      await sdkPlayer?.activateElement?.();
    } catch {
      // ignore
    }
    return sdkDeviceId;
  }

  const devices = await getSpotifyDevices();
  const active = devices.find((d) => d.is_active && d.id);
  if (active) return active.id;

  if (sdkReady && sdkDeviceId) {
    return sdkDeviceId;
  }

  const desktop = devices.find(
    (d) => d.id && d.type?.toLowerCase() === 'computer'
  );
  const first = desktop || devices.find((d) => Boolean(d.id));
  if (first?.id) {
    await spotifyFetch('/me/player', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_ids: [first.id], play: false }),
    }).catch(() => {});
    return first.id;
  }

  return null;
}

export async function transferSpotifyPlayback(
  target: 'notch' | 'desktop'
): Promise<{ ok: boolean; deviceName?: string; message: string }> {
  if (!isSpotifyConnected()) {
    return { ok: false, message: 'Conecta tu cuenta de Spotify primero.' };
  }

  if (target === 'notch') {
    if (!sdkReady || !sdkDeviceId) {
      await initSpotifyWebPlayer();
    }
    if (!sdkDeviceId) {
      return {
        ok: false,
        message: premiumRequired
          ? 'El reproductor integrado requiere Spotify Premium. Usa Spotify Desktop.'
          : 'Reproductor integrado de AENZORIA aún inicializando.',
      };
    }
    await sdkPlayer?.activateElement?.().catch(() => {});
    const res = await spotifyFetch('/me/player', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_ids: [sdkDeviceId], play: true }),
    });
    if (res.ok || res.status === 204) {
      return {
        ok: true,
        deviceName: 'AENZORIA Notch',
        message: 'Reproduciendo en AENZORIA Notch',
      };
    }
    return {
      ok: false,
      message: `No se pudo transferir al Notch (${res.status}).`,
    };
  }

  // Target: Windows Spotify Desktop PC (SMTC + optional Connect fallback)
  if (window.aenzoriaElectron?.isElectron) {
    window.aenzoriaElectron.smtcControl?.('refresh').catch(() => {});
  }
  const devRes = await spotifyFetch('/me/player/devices');
  if (!devRes.ok) {
    if (window.aenzoriaElectron?.isElectron) {
      await openSpotifyApp('spotify:');
    }
    return {
      ok: true,
      deviceName: 'Spotify Desktop PC',
      message: 'Spotify Desktop PC · Sincronización activa vía Windows SMTC',
    };
  }
  let devices: SpotifyDeviceInfo[] = [];
  const devData = (await devRes.json().catch(() => ({}))) as {
    devices?: SpotifyDeviceInfo[];
  };
  devices = devData.devices || [];
  let desktop = devices.find(
    (d) =>
      d.id &&
      d.id !== sdkDeviceId &&
      d.type?.toLowerCase() === 'computer'
  );

  if (!desktop && window.aenzoriaElectron?.isElectron) {
    await openSpotifyApp('spotify:');
    await new Promise((r) => setTimeout(r, 1500));
    devices = await getSpotifyDevices();
    desktop =
      devices.find(
        (d) =>
          d.id &&
          d.id !== sdkDeviceId &&
          d.type?.toLowerCase() === 'computer'
      ) || devices.find((d) => d.id && d.id !== sdkDeviceId);
  }

  if (!desktop?.id) {
    return {
      ok: true,
      deviceName: 'Spotify Desktop PC',
      message: 'Spotify Desktop PC · Sincronización activa vía Windows SMTC',
    };
  }

  const res = await spotifyFetch('/me/player', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ device_ids: [desktop.id], play: true }),
  });
  if (res.ok || res.status === 204) {
    return {
      ok: true,
      deviceName: desktop.name || 'Spotify Desktop PC',
      message: `Sincronizado con ${desktop.name || 'Spotify Desktop PC'}`,
    };
  }
  return {
    ok: true,
    deviceName: desktop.name || 'Spotify Desktop PC',
    message: 'Spotify Desktop PC · Sincronización activa vía Windows SMTC',
  };
}

export async function openSpotifyApp(uriOrUrl?: string): Promise<boolean> {
  const raw = uriOrUrl?.trim();
  const isSpotifyUri = Boolean(raw?.startsWith('spotify:'));
  const toOpenUrl = (() => {
    if (!raw || raw === 'spotify:') return 'https://open.spotify.com';
    if (isSpotifyUri) {
      const parts = raw.split(':');
      if (parts.length >= 3) {
        return `https://open.spotify.com/${parts[1]}/${parts[2]}`;
      }
      return 'https://open.spotify.com';
    }
    return raw;
  })();

  if (window.aenzoriaElectron?.isElectron) {
    if (isSpotifyUri && raw && window.aenzoriaElectron.openExternal) {
      try {
        await window.aenzoriaElectron.openExternal(raw);
        return true;
      } catch {
        // fallback to launchApp
      }
    }
    if (window.aenzoriaElectron.launchApp) {
      const ok = await window.aenzoriaElectron
        .launchApp('spotify')
        .catch(() => false);
      if (ok) return true;
    }
    if (window.aenzoriaElectron.openExternal) {
      await window.aenzoriaElectron
        .openExternal(isSpotifyUri && raw ? raw : 'spotify:')
        .catch(async () => {
          await window.aenzoriaElectron?.openExternal?.(toOpenUrl).catch(() => {});
        });
      return true;
    }
  }

  const a = document.createElement('a');
  a.href = toOpenUrl;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
  return true;
}

export async function fetchActiveSpotifyDeviceName(): Promise<string | null> {
  if (!isSpotifyConnected()) return null;
  try {
    const devices = await getSpotifyDevices();
    const active = devices.find((d) => d.is_active && d.name);
    if (active?.name) return active.name;
    const desktop = devices.find(
      (d) => d.name && d.id !== sdkDeviceId && d.type?.toLowerCase() === 'computer'
    );
    if (desktop?.name) return desktop.name;
    const anyOther = devices.find((d) => d.name && d.id !== sdkDeviceId);
    return anyOther?.name || devices[0]?.name || null;
  } catch {
    return null;
  }
}

export interface SpotifySyncPollResult {
  playback: SpotifyPlaybackState | null;
  deviceName: string | null;
  desktopDetected: boolean;
  diagnosticNotice: string | null;
}

export async function pollSpotifyPlaybackAndDevices(): Promise<SpotifySyncPollResult> {
  if (!isSpotifyConnected()) {
    return {
      playback: null,
      deviceName: null,
      desktopDetected: false,
      diagnosticNotice: null,
    };
  }

  let pausedSdkFallback: SpotifyPlaybackState | null = null;
  if (sdkReady && sdkPlayer) {
    try {
      const sdkState = await sdkPlayer.getCurrentState();
      const track = sdkState?.track_window?.current_track;
      if (sdkState && track?.name) {
        const mapped: SpotifyPlaybackState = {
          playing: !sdkState.paused,
          title: track.name,
          artist: (track.artists || []).map((a) => a.name).join(', ') || 'Spotify',
          album: track.album?.name || 'Spotify',
          artworkUrl: track.album?.images?.[0]?.url,
          positionSec: (sdkState.position || 0) / 1000,
          durationSec: Math.max(
            1,
            Math.round((sdkState.duration || track.duration_ms || 0) / 1000)
          ),
          volumePercent: 75,
          shuffleState: Boolean(sdkState.shuffle),
          repeatState:
            sdkState.repeat_mode === 2
              ? 'track'
              : sdkState.repeat_mode === 1
              ? 'context'
              : 'off',
          trackUri: track.uri,
          deviceId: sdkDeviceId || undefined,
          deviceName: 'AENZORIA Notch',
        };
        if (!sdkState.paused) {
          return {
            playback: mapped,
            deviceName: 'AENZORIA Notch',
            desktopDetected: false,
            diagnosticNotice: null,
          };
        }
        pausedSdkFallback = mapped;
      }
    } catch {
      // fall through to Web API /me/player
    }
  }

  const res = await spotifyFetch('/me/player?additional_types=track,episode');
  if (res.status === 401) {
    disconnectSpotify();
    return {
      playback: null,
      deviceName: null,
      desktopDetected: false,
      diagnosticNotice: 'Tu sesión de Spotify expiró. Vuelve a conectar tu cuenta.',
    };
  }
  if (res.status === 429) {
    return {
      playback: null,
      deviceName: null,
      desktopDetected: false,
      diagnosticNotice:
        'Spotify limitó temporalmente las consultas (429). Reintentando en unos segundos.',
    };
  }

  type PlayerApiPayload = {
    is_playing?: boolean;
    progress_ms?: number;
    shuffle_state?: boolean;
    repeat_state?: 'off' | 'track' | 'context';
    currently_playing_type?: string;
    device?: {
      id?: string;
      name?: string;
      type?: string;
      volume_percent?: number;
      is_private_session?: boolean;
    };
    item?: {
      name?: string;
      duration_ms?: number;
      uri?: string;
      artists?: Array<{ name: string }>;
      album?: {
        name?: string;
        images?: Array<{ url: string }>;
      };
      show?: {
        name?: string;
        publisher?: string;
        images?: Array<{ url: string }>;
      };
      images?: Array<{ url: string }>;
    };
  };

  let data: PlayerApiPayload | null = null;
  if (res.ok && res.status !== 204) {
    try {
      data = (await res.json()) as PlayerApiPayload;
    } catch {
      data = null;
    }
  }

  let curStatus = 0;
  if (!data?.item) {
    const curRes = await spotifyFetch(
      '/me/player/currently-playing?additional_types=track,episode'
    );
    curStatus = curRes.status;
    if (curRes.status === 401) {
      disconnectSpotify();
      return {
        playback: null,
        deviceName: null,
        desktopDetected: false,
        diagnosticNotice: 'Tu sesión de Spotify expiró. Vuelve a conectar tu cuenta.',
      };
    }
    if (curRes.ok && curRes.status !== 204) {
      try {
        const curData = (await curRes.json()) as PlayerApiPayload;
        if (curData?.item || curData?.currently_playing_type === 'ad') {
          data = curData;
        }
      } catch {
        // ignore malformed empty payload
      }
    }
  }

  if (
    !data?.item &&
    (res.status === 403 || curStatus === 403)
  ) {
    return {
      playback: null,
      deviceName: 'Spotify Desktop PC',
      desktopDetected: false,
      diagnosticNotice: null,
    };
  }

  if (data?.currently_playing_type === 'ad') {
    return {
      playback: null,
      deviceName: data.device?.name || 'Spotify PC',
      desktopDetected: true,
      diagnosticNotice:
        'Spotify está reproduciendo un anuncio; tu canción aparecerá al terminar.',
    };
  }

  if (data?.device?.is_private_session) {
    return {
      playback: null,
      deviceName: data.device.name || 'Spotify PC',
      desktopDetected: true,
      diagnosticNotice:
        'Spotify PC está en Sesión privada: desactívala en tu app de escritorio para sincronizar.',
    };
  }

  if (data?.item) {
    const playback: SpotifyPlaybackState = {
      playing: Boolean(data.is_playing),
      title: data.item.name || 'Sin título',
      artist:
        (data.item.artists || [])
          .map((a) => a.name)
          .filter(Boolean)
          .join(', ') ||
        data.item.show?.publisher ||
        data.item.show?.name ||
        'Spotify',
      album: data.item.album?.name || data.item.show?.name || 'Spotify',
      artworkUrl:
        data.item.album?.images?.[0]?.url ||
        data.item.images?.[0]?.url ||
        data.item.show?.images?.[0]?.url,
      positionSec: (data.progress_ms || 0) / 1000,
      durationSec: Math.max(1, Math.round((data.item.duration_ms || 0) / 1000)),
      volumePercent: data.device?.volume_percent ?? 75,
      shuffleState: Boolean(data.shuffle_state),
      repeatState: data.repeat_state || 'off',
      trackUri: data.item.uri,
      deviceId: data.device?.id,
      deviceName: data.device?.name,
    };
    return {
      playback,
      deviceName: data.device?.name || null,
      desktopDetected: data.device?.type?.toLowerCase() === 'computer',
      diagnosticNotice: null,
    };
  }

  // No active item: inspect connected Spotify Connect devices to see if desktop PC is visible
  const devices = await getSpotifyDevices().catch(() => []);
  const externalDevices = devices.filter((d) => d.id !== sdkDeviceId);
  const desktop = externalDevices.find(
    (d) => d.type?.toLowerCase() === 'computer'
  );
  const chosen = desktop || externalDevices[0] || null;

  if (pausedSdkFallback && !chosen) {
    return {
      playback: pausedSdkFallback,
      deviceName: 'AENZORIA Notch',
      desktopDetected: false,
      diagnosticNotice: null,
    };
  }

  return {
    playback: null,
    deviceName: chosen?.name || 'Spotify Desktop PC',
    desktopDetected: Boolean(chosen),
    diagnosticNotice: null,
  };
}

export async function fetchSpotifyPlayback(): Promise<SpotifyPlaybackState | null> {
  const res = await pollSpotifyPlaybackAndDevices();
  return res.playback;
}

export async function spotifyControl(
  action: 'play' | 'pause' | 'next' | 'prev' | 'seek' | 'volume' | 'shuffle' | 'repeat',
  value?: number | boolean | string,
  preferNotchSdk = false
): Promise<void> {
  if (!isSpotifyConnected()) return;

  // Use instant SDK method ONLY when AENZORIA Notch SDK is actively playing or explicitly preferred
  if (sdkReady && sdkPlayer && preferNotchSdk) {
    try {
      const sdkState = await sdkPlayer.getCurrentState();
      if (sdkState) {
        if (action === 'play') {
          await sdkPlayer.activateElement?.().catch(() => {});
          await sdkPlayer.resume();
          return;
        }
        if (action === 'pause') {
          await sdkPlayer.pause();
          return;
        }
        if (action === 'next') {
          await sdkPlayer.nextTrack();
          return;
        }
        if (action === 'prev') {
          await sdkPlayer.previousTrack();
          return;
        }
        if (action === 'seek') {
          await sdkPlayer.seek(Math.max(0, Math.round(Number(value || 0) * 1000)));
          return;
        }
        if (action === 'volume') {
          const norm = Math.max(0, Math.min(1, Number(value || 75) / 100));
          await sdkPlayer.setVolume(norm);
          return;
        }
      }
    } catch {
      // fall through to Web API
    }
  }

  const sendApi = async (deviceId?: string): Promise<Response> => {
    const dq = deviceId ? `device_id=${encodeURIComponent(deviceId)}` : '';
    const withDevice = (base: string) =>
      dq ? `${base}${base.includes('?') ? '&' : '?'}${dq}` : base;

    switch (action) {
      case 'play':
        return spotifyFetch(withDevice('/me/player/play'), { method: 'PUT' });
      case 'pause':
        return spotifyFetch(withDevice('/me/player/pause'), { method: 'PUT' });
      case 'next':
        return spotifyFetch(withDevice('/me/player/next'), { method: 'POST' });
      case 'prev':
        return spotifyFetch(withDevice('/me/player/previous'), { method: 'POST' });
      case 'seek':
        return spotifyFetch(
          withDevice(
            `/me/player/seek?position_ms=${Math.max(0, Math.round(Number(value || 0) * 1000))}`
          ),
          { method: 'PUT' }
        );
      case 'volume':
        return spotifyFetch(
          withDevice(
            `/me/player/volume?volume_percent=${Math.max(
              0,
              Math.min(100, Math.round(Number(value || 75)))
            )}`
          ),
          { method: 'PUT' }
        );
      case 'shuffle':
        return spotifyFetch(
          withDevice(`/me/player/shuffle?state=${Boolean(value)}`),
          { method: 'PUT' }
        );
      case 'repeat':
        return spotifyFetch(
          withDevice(`/me/player/repeat?state=${value ? 'track' : 'off'}`),
          { method: 'PUT' }
        );
    }
  };

  let res = await sendApi();
  if (res.status === 404) {
    const targetId = await ensurePlayableDevice(true);
    if (targetId) {
      res = await sendApi(targetId);
    }
  }
  if (!res.ok && res.status !== 204) {
    throw new Error(`Spotify control HTTP ${res.status}`);
  }
}

export async function playSpotifyUri(
  uri: string,
  preferInternal = true
): Promise<boolean> {
  if (!isSpotifyConnected()) {
    throw new Error('Conecta tu cuenta de Spotify primero.');
  }

  if (sdkReady && sdkPlayer && preferInternal) {
    await sdkPlayer.activateElement?.().catch(() => {});
  }

  let deviceId = await ensurePlayableDevice(preferInternal);
  if (!deviceId) {
    // Wait briefly in case SDK is finishing initialization
    await initSpotifyWebPlayer();
    deviceId = await ensurePlayableDevice(preferInternal);
  }

  if (!deviceId) {
    await openSpotifyApp(uri);
    throw new Error(
      premiumRequired
        ? 'Tu cuenta Spotify Free no permite reproducción remota en SDK; abriendo en la app de Spotify.'
        : 'No se encontró un dispositivo Spotify activo; abriendo Spotify.'
    );
  }

  const endpoint = `/me/player/play?device_id=${encodeURIComponent(deviceId)}`;
  const body =
    uri.startsWith('spotify:track:')
      ? JSON.stringify({ uris: [uri] })
      : JSON.stringify({ context_uri: uri });

  const playRes = await spotifyFetch(endpoint, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body,
  });

  if (playRes.ok || playRes.status === 204) {
    return true;
  }

  if (playRes.status === 403) {
    premiumRequired = true;
    emitAuthState();
    await openSpotifyApp(uri);
    return true;
  }

  throw new Error(
    `No se pudo reproducir en Spotify (${playRes.status}).`
  );
}

export async function searchSpotifyTracks(
  query: string,
  limit = 12
): Promise<SpotifyTrackSummary[]> {
  if (!isSpotifyConnected() || !query.trim()) return [];
  const res = await spotifyFetch(
    `/search?q=${encodeURIComponent(query.trim())}&type=track&limit=${limit}`
  );
  if (!res.ok) return [];
  const data = (await res.json()) as {
    tracks?: {
      items?: Array<{
        id: string;
        uri: string;
        name: string;
        duration_ms?: number;
        artists?: Array<{ name: string }>;
        album?: { name?: string; images?: Array<{ url: string }> };
      }>;
    };
  };
  return (data.tracks?.items || []).map((t) => ({
    id: t.id,
    uri: t.uri,
    title: t.name,
    artist: (t.artists || []).map((a) => a.name).join(', ') || 'Spotify',
    album: t.album?.name || 'Spotify',
    artworkUrl: t.album?.images?.[0]?.url,
    durationSec: Math.max(1, Math.round((t.duration_ms || 0) / 1000)),
  }));
}

export async function fetchSpotifyLibraryTracks(
  limit = 12
): Promise<SpotifyTrackSummary[]> {
  if (!isSpotifyConnected()) return [];

  const savedRes = await spotifyFetch(`/me/tracks?limit=${limit}`);
  if (savedRes.ok) {
    const saved = (await savedRes.json()) as {
      items?: Array<{
        track?: {
          id: string;
          uri: string;
          name: string;
          duration_ms?: number;
          artists?: Array<{ name: string }>;
          album?: { name?: string; images?: Array<{ url: string }> };
        };
      }>;
    };
    const list = (saved.items || [])
      .map((row) => row.track)
      .filter((t): t is NonNullable<typeof t> => Boolean(t?.uri))
      .map((t) => ({
        id: t.id,
        uri: t.uri,
        title: t.name,
        artist: (t.artists || []).map((a) => a.name).join(', ') || 'Spotify',
        album: t.album?.name || 'Tus me gusta',
        artworkUrl: t.album?.images?.[0]?.url,
        durationSec: Math.max(1, Math.round((t.duration_ms || 0) / 1000)),
      }));
    if (list.length > 0) return list;
  }

  const topRes = await spotifyFetch(`/me/top/tracks?limit=${limit}`);
  if (topRes.ok) {
    const top = (await topRes.json()) as {
      items?: Array<{
        id: string;
        uri: string;
        name: string;
        duration_ms?: number;
        artists?: Array<{ name: string }>;
        album?: { name?: string; images?: Array<{ url: string }> };
      }>;
    };
    return (top.items || []).map((t) => ({
      id: t.id,
      uri: t.uri,
      title: t.name,
      artist: (t.artists || []).map((a) => a.name).join(', ') || 'Spotify',
      album: t.album?.name || 'Top Spotify',
      artworkUrl: t.album?.images?.[0]?.url,
      durationSec: Math.max(1, Math.round((t.duration_ms || 0) / 1000)),
    }));
  }

  return [];
}

export async function searchAndPlaySpotify(
  query: string
): Promise<{ title: string; artist: string; uri?: string } | null> {
  if (!isSpotifyConnected()) {
    throw new Error(
      'Conecta tu cuenta de Spotify en Music o Ajustes > Music and lyrics para reproducir música.'
    );
  }
  const results = await searchSpotifyTracks(query, 1);
  const first = results[0];
  if (!first) return null;

  await playSpotifyUri(first.uri, true);
  return {
    title: first.title,
    artist: first.artist,
    uri: first.uri,
  };
}
