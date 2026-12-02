import { useRef, useState, type PointerEvent } from 'react'
import { motion } from 'framer-motion'
import { brandShare, kpis, money, num, trend, type BrandId } from '../../data/ceo'
import { SegmentedControl, Trend } from '../../components/ui'
import { smoothPath } from '../../components/charts'
import { spring } from '../../lib/motion'
import { AnimatedNumber } from '../../components/motion'
import Widget from './Widget'

type Metric = 'revenue' | 'bookings'
const W = 1000
const H = 260

/**
 * Stocks-style chart you can scrub: the headline value follows the pointer 1:1
 * (continuous feedback), and switching metric morphs the line on a spring.
 */
export default function RevenueHero({ brand }: { brand: BrandId }) {
  const [metric, setMetric] = useState<Metric>('revenue')
  const [scrub, setScrub] = useState<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  const share = brandShare[brand]
  const data = (metric === 'revenue' ? trend.revenue : trend.bookings).map((v) => v * share)
  const max = Math.max(...data) * 1.12
  const min = Math.min(...data) * 0.7
  const pts = data.map((v, i) => [(i / (data.length - 1)) * W, H - ((v - min) / (max - min)) * H] as [number, number])
  const line = smoothPath(pts)
  const color = metric === 'revenue' ? 'var(--c4)' : 'var(--c5)'

  const total = metric === 'revenue' ? kpis[0].value * share : kpis[1].value * share
  const fmt = metric === 'revenue' ? money : num
  const headline = scrub === null ? fmt(total) : fmt(data[scrub])
  const sub = scrub === null ? 'October 2026' : `${scrub + 1} October 2026`

  function track(e: PointerEvent<HTMLDivElement>) {
    const rect = ref.current!.getBoundingClientRect()
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1)
    setScrub(Math.round(ratio * (data.length - 1)))
  }

  return (
    <Widget
      className="min-h-[360px]"
      right={
        <SegmentedControl
          ariaLabel="Chart metric"
          layoutId="hero-metric"
          className="bg-[var(--tint-2)] p-0.5"
          thumbClassName="bg-[var(--thumb)] shadow-[var(--thumb-shadow)]"
            activeTextClassName="text-ink"
          itemClassName="h-7"
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'revenue', label: 'Revenue' },
            { value: 'bookings', label: 'Bookings' },
          ]}
        />
      }
      title={metric === 'revenue' ? 'Total Revenue' : 'Total Bookings'}
      caption={sub}
    >
      <div className="-mt-2 flex items-baseline gap-3">
        <p className="display text-[clamp(2rem,4vw,3rem)] font-semibold tabular-nums">
          {scrub === null ? <AnimatedNumber key={metric} value={total} format={fmt} /> : headline}
        </p>
        {scrub === null && <Trend value={metric === 'revenue' ? kpis[0].change : kpis[1].change} className="text-[14px]" />}
      </div>

      <div
        ref={ref}
        className="relative mt-4 flex-1 cursor-crosshair touch-pan-y select-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          track(e)
        }}
        onPointerMove={track}
        onPointerLeave={() => setScrub(null)}
        onPointerUp={(e) => e.pointerType !== 'mouse' && setScrub(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id="hero-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: color, stopOpacity: 0.35 }} />
              <stop offset="100%" style={{ stopColor: color, stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="var(--hair)" vectorEffect="non-scaling-stroke" />
          ))}
          <motion.path animate={{ d: `${line} L${W},${H} L0,${H} Z` }} initial={false} transition={spring} fill="url(#hero-fill)" />
          <motion.path
            animate={{ d: line }}
            initial={false}
            transition={spring}
            fill="none"
            style={{ stroke: color }}
            strokeWidth={2.5}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {scrub !== null && (
          <>
            <span className="pointer-events-none absolute inset-y-0 w-px bg-[var(--tint-line)]" style={{ left: `${(pts[scrub][0] / W) * 100}%` }} />
            <span
              className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-black"
              style={{ left: `${(pts[scrub][0] / W) * 100}%`, top: `${(pts[scrub][1] / H) * 100}%`, background: color }}
            />
          </>
        )}
      </div>
      <div className="caption mt-2 flex justify-between text-[11px] font-medium text-muted">
        {['Oct 1', 'Oct 8', 'Oct 15', 'Oct 22', 'Oct 31'].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
    </Widget>
  )
}
