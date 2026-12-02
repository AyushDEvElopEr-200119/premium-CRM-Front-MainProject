import { useRef, useState, type PointerEvent } from 'react'
import { motion } from 'framer-motion'
import { brandShare, compactMoney, money, num, trend, type BrandId } from '../../data/ceo'
import { cn } from '../../components/ui'
import { spring } from '../../lib/motion'

const presets = [
  { label: '7D', days: 7 },
  { label: '14D', days: 14 },
  { label: 'Month', days: 31 },
]

/**
 * Slim-bar revenue chart. Drag across the bars to select any range — the selection and
 * its totals follow the pointer 1:1; the presets just set the range for you.
 */
export default function RangeChart({ brand }: { brand: BrandId }) {
  const share = brandShare[brand]
  const revenue = trend.revenue.map((v) => v * share)
  const bookings = trend.bookings.map((v) => v * share)
  const n = revenue.length
  const max = Math.max(...revenue) * 1.08

  const [range, setRange] = useState<[number, number]>([n - 7, n - 1])
  const [hover, setHover] = useState<number | null>(null)
  const anchor = useRef<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const [a, b] = range[0] <= range[1] ? range : [range[1], range[0]]
  const sum = (arr: number[], s: number, e: number) => arr.slice(s, e + 1).reduce((t, v) => t + v, 0)
  const days = b - a + 1
  const rev = sum(revenue, a, b)
  const book = sum(bookings, a, b)
  const prevStart = Math.max(0, a - days)
  const prev = a > 0 ? sum(revenue, prevStart, a - 1) * (days / (a - prevStart)) : null
  const change = prev ? Math.round(((rev - prev) / prev) * 100) : null

  const indexAt = (e: PointerEvent<HTMLDivElement>) => {
    const r = ref.current!.getBoundingClientRect()
    return Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n)))
  }

  const stats = [
    { label: 'Revenue', value: money(rev) },
    { label: 'Bookings', value: num(book) },
    { label: 'Avg / day', value: money(rev / days) },
    { label: 'vs prior period', value: change === null ? '—' : `${change >= 0 ? '+' : ''}${change}%`, tone: change === null ? '' : change >= 0 ? 'text-up' : 'text-down' },
  ]

  return (
    <section className="card flex min-w-0 flex-col p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold tracking-[-0.01em]">Revenue</h3>
          <p className="text-[12px] text-muted">
            {a + 1} – {b + 1} Oct · drag across the chart to pick a range
          </p>
        </div>
        <div className="flex rounded-full bg-[var(--fill)] p-0.5">
          {presets.map((p) => {
            const on = days === p.days && b === n - 1
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => setRange([n - p.days, n - 1])}
                className={cn('h-7 rounded-full px-3 text-[12px] font-medium transition-colors', on ? 'bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,.08)]' : 'text-muted hover:text-ink')}
              >
                {p.label}
              </button>
            )
          })}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label}>
            <dt className="text-[11.5px] text-muted">{s.label}</dt>
            <dd className={cn('text-[18px] font-semibold tabular-nums tracking-[-0.02em]', s.tone)}>{s.value}</dd>
          </div>
        ))}
      </dl>

      <div className="relative mt-6 flex min-h-[170px] flex-1 gap-3">
        <div
          ref={ref}
          className="relative flex-1 cursor-col-resize touch-pan-y select-none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            const i = indexAt(e)
            anchor.current = i
            setDragging(true)
            setRange([i, i])
          }}
          onPointerMove={(e) => {
            const i = indexAt(e)
            setHover(i)
            if (anchor.current !== null) setRange([anchor.current, i])
          }}
          onPointerUp={() => {
            anchor.current = null
            setDragging(false)
          }}
          onPointerLeave={() => setHover(null)}
        >
          {/* selection wash + dashed edges */}
          <motion.div
            className="pointer-events-none absolute inset-y-0 rounded-[10px] bg-[var(--accent-soft)]/60"
            animate={{ left: `${(a / n) * 100}%`, width: `${(days / n) * 100}%` }}
            transition={spring}
          />
          {[a, b + 1].map((edge, i) => (
            <motion.span
              key={i}
              className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[var(--accent)]/60"
              animate={{ left: `${(edge / n) * 100}%` }}
              transition={spring}
            />
          ))}
          {/* range total pill */}
          <motion.div
            className="pointer-events-none absolute -top-3 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg"
            animate={{ left: `${((a + days / 2) / n) * 100}%` }}
            transition={spring}
          >
            {compactMoney(rev)} <span className="font-normal text-white/60">· {days}d</span>
          </motion.div>

          <div className="absolute inset-0 flex items-end gap-[3px] px-[1px]">
            {revenue.map((v, i) => {
              const inRange = i >= a && i <= b
              return (
                <motion.div
                  key={i}
                  // colour via CSS (Framer can't blend CSS variables); height on a spring
                  className={cn(
                    'relative flex-1 rounded-t-full transition-colors duration-150',
                    inRange ? 'bg-[var(--accent)]' : hover === i ? 'bg-[#cfcfc8]' : 'bg-[#e6e6e0]',
                  )}
                  initial={{ height: 0 }}
                  animate={{ height: `${(v / max) * 100}%` }}
                  transition={{ ...spring, delay: i * 0.012 }}
                />
              )
            })}
          </div>
          {hover !== null && !dragging && (
            <div
              className="pointer-events-none absolute bottom-full mb-6 -translate-x-1/2 whitespace-nowrap rounded-lg bg-white px-2 py-1 text-[11px] shadow-[0_0_0_1px_#e8e8e3,0_6px_16px_-6px_rgba(0,0,0,.2)]"
              style={{ left: `${((hover + 0.5) / n) * 100}%` }}
            >
              <span className="font-semibold">{hover + 1} Oct</span> · {money(revenue[hover])}
            </div>
          )}
        </div>
      </div>
      <div className="mt-2 flex justify-between text-[10.5px] text-muted">
        {['1 Oct', '8', '15', '22', '31 Oct'].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
    </section>
  )
}
