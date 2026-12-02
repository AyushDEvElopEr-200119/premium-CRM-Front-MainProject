import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { brands, num, type BrandId } from '../../data/ceo'
import { pipelineStages, stageCount } from '../../data/sales'
import { SegmentedControl, cn } from '../../components/ui'
import { AnimatedNumber } from '../../components/motion'
import { spring } from '../../lib/motion'
import Widget from './Widget'

const short: Record<BrandId, string> = { all: 'All', pt: 'PremiumTransfers', ac: 'AnyCar', pc: 'PremiumChauffeur' }

/**
 * Pipeline as a flow of liquid capsules: each stage fills to its share of new leads,
 * the chip between stages is the step conversion, and hovering a stage grows a brand
 * breakdown up out of that capsule (anchored origin).
 */
export default function PipelineFlow({ brand }: { brand: BrandId }) {
  const [local, setLocal] = useState<BrandId>('all')
  const [focus, setFocus] = useState<number | null>(null)
  const scope = local === 'all' ? brand : local
  const base = stageCount('new', scope)

  return (
    <Widget
      title="Pipeline"
      caption="From first contact to confirmed booking"
      right={
        <div className="no-scrollbar max-w-[52vw] overflow-x-auto">
          <SegmentedControl
            ariaLabel="Pipeline brand"
            layoutId="glass-pipeline-brand"
            className="w-max bg-[var(--tint-2)] p-0.5"
            thumbClassName="bg-[var(--thumb)] shadow-[var(--thumb-shadow)]"
            activeTextClassName="text-ink"
            itemClassName="h-7 px-3"
            value={local}
            onChange={setLocal}
            options={(['all', 'pt', 'ac', 'pc'] as BrandId[]).map((b) => ({ value: b, label: short[b] }))}
          />
        </div>
      }
    >
      <div className="no-scrollbar -mx-1 overflow-x-auto px-1 pt-2">
        <ol className="grid min-w-[760px] grid-cols-6 gap-3">
          {pipelineStages.map((s, i) => {
            const count = stageCount(s.key, scope)
            const pct = (count / base) * 100
            const prev = i === 0 ? null : stageCount(pipelineStages[i - 1].key, scope)
            const step = prev ? Math.round((count / prev) * 100) : null
            const isFocus = focus === i
            return (
              <li
                key={s.key}
                className={cn('relative flex flex-col transition-opacity duration-200', focus !== null && !isFocus && 'opacity-45')}
                onPointerEnter={() => setFocus(i)}
                onPointerLeave={() => setFocus(null)}
              >
                {/* capsule */}
                <div className="relative h-[150px] overflow-hidden rounded-[20px] bg-[var(--tint-1)] ring-1 ring-inset ring-[var(--hair)]">
                  <motion.div
                    className="absolute inset-x-0 bottom-0 rounded-[20px]"
                    style={{
                      background: `linear-gradient(to top, color-mix(in srgb, ${s.color} 85%, #000), ${s.color})`,
                      boxShadow: `0 0 28px -6px ${s.color}`,
                    }}
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(pct, 6)}%` }}
                    transition={{ ...spring, delay: i * 0.05 }}
                  />
                  <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[var(--hair)]" />
                  <div className="relative p-3">
                    <AnimatedNumber value={count} format={num} className="display block text-[24px] font-semibold tabular-nums" />
                    <p className="caption text-[11.5px] font-medium text-muted">{Math.round(pct)}% of leads</p>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ background: s.color, boxShadow: `0 0 8px ${s.color}` }} />
                  <p className="truncate text-[13px] font-semibold tracking-[-0.01em]">{s.label}</p>
                </div>

                {/* per-brand mix as one stacked capsule */}
                <div className="mt-2 flex h-1.5 gap-[2px] overflow-hidden rounded-full">
                  {brands.map((b) => (
                    <span
                      key={b.id}
                      className="h-full transition-opacity"
                      style={{ flexGrow: s.byBrand[b.id], background: b.color, opacity: scope === 'all' || scope === b.id ? 1 : 0.2 }}
                    />
                  ))}
                </div>

                {/* step conversion chip, sitting on the seam to the next stage */}
                {step !== null && (
                  <span className="absolute -left-[22px] top-[63px] z-10 rounded-full bg-[var(--raised)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-ink/80 ring-1 ring-[var(--hair)]">
                    {step}%
                  </span>
                )}

                <AnimatePresence>
                  {isFocus && (
                    <motion.div
                      className="glass absolute inset-x-2 top-[66px] z-20 rounded-[14px] p-2.5"
                      style={{ transformOrigin: 'bottom center' }}
                      initial={{ opacity: 0, scale: 0.92, y: 6, filter: 'blur(4px)' }}
                      animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, scale: 0.92, y: 6, filter: 'blur(4px)' }}
                      transition={{ ...spring, duration: 0.3 }}
                    >
                      {brands.map((b) => (
                        <p key={b.id} className="flex items-center gap-1.5 text-[11.5px]">
                          <span className="size-1.5 rounded-full" style={{ background: b.color }} />
                          <span className="min-w-0 flex-1 truncate text-ink/75">{b.name}</span>
                          <span className="font-semibold tabular-nums">{num(s.byBrand[b.id])}</span>
                        </p>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            )
          })}
        </ol>
      </div>
      <p className="caption mt-3 text-[11.5px] text-muted">Chips between stages show step conversion. Hover a stage for its brand mix.</p>
    </Widget>
  )
}
