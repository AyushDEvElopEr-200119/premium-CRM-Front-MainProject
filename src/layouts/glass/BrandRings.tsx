import { useState } from 'react'
import { motion } from 'framer-motion'
import { brands, compactMoney, money } from '../../data/ceo'
import { cn } from '../../components/ui'
import { spring } from '../../lib/motion'
import Widget from './Widget'

// Monthly revenue targets per brand → ring progress (Activity-ring metaphor).
const targets = { pt: 500000, ac: 400000, pc: 450000 }
const SIZE = 200
const STROKE = 20
const GAP = 4

export default function BrandRings() {
  const [focus, setFocus] = useState<string | null>(null)
  const total = brands.reduce((s, b) => s + b.revenue, 0)

  return (
    <Widget title="Revenue by Brand" caption={`${compactMoney(total)} total · vs. monthly target`}>
      <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-[180px] shrink-0 -rotate-90">
          {brands.map((b, i) => {
            const r = SIZE / 2 - STROKE / 2 - i * (STROKE + GAP)
            const progress = Math.min(b.revenue / targets[b.id], 1)
            const dim = focus !== null && focus !== b.id
            return (
              <g key={b.id} opacity={dim ? 0.35 : 1} style={{ transition: 'opacity 200ms' }}>
                <circle cx={SIZE / 2} cy={SIZE / 2} r={r} fill="none" strokeWidth={STROKE} style={{ stroke: b.color, opacity: 0.22 }} />
                <motion.circle
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={r}
                  fill="none"
                  strokeWidth={STROKE}
                  strokeLinecap="round"
                  style={{ stroke: b.color }}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: progress }}
                  transition={{ ...spring, duration: 1, delay: 0.1 + i * 0.08 }}
                />
              </g>
            )
          })}
        </svg>
        <ul className="flex w-full min-w-0 flex-col gap-3">
          {brands.map((b) => {
            const pct = Math.round((b.revenue / targets[b.id]) * 100)
            return (
              <li
                key={b.id}
                onPointerEnter={() => setFocus(b.id)}
                onPointerLeave={() => setFocus(null)}
                className={cn('flex items-center gap-2.5 transition-opacity', focus && focus !== b.id && 'opacity-50')}
              >
                <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: b.color }} />
                <div className="min-w-0 flex-1">
                  <p className="caption truncate text-[11.5px] font-medium text-muted">{b.name}</p>
                  <p className="text-[15px] font-semibold tabular-nums tracking-[-0.01em]">{money(b.revenue)}</p>
                </div>
                <span className="text-[13px] font-semibold tabular-nums" style={{ color: b.color }}>
                  {pct}%
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </Widget>
  )
}
