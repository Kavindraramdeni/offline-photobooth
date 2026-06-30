import React, {
  useRef, useState, useEffect,
  forwardRef, useImperativeHandle
} from 'react'

const FRAME_RATIO = 2 / 3   // 4×6 portrait = width/height = 0.667

/**
 * PhotoEditor — drag & pinch-zoom image inside a 4×6 frame.
 *
 * Uses a ref for transform state during pointer events (avoids stale-closure
 * and double-setState bugs). Forces a re-render via a tick counter so React
 * stays in sync without the overhead of calling setState on every mousemove.
 */
const PhotoEditor = forwardRef(function PhotoEditor(
  { imageUrl, frameWidth = 400, frameRatio = 2 / 3, shape = 'rectangle', onChange },
  ref
) {
  const frameHeight = Math.round(frameWidth / frameRatio)
  // For circle, frame is square (ratio forced to 1:1 by caller)
  const isCircle = shape === 'circle'

  const containerRef = useRef(null)
  const imgRef       = useRef(null)

  // ── All mutable state in one ref — no stale-closure issues ───────
  const S = useRef({
    x: 0, y: 0, scale: 1,
    natW: 1, natH: 1,
    loaded: false,
    // pointer tracking
    pts: {},        // { [pointerId]: { x, y } }
    lastMid:  null, // { x, y }
    lastDist: null, // number
  })

  // Tick just to trigger a React re-render after S mutates
  const [, tick] = useState(0)
  const repaint = () => tick(n => n + 1)

  // ── Geometry helpers ─────────────────────────────────────────────
  const minScale = (w, h) => Math.max(frameWidth / w, frameHeight / h)

  const clamp = (x, y, scale, w, h) => {
    const minS = minScale(w, h)
    const s  = Math.max(minS, Math.min(scale, minS * 4))
    const rw = w * s
    const rh = h * s
    const mx = Math.max(0, (rw - frameWidth)  / 2)
    const my = Math.max(0, (rh - frameHeight) / 2)
    return {
      x:     Math.max(-mx, Math.min(x, mx)),
      y:     Math.max(-my, Math.min(y, my)),
      scale: s,
    }
  }

  const applyTransform = (x, y, scale) => {
    const t = clamp(x, y, scale, S.current.natW, S.current.natH)
    S.current.x = t.x
    S.current.y = t.y
    S.current.scale = t.scale
    onChange?.(t)
    repaint()
  }

  // ── Image load — useEffect handles both eager & lazy load ────────
  useEffect(() => {
    // Reset whenever src changes
    S.current.loaded = false
    S.current.x = 0
    S.current.y = 0
    S.current.scale = 1
    S.current.natW = 1
    S.current.natH = 1
    repaint()

    if (!imageUrl) return

    const img = imgRef.current
    if (!img) return

    const onLoad = () => {
      const w = img.naturalWidth
      const h = img.naturalHeight
      if (!w || !h) return

      const ms = minScale(w, h)
      const t  = clamp(0, 0, ms, w, h)

      S.current.natW   = w
      S.current.natH   = h
      S.current.x      = t.x
      S.current.y      = t.y
      S.current.scale  = t.scale
      S.current.loaded = true

      // Defer onChange so it doesn't fire during a render cycle
      setTimeout(() => {
        onChange?.(t)
        repaint()
      }, 0)
    }

    // Image might already be cached / loaded
    if (img.complete && img.naturalWidth > 0) {
      onLoad()
    } else {
      img.addEventListener('load',  onLoad)
      img.addEventListener('error', () => console.error('[PhotoEditor] Image failed to load'))
      return () => {
        img.removeEventListener('load',  onLoad)
      }
    }
  }, [imageUrl]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Pointer helpers ──────────────────────────────────────────────
  const clientPos = (e) => {
    const r = containerRef.current.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const midOf   = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const distOf  = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)

  // ── Pointer down ─────────────────────────────────────────────────
  const onPointerDown = (e) => {
    e.preventDefault()
    containerRef.current?.setPointerCapture(e.pointerId)
    S.current.pts[e.pointerId] = clientPos(e)

    const pArr = Object.values(S.current.pts)
    if (pArr.length === 1) {
      S.current.lastMid  = pArr[0]
      S.current.lastDist = null
    } else if (pArr.length >= 2) {
      S.current.lastMid  = midOf(pArr[0], pArr[1])
      S.current.lastDist = distOf(pArr[0], pArr[1])
    }
  }

  // ── Pointer move ─────────────────────────────────────────────────
  const onPointerMove = (e) => {
    e.preventDefault()
    if (!(e.pointerId in S.current.pts)) return

    S.current.pts[e.pointerId] = clientPos(e)
    const pArr = Object.values(S.current.pts)

    if (pArr.length === 1) {
      const cur  = pArr[0]
      const prev = S.current.lastMid
      if (!prev) return

      const dx = cur.x - prev.x
      const dy = cur.y - prev.y
      S.current.lastMid = cur

      applyTransform(S.current.x + dx, S.current.y + dy, S.current.scale)

    } else if (pArr.length >= 2) {
      const curMid  = midOf(pArr[0],  pArr[1])
      const curDist = distOf(pArr[0], pArr[1])
      const prev     = S.current.lastMid
      const prevDist = S.current.lastDist

      if (prev && prevDist && prevDist > 0) {
        const dx    = curMid.x - prev.x
        const dy    = curMid.y - prev.y
        const ratio = curDist  / prevDist
        applyTransform(
          S.current.x + dx,
          S.current.y + dy,
          S.current.scale * ratio
        )
      }

      S.current.lastMid  = curMid
      S.current.lastDist = curDist
    }
  }

  // ── Pointer up / cancel ──────────────────────────────────────────
  const onPointerUp = (e) => {
    delete S.current.pts[e.pointerId]
    const pArr = Object.values(S.current.pts)
    if (pArr.length === 0) {
      S.current.lastMid  = null
      S.current.lastDist = null
    } else if (pArr.length === 1) {
      S.current.lastMid  = pArr[0]
      S.current.lastDist = null
    } else {
      S.current.lastMid  = midOf(pArr[0], pArr[1])
      S.current.lastDist = distOf(pArr[0], pArr[1])
    }
  }

  // ── Scroll wheel zoom ────────────────────────────────────────────
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const handler = (e) => {
      e.preventDefault()
      applyTransform(S.current.x, S.current.y, S.current.scale * (1 - e.deltaY * 0.001))
    }
    el.addEventListener('wheel', handler, { passive: false })
    return () => el.removeEventListener('wheel', handler)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Imperative API for parent ────────────────────────────────────
  useImperativeHandle(ref, () => ({
    getTransform:  () => ({ x: S.current.x, y: S.current.y, scale: S.current.scale }),
    getImage:      () => imgRef.current,
    getFrameSize:  () => ({ width: frameWidth, height: frameHeight }),
    resetTransform: () => {
      const ms = minScale(S.current.natW, S.current.natH)
      applyTransform(0, 0, ms)
    },
  })) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Computed render geometry ─────────────────────────────────────
  const { x, y, scale, natW, natH, loaded } = S.current
  const rw      = natW  * scale
  const rh      = natH  * scale
  const imgLeft = frameWidth  / 2 + x - rw / 2
  const imgTop  = frameHeight / 2 + y - rh / 2

  return (
    <div
      ref={containerRef}
      style={{
        width:           frameWidth,
        height:          frameHeight,
        overflow:        'hidden',
        position:        'relative',
        borderRadius:    isCircle ? '50%' : 2,
        border:          isCircle ? '2px dashed rgba(122,24,24,0.35)' : '1px solid rgba(122,24,24,0.25)',
        touchAction:     'none',
        cursor:          'grab',
        userSelect:      'none',
        WebkitUserSelect:'none',
        background:      '#F5F0EB',
        flexShrink:      0,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* The photo */}
      <img
        ref={imgRef}
        src={imageUrl}
        alt="Edit"
        draggable={false}
        style={{
          position:       'absolute',
          left:           imgLeft,
          top:            imgTop,
          width:          rw,
          height:         rh,
          maxWidth:       'none',
          maxHeight:      'none',
          pointerEvents:  'none',
          userSelect:     'none',
          WebkitUserDrag: 'none',
          display:        'block',
          opacity:        loaded ? 1 : 0,
          transition:     'opacity 0.35s ease',
        }}
      />

      {/* Loading spinner */}
      {!loaded && (
        <div style={{
          position:'absolute', inset:0,
          display:'flex', alignItems:'center', justifyContent:'center',
          background:'#0A0A12',
        }}>
          <div style={{
            width:32, height:32, borderRadius:'50%',
            border:'2px solid rgba(200,169,110,0.15)',
            borderTopColor:'#C8A96E',
            animation:'spin 0.9s linear infinite',
          }}/>
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      )}

      {/* Corner markers — only when image is visible */}
      {loaded && <>
        <div style={{position:'absolute',top:0,   left:0,  width:20,height:20,borderTop:'2px solid #C8A96E',borderLeft:'2px solid #C8A96E',  pointerEvents:'none'}}/>
        <div style={{position:'absolute',top:0,   right:0, width:20,height:20,borderTop:'2px solid #C8A96E',borderRight:'2px solid #C8A96E', pointerEvents:'none'}}/>
        <div style={{position:'absolute',bottom:0,left:0,  width:20,height:20,borderBottom:'2px solid #C8A96E',borderLeft:'2px solid #C8A96E',  pointerEvents:'none'}}/>
        <div style={{position:'absolute',bottom:0,right:0, width:20,height:20,borderBottom:'2px solid #C8A96E',borderRight:'2px solid #C8A96E', pointerEvents:'none'}}/>
        {/* Centre crosshair */}
        <div style={{position:'absolute',top:'50%',left:'50%',transform:'translate(-50%,-50%)',pointerEvents:'none',opacity:0.25}}>
          <div style={{width:24,height:1.5,background:'#C8A96E',position:'absolute',top:0,left:-12}}/>
          <div style={{width:1.5,height:24,background:'#C8A96E',position:'absolute',top:-12,left:0}}/>
        </div>
      </>}
    </div>
  )
})

export default PhotoEditor
