import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

const RETURN_AFTER = 8

export default function ThankYouScreen({ onReset }) {
  const [countdown, setCountdown] = useState(RETURN_AFTER)

  useEffect(() => {
    const t = setInterval(() => setCountdown(p => { if (p <= 1) { clearInterval(t); onReset?.(); return 0 } return p - 1 }), 1000)
    return () => clearInterval(t)
  }, [onReset])

  const progress = ((RETURN_AFTER - countdown) / RETURN_AFTER) * 100
  const circ     = 2 * Math.PI * 28

  return (
    <div className="screen grain" style={{ background:'var(--bg-gradient)' }} onClick={onReset}>
      <div style={{ position:'absolute', top:'40%', left:'50%', transform:'translate(-50%,-50%)', width:600, height:600, borderRadius:'50%', background:'radial-gradient(circle, rgba(122,24,24,0.06) 0%, transparent 70%)', pointerEvents:'none' }} />

      {/* Header */}
      <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}
        style={{ position:'absolute', top:0, left:0, right:0, display:'flex', justifyContent:'center', alignItems:'center', padding:'22px 40px', borderBottom:'1px solid rgba(122,24,24,0.08)', background:'rgba(255,252,248,0.5)', backdropFilter:'blur(16px)' }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <div style={{ width:6, height:6, borderRadius:'50%', background:'var(--crimson)' }} />
          <span style={{ fontFamily:'Syne', fontSize:11, letterSpacing:'0.3em', color:'var(--crimson)', textTransform:'uppercase', opacity:0.8 }}>KRIA TECH PHOTO BOOTH</span>
        </div>
      </motion.div>

      {/* Main card */}
      <motion.div initial={{ opacity:0, y:32, scale:0.96 }} animate={{ opacity:1, y:0, scale:1 }} transition={{ delay:0.1, duration:0.7, ease:[0.25,0.1,0.25,1] }}
        className="glass-strong"
        style={{ borderRadius:28, padding:'52px 60px', display:'flex', flexDirection:'column', alignItems:'center', gap:28, maxWidth:520, width:'90vw' }}>

        {/* Check icon */}
        <motion.div initial={{ scale:0, opacity:0 }} animate={{ scale:1, opacity:1 }} transition={{ type:'spring', stiffness:260, damping:20, delay:0.2 }}
          style={{ width:88, height:88, borderRadius:'50%', background:'rgba(58,125,84,0.12)', border:'2px solid #3A7D54', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 0 40px rgba(58,125,84,0.2)' }}>
          <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
            <motion.path d="M9 22l9 9 17-17" stroke="#3A7D54" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
              initial={{ pathLength:0 }} animate={{ pathLength:1 }} transition={{ delay:0.35, duration:0.5 }} />
          </svg>
        </motion.div>

        {/* Headline */}
        <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.3, duration:0.7 }} style={{ textAlign:'center' }}>
          <h1 style={{ fontFamily:'Cormorant Garamond', fontSize:'clamp(52px,8vw,88px)', fontWeight:600, lineHeight:0.9, letterSpacing:'-0.02em', margin:'0 0 14px' }}>
            <span className="text-crimson-shimmer">Thank</span>
            <br />
            <span style={{ color:'var(--text)', fontStyle:'italic', fontWeight:300 }}>you!</span>
          </h1>
          <p style={{ fontFamily:'Syne', fontSize:13, color:'var(--text-mid)', margin:0, lineHeight:1.6 }}>
            Your photo is printing now.<br/>Please collect it from the print tray.
          </p>
        </motion.div>

        <div style={{ width:160, height:1, background:'linear-gradient(90deg,transparent,rgba(122,24,24,0.3),transparent)' }} />

        {/* Countdown */}
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:0.7 }}
          style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:12 }}>
          <div style={{ position:'relative', width:60, height:60 }}>
            <svg width="60" height="60" viewBox="0 0 60 60" style={{ transform:'rotate(-90deg)', position:'absolute', inset:0 }}>
              <circle cx="30" cy="30" r="28" fill="none" stroke="rgba(122,24,24,0.12)" strokeWidth="2.5"/>
              <motion.circle cx="30" cy="30" r="28" fill="none" stroke="var(--crimson)" strokeWidth="2.5" strokeLinecap="round"
                strokeDasharray={circ} style={{ strokeDashoffset: circ }}
                animate={{ strokeDashoffset: circ * (1 - progress / 100) }} transition={{ duration:0.5, ease:'linear' }} />
            </svg>
            <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center' }}>
              <span style={{ fontFamily:'JetBrains Mono', fontSize:16, fontWeight:500, color:'var(--crimson)' }}>{countdown}</span>
            </div>
          </div>
          <p style={{ fontFamily:'Syne', fontSize:11, letterSpacing:'0.18em', color:'var(--text-muted)', margin:0, textTransform:'uppercase', textAlign:'center' }}>
            Returning in {countdown}s · tap to restart now
          </p>
        </motion.div>
      </motion.div>

      {/* Bottom */}
      <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:1.2 }}
        style={{ position:'absolute', bottom:0, left:0, right:0, padding:'18px 40px', borderTop:'1px solid rgba(122,24,24,0.08)', background:'rgba(255,252,248,0.4)', backdropFilter:'blur(12px)', display:'flex', justifyContent:'center', gap:28 }}>
        {['High-Resolution Print','4×6 Photo Paper','Instant Delivery'].map((item,i) => (
          <div key={i} style={{ display:'flex', alignItems:'center', gap:7 }}>
            <div style={{ width:4, height:4, borderRadius:'50%', background:'rgba(122,24,24,0.3)' }} />
            <span style={{ fontFamily:'Syne', fontSize:10, color:'var(--text-faint)', letterSpacing:'0.15em', textTransform:'uppercase' }}>{item}</span>
          </div>
        ))}
      </motion.div>
    </div>
  )
}
