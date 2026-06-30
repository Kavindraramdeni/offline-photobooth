import React from 'react'

/**
 * ErrorBoundary
 *
 * Catches unhandled React render errors across the entire app.
 * Shows a recovery screen with auto-reload after 10s.
 * Logs the error for debugging.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null, countdown: 10 }
    this.countdownRef = null
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Caught error:', error)
    console.error('[ErrorBoundary] Component stack:', info.componentStack)

    // In production, send to logging service here:
    // analytics.logError(error, info)
  }

  componentDidUpdate(_, prevState) {
    if (this.state.hasError && !prevState.hasError) {
      this.startCountdown()
    }
  }

  componentWillUnmount() {
    clearInterval(this.countdownRef)
  }

  startCountdown() {
    this.countdownRef = setInterval(() => {
      this.setState(s => {
        if (s.countdown <= 1) {
          clearInterval(this.countdownRef)
          window.location.reload()
          return s
        }
        return { countdown: s.countdown - 1 }
      })
    }, 1000)
  }

  handleReload() {
    clearInterval(this.countdownRef)
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    const { countdown, error } = this.state

    return (
      <div style={{
        position: 'fixed',
        inset: 0,
        background: '#05050A',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'system-ui, sans-serif',
        padding: 48,
        gap: 28,
      }}>
        {/* Grid bg */}
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: 'linear-gradient(rgba(200,169,110,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(200,169,110,0.03) 1px, transparent 1px)',
          backgroundSize: '80px 80px',
          pointerEvents: 'none',
        }} />

        {/* Error icon */}
        <div style={{
          width: 80, height: 80, borderRadius: '50%',
          background: 'rgba(224,82,82,0.1)',
          border: '2px solid rgba(224,82,82,0.3)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 36,
        }}>
          ⚠
        </div>

        <div style={{ textAlign: 'center', maxWidth: 500 }}>
          <p style={{
            fontFamily: 'Cormorant Garamond, Georgia, serif',
            fontSize: 40, fontWeight: 600, color: '#F2EDE6',
            margin: '0 0 12px', letterSpacing: '-0.02em',
          }}>
            Something went wrong
          </p>
          <p style={{
            fontSize: 14, color: 'rgba(242,237,230,0.4)',
            margin: '0 0 8px', lineHeight: 1.6, letterSpacing: '0.02em',
          }}>
            The application encountered an unexpected error.
          </p>
          {error && (
            <p style={{
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: 12, color: 'rgba(224,82,82,0.5)',
              margin: 0, padding: '10px 16px',
              background: 'rgba(224,82,82,0.06)',
              border: '1px solid rgba(224,82,82,0.1)',
              borderRadius: 4,
              wordBreak: 'break-all',
            }}>
              {error.message}
            </p>
          )}
        </div>

        {/* Reload button */}
        <button
          onClick={() => this.handleReload()}
          style={{
            background: '#C8A96E',
            border: 'none',
            borderRadius: 4,
            padding: '16px 48px',
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: '#05050A',
            cursor: 'pointer',
            fontFamily: 'system-ui',
          }}
        >
          Reload Now
        </button>

        <p style={{
          fontSize: 12, color: 'rgba(242,237,230,0.2)',
          margin: 0, letterSpacing: '0.15em', textTransform: 'uppercase',
        }}>
          Auto-reloading in {countdown}s
        </p>
      </div>
    )
  }
}
