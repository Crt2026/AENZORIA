export interface SmtcMediaState {
  available: boolean;
  playing: boolean;
  title: string;
  artist: string;
  album: string;
  positionSec: number;
  durationSec: number;
  artworkUrl?: string;
  sourceApp?: string;
}

export interface SystemAudioState {
  volume: number;
  muted: boolean;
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
  remainingSec: number;
}

export interface SystemHardwareState {
  brightness: {
    supported: boolean;
    value: number;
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
      pos?: 'Izquierda' | 'Centro' | 'Derecha';
      style?: 'Classic' | 'Floating';
      monitor?: number;
      hud?: boolean;
    }
  ) => void;
  getDisplays: () => Promise<DisplayInfo[]>;
  syncDisplay: (options?: {
    pos?: 'Izquierda' | 'Centro' | 'Derecha';
    style?: 'Classic' | 'Floating';
    monitor?: number;
  }) => Promise<DisplayInfo[]>;
  onDisplayUpdate: (cb: (displays: DisplayInfo[]) => void) => () => void;
  setIgnoreMouseEvents: (ignore: boolean, forward?: boolean) => void;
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
      | 'refresh',
    value?: number | boolean
  ) => Promise<boolean>;
  onSmtcUpdate: (cb: (state: SmtcMediaState) => void) => () => void;
  onAudioUpdate: (cb: (state: SystemAudioState) => void) => () => void;
  onSystemUpdate: (cb: (state: SystemHardwareState) => void) => () => void;
  setSystemVolume: (percent: number) => Promise<boolean>;
  toggleSystemMute: (muted?: boolean) => Promise<boolean>;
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
  ) => Promise<{ url: string }>;
  saveCustomMascotFile: (
    filename: string,
    dataUrl: string
  ) => Promise<string | null>;
  onGlobalAction: (
    cb: (action: {
      type: 'open-chat' | 'open-ocr' | 'open-settings' | 'toggle-notch';
      section?: string;
    }) => void
  ) => () => void;
  getAiStatus?: () => Promise<{ configured: boolean; model: string }>;
  aiChat?: (payload: {
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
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
  }) => Promise<{ reply?: string; error?: string; statusCode?: number }>;
  aiChatStream?: (payload: {
    streamId: string;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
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
  }) => Promise<{ reply?: string; error?: string; statusCode?: number }>;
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
  restartApp: () => void;
  quitApp: () => void;
}

declare global {
  interface Window {
    aenzoriaElectron?: AenzoriaElectronBridge;
  }
}

export {};
