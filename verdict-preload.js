const { contextBridge, ipcRenderer } = require('electron');

const VALID_ON = new Set(['qv-open', 'qv-refresh']);

contextBridge.exposeInMainWorld('qv', {
  list: () => ipcRenderer.invoke('qv-list'),
  submit: payload => ipcRenderer.invoke('qv-submit', payload),
  rename: (id, name) => ipcRenderer.invoke('qv-rename', id, name),
  close: () => ipcRenderer.send('qv-close'),
  flyout: open => ipcRenderer.send('qv-flyout', !!open),
  hover: on => ipcRenderer.send('qv-hover', !!on),
  openItem: id => ipcRenderer.send('qv-open-item', String(id || '')),
  on: (ch, cb) => {
    if (!VALID_ON.has(ch) || typeof cb !== 'function') return () => {};
    const handler = (_, ...args) => cb(...args);
    ipcRenderer.on(ch, handler);
    return () => ipcRenderer.removeListener(ch, handler);
  },
  removeAll: () => {
    for (const ch of VALID_ON) ipcRenderer.removeAllListeners(ch);
  }
});
