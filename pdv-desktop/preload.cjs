const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('guinacarDesktop', {
  isDesktop: true,
  version: '1.0.0',
  printHtml: (html, options = {}) => ipcRenderer.invoke('pdv:print-html', { html, options }),
  getPrinters: () => ipcRenderer.invoke('pdv:get-printers'),
  getConfig: () => ipcRenderer.invoke('pdv:get-config'),
  saveConfig: (partial) => ipcRenderer.invoke('pdv:save-config', partial),
  retryConnection: () => ipcRenderer.invoke('pdv:retry-connection'),
})
