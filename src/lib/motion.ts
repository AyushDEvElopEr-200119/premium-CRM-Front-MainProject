import type { Transition } from 'framer-motion'

// Apple-style springs (see .agents/skills/apple-design). Framer's `bounce`/`duration`
// map to Apple's damping/response: bounce 0 ≈ damping 1.0 (critically damped).

/** Default UI spring — critically damped, no overshoot. */
export const spring: Transition = { type: 'spring', bounce: 0, duration: 0.4 }

/** Snappier critically damped spring for small controls (indicators, toggles). */
export const springSnappy: Transition = { type: 'spring', bounce: 0, duration: 0.3 }

/** Drawer / sheet — damping ≈ 0.8, response 0.3. Only after a gesture carried momentum. */
export const springSheet: Transition = { type: 'spring', bounce: 0.2, duration: 0.3 }

/** Momentum projection: where a flick would come to rest (Apple's exponential-decay form). */
export function project(velocity: number, decelerationRate = 0.998) {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate)
}

/** Nearest value in `points` to `value`. */
export function nearest(points: number[], value: number) {
  return points.reduce((best, p) => (Math.abs(p - value) < Math.abs(best - value) ? p : best), points[0])
}
