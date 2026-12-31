import { useEffect } from 'react'
import type { Theme } from '../domain/types.ts'

const systemDark = matchMedia('(prefers-color-scheme: dark)')

/** Keeps the page in the chosen theme. index.html reads the copy in localStorage before the first paint. */
export function useTheme(theme: Theme) {
  useEffect(() => {
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && systemDark.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = dark ? '#000000' : '#ffffff'
    }
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // Only costs a flash of the other theme on the next launch.
    }
    apply()
    systemDark.addEventListener('change', apply)
    return () => systemDark.removeEventListener('change', apply)
  }, [theme])
}
