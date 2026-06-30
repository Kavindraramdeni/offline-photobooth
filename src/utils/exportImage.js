/**
 * exportPrintImage
 *
 * Renders the cropped photo onto a 4×6" portrait paper canvas at 300 DPI.
 * widthIn × heightIn are physical inches (width across paper, height down paper).
 *
 * Supports:
 *  - Full bleed (4×6): image fills the entire sheet
 *  - Smaller rectangle: image centred on 4×6" paper with white border
 *  - Circle: image clipped to circle, centred on 4×6" paper
 */
export async function exportPrintImage(img, transform, frameSize, printSize) {
  const DPI     = 300
  const paperWIn = printSize.paperW || 4
  const paperHIn = printSize.paperH || 6
  const PAPER_W  = Math.round(paperWIn * DPI)
  const PAPER_H  = Math.round(paperHIn * DPI)

  const canvas   = document.createElement('canvas')
  const isCircle = printSize.shape === 'circle'

  // Full-bleed only when crop matches the full paper (e.g. built-in 4×6")
  const fullBleed = !isCircle &&
    Math.abs(printSize.cropW - paperWIn) < 0.01 &&
    Math.abs(printSize.cropH - paperHIn) < 0.01

  if (fullBleed) {
    canvas.width  = Math.round(printSize.cropW * DPI)
    canvas.height = Math.round(printSize.cropH * DPI)
  } else {
    canvas.width  = PAPER_W
    canvas.height = PAPER_H
  }

  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  if (isCircle) {
    // ── Circle export ─────────────────────────────────────────────
    const RADIUS_PX   = Math.round(printSize.radiusIn * DPI)
    const DIAMETER_PX = RADIUS_PX * 2
    const centerX     = canvas.width  / 2
    const centerY     = canvas.height / 2

    // The display frame for a circle is square (side = diameter in display px)
    // frameSize.width == frameSize.height == diameter_display
    const scale = DIAMETER_PX / frameSize.width  // same as height for square

    const renderW = img.naturalWidth  * transform.scale * scale
    const renderH = img.naturalHeight * transform.scale * scale
    const drawX   = centerX + transform.x * scale - renderW / 2
    const drawY   = centerY + transform.y * scale - renderH / 2

    // Clip to circle
    ctx.save()
    ctx.beginPath()
    ctx.arc(centerX, centerY, RADIUS_PX, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(img, drawX, drawY, renderW, renderH)
    ctx.restore()

    // Cutting guide — thin dashed circle just outside the print area
    ctx.save()
    ctx.setLineDash([12, 6])
    ctx.strokeStyle = 'rgba(80, 80, 80, 0.35)'
    ctx.lineWidth   = 3
    ctx.beginPath()
    ctx.arc(centerX, centerY, RADIUS_PX + 8, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

  } else {
    // Rectangle — cropW × cropH inches centred on portrait paper (width × height)
    const CROP_W  = Math.round(printSize.cropW * DPI)
    const CROP_H  = Math.round(printSize.cropH * DPI)
    const offsetX = Math.round((canvas.width  - CROP_W) / 2)
    const offsetY = Math.round((canvas.height - CROP_H) / 2)

    const sx = CROP_W / frameSize.width
    const sy = CROP_H / frameSize.height

    const renderW = img.naturalWidth  * transform.scale
    const renderH = img.naturalHeight * transform.scale
    const frameCX = frameSize.width  / 2
    const frameCY = frameSize.height / 2
    const dispX   = frameCX + transform.x - renderW / 2
    const dispY   = frameCY + transform.y - renderH / 2

    ctx.save()
    ctx.beginPath()
    ctx.rect(offsetX, offsetY, CROP_W, CROP_H)
    ctx.clip()
    ctx.drawImage(img, offsetX + dispX * sx, offsetY + dispY * sy, renderW * sx, renderH * sy)
    ctx.restore()
  }

  return canvas.toDataURL('image/png', 1.0)
}

export function computeDisplayFrameSize(selectedSize, winW = window.innerWidth, winH = window.innerHeight) {
  const isCircle = selectedSize?.shape === 'circle'
  const frameRatio = isCircle ? 1 : (selectedSize.cropW / selectedSize.cropH)
  const maxH = Math.floor(winH * 0.60)
  const maxW = Math.floor(winW * 0.44)
  let fH = maxH
  let fW = Math.round(fH * frameRatio)
  if (fW > maxW) { fW = maxW; fH = Math.round(fW / frameRatio) }
  return { width: fW, height: fH }
}

export function defaultTransform(img, frameSize) {
  const minScale = Math.max(frameSize.width / img.naturalWidth, frameSize.height / img.naturalHeight)
  return { x: 0, y: 0, scale: minScale }
}

export function loadImageFromDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = dataUrl
  })
}

export async function exportPrintImageFromConfig(imageData, transform, selectedSize) {
  const img = await loadImageFromDataUrl(imageData)
  const frameSize = computeDisplayFrameSize(selectedSize)
  const t = transform || defaultTransform(img, frameSize)
  return exportPrintImage(img, t, frameSize, selectedSize)
}

export async function exportPreviewImage(img, transform, frameSize) {
  const canvas = document.createElement('canvas')
  canvas.width  = frameSize.width
  canvas.height = frameSize.height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  const renderW = img.naturalWidth  * transform.scale
  const renderH = img.naturalHeight * transform.scale
  const dispX   = frameSize.width  / 2 + transform.x - renderW / 2
  const dispY   = frameSize.height / 2 + transform.y - renderH / 2
  ctx.drawImage(img, dispX, dispY, renderW, renderH)
  return canvas.toDataURL('image/jpeg', 0.92)
}

/**
 * Convert a raw custom size from the server into the format
 * used by exportPrintImage and the EditScreen size selector.
 */
export function normaliseCustomSize(raw) {
  const PAPER_W = 4
  const PAPER_H = 6
  if (raw.shape === 'circle') {
    const d = raw.radiusIn * 2
    return {
      id:          raw.id,
      label:       raw.name || `Circle ⌀${d}"`,
      shortLabel:  `⌀${d}"`,
      badge:       'Custom Circle',
      description: `Circle on 4×6" paper`,
      shape:       'circle',
      cropW:       d,
      cropH:       d,
      radiusIn:    raw.radiusIn,
      paperW:      PAPER_W,
      paperH:      PAPER_H,
      custom:      true,
    }
  }
  return {
    id:          raw.id,
    label:       raw.name || `${raw.widthIn} × ${raw.heightIn}"`,
    shortLabel:  `${raw.widthIn}×${raw.heightIn}"`,
    badge:       'Custom',
    description: `${raw.widthIn}" wide × ${raw.heightIn}" tall on 4×6" paper`,
    shape:       'rectangle',
    cropW:       raw.widthIn,
    cropH:       raw.heightIn,
    paperW:      PAPER_W,
    paperH:      PAPER_H,
    custom:      true,
  }
}
