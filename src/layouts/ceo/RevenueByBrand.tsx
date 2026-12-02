import { useState } from 'react'
import { motion } from 'framer-motion'
import { brands, compactMoney, kpis, money } from '../../data/ceo'
import { Card, CardHeader, Trend, cn } from '../../components/ui'
import { Donut } from '../../components/charts'
import { spring } from '../../lib/motion'

/**
 * Revenue split by brand: donut + one row per brand (revenue, share bar, growth),
 * with a group total footer. Hovering a row or a segment highlights both.
 */
export default function RevenueByBrand() {
  const [active, setActive] = useState<number | null>(null)
  const total = brands.reduce((s, b) => s + b.revenue, 0)
  const top = Math.max(...brands.map((b) => b.revenue))
  const shown = active === null ? null : brands[active]

  return (
    <Card className="flex flex-col">
      <CardHeader title="Revenue by Brand" />
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-3 sm:flex-row">
        <Donut
          size={168}
          thickness={28}
          segments={brands.map((b) => ({ label: b.name, value: b.revenue, color: b.color }))}
          active={active}
          onHover={setActive}
        >
          <div>
            <p className="text-[22px] font-semibold tracking-tight">{compactMoney(shown?.revenue ?? total)}</p>
            <p className="text-[11px] text-muted">{shown ? `${shown.revenueShare}% of total` : 'Total Revenue'}</p>
          </div>
        </Donut>

        <ul className="flex w-full min-w-0 flex-1 flex-col gap-3">
          {brands.map((b, i) => (
            <li
              key={b.id}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              className={cn('cursor-default rounded-xl px-2.5 py-2 transition-[background,opacity]', active === i && 'bg-surface-2', active !== null && active !== i && 'opacity-50')}
            >
              <div className="flex items-center gap-2 text-[12px]">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: b.color }} />
                <span className="min-w-0 flex-1 truncate">{b.name}</span>
                <Trend value={b.trend.revenue} className="text-[11px]" />
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-2">
                <span className="text-[16px] font-semibold tabular-nums tracking-tight">{money(b.revenue)}</span>
                <span className="text-[11.5px] text-muted">{b.revenueShare}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: b.color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${(b.revenue / top) * 100}%` }}
                  transition={{ ...spring, delay: 0.1 + i * 0.06 }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 border-t border-line pt-3 text-[12px]">
        <span className="text-muted">Group revenue</span>
        <span className="flex items-center gap-2">
          <span className="font-semibold tabular-nums">{money(kpis[0].value)}</span>
          <Trend value={kpis[0].change} className="text-[11.5px]" />
          <span className="text-muted">vs last month</span>
        </span>
      </div>
    </Card>
  )
}
