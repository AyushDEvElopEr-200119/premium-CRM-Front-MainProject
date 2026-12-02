import { useState } from 'react'
import { motion } from 'framer-motion'
import { DUE_SOON_DAYS, TODAY, subscriptions } from '../../../data/cto'
import { money } from '../../../data/ceo'
import { cn } from '../../../components/ui'
import { springSnappy } from '../../../lib/motion'
import Widget from '../../glass/Widget'

const DAY = 86_400_000
const SPAN = 70 // days shown on the timeline
const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** Renewals on a 10-week timeline; hovering a dot or a row highlights its partner. */
export default function Renewals() {
  const [hot, setHot] = useState<string | null>(null)
  const dated = subscriptions
    .filter((s) => s.renews)
    .map((s) => ({ ...s, date: new Date(s.renews!), days: Math.round((new Date(s.renews!).getTime() - TODAY.getTime()) / DAY) }))
    .sort((a, b) => a.days - b.days)
  const auto = subscriptions.filter((s) => !s.renews)
  const ticks = [0, 1, 2].map((m) => new Date(TODAY.getFullYear(), TODAY.getMonth() + 1 + m, 1))
    .filter((d) => { const days = (d.getTime() - TODAY.getTime()) / DAY; return days >= 7 && days <= SPAN }) // keep clear of the Today label

  return (
    <Widget title="Renewals" caption={`${dated.filter((d) => d.days <= DUE_SOON_DAYS).length} in the next two weeks`} className="h-full">
      <div className="relative mx-2 mb-7 mt-3 h-6">
        <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-[var(--tint-3)]" />
        <div className="absolute left-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-[var(--sys-orange)]/60" style={{ width: `${(DUE_SOON_DAYS / SPAN) * 100}%` }} />
        {ticks.map((t) => (
          <span key={t.getTime()} className="caption absolute top-full mt-1 -translate-x-1/2 text-[10.5px] text-muted" style={{ left: `${((t.getTime() - TODAY.getTime()) / DAY / SPAN) * 100}%` }}>
            {t.toLocaleDateString('en-GB', { month: 'short' })}
          </span>
        ))}
        <span className="caption absolute left-0 top-full mt-1 text-[10.5px] font-semibold">Today</span>
        {dated
          .filter((d) => d.days <= SPAN)
          .map((d) => {
            const soon = d.days <= DUE_SOON_DAYS
            return (
              <motion.button
                key={d.service}
                type="button"
                aria-label={`${d.service} renews ${fmt(d.date)}`}
                onPointerEnter={() => setHot(d.service)}
                onPointerLeave={() => setHot(null)}
                className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[var(--ring-bg)]"
                style={{ left: `${(d.days / SPAN) * 100}%`, background: soon ? 'var(--sys-orange)' : 'var(--sys-blue)' }}
                animate={{ scale: hot === d.service ? 1.6 : 1 }}
                transition={springSnappy}
              />
            )
          })}
      </div>

      <ul className="flex flex-col">
        {dated.slice(0, 6).map((d) => {
          const soon = d.days <= DUE_SOON_DAYS
          return (
            <li
              key={d.service}
              onPointerEnter={() => setHot(d.service)}
              onPointerLeave={() => setHot(null)}
              className={cn('flex items-center gap-3 rounded-[12px] px-2 py-2 transition-colors', hot === d.service && 'bg-[var(--tint-2)]')}
            >
              <span className="w-12 shrink-0 text-center">
                <span className="caption block text-[10.5px] font-semibold uppercase" style={{ color: soon ? 'var(--sys-orange)' : 'var(--sys-blue)' }}>
                  {d.date.toLocaleDateString('en-GB', { month: 'short' })}
                </span>
                <span className="display block text-[20px] font-semibold tabular-nums">{d.date.getDate()}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{d.service}</span>
                <span className="caption block text-[11.5px] text-muted">
                  {d.provider} · in {d.days} days
                </span>
              </span>
              <span className="text-[12.5px] font-semibold tabular-nums">{money(d.cost)}</span>
            </li>
          )
        })}
      </ul>
      <p className="caption mt-auto pt-3 text-[11.5px] text-muted">
        {dated.length - 6 > 0 && `+${dated.length - 6} later · `}Auto-pay: {auto.map((a) => a.service).join(', ')}
      </p>
    </Widget>
  )
}
