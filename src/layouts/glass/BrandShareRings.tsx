import { motion } from 'framer-motion'
import { brands, num, type BrandId } from '../../data/ceo'
import { pipelineStages } from '../../data/sales'
import { cn } from '../../components/ui'
import { spring } from '../../lib/motion'
import BrandLogo from '../shared/BrandLogo'
import Widget from './Widget'

const R = 34
const C = 2 * Math.PI * R

/** One tile per brand: a single Activity-style ring for lead share, plus conversion. Tap to focus. */
export default function BrandShareRings({ brand, onBrand }: { brand: BrandId; onBrand: (b: BrandId) => void }) {
  const leads = pipelineStages[0].byBrand
  const won = pipelineStages[pipelineStages.length - 1].byBrand
  const total = leads.pt + leads.ac + leads.pc

  return (
    <Widget title="Leads by Brand" caption={`${num(total)} new leads · tap a brand to focus`}>
      <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-3">
        {brands.map((b, i) => {
          const share = leads[b.id] / total
          const selected = brand === b.id
          return (
            <button
              key={b.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onBrand(selected ? 'all' : b.id)}
              className={cn(
                'hover-lift flex flex-col items-center gap-3 rounded-[20px] bg-[var(--tint-1)] p-4 text-center transition-opacity',
                brand !== 'all' && !selected && 'opacity-45',
              )}
              style={selected ? { boxShadow: `inset 0 0 0 1.5px ${b.color}` } : undefined}
            >
              <div className="relative size-[92px]">
                <svg viewBox="0 0 84 84" className="size-full -rotate-90">
                  <circle cx="42" cy="42" r={R} fill="none" strokeWidth="9" style={{ stroke: b.color, opacity: 0.2 }} />
                  <motion.circle
                    cx="42"
                    cy="42"
                    r={R}
                    fill="none"
                    strokeWidth="9"
                    strokeLinecap="round"
                    style={{ stroke: b.color, filter: `drop-shadow(0 0 6px ${b.color})` }}
                    strokeDasharray={C}
                    initial={{ strokeDashoffset: C }}
                    animate={{ strokeDashoffset: C * (1 - share) }}
                    transition={{ ...spring, duration: 1, delay: 0.1 + i * 0.08 }}
                  />
                </svg>
                <div className="absolute inset-0 grid place-items-center">
                  <BrandLogo id={b.id} size={30} />
                </div>
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold tracking-[-0.01em]">{b.name}</p>
                <p className="display mt-1 text-[24px] font-semibold tabular-nums">{num(leads[b.id])}</p>
                <p className="caption text-[11.5px] text-muted">{Math.round(share * 100)}% of leads</p>
              </div>
              <span className="caption rounded-full bg-[var(--tint-2)] px-2.5 py-1 text-[11px] font-medium text-ink/80">
                {((won[b.id] / leads[b.id]) * 100).toFixed(1)}% convert
              </span>
            </button>
          )
        })}
      </div>
    </Widget>
  )
}
