import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'

const PIECES = 18

/** The day is complete: a handful of squares fly out once from the number and fade. */
export function Burst() {
  if (useReducedMotion()) return null
  return (
    <span aria-hidden className="pointer-events-none absolute top-1/2 left-1/2">
      {Array.from({ length: PIECES }, (_, i) => {
        const angle = (i / PIECES) * Math.PI * 2 + (i % 3) * 0.12
        const distance = 84 + ((i * 37) % 60)
        const size = 7 + ((i * 5) % 8)
        return (
          <m.span
            key={i}
            initial={{ x: 0, y: 0, scale: 0.2, opacity: 1, rotate: 0 }}
            animate={{
              x: Math.cos(angle) * distance,
              y: Math.sin(angle) * distance * 0.7,
              scale: 1,
              rotate: ((i % 5) - 2) * 40,
              opacity: 0,
            }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], opacity: { duration: 0.45, delay: 0.4 } }}
            style={{ width: size, height: size, marginInlineStart: -size / 2, marginTop: -size / 2 }}
            className={`absolute rounded-[22%] ${['bg-accent', 'bg-(--level-3)', 'bg-(--level-2)'][i % 3]}`}
          />
        )
      })}
    </span>
  )
}
