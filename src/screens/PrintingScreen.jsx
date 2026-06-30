import React, { useEffect, useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

export default function PrintingScreen({ printDataUrls = [], printDataUrl, onComplete }) {
  const urls = printDataUrls.length > 0
    ? printDataUrls
    : (printDataUrl ? [printDataUrl] : [])

  const [phase,       setPhase]       = useState('preparing')
  const [headline,    setHeadline]    = useState('Preparing your photo…')
  const [subline,     setSubline]     = useState('')
  const [progress,    setProgress]    = useState(5)
  const [currentPrint, setCurrentPrint] = useState(0)
  const hasRun = useRef(false)

  const total = urls.length
  const multi = total > 1

  useEffect(() => {
    if (hasRun.current) return
    hasRun.current = true
    runPrint()
  }, []) // eslint-disable-line

  async function runPrint() {
    if (total === 0) {
      setPhase('error')
      setHeadline('Nothing to print')
      setSubline('No photos were prepared.')
      await delay(3000)
      onComplete?.()
      return
    }

    setPhase('preparing')
    setHeadline(multi ? `Preparing ${total} photos…` : 'Preparing your photo…')
    setProgress(10)
    await delay(400)

    const printerName = (() => { try { return sessionStorage.getItem('selectedPrinter') || undefined } catch { return undefined } })()
    let lastResult = { success: true }
    let failedAt = 0

    for (let i = 0; i < total; i++) {
      setCurrentPrint(i + 1)
      setHeadline(multi ? `Printing photo ${i + 1} of ${total}…` : 'Sending to printer…')
      setSubline(printerName ? `→ ${printerName}` : 'Using default printer…')
      setProgress(10 + Math.round(((i + 0.5) / total) * 80))

      if (window.electronAPI?.printImage && urls[i]) {
        try {
          lastResult = await window.electronAPI.printImage(urls[i], printerName)
          if (!lastResult.success) { failedAt = i + 1; break }
        } catch (e) {
          lastResult = { success: false, error: String(e.message || e) }
          failedAt = i + 1
          break
        }
      } else {
        await delay(1500)
      }

      if (i < total - 1) await delay(800)
    }

    if (lastResult.success) {
      setProgress(100)
      setPhase('done')
      setHeadline(multi ? `All ${total} photos printed!` : 'Print complete!')
      setSubline(multi ? 'Collect your photos from the print tray ✦' : 'Collect your photo from the print tray ✦')
      await delay(2200)
      onComplete?.()
    } else {
      setProgress(100)
      setPhase('error')
      setHeadline(multi && failedAt > 0 ? `Print failed on photo ${failedAt}` : 'Print failed')
      setSubline(lastResult.error || 'Check your printer and try again.')
      await delay(5000)
      onComplete?.()
    }
  }

  const accentColor = phase==='done' ? '#3A7D54' : phase==='error' ? '#C53030' : 'var(--crimson)'

  return (
    <div className="screen grain" style={{ background:'var(--bg-gradient)' }}>
      {/* Header */}
      <div style={{ position:'absolute', top:0, left:0, right:0, display:'flex', justifyContent:'center', alignItems:'center', padding:'22px 40px', borderBottom:'1px solid rgba(122,24,24,0.08)', background:'rgba(255,252,248,0.5)', backdropFilter:'blur(16px)' }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <div style={{ width:6, height:6, borderRadius:'50%', background:'var(--crimson)' }} />
          <span style={{ fontFamily:'Syne', fontSize:11, letterSpacing:'0.3em', color:'var(--crimson)', textTransform:'uppercase', opacity:0.8 }}>KRIA TECH PHOTO BOOTH</span>
        </div>
      </div>

      {/* Main card */}
      <motion.div initial={{ opacity:0, y:24, scale:0.97 }} animate={{ opacity:1, y:0, scale:1 }} transition={{ duration:0.6 }}
        className="glass-strong"
        style={{ borderRadius:28, padding:'52px 56px', display:'flex', flexDirection:'column', alignItems:'center', gap:36, maxWidth:500, width:'90vw', zIndex:1 }}>

        {/* Icon area */}
        <AnimatePresence mode="wait">
          {phase === 'done' && (
            <motion.div key="done" initial={{ scale:0 }} animate={{ scale:1 }} transition={{ type:'spring', stiffness:280, damping:18 }}
              style={{ width:88, height:88, borderRadius:'50%', background:'rgba(58,125,84,0.12)', border:'2px solid #3A7D54', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 0 40px rgba(58,125,84,0.2)' }}>
              <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
                <motion.path d="M9 22l9 9 17-17" stroke="#3A7D54" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
                  initial={{ pathLength:0 }} animate={{ pathLength:1 }} transition={{ delay:0.15, duration:0.5 }} />
              </svg>
            </motion.div>
          )}
          {phase === 'error' && (
            <motion.div key="error" initial={{ scale:0 }} animate={{ scale:1 }} transition={{ type:'spring', stiffness:280, damping:18 }}
              style={{ width:88, height:88, borderRadius:'50%', background:'rgba(197,48,48,0.1)', border:'2px solid rgba(197,48,48,0.5)', display:'flex', alignItems:'center', justifyContent:'center' }}>
              <span style={{ fontFamily:'Cormorant Garamond', fontSize:48, color:'#C53030', lineHeight:1 }}>!</span>
            </motion.div>
          )}
          {(phase === 'preparing' || phase === 'printing') && (
            <motion.div key="printer" initial={{ opacity:0 }} animate={{ opacity:1 }}>
              <PrinterAnim active={phase==='printing' || currentPrint > 0} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Text */}
        <div style={{ textAlign:'center', display:'flex', flexDirection:'column', gap:10 }}>
          <AnimatePresence mode="wait">
            <motion.p key={headline} initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-10 }} transition={{ duration:0.3 }}
              style={{ fontFamily:'Cormorant Garamond', fontSize:'clamp(26px,4vw,42px)', fontWeight:500, color:accentColor, margin:0, transition:'color 0.4s ease' }}>
              {headline}
            </motion.p>
          </AnimatePresence>
          {subline && (
            <motion.p key={subline} initial={{ opacity:0 }} animate={{ opacity:1 }}
              style={{ fontFamily:'Syne', fontSize:12, color: phase==='error' ? '#C53030' : 'var(--text-mid)', margin:0, lineHeight:1.6 }}>
              {subline}
            </motion.p>
          )}
          {multi && phase !== 'done' && phase !== 'error' && total > 0 && (
            <p style={{ fontFamily:'Syne', fontSize:10, color:'var(--text-muted)', margin:0, letterSpacing:'0.1em' }}>
              {currentPrint} / {total}
            </p>
          )}
        </div>

        {/* Progress bar */}
        <div style={{ width:'100%', height:4, background:'rgba(122,24,24,0.1)', borderRadius:2, overflow:'hidden' }}>
          <motion.div animate={{ width:`${progress}%` }} transition={{ duration:0.6, ease:'easeOut' }}
            style={{ height:'100%', background: phase==='done' ? 'linear-gradient(90deg,#3A7D54,#5AAB7A)' : phase==='error' ? '#C53030' : 'linear-gradient(90deg,var(--crimson),var(--crimson-light))', borderRadius:2 }} />
        </div>

        {(phase === 'preparing' || phase === 'printing') && (
          <motion.p initial={{ opacity:0 }} animate={{ opacity:0.4 }} transition={{ delay:0.8 }}
            style={{ fontFamily:'Syne', fontSize:10, letterSpacing:'0.2em', color:'var(--text-muted)', margin:0, textTransform:'uppercase', textAlign:'center' }}>
            Please wait — do not touch the screen
          </motion.p>
        )}
      </motion.div>

      <style>{`
        @keyframes pb-paper { 0%{transform:translateY(0px)} 100%{transform:translateY(48px)} }
        @keyframes pb-scan  { 0%{top:3px;opacity:0} 10%{opacity:1} 90%{opacity:1} 100%{top:48px;opacity:0} }
        @keyframes pb-led   { 0%,100%{opacity:1} 50%{opacity:0.15} }
        .pb-paper { animation: pb-paper 1.6s ease-in-out infinite alternate; }
        .pb-scan  { animation: pb-scan 1.6s linear infinite; position:absolute; left:0; right:0; height:2px; background:linear-gradient(90deg,transparent,rgba(122,24,24,0.7),transparent); }
        .pb-led   { animation: pb-led 1s ease-in-out infinite; }
      `}</style>
    </div>
  )
}

function PrinterAnim({ active }) {
  return (
    <div style={{ position:'relative', width:120, height:120, display:'flex', alignItems:'center', justifyContent:'center' }}>
      <svg width="120" height="90" viewBox="0 0 120 90" style={{ position:'absolute', top:0, left:0 }}>
        <rect x="8" y="25" width="104" height="65" rx="7" fill="rgba(255,252,248,0.8)" stroke="rgba(122,24,24,0.2)" strokeWidth="1.5"/>
        <rect x="22" y="15" width="76" height="16" rx="2" fill="rgba(255,252,248,0.6)" stroke="rgba(122,24,24,0.12)" strokeWidth="1"/>
        <rect x="14" y="38" width="92" height="22" rx="2" fill="rgba(255,252,248,0.5)"/>
        <circle cx="26" cy="49" r="5" fill={active ? 'var(--crimson)' : '#3A7D54'} className={active ? 'pb-led' : ''} style={{ filter:`drop-shadow(0 0 4px ${active?'rgba(122,24,24,0.6)':'rgba(58,125,84,0.6)'})` }}/>
        <rect x="38" y="44" width="58" height="10" rx="2" fill="rgba(122,24,24,0.07)" stroke="rgba(122,24,24,0.15)" strokeWidth="1"/>
        <rect x="24" y="88" width="72" height="4" rx="1" fill="rgba(122,24,24,0.1)"/>
      </svg>
      {active && (
        <div className="pb-paper" style={{ position:'absolute', bottom:2, left:22, right:22, height:54, background:'rgba(255,252,248,0.9)', border:'1px solid rgba(122,24,24,0.1)', borderRadius:2, overflow:'hidden', boxShadow:'0 4px 12px rgba(122,24,24,0.08)' }}>
          <div className="pb-scan"/>
          <div style={{ position:'absolute', inset:4, background:'rgba(122,24,24,0.04)', borderRadius:1 }}/>
        </div>
      )}
    </div>
  )
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)) }
