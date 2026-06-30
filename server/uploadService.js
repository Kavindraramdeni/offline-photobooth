'use strict'
const fs = require('fs')
const path = require('path')
const os = require('os')

const UPLOAD_DIR = path.join(os.tmpdir(), 'photobooth-uploads')
const MAX_AGE_MS = 10 * 60 * 1000 // 10 minutes

/**
 * Ensure the upload directory exists and is writable.
 */
function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true })
    console.log(`[UploadService] Created upload dir: ${UPLOAD_DIR}`)
  }
  // Verify writeable
  try {
    const testFile = path.join(UPLOAD_DIR, '.write_test')
    fs.writeFileSync(testFile, '')
    fs.unlinkSync(testFile)
  } catch (e) {
    throw new Error(`Upload directory is not writable: ${UPLOAD_DIR}`)
  }
}

/**
 * Validate a just-uploaded file.
 * Returns { valid: bool, reason?: string }
 */
function validateUpload(filePath, mimetype, size) {
  const ALLOWED_MIMETYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic']
  const MAX_FILE_SIZE = 30 * 1024 * 1024 // 30 MB
  const MIN_FILE_SIZE = 10 * 1024        // 10 KB (reject empty/corrupt)

  if (!ALLOWED_MIMETYPES.includes(mimetype)) {
    return { valid: false, reason: `Unsupported file type: ${mimetype}` }
  }

  if (size > MAX_FILE_SIZE) {
    return { valid: false, reason: `File too large (${Math.round(size / 1024 / 1024)}MB). Max 30MB.` }
  }

  if (size < MIN_FILE_SIZE) {
    return { valid: false, reason: 'File appears to be empty or corrupt.' }
  }

  if (!fs.existsSync(filePath)) {
    return { valid: false, reason: 'File not found after upload.' }
  }

  // Basic magic-byte check: JPEG starts with FF D8, PNG with 89 50 4E 47
  const header = Buffer.alloc(8)
  const fd = fs.openSync(filePath, 'r')
  fs.readSync(fd, header, 0, 8, 0)
  fs.closeSync(fd)

  const isJpeg = header[0] === 0xFF && header[1] === 0xD8
  const isPng  = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4E && header[3] === 0x47
  const isWebp = header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46

  if (!isJpeg && !isPng && !isWebp) {
    // HEIC starts differently — allow if mimetype claims it
    if (!mimetype.includes('heic')) {
      console.warn(`[UploadService] Magic byte mismatch for ${path.basename(filePath)}`)
      // Don't reject — be lenient for valid but unusual encodings
    }
  }

  return { valid: true }
}

/**
 * Clean up old upload files to prevent disk fill.
 * Deletes files older than MAX_AGE_MS.
 */
function cleanupOldUploads() {
  try {
    const now = Date.now()
    const files = fs.readdirSync(UPLOAD_DIR)
    let deleted = 0

    for (const file of files) {
      if (file.startsWith('.')) continue
      const filePath = path.join(UPLOAD_DIR, file)
      const stat = fs.statSync(filePath)
      if (now - stat.mtimeMs > MAX_AGE_MS) {
        fs.unlinkSync(filePath)
        deleted++
      }
    }

    if (deleted > 0) {
      console.log(`[UploadService] Cleaned up ${deleted} old upload(s)`)
    }
  } catch (e) {
    console.error('[UploadService] Cleanup error:', e.message)
  }
}

/**
 * Delete a specific upload file.
 */
function deleteUpload(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
    }
  } catch (e) {
    console.warn('[UploadService] Could not delete file:', e.message)
  }
}

/**
 * Get disk usage stats for the upload directory.
 */
function getDiskStats() {
  try {
    const files = fs.readdirSync(UPLOAD_DIR).filter(f => !f.startsWith('.'))
    const totalBytes = files.reduce((sum, f) => {
      try { return sum + fs.statSync(path.join(UPLOAD_DIR, f)).size }
      catch { return sum }
    }, 0)
    return {
      fileCount: files.length,
      totalSizeMB: (totalBytes / 1024 / 1024).toFixed(2),
      directory: UPLOAD_DIR,
    }
  } catch {
    return { fileCount: 0, totalSizeMB: '0.00', directory: UPLOAD_DIR }
  }
}

// Run cleanup every 5 minutes
const CLEANUP_INTERVAL = setInterval(cleanupOldUploads, 5 * 60 * 1000)
// Allow process to exit even if this interval is active
if (CLEANUP_INTERVAL.unref) CLEANUP_INTERVAL.unref()

module.exports = {
  UPLOAD_DIR,
  ensureUploadDir,
  validateUpload,
  cleanupOldUploads,
  deleteUpload,
  getDiskStats,
}
