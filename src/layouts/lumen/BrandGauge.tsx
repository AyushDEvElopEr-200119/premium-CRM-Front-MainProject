import { useState } from 'react'
import { motion } from 'framer-motion'
import { brands, compactMoney, kpis, money } from '../../data/ceo'
import { Trend, cn } from '../../components/ui'
import { spring } from '../../lib/motion'

const R = 80
const STROKE = 16
const HALF = Math.PI * R // length of the half circle
const GAP = 4

/** Half-circle gauge: each brand's share of revenue as an arc, total in the middle. */
export default function BrandGauge() {
  const [active, setActive] = useState<number | null>(null)
  const total = brands.reduce((s, b) => s + b.revenue, 0)
  const lens = brands.map((b) => (b.revenue / total) * HALF)
  const arcs = brands.map((b, i) => ({ b, len: lens[i], start: lens.slice(0, i).reduce((t, l) => t + l, 0) }))
  const shown = active === null ? null : brands[active]

  return (
    <section className="card flex min-w-0 flex-col p-5">
      <h3 className="text-[15px] font-semibold tracking-[-0.01em]">Revenue by brand</h3>
      <p className="text-[12px] text-muted">Share of group revenue this month</p>
      <div className="relative mx-auto mt-7 w-full max-w-[240px]">
        <svg viewBox={`0 0 ${2 * R + STROKE} ${R + STROKE}`} className="w-full overflow-visible">
          <g transform={`translate(${STROKE / 2}, ${R + STROKE / 2})`}>
            <path d={`M0 0 A${R} ${R} 0 0 1 ${2 * R} 0`} fill="none" stroke="#efefea" strokeWidth={STROKE} strokeLinecap="round" />
            {arcs.map(({ b, start, len }, i) => (
              <motion.path
                key={b.id}
                d={`M0 0 A${R} ${R} 0 0 1 ${2 * R} 0`}
                fill="none"
                style={{ stroke: b.color, cursor: 'pointer' }}
                strokeWidth={active === i ? STROKE + 4 : STROKE}
                strokeLinecap="butt"
                strokeDasharray={`${Math.max(len - GAP, 1)} ${HALF * 2}`}
                strokeDashoffset={-start}
                initial={{ opacity: 0 }}
                animate={{ opacity: active === null || active === i ? 1 : 0.3 }}
                transition={{ ...spring, delay: active === null ? i * 0.08 : 0 }}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
              />
            ))}
          </g>
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 text-center">
          <p className="text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{compactMoney(shown?.revenue ?? total)}</p>
          <p className="mt-1 text-[11.5px] text-muted">{shown ? `${shown.name} · ${shown.revenueShare}%` : 'Total revenue'}</p>
        </div>
      </div>
      <ul className="mt-5 flex flex-col divide-y divide-[var(--line)]">
        {brands.map((b, i) => (
          <li
            key={b.id}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            className={cn('flex items-center gap-2.5 py-2 text-[12.5px] transition-opacity', active !== null && active !== i && 'opacity-45')}
          >
            <span className="size-2 rounded-full" style={{ background: b.color }} />
            <span className="min-w-0 flex-1 truncate">{b.name}</span>
            <span className="font-semibold tabular-nums">{money(b.revenue)}</span>
            <Trend value={b.trend.revenue} className="w-10 justify-end text-[11px]" />
          </li>
        ))}
      </ul>
      <p className="mt-auto flex items-center justify-between pt-3 text-[11.5px] text-muted">
        Group <span className="flex items-center gap-1.5 font-semibold text-ink">{money(kpis[0].value)} <Trend value={kpis[0].change} className="text-[11px]" /></span>
      </p>
    </section>
  )
}
