const WS_URL = 'ws://localhost:3001'

let socket = null
let reconnectTimer = null
let sessionId = null
let onUploadComplete = null
let onConnectionChange = null

/**
 * Connect to the kiosk WebSocket server and subscribe to a session.
 *
 * @param {string} sid - Session ID to subscribe to
 * @param {Function} onComplete - Called with upload WebSocket message when a photo arrives
 * @param {Function} onConnChange - Called with (connected: boolean)
 */
export function connectAndSubscribe(sid, onComplete, onConnChange) {
  sessionId = sid
  onUploadComplete = onComplete
  onConnectionChange = onConnChange

  connect()
}

function connect() {
  if (socket && socket.readyState === WebSocket.OPEN) {
    subscribe()
    return
  }

  if (socket) {
    socket.onclose = null
    socket.close()
    socket = null
  }

  try {
    socket = new WebSocket(WS_URL)
  } catch (e) {
    console.error('[WS] Connection error:', e)
    scheduleReconnect()
    return
  }

  socket.onopen = () => {
    console.log('[WS] Connected')
    clearTimeout(reconnectTimer)
    onConnectionChange?.(true)
    subscribe()
  }

  socket.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data)
      handleMessage(msg)
    } catch (e) {
      console.error('[WS] Parse error:', e)
    }
  }

  socket.onerror = (e) => {
    console.error('[WS] Error:', e)
  }

  socket.onclose = () => {
    console.log('[WS] Disconnected')
    onConnectionChange?.(false)
    scheduleReconnect()
  }
}

function subscribe() {
  if (!sessionId || !socket || socket.readyState !== WebSocket.OPEN) return
  socket.send(JSON.stringify({ type: 'subscribe', sessionId }))
  console.log(`[WS] Subscribed to session: ${sessionId}`)
}

function handleMessage(msg) {
  if (!msg?.type) return

  if (msg.type === 'upload_complete') {
    if (!sessionId || msg.sessionId === sessionId) {
      console.log('[WS] Upload received for session:', msg.sessionId, `(${msg.imageCount ?? 1} total)`)
      onUploadComplete?.(msg)
    }
  }
}

function scheduleReconnect() {
  clearTimeout(reconnectTimer)
  reconnectTimer = setTimeout(() => {
    if (sessionId) connect() // Only reconnect if there's an active session
  }, 2000)
}

/**
 * Disconnect WebSocket and cancel reconnect.
 */
export function disconnect() {
  sessionId = null
  onUploadComplete = null
  onConnectionChange = null
  clearTimeout(reconnectTimer)

  if (socket) {
    socket.onclose = null // Prevent reconnect loop
    socket.close()
    socket = null
  }
}
