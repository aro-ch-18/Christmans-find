// The only bridge between the page and the app. It exposes six small calls
// and no Node.js access.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('northpole', {
  config: () => ipcRenderer.invoke('np:config'),
  setActive: (on) => ipcRenderer.send('np:active', !!on),
  setClickable: (on) => ipcRenderer.send('np:clickable', !!on),
  onMode: (fn) => ipcRenderer.on('np:mode', (_e, mode) => fn(mode)),
  onTest: (fn) => ipcRenderer.on('np:test', () => fn()),
  onSound: (fn) => ipcRenderer.on('np:sound', (_e, on) => fn(on)),
});
