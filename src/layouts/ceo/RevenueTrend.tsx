import { useState } from 'react'
import { motion } from 'framer-motion'
import { brands, brandShare, compactMoney, money, num, trend, type BrandId } from '../../data/ceo'
import { Card, CardHeader, Select, cn } from '../../components/ui'
import { smoothPath } from '../../components/charts'
import { spring } from '../../lib/motion'

const MAX = 200000
const ticks = [200000, 150000, 100000, 50000, 0]
const labelDays = [1, 5, 10, 15, 20, 25, 31]

export default function RevenueTrend({ brand }: { brand: BrandId }) {
  const [local, setLocal] = useState<BrandId>('all')
  const [hover, setHover] = useState<number | null>(null)
  const scope = local === 'all' ? brand : local
  const share = brandShare[scope]
  const revenue = trend.revenue.map((v) => v * share)
  const bookings = trend.bookings.map((v) => v * share)
  const bMax = Math.max(...trend.bookings) * 1.05

  const n = revenue.length
  const points = bookings.map((b, i) => [((i + 0.5) / n) * 100, 100 - (b / bMax) * 100 * 0.92] as [number, number])
  // Scale bookings line into same space as bars when filtered, so it stays readable.
  const scaled = points.map(([x, y]) => [x, 100 - (100 - y) * (share === 1 ? 1 : 0.85 + share * 0.15)] as [number, number])

  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Revenue & Bookings Trend"
        right={
          <Select value={local} onChange={(e) => setLocal(e.target.value as BrandId)} aria-label="Brand filter">
            <option value="all">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        }
      />
      <div className="mt-3 flex items-center justify-center gap-5 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[var(--bar-to)]" /> Revenue (£)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[var(--line-color)]" /> Bookings
        </span>
      </div>

      <div className="mt-3 flex min-h-[220px] flex-1 gap-2">
        <div className="flex flex-col justify-between pb-6 text-right text-[10px] text-muted">
          {ticks.map((t) => (
            <span key={t} className="leading-none">
              {t === 0 ? '0' : compactMoney(t)}
            </span>
          ))}
        </div>
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div className="relative flex-1">
            {/* grid */}
            {ticks.map((t, i) => (
              <span key={t} className="absolute inset-x-0 border-t border-dashed border-line" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} />
            ))}
            {/* bars */}
            <div className="absolute inset-0 flex items-end gap-[3px]">
              {revenue.map((v, i) => (
                <div
                  key={i}
                  className="relative flex h-full flex-1 items-end"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                >
                  <motion.div
                    className="w-full rounded-t-[4px] bg-gradient-to-b from-[var(--bar-from)] to-[var(--bar-to)]"
                    initial={{ height: 0 }}
                    animate={{ height: `${(v / MAX) * 100}%`, opacity: hover === null || hover === i ? 1 : 0.55 }}
                    transition={{ ...spring, delay: i * 0.015 }}
                  />
                </div>
              ))}
            </div>
            {/* bookings line */}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full overflow-visible">
              <motion.path
                d={smoothPath(scaled)}
                fill="none"
                style={{ stroke: 'var(--line-color)' }}
                strokeWidth={2.2}
                vectorEffect="non-scaling-stroke"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4, delay: 0.3 }}
              />
            </svg>
            {scaled.map(([x, y], i) => (
              <span
                key={i}
                className="pointer-events-none absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-[var(--line-color)] bg-surface"
                style={{ left: `${x}%`, top: `${y}%` }}
              />
            ))}
            {hover !== null && (
              <div
                className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-[11px] text-surface shadow-lg"
                style={{ left: `${Math.min(Math.max(scaled[hover][0], 15), 85)}%`, top: 0 }}
              >
                <p className="font-semibold">{hover + 1} Oct</p>
                <p>Revenue: {money(revenue[hover])}</p>
                <p>Bookings: {num(bookings[hover])}</p>
              </div>
            )}
          </div>
          <div className="relative mt-2 h-4 text-[10px] text-muted">
            {labelDays.map((d) => (
              <span
                key={d}
                className={cn('absolute whitespace-nowrap', d === 31 ? 'right-0' : '-translate-x-1/2')}
                style={d === 31 ? undefined : { left: `${((d - 0.5) / n) * 100}%` }}
              >
                {d} Oct
              </span>
            ))}
          </div>
        </div>
      </div>
    </Card>
  )
}
