'use strict'
const express = require('express')
const multer = require('multer')
const cors = require('cors')
const QRCode = require('qrcode')
const path = require('path')
const fs = require('fs')
const os = require('os')
const http = require('http')
const WebSocket = require('ws')
const sessionManager   = require('./sessionManager')
const uploadService    = require('./uploadService')
const db               = require('./database')
const licenseService   = require('./licenseService')
const settingsService  = require('./settingsService')

// ─── Setup ────────────────────────────────────────────────────────────────────

const app = express()
const server = http.createServer(app)
const wss = new WebSocket.Server({ server })

const PORT = 3001

// Ensure upload directory exists and is writable
uploadService.ensureUploadDir()
const UPLOAD_DIR = uploadService.UPLOAD_DIR

// ─── Middleware ───────────────────────────────────────────────────────────────

app.use(cors({ origin: '*' }))
app.use(express.json({ limit: '50mb' }))

// Serve uploaded images
app.use('/uploads', express.static(UPLOAD_DIR))

// Serve admin branding assets (welcome background, WiFi QR)
app.use('/assets', express.static(settingsService.ASSETS_DIR))

// Serve public folder (mobile upload page assets)
const publicPath = path.join(__dirname, '../public')
if (fs.existsSync(publicPath)) {
  app.use('/static', express.static(publicPath))
}

// ─── File Upload Config ───────────────────────────────────────────────────────

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg'
    cb(null, `upload_${req.params.sessionId}_${Date.now()}${ext}`)
  },
})

const fileFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic']
  if (allowed.includes(file.mimetype)) {
    cb(null, true)
  } else {
    cb(new Error('Only JPEG, PNG, WebP, and HEIC images are allowed'), false)
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 30 * 1024 * 1024 }, // 30MB max
})

// ─── WebSocket Clients Registry ───────────────────────────────────────────────

const clients = new Map() // sessionId -> Set<WebSocket>

function broadcast(sessionId, message) {
  const sessionClients = clients.get(sessionId)
  if (!sessionClients) return
  const payload = JSON.stringify(message)
  sessionClients.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload)
    }
  })
}

function removeClientFromAllSessions(ws) {
  clients.forEach((sessionClients, sid) => {
    if (sessionClients.delete(ws) && sessionClients.size === 0) {
      clients.delete(sid)
    }
  })
}

wss.on('connection', (ws, req) => {
  let sessionId = null
  console.log('[WS] Client connected')

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString())
      if (msg.type === 'subscribe' && msg.sessionId) {
        removeClientFromAllSessions(ws)
        sessionId = msg.sessionId
        if (!clients.has(sessionId)) {
          clients.set(sessionId, new Set())
        }
        clients.get(sessionId).add(ws)
        console.log(`[WS] Client subscribed to session: ${sessionId}`)
      }
    } catch (e) {
      console.error('[WS] Message parse error:', e.message)
    }
  })

  ws.on('close', () => {
    if (sessionId && clients.has(sessionId)) {
      clients.get(sessionId).delete(ws)
      if (clients.get(sessionId).size === 0) {
        clients.delete(sessionId)
      }
    }
    console.log('[WS] Client disconnected')
  })

  ws.on('error', (err) => {
    console.error('[WS] Error:', err.message)
  })
})

// ─── Routes ───────────────────────────────────────────────────────────────────

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() })
})

// Get server network info
app.get('/api/info', (req, res) => {
  res.json({ ip: getLocalIp(), port: PORT })
})

// Create a new upload session + generate QR code
app.post('/api/session/create', async (req, res) => {
  try {
    const sessionId = sessionManager.create()
    const localIp = getLocalIp()
    const uploadUrl = `http://${localIp}:${PORT}/upload/${sessionId}`

    const qrCodeDataUrl = await QRCode.toDataURL(uploadUrl, {
      errorCorrectionLevel: 'M',
      width: 400,
      margin: 2,
      color: {
        dark: '#C8A96E',
        light: '#08080F',
      },
    })

    res.json({ sessionId, qrCodeDataUrl, uploadUrl })
  } catch (error) {
    console.error('[Session Create] Error:', error)
    res.status(500).json({ error: 'Failed to create session' })
  }
})

// Mobile upload page
app.get('/upload/:sessionId', (req, res) => {
  const { sessionId } = req.params

  if (!sessionManager.get(sessionId)) {
    return res.status(404).send(getExpiredPage())
  }

  res.send(getMobileUploadPage(sessionId))
})

// Handle file upload from mobile (one photo per request; session accepts many)
app.post('/api/upload/:sessionId', upload.single('photo'), async (req, res) => {
  const { sessionId } = req.params

  try {
    if (!sessionManager.isValid(sessionId)) {
      return res.status(400).json({ error: 'Session expired or invalid' })
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No image file received' })
    }

    const filePath = req.file.path
    const fileUrl = `/uploads/${path.basename(filePath)}`

    const result = sessionManager.addImage(sessionId, filePath, fileUrl)
    if (!result.ok) {
      return res.status(400).json({ error: result.reason })
    }

    const session = sessionManager.get(sessionId)
    const imageCount = session.images.length

    // Read file as base64 for WebSocket broadcast
    const imageBuffer = fs.readFileSync(filePath)
    const base64Image = `data:${req.file.mimetype};base64,${imageBuffer.toString('base64')}`

    const payload = {
      type: 'upload_complete',
      sessionId,
      imageDataUrl: base64Image,
      fileUrl,
      imageIndex: result.imageIndex,
      imageCount,
    }

    broadcast(sessionId, payload)

    if (result.imageIndex === 0) {
      db.recordSession({ sessionId, source: 'upload' })
    }

    res.json({
      success: true,
      message: imageCount === 1 ? 'Photo uploaded successfully!' : `Photo ${imageCount} uploaded!`,
      imageIndex: result.imageIndex,
      imageCount,
    })
  } catch (error) {
    console.error('[Upload] Error:', error)
    broadcast(sessionId, { type: 'upload_error', sessionId, error: error.message })
    res.status(500).json({ error: 'Upload failed. Please try again.' })
  }
})

// Record a completed print
app.post('/api/print/record', (req, res) => {
  const { sessionId, filePath, source } = req.body
  const printNumber = db.recordPrint({ sessionId, filePath, source })
  res.json({ success: true, printNumber })
})

// Cleanup session
app.post('/api/session/clear', (req, res) => {
  const { sessionId } = req.body
  if (sessionId) sessionManager.expire(sessionId)
  res.json({ success: true })
})

// Stats (admin)
app.get('/api/admin/stats', (req, res) => {
  res.json({
    ...db.getStats(),
    ...uploadService.getDiskStats(),
    activeSessions: sessionManager.sessions?.size ?? 0,
  })
})

// Disk stats (admin)
app.get('/api/admin/disk', (req, res) => {
  res.json(uploadService.getDiskStats())
})

// Reset counters (admin)
app.post('/api/admin/reset-counters', (req, res) => {
  db.resetCounters()
  res.json({ success: true })
})

// Manual cleanup (admin)
app.post('/api/admin/cleanup', (req, res) => {
  uploadService.cleanupOldUploads()
  res.json({ success: true, stats: uploadService.getDiskStats() })
})

// ─── License endpoints ────────────────────────────────────────────────────────

// Check license status
app.get('/api/license/status', (req, res) => {
  res.json(licenseService.checkLicense())
})

// Activate with a key
app.post('/api/license/activate', (req, res) => {
  const { key } = req.body
  if (!key) return res.status(400).json({ success: false, error: 'No key provided' })
  const result = licenseService.activate(key)
  res.json(result)
})

// Get machine ID (shown to user so they can share with Kria Tech for key generation)
app.get('/api/license/machineId', (req, res) => {
  res.json({ machineId: licenseService.getMachineId() })
})

// Deactivate (admin only — used to revoke)
app.post('/api/license/deactivate', (req, res) => {
  licenseService.deleteLicense()
  res.json({ success: true })
})

// ─── Settings endpoints ───────────────────────────────────────────────────────

// Get all settings
app.get('/api/settings', (req, res) => {
  res.json(settingsService.get())
})

// Update settings (partial update OK)
app.post('/api/settings', (req, res) => {
  const result = settingsService.update(req.body)
  if (result.error) return res.status(400).json({ error: result.error })
  res.json({ success: true, settings: result.settings })
})

// ── Custom print sizes ──────────────────────────────────────────────────────

// Get all custom sizes
app.get('/api/custom-sizes', (req, res) => {
  const s = settingsService.get()
  res.json(s.customPrintSizes || [])
})

// Add a custom size
app.post('/api/custom-sizes', (req, res) => {
  const result = settingsService.addCustomSize(req.body)
  if (result.error) return res.status(400).json({ error: result.error })
  res.json({ success: true, size: result.size })
})

// Delete a custom size
app.delete('/api/custom-sizes/:id', (req, res) => {
  const result = settingsService.removeCustomSize(req.params.id)
  if (result.error) return res.status(404).json({ error: result.error })
  res.json({ success: true })
})

// ── Admin branding assets (welcome background, WiFi QR) ─────────────────────

const assetStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, settingsService.ASSETS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg'
    const name = req.params.type === 'wifi-qr' ? `wifi-qr${ext}` : `welcome-bg${ext}`
    cb(null, name)
  },
})

const assetUpload = multer({
  storage: assetStorage,
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
    if (allowed.includes(file.mimetype)) cb(null, true)
    else cb(new Error('Only JPEG, PNG, and WebP images are allowed'), false)
  },
  limits: { fileSize: 15 * 1024 * 1024 },
})

app.post('/api/admin/assets/:type', assetUpload.single('image'), (req, res) => {
  const { type } = req.params
  if (!['welcome', 'wifi-qr'].includes(type))
    return res.status(400).json({ error: 'Invalid asset type' })
  if (!req.file)
    return res.status(400).json({ error: 'No image file received' })

  const key = type === 'wifi-qr' ? 'wifiQr' : 'welcomeBackground'
  const result = settingsService.setAsset(key, req.file.filename)
  res.json({ success: true, settings: result.settings, url: `/assets/${req.file.filename}` })
})

app.delete('/api/admin/assets/:type', (req, res) => {
  const { type } = req.params
  if (!['welcome', 'wifi-qr'].includes(type))
    return res.status(400).json({ error: 'Invalid asset type' })
  const key = type === 'wifi-qr' ? 'wifiQr' : 'welcomeBackground'
  const result = settingsService.clearAsset(key)
  if (result.error) return res.status(400).json({ error: result.error })
  res.json({ success: true, settings: result.settings })
})

// ─── Error Handler ────────────────────────────────────────────────────────────

app.use((err, req, res, next) => {
  console.error('[Server Error]', err.message)
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File too large. Max 30MB.' })
  }
  res.status(500).json({ error: err.message || 'Internal server error' })
})

// ─── Start ────────────────────────────────────────────────────────────────────

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Server] PhotoBooth server running on port ${PORT}`)
  console.log(`[Server] Local IP: ${getLocalIp()}`)
  console.log(`[Server] Upload directory: ${UPLOAD_DIR}`)
})

server.on('error', (err) => {
  console.error('[Server] Failed to start:', err.message)
})

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getLocalIp() {
  const nets = os.networkInterfaces()
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address
      }
    }
  }
  return 'localhost'
}

function getMobileUploadPage(sessionId) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>PhotoBooth — Upload Your Photo</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    :root {
      --bg: #05050A;
      --surface: #0F0F18;
      --gold: #C8A96E;
      --gold-light: #E8C98E;
      --white: #F2EDE6;
      --muted: #888490;
      --success: #4CAF7D;
      --danger: #E05252;
    }
    body {
      background: var(--bg);
      color: var(--white);
      font-family: -apple-system, 'Helvetica Neue', sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .logo {
      font-size: 12px;
      letter-spacing: 0.3em;
      text-transform: uppercase;
      color: var(--gold);
      margin-bottom: 40px;
      opacity: 0.8;
    }
    .title {
      font-size: 28px;
      font-weight: 700;
      text-align: center;
      margin-bottom: 8px;
      letter-spacing: -0.02em;
    }
    .subtitle {
      font-size: 15px;
      color: var(--muted);
      text-align: center;
      margin-bottom: 40px;
      line-height: 1.5;
    }
    .upload-zone {
      width: 100%;
      max-width: 340px;
      background: var(--surface);
      border: 1px solid #1A1A28;
      border-radius: 16px;
      padding: 32px 24px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
    }
    .preview-grid {
      width: 100%;
      display: none;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      max-height: 220px;
      overflow-y: auto;
    }
    .preview-grid.has-images { display: grid; }
    .preview-thumb {
      aspect-ratio: 1;
      border-radius: 6px;
      overflow: hidden;
      background: #0C0C14;
    }
    .preview-thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .icon-area {
      color: var(--gold);
      margin-bottom: 8px;
    }
    .choose-btn {
      width: 100%;
      padding: 16px;
      background: transparent;
      border: 1.5px solid var(--gold);
      border-radius: 12px;
      color: var(--gold);
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      letter-spacing: 0.02em;
    }
    .choose-btn:active { background: rgba(200,169,110,0.1); }
    .send-btn {
      width: 100%;
      padding: 18px;
      background: var(--gold);
      border: none;
      border-radius: 12px;
      color: #05050A;
      font-size: 17px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s;
      display: none;
      letter-spacing: 0.02em;
    }
    .send-btn.visible { display: block; }
    .send-btn:active { background: var(--gold-light); transform: scale(0.98); }
    .send-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    #file-input { display: none; }
    .status {
      text-align: center;
      font-size: 14px;
      padding: 12px 20px;
      border-radius: 10px;
      display: none;
      width: 100%;
    }
    .status.success { display: block; background: rgba(76,175,125,0.15); color: var(--success); border: 1px solid rgba(76,175,125,0.3); }
    .status.error { display: block; background: rgba(224,82,82,0.15); color: var(--danger); border: 1px solid rgba(224,82,82,0.3); }
    .progress-bar {
      width: 100%;
      height: 4px;
      background: #1A1A28;
      border-radius: 2px;
      overflow: hidden;
      display: none;
    }
    .progress-bar.active { display: block; }
    .progress-fill {
      height: 100%;
      background: var(--gold);
      border-radius: 2px;
      width: 0%;
      transition: width 0.3s ease;
    }
    .hint {
      font-size: 12px;
      color: var(--muted);
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="logo">✦ Kria Tech PhotoBooth</div>
  <h1 class="title">Upload Your Photos</h1>
  <p class="subtitle">Select one or more photos from your gallery.<br>They will appear on the kiosk instantly.</p>

  <div class="upload-zone">
    <div class="preview-grid" id="preview-grid"></div>

    <div class="icon-area" id="icon-area">
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="48" height="48" rx="12" fill="rgba(200,169,110,0.1)"/>
        <path d="M24 16v12M18 22l6-6 6 6" stroke="#C8A96E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M16 32h16" stroke="#C8A96E" stroke-width="2" stroke-linecap="round"/>
      </svg>
    </div>

    <input type="file" id="file-input" accept="image/jpeg,image/jpg,image/png,image/webp,image/heic" multiple>

    <button class="choose-btn" id="choose-btn" onclick="document.getElementById('file-input').click()">
      📷 Choose from Gallery
    </button>

    <div class="progress-bar" id="progress-bar">
      <div class="progress-fill" id="progress-fill"></div>
    </div>

    <button class="send-btn" id="send-btn" onclick="uploadPhotos()">
      Send to Kiosk ✦
    </button>

    <button class="send-btn" id="add-more-btn" onclick="resetForMore()" style="display:none;background:transparent;border:1.5px solid var(--gold);color:var(--gold);">
      Add More Photos
    </button>

    <div class="status" id="status"></div>
    <p class="hint" id="hint">JPEG, PNG or WebP · Max 30MB each · Up to 10 photos</p>
  </div>

  <script>
    const sessionId = '${sessionId}'
    const MAX_PHOTOS = 10
    let selectedFiles = []
    let totalUploaded = 0

    document.getElementById('file-input').addEventListener('change', function(e) {
      const files = Array.from(e.target.files || [])
      if (!files.length) return
      selectedFiles = files.slice(0, MAX_PHOTOS)
      renderPreviews()
      document.getElementById('icon-area').style.display = 'none'
      document.getElementById('send-btn').classList.add('visible')
      document.getElementById('choose-btn').textContent = selectedFiles.length > 1 ? 'Change Photos' : 'Change Photo'
      document.getElementById('hint').textContent = selectedFiles.length + ' photo' + (selectedFiles.length > 1 ? 's' : '') + ' selected'
    })

    function renderPreviews() {
      const grid = document.getElementById('preview-grid')
      grid.innerHTML = ''
      if (!selectedFiles.length) {
        grid.classList.remove('has-images')
        return
      }
      grid.classList.add('has-images')
      selectedFiles.forEach(file => {
        const div = document.createElement('div')
        div.className = 'preview-thumb'
        const img = document.createElement('img')
        img.alt = file.name
        const reader = new FileReader()
        reader.onload = (ev) => { img.src = ev.target.result }
        reader.readAsDataURL(file)
        div.appendChild(img)
        grid.appendChild(div)
      })
    }

    function resetForMore() {
      selectedFiles = []
      document.getElementById('file-input').value = ''
      document.getElementById('preview-grid').innerHTML = ''
      document.getElementById('preview-grid').classList.remove('has-images')
      document.getElementById('icon-area').style.display = 'block'
      document.getElementById('send-btn').classList.remove('visible')
      document.getElementById('send-btn').disabled = false
      document.getElementById('send-btn').textContent = 'Send to Kiosk ✦'
      document.getElementById('add-more-btn').style.display = 'none'
      document.getElementById('choose-btn').style.display = 'block'
      document.getElementById('choose-btn').textContent = '📷 Choose from Gallery'
      document.getElementById('status').className = 'status'
      document.getElementById('progress-bar').classList.remove('active')
      document.getElementById('hint').textContent = totalUploaded + ' sent · add up to ' + (MAX_PHOTOS - totalUploaded) + ' more'
    }

    async function uploadPhotos() {
      if (!selectedFiles.length) return

      const sendBtn = document.getElementById('send-btn')
      const status = document.getElementById('status')
      const progressBar = document.getElementById('progress-bar')
      const progressFill = document.getElementById('progress-fill')

      sendBtn.disabled = true
      status.className = 'status'
      progressBar.classList.add('active')

      let uploaded = 0
      const total = selectedFiles.length

      try {
        for (let i = 0; i < selectedFiles.length; i++) {
          sendBtn.textContent = 'Uploading ' + (i + 1) + ' of ' + total + '…'
          progressFill.style.width = Math.round((i / total) * 90) + '%'

          const formData = new FormData()
          formData.append('photo', selectedFiles[i])

          const response = await fetch('/api/upload/' + sessionId, {
            method: 'POST',
            body: formData,
          })

          const data = await response.json()
          if (!response.ok || !data.success) {
            throw new Error(data.error || 'Upload failed for photo ' + (i + 1))
          }
          uploaded++
          totalUploaded++
        }

        progressFill.style.width = '100%'
        status.className = 'status success'
        status.textContent = '✓ ' + uploaded + ' photo' + (uploaded > 1 ? 's' : '') + ' sent! Look at the kiosk screen.'
        sendBtn.textContent = '✓ Sent!'
        document.getElementById('choose-btn').style.display = 'none'

        if (totalUploaded < MAX_PHOTOS) {
          document.getElementById('add-more-btn').style.display = 'block'
        }
      } catch (err) {
        status.className = 'status error'
        status.textContent = '✗ ' + (err.message || 'Upload failed. Try again.')
        sendBtn.disabled = false
        sendBtn.textContent = uploaded > 0 ? 'Retry Remaining' : 'Retry Upload'
        if (uploaded > 0) selectedFiles = selectedFiles.slice(uploaded)
        progressBar.classList.remove('active')
      }
    }
  </script>
</body>
</html>`
}

function getExpiredPage() {
  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Session Expired</title>
<style>body{background:#05050A;color:#F2EDE6;font-family:-apple-system,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:24px;}
h1{font-size:24px;margin-bottom:12px;}p{color:#888490;font-size:15px;}</style>
</head><body><h1>Session Expired</h1><p>Please scan the QR code on the kiosk again to start a new session.</p></body></html>`
}

module.exports = { server, wss }
