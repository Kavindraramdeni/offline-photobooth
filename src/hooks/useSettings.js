import { useState, useEffect, useCallback } from 'react'

const DEFAULT_SETTINGS = {
  enableUpload:      true,
  enableCapture:     true,
  welcomeBackground: null,
  wifiQr:            null,
  inactivityEnabled:        true,
  inactivityTimeoutSeconds: 120,
  inactivityWarningSeconds: 15,
}

let cachedSettings = null

/**
 * useSettings — loads settings from the server once and caches them.
 * Components can call refresh() to re-fetch after admin changes.
 */
export function useSettings() {
  const [settings, setSettings] = useState(cachedSettings || DEFAULT_SETTINGS)
  const [loading,  setLoading]  = useState(!cachedSettings)

  const load = useCallback(async () => {
    try {
      const res  = await fetch('http://localhost:3001/api/settings', { signal: AbortSignal.timeout(2000) })
      if (res.ok) {
        const data = await res.json()
        cachedSettings = { ...DEFAULT_SETTINGS, ...data }
        setSettings(cachedSettings)
      }
    } catch {
      // Fall back to defaults on server error
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const updateSetting = useCallback(async (key, value) => {
    try {
      const res = await fetch('http://localhost:3001/api/settings', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ [key]: value }),
      })
      if (res.ok) {
        const data = await res.json()
        cachedSettings = { ...DEFAULT_SETTINGS, ...data.settings }
        setSettings(cachedSettings)
      }
    } catch (e) {
      console.error('[Settings] Update failed:', e)
    }
  }, [])

  const refresh = useCallback(() => {
    cachedSettings = null
    setLoading(true)
    load()
  }, [load])

  return { settings, loading, updateSetting, refresh }
}
