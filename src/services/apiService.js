const BASE_URL = 'http://localhost:3001'

/**
 * Create a new upload session.
 * Returns: { sessionId, qrCodeDataUrl, uploadUrl }
 */
export async function createSession() {
  const res = await fetch(`${BASE_URL}/api/session/create`, { method: 'POST' })
  if (!res.ok) throw new Error('Failed to create session')
  return res.json()
}

/**
 * Clear a session on the server.
 */
export async function clearSession(sessionId) {
  if (!sessionId) return
  try {
    await fetch(`${BASE_URL}/api/session/clear`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
  } catch (_) {
    // Non-critical, ignore
  }
}

/**
 * Get server network info (IP + port).
 */
export async function getServerInfo() {
  const res = await fetch(`${BASE_URL}/api/info`)
  if (!res.ok) throw new Error('Server unreachable')
  return res.json()
}

/**
 * Health check.
 */
export async function healthCheck() {
  try {
    const res = await fetch(`${BASE_URL}/api/health`, { signal: AbortSignal.timeout(2000) })
    return res.ok
  } catch {
    return false
  }
}
