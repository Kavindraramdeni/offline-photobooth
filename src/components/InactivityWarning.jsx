import React, { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

export default function InactivityWarning({
  active,
  onTimeout,
  enabled = true,
  timeoutSeconds = 120,
  warningSeconds = 15,
}) {
  const resetAtMs   = timeoutSeconds * 1000
  const warningAtMs = Math.max(0, resetAtMs - warningSeconds * 1000)
  const warningDurationS = Math.max(1, warningSeconds)

  const [visible,      setVisible]      = useState(false)
  const [countdown,    setCountdown]    = useState(warningDurationS)
  const [lastActivity, setLastActivity] = useState(Date.now())

  const dismiss = useCallback(() => {
    setVisible(false)
    setLastActivity(Date.now())
    setCountdown(warningDurationS)
  }, [warningDurationS])

  useEffect(() => {
    if (!active || !enabled) return
    const handleActivity = () => { if (visible) dismiss(); else setLastActivity(Date.now()) }
    const events = ['touchstart','mousedown','keydown']
    events.forEach(e => window.addEventListener(e, handleActivity, { passive:true }))
    return () => events.forEach(e => window.removeEventListener(e, handleActivity))
  }, [active, enabled, visible, dismiss])

  useEffect(() => {
    if (!active || !enabled) { setVisible(false); return }
    const iv = setInterval(() => {
      const elapsed = Date.now() - lastActivity
      if (elapsed >= resetAtMs) {
        setVisible(false)
        onTimeout?.()
      } else if (elapsed >= warningAtMs) {
        setCountdown(Math.max(0, Math.ceil((resetAtMs - elapsed) / 1000)))
        setVisible(true)
      }
    }, 250)
    return () => clearInterval(iv)
  }, [active, enabled, lastActivity, onTimeout, resetAtMs, warningAtMs])

  useEffect(() => {
    if (active && enabled) {
      setLastActivity(Date.now())
      setVisible(false)
      setCountdown(warningDurationS)
    }
  }, [active, enabled, warningDurationS])

  const progress = (countdown / warningDurationS) * 100
  const circ     = 2 * Math.PI * 32

  if (!enabled) return null

  return (
    <AnimatePresence>
      {visible && (
        <motion.div key="inactivity"
          initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} transition={{ duration:0.35 }}
          onClick={dismiss} onTouchStart={e => { e.stopPropagation(); dismiss() }}
          style={{ position:'fixed', inset:0, zIndex:9000, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'rgba(237,228,216,0.6)', backdropFilter:'blur(20px)' }}>

          <motion.div initial={{ opacity:0, scale:0.92, y:24 }} animate={{ opacity:1, scale:1, y:0 }} exit={{ opacity:0, scale:0.95, y:-16 }}
            transition={{ duration:0.4, ease:[0.25,0.1,0.25,1] }}
            className="glass-strong"
            style={{ borderRadius:24, padding:'48px 44px', maxWidth:420, width:'92vw', display:'flex', flexDirection:'column', alignItems:'center', gap:24 }}>

            {/* Countdown ring */}
            <div style={{ position:'relative', width:84, height:84 }}>
              <svg width="84" height="84" viewBox="0 0 84 84" style={{ transform:'rotate(-90deg)', position:'absolute', inset:0 }}>
                <circle cx="42" cy="42" r="32" fill="none" stroke="rgba(122,24,24,0.1)" strokeWidth="3"/>
                <motion.circle cx="42" cy="42" r="32" fill="none" stroke="var(--crimson)" strokeWidth="3" strokeLinecap="round"
                  strokeDasharray={circ} style={{ strokeDashoffset:0 }}
                  animate={{ strokeDashoffset: circ * (1 - progress / 100) }} transition={{ duration:0.3, ease:'linear' }} />
              </svg>
              <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center' }}>
                <AnimatePresence mode="wait">
                  <motion.span key={countdown} initial={{ opacity:0, scale:1.4 }} animate={{ opacity:1, scale:1 }} exit={{ opacity:0, scale:0.6 }} transition={{ duration:0.25 }}
                    style={{ fontFamily:'JetBrains Mono', fontSize:26, fontWeight:500, color: countdown<=3 ? '#C53030' : 'var(--crimson)' }}>
                    {countdown}
                  </motion.span>
                </AnimatePresence>
              </div>
            </div>

            {/* Text */}
            <div style={{ textAlign:'center' }}>
              <h2 style={{ fontFamily:'Cormorant Garamond', fontSize:36, fontWeight:600, color:'var(--text)', margin:'0 0 10px' }}>Still there?</h2>
              <p style={{ fontFamily:'Syne', fontSize:13, color:'var(--text-mid)', margin:0, lineHeight:1.6 }}>
                Your session will reset in{' '}
                <span style={{ color: countdown<=3 ? '#C53030' : 'var(--crimson)', fontWeight:600 }}>{countdown}s</span>
                {' '}due to inactivity.
              </p>
            </div>

            {/* Button */}
            <motion.button
              onClick={e => { e.stopPropagation(); dismiss() }}
              onTouchStart={e => { e.stopPropagation(); dismiss() }}
              whileTap={{ scale:0.96 }}
              className="btn-touch btn-primary"
              style={{ padding:'15px 0', fontSize:13, letterSpacing:'0.16em', borderRadius:10, cursor:'pointer', width:'100%' }}>
              I'm Here — Continue
            </motion.button>
            <p style={{ fontFamily:'Syne', fontSize:10, color:'var(--text-faint)', margin:0, letterSpacing:'0.12em', textTransform:'uppercase' }}>
              Or tap anywhere to continue
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
