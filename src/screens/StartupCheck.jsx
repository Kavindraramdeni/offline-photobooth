import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { healthCheck } from '../services/apiService'

const CHECKS = [
  { id:'server',  label:'Kiosk server',     icon:'⬡' },
  { id:'camera',  label:'Camera access',    icon:'◎' },
  { id:'network', label:'Network interface',icon:'⬡' },
]
const STATUS = { PENDING:'pending', OK:'ok', WARN:'warn', FAIL:'fail' }

export default function StartupCheck({ onComplete, skipOnSuccess = true }) {
  const [checks, setChecks] = useState(CHECKS.map(c => ({ ...c, status:STATUS.PENDING, detail:'' })))
  const [allDone, setAllDone]   = useState(false)
  const [hasFail, setHasFail]   = useState(false)

  const update = (id, status, detail='') =>
    setChecks(prev => prev.map(c => c.id===id ? { ...c, status, detail } : c))

  useEffect(() => { runChecks() }, []) // eslint-disable-line

  async function runChecks() {
    await delay(400)
    const ok = await healthCheck()
    update('server', ok ? STATUS.OK : STATUS.FAIL, ok ? 'Listening on :3001' : 'Cannot reach localhost:3001')

    await delay(300)
    try {
      const devs = await navigator.mediaDevices.enumerateDevices()
      const cams = devs.filter(d => d.kind==='videoinput')
      update('camera', cams.length>0 ? STATUS.OK : STATUS.WARN, cams.length>0 ? `${cams.length} camera(s) found` : 'No cameras detected')
    } catch (e) { update('camera', STATUS.WARN, 'Could not enumerate: ' + e.message) }

    await delay(300)
    try {
      const r = await fetch('http://localhost:3001/api/info', { signal: AbortSignal.timeout(2000) })
      if (r.ok) { const i = await r.json(); update('network', STATUS.OK, `LAN: ${i.ip}:${i.port}`) }
      else update('network', STATUS.WARN, 'Server reachable but info unavailable')
    } catch { update('network', STATUS.WARN, 'Could not resolve LAN IP') }

    await delay(400)
    setAllDone(true)
  }

  useEffect(() => {
    if (!allDone) return
    const fail = checks.some(c => c.status===STATUS.FAIL)
    setHasFail(fail)
    if (!fail && skipOnSuccess) setTimeout(() => onComplete?.(true), 700)
  }, [allDone, checks, skipOnSuccess, onComplete])

  const statusColor = s => s===STATUS.OK ? '#3A7D54' : s===STATUS.WARN ? 'var(--crimson)' : s===STATUS.FAIL ? '#C53030' : 'rgba(122,24,24,0.3)'
  const statusIcon  = s => s===STATUS.OK ? '✓' : s===STATUS.WARN ? '!' : s===STATUS.FAIL ? '✗' : '…'

  return (
    <div className="screen grain" style={{ background:'var(--bg-gradient)' }}>
      <motion.div initial={{ opacity:0, y:24 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.7 }}
        style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:36, maxWidth:440, width:'100%', padding:'0 40px', zIndex:1 }}>

        {/* Logo area */}
        <div style={{ textAlign:'center' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:8, marginBottom:12 }}>
            <div style={{ width:7, height:7, borderRadius:'50%', background:'var(--crimson)' }} />
            <span style={{ fontFamily:'Syne', fontSize:11, letterSpacing:'0.45em', color:'var(--crimson)', textTransform:'uppercase', opacity:0.8 }}>KRIA TECH</span>
          </div>
          <h1 style={{ fontFamily:'Cormorant Garamond', fontSize:42, fontWeight:600, color:'var(--text)', margin:'0 0 6px', letterSpacing:'-0.02em' }}>PhotoBooth Kiosk</h1>
          <p style={{ fontFamily:'Syne', fontSize:12, color:'var(--text-muted)', margin:0, letterSpacing:'0.1em' }}>System startup check</p>
        </div>

        {/* Check list */}
        <div style={{ width:'100%', display:'flex', flexDirection:'column', gap:9 }}>
          {checks.map((check, i) => (
            <motion.div key={check.id} initial={{ opacity:0, x:-16 }} animate={{ opacity:1, x:0 }} transition={{ delay:i*0.15, duration:0.4 }}
              className={check.status===STATUS.PENDING ? 'glass-subtle' : 'glass'}
              style={{ borderRadius:10, padding:'13px 16px', display:'flex', alignItems:'center', gap:13, border:`1px solid ${check.status===STATUS.PENDING ? 'rgba(255,255,255,0.5)' : statusColor(check.status)+'40'}`, transition:'border-color 0.4s ease' }}>
              <div style={{ width:30, height:30, borderRadius:'50%', background: check.status===STATUS.PENDING ? 'rgba(122,24,24,0.06)' : statusColor(check.status)+'18', border:`1.5px solid ${statusColor(check.status)}`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, transition:'all 0.3s ease' }}>
                {check.status===STATUS.PENDING
                  ? <motion.div animate={{ rotate:360 }} transition={{ duration:1, repeat:Infinity, ease:'linear' }} style={{ width:11,height:11,borderRadius:'50%',border:'1.5px solid rgba(122,24,24,0.2)',borderTopColor:'var(--crimson)' }} />
                  : <span style={{ fontSize:13, color:statusColor(check.status), fontWeight:700 }}>{statusIcon(check.status)}</span>
                }
              </div>
              <div style={{ flex:1, minWidth:0 }}>
                <p style={{ fontFamily:'Syne', fontSize:13, color:'var(--text)', margin:0, fontWeight:600 }}>{check.label}</p>
                {check.detail && <p style={{ fontFamily:'JetBrains Mono', fontSize:10, color:statusColor(check.status), margin:'2px 0 0', opacity:0.75, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{check.detail}</p>}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Action */}
        <AnimatePresence>
          {allDone && (
            <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }}
              style={{ textAlign:'center', display:'flex', flexDirection:'column', gap:12, width:'100%' }}>
              {hasFail ? (
                <>
                  <p style={{ fontFamily:'Syne', fontSize:12, color:'#C53030', margin:0 }}>Some checks failed. The app may not work correctly.</p>
                  <div style={{ display:'flex', gap:10 }}>
                    <button onClick={() => { setChecks(CHECKS.map(c=>({...c,status:STATUS.PENDING,detail:''}))); setAllDone(false); setHasFail(false); runChecks() }}
                      className="btn-touch btn-ghost" style={{ flex:1, padding:'13px', fontSize:11, letterSpacing:'0.15em', borderRadius:8, cursor:'pointer' }}>
                      ↺ Retry
                    </button>
                    <button onClick={() => onComplete?.(false)}
                      className="btn-touch btn-primary" style={{ flex:1, padding:'13px', fontSize:11, letterSpacing:'0.15em', borderRadius:8, cursor:'pointer' }}>
                      Continue Anyway
                    </button>
                  </div>
                </>
              ) : (
                <motion.p initial={{ opacity:0 }} animate={{ opacity:1 }}
                  style={{ fontFamily:'Syne', fontSize:12, color:'#3A7D54', margin:0, letterSpacing:'0.15em', textTransform:'uppercase' }}>
                  ✓ All systems ready — launching…
                </motion.p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
function delay(ms) { return new Promise(r => setTimeout(r, ms)) }
