export interface SmtcCapabilities {
  canPlayPause: boolean;
  canPlay?: boolean;
  canPause?: boolean;
  canNext: boolean;
  canPrev: boolean;
  canSeek: boolean;
  canShuffle: boolean;
  canRepeat: boolean;
}

export interface SmtcSessionSummary {
  id: string;
  label: string;
  title: string;
  artist: string;
  playing: boolean;
}

export interface SmtcMediaState {
  available: boolean;
  playing: boolean;
  isPlaying?: boolean;
  title: string;
  artist: string;
  album: string;
  positionSec: number;
  position?: number;
  durationSec: number;
  duration?: number;
  artworkUrl?: string;
  thumbnail?: string;
  sourceApp?: string;
  sourceLabel?: string;
  shuffleActive?: boolean;
  repeatMode?: string;
  capabilities?: SmtcCapabilities;
  sessions?: SmtcSessionSummary[];
}

export interface AudioOutputDevice {
  id: string;
  name: string;
  active: boolean;
}

export interface SystemAudioState {
  volume: number;
  muted: boolean;
  outputName?: string;
  outputs?: AudioOutputDevice[];
}

export interface WifiNetworkItem {
  ssid: string;
  signal: number;
  connected: boolean;
}

export interface BluetoothDeviceItem {
  id: string;
  name: string;
  connected: boolean;
  battery: number | null;
}

export interface LanNetworkInfo {
  connected: boolean;
  adapterName: string;
  ip: string;
  speedMbps: number;
}

export interface PowerBatteryInfo {
  hasBattery: boolean;
  percent: number;
  charging: boolean;
  pluggedIn?: boolean;
  activelyCharging?: boolean;
  fullyCharged?: boolean;
  batterySaver?: boolean;
  remainingSec: number;
  timeToFullSec?: number;
  powerMode?: string;
}

export interface SystemHardwareState {
  brightness: {
    supported: boolean;
    value: number;
    mode?: 'wmi' | 'ddc' | 'gamma';
  };
  wifi: {
    enabled: boolean;
    connected: boolean;
    ssid: string;
    signal: number;
    ip: string;
    adapterName: string;
    networks: WifiNetworkItem[];
  };
  lan?: LanNetworkInfo;
  bluetooth: {
    supported: boolean;
    enabled: boolean;
    devices: BluetoothDeviceItem[];
  };
  power?: PowerBatteryInfo;
  chrome?: {
    open: boolean;
    focused: boolean;
    fullscreen: boolean;
    maximized?: boolean;
    desktopFocused?: boolean;
    fgProc?: string;
    fgHwnd?: string;
  };
}

export interface DisplayInfo {
  index: number;
  id: number;
  isPrimary: boolean;
  label: string;
  physicalWidth: number;
  physicalHeight: number;
  logicalWidth: number;
  logicalHeight: number;
  scaleFactor: number;
  refreshHz: number;
}

export interface AenzoriaElectronBridge {
  isElectron: boolean;
  platform: string;
  setNotchBounds: (
    mode: 'compact' | 'expanded' | 'overlay',
    options?: {
      width?: number;
      height?: number;
      cardWidth?: number;
      cardHeight?: number;
      stageWidth?: number;
      stageHeight?: number;
      pos?: 'Izquierda' | 'Centro' | 'Derecha';
      style?: 'Classic' | 'Floating';
      monitor?: number;
      offsetY?: number;
      hud?: boolean;
      pinned?: boolean;
      hapticMenu?: boolean;
      openMode?: 'Hover' | 'Click';
      autoClose?: boolean;
    }
  ) => void;
  setNotchPinned?: (pinned: boolean) => void;
  onSetExpanded?: (cb: (expanded: boolean) => void) => () => void;
  onForceCollapse?: (
    cb: (info?: { reason?: string; procName?: string }) => void
  ) => () => void;
  setCardRect?: (
    rect: { left: number; top: number; right: number; bottom: number } | null
  ) => void;
  getDisplays: () => Promise<DisplayInfo[]>;
  syncDisplay: (options?: {
    pos?: 'Izquierda' | 'Centro' | 'Derecha';
    style?: 'Classic' | 'Floating';
    monitor?: number;
    offsetY?: number;
  }) => Promise<DisplayInfo[]>;
  onDisplayUpdate: (cb: (displays: DisplayInfo[]) => void) => () => void;
  setIgnoreMouseEvents: (ignore: boolean, forward?: boolean, force?: boolean) => void;
  onCursorLeft?: (cb: () => void) => () => void;
  setWindowFocusable?: (focusable: boolean, focusNow?: boolean) => void;
  setTouchActive?: (active: boolean) => void;
  setAutoLaunch: (enabled: boolean) => Promise<boolean>;
  getAutoLaunch: () => Promise<boolean>;
  smtcControl: (
    command:
      | 'playPause'
      | 'play'
      | 'pause'
      | 'next'
      | 'prev'
      | 'seek'
      | 'shuffle'
      | 'repeat'
      | 'refresh'
      | 'selectSession',
    value?: number | boolean | string
  ) => Promise<boolean>;
  onSmtcUpdate: (cb: (state: SmtcMediaState) => void) => () => void;
  lookupArtwork?: (title: string, artist?: string) => Promise<string | null>;
  lookupLyrics?: (
    artist: string,
    title: string,
    album?: string,
    duration?: number
  ) => Promise<{
    syncedLyrics?: string;
    plainLyrics?: string;
    offline?: boolean;
  }>;
  onAudioUpdate: (cb: (state: SystemAudioState) => void) => () => void;
  onSystemUpdate: (cb: (state: SystemHardwareState) => void) => () => void;
  onInputHud?: (cb: (state: { capslock?: boolean; inputLang?: string }) => void) => () => void;
  onTimeSync?: (
    cb: (cfg?: {
      hour12?: boolean;
      pattern?: string;
      zeroPad?: boolean;
      tzOffsetMin?: number;
    }) => void
  ) => () => void;
  setSystemVolume: (percent: number) => Promise<boolean>;
  toggleSystemMute: (muted?: boolean) => Promise<boolean>;
  setAudioOutput?: (id: string) => Promise<boolean>;
  setSystemBrightness: (percent: number) => Promise<boolean>;
  toggleWifi: (enabled: boolean) => Promise<boolean>;
  scanWifi: () => Promise<boolean>;
  connectWifi: (ssid: string) => Promise<boolean>;
  toggleBluetooth: (enabled: boolean) => Promise<boolean>;
  toggleBluetoothDevice: (id: string, connect: boolean) => Promise<boolean>;
  refreshSystemState: (scanWifi?: boolean) => Promise<boolean>;
  setCursorTracking: (enabled: boolean) => void;
  onCursorMove: (cb: (pt: { nx: number; ny: number }) => void) => () => void;
  startDragFile: (filePath: string, previewUrl?: string) => void;
  getPathForFile: (file: File) => string;
  launchApp: (
    appKey:
      | 'calculator'
      | 'notepad'
      | 'explorer'
      | 'spotify'
      | 'settings'
      | 'bluetooth'
      | 'wifi'
      | 'sound'
      | 'sndvol'
      | 'display'
      | 'paint'
      | 'taskmgr'
      | 'terminal'
  ) => Promise<boolean>;
  trimMemory: () => void;
  captureScreen: (monitorIdx?: number) => Promise<string | null>;
  openExternal: (url: string) => Promise<void>;
  startLoopbackAuth: (
    authUrl: string,
    callbackPath: string,
    port?: number,
    allowDynamicFallback?: boolean
  ) => Promise<{ url: string; redirectUri?: string }>;
  startOAuthWindow?: (
    authUrl: string,
    redirectUri: string
  ) => Promise<{ url: string }>;
  saveCustomMascotFile: (
    filename: string,
    dataUrl: string
  ) => Promise<string | null>;
  onGlobalAction: (
    cb: (action: {
      type: 'open-chat' | 'open-ocr' | 'open-settings' | 'toggle-notch' | 'expand-notch';
      section?: string;
    }) => void
  ) => () => void;
  getAiStatus?: () => Promise<{
    configured: boolean;
    model: string;
    maskedKey?: string;
    source?: 'userData' | 'env' | 'none';
  }>;
  getAiSettings?: () => Promise<{
    configured: boolean;
    apiKey?: string;
    maskedKey: string;
    model: string;
    source: 'userData' | 'env' | 'none';
    encryptionAvailable: boolean;
    userDataPath?: string;
  }>;
  loadGeminiConfig?: () => Promise<{
    ok: boolean;
    configured: boolean;
    apiKey: string;
    maskedKey: string;
    model: string;
    googleClientId?: string;
    source: 'userData' | 'env' | 'none';
    encryptionAvailable: boolean;
    configPath?: string;
  }>;
  saveGeminiConfig?: (payload: {
    apiKey?: string;
    model?: string;
    googleClientId?: string;
  }) => Promise<{
    ok: boolean;
    configured: boolean;
    apiKey?: string;
    maskedKey?: string;
    model?: string;
    googleClientId?: string;
    encryptionAvailable?: boolean;
    configPath?: string;
    error?: string;
  }>;
  testAndSaveGeminiKey?: (payload: {
    apiKey?: string;
    model?: string;
  }) => Promise<{
    ok: boolean;
    connected: boolean;
    model?: string;
    maskedKey?: string;
    sample?: string;
    error?: string;
  }>;
  clearGeminiKey?: () => Promise<{
    ok: boolean;
    configured: boolean;
    maskedKey: string;
    model: string;
  }>;
  aiChat?: (payload: {
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    message?: string;
    tone?: string;
    name?: string;
    extra?: string;
    model?: string;
    contextNote?: string;
    spotifyConnected?: boolean;
    hasMediaSession?: boolean;
    systemVolume?: number;
    attachment?: {
      filename?: string;
      mimeType?: string;
      text?: string;
      imageData?: string;
    } | null;
  }) => Promise<{
    reply?: string;
    error?: string;
    statusCode?: number;
    uiActions?: Array<Record<string, unknown>>;
    pendingConfirmation?: {
      token: string;
      action: string;
      target?: string;
      title: string;
      description: string;
      confirmLabel: string;
    } | null;
  }>;
  aiChatStream?: (payload: {
    streamId: string;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    message?: string;
    tone?: string;
    name?: string;
    extra?: string;
    model?: string;
    contextNote?: string;
    spotifyConnected?: boolean;
    hasMediaSession?: boolean;
    systemVolume?: number;
    attachment?: {
      filename?: string;
      mimeType?: string;
      text?: string;
      imageData?: string;
    } | null;
  }) => Promise<{
    reply?: string;
    error?: string;
    statusCode?: number;
    uiActions?: Array<Record<string, unknown>>;
    pendingConfirmation?: {
      token: string;
      action: string;
      target?: string;
      title: string;
      description: string;
      confirmLabel: string;
    } | null;
  }>;
  onAiChatChunk?: (
    cb: (data: { streamId: string; chunk: string }) => void
  ) => () => void;
  aiTranslate?: (payload: {
    text: string;
    targetLang: string;
  }) => Promise<{
    detectedLang?: string;
    translatedText?: string;
    error?: string;
  }>;
  aiTranscribe?: (payload: {
    audioBase64: string;
    mimeType?: string;
  }) => Promise<{ text?: string; error?: string }>;
  ttsSynthesize?: (payload: {
    text: string;
    voice?: string;
    rate?: string;
  }) => Promise<{
    ok: boolean;
    voice?: string;
    mimeType?: string;
    audioBase64?: string;
    error?: string;
  }>;
  executeConfirmedAction?: (
    token: string
  ) => Promise<{ ok: boolean; message?: string; error?: string }>;
  listOpenApps?: () => Promise<{
    ok: boolean;
    count?: number;
    windows?: Array<{ name: string; title: string; pid: number }>;
    error?: string;
  }>;
  manageAppWindow?: (
    appName: string,
    action?: 'focus' | 'switch' | 'minimize' | 'maximize' | 'restore' | 'close' | 'kill'
  ) => Promise<{
    ok: boolean;
    action?: string;
    appName?: string;
    count?: number;
    error?: string;
  }>;
  runFileAction?: (payload: {
    action?: 'search' | 'open' | 'list_dir' | 'create_dir' | 'read_file' | 'move_file';
    query?: string;
    targetPath?: string;
    destinationPath?: string;
    scope?: string;
  }) => Promise<Record<string, unknown>>;
  systemPowerAction?: (payload: {
    action:
      | 'lock'
      | 'sleep'
      | 'dnd'
      | 'night_light'
      | 'setBrightness'
      | 'setVolume'
      | 'toggleMute'
      | 'toggleWifi'
      | 'toggleBluetooth'
      | 'getSystemInfo';
    value?: number;
    enabled?: boolean;
  }) => Promise<Record<string, unknown>>;
  getUpdaterState?: () => Promise<UpdaterStateSnapshot>;
  checkForUpdates?: () => Promise<UpdaterStateSnapshot>;
  downloadUpdate?: () => Promise<UpdaterStateSnapshot>;
  pickLocalUpdatePackage?: () => Promise<UpdaterStateSnapshot>;
  installUpdateAndRestart?: () => Promise<{ ok: boolean; error?: string }>;
  onUpdaterStatus?: (cb: (state: UpdaterStateSnapshot) => void) => () => void;
  getClipboardText?: () => Promise<string>;
  writeClipboardText?: (text: string) => Promise<boolean>;
  onClipboardUpdate?: (cb: (text: string) => void) => () => void;
  restartApp: () => void;
  quitApp: () => void;
}

export interface UpdaterStateSnapshot {
  status:
    | 'idle'
    | 'checking'
    | 'available'
    | 'not-available'
    | 'downloading'
    | 'downloaded'
    | 'error';
  currentVersion: string;
  availableVersion: string | null;
  releaseNotes?: string;
  progress: number;
  transferred?: number;
  total?: number;
  bytesPerSecond?: number;
  source?: 'github' | 'local-exe' | 'local-zip';
  downloadUrl?: string;
  assetName?: string;
  localPackagePath?: string;
  error?: string;
  lastCheckedAt?: string | null;
}

export interface SystemTelemetryPayload {
  battery: {
    percent: number;
    isCharging: boolean;
    hasBattery?: boolean;
    pluggedIn?: boolean;
    remainingSec?: number;
    timeToFullSec?: number;
  };
  volume: {
    level: number;
    muted: boolean;
  };
  media: {
    isPlaying: boolean;
    playing?: boolean;
    available?: boolean;
    title: string;
    artist: string;
    album?: string;
    coverUrl: string;
    app: string;
    sourceApp?: string;
    sourceLabel?: string;
    shuffleActive?: boolean;
    repeatMode?: string;
    capabilities?: SmtcCapabilities;
    sessions?: SmtcSessionSummary[];
    positionSec?: number;
    durationSec?: number;
  };
  wifi: {
    enabled: boolean;
    connected?: boolean;
    ssid: string;
    signal?: number;
  };
  brightness: number;
}

export interface ElectronTelemetryBridge {
  getSystemTelemetry: () => Promise<SystemTelemetryPayload>;
  onTelemetryUpdate: (
    callback: (data: SystemTelemetryPayload) => void
  ) => () => void;
  sendMediaCommand: (
    cmd: 'play-pause' | 'next' | 'prev' | 'play' | 'pause' | 'refresh'
  ) => Promise<boolean>;
  setSystemVolume: (val: number) => Promise<boolean>;
  setSystemBrightness: (val: number) => Promise<boolean>;
  toggleNetwork: (
    type: 'wifi' | 'bluetooth',
    enabled?: boolean
  ) => Promise<boolean>;
}

declare global {
  interface Window {
    aenzoriaElectron?: AenzoriaElectronBridge;
    electronAPI?: ElectronTelemetryBridge;
  }
}

export {};
