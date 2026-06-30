const { app, BrowserWindow, ipcMain, screen } = require('electron')
const path = require('path')
const os   = require('os')
const isDev = process.env.ELECTRON_DEV === 'true'

let mainWindow = null

// Start the embedded Express server
try {
  require('../server/index.js')
} catch (e) {
  console.error('Failed to start server:', e.message)
}

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize

  mainWindow = new BrowserWindow({
    width,
    height,
    fullscreen:       !isDev,
    kiosk:            !isDev,
    frame:            false,
    resizable:        isDev,
    alwaysOnTop:      !isDev,
    autoHideMenuBar:  true,
    backgroundColor:  '#05050A',
    webPreferences: {
      nodeIntegration:  false,
      contextIsolation: true,
      preload:          path.join(__dirname, 'preload.js'),
      webSecurity:      false,
    },
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.webContents.on('context-menu', (e) => e.preventDefault())

  mainWindow.webContents.on('will-navigate', (e, url) => {
    const allowed = isDev ? 'http://localhost:5173' : 'file://'
    if (!url.startsWith(allowed)) e.preventDefault()
  })

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (!isDev) {
      const blocked = (
        (input.key === 'F4' && input.alt) ||
        (input.key === 'w'  && input.control) ||
        input.key === 'Escape'
      )
      if (blocked) event.preventDefault()
    }
  })

  mainWindow.on('closed', () => { mainWindow = null })
}

app.on('ready', createWindow)
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.on('activate', () => { if (!mainWindow) createWindow() })

// ─── IPC: Server info ─────────────────────────────────────────────────────────
ipcMain.handle('get-server-info', () => {
  const nets = os.networkInterfaces()
  let localIp = 'localhost'
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) { localIp = net.address; break }
    }
    if (localIp !== 'localhost') break
  }
  return { ip: localIp, port: 3001 }
})

// ─── IPC: List printers ───────────────────────────────────────────────────────
ipcMain.handle('list-printers', async () => {
  try {
    const { listPrinters, getDefaultPrinter } = require('../server/printService.js')
    return {
      printers:       listPrinters(),
      defaultPrinter: getDefaultPrinter(),
    }
  } catch (e) {
    return { printers: [], defaultPrinter: null, error: e.message }
  }
})

// ─── IPC: Print image ─────────────────────────────────────────────────────────
ipcMain.handle('print-image', async (event, imageDataUrl, printerName) => {
  try {
    const { print } = require('../server/printService.js')
    const result = await print(imageDataUrl, printerName || undefined)
    return result
  } catch (e) {
    return { success: false, error: e.message }
  }
})
