import NumberFlow, { type NumberFlowProps } from '@number-flow/react'
import { LOCALE } from '../lib/format.ts'

const SPIN = { duration: 500, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }

/** A number whose digits roll to their new value, picking up from where they are. */
export function Num(props: Omit<NumberFlowProps, 'locales'>) {
  return <NumberFlow locales={LOCALE} transformTiming={SPIN} opacityTiming={{ duration: 200, easing: 'ease-out' }} {...props} />
}
