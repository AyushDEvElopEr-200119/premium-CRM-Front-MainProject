import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, CreditCard, Hotel, Plane, Puzzle, TriangleAlert, Car, type LucideIcon } from 'lucide-react'
import { apiCategories, integrations, type ApiCategory } from '../../../data/cto'
import { cn } from '../../../components/ui'
import { spring, springSnappy } from '../../../lib/motion'
import Widget, { AppIcon } from '../../glass/Widget'

const catStyle: Record<ApiCategory, { icon: LucideIcon; color: string }> = {
  Flights: { icon: Plane, color: 'var(--sys-blue)' },
  Hotels: { icon: Hotel, color: 'var(--sys-purple)' },
  Transfers: { icon: Car, color: 'var(--sys-green)' },
  Payment: { icon: CreditCard, color: 'var(--sys-orange)' },
  Others: { icon: Puzzle, color: 'var(--sys-gray)' },
}
const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${n} ms`)

/** iOS inset-grouped list: what needs attention first, then each category as an expandable row. */
export default function Integrations() {
  const [open, setOpen] = useState<ApiCategory | null>(null)
  const attention = integrations.filter((i) => i.status !== 'Active')

  return (
    <Widget title="API Integrations" caption={`${integrations.length} connected providers`} className="h-full">
      <p className="caption mb-1.5 px-1 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-muted">Needs attention</p>
      <ul className="overflow-hidden rounded-[14px] bg-[var(--tint-1)]">
        {attention.map((i) => {
          const degraded = i.status === 'Degraded'
          return (
            <li key={i.name} className="flex items-center gap-3 border-b border-[var(--hair)] px-3 py-2.5 last:border-0">
              <AppIcon color={degraded ? 'var(--sys-orange)' : 'var(--sys-gray)'} size={28}>
                <TriangleAlert size={14} />
              </AppIcon>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{i.name}</span>
                <span className="caption block text-[11.5px] text-muted">
                  {i.type} · checked {i.checked}
                </span>
              </span>
              <span className="text-right text-[12px] tabular-nums">
                <span className={cn('block font-semibold', degraded ? 'text-[var(--sys-orange)]' : 'text-muted')}>{i.status}</span>
                {degraded && (
                  <span className="caption block text-[11px] text-muted">
                    {i.success}% · {ms(i.ms)}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>

      <p className="caption mb-1.5 mt-4 px-1 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-muted">By category</p>
      <ul className="overflow-hidden rounded-[14px] bg-[var(--tint-1)]">
        {apiCategories.map((cat) => {
          const rows = integrations.filter((i) => i.type === cat)
          const live = rows.filter((r) => r.status !== 'Inactive')
          const healthy = rows.filter((r) => r.status === 'Active').length
          const latency = Math.round(live.reduce((s, r) => s + r.ms, 0) / (live.length || 1))
          const { icon: Icon, color } = catStyle[cat]
          const isOpen = open === cat
          return (
            <li key={cat} className="border-b border-[var(--hair)] last:border-0">
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : cat)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-[var(--tint-1)]">
                <AppIcon color={color} size={28}>
                  <Icon size={14} />
                </AppIcon>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold">{cat}</span>
                  <span className="caption block text-[11.5px] text-muted">
                    {healthy} of {rows.length} healthy · avg {ms(latency)}
                  </span>
                </span>
                <span className="hidden w-20 gap-[2px] sm:flex" aria-hidden>
                  {rows.map((r) => (
                    <span key={r.name} className="h-1.5 flex-1 rounded-full" style={{ background: r.status === 'Active' ? 'var(--sys-green)' : r.status === 'Degraded' ? 'var(--sys-orange)' : 'var(--sys-gray-2)' }} />
                  ))}
                </span>
                <motion.span animate={{ rotate: isOpen ? 90 : 0 }} transition={springSnappy} className="text-muted">
                  <ChevronRight size={16} />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="overflow-hidden">
                    {rows.map((r) => (
                      <li key={r.name} className="flex items-center gap-3 py-2 pl-[52px] pr-3 text-[12.5px]">
                        <span className="size-1.5 rounded-full" style={{ background: r.status === 'Active' ? 'var(--sys-green)' : r.status === 'Degraded' ? 'var(--sys-orange)' : 'var(--sys-gray)' }} />
                        <span className="min-w-0 flex-1 truncate">{r.name}</span>
                        <span className="w-14 text-right tabular-nums text-muted">{r.status === 'Inactive' ? '—' : `${r.success}%`}</span>
                        <span className="w-14 text-right tabular-nums text-muted">{r.status === 'Inactive' ? 'off' : ms(r.ms)}</span>
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </li>
          )
        })}
      </ul>
    </Widget>
  )
}
