'use strict'
const fs   = require('fs')
const path = require('path')
const os   = require('os')
const crypto = require('crypto')

const DATA_DIR      = path.join(os.homedir(), 'PhotoBoothData')
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json')

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })

const ASSETS_DIR = path.join(DATA_DIR, 'assets')
if (!fs.existsSync(ASSETS_DIR)) fs.mkdirSync(ASSETS_DIR, { recursive: true })

const DEFAULTS = {
  enableUpload:      true,
  enableCapture:     true,
  customPrintSizes:  [],   // array of custom size objects
  welcomeBackground: null,  // filename in assets dir
  wifiQr:            null,  // filename in assets dir
  inactivityEnabled:        true,
  inactivityTimeoutSeconds: 120,  // idle time before session resets
  inactivityWarningSeconds: 15,   // show "Still there?" this many seconds before reset
}

function load() {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return { ...DEFAULTS }
    const parsed = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'))
    const customPrintSizes = (parsed.customPrintSizes || []).map(s => ({
      ...s,
      paperW: 4,
      paperH: 6,
    }))
    return { ...DEFAULTS, ...parsed, customPrintSizes }
  } catch { return { ...DEFAULTS } }
}

function save(settings) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8')
}

function get()          { return load() }

function update(partial) {
  const current = load()
  const next    = { ...current, ...partial }
  if (!next.enableUpload && !next.enableCapture)
    return { error: 'At least one option (Upload or Capture) must be enabled.' }

  if ('inactivityTimeoutSeconds' in partial) {
    const t = parseInt(partial.inactivityTimeoutSeconds, 10)
    if (!t || t < 30 || t > 600)
      return { error: 'Idle timeout must be between 30 and 600 seconds.' }
    next.inactivityTimeoutSeconds = t
  }
  if ('inactivityWarningSeconds' in partial) {
    const w = parseInt(partial.inactivityWarningSeconds, 10)
    if (!w || w < 5 || w > 120)
      return { error: 'Warning time must be between 5 and 120 seconds.' }
    next.inactivityWarningSeconds = w
  }
  if (next.inactivityWarningSeconds >= next.inactivityTimeoutSeconds)
    return { error: 'Warning time must be less than the idle timeout.' }

  save(next)
  return { settings: next }
}

/**
 * Add a custom print size.
 * @param {{ name?, shape, widthIn?, heightIn?, radiusIn? }} raw
 * @returns {{ size?, error? }}
 */
function addCustomSize(raw) {
  const shape = (raw.shape || '').toLowerCase()
  if (!['rectangle', 'circle'].includes(shape))
    return { error: 'shape must be "rectangle" or "circle"' }

  let size
  if (shape === 'circle') {
    const r = parseFloat(raw.radiusIn)
    if (!r || r <= 0 || r > 3)
      return { error: 'Radius must be between 0 and 3 inches' }
    const diameter = +(r * 2).toFixed(2)
    size = {
      id:       'cust_' + crypto.randomBytes(4).toString('hex'),
      shape:    'circle',
      name:     raw.name?.trim() || `Circle ⌀${diameter}"`,
      radiusIn: +r.toFixed(2),
      paperW:   4,
      paperH:   6,
      createdAt: new Date().toISOString(),
    }
  } else {
    const w = parseFloat(raw.widthIn)
    const h = parseFloat(raw.heightIn)
    if (!w || w <= 0 || w > 10) return { error: 'Width must be between 0 and 10 inches' }
    if (!h || h <= 0 || h > 10) return { error: 'Height must be between 0 and 10 inches' }
    size = {
      id:      'cust_' + crypto.randomBytes(4).toString('hex'),
      shape:   'rectangle',
      name:    raw.name?.trim() || `${+w.toFixed(1)} × ${+h.toFixed(1)}"`,
      widthIn:  +w.toFixed(2),
      heightIn: +h.toFixed(2),
      paperW:   4,
      paperH:   6,
      createdAt: new Date().toISOString(),
    }
  }

  const current = load()
  current.customPrintSizes.push(size)
  save(current)
  return { size }
}

/**
 * Remove a custom print size by ID.
 */
function removeCustomSize(id) {
  const current = load()
  const before  = current.customPrintSizes.length
  current.customPrintSizes = current.customPrintSizes.filter(s => s.id !== id)
  if (current.customPrintSizes.length === before)
    return { error: 'Size not found' }
  save(current)
  return { success: true }
}

function setAsset(key, filename) {
  const allowed = ['welcomeBackground', 'wifiQr']
  if (!allowed.includes(key)) return { error: 'Invalid asset key' }
  const current = load()
  current[key] = filename
  save(current)
  return { settings: current }
}

function clearAsset(key) {
  const allowed = ['welcomeBackground', 'wifiQr']
  if (!allowed.includes(key)) return { error: 'Invalid asset key' }
  const current = load()
  const filename = current[key]
  if (filename) {
    const filePath = path.join(ASSETS_DIR, filename)
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
  }
  current[key] = null
  save(current)
  return { settings: current }
}

module.exports = {
  get, update, addCustomSize, removeCustomSize,
  ASSETS_DIR, setAsset, clearAsset,
}
