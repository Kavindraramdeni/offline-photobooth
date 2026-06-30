import React, { useRef, useState, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import PhotoEditor from '../components/PhotoEditor'
import { exportPrintImage, exportPrintImageFromConfig, normaliseCustomSize, computeDisplayFrameSize } from '../utils/exportImage'
import { PRINT_SIZES, DEFAULT_SIZE_ID } from '../config/printSizes'

const MAX_IMAGES = 10

const getSavedSizeId = () => { try { return sessionStorage.getItem('printSizeId') || DEFAULT_SIZE_ID } catch { return DEFAULT_SIZE_ID } }
const saveSizeId     = (id) => { try { sessionStorage.setItem('printSizeId', id) } catch {} }

function makeDefaultConfig(dataUrl) {
  return { imageData: dataUrl, sizeId: getSavedSizeId(), rotationDeg: 0, transform: null }
}

function rotateDataUrl(dataUrl, degrees = 90) {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => {
      const swap = degrees % 180 !== 0
      const c = document.createElement('canvas')
      c.width  = swap ? img.height : img.width
      c.height = swap ? img.width  : img.height
      const ctx = c.getContext('2d')
      ctx.translate(c.width / 2, c.height / 2)
      ctx.rotate((degrees * Math.PI) / 180)
      ctx.drawImage(img, -img.width / 2, -img.height / 2)
      resolve(c.toDataURL('image/jpeg', 0.95))
    }
    img.src = dataUrl
  })
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export default function EditScreen({ images, source, onPrint, onBack, onReset }) {
  const editorRef = useRef(null)
  const fileInputRef = useRef(null)

  const [exporting,   setExporting]   = useState(false)
  const [rotating,    setRotating]    = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [configs,     setConfigs]     = useState(() => images.map(makeDefaultConfig))
  const [allSizes,    setAllSizes]    = useState(PRINT_SIZES)
  const [deleteIndex, setDeleteIndex] = useState(null)
  const [uploadError, setUploadError] = useState('')

  useEffect(() => {
    fetch('http://localhost:3001/api/custom-sizes')
      .then(r => r.ok ? r.json() : [])
      .then(custom => {
        const normalised = custom.map(normaliseCustomSize)
        setAllSizes([...PRINT_SIZES, ...normalised])
      })
      .catch(() => {})
  }, [])

  const updateConfig = useCallback((index, patch) => {
    setConfigs(prev => {
      const next = [...prev]
      next[index] = { ...next[index], ...patch }
      return next
    })
  }, [])

  const current = configs[activeIndex] || configs[0]
  const selectedSize = allSizes.find(s => s.id === current?.sizeId) || allSizes[0]
  const isCircle = selectedSize?.shape === 'circle'
  const frameRatio = isCircle ? 1 : (selectedSize.cropW / selectedSize.cropH)
  const frameSize = computeDisplayFrameSize(selectedSize)
  const { width: fW, height: fH } = frameSize

  const saveEditorState = useCallback(() => {
    const transform = editorRef.current?.getTransform()
    if (transform) updateConfig(activeIndex, { transform })
  }, [activeIndex, updateConfig])

  const switchToIndex = (index) => {
    if (index === activeIndex) return
    saveEditorState()
    setActiveIndex(index)
  }

  const handleSizeChange = id => {
    saveEditorState()
    updateConfig(activeIndex, { sizeId: id, transform: null })
    saveSizeId(id)
  }

  const handleRotate = useCallback(async () => {
    if (rotating || !current?.imageData) return
    setRotating(true)
    const rotated = await rotateDataUrl(current.imageData, 90)
    updateConfig(activeIndex, {
      imageData: rotated,
      rotationDeg: (current.rotationDeg + 90) % 360,
      transform: null,
    })
    setRotating(false)
  }, [rotating, current, activeIndex, updateConfig])

  const handleEditorChange = useCallback((transform) => {
    updateConfig(activeIndex, { transform })
  }, [activeIndex, updateConfig])

  const requestDelete = (index) => {
    saveEditorState()
    setDeleteIndex(index)
  }

  const cancelDelete = () => setDeleteIndex(null)

  const confirmDelete = () => {
    if (deleteIndex == null) return
    const next = configs.filter((_, i) => i !== deleteIndex)
    if (next.length === 0) {
      setDeleteIndex(null)
      onBack?.()
      return
    }
    setConfigs(next)
    setActiveIndex(prev => {
      if (prev > deleteIndex) return prev - 1
      if (prev >= next.length) return next.length - 1
      return prev
    })
    setDeleteIndex(null)
  }

  const handlePcUpload = async (e) => {
    const files = Array.from(e.target.files || []).filter(f => f.type.startsWith('image/'))
    if (!fileInputRef.current) return
    fileInputRef.current.value = ''
    if (!files.length) return

    setUploadError('')
    const room = MAX_IMAGES - configs.length
    if (room <= 0) {
      setUploadError(`Maximum ${MAX_IMAGES} photos allowed.`)
      return
    }

    try {
      const toAdd = files.slice(0, room)
      const dataUrls = await Promise.all(toAdd.map(readFileAsDataUrl))
      saveEditorState()
      setConfigs(prev => {
        setActiveIndex(prev.length)
        return [...prev, ...dataUrls.map(makeDefaultConfig)]
      })
      if (files.length > room) {
        setUploadError(`Added ${room} photo${room > 1 ? 's' : ''}. Max ${MAX_IMAGES} total.`)
      }
    } catch {
      setUploadError('Could not read one or more files.')
    }
  }

  const handlePrint = useCallback(async () => {
    if (exporting) return
    setExporting(true)
    try {
      const activeTransform = editorRef.current?.getTransform()
      const finalConfigs = configs.map((cfg, i) => {
        if (i !== activeIndex) return cfg
        return {
          ...cfg,
          sizeId: current.sizeId,
          imageData: current.imageData,
          transform: activeTransform || cfg.transform,
        }
      })

      const printDataUrls = []
      for (let i = 0; i < finalConfigs.length; i++) {
        const cfg = finalConfigs[i]
        const size = allSizes.find(s => s.id === cfg.sizeId) || allSizes[0]
        if (i === activeIndex && editorRef.current?.getImage()) {
          const img = editorRef.current.getImage()
          const t = cfg.transform || editorRef.current.getTransform()
          const fs = editorRef.current.getFrameSize()
          printDataUrls.push(await exportPrintImage(img, t, fs, size))
        } else {
          printDataUrls.push(await exportPrintImageFromConfig(cfg.imageData, cfg.transform, size))
        }
      }
      onPrint?.(printDataUrls)
    } catch (err) {
      console.error('[EditScreen] Export failed:', err)
      setExporting(false)
    }
  }, [exporting, onPrint, configs, activeIndex, current, allSizes])

  const multi = configs.length > 1
  const canAddMore = configs.length < MAX_IMAGES
  const printLabel = multi
    ? `Print All (${configs.length})`
    : `Print ${selectedSize?.shortLabel}`

  return (
    <div className="screen grain" style={{
      background: 'var(--bg-gradient)',
      flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start',
    }}>
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }}
        style={{
          width: '100%', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', padding: '16px 32px',
          background: 'rgba(255,252,248,0.6)', backdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(122,24,24,0.1)', flexShrink: 0, zIndex: 10,
        }}
      >
        <button className="btn-touch btn-ghost" onClick={onBack}
          style={{ padding: '7px 18px', fontSize: 11, letterSpacing: '0.15em', borderRadius: 6, cursor: 'pointer' }}>
          ← Back
        </button>
        <span style={{ fontFamily: 'Syne', fontSize: 11, letterSpacing: '0.3em', color: 'var(--crimson)', textTransform: 'uppercase', opacity: 0.7 }}>
          ✦ {configs.length > 1 ? `Photo ${activeIndex + 1} of ${configs.length}` : 'Adjust Your Photo'}
        </span>
        <button className="btn-touch" onClick={onReset}
          style={{ padding: '7px 16px', fontSize: 11, letterSpacing: '0.15em', background: 'rgba(197,48,48,0.08)', border: '1px solid rgba(197,48,48,0.25)', borderRadius: 6, color: '#C53030', fontFamily: 'Syne', cursor: 'pointer', textTransform: 'uppercase' }}>
          ✕ Reset
        </button>
      </motion.div>

      {/* Photo strip */}
      <motion.div
        initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
        style={{
          display: 'flex', gap: 10, padding: '12px 32px', overflowX: 'auto',
          width: '100%', flexShrink: 0, zIndex: 9,
          borderBottom: '1px solid rgba(122,24,24,0.08)',
          background: 'rgba(255,252,248,0.4)', alignItems: 'center',
        }}
      >
        {configs.map((cfg, i) => {
          const isActive = i === activeIndex
          const sz = allSizes.find(s => s.id === cfg?.sizeId)
          return (
            <div key={`${i}-${cfg.imageData?.slice(0, 32)}`} style={{ position: 'relative', flexShrink: 0 }}>
              <button
                onClick={() => switchToIndex(i)}
                style={{
                  width: 64, height: 64, borderRadius: 8, overflow: 'hidden',
                  border: `2px solid ${isActive ? 'var(--crimson)' : 'rgba(122,24,24,0.2)'}`,
                  cursor: 'pointer', padding: 0, position: 'relative', background: '#F5F0EB',
                  boxShadow: isActive ? '0 0 0 2px rgba(122,24,24,0.15)' : 'none',
                }}
              >
                <img src={cfg?.imageData} alt={`Photo ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                <span style={{
                  position: 'absolute', bottom: 2, left: 0, right: 0, textAlign: 'center',
                  fontFamily: 'Syne', fontSize: 8, color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.8)',
                  letterSpacing: '0.05em',
                }}>
                  {sz?.shortLabel || (i + 1)}
                </span>
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); requestDelete(i) }}
                aria-label={`Remove photo ${i + 1}`}
                style={{
                  position: 'absolute', top: -6, right: -6, width: 22, height: 22,
                  borderRadius: '50%', border: '1.5px solid rgba(197,48,48,0.4)',
                  background: '#FFF8F4', color: '#C53030', fontSize: 12, lineHeight: 1,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                }}
              >
                ×
              </button>
            </div>
          )
        })}

        {canAddMore && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp,image/heic"
              multiple
              style={{ display: 'none' }}
              onChange={handlePcUpload}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                flexShrink: 0, width: 64, height: 64, borderRadius: 8,
                border: '2px dashed rgba(122,24,24,0.35)', background: 'rgba(255,252,248,0.6)',
                cursor: 'pointer', display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: 2, padding: 4,
              }}
            >
              <span style={{ fontSize: 20, color: 'var(--crimson)', lineHeight: 1 }}>+</span>
              <span style={{ fontFamily: 'Syne', fontSize: 7, color: 'var(--text-muted)', letterSpacing: '0.05em', textAlign: 'center' }}>
                From PC
              </span>
            </button>
          </>
        )}
      </motion.div>

      {/* Body */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        gap: 40, flex: 1, width: '100%', padding: '20px 36px 0', zIndex: 1,
      }}>
        {/* Left: editor + controls */}
        <motion.div
          initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, flexShrink: 0 }}
        >
          <PhotoEditor
            key={`${activeIndex}-${current?.sizeId}-${current?.imageData?.length ?? 0}`}
            ref={editorRef}
            imageUrl={current?.imageData}
            frameWidth={fW}
            frameRatio={frameRatio}
            shape={selectedSize?.shape || 'rectangle'}
            onChange={handleEditorChange}
          />

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <motion.button
              className="btn-touch btn-ghost"
              onClick={handleRotate} disabled={rotating}
              whileTap={{ scale: 0.94 }}
              style={{ padding: '9px 20px', fontSize: 11, letterSpacing: '0.12em', borderRadius: 6, cursor: rotating ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', gap: 7 }}
            >
              <motion.span animate={{ rotate: current?.rotationDeg || 0 }} transition={{ duration: 0.35, ease: [0.25,0.1,0.25,1] }} style={{ display: 'inline-block' }}>
                ↻
              </motion.span>
              {rotating ? 'Rotating…' : 'Rotate 90°'}
            </motion.button>
            <button className="btn-touch btn-ghost" onClick={() => editorRef.current?.resetTransform()}
              style={{ padding: '9px 18px', fontSize: 11, letterSpacing: '0.12em', borderRadius: 6, cursor: 'pointer' }}>
              ⟲ Re-centre
            </button>
            <button
              className="btn-touch btn-ghost"
              onClick={() => requestDelete(activeIndex)}
              style={{ padding: '9px 18px', fontSize: 11, letterSpacing: '0.12em', borderRadius: 6, cursor: 'pointer', color: '#C53030', border: '1px solid rgba(197,48,48,0.25)' }}
            >
              🗑 Delete Photo
            </button>
          </div>

          <AnimatePresence>
            {isCircle && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="glass-subtle"
                style={{ borderRadius: 8, padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 10, maxWidth: fW }}>
                <span style={{ fontSize: 18 }}>⭕</span>
                <span style={{ fontFamily: 'Syne', fontSize: 10, color: 'var(--text-mid)', lineHeight: 1.5 }}>
                  Circle print — dashed line shows cut guide
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {!isCircle && selectedSize?.cropW < selectedSize?.paperW && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="glass-subtle"
                style={{ borderRadius: 8, padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 10, maxWidth: fW }}>
                <PaperDiagram size={selectedSize} />
                <span style={{ fontFamily: 'Syne', fontSize: 10, color: 'var(--text-mid)', lineHeight: 1.5 }}>
                  Centred on 6×4" paper with white border
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Right: size selector + hints */}
        <motion.div
          initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 288, width: '100%' }}
        >
          <div>
            <p style={stepLabel}>Step 3 — Frame</p>
            <h2 style={sectionTitle}>
              {multi ? <>Frame each<br />photo</> : <>Position<br />your photo</>}
            </h2>
            {multi && (
              <p style={{ fontFamily: 'Syne', fontSize: 10, color: 'var(--text-muted)', margin: '8px 0 0', lineHeight: 1.5 }}>
                Each photo can use a different print size. Tap × on a thumbnail or use Delete Photo.
              </p>
            )}
            {canAddMore && (
              <p style={{ fontFamily: 'Syne', fontSize: 10, color: 'var(--text-muted)', margin: '6px 0 0', lineHeight: 1.5 }}>
                Add more from this PC with the + button in the photo strip ({configs.length}/{MAX_IMAGES}).
              </p>
            )}
            {uploadError && (
              <p style={{ fontFamily: 'Syne', fontSize: 10, color: '#C53030', margin: '8px 0 0' }}>{uploadError}</p>
            )}
          </div>

          <div>
            <p style={stepLabel}>Print Size {multi ? `(Photo ${activeIndex + 1})` : ''}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {allSizes.map(size => {
                const isActive  = size.id === current?.sizeId
                const isCircSz  = size.shape === 'circle'
                const isSmall   = !isCircSz && (size.cropW < size.paperW || size.cropH < size.paperH)
                return (
                  <button key={size.id} onClick={() => handleSizeChange(size.id)}
                    className={isActive ? 'glass-strong' : 'glass-subtle'}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '11px 14px', borderRadius: 8, cursor: 'pointer', textAlign: 'left',
                      border: `1.5px solid ${isActive ? 'rgba(122,24,24,0.4)' : 'rgba(255,255,255,0.5)'}`,
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <SizeIcon size={size} active={isActive} />
                    <div style={{ flex: 1 }}>
                      <p style={{ fontFamily: 'Syne', fontSize: 12, fontWeight: isActive ? 700 : 400, color: isActive ? 'var(--text)' : 'var(--text-mid)', margin: 0 }}>
                        {size.label}
                      </p>
                      <p style={{ fontFamily: 'Syne', fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: isActive ? 'var(--crimson)' : 'var(--text-muted)', margin: '2px 0 0' }}>
                        {isCircSz ? 'Circle · centred on 6×4' : isSmall ? 'Small · centred on 6×4' : size.badge}
                      </p>
                    </div>
                    {isActive && <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--crimson)', flexShrink: 0 }} />}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="glass-subtle" style={{ borderRadius: 8, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 9 }}>
            {[['☞','Drag to reposition'], ['⊕','Pinch / scroll to zoom'], ['↻','Rotate 90°']].map(([icon, text]) => (
              <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 14, opacity: 0.4, width: 18, textAlign: 'center' }}>{icon}</span>
                <span style={{ fontFamily: 'Syne', fontSize: 11, color: 'var(--text-muted)' }}>{text}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Bottom print bar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
        style={{
          width: '100%', padding: '14px 40px',
          borderTop: '1px solid rgba(122,24,24,0.1)',
          background: 'rgba(255,252,248,0.7)', backdropFilter: 'blur(20px)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexShrink: 0, zIndex: 10, marginTop: 'auto',
        }}
      >
        <div>
          <p style={{ fontFamily: 'Syne', fontSize: 10, color: 'var(--text-faint)', letterSpacing: '0.15em', margin: 0, textTransform: 'uppercase' }}>
            {multi ? `Ready to print ${configs.length} photos` : 'Ready to print'}
          </p>
          <p style={{ fontFamily: 'Syne', fontSize: 12, color: 'var(--crimson)', margin: '2px 0 0', opacity: 0.7 }}>
            {multi
              ? `Photo ${activeIndex + 1}: ${selectedSize?.label}`
              : `${selectedSize?.label} — ${selectedSize?.description}`}
          </p>
        </div>

        <motion.button
          className="btn-touch btn-primary"
          onClick={handlePrint} disabled={exporting} whileTap={{ scale: 0.97 }}
          style={{
            padding: '15px 48px', fontSize: 13, letterSpacing: '0.18em',
            cursor: exporting ? 'not-allowed' : 'pointer',
            borderRadius: 8, opacity: exporting ? 0.6 : 1,
            display: 'flex', alignItems: 'center', gap: 10,
          }}
        >
          {exporting ? (
            <><motion.div animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
              style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff' }} />
            Processing…</>
          ) : (
            <><PrinterIcon /> {printLabel}</>
          )}
        </motion.button>
      </motion.div>

      {/* Delete confirmation */}
      <AnimatePresence>
        {deleteIndex != null && configs[deleteIndex] && (
          <motion.div
            key="delete-confirm"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={cancelDelete}
            style={{
              position: 'fixed', inset: 0, zIndex: 9200,
              background: 'rgba(237,228,216,0.65)', backdropFilter: 'blur(16px)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
              onClick={e => e.stopPropagation()}
              className="glass-strong"
              style={{
                borderRadius: 20, padding: '32px 28px', maxWidth: 380, width: '100%',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20,
              }}
            >
              <div style={{ width: 88, height: 88, borderRadius: 10, overflow: 'hidden', border: '2px solid rgba(122,24,24,0.25)' }}>
                <img src={configs[deleteIndex].imageData} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <div style={{ textAlign: 'center' }}>
                <h3 style={{ fontFamily: 'Cormorant Garamond', fontSize: 28, fontWeight: 600, color: 'var(--text)', margin: '0 0 8px' }}>
                  Remove this photo?
                </h3>
                <p style={{ fontFamily: 'Syne', fontSize: 12, color: 'var(--text-mid)', margin: 0, lineHeight: 1.6 }}>
                  Photo {deleteIndex + 1} will be removed from your session.
                  {configs.length === 1 ? ' You will go back to upload.' : ''}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, width: '100%' }}>
                <button
                  className="btn-touch btn-ghost"
                  onClick={cancelDelete}
                  style={{ flex: 1, padding: '14px', fontSize: 11, letterSpacing: '0.12em', borderRadius: 8, cursor: 'pointer' }}
                >
                  Keep Photo
                </button>
                <button
                  className="btn-touch"
                  onClick={confirmDelete}
                  style={{
                    flex: 1, padding: '14px', fontSize: 11, letterSpacing: '0.12em', borderRadius: 8, cursor: 'pointer',
                    background: 'rgba(197,48,48,0.12)', border: '1px solid rgba(197,48,48,0.35)', color: '#C53030',
                    fontFamily: 'Syne', fontWeight: 600, textTransform: 'uppercase',
                  }}
                >
                  Remove
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function SizeIcon({ size, active }) {
  const isCirc = size.shape === 'circle'
  const ICON   = 30
  if (isCirc) {
    return (
      <div style={{ width: ICON, height: ICON, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: ICON - 2, height: ICON - 2, borderRadius: '50%', border: `1.5px ${active ? 'solid' : 'dashed'} ${active ? 'var(--crimson)' : 'rgba(122,24,24,0.3)'}`, background: active ? 'rgba(122,24,24,0.15)' : 'transparent' }} />
      </div>
    )
  }
  const aspect  = size.cropW / size.cropH
  const iW      = aspect >= 1 ? ICON : Math.round(ICON * aspect)
  const iH      = aspect >= 1 ? Math.round(ICON / aspect) : ICON
  const isSmall = size.cropW < size.paperW || size.cropH < size.paperH
  const pW      = Math.round(iW * (size.paperW / (isSmall ? size.paperW : size.cropW)))
  const pH      = Math.round(iH * (size.paperH / (isSmall ? size.paperH : size.cropH)))
  const cW      = Math.round(pW * size.cropW / size.paperW)
  const cH      = Math.round(pH * size.cropH / size.paperH)
  return (
    <div style={{ width: Math.max(pW, iW), height: Math.max(pH, iH), position: 'relative', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {isSmall && <div style={{ position: 'absolute', inset: 0, border: `1px solid ${active ? 'rgba(122,24,24,0.3)' : 'rgba(122,24,24,0.15)'}`, borderRadius: 1 }} />}
      <div style={{ width: cW, height: cH, background: active ? 'rgba(122,24,24,0.35)' : 'rgba(122,24,24,0.15)', borderRadius: 1 }} />
    </div>
  )
}

function PaperDiagram({ size }) {
  return (
    <div style={{ position: 'relative', width: 44, height: 28, flexShrink: 0 }}>
      <div style={{ position: 'absolute', inset: 0, border: '1px solid rgba(122,24,24,0.25)', borderRadius: 1 }} />
      <div style={{ position: 'absolute', width: `${(size.cropW / size.paperW) * 100}%`, height: `${(size.cropH / size.paperH) * 100}%`, top: '50%', left: '50%', transform: 'translate(-50%,-50%)', background: 'rgba(122,24,24,0.3)', borderRadius: 1 }} />
    </div>
  )
}

function PrinterIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M4 11V13a1 1 0 001 1h6a1 1 0 001-1v-2" stroke="#FFF8F4" strokeWidth="1.4" strokeLinecap="round"/>
      <rect x="3" y="6" width="10" height="6" rx="1" stroke="#FFF8F4" strokeWidth="1.4"/>
      <path d="M5 6V3a1 1 0 011-1h4a1 1 0 011 1v3" stroke="#FFF8F4" strokeWidth="1.4" strokeLinecap="round"/>
    </svg>
  )
}

const stepLabel    = { fontFamily: 'Syne', fontSize: 10, letterSpacing: '0.3em', color: 'var(--crimson)', textTransform: 'uppercase', margin: '0 0 6px', opacity: 0.7 }
const sectionTitle = { fontFamily: 'Cormorant Garamond', fontSize: 'clamp(22px, 3vw, 34px)', fontWeight: 500, color: 'var(--text)', margin: 0, lineHeight: 1.1 }
