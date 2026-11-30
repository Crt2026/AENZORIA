const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('aenzoriaElectron', {
  isElectron: true,
  platform: process.platform,
  setNotchBounds: (mode, options) => {
    ipcRenderer.send('notch:set-bounds', { mode, options });
  },
  getDisplays: () => ipcRenderer.invoke('display:get-all'),
  syncDisplay: (options) => ipcRenderer.invoke('display:sync', options),
  onDisplayUpdate: (cb) => {
    const listener = (_event, displays) => cb(displays);
    ipcRenderer.on('display:update', listener);
    return () => ipcRenderer.removeListener('display:update', listener);
  },
  setIgnoreMouseEvents: (ignore, forward = true) => {
    ipcRenderer.send('notch:ignore-mouse-events', {
      ignore: Boolean(ignore),
      forward: Boolean(forward),
    });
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
  setSystemVolume: (percent) =>
    ipcRenderer.invoke('system:command', { cmd: 'setVolume', value: percent }),
  toggleSystemMute: (muted) =>
    ipcRenderer.invoke('system:command', { cmd: 'toggleMute', value: muted }),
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
  trimMemory: () => ipcRenderer.send('app:trim-memory'),
  captureScreen: (monitorIdx) => ipcRenderer.invoke('ocr:capture-screen', monitorIdx),
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
  startLoopbackAuth: (authUrl, callbackPath, port, allowDynamicFallback = false) =>
    ipcRenderer.invoke('auth:loopback', {
      authUrl,
      callbackPath,
      port,
      allowDynamicFallback: Boolean(allowDynamicFallback),
    }),
  saveCustomMascotFile: (filename, dataUrl) =>
    ipcRenderer.invoke('mascot:save-custom', { filename, dataUrl }),
  onGlobalAction: (cb) => {
    const listener = (_event, action) => cb(action);
    ipcRenderer.on('app:global-action', listener);
    return () => ipcRenderer.removeListener('app:global-action', listener);
  },
  getAiStatus: () => ipcRenderer.invoke('ai:status'),
  aiChat: (payload) => ipcRenderer.invoke('ai:chat', payload),
  aiChatStream: (payload) => ipcRenderer.invoke('ai:chat-stream', payload),
  onAiChatChunk: (cb) => {
    const listener = (_event, data) => cb(data);
    ipcRenderer.on('ai:chat-chunk', listener);
    return () => ipcRenderer.removeListener('ai:chat-chunk', listener);
  },
  aiTranslate: (payload) => ipcRenderer.invoke('ai:translate', payload),
  restartApp: () => ipcRenderer.send('app:restart'),
  quitApp: () => ipcRenderer.send('app:quit'),
});
