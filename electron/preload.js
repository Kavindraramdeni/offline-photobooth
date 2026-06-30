const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron:     true,
  getServerInfo:  ()                          => ipcRenderer.invoke('get-server-info'),
  listPrinters:   ()                          => ipcRenderer.invoke('list-printers'),
  printImage:     (dataUrl, printerName)      => ipcRenderer.invoke('print-image', dataUrl, printerName),
})
