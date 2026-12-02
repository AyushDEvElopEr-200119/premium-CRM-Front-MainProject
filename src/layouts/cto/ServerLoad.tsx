import { useState } from 'react'
import { motion } from 'framer-motion'
import { serverMetrics, servers, type ServerMetric } from '../../data/cto'
import { Card, CardHeader, SegmentedControl, cn } from '../../components/ui'
import { spring } from '../../lib/motion'
import { loadColor } from './tokens'

/** Load per server for one metric at a time; bars re-target on a spring when the metric changes. */
export default function ServerLoad({ className }: { className?: string }) {
  const [metric, setMetric] = useState<ServerMetric>('CPU')

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader
        title="Server & Infrastructure Load"
        right={
          <span className="flex items-center gap-1.5 text-[12px] font-semibold text-up">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-up opacity-60 motion-reduce:hidden" />
              <span className="relative size-2 rounded-full bg-up" />
            </span>
            Live
          </span>
        }
      />
      <SegmentedControl
        ariaLabel="Metric"
        layoutId="cto-server-metric"
        className="mt-3 w-full bg-surface-2 p-0.5"
        itemClassName="h-7 flex-1 justify-center"
        value={metric}
        onChange={setMetric}
        options={serverMetrics.map((m) => ({ value: m, label: m }))}
      />
      <ul className="mt-4 flex flex-1 flex-col justify-between gap-3">
        {servers.map((s) => {
          const v = s.load[metric]
          const color = loadColor(v)
          return (
            <li key={s.name} className="text-[12.5px]">
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <span className="truncate">{s.name}</span>
                <motion.span key={metric + s.name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="shrink-0 font-semibold tabular-nums">
                  {v}%
                </motion.span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                <motion.div className="h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${v}%`, backgroundColor: color }} transition={spring} />
              </div>
            </li>
          )
        })}
      </ul>
      <p className="mt-4 flex gap-4 text-[11px] text-muted">
        {[
          ['var(--up)', 'Under 60%'],
          ['var(--c3)', '60–80%'],
          ['var(--down)', 'Over 80%'],
        ].map(([c, l]) => (
          <span key={l} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: c }} />
            {l}
          </span>
        ))}
      </p>
    </Card>
  )
}
