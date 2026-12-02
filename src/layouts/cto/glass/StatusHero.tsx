import { useRef, useState, type PointerEvent } from 'react'
import { motion } from 'framer-motion'
import { brands, type BrandId } from '../../../data/ceo'
import { applications, brandDowntime, brandUptime, dailyLatency, integrations } from '../../../data/cto'
import { cn } from '../../../components/ui'
import { smoothPath } from '../../../components/charts'
import { spring, springSnappy } from '../../../lib/motion'
import Widget from '../../glass/Widget'
import BrandLogo from '../../shared/BrandLogo'

const DAYS = dailyLatency.length
const cellColor = (mins: number) => (mins === 0 ? 'var(--sys-green)' : mins < 10 ? 'var(--sys-orange)' : 'var(--sys-red)')
const CH_W = 600
const CH_H = 64

/**
 * Status-page hero: headline + quick facts, one lane of daily cells per brand, and the
 * group's response time underneath. Hovering any day lights up that column everywhere.
 */
export default function StatusHero({ brand }: { brand: BrandId }) {
  const [day, setDay] = useState<number | null>(null)
  const chartRef = useRef<HTMLDivElement>(null)

  const issues = applications.filter((a) => a.status !== 'Online').length + integrations.filter((i) => i.status === 'Degraded').length
  const incidentDays = new Set(Object.values(brandDowntime).flatMap((d) => d.flatMap((m, i) => (m ? [i] : [])))).size
  const shown = day ?? DAYS - 1

  const max = Math.max(...dailyLatency) * 1.1
  const pts = dailyLatency.map((v, i) => [(i / (DAYS - 1)) * CH_W, CH_H - (v / max) * CH_H] as [number, number])
  const line = smoothPath(pts)

  const fromChart = (e: PointerEvent) => {
    const r = chartRef.current!.getBoundingClientRect()
    setDay(Math.round(Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1) * (DAYS - 1)))
  }

  return (
    <Widget className="h-full">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="caption flex items-center gap-2 text-[12px] font-semibold text-muted">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-[var(--sys-green)] opacity-60 motion-reduce:hidden" />
              <span className="relative size-2 rounded-full bg-[var(--sys-green)]" />
            </span>
            Live · updated 1 min ago
          </p>
          <h2 className="display mt-2 text-[clamp(1.6rem,2.4vw,2.1rem)] font-bold">{issues ? 'Operational' : 'All systems operational'}</h2>
          <p className="mt-1 text-[13px] text-muted">
            {issues ? (
              <>
                <span className="font-semibold text-[var(--sys-orange)]">{issues} services degraded</span> · everything else healthy
              </>
            ) : (
              'Every application and integration is responding normally'
            )}
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-2">
          {[
            ['Response p95', `${dailyLatency[DAYS - 1]} ms`, undefined],
            ['Incident days', String(incidentDays), 'var(--sys-orange)'],
            ['SLA 99.9%', 'Met', 'var(--sys-green)'],
          ].map(([k, v, c]) => (
            <div key={k} className="rounded-[14px] bg-[var(--tint-1)] px-3 py-2">
              <dt className="caption whitespace-nowrap text-[11px] text-muted">{k}</dt>
              <dd className="mt-0.5 text-[16px] font-semibold tabular-nums" style={{ color: c }}>
                {v}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-5 overflow-hidden rounded-[18px] bg-[var(--tint-1)]" onPointerLeave={() => setDay(null)}>
        {brandUptime.map((u) => {
          const b = brands.find((x) => x.id === u.brand)!
          const mins = brandDowntime[u.brand]
          const dim = brand !== 'all' && brand !== u.brand
          return (
            <div key={u.brand} className={cn('flex items-center gap-4 border-b border-[var(--hair)] px-4 py-3 transition-opacity last:border-0', dim && 'opacity-35')}>
              <div className="flex w-[168px] shrink-0 items-center gap-2.5">
                <BrandLogo id={u.brand} size={30} className="!rounded-[9px]" />
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold">{b.name}</p>
                  <p className="caption text-[11.5px] tabular-nums text-muted">
                    <span className="font-semibold text-ink">{u.uptime.toFixed(2)}%</span> · {u.downtimeMins} min
                  </p>
                </div>
              </div>
              <div className="flex h-7 min-w-0 flex-1 gap-[3px]">
                {mins.map((m, i) => (
                  <motion.button
                    key={i}
                    type="button"
                    aria-label={`${b.name}, ${i + 1} Oct: ${m ? `${m} min down` : 'no downtime'}`}
                    onPointerEnter={() => setDay(i)}
                    onFocus={() => setDay(i)}
                    className="flex-1 rounded-[4px]"
                    style={{ background: cellColor(m) }}
                    initial={{ opacity: 0, scaleY: 0.4 }}
                    animate={{ opacity: day == null || day === i ? 1 : 0.35, scaleY: day === i ? 1.12 : 1 }}
                    transition={{ ...springSnappy, delay: day == null ? i * 0.008 : 0 }}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-2 flex items-center justify-between px-1 text-[11.5px]">
        <span className="caption text-muted">1 Oct</span>
        <span className="caption tabular-nums">
          <span className="font-semibold">{shown + 1} Oct</span>
          {brandUptime.map((u) => {
            const m = brandDowntime[u.brand][shown]
            return (
              <span key={u.brand} className="text-muted">
                {' · '}
                <span style={{ color: `var(--brand-${u.brand})` }}>●</span> {m ? <span style={{ color: cellColor(m) }}>{m} min</span> : 'ok'}
              </span>
            )
          })}
        </span>
        <span className="caption text-muted">31 Oct</span>
      </div>

      <div className="mt-auto pt-5">
        <div className="mb-2 flex items-baseline justify-between text-[12px]">
          <span className="caption font-semibold text-muted">Response time · p95</span>
          <span className={cn('font-semibold tabular-nums', dailyLatency[shown] >= 1000 ? 'text-[var(--sys-red)]' : 'text-[var(--sys-blue-ink)]')}>{dailyLatency[shown]} ms</span>
        </div>
        <div ref={chartRef} className="relative cursor-crosshair touch-none" onPointerMove={fromChart} onPointerDown={fromChart} onPointerLeave={() => setDay(null)}>
          <svg viewBox={`0 0 ${CH_W} ${CH_H}`} preserveAspectRatio="none" className="block h-16 w-full overflow-visible">
            <defs>
              <linearGradient id="cto-latency" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style={{ stopColor: 'var(--sys-blue)' }} stopOpacity={0.35} />
                <stop offset="100%" style={{ stopColor: 'var(--sys-blue)' }} stopOpacity={0} />
              </linearGradient>
            </defs>
            <motion.path d={`${line} L${CH_W},${CH_H} L0,${CH_H} Z`} fill="url(#cto-latency)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
            <motion.path
              d={line}
              fill="none"
              style={{ stroke: 'var(--sys-blue)' }}
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
              // pathLength dashes break under non-scaling-stroke, so fade instead of drawing in
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ ...spring, duration: 0.8 }}
            />
          </svg>
          {/* crosshair in HTML so the dot stays round despite the stretched SVG */}
          <motion.div
            className="pointer-events-none absolute inset-y-0 w-px bg-[var(--tint-line)]"
            initial={false}
            animate={{ left: `${(shown / (DAYS - 1)) * 100}%`, opacity: day == null ? 0 : 1 }}
            transition={springSnappy}
          >
            <motion.span
              className="absolute left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--ring-bg)] bg-[var(--sys-blue-ink)]"
              initial={false}
              animate={{ top: `${(pts[shown][1] / CH_H) * 100}%` }}
              transition={springSnappy}
            />
          </motion.div>
        </div>
      </div>
    </Widget>
  )
}
