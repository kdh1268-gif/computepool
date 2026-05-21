const { contextBridge, ipcRenderer } = require('electron');

// 프론트엔드(브라우저 창)에서 안전하게 백엔드 함수를 호출할 수 있도록 다리 역할
contextBridge.exposeInMainWorld('electronAPI', {
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  getGpuStats: () => ipcRenderer.invoke('get-gpu-stats'),
  toggleDocker: (isStart) => ipcRenderer.invoke('toggle-docker', isStart),
  onRentalConnecting: (callback) => ipcRenderer.on('rental-connecting', (_event, value) => callback(value)),
  onRentalStarted: (callback) => ipcRenderer.on('rental-started', (_event, value) => callback(value)),
  onConsumerTerminated: (callback) => ipcRenderer.on('consumer-terminated', (_event) => callback()),
  registerHost: (hostId, region) => ipcRenderer.invoke('register-host', hostId, region),
  stopSharing: () => ipcRenderer.invoke('stop-sharing'),
  ensureDocker: () => ipcRenderer.invoke('ensure-docker'),
  checkDockerStatus: () => ipcRenderer.invoke('check-docker-status'),
  selectSyncFolder: () => ipcRenderer.invoke('select-sync-folder'),
  startSyncWatcher: (params) => ipcRenderer.invoke('start-sync-watcher', params),
  writeSyncDown: (params) => ipcRenderer.invoke('write-sync-down', params),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  startSshListener: (sshUrl) => ipcRenderer.invoke('start-ssh-listener', sshUrl),
  stopSshListener: () => ipcRenderer.invoke('stop-ssh-listener'),
  onAuthSuccess: (callback) => ipcRenderer.on('auth-success', (_event, value) => callback(value))
});

