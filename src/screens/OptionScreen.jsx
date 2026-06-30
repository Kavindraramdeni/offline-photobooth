import React, { useEffect } from 'react'
import { motion } from 'framer-motion'

function OptionCard({ icon, title, subtitle, detail, onClick, delay }) {
  return (
    <motion.button
      initial={{ opacity:0, y:40 }} animate={{ opacity:1, y:0 }}
      transition={{ delay, duration:0.6, ease:[0.25,0.1,0.25,1] }}
      className="btn-touch glass"
      onClick={onClick}
      whileTap={{ scale:0.97 }}
      style={{
        borderRadius:20, padding:'44px 32px',
        display:'flex', flexDirection:'column', alignItems:'center', gap:20,
        cursor:'pointer', flex:1, minHeight:280, position:'relative', overflow:'hidden',
        border:'1.5px solid rgba(255,255,255,0.6)',
        transition:'box-shadow 0.3s ease, border-color 0.3s ease',
      }}
    >
      {/* Corner accents */}
      {[{top:14,left:14,bw:'1.5px 0 0 1.5px'},{top:14,right:14,bw:'1.5px 1.5px 0 0'},{bottom:14,left:14,bw:'0 0 1.5px 1.5px'},{bottom:14,right:14,bw:'0 1.5px 1.5px 0'}].map((s,i) => (
        <div key={i} style={{ position:'absolute', ...s, width:14, height:14, borderColor:'rgba(122,24,24,0.3)', borderStyle:'solid', borderWidth:s.bw }} />
      ))}

      <div style={{ width:88, height:88, borderRadius:'50%', background:'rgba(122,24,24,0.08)', border:'1.5px solid rgba(122,24,24,0.2)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
        {icon}
      </div>

      <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:8 }}>
        <h2 style={{ fontFamily:'Cormorant Garamond', fontSize:32, fontWeight:600, color:'var(--text)', margin:0 }}>{title}</h2>
        <p style={{ fontFamily:'Syne', fontSize:12, color:'var(--text-mid)', margin:0, textAlign:'center', lineHeight:1.5 }}>{subtitle}</p>
      </div>

      <div style={{ marginTop:'auto', padding:'6px 16px', background:'rgba(122,24,24,0.08)', border:'1px solid rgba(122,24,24,0.2)', borderRadius:20 }}>
        <span style={{ fontFamily:'Syne', fontSize:10, letterSpacing:'0.2em', color:'var(--crimson)', textTransform:'uppercase' }}>{detail}</span>
      </div>
    </motion.button>
  )
}

const UploadIcon = () => (
  <svg width="42" height="42" viewBox="0 0 44 44" fill="none">
    <path d="M8 30v4a2 2 0 002 2h24a2 2 0 002-2v-4" stroke="var(--crimson)" strokeWidth="1.8" strokeLinecap="round"/>
    <path d="M22 28V8" stroke="var(--crimson)" strokeWidth="1.8" strokeLinecap="round"/>
    <path d="M14 16l8-8 8 8" stroke="var(--crimson)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    <rect x="6" y="6" width="7" height="7" rx="1" stroke="var(--crimson)" strokeWidth="1.2" fill="none" opacity="0.4"/>
    <rect x="31" y="6" width="7" height="7" rx="1" stroke="var(--crimson)" strokeWidth="1.2" fill="none" opacity="0.4"/>
    <rect x="6" y="31" width="7" height="7" rx="1" stroke="var(--crimson)" strokeWidth="1.2" fill="none" opacity="0.4"/>
  </svg>
)

const CameraIcon = () => (
  <svg width="42" height="42" viewBox="0 0 44 44" fill="none">
    <path d="M16 10l3-4h6l3 4h5a3 3 0 013 3v20a3 3 0 01-3 3H11a3 3 0 01-3-3V13a3 3 0 013-3h5z" stroke="var(--crimson)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="22" cy="22" r="6" stroke="var(--crimson)" strokeWidth="1.8"/>
    <circle cx="35" cy="15" r="2" fill="var(--crimson)" opacity="0.5"/>
  </svg>
)

export default function OptionScreen({ onUpload, onCapture, onBack, settings = {} }) {
  const showUpload  = settings.enableUpload  !== false
  const showCapture = settings.enableCapture !== false

  useEffect(() => {
    if (showUpload && !showCapture) onUpload?.()
    else if (!showUpload && showCapture) onCapture?.()
  }, [showUpload, showCapture]) // eslint-disable-line

  if (!showUpload && !showCapture) {
    return (
      <div className="screen grain" style={{ background:'var(--bg-gradient)' }}>
        <div className="glass-strong" style={{ borderRadius:20, padding:'48px 40px', maxWidth:440, textAlign:'center' }}>
          <p style={{ fontFamily:'Cormorant Garamond', fontSize:36, color:'var(--text)', margin:'0 0 12px' }}>No options available</p>
          <p style={{ fontFamily:'Syne', fontSize:13, color:'var(--text-mid)', lineHeight:1.6 }}>Both Upload and Capture are disabled. Open the admin panel and enable at least one.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="screen grain" style={{ background:'var(--bg-gradient)' }}>
      {/* Header */}
      <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}
        style={{ position:'absolute', top:0, left:0, right:0, display:'flex', justifyContent:'space-between', alignItems:'center', padding:'22px 40px', borderBottom:'1px solid rgba(122,24,24,0.08)', background:'rgba(255,252,248,0.5)', backdropFilter:'blur(16px)' }}>
        <button className="btn-touch btn-ghost" onClick={onBack} style={{ padding:'7px 16px', fontSize:11, letterSpacing:'0.15em', borderRadius:6, cursor:'pointer' }}>← Back</button>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <div style={{ width:6, height:6, borderRadius:'50%', background:'var(--crimson)' }} />
          <span style={{ fontFamily:'Syne', fontSize:11, letterSpacing:'0.3em', color:'var(--crimson)', textTransform:'uppercase', opacity:0.8 }}>KRIA TECH PHOTO BOOTH</span>
        </div>
        <div style={{ width:80 }} />
      </motion.div>

      <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:36, padding:'0 48px', maxWidth:860, width:'100%', zIndex:1 }}>
        <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.15, duration:0.7 }} style={{ textAlign:'center' }}>
          <p style={{ fontFamily:'Syne', fontSize:11, letterSpacing:'0.35em', color:'var(--crimson)', textTransform:'uppercase', margin:'0 0 10px', opacity:0.7 }}>Step 1 — Choose</p>
          <h1 style={{ fontFamily:'Cormorant Garamond', fontSize:'clamp(32px,5vw,54px)', fontWeight:500, color:'var(--text)', margin:0 }}>
            How would you like to add your photos?
          </h1>
        </motion.div>
        <div style={{ display:'flex', gap:20, width:'100%' }}>
          {showUpload && (
            <OptionCard delay={0.3} icon={<UploadIcon />} title="Upload Photos" subtitle="Scan the QR code and send one or more photos from your phone gallery" detail="Up to 10 photos" onClick={onUpload} />
          )}
          {showCapture && (
            <OptionCard delay={0.45} icon={<CameraIcon />} title="Capture Photo" subtitle="Use the kiosk camera for an instant portrait or group photo" detail="Live Camera" onClick={onCapture} />
          )}
        </div>
      </div>
    </div>
  )
}
