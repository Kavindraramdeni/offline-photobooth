'use strict'
/**
 * database.js — Simple JSON file-based persistent store
 *
 * Stores print history, session logs, and counters across reboots.
 * No external dependencies — just Node.js fs module.
 *
 * File location: ~/PhotoBoothData/db.json
 *
 * To upgrade to SQLite later:
 *   npm install better-sqlite3
 *   Replace the read/write functions below with SQL queries.
 */

const fs   = require('fs')
const path = require('path')
const os   = require('os')

const DATA_DIR = path.join(os.homedir(), 'PhotoBoothData')
const DB_FILE  = path.join(DATA_DIR, 'db.json')

// ─── Schema ───────────────────────────────────────────────────────────────────
const DEFAULT_DB = {
  version: 1,
  stats: {
    totalPrints:   0,
    totalSessions: 0,
    lastReset:     null,
  },
  printHistory: [],   // last 200 print records
  sessionLog:   [],   // last 100 session records
}

// ─── Initialise ───────────────────────────────────────────────────────────────
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
  if (!fs.existsSync(DB_FILE)) {
    writeDB(DEFAULT_DB)
    console.log(`[DB] Initialised new database at ${DB_FILE}`)
  }
}

// ─── Read / Write ─────────────────────────────────────────────────────────────
function readDB() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8')
    return JSON.parse(raw)
  } catch (e) {
    console.error('[DB] Read error, resetting:', e.message)
    writeDB(DEFAULT_DB)
    return { ...DEFAULT_DB }
  }
}

function writeDB(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8')
  } catch (e) {
    console.error('[DB] Write error:', e.message)
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/** Record a completed print */
function recordPrint({ sessionId, filePath, source }) {
  const db = readDB()
  db.stats.totalPrints += 1
  db.printHistory.unshift({
    id:        db.stats.totalPrints,
    sessionId: sessionId || 'unknown',
    filePath:  filePath  || '',
    source:    source    || 'unknown',   // 'upload' | 'capture'
    timestamp: new Date().toISOString(),
  })
  // Keep only last 200
  if (db.printHistory.length > 200) db.printHistory = db.printHistory.slice(0, 200)
  writeDB(db)
  return db.stats.totalPrints
}

/** Record a session start */
function recordSession({ sessionId, source }) {
  const db = readDB()
  db.stats.totalSessions += 1
  db.sessionLog.unshift({
    id:        db.stats.totalSessions,
    sessionId: sessionId || 'unknown',
    source:    source    || 'unknown',
    startedAt: new Date().toISOString(),
  })
  if (db.sessionLog.length > 100) db.sessionLog = db.sessionLog.slice(0, 100)
  writeDB(db)
}

/** Get stats summary */
function getStats() {
  const db = readDB()
  return {
    ...db.stats,
    recentPrints:   db.printHistory.slice(0, 10),
    recentSessions: db.sessionLog.slice(0, 10),
    dbFile:         DB_FILE,
  }
}

/** Reset all counters (but keep history) */
function resetCounters() {
  const db = readDB()
  db.stats.totalPrints   = 0
  db.stats.totalSessions = 0
  db.stats.lastReset     = new Date().toISOString()
  writeDB(db)
}

/** Full wipe */
function clearAll() {
  writeDB({ ...DEFAULT_DB, stats: { ...DEFAULT_DB.stats, lastReset: new Date().toISOString() } })
}

// ─── Init on require ──────────────────────────────────────────────────────────
ensureDataDir()

module.exports = { recordPrint, recordSession, getStats, resetCounters, clearAll, DB_FILE }
