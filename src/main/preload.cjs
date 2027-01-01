const { contextBridge, ipcRenderer, webUtils } = require('electron');
ipcRenderer.on('engine-port', (e) => window.postMessage('engine-port', location.origin === 'null' ? '*' : location.origin, e.ports));
const EVENTS = ['open-folder', 'engine-exit', 'delete-progress', 'find-progress', 'language', 'mode-progress', 'trash-progress', 'vault-changed', 'full'];
contextBridge.exposeInMainWorld('host', {
  call: (name, arg) => ipcRenderer.invoke(name, arg),
  on: (name, fn) => { if (EVENTS.includes(name)) ipcRenderer.on(name, (_, data) => fn(data)); },
  pathOf: (file) => webUtils.getPathForFile(file),
});
