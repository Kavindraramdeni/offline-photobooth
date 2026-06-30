import React, { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const SECRET_TAPS  = 5
const TAP_WINDOW   = 3000
const ADMIN_PIN    = '1234'

export default function AdminPanel({ onForceReset, sessionId, settings = {}, onSettingsChange }) {
  const [tapCount,    setTapCount]    = useState(0)
  const [showPanel,   setShowPanel]   = useState(false)
  const [pinInput,    setPinInput]    = useState('')
  const [pinError,    setPinError]    = useState(false)
  const [authed,      setAuthed]      = useState(false)

  const tapTimerRef  = useRef(null)
  const tapCountRef  = useRef(0)

  // ── Secret corner tap ────────────────────────────────────────────
  const handleCornerTap = useCallback((e) => {
    e.stopPropagation()
    tapCountRef.current += 1
    setTapCount(tapCountRef.current)
    clearTimeout(tapTimerRef.current)
    tapTimerRef.current = setTimeout(() => { tapCountRef.current = 0; setTapCount(0) }, TAP_WINDOW)
    if (tapCountRef.current >= SECRET_TAPS) {
      tapCountRef.current = 0; setTapCount(0)
      clearTimeout(tapTimerRef.current)
      setShowPanel(true)
    }
  }, [])

  const handleClose = () => { setShowPanel(false); setAuthed(false); setPinInput(''); setPinError(false) }

  // ── PIN ───────────────────────────────────────────────────────────
  const handlePinKey = (digit) => {
    if (pinInput.length >= 4) return
    const next = pinInput + digit
    setPinInput(next)
    if (next.length === 4) {
      if (next === ADMIN_PIN) { setAuthed(true); setPinError(false) }
      else { setPinError(true); setTimeout(() => { setPinInput(''); setPinError(false) }, 800) }
    }
  }

  return (
    <>
      {/* Invisible tap zone — top-right corner */}
      <div
        onClick={handleCornerTap} onTouchEnd={handleCornerTap}
        style={{ position:'fixed', top:0, right:0, width:80, height:80, zIndex:8000 }}
        aria-hidden="true"
      />

      {/* Tap counter badge */}
      <AnimatePresence>
        {tapCount > 0 && !showPanel && (
          <motion.div
            initial={{ opacity:0, scale:0.8 }} animate={{ opacity:1, scale:1 }} exit={{ opacity:0, scale:0.8 }}
            style={{ position:'fixed', top:12, right:12, zIndex:8001, background:'rgba(122,24,24,0.15)', border:'1px solid rgba(122,24,24,0.3)', borderRadius:4, padding:'4px 10px', pointerEvents:'none', backdropFilter:'blur(8px)' }}
          >
            <span style={{ fontFamily:'JetBrains Mono', fontSize:11, color:'var(--crimson)' }}>{tapCount}/{SECRET_TAPS}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Panel overlay */}
      <AnimatePresence>
        {showPanel && (
          <motion.div
            initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
            style={{ position:'fixed', inset:0, zIndex:9500, background:'rgba(237,228,216,0.6)', backdropFilter:'blur(24px)', display:'flex', alignItems:'center', justifyContent:'center' }}
          >
            <AnimatePresence mode="wait">
              {!authed
                ? <PinScreen key="pin" pinInput={pinInput} pinError={pinError} onKey={handlePinKey} onClear={() => setPinInput('')} onClose={handleClose} />
                : <Dashboard
                    key="dash"
                    sessionId={sessionId}
                    settings={settings}
                    onSettingsChange={onSettingsChange}
                    onForceReset={() => { handleClose(); onForceReset?.() }}
                    onClose={handleClose}
                  />
              }
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

// ═══════════════════════════════════════════════════════════════
// PIN SCREEN
// ═══════════════════════════════════════════════════════════════
function PinScreen({ pinInput, pinError, onKey, onClear, onClose }) {
  return (
    <motion.div
      initial={{ opacity:0, y:24 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-24 }}
      className="glass-strong"
      style={{ borderRadius:24, padding:'48px 40px', maxWidth:340, width:'90vw', display:'flex', flexDirection:'column', alignItems:'center', gap:28 }}
    >
      <div style={{ textAlign:'center' }}>
        <p style={{ fontFamily:'Syne', fontSize:10, letterSpacing:'0.4em', color:'var(--crimson)', textTransform:'uppercase', margin:'0 0 8px', opacity:0.7 }}>ADMIN ACCESS</p>
        <h2 style={{ fontFamily:'Cormorant Garamond', fontSize:32, fontWeight:600, color:'var(--text)', margin:0 }}>Enter PIN</h2>
      </div>

      {/* Dots */}
      <div style={{ display:'flex', gap:14 }}>
        {[0,1,2,3].map(i => (
          <motion.div key={i}
            animate={{ background: pinError ? '#C53030' : i < pinInput.length ? 'var(--crimson)' : 'rgba(122,24,24,0.15)', scale: pinError ? [1,1.2,1] : 1 }}
            transition={{ duration:0.2 }}
            style={{ width:14, height:14, borderRadius:'50%', border:'1.5px solid rgba(122,24,24,0.25)' }}
          />
        ))}
      </div>

      {/* Number pad */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10, width:'100%' }}>
        {[1,2,3,4,5,6,7,8,9,'',0,'⌫'].map((k, i) => (
          <button key={i}
            onClick={() => k === '⌫' ? onClear() : k !== '' ? onKey(String(k)) : null}
            style={{
              padding:'16px 0', fontFamily:'Syne', fontSize: k==='⌫' ? 18 : 20, fontWeight:600,
              background: k==='⌫' ? 'rgba(197,48,48,0.1)' : 'rgba(122,24,24,0.06)',
              border: `1px solid ${k==='⌫' ? 'rgba(197,48,48,0.2)' : 'rgba(122,24,24,0.12)'}`,
              borderRadius:8,
              color: k==='⌫' ? '#C53030' : k==='' ? 'transparent' : 'var(--text)',
              cursor: k==='' ? 'default' : 'pointer',
            }}
          >{k}</button>
        ))}
      </div>

      <button onClick={onClose} style={{ background:'transparent', border:'none', fontFamily:'Syne', fontSize:11, letterSpacing:'0.2em', color:'var(--text-muted)', cursor:'pointer', textTransform:'uppercase' }}>
        Cancel
      </button>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════
// MAIN DASHBOARD
// ═══════════════════════════════════════════════════════════════
function Dashboard({ sessionId, settings: settingsProp, onSettingsChange, onForceReset, onClose }) {
  const [tab, setTab]   = useState('features') // 'features' | 'sizes' | 'info'

  // Local copy for optimistic toggle updates (fixes the toggle lag bug)
  const [localSettings, setLocalSettings] = useState({ enableUpload: true, enableCapture: true, ...settingsProp })

  // Sync when parent settings update
  useEffect(() => {
    setLocalSettings(s => ({ ...s, ...settingsProp }))
  }, [settingsProp])

  const handleToggle = async (key, value) => {
    // Prevent turning off both at once
    const next = { ...localSettings, [key]: value }
    if (!next.enableUpload && !next.enableCapture) return

    // Optimistic update — instant visual response
    setLocalSettings(next)

    try {
      const res = await fetch('http://localhost:3001/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value }),
      })
      const data = await res.json()
      if (!res.ok) {
        setLocalSettings(prev => ({ ...prev, [key]: !value }))
        return
      }
      onSettingsChange?.()
    } catch (e) {
      // Revert on error
      setLocalSettings(prev => ({ ...prev, [key]: !value }))
    }
  }

  const handleSaveNumber = async (key, rawValue) => {
    const value = parseInt(rawValue, 10)
    const prev = localSettings[key]
    setLocalSettings(s => ({ ...s, [key]: value }))
    try {
      const res = await fetch('http://localhost:3001/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value }),
      })
      const data = await res.json()
      if (!res.ok) {
        setLocalSettings(s => ({ ...s, [key]: prev }))
        alert(data.error || 'Could not save setting.')
        return
      }
      onSettingsChange?.()
    } catch {
      setLocalSettings(s => ({ ...s, [key]: prev }))
    }
  }

  return (
    <motion.div
      initial={{ opacity:0, scale:0.97 }} animate={{ opacity:1, scale:1 }} exit={{ opacity:0 }}
      className="glass-strong"
      style={{ width:'92vw', maxWidth:700, maxHeight:'90vh', borderRadius:24, display:'flex', flexDirection:'column', overflow:'hidden' }}
    >
      {/* Header */}
      <div style={{ padding:'20px 28px 0', borderBottom:'1px solid rgba(122,24,24,0.1)', flexShrink:0 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
          <div>
            <p style={{ fontFamily:'Syne', fontSize:10, letterSpacing:'0.4em', color:'var(--crimson)', textTransform:'uppercase', margin:0, opacity:0.7 }}>ADMIN PANEL</p>
            <h2 style={{ fontFamily:'Cormorant Garamond', fontSize:26, fontWeight:600, color:'var(--text)', margin:'2px 0 0' }}>Kria Tech PhotoBooth</h2>
          </div>
          <button onClick={onClose}
            style={{ background:'rgba(122,24,24,0.08)', border:'1px solid rgba(122,24,24,0.2)', borderRadius:8, padding:'8px 18px', fontFamily:'Syne', fontSize:11, letterSpacing:'0.15em', color:'var(--crimson)', cursor:'pointer', textTransform:'uppercase' }}>
            ✕ Close
          </button>
        </div>
        {/* Tabs */}
        <div style={{ display:'flex', gap:4 }}>
          {[['features','⚙ Features'],['sizes','⊕ Print Sizes'],['info','◎ System']].map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)}
              style={{
                padding:'8px 18px', fontFamily:'Syne', fontSize:11, letterSpacing:'0.1em',
                border:'none', borderRadius:'6px 6px 0 0', cursor:'pointer',
                background: tab===id ? 'rgba(122,24,24,0.1)' : 'transparent',
                color: tab===id ? 'var(--crimson)' : 'var(--text-muted)',
                fontWeight: tab===id ? 700 : 400,
                borderBottom: tab===id ? '2px solid var(--crimson)' : '2px solid transparent',
              }}
            >{label}</button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div style={{ flex:1, overflowY:'auto', padding:'20px 28px 28px' }}>
        <AnimatePresence mode="wait">
          {tab === 'features' && <FeaturesTab key="features" localSettings={localSettings} onToggle={handleToggle} onSaveNumber={handleSaveNumber} onForceReset={onForceReset} onSettingsChange={onSettingsChange} />}
          {tab === 'sizes'    && <SizesTab    key="sizes" />}
          {tab === 'info'     && <InfoTab     key="info" sessionId={sessionId} />}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════
// FEATURES TAB — toggles + reset
// ═══════════════════════════════════════════════════════════════
const API_BASE = 'http://localhost:3001'

function FeaturesTab({ localSettings, onToggle, onSaveNumber, onForceReset, onSettingsChange }) {
  const options = [
    { key:'enableUpload',  icon:'📤', label:'Upload Photo',  sub:'QR code scan from phone' },
    { key:'enableCapture', icon:'📷', label:'Capture Photo', sub:'Live webcam on kiosk' },
  ]
  const bothOn = localSettings.enableUpload && localSettings.enableCapture

  return (
    <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }} style={{ display:'flex', flexDirection:'column', gap:16 }}>
      <SectionTitle>Option Screen — Enabled Modes</SectionTitle>
      <p style={{ fontFamily:'Syne', fontSize:11, color:'var(--text-muted)', margin:0, lineHeight:1.6 }}>
        If only one is enabled, users skip the choice screen and go directly to that mode.
        At least one must always be on.
      </p>

      <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
        {options.map(({ key, icon, label, sub }) => {
          const enabled = localSettings[key] !== false
          const wouldDisableBoth = enabled && !bothOn
          return (
            <div key={key}
              className="glass-subtle"
              style={{ borderRadius:10, padding:'14px 18px', display:'flex', alignItems:'center', gap:14, border:'1px solid rgba(255,255,255,0.5)' }}
            >
              <span style={{ fontSize:22 }}>{icon}</span>
              <div style={{ flex:1 }}>
                <p style={{ fontFamily:'Syne', fontSize:13, fontWeight:600, color:'var(--text)', margin:0 }}>{label}</p>
                <p style={{ fontFamily:'Syne', fontSize:11, color:'var(--text-muted)', margin:'2px 0 0' }}>{sub}</p>
              </div>
              <Toggle
                on={enabled}
                disabled={wouldDisableBoth}
                onChange={val => onToggle(key, val)}
              />
            </div>
          )
        })}
      </div>

      {!bothOn && (
        <div style={{ padding:'10px 14px', background:'rgba(122,24,24,0.07)', border:'1px solid rgba(122,24,24,0.2)', borderRadius:8 }}>
          <p style={{ fontFamily:'Syne', fontSize:11, color:'var(--crimson)', margin:0, lineHeight:1.5 }}>
            One option is disabled. Users will skip the choice screen and go directly to the enabled mode.
          </p>
        </div>
      )}

      <div style={{ marginTop:8 }}>
        <SectionTitle>Idle Session Timeout</SectionTitle>
        <p style={{ fontFamily:'Syne', fontSize:11, color:'var(--text-muted)', margin:'6px 0 12px', lineHeight:1.6 }}>
          How long before an inactive session shows &ldquo;Still there?&rdquo; and resets to the welcome screen.
        </p>

        <div className="glass-subtle"
          style={{ borderRadius:10, padding:'14px 18px', display:'flex', alignItems:'center', gap:14, border:'1px solid rgba(255,255,255,0.5)', marginBottom:10 }}>
          <span style={{ fontSize:22 }}>⏱</span>
          <div style={{ flex:1 }}>
            <p style={{ fontFamily:'Syne', fontSize:13, fontWeight:600, color:'var(--text)', margin:0 }}>Inactivity Timeout</p>
            <p style={{ fontFamily:'Syne', fontSize:11, color:'var(--text-muted)', margin:'2px 0 0' }}>Reset session after no touch</p>
          </div>
          <Toggle
            on={localSettings.inactivityEnabled !== false}
            onChange={val => onToggle('inactivityEnabled', val)}
          />
        </div>

        {localSettings.inactivityEnabled !== false && (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            <TimeoutInput
              label="Idle timeout (seconds)"
              sub="30–600 sec · default 120 (2 min)"
              value={localSettings.inactivityTimeoutSeconds ?? 120}
              min={30}
              max={600}
              onSave={val => onSaveNumber('inactivityTimeoutSeconds', val)}
            />
            <TimeoutInput
              label="Warning countdown (seconds)"
              sub="Show &ldquo;Still there?&rdquo; this long before reset · 5–120 sec"
              value={localSettings.inactivityWarningSeconds ?? 15}
              min={5}
              max={120}
              onSave={val => onSaveNumber('inactivityWarningSeconds', val)}
            />
          </div>
        )}
      </div>

      <div style={{ marginTop:8 }}>
        <SectionTitle>Welcome Screen Branding</SectionTitle>
        <p style={{ fontFamily:'Syne', fontSize:11, color:'var(--text-muted)', margin:'6px 0 12px', lineHeight:1.6 }}>
          Upload a welcome background image and a WiFi QR code. The QR appears in the bottom-right corner so guests can connect before starting.
        </p>
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          <AssetUpload
            label="Welcome Background"
            sub="Full-screen background on the welcome/attract screen"
            type="welcome"
            filename={localSettings.welcomeBackground}
            onSettingsChange={onSettingsChange}
          />
          <AssetUpload
            label="WiFi QR Code"
            sub="QR image for guests to scan and join your network"
            type="wifi-qr"
            filename={localSettings.wifiQr}
            onSettingsChange={onSettingsChange}
          />
        </div>
      </div>

      <div style={{ marginTop:8 }}>
        <SectionTitle>Danger Zone</SectionTitle>
        <div style={{ display:'flex', gap:10, marginTop:8 }}>
          <button onClick={onForceReset}
            style={{ flex:1, padding:'12px', background:'rgba(197,48,48,0.08)', border:'1px solid rgba(197,48,48,0.25)', borderRadius:8, fontFamily:'Syne', fontSize:11, letterSpacing:'0.12em', textTransform:'uppercase', color:'#C53030', cursor:'pointer' }}>
            ⟳ Force Reset to Attract
          </button>
          <button onClick={() => window.location.reload()}
            style={{ flex:1, padding:'12px', background:'rgba(44,95,138,0.08)', border:'1px solid rgba(44,95,138,0.25)', borderRadius:8, fontFamily:'Syne', fontSize:11, letterSpacing:'0.12em', textTransform:'uppercase', color:'#2C5F8A', cursor:'pointer' }}>
            ↺ Reload App
          </button>
        </div>
      </div>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════
// ASSET UPLOAD — welcome background & WiFi QR
// ═══════════════════════════════════════════════════════════════
function AssetUpload({ label, sub, type, filename, onSettingsChange }) {
  const inputRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError]         = useState('')
  const [cacheBust, setCacheBust] = useState(0)

  const previewUrl = filename ? `${API_BASE}/assets/${filename}?v=${cacheBust}` : null

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    setUploading(true)
    try {
      const form = new FormData()
      form.append('image', file)
      const res = await fetch(`${API_BASE}/api/admin/assets/${type}`, { method: 'POST', body: form })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      setCacheBust(Date.now())
      onSettingsChange?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleRemove = async () => {
    setError('')
    setUploading(true)
    try {
      const res = await fetch(`${API_BASE}/api/admin/assets/${type}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Remove failed')
      setCacheBust(Date.now())
      onSettingsChange?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="glass-subtle" style={{ borderRadius:10, padding:'14px 18px', border:'1px solid rgba(255,255,255,0.5)' }}>
      <div style={{ display:'flex', alignItems:'flex-start', gap:14 }}>
        <div style={{
          width:72, height:72, borderRadius:8, flexShrink:0,
          background:'rgba(122,24,24,0.06)', border:'1px dashed rgba(122,24,24,0.25)',
          display:'flex', alignItems:'center', justifyContent:'center', overflow:'hidden',
        }}>
          {previewUrl
            ? <img src={previewUrl} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
            : <span style={{ fontSize:24, opacity:0.35 }}>{type === 'wifi-qr' ? '▦' : '🖼'}</span>
          }
        </div>
        <div style={{ flex:1, minWidth:0 }}>
          <p style={{ fontFamily:'Syne', fontSize:13, fontWeight:600, color:'var(--text)', margin:0 }}>{label}</p>
          <p style={{ fontFamily:'Syne', fontSize:11, color:'var(--text-muted)', margin:'2px 0 10px' }}>{sub}</p>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" style={{ display:'none' }}
              onChange={handleFile} />
            <button
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              style={{ padding:'8px 14px', background:'rgba(122,24,24,0.08)', border:'1px solid rgba(122,24,24,0.25)', borderRadius:6, fontFamily:'Syne', fontSize:10, letterSpacing:'0.1em', textTransform:'uppercase', color:'var(--crimson)', cursor: uploading ? 'not-allowed' : 'pointer' }}
            >
              {uploading ? 'Uploading…' : filename ? 'Replace' : 'Upload'}
            </button>
            {filename && (
              <button
                onClick={handleRemove}
                disabled={uploading}
                style={{ padding:'8px 14px', background:'rgba(197,48,48,0.08)', border:'1px solid rgba(197,48,48,0.25)', borderRadius:6, fontFamily:'Syne', fontSize:10, letterSpacing:'0.1em', textTransform:'uppercase', color:'#C53030', cursor: uploading ? 'not-allowed' : 'pointer' }}
              >
                Remove
              </button>
            )}
          </div>
          {error && (
            <p style={{ fontFamily:'Syne', fontSize:10, color:'#C53030', margin:'8px 0 0' }}>{error}</p>
          )}
        </div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// PRINT SIZES TAB — add / delete custom sizes
// ═══════════════════════════════════════════════════════════════
function SizesTab() {
  const [customSizes, setCustomSizes] = useState([])
  const [loading,     setLoading]     = useState(true)
  const [showForm,    setShowForm]    = useState(false)
  const [deleting,    setDeleting]    = useState(null)

  const loadSizes = async () => {
    try {
      const r = await fetch('http://localhost:3001/api/custom-sizes')
      setCustomSizes(r.ok ? await r.json() : [])
    } catch { setCustomSizes([]) }
    setLoading(false)
  }

  useEffect(() => { loadSizes() }, [])

  const handleDelete = async (id) => {
    setDeleting(id)
    try {
      await fetch(`http://localhost:3001/api/custom-sizes/${id}`, { method:'DELETE' })
      setCustomSizes(prev => prev.filter(s => s.id !== id))
    } catch {}
    setDeleting(null)
  }

  const handleSaved = (size) => {
    setCustomSizes(prev => [...prev, size])
    setShowForm(false)
  }

  const DEFAULTS = [
    { id:'4x6',     label:'4 × 6"',       sub:'Portrait · 1200×1800 px @ 300 DPI', shape:'rectangle' },
    { id:'3.5x2.5', label:'3.5 × 2.5"',   sub:'Small · centred on 6×4" paper',      shape:'rectangle' },
  ]

  return (
    <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }} style={{ display:'flex', flexDirection:'column', gap:16 }}>
      {/* Default (built-in) sizes */}
      <div>
        <SectionTitle>Default Sizes (built-in)</SectionTitle>
        <div style={{ display:'flex', flexDirection:'column', gap:7, marginTop:8 }}>
          {DEFAULTS.map(s => (
            <div key={s.id} className="glass-subtle"
              style={{ borderRadius:8, padding:'12px 16px', display:'flex', alignItems:'center', gap:12, border:'1px solid rgba(255,255,255,0.5)' }}>
              <ShapePreviewSmall size={s} />
              <div>
                <p style={{ fontFamily:'Syne', fontSize:12, fontWeight:600, color:'var(--text)', margin:0 }}>{s.label}</p>
                <p style={{ fontFamily:'Syne', fontSize:10, color:'var(--text-muted)', margin:'2px 0 0' }}>{s.sub}</p>
              </div>
              <div style={{ marginLeft:'auto', padding:'3px 10px', background:'rgba(122,24,24,0.08)', borderRadius:4 }}>
                <span style={{ fontFamily:'Syne', fontSize:9, letterSpacing:'0.15em', color:'var(--crimson)', textTransform:'uppercase' }}>Built-in</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Custom sizes */}
      <div>
        <SectionTitle>Custom Sizes</SectionTitle>
        {loading ? (
          <div style={{ display:'flex', justifyContent:'center', padding:20 }}>
            <motion.div animate={{ rotate:360 }} transition={{ duration:1, repeat:Infinity, ease:'linear' }}
              style={{ width:24, height:24, borderRadius:'50%', border:'2px solid rgba(122,24,24,0.15)', borderTopColor:'var(--crimson)' }} />
          </div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:7, marginTop:8 }}>
            {customSizes.length === 0 && !showForm && (
              <p style={{ fontFamily:'Syne', fontSize:12, color:'var(--text-muted)', textAlign:'center', padding:'20px 0' }}>
                No custom sizes yet. Tap below to add one.
              </p>
            )}
            {customSizes.map(s => (
              <div key={s.id} className="glass-subtle"
                style={{ borderRadius:8, padding:'12px 16px', display:'flex', alignItems:'center', gap:12, border:'1px solid rgba(255,255,255,0.5)' }}>
                <ShapePreviewSmall size={s} />
                <div style={{ flex:1 }}>
                  <p style={{ fontFamily:'Syne', fontSize:12, fontWeight:600, color:'var(--text)', margin:0 }}>{s.name}</p>
                  <p style={{ fontFamily:'Syne', fontSize:10, color:'var(--text-muted)', margin:'2px 0 0' }}>
                    {s.shape === 'circle' ? `Circle ⌀${(s.radiusIn * 2).toFixed(2)}"` : `${s.widthIn}" × ${s.heightIn}"`}
                    {' · centred on 6×4" paper'}
                  </p>
                </div>
                <button onClick={() => handleDelete(s.id)} disabled={deleting === s.id}
                  style={{ width:32, height:32, borderRadius:'50%', background:'rgba(197,48,48,0.1)', border:'1px solid rgba(197,48,48,0.25)', color:'#C53030', fontSize:16, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                  {deleting === s.id ? '…' : '×'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add form */}
      <AnimatePresence>
        {showForm && (
          <AddSizeForm key="form" onSaved={handleSaved} onCancel={() => setShowForm(false)} />
        )}
      </AnimatePresence>

      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="btn-touch"
          style={{ padding:'14px', background:'rgba(122,24,24,0.07)', border:'1.5px dashed rgba(122,24,24,0.3)', borderRadius:10, fontFamily:'Syne', fontSize:12, fontWeight:600, letterSpacing:'0.1em', textTransform:'uppercase', color:'var(--crimson)', cursor:'pointer' }}>
          + Add Custom Print Size
        </button>
      )}
    </motion.div>
  )
}

// ── Add Size Form ─────────────────────────────────────────────────────────────
function AddSizeForm({ onSaved, onCancel }) {
  const [shape,   setShape]   = useState(null)   // null | 'rectangle' | 'circle'
  const [width,   setWidth]   = useState('')
  const [height,  setHeight]  = useState('')
  const [radius,  setRadius]  = useState('')
  const [name,    setName]    = useState('')
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState('')

  const handleSave = async () => {
    setError('')
    if (!shape) { setError('Please select a shape.'); return }
    if (shape === 'rectangle' && (!width || !height)) { setError('Enter both width and height.'); return }
    if (shape === 'circle'    && !radius)              { setError('Enter a radius.'); return }

    setSaving(true)
    try {
      const body = shape === 'circle'
        ? { shape, radiusIn: radius, name }
        : { shape, widthIn: width, heightIn: height, name }

      const r   = await fetch('http://localhost:3001/api/custom-sizes', {
        method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body),
      })
      const data = await r.json()
      if (!r.ok) { setError(data.error || 'Failed to save.'); setSaving(false); return }
      onSaved(data.size)
    } catch (e) { setError(e.message); setSaving(false) }
  }

  return (
    <motion.div
      initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:10 }}
      className="glass-subtle"
      style={{ borderRadius:12, padding:'20px', border:'1.5px solid rgba(122,24,24,0.2)', display:'flex', flexDirection:'column', gap:16 }}
    >
      <p style={{ fontFamily:'Cormorant Garamond', fontSize:22, fontWeight:600, color:'var(--text)', margin:0 }}>Add Custom Size</p>

      {/* Shape picker */}
      <div>
        <FieldLabel>Shape</FieldLabel>
        <div style={{ display:'flex', gap:10, marginTop:6 }}>
          {[
            { id:'rectangle', label:'⬜ Rectangle', sub:'Width × Height' },
            { id:'circle',    label:'⭕ Circle',    sub:'Radius' },
          ].map(({ id, label, sub }) => (
            <button key={id} onClick={() => { setShape(id); setError('') }}
              style={{
                flex:1, padding:'14px 10px', borderRadius:10, cursor:'pointer', textAlign:'center',
                background: shape===id ? 'rgba(122,24,24,0.12)' : 'rgba(255,252,248,0.5)',
                border: `2px solid ${shape===id ? 'var(--crimson)' : 'rgba(255,255,255,0.6)'}`,
                fontFamily:'Syne', fontSize:12, fontWeight: shape===id ? 700 : 400,
                color: shape===id ? 'var(--crimson)' : 'var(--text-mid)',
                boxShadow: shape===id ? '0 0 0 3px rgba(122,24,24,0.08)' : 'none',
              }}>
              <p style={{ margin:'0 0 4px', fontSize:16 }}>{label.split(' ')[0]}</p>
              <p style={{ margin:0, fontSize:11 }}>{label.split(' ').slice(1).join(' ')}</p>
              <p style={{ margin:'2px 0 0', fontSize:10, opacity:0.6 }}>{sub}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Dimension inputs */}
      <AnimatePresence mode="wait">
        {shape === 'rectangle' && (
          <motion.div key="rect" initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}
            style={{ display:'flex', gap:12 }}>
            <DimInput label="Width (inches)" value={width}  onChange={setWidth}  placeholder="e.g. 3.5" />
            <DimInput label="Height (inches)" value={height} onChange={setHeight} placeholder="e.g. 2.5" />
          </motion.div>
        )}
        {shape === 'circle' && (
          <motion.div key="circ" initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}
            style={{ display:'flex', flexDirection:'column', gap:6 }}>
            <DimInput label="Radius (inches)" value={radius} onChange={setRadius} placeholder="e.g. 1.5" />
            {radius && !isNaN(parseFloat(radius)) && (
              <p style={{ fontFamily:'Syne', fontSize:11, color:'var(--crimson)', margin:0, opacity:0.7 }}>
                Diameter: {(parseFloat(radius) * 2).toFixed(2)}" · fits on 6×4" paper
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Optional name */}
      {shape && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}>
          <FieldLabel>Name (optional)</FieldLabel>
          <input
            value={name} onChange={e => setName(e.target.value)}
            placeholder={shape === 'circle' ? 'e.g. Round Badge' : 'e.g. Business Card'}
            style={{
              marginTop:6, width:'100%', padding:'10px 14px',
              background:'rgba(255,252,248,0.6)', border:'1px solid rgba(122,24,24,0.2)',
              borderRadius:8, fontFamily:'Syne', fontSize:13, color:'var(--text)',
              outline:'none',
            }}
          />
        </motion.div>
      )}

      {/* Error */}
      {error && (
        <p style={{ fontFamily:'Syne', fontSize:11, color:'#C53030', margin:0, padding:'8px 12px', background:'rgba(197,48,48,0.08)', borderRadius:6 }}>
          {error}
        </p>
      )}

      {/* Buttons */}
      <div style={{ display:'flex', gap:10 }}>
        <button onClick={onCancel}
          style={{ flex:1, padding:'12px', background:'transparent', border:'1px solid rgba(122,24,24,0.2)', borderRadius:8, fontFamily:'Syne', fontSize:11, letterSpacing:'0.12em', textTransform:'uppercase', color:'var(--text-mid)', cursor:'pointer' }}>
          Cancel
        </button>
        <button onClick={handleSave} disabled={saving || !shape}
          style={{ flex:2, padding:'12px', background: (!shape || saving) ? 'rgba(122,24,24,0.3)' : 'var(--crimson)', border:'none', borderRadius:8, fontFamily:'Syne', fontSize:12, letterSpacing:'0.12em', textTransform:'uppercase', color:'#FFF8F4', cursor: (!shape || saving) ? 'not-allowed' : 'pointer', fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
          {saving
            ? <><motion.div animate={{ rotate:360 }} transition={{ duration:0.8, repeat:Infinity, ease:'linear' }} style={{ width:14,height:14,borderRadius:'50%',border:'2px solid rgba(255,255,255,0.3)',borderTopColor:'#fff' }} /> Saving…</>
            : '✓ Save Size'
          }
        </button>
      </div>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════
// SYSTEM INFO TAB
// ═══════════════════════════════════════════════════════════════
function InfoTab({ sessionId }) {
  const [serverStatus,  setServerStatus]  = useState('checking')
  const [networkInfo,   setNetworkInfo]   = useState({ ip:'…', port:3001 })
  const [printCount,    setPrintCount]    = useState(0)
  const [printers,      setPrinters]      = useState([])
  const [selectedPrn,   setSelectedPrn]   = useState(() => { try { return sessionStorage.getItem('selectedPrinter') || '' } catch { return '' } })
  const [licenseInfo,   setLicenseInfo]   = useState(null)

  useEffect(() => {
    const poll = async () => {
      try {
        const h = await fetch('http://localhost:3001/api/health', { signal: AbortSignal.timeout(2000) })
        setServerStatus(h.ok ? 'online' : 'error')
      } catch { setServerStatus('offline') }

      try {
        const i = await fetch('http://localhost:3001/api/info', { signal: AbortSignal.timeout(2000) })
        if (i.ok) setNetworkInfo(await i.json())
      } catch {}

      try {
        const s = await fetch('http://localhost:3001/api/admin/stats', { signal: AbortSignal.timeout(2000) })
        if (s.ok) { const d = await s.json(); setPrintCount(d.totalPrints ?? 0) }
      } catch {}

      try {
        const l = await fetch('http://localhost:3001/api/license/status', { signal: AbortSignal.timeout(2000) })
        if (l.ok) setLicenseInfo(await l.json())
      } catch {}

      if (window.electronAPI?.listPrinters) {
        const pd = await window.electronAPI.listPrinters().catch(() => ({ printers:[], defaultPrinter:'' }))
        setPrinters(pd.printers || [])
        if (!selectedPrn && pd.defaultPrinter) setSelectedPrn(pd.defaultPrinter)
      }
    }
    poll()
    const t = setInterval(poll, 5000)
    return () => clearInterval(t)
  }, [])

  const statusColor = serverStatus==='online' ? '#3A7D54' : serverStatus==='checking' ? 'var(--crimson)' : '#C53030'

  const handlePrinterSelect = (p) => {
    setSelectedPrn(p)
    try { sessionStorage.setItem('selectedPrinter', p) } catch {}
  }

  const handleResetCounters = async () => {
    await fetch('http://localhost:3001/api/admin/reset-counters', { method:'POST' }).catch(() => {})
    setPrintCount(0)
  }

  return (
    <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }} style={{ display:'flex', flexDirection:'column', gap:16 }}>

      {/* Stats grid */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
        <StatCard label="Server">
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <div style={{ width:9,height:9,borderRadius:'50%',background:statusColor,boxShadow:`0 0 8px ${statusColor}` }} />
            <span style={{ fontFamily:'JetBrains Mono', fontSize:13, color:statusColor, textTransform:'uppercase' }}>{serverStatus}</span>
          </div>
        </StatCard>
        <StatCard label="Network">
          <span style={{ fontFamily:'JetBrains Mono', fontSize:12, color:'var(--text-mid)' }}>{networkInfo.ip}:{networkInfo.port}</span>
        </StatCard>
        <StatCard label="Session ID">
          <span style={{ fontFamily:'JetBrains Mono', fontSize:10, color:'var(--crimson)', wordBreak:'break-all', opacity:0.7 }}>
            {sessionId ? sessionId.slice(0,18)+'…' : 'None'}
          </span>
        </StatCard>
        <StatCard label="Total Prints">
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontFamily:'Cormorant Garamond', fontSize:28, fontWeight:600, color:'var(--crimson)' }}>{printCount}</span>
            <button onClick={handleResetCounters}
              style={{ background:'rgba(197,48,48,0.08)', border:'1px solid rgba(197,48,48,0.2)', borderRadius:4, padding:'3px 8px', fontFamily:'Syne', fontSize:9, color:'#C53030', cursor:'pointer', letterSpacing:'0.1em', textTransform:'uppercase' }}>
              Clear
            </button>
          </div>
        </StatCard>
      </div>

      {/* Printer selector */}
      {printers.length > 0 && (
        <div>
          <SectionTitle>Printer Selection</SectionTitle>
          <div style={{ display:'flex', flexDirection:'column', gap:6, marginTop:8 }}>
            {printers.map(p => (
              <button key={p} onClick={() => handlePrinterSelect(p)}
                style={{
                  display:'flex', alignItems:'center', gap:12, padding:'11px 14px',
                  background: selectedPrn===p ? 'rgba(122,24,24,0.1)' : 'rgba(255,252,248,0.4)',
                  border: `1.5px solid ${selectedPrn===p ? 'rgba(122,24,24,0.4)' : 'rgba(255,255,255,0.55)'}`,
                  borderRadius:8, cursor:'pointer', textAlign:'left',
                  backdropFilter:'blur(12px)',
                }}>
                <div style={{ width:9,height:9,borderRadius:'50%',flexShrink:0, background:selectedPrn===p ? 'var(--crimson)' : 'rgba(122,24,24,0.2)', boxShadow:selectedPrn===p ? '0 0 8px rgba(122,24,24,0.4)' : 'none' }} />
                <span style={{ fontFamily:'Syne', fontSize:12, color: selectedPrn===p ? 'var(--text)' : 'var(--text-mid)', fontWeight: selectedPrn===p ? 600 : 400, flex:1 }}>{p}</span>
                {selectedPrn===p && <span style={{ fontFamily:'Syne', fontSize:9, color:'var(--crimson)', letterSpacing:'0.15em', textTransform:'uppercase' }}>ACTIVE</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* License */}
      {licenseInfo && (
        <div>
          <SectionTitle>License</SectionTitle>
          <div className="glass-subtle" style={{ borderRadius:8, padding:'12px 14px', marginTop:8, border:'1px solid rgba(255,255,255,0.5)' }}>
            <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6 }}>
              <div style={{ width:8,height:8,borderRadius:'50%', background: licenseInfo.valid ? '#3A7D54' : '#C53030', boxShadow: licenseInfo.valid ? '0 0 8px rgba(58,125,84,0.5)' : '0 0 8px rgba(197,48,48,0.5)' }} />
              <span style={{ fontFamily:'Syne', fontSize:12, fontWeight:600, color: licenseInfo.valid ? '#3A7D54' : '#C53030' }}>
                {licenseInfo.valid ? 'Activated' : 'Not Activated'}
              </span>
            </div>
            <p style={{ fontFamily:'JetBrains Mono', fontSize:10, color:'var(--text-muted)', margin:0 }}>
              Machine ID: {licenseInfo.machineId}
            </p>
            {licenseInfo.activatedAt && (
              <p style={{ fontFamily:'Syne', fontSize:10, color:'var(--text-muted)', margin:'3px 0 0' }}>
                Activated: {new Date(licenseInfo.activatedAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>
      )}
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════
// SHARED SMALL COMPONENTS
// ═══════════════════════════════════════════════════════════════

function Toggle({ on, disabled, onChange }) {
  return (
    <button
      onClick={() => !disabled && onChange(!on)}
      style={{
        width:52, height:28, borderRadius:14, padding:3,
        background: on ? 'var(--crimson)' : 'rgba(122,24,24,0.15)',
        border: `1.5px solid ${on ? 'var(--crimson)' : 'rgba(122,24,24,0.2)'}`,
        cursor: disabled ? 'not-allowed' : 'pointer',
        display:'flex', alignItems:'center',
        justifyContent: on ? 'flex-end' : 'flex-start',
        transition:'all 0.25s ease',
        flexShrink:0, opacity: disabled ? 0.4 : 1,
        boxShadow: on ? '0 0 12px rgba(122,24,24,0.3)' : 'none',
      }}
    >
      <motion.div
        layout
        transition={{ type:'spring', stiffness:600, damping:30 }}
        style={{ width:20, height:20, borderRadius:'50%', background:'#FFF8F4', boxShadow:'0 2px 4px rgba(0,0,0,0.15)' }}
      />
    </button>
  )
}

function StatCard({ label, children }) {
  return (
    <div className="glass-subtle" style={{ borderRadius:8, padding:'12px 14px', border:'1px solid rgba(255,255,255,0.5)' }}>
      <p style={{ fontFamily:'Syne', fontSize:9, letterSpacing:'0.25em', color:'var(--text-muted)', textTransform:'uppercase', margin:'0 0 7px' }}>{label}</p>
      {children}
    </div>
  )
}

function SectionTitle({ children }) {
  return (
    <p style={{ fontFamily:'Syne', fontSize:10, letterSpacing:'0.3em', color:'var(--crimson)', textTransform:'uppercase', margin:0, opacity:0.7 }}>
      {children}
    </p>
  )
}

function FieldLabel({ children }) {
  return <p style={{ fontFamily:'Syne', fontSize:10, letterSpacing:'0.2em', color:'var(--text-muted)', textTransform:'uppercase', margin:0 }}>{children}</p>
}

function DimInput({ label, value, onChange, placeholder }) {
  return (
    <div style={{ flex:1 }}>
      <FieldLabel>{label}</FieldLabel>
      <input
        type="number" min="0.1" max="12" step="0.1"
        value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{ marginTop:6, width:'100%', padding:'10px 14px', background:'rgba(255,252,248,0.6)', border:'1px solid rgba(122,24,24,0.2)', borderRadius:8, fontFamily:'JetBrains Mono', fontSize:14, color:'var(--text)', outline:'none' }}
      />
    </div>
  )
}

function TimeoutInput({ label, sub, value, min, max, onSave }) {
  const [draft, setDraft] = useState(String(value ?? ''))

  useEffect(() => {
    setDraft(String(value ?? ''))
  }, [value])

  const commit = () => {
    const n = parseInt(draft, 10)
    if (isNaN(n) || n < min || n > max) {
      setDraft(String(value ?? ''))
      alert(`Enter a value between ${min} and ${max}.`)
      return
    }
    if (n !== value) onSave(n)
  }

  return (
    <div className="glass-subtle" style={{ borderRadius:10, padding:'14px 18px', border:'1px solid rgba(255,255,255,0.5)' }}>
      <p style={{ fontFamily:'Syne', fontSize:13, fontWeight:600, color:'var(--text)', margin:0 }}>{label}</p>
      <p style={{ fontFamily:'Syne', fontSize:11, color:'var(--text-muted)', margin:'2px 0 10px' }}>{sub}</p>
      <div style={{ display:'flex', gap:8, alignItems:'center' }}>
        <input
          type="number"
          min={min}
          max={max}
          step={1}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') commit() }}
          style={{ flex:1, padding:'10px 14px', background:'rgba(255,252,248,0.6)', border:'1px solid rgba(122,24,24,0.2)', borderRadius:8, fontFamily:'JetBrains Mono', fontSize:14, color:'var(--text)', outline:'none' }}
        />
        <button
          onClick={commit}
          style={{ padding:'10px 16px', background:'rgba(122,24,24,0.08)', border:'1px solid rgba(122,24,24,0.25)', borderRadius:8, fontFamily:'Syne', fontSize:10, letterSpacing:'0.1em', textTransform:'uppercase', color:'var(--crimson)', cursor:'pointer', flexShrink:0 }}
        >
          Save
        </button>
      </div>
    </div>
  )
}

function ShapePreviewSmall({ size }) {
  const isCirc = size.shape === 'circle'
  const W = 32, H = 22
  if (isCirc) {
    const d = size.radiusIn ? size.radiusIn * 2 : 2
    const r = Math.min(W, H) / 2 - 1
    return (
      <div style={{ width:W, height:H, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
        <div style={{ width:r*2, height:r*2, borderRadius:'50%', background:'rgba(122,24,24,0.2)', border:'1.5px dashed rgba(122,24,24,0.4)' }} />
      </div>
    )
  }
  const isSmall = (size.widthIn || 4) < 6 || (size.heightIn || 6) < 6
  const rw = isSmall ? Math.round(W * ((size.widthIn || 4) / 6)) : W - 4
  const rh = isSmall ? Math.round(H * ((size.heightIn || 6) / 4)) : H - 4
  return (
    <div style={{ width:W, height:H, position:'relative', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center' }}>
      {isSmall && <div style={{ position:'absolute', inset:0, border:'1px solid rgba(122,24,24,0.2)', borderRadius:2 }} />}
      <div style={{ width:rw, height:rh, background:'rgba(122,24,24,0.25)', borderRadius:2 }} />
    </div>
  )
}
