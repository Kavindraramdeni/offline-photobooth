import { useEffect, useRef, useCallback } from 'react'

const INACTIVITY_MS = 30_000 // 30 seconds

/**
 * useInactivityTimer
 *
 * Watches for user interaction (touch, mouse, keyboard).
 * Calls `onTimeout` after INACTIVITY_MS of no interaction.
 *
 * @param {Function} onTimeout - Called when the timer expires
 * @param {boolean} active - Whether the timer is enabled
 * @param {number} [timeoutMs] - Override default timeout
 */
export function useInactivityTimer(onTimeout, active = true, timeoutMs = INACTIVITY_MS) {
  const timerRef = useRef(null)
  const onTimeoutRef = useRef(onTimeout)

  // Keep callback ref fresh
  useEffect(() => {
    onTimeoutRef.current = onTimeout
  }, [onTimeout])

  const reset = useCallback(() => {
    clearTimeout(timerRef.current)
    if (active) {
      timerRef.current = setTimeout(() => {
        onTimeoutRef.current?.()
      }, timeoutMs)
    }
  }, [active, timeoutMs])

  useEffect(() => {
    if (!active) {
      clearTimeout(timerRef.current)
      return
    }

    const events = ['touchstart', 'touchmove', 'mousedown', 'mousemove', 'keydown', 'click']
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    reset() // Start the timer immediately

    return () => {
      clearTimeout(timerRef.current)
      events.forEach((e) => window.removeEventListener(e, reset))
    }
  }, [active, reset])

  return { reset }
}
