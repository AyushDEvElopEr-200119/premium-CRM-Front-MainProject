import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, LogOut, Search } from 'lucide-react'
import { spring, springSnappy } from '../../lib/motion'
import { cn } from '../../components/ui'
import { useAdmin } from '../../admin/store'
import { Initials } from '../../admin/ui'
import { type NavEntry } from '../../admin/nav'
import { visibleNav } from '../../admin/permissions'

/** Premium Transfers mark: a gold map pin with a "P". */
export function PtLogo({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="shrink-0 drop-shadow-[0_6px_14px_rgba(20,33,61,0.35)]">
      <defs>
        <linearGradient id="pt-navy" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#22335a" />
          <stop offset="1" stopColor="#111c34" />
        </linearGradient>
        <linearGradient id="pt-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0cb6a" />
          <stop offset="1" stopColor="#c8962e" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#pt-navy)" />
      <path d="M20 7c-5.5 0-9.5 4.1-9.5 9.4 0 6.9 9.5 16.6 9.5 16.6s9.5-9.7 9.5-16.6C29.5 11.1 25.5 7 20 7Z" fill="url(#pt-gold)" />
      <path d="M17 11.5h4.2a4 4 0 0 1 0 8H19.6V24H17V11.5Zm2.6 2.3v3.4h1.5a1.7 1.7 0 0 0 0-3.4h-1.5Z" fill="#14213d" />
    </svg>
  )
}

/** Coloured rounded-square icon, lit from the top like a System Settings tile. */
export function IconTile({ icon: Icon, color, size = 24 }: { icon: NavEntry['icon']; color: string; size?: number }) {
  return (
    <span
      className="pt-icon relative shrink-0"
      style={{ width: size, height: size, borderRadius: size * 0.3, background: `linear-gradient(180deg, color-mix(in srgb, ${color} 78%, #fff), ${color})`, ['--tile' as string]: color }}
    >
      <Icon size={size * 0.58} strokeWidth={2.2} />
    </span>
  )
}

const isNew = (s: unknown) => s === 'New' || s === 'Not contacted'

export default function GlassSidebar({ active, onSelect, pillId }: { active: string; onSelect: (id: string) => void; pillId: string }) {
  const [query, setQuery] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const { session, actions, data } = useAdmin()
  const parentOf = (id: string) => (id.includes('/') && !id.startsWith('group/') ? id.split('/')[0] : null)
  const [open, setOpen] = useState<Set<string>>(() => new Set([parentOf(active) ?? '']))
  // keep the active page's group open when navigating from elsewhere (toolbar, links)
  const [seen, setSeen] = useState(active)
  if (seen !== active) {
    setSeen(active)
    const p = parentOf(active)
    if (p && !open.has(p)) setOpen(new Set(open).add(p))
  }

  // "/" jumps to the menu search, as in Apple's apps
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) && !t.isContentEditable) {
        e.preventDefault()
        search.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // live counts beside the items that need attention
  const r = data.records
  const badges: Record<string, number> = {
    enquiry: ['checkout', 'quote', 'contact', 'carrier', 'business', 'chatAi', 'abandon'].reduce((t, c) => t + (r[c] ?? []).filter((x) => isNew(x.status)).length, 0),
    leads: (r.leads ?? []).filter((x) => x.stage === 'New').length,
    quotations: (r.quotations ?? []).filter((x) => x.status === 'Sent').length,
    operators: (r.operatorJobs ?? []).filter((x) => x.status === 'Offered').length + (r.operatorCompliance ?? []).filter((x) => x.status === 'Expiring' || x.status === 'Expired').length,
    complaints: (r.complaints ?? []).filter((x) => x.status === 'Open').length,
    notifications: (r.notifications ?? []).filter((x) => !x.read).length,
    whatsapp: (r.whatsapp ?? []).filter((x) => !x.outgoing && !x.read).length,
  }

  const allowed = useMemo(() => visibleNav(session?.role, data.forms.roles), [session?.role, data.forms.roles])
  const q = query.trim().toLowerCase()
  const sections = useMemo(
    () =>
      allowed
        .map((s) => ({
          ...s,
          items: s.items
            .map((i): NavEntry | null => {
              if (!q || i.label.toLowerCase().includes(q)) return i
              const kids = i.children?.filter((c) => c.label.toLowerCase().includes(q))
              return kids?.length ? { ...i, children: kids } : null
            })
            .filter((i): i is NavEntry => !!i),
        }))
        .filter((s) => s.items.length),
    [allowed, q],
  )

  const toggle = (id: string) => {
    const next = new Set(open)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setOpen(next)
  }
  const row = (on: boolean) =>
    cn('relative flex min-h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2 py-1 text-left text-[13.5px] tracking-[-0.005em] transition-colors duration-150', on ? 'font-medium text-white' : 'text-ink/90 hover:bg-[var(--tint-2)]')
  const pill = <motion.span layoutId={pillId} transition={springSnappy} className="absolute inset-0 rounded-[9px] bg-[var(--sys-blue)] shadow-[inset_0_1px_0_rgba(255,255,255,.18),0_6px_16px_-8px_var(--sys-blue)]" />
  const badge = (n: number | undefined, on: boolean) =>
    n ? <span className={cn('relative ml-auto grid h-[19px] min-w-[19px] place-items-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums', on ? 'bg-white/25 text-white' : 'bg-[var(--tint-3)] text-muted')}>{n}</span> : null

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-1.5 pt-1">
        <PtLogo size={40} />
        <div className="min-w-0">
          <p className="bg-gradient-to-b from-[#d9a93f] to-[#a87a1f] bg-clip-text text-[13px] font-bold leading-tight tracking-[0.06em] text-transparent dark:from-[#f3d27a] dark:to-[#d2a03a]">PREMIUM TRANSFERS</p>
          <p className="caption mt-0.5 text-[11.5px] text-muted">Operations console</p>
        </div>
      </div>

      <label className="mt-5 flex h-[34px] items-center gap-2 rounded-[10px] bg-[var(--tint-2)] px-2.5 text-[13px] ring-1 ring-transparent transition-shadow focus-within:bg-[var(--raised)] focus-within:ring-[var(--sys-blue)]">
        <Search size={14} className="shrink-0 text-muted" />
        <input ref={search} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setQuery('')} placeholder="Search" aria-label="Search menu" className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted" />
        {!query && <kbd className="rounded-[5px] border border-[var(--hair)] px-1.5 font-sans text-[10.5px] text-muted">/</kbd>}
      </label>

      <nav className="mt-5 flex flex-col gap-5">
        {sections.map((s) => (
          <div key={s.title}>
            <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted/80">{s.title}</p>
            <div className="flex flex-col gap-0.5">
              {s.items.map((item) => {
                if (!item.children) {
                  const on = item.id === active
                  return (
                    <button key={item.id} type="button" onClick={() => onSelect(item.id)} aria-current={on ? 'page' : undefined} className={row(on)}>
                      {on && pill}
                      <IconTile icon={item.icon} color={item.color} />
                      <span className="relative truncate">{item.label}</span>
                      {badge(badges[item.id], on)}
                    </button>
                  )
                }
                const expanded = !!q || open.has(item.id)
                const holdsActive = item.children.some((c) => c.id === active)
                return (
                  <div key={item.id}>
                    <button type="button" onClick={() => toggle(item.id)} aria-expanded={expanded} className={cn(row(false), holdsActive && 'font-semibold')}>
                      <IconTile icon={item.icon} color={item.color} />
                      <span className="relative flex-1 truncate">{item.label}</span>
                      {!expanded && badge(badges[item.id], false)}
                      <ChevronRight size={14} className={cn('shrink-0 text-muted transition-transform duration-200', expanded && 'rotate-90')} />
                    </button>
                    <AnimatePresence initial={false}>
                      {expanded && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ ...spring, duration: 0.3 }} className="overflow-hidden">
                          <div className="flex flex-col gap-0.5 py-0.5 pl-[34px]">
                            {item.children.map((c) => {
                              const on = c.id === active
                              return (
                                <button key={c.id} type="button" onClick={() => onSelect(c.id)} aria-current={on ? 'page' : undefined} className={cn(row(on), 'min-h-[30px] text-[13px]')}>
                                  {on && pill}
                                  <span className="relative truncate">{c.label}</span>
                                </button>
                              )
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
        {!sections.length && <p className="px-2 text-[12px] text-muted">No matches for “{query}”</p>}
      </nav>

      {session && (
        <div className="mt-auto pt-6">
          <div className="flex items-center gap-2.5 rounded-[16px] bg-[var(--tint-1)] p-2.5 shadow-[inset_0_0_0_1px_var(--hair)]">
            <button type="button" onClick={() => onSelect('profile')} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
              <Initials name={session.name} size={34} color="var(--sys-indigo)" />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold">{session.name}</span>
                <span className="caption block truncate text-[11.5px] text-muted">{session.role}</span>
              </span>
            </button>
            <button type="button" onClick={actions.logout} aria-label="Sign out" className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
