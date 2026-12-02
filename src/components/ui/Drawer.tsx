import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { project, spring, springSheet } from '../../lib/motion'
import { cn } from './index'

const WIDTH = 280

/**
 * Left-edge sheet. Tracks the pointer 1:1 while dragged, rubber-bands past the open
 * edge, and on release projects momentum to decide open vs. closed — then hands the
 * release velocity to the spring so there is no seam. Enters and exits along the same path.
 */
export default function Drawer({
  open,
  onClose,
  className,
  children,
}: {
  open: boolean
  onClose: () => void
  className?: string
  children: ReactNode
}) {
  const x = useMotionValue(-WIDTH)
  // Scrim follows the sheet position continuously, so dragging dims/undims 1:1.
  const scrim = useTransform(x, [-WIDTH, 0], [0, 1])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  function onDragEnd(_: unknown, info: PanInfo) {
    const projected = x.get() + project(info.velocity.x)
    if (projected < -WIDTH / 2) {
      onClose()
    } else {
      animate(x, 0, { ...springSheet, velocity: info.velocity.x })
    }
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="scrim"
            className="fixed inset-0 z-40 bg-black/45"
            style={{ opacity: scrim }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            key="sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className={cn('fixed inset-y-0 left-0 z-50 flex flex-col overflow-y-auto p-5 touch-pan-y', className)}
            style={{ x, width: WIDTH }}
            initial={{ x: -WIDTH }}
            animate={{ x: 0, transition: spring }}
            exit={{ x: -WIDTH, transition: spring }}
            drag="x"
            dragConstraints={{ left: -WIDTH, right: 0 }}
            dragElastic={{ left: 0, right: 0.12 }}
            dragMomentum={false}
            onDragEnd={onDragEnd}
          >
            {children}
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}
