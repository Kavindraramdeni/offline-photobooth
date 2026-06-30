import React, { useEffect, useRef, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const COUNTDOWN_FROM = 5
const CAM_STATE = { LOADING:'loading', READY:'ready', COUNTDOWN:'countdown', CAPTURED:'captured', ERROR:'error' }
const getSavedCameraId = () => { try { return sessionStorage.getItem('selectedCameraId') || null } catch { return null } }
const saveSelectedCameraId = (id) => { try { sessionStorage.setItem('selectedCameraId', id) } catch {} }

function cleanLabel(label) {
  if (!label) return 'Unknown Camera'
  let c = label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/gi, '').replace(/^FaceTime /i, '')
  return c.length > 36 ? c.slice(0, 34) + '…' : c.trim()
}

export default function CaptureScreen({ onImageCaptured, onBack }) {
  const videoRef     = useRef(null)
  const canvasRef    = useRef(null)
  const streamRef    = useRef(null)
  const cntdwnRef    = useRef(null)

  const [camState,       setCamState]       = useState(CAM_STATE.LOADING)
  const [countdown,      setCountdown]      = useState(COUNTDOWN_FROM)
  const [capturedUrl,    setCapturedUrl]    = useState(null)
  const [errorMsg,       setErrorMsg]       = useState('')
  const [cameras,        setCameras]        = useState([])
  const [activeCamId,    setActiveCamId]    = useState(getSavedCameraId)
  const [showPicker,     setShowPicker]     = useState(false)

  const loadCameraList = useCallback(async () => {
    try {
      const devs = await navigator.mediaDevices.enumerateDevices()
      const cams = devs.filter(d => d.kind==='videoinput').map((d,i) => ({ deviceId:d.deviceId, label:d.label||`Camera ${i+1}` }))
      setCameras(cams)
      if (!getSavedCameraId() && cams.length > 0) {
        const pref = cams.find(c => /usb|dslr|webcam|logitech|canon|nikon|sony/i.test(c.label)) || cams[cams.length-1]
        setActiveCamId(pref.deviceId); saveSelectedCameraId(pref.deviceId)
      }
    } catch {}
  }, [])

  const startCamera = useCallback(async (deviceId) => {
    setCamState(CAM_STATE.LOADING); setErrorMsg('')
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null }
    const constraints = { audio:false, video: deviceId ? { deviceId:{ exact:deviceId }, width:{ ideal:1920 }, height:{ ideal:1080 } } : { width:{ ideal:1920 }, height:{ ideal:1080 }, facingMode:'user' } }
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.onloadedmetadata = () => { videoRef.current.play(); setCamState(CAM_STATE.READY); loadCameraList() }
      }
    } catch (err) {
      const msg = err.name==='NotFoundError' ? 'Camera not found. Check the connection.' : err.name==='NotAllowedError' ? 'Camera access denied.' : err.name==='NotReadableError' ? 'Camera in use by another app.' : `Camera error: ${err.message}`
      setErrorMsg(msg); setCamState(CAM_STATE.ERROR)
    }
  }, [loadCameraList])

  const switchCamera = useCallback((deviceId) => { setActiveCamId(deviceId); saveSelectedCameraId(deviceId); setShowPicker(false); setCapturedUrl(null); startCamera(deviceId) }, [startCamera])

  useEffect(() => { loadCameraList(); startCamera(getSavedCameraId()); return () => { streamRef.current?.getTracks().forEach(t=>t.stop()); clearInterval(cntdwnRef.current) } }, []) // eslint-disable-line

  const startCountdown = useCallback(() => {
    if (camState !== CAM_STATE.READY) return
    setCamState(CAM_STATE.COUNTDOWN); setCountdown(COUNTDOWN_FROM)
    let cur = COUNTDOWN_FROM
    cntdwnRef.current = setInterval(() => { cur -= 1; setCountdown(cur); if (cur <= 0) { clearInterval(cntdwnRef.current); captureFrame() } }, 1000)
  }, [camState]) // eslint-disable-line

  const captureFrame = useCallback(() => {
    const video = videoRef.current; const canvas = canvasRef.current
    if (!video || !canvas) return
    canvas.width = video.videoWidth; canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    ctx.translate(canvas.width, 0); ctx.scale(-1, 1); ctx.drawImage(video, 0, 0)
    const url = canvas.toDataURL('image/jpeg', 0.95)
    setCapturedUrl(url); setCamState(CAM_STATE.CAPTURED)
  }, [])

  const handleRetake = useCallback(() => { setCapturedUrl(null); setCamState(CAM_STATE.READY) }, [])
  const handleUse    = useCallback(() => { if (capturedUrl) onImageCaptured?.(capturedUrl) }, [capturedUrl, onImageCaptured])

  const activeCam      = cameras.find(c => c.deviceId === activeCamId)
  const activeCamLabel = activeCam ? cleanLabel(activeCam.label) : 'Default Camera'

  return (
    <div className="screen" style={{ background:'#000', position:'relative' }}>
      <video ref={videoRef} style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover', transform:'scaleX(-1)', opacity: camState===CAM_STATE.CAPTURED ? 0 : 1, transition:'opacity 0.3s ease', zIndex:0 }} playsInline muted />
      {capturedUrl && <motion.img initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ duration:0.4 }} src={capturedUrl} style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover', zIndex:1 }} alt="Captured" />}
      <canvas ref={canvasRef} style={{ display:'none' }} />

      {/* Portrait frame overlay */}
      {(camState===CAM_STATE.READY || camState===CAM_STATE.COUNTDOWN) && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:0.5 }}
          style={{ position:'absolute', inset:0, zIndex:2, pointerEvents:'none' }}>
          <div style={{ position:'absolute', inset:0, background:'radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.55) 100%)' }} />
          <svg style={{ position:'absolute', inset:0, width:'100%', height:'100%' }} viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice" fill="none">
            <rect x="190" y="260" width="700" height="1050" rx="4" stroke="rgba(255,252,248,0.6)" strokeWidth="2" strokeDasharray="12 6" fill="none"/>
            <path d="M190 310 L190 260 L240 260" stroke="rgba(255,252,248,0.8)" strokeWidth="3" strokeLinecap="round"/>
            <path d="M840 260 L890 260 L890 310" stroke="rgba(255,252,248,0.8)" strokeWidth="3" strokeLinecap="round"/>
            <path d="M190 1260 L190 1310 L240 1310" stroke="rgba(255,252,248,0.8)" strokeWidth="3" strokeLinecap="round"/>
            <path d="M840 1310 L890 1310 L890 1260" stroke="rgba(255,252,248,0.8)" strokeWidth="3" strokeLinecap="round"/>
            <line x1="520" y1="765" x2="560" y2="765" stroke="rgba(255,252,248,0.5)" strokeWidth="1.5"/>
            <line x1="540" y1="745" x2="540" y2="785" stroke="rgba(255,252,248,0.5)" strokeWidth="1.5"/>
          </svg>
        </motion.div>
      )}

      {/* Loading */}
      <AnimatePresence>
        {camState===CAM_STATE.LOADING && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
            style={{ position:'absolute', inset:0, zIndex:10, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'rgba(237,228,216,0.95)', gap:20 }}>
            <motion.div animate={{ rotate:360 }} transition={{ duration:1.5, repeat:Infinity, ease:'linear' }}
              style={{ width:48, height:48, borderRadius:'50%', border:'2px solid rgba(122,24,24,0.15)', borderTopColor:'var(--crimson)' }} />
            <p style={{ fontFamily:'Syne', fontSize:13, color:'var(--text-muted)', letterSpacing:'0.15em' }}>Starting camera…</p>
          </motion.div>
        )}
        {camState===CAM_STATE.ERROR && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
            style={{ position:'absolute', inset:0, zIndex:10, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'var(--bg-gradient)', gap:24, padding:'0 48px' }}>
            <div className="glass-strong" style={{ borderRadius:24, padding:'44px', display:'flex', flexDirection:'column', alignItems:'center', gap:20, maxWidth:440 }}>
              <span style={{ fontSize:48 }}>📷</span>
              <p style={{ fontFamily:'Cormorant Garamond', fontSize:30, color:'var(--text)', margin:0, textAlign:'center' }}>Camera Unavailable</p>
              <p style={{ fontFamily:'Syne', fontSize:12, color:'var(--text-mid)', margin:0, textAlign:'center', lineHeight:1.7 }}>{errorMsg}</p>
              <div style={{ display:'flex', gap:12 }}>
                <button className="btn-touch btn-ghost" onClick={onBack} style={{ padding:'12px 24px', fontSize:11, letterSpacing:'0.15em', borderRadius:8, cursor:'pointer' }}>← Back</button>
                <button className="btn-touch btn-primary" onClick={() => startCamera(activeCamId)} style={{ padding:'12px 24px', fontSize:11, letterSpacing:'0.15em', borderRadius:8, cursor:'pointer' }}>Retry</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Countdown */}
      <AnimatePresence>
        {camState===CAM_STATE.COUNTDOWN && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
            style={{ position:'absolute', inset:0, zIndex:15, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'rgba(0,0,0,0.35)', backdropFilter:'blur(2px)' }}>
            <AnimatePresence mode="wait">
              <motion.span key={countdown} initial={{ opacity:0, scale:2.5, y:-20 }} animate={{ opacity:1, scale:1, y:0 }} exit={{ opacity:0, scale:0.4, y:20 }} transition={{ duration:0.35, ease:[0.25,0.1,0.25,1] }}
                style={{ fontFamily:'Cormorant Garamond', fontSize:200, fontWeight:300, color:'rgba(255,252,248,0.95)', lineHeight:1, textShadow:'0 0 80px rgba(255,255,255,0.4)', display:'block' }}>
                {countdown > 0 ? countdown : ''}
              </motion.span>
            </AnimatePresence>
            <motion.p initial={{ opacity:0 }} animate={{ opacity:0.7 }} style={{ fontFamily:'Syne', fontSize:14, letterSpacing:'0.3em', color:'#fff', margin:0, textTransform:'uppercase', marginTop:20 }}>
              Get ready…
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Flash */}
      <AnimatePresence>
        {camState===CAM_STATE.CAPTURED && (
          <motion.div initial={{ opacity:1 }} animate={{ opacity:0 }} transition={{ duration:0.4 }}
            style={{ position:'absolute', inset:0, background:'rgba(255,252,248,0.9)', zIndex:15, pointerEvents:'none' }} />
        )}
      </AnimatePresence>

      {/* Top bar */}
      <div style={{ position:'absolute', top:28, left:0, right:0, zIndex:20, display:'flex', justifyContent:'space-between', alignItems:'center', padding:'0 40px' }}>
        <motion.button initial={{ opacity:0, y:-20 }} animate={{ opacity:1, y:0 }} onClick={onBack}
          style={{ background:'rgba(0,0,0,0.45)', backdropFilter:'blur(12px)', border:'1px solid rgba(255,255,255,0.2)', borderRadius:8, padding:'9px 18px', color:'rgba(255,255,255,0.85)', fontFamily:'Syne', fontSize:11, letterSpacing:'0.2em', textTransform:'uppercase', cursor:'pointer', display:'flex', alignItems:'center', gap:8 }}>
          ← Back
        </motion.button>

        {cameras.length > 1 && (camState===CAM_STATE.READY || camState===CAM_STATE.ERROR) && (
          <motion.div initial={{ opacity:0, y:-20 }} animate={{ opacity:1, y:0 }} style={{ position:'relative' }}>
            <button onClick={() => setShowPicker(v => !v)}
              style={{ background:'rgba(0,0,0,0.45)', backdropFilter:'blur(12px)', border:'1px solid rgba(255,255,255,0.25)', borderRadius:8, padding:'9px 16px', color:'rgba(255,255,255,0.85)', fontFamily:'Syne', fontSize:11, letterSpacing:'0.12em', cursor:'pointer', display:'flex', alignItems:'center', gap:8, textTransform:'uppercase' }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M6 2l1.5-2h1L10 2h3a1 1 0 011 1v9a1 1 0 01-1 1H3a1 1 0 01-1-1V3a1 1 0 011-1h3z" stroke="rgba(255,255,255,0.85)" strokeWidth="1.2" fill="none"/><circle cx="8" cy="7.5" r="2.5" stroke="rgba(255,255,255,0.85)" strokeWidth="1.2"/></svg>
              {activeCamLabel}
              <span style={{ opacity:0.5, fontSize:9 }}>{showPicker ? '▲' : '▼'}</span>
            </button>
            <AnimatePresence>
              {showPicker && (
                <motion.div initial={{ opacity:0, y:-8, scale:0.97 }} animate={{ opacity:1, y:0, scale:1 }} exit={{ opacity:0, y:-8, scale:0.97 }} transition={{ duration:0.18 }}
                  style={{ position:'absolute', top:'calc(100% + 8px)', right:0, background:'rgba(237,228,216,0.95)', backdropFilter:'blur(20px)', border:'1px solid rgba(255,255,255,0.6)', borderRadius:12, minWidth:260, overflow:'hidden', zIndex:100, boxShadow:'0 16px 48px rgba(122,24,24,0.15)' }}>
                  <p style={{ fontFamily:'Syne', fontSize:9, letterSpacing:'0.35em', color:'var(--crimson)', textTransform:'uppercase', margin:0, padding:'10px 16px 6px', opacity:0.7 }}>SELECT CAMERA</p>
                  {cameras.map((cam, i) => {
                    const isActive = cam.deviceId === activeCamId
                    return (
                      <button key={cam.deviceId} onClick={() => switchCamera(cam.deviceId)}
                        style={{ width:'100%', display:'flex', alignItems:'center', gap:11, padding:'11px 16px', background: isActive ? 'rgba(122,24,24,0.1)' : 'transparent', border:'none', borderTop: i>0 ? '1px solid rgba(122,24,24,0.07)' : 'none', cursor:'pointer', textAlign:'left' }}>
                        <div style={{ width:8, height:8, borderRadius:'50%', flexShrink:0, background: isActive ? 'var(--crimson)' : 'rgba(122,24,24,0.2)', boxShadow: isActive ? '0 0 8px rgba(122,24,24,0.5)' : 'none' }} />
                        <div>
                          <p style={{ fontFamily:'Syne', fontSize:12, color: isActive ? 'var(--text)' : 'var(--text-mid)', margin:0, fontWeight: isActive ? 600 : 400 }}>{cleanLabel(cam.label)}</p>
                          <p style={{ fontFamily:'JetBrains Mono', fontSize:9, color:'var(--text-faint)', margin:'2px 0 0' }}>{cam.deviceId.slice(0,20)}…</p>
                        </div>
                        {isActive && <span style={{ marginLeft:'auto', fontFamily:'Syne', fontSize:9, color:'var(--crimson)', letterSpacing:'0.1em' }}>ACTIVE</span>}
                      </button>
                    )
                  })}
                  <div style={{ height:6 }} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
        {cameras.length <= 1 && <div />}
      </div>

      {/* Bottom controls */}
      <div style={{ position:'absolute', bottom:40, left:0, right:0, zIndex:20, display:'flex', justifyContent:'center', alignItems:'center', gap:24 }}>
        <AnimatePresence mode="wait">
          {camState===CAM_STATE.READY && (
            <motion.div key="capture" initial={{ opacity:0, y:30 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:30 }} transition={{ duration:0.5 }}
              style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:16 }}>
              <p style={{ fontFamily:'Syne', fontSize:12, letterSpacing:'0.28em', color:'rgba(255,255,255,0.6)', margin:0, textTransform:'uppercase' }}>Position yourself in the frame</p>
              <motion.button onClick={startCountdown} whileTap={{ scale:0.93 }}
                style={{ width:88, height:88, borderRadius:'50%', background:'rgba(255,252,248,0.18)', border:'3px solid rgba(255,252,248,0.8)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', backdropFilter:'blur(8px)' }}>
                <div style={{ width:66, height:66, borderRadius:'50%', background:'rgba(255,252,248,0.9)' }} />
              </motion.button>
              <p style={{ fontFamily:'Syne', fontSize:11, letterSpacing:'0.22em', color:'rgba(255,255,255,0.45)', margin:0, textTransform:'uppercase' }}>Tap to capture</p>
            </motion.div>
          )}
          {camState===CAM_STATE.CAPTURED && (
            <motion.div key="after" initial={{ opacity:0, y:30 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }} transition={{ duration:0.5, delay:0.4 }}
              style={{ display:'flex', gap:16, alignItems:'center' }}>
              <button onClick={handleRetake} style={{ padding:'15px 32px', fontSize:12, letterSpacing:'0.15em', cursor:'pointer', fontFamily:'Syne', fontWeight:600, textTransform:'uppercase', background:'rgba(0,0,0,0.45)', backdropFilter:'blur(12px)', border:'1px solid rgba(255,255,255,0.25)', color:'rgba(255,255,255,0.85)', borderRadius:8 }}>↺ Retake</button>
              <button onClick={handleUse} className="btn-touch btn-primary" style={{ padding:'15px 40px', fontSize:12, letterSpacing:'0.15em', cursor:'pointer', borderRadius:8 }}>Use Photo →</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
