import { useRef, useState, type PointerEvent } from 'react'
import { motion } from 'framer-motion'
import { num, type BrandId } from '../../data/ceo'
import { dailySeries, weekLabels, weekly } from '../../data/sales'
import { Card, CardHeader, Select, cn } from '../../components/ui'
import { smoothPath } from '../../components/charts'
import { spring } from '../../lib/motion'

type Range = 'daily' | 'weekly'

/** Lines are drawn in percent space, so every coordinate is relative to the plot box. */
function niceMax(v: number) {
  const step = v > 400 ? 100 : v > 100 ? 50 : v > 40 ? 20 : 10
  return Math.ceil((v * 1.1) / step) * step
}

/**
 * Leads → Bookings over time. Legend chips toggle series; scrubbing reads every
 * series at that point (continuous 1:1 feedback). Lines morph on a spring when the
 * brand or range changes.
 */
export default function LeadsTrend({ brand, className }: { brand: BrandId; className?: string }) {
  const [range, setRange] = useState<Range>('daily')
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [at, setAt] = useState<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  const series = dailySeries(brand).map((s) => ({ ...s, values: range === 'daily' ? s.values : weekly(s.values) }))
  const n = series[0].values.length
  const visible = series.filter((s) => !hidden.has(s.key))
  const max = niceMax(Math.max(...(visible.length ? visible : series).flatMap((s) => s.values)))
  const ticks = [max, (max * 3) / 4, max / 2, max / 4, 0]
  const x = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100)
  const y = (v: number) => 100 - (v / max) * 100

  // 5/15/25 Oct are 'minor' labels, hidden on narrow screens so the axis never crowds
  const labels =
    range === 'daily'
      ? [1, 5, 10, 15, 20, 25, 31].map((d) => ({ i: d - 1, text: `${d} Oct`, minor: d % 10 === 5 }))
      : weekLabels.map((t, i) => ({ i, text: t, minor: i % 2 === 1 }))

  function track(e: PointerEvent<HTMLDivElement>) {
    const r = ref.current!.getBoundingClientRect()
    setAt(Math.round(Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1) * (n - 1)))
  }

  const toggle = (key: string) =>
    setHidden((h) => {
      const next = new Set(h)
      if (next.has(key)) next.delete(key)
      else if (next.size < series.length - 1) next.add(key) // keep at least one line
      return next
    })

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader
        title="Leads & Bookings Trend"
        right={
          <Select value={range} onChange={(e) => setRange(e.target.value as Range)} aria-label="Range">
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </Select>
        }
      />
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {series.map((s) => {
          const off = hidden.has(s.key)
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={!off}
              onClick={() => toggle(s.key)}
              className={cn('flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] transition-opacity hover:bg-surface-2', off && 'opacity-40')}
            >
              <span className="size-2.5 rounded-full" style={{ background: s.color }} />
              {s.label}
            </button>
          )
        })}
      </div>

      <div className="mt-2 flex min-h-[230px] flex-1 gap-2">
        <div className="flex flex-col justify-between pb-6 text-right text-[10px] tabular-nums text-muted">
          {ticks.map((t) => (
            <span key={t} className="leading-none">
              {Math.round(t)}
            </span>
          ))}
        </div>
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div
            ref={ref}
            className="relative flex-1 cursor-crosshair touch-pan-y select-none"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              track(e)
            }}
            onPointerMove={track}
            onPointerLeave={() => setAt(null)}
            onPointerUp={(e) => e.pointerType !== 'mouse' && setAt(null)}
          >
            {ticks.map((t, i) => (
              <span key={t} className="absolute inset-x-0 border-t border-dashed border-line" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} />
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
              <defs>
                <linearGradient id="leads-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: 'var(--c5)', stopOpacity: 0.18 }} />
                  <stop offset="100%" style={{ stopColor: 'var(--c5)', stopOpacity: 0 }} />
                </linearGradient>
              </defs>
              {series.map((s, si) => {
                const pts = s.values.map((v, i) => [x(i), y(v)] as [number, number])
                const d = smoothPath(pts)
                const off = hidden.has(s.key)
                return (
                  <g key={s.key}>
                    {si === 0 && (
                      <motion.path initial={false} animate={{ d: `${d} L100,100 L0,100 Z`, opacity: off ? 0 : 1 }} transition={spring} fill="url(#leads-fill)" />
                    )}
                    <motion.path
                      initial={false}
                      animate={{ d, opacity: off ? 0 : 1 }}
                      transition={spring}
                      fill="none"
                      style={{ stroke: s.color }}
                      strokeWidth={2.2}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                )
              })}
            </svg>
            {at !== null && (
              <>
                <span className="pointer-events-none absolute inset-y-0 w-px bg-ink/25" style={{ left: `${x(at)}%` }} />
                {visible.map((s) => (
                  <span
                    key={s.key}
                    className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface)] dark:border-black"
                    style={{ left: `${x(at)}%`, top: `${y(s.values[at])}%`, background: s.color }}
                  />
                ))}
                <div
                  className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-[11px] text-[var(--bg)] shadow-lg dark:bg-white dark:text-black"
                  style={{ left: `${Math.min(Math.max(x(at), 14), 86)}%` }}
                >
                  <p className="mb-0.5 font-semibold">{range === 'daily' ? `${at + 1} Oct` : weekLabels[at]}</p>
                  {visible.map((s) => (
                    <p key={s.key} className="flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full" style={{ background: s.color }} />
                      {s.label}: <span className="font-semibold tabular-nums">{num(s.values[at])}</span>
                    </p>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="relative mt-2 h-4 text-[10px] text-muted">
            {labels.map((l) => (
              <span
                key={l.text}
                className={cn('absolute whitespace-nowrap', l.i === 0 ? 'left-0' : l.i === n - 1 ? 'right-0' : '-translate-x-1/2', l.minor && 'hidden sm:inline')}
                style={l.i === 0 || l.i === n - 1 ? undefined : { left: `${x(l.i)}%` }}
              >
                {l.text}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Card>
  )
}
