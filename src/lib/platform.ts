/** iPhone and iPad. iPadOS introduces itself as a Mac, but a Mac has no touch screen. */
export const isIOS =
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)

/** Opened from the Home Screen, as an app. */
export const isInstalled =
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
