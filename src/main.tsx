import { DirectionProvider } from '@base-ui/react/direction-provider'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/500.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { db } from './data/app.ts'
import { ensureSeeded } from './data/db.ts'
import { ErrorBoundary, Failure } from './ErrorBoundary.tsx'
import { keepStorage } from './lib/storage.ts'
import './styles/index.css'

const root = createRoot(document.getElementById('root')!)

/** Waits a moment for the font, so text does not change shape right after it appears. */
function fontReady() {
  const fonts = [400, 500, 600].map((weight) => document.fonts.load(`${weight} 16px "IBM Plex Sans Arabic"`, 'عا 12'))
  return Promise.race([Promise.allSettled(fonts), new Promise((resolve) => setTimeout(resolve, 1000))])
}

async function start() {
  try {
    await Promise.all([ensureSeeded(db, new Date()), fontReady()])
  } catch (error) {
    console.error(error)
    root.render(<Failure />)
    return
  }
  void keepStorage()
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <DirectionProvider direction="rtl">
          <LazyMotion features={domAnimation} strict>
            <MotionConfig reducedMotion="user">
              <App />
            </MotionConfig>
          </LazyMotion>
        </DirectionProvider>
      </ErrorBoundary>
    </StrictMode>,
  )
}

void start()
