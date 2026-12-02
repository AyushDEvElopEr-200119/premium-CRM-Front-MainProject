import { ChevronRight } from 'lucide-react'
import { motion } from 'framer-motion'
import { brands, num, type BrandId } from '../../data/ceo'
import { pipelineStages, stageCount } from '../../data/sales'
import { Card, CardHeader, Select, cn } from '../../components/ui'
import { AnimatedNumber } from '../../components/motion'
import { spring } from '../../lib/motion'
import { useState } from 'react'

/** Six-stage pipeline with per-brand counts; percentages are vs. that scope's new leads. */
export default function Pipeline({ brand, className }: { brand: BrandId; className?: string }) {
  const [local, setLocal] = useState<BrandId>('all')
  const scope = local === 'all' ? brand : local
  const base = stageCount('new', scope)

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader
        title="Sales Pipeline"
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
      <div className="no-scrollbar -mx-1 mt-4 overflow-x-auto px-1">
        <ol className="grid min-w-[860px] grid-cols-6 gap-2.5">
          {pipelineStages.map((s, i) => {
            const count = stageCount(s.key, scope)
            const pct = Math.round((count / base) * 100)
            return (
              <li key={s.key} className="relative flex min-w-0 flex-col">
                <div
                  className="flex h-9 items-center pl-3 pr-5 text-[12.5px] font-semibold"
                  style={{
                    background: `color-mix(in srgb, ${s.color} 16%, transparent)`,
                    color: `color-mix(in srgb, ${s.color} 75%, var(--ink))`,
                    clipPath: 'polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%)',
                    borderRadius: '10px 0 0 10px',
                  }}
                >
                  {s.label}
                </div>
                {i < pipelineStages.length - 1 && (
                  <ChevronRight size={14} className="absolute -right-[11px] top-[11px] text-muted" aria-hidden />
                )}
                <div className="mt-2 rounded-[14px] px-2 py-2 ring-1 ring-line">
                  <AnimatedNumber value={count} format={num} className="block text-[22px] font-semibold tabular-nums tracking-tight" />
                  <p className="text-[12px] font-medium text-muted">{pct}%</p>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-2">
                    <motion.div className="h-full rounded-full" style={{ background: s.color }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={spring} />
                  </div>
                  <ul className="mt-2.5 flex flex-col gap-1 border-t border-line pt-2">
                    {brands.map((b) => (
                      <li
                        key={b.id}
                        className={cn('flex items-center gap-1.5 text-[11px] transition-opacity', scope !== 'all' && scope !== b.id && 'opacity-35')}
                      >
                        <span className="size-2 shrink-0 rounded-full" style={{ background: b.color }} />
                        <span className="min-w-0 flex-1 truncate">{b.name}</span>
                        <span className="font-semibold tabular-nums">{num(s.byBrand[b.id])}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </Card>
  )
}
