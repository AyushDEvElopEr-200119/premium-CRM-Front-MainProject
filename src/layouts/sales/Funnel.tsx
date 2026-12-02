import { motion } from 'framer-motion'
import { num, type BrandId } from '../../data/ceo'
import { stageCount } from '../../data/sales'
import { Card, CardHeader, cn } from '../../components/ui'
import { spring } from '../../lib/motion'

const levels = [
  { key: 'new', label: 'Leads', color: 'var(--c5)' },
  { key: 'qualified', label: 'Qualified', color: 'var(--c4)' },
  { key: 'quote', label: 'Quotes', color: 'var(--c1)' },
  { key: 'won', label: 'Bookings', color: 'var(--c3)' },
]
const W = 200
const LEVEL_H = 46
const GAP = 4

/** Conversion funnel — each band's top/bottom width is that stage's share; reshapes on a spring. */
export default function Funnel({ brand, className }: { brand: BrandId; className?: string }) {
  const counts = levels.map((l) => stageCount(l.key, brand))
  const widths = counts.map((c) => Math.max((c / counts[0]) * W, W * 0.18))
  const H = levels.length * (LEVEL_H + GAP) - GAP

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Conversion Funnel" />
      <div className="mt-4 flex flex-1 items-center gap-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-[48%] max-w-[220px] shrink-0 overflow-visible">
          {levels.map((l, i) => {
            const top = widths[i]
            const bottom = i < levels.length - 1 ? widths[i + 1] : widths[i] * 0.7
            const y0 = i * (LEVEL_H + GAP)
            const y1 = y0 + LEVEL_H
            const points = `${(W - top) / 2},${y0} ${(W + top) / 2},${y0} ${(W + bottom) / 2},${y1} ${(W - bottom) / 2},${y1}`
            return (
              <motion.polygon
                key={l.key}
                initial={false}
                animate={{ points }}
                transition={spring}
                style={{ fill: l.color }}
                strokeLinejoin="round"
                className="drop-shadow-[0_6px_10px_rgba(0,0,0,.08)]"
              />
            )
          })}
        </svg>
        <ul className="flex min-w-0 flex-1 flex-col justify-around self-stretch">
          {levels.map((l, i) => (
            <li key={l.key} className="text-[12.5px]">
              <span className="text-[15px] font-semibold tabular-nums">{num(counts[i])}</span>{' '}
              <span className="text-muted">
                {l.label} ({Math.round((counts[i] / counts[0]) * 100)}%)
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}
