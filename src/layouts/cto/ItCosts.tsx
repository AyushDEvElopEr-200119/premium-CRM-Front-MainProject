import { useState } from 'react'
import { motion } from 'framer-motion'
import { money } from '../../data/ceo'
import { costCategories, itCosts, monthTotal } from '../../data/cto'
import { Card, CardHeader, Trend, cn } from '../../components/ui'
import { AnimatedNumber } from '../../components/motion'
import { spring } from '../../lib/motion'

const CHART_H = 180
const LABEL_H = 23 // month label + gap under each bar

/** Six months of IT spend stacked by category. Picking a month drives the breakdown on the right. */
export default function ItCosts({ className }: { className?: string }) {
  const last = itCosts.length - 1
  const [sel, setSel] = useState(last)
  const max = Math.max(...itCosts.map((_, i) => monthTotal(i)))
  const top = Math.ceil(max / 4000) * 4000
  const total = monthTotal(sel)
  const change = sel > 0 ? Math.round(((total - monthTotal(sel - 1)) / monthTotal(sel - 1)) * 100) : 0

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="IT Costs Overview" right={<span className="rounded-full bg-surface-2 px-3 py-1 text-[11.5px] font-medium">Last 6 months</span>} />
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
        {costCategories.map((c) => (
          <span key={c.key} className="flex items-center gap-1.5">
            <span className="size-2 rounded-[3px]" style={{ background: c.color }} />
            {c.short}
          </span>
        ))}
      </div>

      <div className="mt-4 flex flex-1 flex-col gap-4 sm:flex-row">
        <div className="flex min-w-0 flex-1 items-end gap-2">
          <div className="flex flex-col justify-between text-right text-[10.5px] leading-none tabular-nums text-muted" style={{ height: CHART_H, marginBottom: LABEL_H }}>
            {[top, top * 0.75, top * 0.5, top * 0.25, 0].map((v) => (
              <span key={v}>{v ? `£${v / 1000}K` : '£0'}</span>
            ))}
          </div>
          <div className="flex flex-1 items-end justify-around gap-2">
            {itCosts.map((m, i) => (
              <button
                key={m.month}
                type="button"
                aria-pressed={sel === i}
                aria-label={`${m.month}: ${money(monthTotal(i))}`}
                onClick={() => setSel(i)}
                onMouseEnter={() => setSel(i)}
                className="flex flex-1 flex-col items-center gap-1.5"
              >
                <span className={cn('flex w-full max-w-[34px] flex-col-reverse overflow-hidden rounded-t-[6px] transition-opacity', sel !== i && 'opacity-55')} style={{ height: CHART_H }}>
                  {costCategories.map((c, ci) => (
                    <motion.span
                      key={c.key}
                      className="block w-full border-t border-[var(--surface)] first:border-t-0"
                      style={{ background: c.color }}
                      initial={{ height: 0 }}
                      animate={{ height: (m.values[c.key] / top) * CHART_H }}
                      transition={{ ...spring, delay: i * 0.04 + ci * 0.02 }}
                    />
                  ))}
                </span>
                <span className={cn('text-[11px]', sel === i ? 'font-semibold text-ink' : 'text-muted')}>{m.month}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 flex-col rounded-[14px] bg-surface-2 p-3.5 sm:w-[210px]">
          <p className="text-[11.5px] text-muted">Total IT cost · {itCosts[sel].month}</p>
          <p className="mt-0.5 flex items-baseline gap-2">
            <AnimatedNumber value={total} format={money} className="text-[22px] font-semibold tracking-[-0.03em] tabular-nums" />
            {sel > 0 && <Trend value={change} goodWhenUp={false} className="text-[11.5px]" />}
          </p>
          <ul className="mt-3 flex flex-col gap-2 text-[12px]">
            {costCategories.map((c) => (
              <li key={c.key} className="flex items-center gap-2">
                <span className="size-2 shrink-0 rounded-[3px]" style={{ background: c.color }} />
                <span className="min-w-0 flex-1 truncate">{c.label}</span>
                <span className="font-semibold tabular-nums">{money(itCosts[sel].values[c.key])}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  )
}
