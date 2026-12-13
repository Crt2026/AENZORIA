const { contextBridge, ipcRenderer, webFrame, webUtils } = require('electron');

contextBridge.exposeInMainWorld('aenzoriaElectron', {
  isElectron: true,
  platform: process.platform,
  setNotchBounds: (mode, options) => {
    ipcRenderer.send('notch:set-bounds', { mode, options });
  },
  setNotchPinned: (pinned) => {
    ipcRenderer.send('notch:set-pinned', Boolean(pinned));
  },
  onSetExpanded: (cb) => {
    if (typeof cb !== 'function') return () => {};
    const listener = (_event, expanded) => cb(Boolean(expanded));
    ipcRenderer.on('set-expanded', listener);
    return () => ipcRenderer.removeListener('set-expanded', listener);
  },
  onForceCollapse: (cb) => {
    const listener = (_event, info) => cb(info);
    ipcRenderer.on('force-collapse-notch', listener);
    return () => ipcRenderer.removeListener('force-collapse-notch', listener);
  },
  setCardRect: (rect) => {
    ipcRenderer.send('notch:card-rect', rect || null);
  },
  getDisplays: () => ipcRenderer.invoke('display:get-all'),
  syncDisplay: (options) => ipcRenderer.invoke('display:sync', options),
  onDisplayUpdate: (cb) => {
    const listener = (_event, displays) => cb(displays);
    ipcRenderer.on('display:update', listener);
    return () => ipcRenderer.removeListener('display:update', listener);
  },
  setIgnoreMouseEvents: (ignore, forward = true, force = false) => {
    ipcRenderer.send('notch:ignore-mouse-events', {
      ignore: Boolean(ignore),
      forward: Boolean(forward),
      force: Boolean(force),
    });
  },
  onCursorLeft: (cb) => {
    const listener = () => cb();
    ipcRenderer.on('notch:cursor-left', listener);
    return () => ipcRenderer.removeListener('notch:cursor-left', listener);
  },
  setWindowFocusable: (focusable, focusNow = false) => {
    ipcRenderer.send('notch:set-focusable', {
      focusable: Boolean(focusable),
      focusNow: Boolean(focusNow),
    });
  },
  setTouchActive: (active) => {
    ipcRenderer.send('notch:touch-active', Boolean(active));
  },
  setAutoLaunch: (enabled) => ipcRenderer.invoke('app:set-auto-launch', Boolean(enabled)),
  getAutoLaunch: () => ipcRenderer.invoke('app:get-auto-launch'),
  smtcControl: (command, value) =>
    ipcRenderer.invoke('smtc:control', { command, value }),
  onSmtcUpdate: (cb) => {
    const listener = (_event, state) => cb(state);
    ipcRenderer.on('smtc:update', listener);
    return () => ipcRenderer.removeListener('smtc:update', listener);
  },
  lookupArtwork: (title, artist) =>
    ipcRenderer.invoke('media:lookup-artwork', { title, artist }),
  lookupLyrics: (artist, title, album, duration) =>
    ipcRenderer.invoke('media:lookup-lyrics', { artist, title, album, duration }),
  onAudioUpdate: (cb) => {
    const listener = (_event, state) => cb(state);
    ipcRenderer.on('system:audio-update', listener);
    return () => ipcRenderer.removeListener('system:audio-update', listener);
  },
  onSystemUpdate: (cb) => {
    const listener = (_event, state) => cb(state);
    ipcRenderer.on('system:hardware-update', listener);
    return () => ipcRenderer.removeListener('system:hardware-update', listener);
  },
  onInputHud: (cb) => {
    const listener = (_event, state) => cb(state);
    ipcRenderer.on('system:input-hud', listener);
    return () => ipcRenderer.removeListener('system:input-hud', listener);
  },
  onTimeSync: (cb) => {
    const listener = (_event, cfg) => cb(cfg);
    ipcRenderer.on('system:time-sync', listener);
    return () => ipcRenderer.removeListener('system:time-sync', listener);
  },
  setSystemVolume: (percent) =>
    ipcRenderer.invoke('system:command', { cmd: 'setVolume', value: percent }),
  toggleSystemMute: (muted) =>
    ipcRenderer.invoke('system:command', { cmd: 'toggleMute', value: muted }),
  setAudioOutput: (id) =>
    ipcRenderer.invoke('system:command', { cmd: 'setAudioOutput', id: String(id || '') }),
  setSystemBrightness: (percent) =>
    ipcRenderer.invoke('system:command', { cmd: 'setBrightness', value: percent }),
  toggleWifi: (enabled) =>
    ipcRenderer.invoke('system:command', { cmd: 'toggleWifi', value: Boolean(enabled) }),
  scanWifi: () =>
    ipcRenderer.invoke('system:command', { cmd: 'scanWifi' }),
  connectWifi: (ssid) =>
    ipcRenderer.invoke('system:command', { cmd: 'connectWifi', ssid }),
  toggleBluetooth: (enabled) =>
    ipcRenderer.invoke('system:command', { cmd: 'toggleBluetooth', value: Boolean(enabled) }),
  toggleBluetoothDevice: (id, connect) =>
    ipcRenderer.invoke('system:command', { cmd: 'toggleBluetoothDevice', id, connect: Boolean(connect) }),
  refreshSystemState: (scanWifi = false) =>
    ipcRenderer.invoke('system:command', { cmd: 'refreshSystem', scanWifi: Boolean(scanWifi) }),
  setCursorTracking: (enabled) =>
    ipcRenderer.send('notch:cursor-tracking', Boolean(enabled)),
  onCursorMove: (cb) => {
    const listener = (_event, pt) => cb(pt);
    ipcRenderer.on('cursor:move', listener);
    return () => ipcRenderer.removeListener('cursor:move', listener);
  },
  startDragFile: (filePath, previewUrl) =>
    ipcRenderer.send('shelf:start-drag', { filePath, previewUrl }),
  getPathForFile: (file) => {
    try {
      return webUtils?.getPathForFile ? webUtils.getPathForFile(file) : file?.path || '';
    } catch {
      return file?.path || '';
    }
  },
  launchApp: (appKey) => ipcRenderer.invoke('system:launch-app', appKey),
  trimMemory: () => {
    try {
      webFrame?.clearCache?.();
    } catch {
      // ignore
    }
    ipcRenderer.send('app:trim-memory');
  },
  captureScreen: (monitorIdx) => ipcRenderer.invoke('ocr:capture-screen', monitorIdx),
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
  startLoopbackAuth: (authUrl, callbackPath, port, allowDynamicFallback = false) =>
    ipcRenderer.invoke('auth:loopback', {
      authUrl,
      callbackPath,
      port,
      allowDynamicFallback: Boolean(allowDynamicFallback),
    }),
  startOAuthWindow: (authUrl, redirectUri) =>
    ipcRenderer.invoke('auth:oauth-window', { authUrl, redirectUri }),
  saveCustomMascotFile: (filename, dataUrl) =>
    ipcRenderer.invoke('mascot:save-custom', { filename, dataUrl }),
  onGlobalAction: (cb) => {
    const listener = (_event, action) => cb(action);
    ipcRenderer.on('app:global-action', listener);
    return () => ipcRenderer.removeListener('app:global-action', listener);
  },
  getAiStatus: () => ipcRenderer.invoke('ai:status'),
  getAiSettings: () => ipcRenderer.invoke('ai:get-settings'),
  loadGeminiConfig: () => ipcRenderer.invoke('load-gemini-config'),
  saveGeminiConfig: (payload) => ipcRenderer.invoke('save-gemini-config', payload || {}),
  testAndSaveGeminiKey: (payload) => ipcRenderer.invoke('ai:test-and-save-key', payload || {}),
  clearGeminiKey: () => ipcRenderer.invoke('ai:clear-key'),
  aiChat: (payload) => ipcRenderer.invoke('ai:chat', payload),
  aiChatStream: (payload) => ipcRenderer.invoke('ai:chat-stream', payload),
  onAiChatChunk: (cb) => {
    const listener = (_event, data) => cb(data);
    ipcRenderer.on('ai:chat-chunk', listener);
    return () => ipcRenderer.removeListener('ai:chat-chunk', listener);
  },
  aiTranslate: (payload) => ipcRenderer.invoke('ai:translate', payload),
  aiTranscribe: (payload) => ipcRenderer.invoke('ai:transcribe', payload),
  ttsSynthesize: (payload) => ipcRenderer.invoke('tts:synthesize', payload),
  executeConfirmedAction: (token) =>
    ipcRenderer.invoke('assistant:execute-confirmed', { token }),
  listOpenApps: () => ipcRenderer.invoke('apps:list'),
  manageAppWindow: (appName, action = 'focus') =>
    ipcRenderer.invoke('apps:window-action', { appName, action }),
  runFileAction: (payload) => ipcRenderer.invoke('files:action', payload || {}),
  systemPowerAction: (payload) => ipcRenderer.invoke('system:power-mode', payload || {}),
  getUpdaterState: () => ipcRenderer.invoke('updater:get-state'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  pickLocalUpdatePackage: () => ipcRenderer.invoke('updater:pick-local'),
  installUpdateAndRestart: () => ipcRenderer.invoke('updater:install-restart'),
  onUpdaterStatus: (cb) => {
    const listener = (_event, state) => cb(state);
    ipcRenderer.on('updater:status', listener);
    return () => ipcRenderer.removeListener('updater:status', listener);
  },
  getClipboardText: () => ipcRenderer.invoke('clipboard:get'),
  writeClipboardText: (text) => ipcRenderer.invoke('clipboard:write', String(text || '')),
  onClipboardUpdate: (cb) => {
    const listener = (_event, text) => cb(text);
    ipcRenderer.on('clipboard:update', listener);
    return () => ipcRenderer.removeListener('clipboard:update', listener);
  },
  restartApp: () => ipcRenderer.send('app:restart'),
  quitApp: () => ipcRenderer.send('app:quit'),
});

contextBridge.exposeInMainWorld('electronAPI', {
  getSystemTelemetry: () => ipcRenderer.invoke('telemetry:get'),
  onTelemetryUpdate: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('telemetry-update', listener);
    return () => ipcRenderer.removeListener('telemetry-update', listener);
  },
  sendMediaCommand: (cmd) => {
    const raw = String(cmd || '').trim();
    const normalized =
      raw === 'play-pause'
        ? 'playPause'
        : raw === 'next' ||
          raw === 'prev' ||
          raw === 'play' ||
          raw === 'pause' ||
          raw === 'refresh'
        ? raw
        : 'playPause';
    return ipcRenderer.invoke('media:command', normalized);
  },
  setSystemVolume: (val) =>
    ipcRenderer.invoke('system:command', {
      cmd: 'setVolume',
      value: Math.max(0, Math.min(100, Math.round(Number(val) || 0))),
    }),
  setSystemBrightness: (val) =>
    ipcRenderer.invoke('system:command', {
      cmd: 'setBrightness',
      value: Math.max(0, Math.min(100, Math.round(Number(val) || 0))),
    }),
  toggleNetwork: (type, enabled) =>
    ipcRenderer.invoke('network:toggle', {
      type: String(type || 'wifi'),
      enabled,
    }),
});
