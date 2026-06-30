/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║   KRIA TECH — PhotoBooth License Key Generator              ║
 * ║   Run this on YOUR machine only. Keep it private.           ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * Usage:
 *   node tools/generate-key.js <MACHINE-ID>
 *
 * Example:
 *   node tools/generate-key.js A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4
 *
 * How to get a customer's Machine ID:
 *   - They install and open the app
 *   - The Activation screen shows their Machine ID
 *   - They copy it and send it to you (WhatsApp / email)
 *   - You run this script and send them back the License Key
 *
 * The key only works on that specific machine.
 * No internet required on either end.
 */

const crypto = require('crypto')

// ── Must match server/licenseService.js ──────────────────────────
const LICENSE_SECRET = 'KRIA-TECH-PHOTOBOOTH-2024-SECRET'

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

// ── CLI ───────────────────────────────────────────────────────────
const machineId = process.argv[2]

if (!machineId) {
  console.log('')
  console.log('  ✦ Kria Tech — License Key Generator')
  console.log('')
  console.log('  Usage:  node tools/generate-key.js <MACHINE-ID>')
  console.log('')
  console.log('  Example:')
  console.log('    node tools/generate-key.js A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4')
  console.log('')
  process.exit(1)
}

const key = generateKey(machineId)

console.log('')
console.log('  ✦ Kria Tech PhotoBooth — License Key')
console.log('  ─────────────────────────────────────────────')
console.log(`  Machine ID : ${machineId.toUpperCase()}`)
console.log(`  License Key: ${key}`)
console.log('  ─────────────────────────────────────────────')
console.log('  Send this key to the customer.')
console.log('  It will only work on their specific machine.')
console.log('')
