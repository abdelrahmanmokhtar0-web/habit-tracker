import type { HTMLMotionProps } from 'motion/react'
import * as m from 'motion/react-m'
import { pop } from '../lib/motion.ts'

type ButtonProps = HTMLMotionProps<'button'> & {
  /** `solid` for the one main action of a view, `soft` for the rest, `danger` for deleting. */
  look?: 'solid' | 'soft' | 'danger'
}

const LOOKS = {
  solid: 'bg-ink text-on-ink',
  soft: 'bg-fill text-ink',
  danger: 'bg-fill text-danger',
}

export function Button({ look = 'soft', className = '', ...props }: ButtonProps) {
  return (
    <m.button
      type="button"
      whileTap={{ scale: 0.96 }}
      transition={pop}
      className={`flex min-h-12 items-center justify-center gap-2 rounded-control px-4 text-base font-medium disabled:opacity-40 ${LOOKS[look]} ${className}`}
      {...props}
    />
  )
}

/** Always 44px, whatever the size of the icon. The label is read by VoiceOver. */
export function IconButton({ label, className = '', ...props }: HTMLMotionProps<'button'> & { label: string }) {
  return (
    <m.button
      type="button"
      aria-label={label}
      whileTap={{ scale: 0.88 }}
      transition={pop}
      className={`grid size-11 shrink-0 place-items-center rounded-control text-ink disabled:opacity-25 ${className}`}
      {...props}
    />
  )
}
