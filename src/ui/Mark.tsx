import { Check } from 'lucide-react'
import * as m from 'motion/react-m'
import { fade, pop } from '../lib/motion.ts'

const spring = { ...pop, opacity: fade }

/** The square filling up. Fills its parent, which gives it its size and corners. */
export function Fill({ on, className = 'bg-accent' }: { on: boolean; className?: string }) {
  return (
    <m.span
      aria-hidden
      initial={false}
      animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.5 }}
      transition={spring}
      className={`absolute inset-0 rounded-[inherit] ${className}`}
    />
  )
}

/** The empty square at the end of a row, and its check. */
export function CheckSquare({ on, className = 'bg-accent text-on-accent' }: { on: boolean; className?: string }) {
  return (
    <span className="relative grid size-9 shrink-0 place-items-center rounded-check border-2 border-edge">
      <m.span
        aria-hidden
        initial={false}
        animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.5 }}
        transition={spring}
        className={`absolute -inset-0.5 grid place-items-center rounded-[inherit] ${className}`}
      >
        <Check size={22} strokeWidth={3} />
      </m.span>
    </span>
  )
}
