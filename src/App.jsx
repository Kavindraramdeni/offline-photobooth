import React, { useState, useCallback, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import ErrorBoundary       from './components/ErrorBoundary'
import InactivityWarning   from './components/InactivityWarning'
import AdminPanel          from './components/AdminPanel'
import StartupCheck        from './screens/StartupCheck'
import ActivationScreen    from './screens/ActivationScreen'
import AttractScreen       from './screens/AttractScreen'
import OptionScreen        from './screens/OptionScreen'
import UploadScreen        from './screens/UploadScreen'
import CaptureScreen       from './screens/CaptureScreen'
import EditScreen          from './screens/EditScreen'
import PrintingScreen      from './screens/PrintingScreen'
import ThankYouScreen      from './screens/ThankYouScreen'
import { useSettings }     from './hooks/useSettings'
import { clearSession }    from './services/apiService'

export const SCREENS = {
  STARTUP:     'startup',
  ACTIVATION:  'activation',
  ATTRACT:     'attract',
  OPTIONS:     'options',
  UPLOAD:      'upload',
  CAPTURE:     'capture',
  EDIT:        'edit',
  PRINTING:    'printing',
  THANKYOU:    'thankyou',
}

const pageVariants = {
  initial: { opacity: 0, scale: 0.98, filter: 'blur(4px)' },
  animate: { opacity: 1, scale: 1,    filter: 'blur(0px)' },
  exit:    { opacity: 0, scale: 1.02, filter: 'blur(4px)' },
}
const pageTransition = { duration: 0.45, ease: [0.25, 0.1, 0.25, 1] }

function AppInner() {
  const [screen,        setScreen]        = useState(SCREENS.STARTUP)
  const [images,        setImages]        = useState([])
  const [sessionId,     setSessionId]     = useState(null)
  const [source,        setSource]        = useState(null)
  const [printDataUrls, setPrintDataUrls] = useState([])
  const [licensed,      setLicensed]      = useState(null) // null=checking, true/false

  const { settings, refresh: refreshSettings } = useSettings()

  const isActive = screen !== SCREENS.ATTRACT &&
                   screen !== SCREENS.STARTUP  &&
                   screen !== SCREENS.ACTIVATION &&
                   screen !== SCREENS.PRINTING

  // ── License check on startup complete ───────────────────────────
  const handleStartupComplete = useCallback(async () => {
    try {
      const res  = await fetch('http://localhost:3001/api/license/status', { signal: AbortSignal.timeout(3000) })
      const data = await res.json()
      if (data.valid) {
        setLicensed(true)
        setScreen(SCREENS.ATTRACT)
      } else {
        setLicensed(false)
        setScreen(SCREENS.ACTIVATION)
      }
    } catch {
      // Server not responding — still show app (dev mode / server error)
      setLicensed(true)
      setScreen(SCREENS.ATTRACT)
    }
  }, [])

  // ── Reset ────────────────────────────────────────────────────────
  const handleReset = useCallback(() => {
    if (sessionId) clearSession(sessionId)
    setImages([]); setSessionId(null)
    setSource(null); setPrintDataUrls([])
    setScreen(SCREENS.ATTRACT)
  }, [sessionId])

  // ── Navigation ───────────────────────────────────────────────────
  const goToAttract  = useCallback(() => {
    if (sessionId) clearSession(sessionId)
    setImages([]); setSessionId(null); setSource(null); setPrintDataUrls([])
    setScreen(SCREENS.ATTRACT)
  }, [sessionId])

  const goToOptions  = useCallback(() => setScreen(SCREENS.OPTIONS), [])
  const goToUpload   = useCallback(() => { setSource('upload');  setScreen(SCREENS.UPLOAD)  }, [])
  const goToCapture  = useCallback(() => { setSource('capture'); setScreen(SCREENS.CAPTURE) }, [])

  const handleAttractStart = useCallback(() => {
    const showUpload  = settings.enableUpload  !== false
    const showCapture = settings.enableCapture !== false
    if (showUpload && !showCapture) goToUpload()
    else if (!showUpload && showCapture) goToCapture()
    else goToOptions()
  }, [settings.enableUpload, settings.enableCapture, goToUpload, goToCapture, goToOptions])

  const goToEdit = useCallback((imgs) => {
    const list = Array.isArray(imgs) ? imgs : (imgs ? [imgs] : [])
    setImages(list)
    setScreen(SCREENS.EDIT)
  }, [])

  const goToPrinting = useCallback((urls) => {
    const list = Array.isArray(urls) ? urls : (urls ? [urls] : [])
    setPrintDataUrls(list)
    setScreen(SCREENS.PRINTING)
  }, [])

  const goToThankYou = useCallback(() => setScreen(SCREENS.THANKYOU), [])

  const renderScreen = () => {
    switch (screen) {
      case SCREENS.STARTUP:
        return <StartupCheck key="startup" onComplete={handleStartupComplete} skipOnSuccess />

      case SCREENS.ACTIVATION:
        return <ActivationScreen key="activation" onActivated={() => { setLicensed(true); setScreen(SCREENS.ATTRACT) }} />

      case SCREENS.ATTRACT:
        return <AttractScreen key="attract" onStart={handleAttractStart} settings={settings} />

      case SCREENS.OPTIONS:
        return (
          <OptionScreen
            key="options"
            onUpload={goToUpload}
            onCapture={goToCapture}
            onBack={goToAttract}
            settings={settings}
          />
        )

      case SCREENS.UPLOAD:
        return <UploadScreen key="upload" onImagesReceived={goToEdit} onBack={goToAttract} sessionId={sessionId} setSessionId={setSessionId} />

      case SCREENS.CAPTURE:
        return <CaptureScreen key="capture" onImageCaptured={(img) => goToEdit([img])} onBack={goToAttract} />

      case SCREENS.EDIT:
        return (
          <EditScreen key="edit" images={images} source={source}
            onPrint={goToPrinting}
            onBack={() => setScreen(source === 'upload' ? SCREENS.UPLOAD : SCREENS.CAPTURE)}
            onReset={goToAttract}
          />
        )

      case SCREENS.PRINTING:
        return <PrintingScreen key="printing" printDataUrls={printDataUrls} onComplete={goToThankYou} />

      case SCREENS.THANKYOU:
        return <ThankYouScreen key="thankyou" onReset={goToAttract} />

      default:
        return <AttractScreen key="attract" onStart={handleAttractStart} settings={settings} />
    }
  }

  return (
    <div className="grain" style={{ width: '100%', height: '100%', position: 'relative', background: 'var(--bg)', overflow: 'hidden' }}>
      <AnimatePresence mode="wait">
        <motion.div key={screen} variants={pageVariants} initial="initial" animate="animate" exit="exit"
          transition={pageTransition} style={{ position: 'absolute', inset: 0 }}>
          {renderScreen()}
        </motion.div>
      </AnimatePresence>

      <InactivityWarning
        active={isActive}
        onTimeout={handleReset}
        enabled={settings.inactivityEnabled !== false}
        timeoutSeconds={settings.inactivityTimeoutSeconds ?? 120}
        warningSeconds={settings.inactivityWarningSeconds ?? 15}
      />

      {/* Admin panel — passes refreshSettings so toggles take effect immediately */}
      <AdminPanel
        onForceReset={handleReset}
        sessionId={sessionId}
        settings={settings}
        onSettingsChange={refreshSettings}
      />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  )
}
