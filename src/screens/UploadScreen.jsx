import React, { useEffect, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { createSession, clearSession } from '../services/apiService'
import { connectAndSubscribe, disconnect } from '../services/wsService'

const STATE = { LOADING:'loading', WAITING:'waiting', ERROR:'error' }
const MAX_IMAGES = 10

export default function UploadScreen({ onImagesReceived, onBack, sessionId: extSid, setSessionId }) {
  const [state,          setState]          = useState(STATE.LOADING)
  const [qrCodeDataUrl,  setQrCodeDataUrl]  = useState(null)
  const [uploadUrl,      setUploadUrl]      = useState(null)
  const [localSessionId, setLocalSessionId] = useState(null)
  const [wsConnected,    setWsConnected]    = useState(false)
  const [errorMsg,       setErrorMsg]       = useState('')
  const [receivedImages, setReceivedImages] = useState([])
  const [pcUploading,    setPcUploading]    = useState(false)
  const [pcUploadError,  setPcUploadError]  = useState('')
  const receivedRef = useRef([])
  const seenIndexesRef = useRef(new Set())
  const fileInputRef = useRef(null)

  const initSession = useCallback(async () => {
    setState(STATE.LOADING); setErrorMsg('')
    receivedRef.current = []
    seenIndexesRef.current = new Set()
    setReceivedImages([])
    try {
      const data = await createSession()
      setQrCodeDataUrl(data.qrCodeDataUrl)
      setUploadUrl(data.uploadUrl)
      setLocalSessionId(data.sessionId)
      setSessionId?.(data.sessionId)
      connectAndSubscribe(
        data.sessionId,
        (msg) => {
          if (!msg?.imageDataUrl) return
          const idx = msg.imageIndex
          if (typeof idx === 'number') {
            if (seenIndexesRef.current.has(idx)) return
            seenIndexesRef.current.add(idx)
            const next = [...receivedRef.current]
            next[idx] = msg.imageDataUrl
            receivedRef.current = next.filter(Boolean)
          } else {
            receivedRef.current = [...receivedRef.current, msg.imageDataUrl]
          }
          setReceivedImages([...receivedRef.current])
        },
        setWsConnected,
      )
      setState(STATE.WAITING)
    } catch (err) {
      setErrorMsg('Could not connect to server. Make sure the kiosk service is running.')
      setState(STATE.ERROR)
    }
  }, [setSessionId])

  useEffect(() => { initSession(); return () => disconnect() }, []) // eslint-disable-line

  const handleBack = () => { if (localSessionId) clearSession(localSessionId); disconnect(); onBack?.() }
  const handleContinue = () => {
    if (receivedImages.length === 0) return
    onImagesReceived?.(receivedImages)
  }

  const handlePcUpload = async (e) => {
    const files = Array.from(e.target.files || []).filter(f => f.type.startsWith('image/'))
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (!files.length || !localSessionId) return

    setPcUploadError('')
    const room = MAX_IMAGES - receivedRef.current.length
    if (room <= 0) {
      setPcUploadError(`Maximum ${MAX_IMAGES} photos per session.`)
      return
    }

    setPcUploading(true)
    const toUpload = files.slice(0, room)

    try {
      for (let i = 0; i < toUpload.length; i++) {
        const formData = new FormData()
        formData.append('photo', toUpload[i])
        const res = await fetch(`http://localhost:3001/api/upload/${localSessionId}`, {
          method: 'POST',
          body: formData,
        })
        const data = await res.json()
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Upload failed for photo ${i + 1}`)
        }
      }
      if (files.length > room) {
        setPcUploadError(`Added ${room} photo${room > 1 ? 's' : ''}. Max ${MAX_IMAGES} total.`)
      }
    } catch (err) {
      setPcUploadError(err.message || 'Upload failed. Try again.')
    } finally {
      setPcUploading(false)
    }
  }

  const count = receivedImages.length
  const atMax = count >= MAX_IMAGES

  return (
    <div className="screen grain" style={{ background:'var(--bg-gradient)' }}>
      {/* Header */}
      <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}
        style={{ position:'absolute', top:0, left:0, right:0, display:'flex', justifyContent:'space-between', alignItems:'center', padding:'22px 40px', borderBottom:'1px solid rgba(122,24,24,0.08)', background:'rgba(255,252,248,0.5)', backdropFilter:'blur(16px)' }}>
        <button className="btn-touch btn-ghost" onClick={handleBack} style={{ padding:'7px 16px', fontSize:11, letterSpacing:'0.15em', borderRadius:6, cursor:'pointer' }}>← Back</button>
        <span style={{ fontFamily:'Syne', fontSize:11, letterSpacing:'0.3em', color:'var(--crimson)', textTransform:'uppercase', opacity:0.8 }}>✦ Upload Photos</span>
        <div style={{ display:'flex', alignItems:'center', gap:6 }}>
          <div style={{ width:7, height:7, borderRadius:'50%', background:wsConnected?'#3A7D54':'#C53030', boxShadow:`0 0 8px ${wsConnected?'rgba(58,125,84,0.6)':'rgba(197,48,48,0.6)'}`, transition:'all 0.5s ease' }} />
          <span style={{ fontFamily:'Syne', fontSize:10, color:'var(--text-muted)', letterSpacing:'0.15em' }}>{wsConnected?'LIVE':'CONNECTING'}</span>
        </div>
      </motion.div>

      <AnimatePresence mode="wait">
        {state === STATE.LOADING && (
          <motion.div key="loading" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
            style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:16 }}>
            <motion.div animate={{ rotate:360 }} transition={{ duration:1.2, repeat:Infinity, ease:'linear' }}
              style={{ width:44, height:44, borderRadius:'50%', border:'2px solid rgba(122,24,24,0.15)', borderTopColor:'var(--crimson)' }} />
            <p style={{ fontFamily:'Syne', fontSize:13, color:'var(--text-muted)', letterSpacing:'0.12em' }}>Generating QR code…</p>
          </motion.div>
        )}

        {state === STATE.WAITING && qrCodeDataUrl && (
          <motion.div key="waiting" initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}
            transition={{ duration:0.6 }}
            style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:28, zIndex:1, padding:'0 40px', maxWidth:680, width:'100%' }}>

            <div style={{ textAlign:'center' }}>
              <p style={{ fontFamily:'Syne', fontSize:11, letterSpacing:'0.35em', color:'var(--crimson)', textTransform:'uppercase', margin:'0 0 10px', opacity:0.7 }}>Step 2 — Upload Photos</p>
              <h2 style={{ fontFamily:'Cormorant Garamond', fontSize:'clamp(30px,4vw,50px)', fontWeight:500, color:'var(--text)', margin:0 }}>
                {count > 0 ? `${count} photo${count > 1 ? 's' : ''} received` : 'Upload your photos'}
              </h2>
            </div>

            {/* Upload from this PC */}
            {!atMax && (
              <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:10, width:'100%', maxWidth:340 }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp,image/heic"
                  multiple
                  style={{ display:'none' }}
                  onChange={handlePcUpload}
                />
                <motion.button
                  className="btn-touch btn-primary"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={pcUploading}
                  whileTap={{ scale: pcUploading ? 1 : 0.98 }}
                  style={{
                    width:'100%', padding:'16px 24px', fontSize:13, letterSpacing:'0.12em',
                    borderRadius:10, cursor: pcUploading ? 'wait' : 'pointer',
                    opacity: pcUploading ? 0.7 : 1,
                    display:'flex', alignItems:'center', justifyContent:'center', gap:10,
                  }}
                >
                  {pcUploading ? (
                    <>
                      <motion.div animate={{ rotate:360 }} transition={{ duration:0.8, repeat:Infinity, ease:'linear' }}
                        style={{ width:16, height:16, borderRadius:'50%', border:'2px solid rgba(255,255,255,0.3)', borderTopColor:'#fff' }} />
                      Uploading…
                    </>
                  ) : (
                    <>💻 Upload from this PC</>
                  )}
                </motion.button>
                <p style={{ fontFamily:'Syne', fontSize:10, color:'var(--text-muted)', margin:0, textAlign:'center' }}>
                  Choose photos saved on this kiosk · up to {MAX_IMAGES} total
                </p>
                {pcUploadError && (
                  <p style={{ fontFamily:'Syne', fontSize:11, color:'#C53030', margin:0, textAlign:'center' }}>{pcUploadError}</p>
                )}
              </div>
            )}

            {/* Divider */}
            {!atMax && (
              <div style={{ display:'flex', alignItems:'center', gap:16, width:'100%', maxWidth:340 }}>
                <div style={{ flex:1, height:1, background:'rgba(122,24,24,0.15)' }} />
                <span style={{ fontFamily:'Syne', fontSize:10, letterSpacing:'0.2em', color:'var(--text-muted)', textTransform:'uppercase' }}>or scan phone</span>
                <div style={{ flex:1, height:1, background:'rgba(122,24,24,0.15)' }} />
              </div>
            )}

            {/* QR code */}
            <motion.div animate={{ boxShadow:['0 8px 40px rgba(122,24,24,0.08)','0 12px 60px rgba(122,24,24,0.16)','0 8px 40px rgba(122,24,24,0.08)'] }} transition={{ duration:3, repeat:Infinity }}
              className="glass-strong"
              style={{ borderRadius:20, padding:20, position:'relative' }}>
              <img src={qrCodeDataUrl} alt="Scan QR" style={{ width:200, height:200, display:'block', borderRadius:8 }} />
              {[{top:0,left:0,bw:'2.5px 0 0 2.5px'},{top:0,right:0,bw:'2.5px 2.5px 0 0'},{bottom:0,left:0,bw:'0 0 2.5px 2.5px'},{bottom:0,right:0,bw:'0 2.5px 2.5px 0'}].map((s,i) => (
                <div key={i} style={{ position:'absolute',...s, width:22, height:22, borderColor:'var(--crimson)', borderStyle:'solid', borderWidth:s.bw }} />
              ))}
            </motion.div>

            {/* Received thumbnails */}
            <AnimatePresence>
              {count > 0 && (
                <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }}
                  style={{ display:'flex', flexWrap:'wrap', gap:10, justifyContent:'center', maxWidth:480 }}>
                  {receivedImages.map((url, i) => (
                    <div key={i} style={{ width:72, height:72, borderRadius:8, overflow:'hidden', border:'2px solid rgba(122,24,24,0.25)', position:'relative' }}>
                      <img src={url} alt={`Photo ${i + 1}`} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                      <span style={{ position:'absolute', bottom:3, right:5, fontFamily:'Syne', fontSize:9, color:'#fff', textShadow:'0 1px 3px rgba(0,0,0,0.8)' }}>{i + 1}</span>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Waiting indicator */}
            <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:12 }}>
              {!atMax && (
                <div style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 22px', background:'rgba(122,24,24,0.06)', border:'1px solid rgba(122,24,24,0.15)', borderRadius:30 }}>
                  <div style={{ display:'flex', gap:4 }}>
                    {[0,1,2].map(i => (
                      <motion.div key={i} animate={{ opacity:[0.2,1,0.2], scale:[0.8,1,0.8] }} transition={{ duration:1.2, repeat:Infinity, delay:i*0.2 }}
                        style={{ width:5, height:5, borderRadius:'50%', background:'var(--crimson)' }} />
                    ))}
                  </div>
                  <span style={{ fontFamily:'Syne', fontSize:12, color:'var(--crimson)', letterSpacing:'0.1em', opacity:0.8 }}>
                    {count > 0 ? 'Waiting for more uploads…' : 'Waiting for upload'}
                  </span>
                </div>
              )}
              <p style={{ fontFamily:'Syne', fontSize:11, color:'var(--text-muted)', margin:0, textAlign:'center', lineHeight:1.7 }}>
                From your phone: open camera → scan QR → choose photos
              </p>
              {uploadUrl && <p style={{ fontFamily:'JetBrains Mono', fontSize:9, color:'var(--text-faint)', margin:0 }}>{uploadUrl}</p>}
            </div>

            {/* Continue button */}
            {count > 0 && (
              <motion.button
                initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }}
                className="btn-touch btn-primary"
                onClick={handleContinue}
                style={{ padding:'16px 48px', fontSize:13, letterSpacing:'0.15em', borderRadius:8, cursor:'pointer' }}
              >
                Edit {count} Photo{count > 1 ? 's' : ''} →
              </motion.button>
            )}
          </motion.div>
        )}

        {state === STATE.ERROR && (
          <motion.div key="error" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
            style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:20, maxWidth:480, textAlign:'center', padding:'0 40px' }}>
            <div className="glass-strong" style={{ borderRadius:20, padding:'40px', display:'flex', flexDirection:'column', alignItems:'center', gap:16 }}>
              <div style={{ width:60, height:60, borderRadius:'50%', background:'rgba(197,48,48,0.1)', border:'1.5px solid rgba(197,48,48,0.3)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:28 }}>!</div>
              <p style={{ fontFamily:'Cormorant Garamond', fontSize:28, color:'var(--text)', margin:0 }}>Connection Error</p>
              <p style={{ fontFamily:'Syne', fontSize:12, color:'var(--text-mid)', margin:0, lineHeight:1.6 }}>{errorMsg}</p>
              <button className="btn-touch btn-primary" onClick={initSession} style={{ padding:'13px 32px', fontSize:12, letterSpacing:'0.15em', borderRadius:8, cursor:'pointer' }}>
                Try Again
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
