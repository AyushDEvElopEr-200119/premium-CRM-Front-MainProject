import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { LogOut, Settings } from 'lucide-react'
import { spring } from '../lib/motion'
import { useAdmin } from './store'
import { Initials } from './ui'

/** Signed-in admin's initials; opens a small menu with settings and sign out. */
export default function AccountMenu({ onSettings, name }: { onSettings: () => void; name?: string }) {
  const { session, actions } = useAdmin()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])

  if (!session) return null
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`Account: ${session.name}`} onClick={() => setOpen((o) => !o)} className="rounded-full">
        <Initials name={name ?? session.name} size={36} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            className="absolute right-0 top-11 z-40 w-[240px] rounded-[16px] bg-[var(--raised)] p-1.5 text-ink shadow-[var(--raised-shadow)]"
            style={{ transformOrigin: 'top right' }}
            initial={{ opacity: 0, scale: 0.92, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: -6 }}
            transition={{ ...spring, duration: 0.3 }}
          >
            <div className="px-2.5 py-2">
              <p className="truncate text-[13px] font-semibold">{session.name}</p>
              <p className="truncate text-[11.5px] text-muted">
                {session.email} · {session.role}
              </p>
            </div>
            <div className="my-1 h-px bg-[var(--hair)]" />
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setOpen(false)
                onSettings()
              }}
              className="flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] hover:bg-[var(--tint-2)]"
            >
              <Settings size={15} className="text-muted" /> Settings
            </button>
            <button role="menuitem" type="button" onClick={actions.logout} className="flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] text-[var(--sys-red)] hover:bg-[var(--tint-2)]">
              <LogOut size={15} /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
