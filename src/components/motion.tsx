import { useEffect, useRef, useState, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion } from 'framer-motion'
import { spring } from '../lib/motion'

/**
 * Rises and fades in the first time it scrolls into view. Critically damped spring,
 * no overshoot. With reduced motion, MotionConfig drops the movement and keeps the fade.
 */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      // trigger on the leading edge, so very tall cards (long tables) still reveal
      viewport={{ once: true, amount: 'some', margin: '0px 0px -8% 0px' }}
      transition={{ ...spring, duration: 0.6, delay }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Counts to `value` on a spring. A new value re-targets from the number currently on
 * screen (interruptible), so switching brands mid-count never jumps. Text is written
 * straight to the DOM per frame, so React doesn't re-render every tick.
 */
export function AnimatedNumber({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const reduced = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const formatRef = useRef(format)
  useEffect(() => {
    formatRef.current = format
  }, [format])
  const mv = useMotionValue(reduced ? value : 0)
  const [initial] = useState(() => format(reduced ? value : 0))

  useEffect(() => {
    if (reduced) {
      mv.set(value)
      return
    }
    const controls = animate(mv, value, { type: 'spring', bounce: 0, duration: 1.1 })
    return () => controls.stop()
  }, [value, reduced, mv])

  useMotionValueEvent(mv, 'change', (v) => {
    if (ref.current) ref.current.textContent = formatRef.current(v)
  })

  return (
    <span ref={ref} className={className}>
      {initial}
    </span>
  )
}
