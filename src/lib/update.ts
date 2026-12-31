import { useRegisterSW } from 'virtual:pwa-register/react'

const HOUR = 3_600_000

/**
 * Installs the service worker, which makes the app open without a connection.
 * Returns a function that switches to a new version, once one has been downloaded.
 */
export function useAppUpdate(): (() => void) | null {
  const {
    needRefresh: [isReady],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,
    onRegisteredSW(_, registration) {
      if (!registration) return
      // An app on the Home Screen can stay open for days, so look again when it comes back.
      let lastCheck = Date.now()
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || Date.now() - lastCheck < HOUR) return
        lastCheck = Date.now()
        registration.update().catch(() => {})
      })
    },
  })
  return isReady ? () => void updateServiceWorker(true) : null
}
