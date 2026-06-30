import React, { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const PARTICLES = Array.from({ length: 16 }, (_, i) => ({
  id: i, left: Math.random() * 100,
  delay: Math.random() * 10, duration: 9 + Math.random() * 8,
  size: Math.random() > 0.6 ? 3 : 1.5,
}))

const API_BASE = 'http://localhost:3001'

export default function AttractScreen({ onStart, settings = {} }) {
  const [time, setTime]   = useState(new Date())
  const [pulse, setPulse] = useState(false)

  const welcomeBgUrl = settings.welcomeBackground
    ? `${API_BASE}/assets/${settings.welcomeBackground}`
    : null
  const wifiQrUrl = settings.wifiQr
    ? `${API_BASE}/assets/${settings.wifiQr}`
    : null

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    const t = setInterval(() => setPulse(p => !p), 2200)
    return () => clearInterval(t)
  }, [])

  const formatted = time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
  const dateStr   = time.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  const handleScreenStart = (e) => {
    if (e.target.closest('[data-no-start]')) return
    onStart?.()
  }

  return (
    <div
      className="screen grain"
      style={{
        background: welcomeBgUrl ? '#1a1410' : 'var(--bg-gradient)',
        backgroundImage: welcomeBgUrl ? `url(${welcomeBgUrl})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        cursor: 'pointer',
      }}
      onTouchStart={handleScreenStart} onClick={handleScreenStart}
    >
      {/* Overlay for readability when custom background is set */}
      {welcomeBgUrl && (
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(180deg, rgba(20,14,10,0.45) 0%, rgba(20,14,10,0.25) 40%, rgba(20,14,10,0.55) 100%)',
          pointerEvents: 'none',
        }} />
      )}

      {/* Warm radial glow */}
      {!welcomeBgUrl && (
        <div style={{
          position: 'absolute', top: '42%', left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 700, height: 700, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,240,220,0.7) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
      )}

      {/* Floating particles */}
      {PARTICLES.map(p => (
        <div key={p.id} style={{
          position: 'absolute', left: `${p.left}%`, opacity: 0,
          width: p.size, height: p.size, borderRadius: '50%',
          background: 'rgba(122,24,24,0.35)',
          animation: `particle-float ${p.duration}s ${p.delay}s linear infinite`,
        }} />
      ))}

      {/* Top bar */}
      <motion.div
        initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.7 }}
        style={{
          position: 'absolute', top: 0, left: 0, right: 0,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '24px 40px',
          borderBottom: '1px solid rgba(122,24,24,0.1)',
          background: 'rgba(255,252,248,0.25)',
          backdropFilter: 'blur(12px)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--crimson)' }} />
          <span style={{ fontFamily: 'Syne', fontSize: 11, letterSpacing: '0.35em', color: 'var(--crimson)', textTransform: 'uppercase' }}>
            KRIA TECH
          </span>
        </div>
        <span style={{ fontFamily: 'Syne', fontSize: 11, letterSpacing: '0.25em', color: 'var(--text-mid)', textTransform: 'uppercase' }}>
          PHOTO BOOTH
        </span>
        <span style={{ fontFamily: 'JetBrains Mono', fontSize: 12, color: 'var(--text-muted)' }}>
          {formatted}
        </span>
      </motion.div>

      {/* Main content */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0, zIndex: 2 }}>

        {/* Frosted glass main card */}
        <motion.div
          initial={{ opacity: 0, y: 32, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.4, duration: 0.9, ease: [0.25, 0.1, 0.25, 1] }}
          className="glass-strong"
          style={{
            borderRadius: 28,
            padding: '56px 64px',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 32,
            maxWidth: 560, width: '90vw',
          }}
        >
          {/* Badge */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '6px 18px',
            background: 'var(--crimson-tint)',
            border: '1px solid rgba(122,24,24,0.2)',
            borderRadius: 30,
          }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--crimson)' }} />
            <span style={{ fontFamily: 'Syne', fontSize: 10, letterSpacing: '0.35em', color: 'var(--crimson)', textTransform: 'uppercase' }}>
              Professional Photo Printing
            </span>
          </div>

          {/* Headline */}
          <div style={{ textAlign: 'center' }}>
            <h1 style={{
              fontFamily: 'Cormorant Garamond',
              fontSize: 'clamp(60px, 8vw, 96px)',
              fontWeight: 600, lineHeight: 0.9,
              letterSpacing: '-0.02em', margin: 0,
            }}>
              <span className="text-crimson-shimmer" style={{ display: 'block' }}>Capture</span>
              <span style={{ display: 'block', color: 'var(--text)', fontStyle: 'italic', fontWeight: 300 }}>
                your moment
              </span>
            </h1>
          </div>

          {/* Divider */}
          <div style={{
            width: 160, height: 1,
            background: 'linear-gradient(90deg, transparent, rgba(122,24,24,0.3), transparent)',
          }} />

          {/* Touch CTA */}
          <motion.div
            style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}
          >
            {/* Pulse rings */}
            <div style={{ position: 'relative' }}>
              {[0, 0.6].map((delay, i) => (
                <div key={i} style={{
                  position: 'absolute', top: '50%', left: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 176, height: 176, borderRadius: '50%',
                  border: '1.5px solid rgba(122,24,24,0.25)',
                  animation: `pulse-ring 2.2s ${delay}s ease-out infinite`,
                }} />
              ))}

              <motion.button
                animate={{ scale: pulse ? 0.97 : 1 }}
                transition={{ duration: 1.1, ease: 'easeInOut' }}
                className="btn-touch"
                onClick={onStart}
                style={{
                  width: 156, height: 156, borderRadius: '50%',
                  background: 'rgba(122,24,24,0.07)',
                  border: '1.5px solid rgba(122,24,24,0.3)',
                  display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', gap: 10,
                  backdropFilter: 'blur(8px)',
                }}
              >
                <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
                  <path d="M14 8l2-3h4l2 3h4a2 2 0 012 2v16a2 2 0 01-2 2H10a2 2 0 01-2-2V10a2 2 0 012-2h4z"
                    stroke="var(--crimson)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                  <circle cx="18" cy="18" r="4.5" stroke="var(--crimson)" strokeWidth="1.5"/>
                </svg>
                <span style={{
                  fontFamily: 'Syne', fontSize: 11, fontWeight: 700,
                  letterSpacing: '0.18em', textTransform: 'uppercase',
                  color: 'var(--crimson)', lineHeight: 1.3, textAlign: 'center',
                }}>
                  TOUCH<br/>TO START
                </span>
              </motion.button>
            </div>

            <motion.p
              animate={{ opacity: pulse ? 0.35 : 0.6 }}
              transition={{ duration: 1.1, ease: 'easeInOut' }}
              style={{
                fontFamily: 'Syne', fontSize: 11, letterSpacing: '0.22em',
                color: 'var(--text-muted)', textTransform: 'uppercase', margin: 0,
              }}
            >
              Touch anywhere to begin
            </motion.p>
          </motion.div>
        </motion.div>
      </div>

      {/* WiFi QR — bottom-right corner for phone scanning */}
      {wifiQrUrl && (
        <motion.div
          data-no-start
          initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.8, duration: 0.5 }}
          onClick={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          style={{
            position: 'absolute', bottom: 88, right: 32, zIndex: 10,
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
            pointerEvents: 'auto',
          }}
        >
          <div className="glass-strong" style={{
            padding: 10, borderRadius: 14,
            border: '1.5px solid rgba(255,255,255,0.5)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
          }}>
            <img
              src={wifiQrUrl}
              alt="WiFi QR Code"
              style={{ width: 120, height: 120, display: 'block', borderRadius: 6, objectFit: 'contain' }}
            />
          </div>
          <span style={{
            fontFamily: 'Syne', fontSize: 9, letterSpacing: '0.2em',
            color: 'rgba(255,252,248,0.85)', textTransform: 'uppercase',
            textShadow: '0 1px 4px rgba(0,0,0,0.5)',
          }}>
            Scan to connect WiFi
          </span>
        </motion.div>
      )}

      {/* Bottom bar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.2, duration: 0.7 }}
        style={{
          position: 'absolute', bottom: 0, left: 0, right: 0,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '20px 40px',
          borderTop: '1px solid rgba(122,24,24,0.08)',
          background: 'rgba(255,252,248,0.2)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <span style={{ fontFamily: 'Syne', fontSize: 11, color: 'var(--text-faint)', letterSpacing: '0.2em', textTransform: 'uppercase' }}>
          4×6 Photo Prints
        </span>
        <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#3A7D54', boxShadow: '0 0 6px rgba(58,125,84,0.6)' }} />
          <span style={{ fontFamily: 'Syne', fontSize: 11, color: 'var(--text-faint)', letterSpacing: '0.15em' }}>READY</span>
        </div>
        <span style={{ fontFamily: 'Syne', fontSize: 11, color: 'var(--text-faint)', letterSpacing: '0.12em' }}>{dateStr}</span>
      </motion.div>
    </div>
  )
}
