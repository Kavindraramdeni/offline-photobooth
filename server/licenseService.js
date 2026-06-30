'use strict'
const crypto       = require('crypto')
const fs           = require('fs')
const path         = require('path')
const os           = require('os')
const { execSync } = require('child_process')

// ── Secret — must match tools/generate-key.js ────────────────────────────────
// Change this to your own private string before distributing the app.
const LICENSE_SECRET = 'KRIA-TECH-PHOTOBOOTH-2024-SECRET'

const DATA_DIR     = path.join(os.homedir(), 'PhotoBoothData')
const LICENSE_FILE = path.join(DATA_DIR, 'license.json')

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })

// ── Machine ID ────────────────────────────────────────────────────────────────

function getMachineId() {
  try {
    if (process.platform === 'win32') {
      const raw = execSync(
        "powershell -NoProfile -Command \"(Get-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Cryptography' -Name MachineGuid).MachineGuid\"",
        { timeout: 5000 }
      ).toString().trim()
      if (raw && raw.length > 8) {
        return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32).toUpperCase()
      }
    }
  } catch (e) {
    console.warn('[License] Registry read failed, using file fallback:', e.message)
  }
  // Non-Windows fallback: persist a UUID in a local file
  const idFile = path.join(DATA_DIR, 'machine.id')
  if (fs.existsSync(idFile)) {
    const stored = fs.readFileSync(idFile, 'utf8').trim()
    if (stored.length >= 16) return stored
  }
  const newId = crypto.randomBytes(16).toString('hex').toUpperCase()
  fs.writeFileSync(idFile, newId, 'utf8')
  return newId
}

// ── Key logic ─────────────────────────────────────────────────────────────────

function generateKey(machineId) {
  return crypto
    .createHmac('sha256', LICENSE_SECRET)
    .update(machineId.trim().toUpperCase())
    .digest('hex')
    .slice(0, 32)
    .toUpperCase()
    .match(/.{1,8}/g)
    .join('-')
}

function verifyKey(machineId, licenseKey) {
  const clean    = licenseKey.replace(/-/g, '').toUpperCase()
  const expected = crypto
    .createHmac('sha256', LICENSE_SECRET)
    .update(machineId.trim().toUpperCase())
    .digest('hex')
    .slice(0, 32)
    .toUpperCase()
  return clean === expected
}

// ── Persistence ───────────────────────────────────────────────────────────────

function loadLicense() {
  try {
    if (!fs.existsSync(LICENSE_FILE)) return null
    return JSON.parse(fs.readFileSync(LICENSE_FILE, 'utf8'))
  } catch { return null }
}

function saveLicense(data) {
  fs.writeFileSync(LICENSE_FILE, JSON.stringify(data, null, 2), 'utf8')
}

// ── Public API ────────────────────────────────────────────────────────────────

function checkLicense() {
  const machineId = getMachineId()
  const stored    = loadLicense()
  if (!stored || !stored.key) return { valid: false, machineId }
  const valid = verifyKey(machineId, stored.key)
  return { valid, machineId, activatedAt: stored.activatedAt || null, key: stored.key }
}

function activate(key) {
  const machineId = getMachineId()
  if (!key || key.trim().length < 10) return { success: false, error: 'License key too short.' }
  if (!verifyKey(machineId, key)) {
    return { success: false, error: 'Invalid key for this machine. Contact Kria Tech with your Machine ID.' }
  }
  saveLicense({ key, machineId, activatedAt: new Date().toISOString() })
  return { success: true, activatedAt: new Date().toISOString() }
}

function revoke() {
  try { fs.unlinkSync(LICENSE_FILE) } catch {}
}

module.exports = { checkLicense, activate, revoke, getMachineId, generateKey }
