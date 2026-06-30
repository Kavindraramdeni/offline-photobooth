import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

export default function ActivationScreen({ onActivated }) {
  const [machineId,  setMachineId]  = useState('')
  const [keyInput,   setKeyInput]   = useState('')
  const [status,     setStatus]     = useState('idle')  // idle | activating | success | error
  const [errorMsg,   setErrorMsg]   = useState('')
  const [copied,     setCopied]     = useState(false)

  useEffect(() => {
    fetch('http://localhost:3001/api/license/machineId')
      .then(r => r.ok ? r.json() : {})
      .then(d => setMachineId(d.machineId || ''))
      .catch(() => {})
  }, [])

  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(machineId); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch {}
  }

  const handleActivate = async () => {
    if (!keyInput.trim()) return
    setStatus('activating'); setErrorMsg('')
    try {
      const r    = await fetch('http://localhost:3001/api/license/activate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: keyInput.trim() }),
      })
      const data = await r.json()
      if (data.success) {
        setStatus('success')
        setTimeout(() => onActivated?.(), 1800)
      } else {
        setStatus('error'); setErrorMsg(data.error || 'Invalid license key.')
      }
    } catch (e) { setStatus('error'); setErrorMsg('Server error: ' + e.message) }
  }

  const fmt = (v) => {
    const clean = v.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 32)
    return clean.match(/.{1,8}/g)?.join('-') || clean
  }

  return (
    <div className="screen grain" style={{ background: 'var(--bg-gradient)' }}>
      <div style={{ position:'absolute', top:'38%', left:'50%', transform:'translate(-50%,-50%)', width:640, height:640, borderRadius:'50%', background:'radial-gradient(circle, rgba(122,24,24,0.06) 0%, transparent 70%)', pointerEvents:'none' }} />

      <motion.div initial={{ opacity:0, y:32, scale:0.96 }} animate={{ opacity:1, y:0, scale:1 }} transition={{ duration:0.7, ease:[0.25,0.1,0.25,1] }}
        className="glass-strong"
        style={{ borderRadius:28, padding:'52px 56px', maxWidth:540, width:'92vw', display:'flex', flexDirection:'column', alignItems:'center', gap:28, zIndex:1 }}>

        {/* Logo mark */}
        <div style={{ textAlign:'center' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:8, marginBottom:14 }}>
            <div style={{ width:7, height:7, borderRadius:'50%', background:'var(--crimson)' }} />
            <span style={{ fontFamily:'Syne', fontSize:10, letterSpacing:'0.45em', color:'var(--crimson)', textTransform:'uppercase', opacity:0.8 }}>KRIA TECH</span>
            <div style={{ width:7, height:7, borderRadius:'50%', background:'var(--crimson)' }} />
          </div>
          <h1 style={{ fontFamily:'Cormorant Garamond', fontSize:'clamp(36px,5vw,54px)', fontWeight:600, color:'var(--text)', margin:'0 0 8px', letterSpacing:'-0.02em' }}>
            Activate PhotoBooth
          </h1>
          <p style={{ fontFamily:'Syne', fontSize:12, color:'var(--text-mid)', margin:0, lineHeight:1.6 }}>
            Contact Kria Tech with your Machine ID below to receive your license key.
          </p>
        </div>

        <div style={{ width:'100%', height:1, background:'linear-gradient(90deg,transparent,rgba(122,24,24,0.2),transparent)' }} />

        {/* Machine ID */}
        <div style={{ width:'100%' }}>
          <p style={{ fontFamily:'Syne', fontSize:10, letterSpacing:'0.3em', color:'var(--crimson)', textTransform:'uppercase', margin:'0 0 8px', opacity:0.7 }}>Your Machine ID</p>
          <div className="glass-subtle" style={{ borderRadius:10, padding:'13px 16px', display:'flex', alignItems:'center', gap:10, border:'1px solid rgba(122,24,24,0.2)' }}>
            <code style={{ fontFamily:'JetBrains Mono', fontSize:13, color:'var(--text)', flex:1, letterSpacing:'0.05em', wordBreak:'break-all' }}>
              {machineId || '…'}
            </code>
            <button onClick={handleCopy}
              style={{ flexShrink:0, padding:'7px 14px', background: copied ? 'rgba(58,125,84,0.12)' : 'rgba(122,24,24,0.08)', border:`1px solid ${copied ? '#3A7D54' : 'rgba(122,24,24,0.2)'}`, borderRadius:7, fontFamily:'Syne', fontSize:11, letterSpacing:'0.12em', color: copied ? '#3A7D54' : 'var(--crimson)', cursor:'pointer', transition:'all 0.3s ease', textTransform:'uppercase' }}>
              {copied ? '✓ Copied' : 'Copy'}
            </button>
          </div>
          <p style={{ fontFamily:'Syne', fontSize:10, color:'var(--text-muted)', margin:'6px 0 0', lineHeight:1.5 }}>
            Send this ID to Kria Tech via WhatsApp or email. You will receive a license key.
          </p>
        </div>

        {/* License key input */}
        <div style={{ width:'100%' }}>
          <p style={{ fontFamily:'Syne', fontSize:10, letterSpacing:'0.3em', color:'var(--crimson)', textTransform:'uppercase', margin:'0 0 8px', opacity:0.7 }}>License Key</p>
          <input
            value={keyInput}
            onChange={e => { setKeyInput(fmt(e.target.value)); setStatus('idle'); setErrorMsg('') }}
            placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"
            style={{
              width:'100%', padding:'14px 16px',
              background:'rgba(255,252,248,0.7)', border:`1.5px solid ${status==='error' ? '#C53030' : 'rgba(122,24,24,0.2)'}`,
              borderRadius:10, fontFamily:'JetBrains Mono', fontSize:14, color:'var(--text)',
              outline:'none', letterSpacing:'0.05em', transition:'border-color 0.3s ease',
              boxSizing:'border-box',
            }}
          />

          <AnimatePresence>
            {status === 'error' && (
              <motion.p initial={{ opacity:0, y:-6 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}
                style={{ fontFamily:'Syne', fontSize:11, color:'#C53030', margin:'7px 0 0', lineHeight:1.5 }}>
                {errorMsg}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* Activate button */}
        <motion.button
          onClick={handleActivate}
          disabled={status === 'activating' || status === 'success' || keyInput.length < 10}
          whileTap={{ scale: 0.97 }}
          className="btn-touch btn-primary"
          style={{
            width:'100%', padding:'17px', fontSize:13, letterSpacing:'0.18em',
            borderRadius:10, cursor: status==='activating' ? 'wait' : 'pointer',
            opacity: keyInput.length < 10 ? 0.5 : 1,
            display:'flex', alignItems:'center', justifyContent:'center', gap:10,
          }}
        >
          {status === 'activating' && (
            <motion.div animate={{ rotate:360 }} transition={{ duration:0.8, repeat:Infinity, ease:'linear' }}
              style={{ width:16, height:16, borderRadius:'50%', border:'2px solid rgba(255,255,255,0.3)', borderTopColor:'#fff' }} />
          )}
          {status === 'success' ? '✓ Activated!' : status === 'activating' ? 'Verifying…' : 'Activate License'}
        </motion.button>

        <p style={{ fontFamily:'Syne', fontSize:10, color:'var(--text-faint)', margin:0, textAlign:'center', letterSpacing:'0.1em', lineHeight:1.6 }}>
          One key per machine · Works fully offline · No internet required
        </p>
      </motion.div>
    </div>
  )
}
