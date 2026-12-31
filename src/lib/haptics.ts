import { hapticTrigger } from 'ios-haptics'
import { useCallback } from 'react'
import { useData } from '../data/app.ts'

/**
 * A light tap of the iPhone's vibration motor on every press. Returns a ref for the button.
 * It relies on a side effect of Safari's switches, so nothing may ever depend on it: where it
 * does not work, the button is an ordinary button.
 */
export function useHaptics() {
  const { haptics } = useData().settings
  return useCallback(
    (button: HTMLElement | null) => {
      if (!button || !haptics) return
      try {
        hapticTrigger(button)
      } catch {
        return
      }
      return () => button.querySelector(':scope > [data-haptic-trigger]')?.remove()
    },
    [haptics],
  )
}
