import { useState } from 'react'
import { motion } from 'framer-motion'
import { serverMetrics, servers, type ServerMetric } from '../../../data/cto'
import { SegmentedControl } from '../../../components/ui'
import { spring } from '../../../lib/motion'
import Widget from '../../glass/Widget'

const R = 34
const C = 2 * Math.PI * R
const ARC = C * 0.75 // 270° gauge
const tone = (v: number) => (v >= 80 ? 'var(--sys-red)' : v >= 60 ? 'var(--sys-orange)' : 'var(--sys-green)')

/** Watch-style gauges; switching metric re-targets every needle from where it is now. */
export default function ServerGauges() {
  const [metric, setMetric] = useState<ServerMetric>('CPU')
  const avg = Math.round(servers.reduce((s, x) => s + x.load[metric], 0) / servers.length)

  return (
    <Widget
      title="Infrastructure"
      caption={`${servers.length} server groups · average ${metric.toLowerCase()} ${avg}%`}
      right={
        <SegmentedControl
          ariaLabel="Metric"
          layoutId="cto-glass-metric"
          className="bg-[var(--tint-2)] p-0.5"
          thumbClassName="bg-[var(--thumb)] shadow-[var(--thumb-shadow)]"
          activeTextClassName="text-ink"
          itemClassName="h-7 px-2.5 text-[11.5px]"
          value={metric}
          onChange={setMetric}
          options={serverMetrics.map((m) => ({ value: m, label: m }))}
        />
      }
      className="h-full"
    >
      <div className="grid flex-1 grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-6">
        {servers.map((s, i) => {
          const v = s.load[metric]
          return (
            <div key={s.name} className="flex min-w-0 flex-col items-center gap-2 text-center">
              <div className="relative size-[88px]">
                <svg viewBox="0 0 88 88" className="size-full rotate-[135deg]">
                  <circle cx={44} cy={44} r={R} fill="none" style={{ stroke: 'var(--tint-2)' }} strokeWidth={8} strokeLinecap="round" strokeDasharray={`${ARC} ${C}`} />
                  <motion.circle
                    cx={44}
                    cy={44}
                    r={R}
                    fill="none"
                    strokeWidth={8}
                    strokeLinecap="round"
                    strokeDasharray={`${ARC} ${C}`}
                    // colour is a CSS var, so it eases via CSS; the arc length stays on the spring
                    style={{ stroke: tone(v), transition: 'stroke 300ms ease-out' }}
                    initial={{ strokeDashoffset: ARC }}
                    animate={{ strokeDashoffset: ARC * (1 - v / 100) }}
                    transition={{ ...spring, delay: i * 0.04 }}
                  />
                </svg>
                <span className="absolute inset-0 grid place-items-center">
                  <span className="display text-[20px] font-semibold tabular-nums">
                    {v}
                    <span className="text-[11px] text-muted">%</span>
                  </span>
                </span>
              </div>
              <p className="caption line-clamp-2 text-[11.5px] font-medium leading-tight text-ink/85">{s.name.replace('AWS · ', 'AWS ')}</p>
            </div>
          )
        })}
      </div>
    </Widget>
  )
}
