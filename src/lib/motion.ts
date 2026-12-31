import type { Transition } from 'motion/react'

/** A press or a check: quick, with a hint of bounce. A new tap picks up from wherever it is. */
export const pop: Transition = { type: 'spring', stiffness: 620, damping: 26, mass: 0.7 }

/** Things that slide or grow into place, without overshooting. */
export const glide: Transition = { type: 'spring', stiffness: 380, damping: 36 }

/** Appearing and disappearing. */
export const fade: Transition = { duration: 0.16, ease: 'easeOut' }
