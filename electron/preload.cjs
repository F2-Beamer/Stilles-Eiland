const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('eiland', {
  read: (slot) => ipcRenderer.invoke('read', slot),
  write: (slot, json) => ipcRenderer.invoke('write', slot, json),
  remove: (slot) => ipcRenderer.invoke('remove', slot),
  fullscreen: (on) => ipcRenderer.send('fullscreen', !!on),
  quit: () => ipcRenderer.send('quit'),
  onClose: (cb) => ipcRenderer.on('closing', async () => { try { await cb(); } finally { ipcRenderer.send('closed'); } }),
});
