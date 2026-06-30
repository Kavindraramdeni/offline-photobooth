'use strict'
const { v4: uuidv4 } = require('uuid')

const MAX_IMAGES_PER_SESSION = 10

class SessionManager {
  constructor() {
    this.sessions = new Map()
    this.SESSION_TTL_MS = 5 * 60 * 1000 // 5 minutes max session life
  }

  /**
   * Create a new upload session
   * @returns {string} sessionId
   */
  create() {
    const sessionId = uuidv4()
    this.sessions.set(sessionId, {
      id: sessionId,
      status: 'active',
      createdAt: Date.now(),
      images: [],
    })

    setTimeout(() => this.expire(sessionId), this.SESSION_TTL_MS)

    return sessionId
  }

  /**
   * Get session info
   */
  get(sessionId) {
    return this.sessions.get(sessionId) || null
  }

  /**
   * Append an uploaded image to the session
   * @returns {{ ok: boolean, reason?: string, imageIndex?: number }}
   */
  addImage(sessionId, imagePath, fileUrl) {
    const session = this.sessions.get(sessionId)
    if (!session) return { ok: false, reason: 'Session not found' }
    if (session.images.length >= MAX_IMAGES_PER_SESSION) {
      return { ok: false, reason: `Maximum ${MAX_IMAGES_PER_SESSION} photos per session` }
    }

    session.images.push({
      path: imagePath,
      fileUrl,
      uploadedAt: Date.now(),
    })
    session.status = 'active'
    return { ok: true, imageIndex: session.images.length - 1 }
  }

  /**
   * Expire/delete a session
   */
  expire(sessionId) {
    this.sessions.delete(sessionId)
  }

  /**
   * Check if session is valid for uploads
   */
  isValid(sessionId) {
    const session = this.sessions.get(sessionId)
    return !!session && session.status === 'active'
  }

  /**
   * Clean all sessions (e.g., on kiosk reset)
   */
  clearAll() {
    this.sessions.clear()
  }
}

module.exports = new SessionManager()
