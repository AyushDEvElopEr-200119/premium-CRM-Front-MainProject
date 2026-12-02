import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion'
import { Bell, ChevronDown, Search } from 'lucide-react'
import { navItems, type NavItem } from '../../data/ceo'
import { Avatar, IconButton, ThemeToggle, cn } from '../../components/ui'
import { spring, springSnappy } from '../../lib/motion'
import { navIcons } from '../shared/icons'

const primary: { label: string; item: NavItem }[] = [
  { label: 'Overview', item: 'CEO Dashboard' },
  { label: 'Technology', item: 'CTO Dashboard' },
  { label: 'Sales', item: 'Sales & CRM' },
  { label: 'Operations', item: 'Operations' },
  { label: 'Finance', item: 'Finance & Accounts' },
]

function Mark() {
  return (
    <svg viewBox="0 0 24 24" className="size-[22px]" aria-hidden>
      <path d="M4 5h11l-3 4H4z" fill="currentColor" />
      <path d="M4 11h9l-3 4H4z" fill="currentColor" opacity=".75" />
      <path d="M4 17h7l-3 4H4z" fill="currentColor" opacity=".5" />
    </svg>
  )
}

/**
 * Slim top bar: logo, centred pill navigation, utilities. Translucent so content
 * scrolls beneath; a soft edge fades in only once something is under it. "More"
 * grows out of its own button (anchored origin) and folds back the same way.
 */
export default function TopBar({ page, onPage }: { page: NavItem; onPage: (p: NavItem) => void }) {
  const [more, setMore] = useState(false)
  const moreRef = useRef<HTMLDivElement>(null)
  const { scrollY } = useScroll()
  const edge = useTransform(scrollY, [0, 16], [0, 1])

  useEffect(() => {
    if (!more) return
    const close = (e: PointerEvent) => !moreRef.current?.contains(e.target as Node) && setMore(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMore(false)
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [more])

  const inPrimary = primary.some((p) => p.item === page)
  const go = (item: NavItem) => {
    onPage(item)
    setMore(false)
  }

  return (
    <header className="sticky top-0 z-30 bg-[#f4f4f0]/80 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 sm:px-8">
        <button type="button" onClick={() => go('CEO Dashboard')} className="flex shrink-0 items-center gap-2 text-ink">
          <Mark />
          <span className="hidden text-[15px] font-semibold tracking-[-0.02em] sm:block">Chauffeur Group</span>
        </button>

        <nav aria-label="Modules" className="mx-auto flex min-w-0 items-center">
          <div className="flex items-center gap-0.5 rounded-full bg-white p-1 shadow-[0_0_0_1px_#e8e8e3]">
            {primary.map((p) => {
              const on = page === p.item
              return (
                <button
                  key={p.item}
                  type="button"
                  aria-current={on ? 'page' : undefined}
                  onPointerDown={(e) => e.button === 0 && go(p.item)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && go(p.item)}
                  className={cn(
                    'relative h-8 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition-colors',
                    on ? 'text-ink' : 'text-muted hover:text-ink',
                    // phones keep Overview + More; the rest live in More
                    p.item !== 'CEO Dashboard' && !on && 'hidden md:block',
                  )}
                >
                  {on && <motion.span layoutId="lumen-nav" transition={springSnappy} className="absolute inset-0 rounded-full bg-[#f1f1ec]" />}
                  <span className="relative">{p.label}</span>
                </button>
              )
            })}
            <div ref={moreRef} className="relative">
              <button
                type="button"
                aria-expanded={more}
                aria-haspopup="menu"
                onPointerDown={(e) => e.button === 0 && setMore((m) => !m)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setMore((m) => !m)}
                className={cn('relative flex h-8 items-center gap-1 rounded-full px-3.5 text-[13px] font-medium transition-colors', !inPrimary ? 'text-ink' : 'text-muted hover:text-ink')}
              >
                {!inPrimary && <motion.span layoutId="lumen-nav" transition={springSnappy} className="absolute inset-0 rounded-full bg-[#f1f1ec]" />}
                <span className="relative max-w-[120px] truncate">{inPrimary ? 'More' : page}</span>
                <motion.span className="relative" animate={{ rotate: more ? 180 : 0 }} transition={springSnappy}>
                  <ChevronDown size={14} />
                </motion.span>
              </button>
              <AnimatePresence>
                {more && (
                  <motion.div
                    role="menu"
                    className="absolute right-0 top-11 z-40 w-[260px] rounded-[16px] bg-white/95 p-1.5 shadow-[0_0_0_1px_#e8e8e3,0_18px_40px_-12px_rgba(24,24,27,.25)] backdrop-blur-xl"
                    style={{ transformOrigin: 'top right' }}
                    initial={{ opacity: 0, scale: 0.92, y: -6, filter: 'blur(4px)' }}
                    animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, scale: 0.92, y: -6, filter: 'blur(4px)' }}
                    transition={{ ...spring, duration: 0.3 }}
                  >
                    {navItems.map((item) => {
                      const Icon = navIcons[item]
                      return (
                        <button
                          key={item}
                          role="menuitem"
                          type="button"
                          onClick={() => go(item)}
                          className={cn('flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] hover:bg-[#f4f4f0]', page === item && 'bg-[#f4f4f0] font-medium')}
                        >
                          <Icon size={15} className="text-muted" />
                          {item}
                        </button>
                      )
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <IconButton className="hidden bg-white shadow-[0_0_0_1px_#e8e8e3] md:grid" aria-label="Search">
            <Search size={16} />
          </IconButton>
          <ThemeToggle className="!bg-white !shadow-[0_0_0_1px_#e8e8e3]" />
          <IconButton className="relative bg-white shadow-[0_0_0_1px_#e8e8e3]" aria-label="Notifications, 12 unread">
            <Bell size={16} />
            <motion.span
              className="absolute right-2 top-2 size-2 rounded-full bg-accent ring-2 ring-white"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ ...springSnappy, delay: 0.5 }}
            />
          </IconButton>
          <Avatar id={12} size={36} className="hidden ring-2 ring-white sm:block" />
        </div>
      </div>
      <motion.div style={{ opacity: edge }} className="pointer-events-none absolute inset-x-0 top-full h-4 bg-gradient-to-b from-black/[.05] to-transparent" />
    </header>
  )
}
