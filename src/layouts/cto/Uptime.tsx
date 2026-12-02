import { useState } from 'react'
import { motion } from 'framer-motion'
import { brands, type BrandId } from '../../data/ceo'
import { brandUptime, dailyUptime } from '../../data/cto'
import { Card, CardHeader, cn } from '../../components/ui'
import { spring } from '../../lib/motion'

const FLOOR = 96 // y-axis starts here so small dips are visible

function Ring({ value, color, dim }: { value: number; color: string; dim: boolean }) {
  const size = 80
  const t = 8
  const r = (size - t) / 2
  const c = 2 * Math.PI * r
  return (
    <motion.div className="relative" style={{ width: size, height: size }} animate={{ opacity: dim ? 0.35 : 1 }} transition={spring}>
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={t} className="stroke-[var(--surface-2)]" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={t}
          strokeLinecap="round"
          style={{ stroke: color }}
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - value / 100) }}
          transition={{ ...spring, duration: 1 }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[13.5px] font-semibold tracking-tight tabular-nums">{value.toFixed(2)}%</span>
    </motion.div>
  )
}

/** 30-day uptime per brand site, then daily group uptime with incident days in red. */
export default function Uptime({ brand, className }: { brand: BrandId; className?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const day = hover ?? dailyUptime.length - 1

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Uptime & Downtime" right={<span className="rounded-full bg-surface-2 px-3 py-1 text-[11.5px] font-medium">Last 31 days</span>} />

      <div className="mt-4 grid grid-cols-3 gap-2">
        {brandUptime.map((u) => {
          const b = brands.find((x) => x.id === u.brand)!
          return (
            <div key={u.brand} className="flex min-w-0 flex-col items-center gap-2 text-center">
              <p className="flex h-[30px] w-full items-end justify-center text-[11.5px] font-medium leading-tight" title={b.name}>
                {b.name.replace('Premium', 'Premium\u00ad')}
              </p>
              <Ring value={u.uptime} color="var(--up)" dim={brand !== 'all' && brand !== u.brand} />
              <p className="text-[11.5px]">
                <span className={cn('font-semibold', u.downtimeMins > 20 ? 'text-down' : 'text-ink')}>{u.downtimeMins} mins</span>
                <span className="block text-muted">downtime</span>
              </p>
            </div>
          )
        })}
      </div>

      <div className="mt-5 flex items-baseline justify-between text-[11.5px]">
        <span className="text-muted">{day + 1} Oct</span>
        <span className={cn('font-semibold tabular-nums', dailyUptime[day] < 99.5 ? 'text-down' : 'text-up')}>{dailyUptime[day].toFixed(2)}% uptime</span>
      </div>
      <div className="mt-2 flex h-[110px] items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
        {dailyUptime.map((v, i) => {
          const h = Math.max(((v - FLOOR) / (100 - FLOOR)) * 100, 4)
          const bad = v < 99.5
          return (
            <motion.button
              key={i}
              type="button"
              aria-label={`${i + 1} Oct: ${v.toFixed(2)}% uptime`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              className={cn('flex-1 rounded-t-[3px] transition-opacity', hover != null && hover !== i && 'opacity-50')}
              style={{ background: bad ? 'var(--down)' : 'var(--up)' }}
              initial={{ height: 0 }}
              animate={{ height: `${h}%` }}
              transition={{ ...spring, delay: i * 0.012 }}
            />
          )
        })}
      </div>
      <div className="mt-1.5 flex justify-between text-[10.5px] text-muted">
        {[1, 8, 15, 22, 31].map((d) => (
          <span key={d}>{d} Oct</span>
        ))}
      </div>
    </Card>
  )
}
