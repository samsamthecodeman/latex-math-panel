const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mathPanel', {
  state: () => ipcRenderer.invoke('get-state'),
  choose: id => ipcRenderer.invoke('choose', id),
  setPaste: value => ipcRenderer.invoke('set-paste', value),
  setTheme: value => ipcRenderer.invoke('set-theme', value),
  setShortcut: value => ipcRenderer.invoke('set-shortcut', value),
  setSelectionMode: value => ipcRenderer.invoke('set-selection-mode', value),
  hide: () => ipcRenderer.invoke('hide'),
  setUpdateChecks: value => ipcRenderer.invoke('set-update-checks', value),
  checkUpdates: () => ipcRenderer.invoke('check-updates'),
  saveUpdateToken: token => ipcRenderer.invoke('save-update-token', token),
  openReleases: () => ipcRenderer.invoke('open-releases'),
  onUpdate: callback => ipcRenderer.on('update-state', (_event, state) => callback(state)),
  onOpen: callback => ipcRenderer.on('panel-open', (_event, message) => callback(message)),
  onReload: callback => ipcRenderer.on('symbols-reloaded', (_event, symbols) => callback(symbols))
});
