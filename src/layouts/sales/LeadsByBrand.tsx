import { useState } from 'react'
import { brands, num, type BrandId } from '../../data/ceo'
import { pipelineStages } from '../../data/sales'
import { Card, CardHeader, cn } from '../../components/ui'
import { Donut } from '../../components/charts'

/** Lead share per brand; tapping a brand focuses the page on it. */
export default function LeadsByBrand({ brand, onBrand, className }: { brand: BrandId; onBrand: (b: BrandId) => void; className?: string }) {
  const [active, setActive] = useState<number | null>(null)
  const counts = pipelineStages[0].byBrand
  const total = counts.pt + counts.ac + counts.pc
  const focus = active ?? (brand === 'all' ? null : brands.findIndex((b) => b.id === brand))
  const shown = focus === null ? null : brands[focus]

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Leads by Brand" />
      <div className="flex flex-1 flex-wrap items-center justify-center gap-5 py-3 sm:flex-nowrap">
        <Donut
          size={160}
          thickness={28}
          segments={brands.map((b) => ({ label: b.name, value: counts[b.id], color: b.color }))}
          active={focus}
          onHover={setActive}
        >
          <div>
            <p className="text-[24px] font-semibold tabular-nums tracking-tight">{num(shown ? counts[shown.id] : total)}</p>
            <p className="text-[11px] text-muted">{shown?.name ?? 'Total Leads'}</p>
          </div>
        </Donut>
        <ul className="flex min-w-0 flex-col gap-2">
          {brands.map((b, i) => (
            <li key={b.id}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onClick={() => onBrand(brand === b.id ? 'all' : b.id)}
                aria-pressed={brand === b.id}
                className={cn('flex gap-2.5 rounded-xl px-2 py-1 text-left transition-opacity hover:bg-surface-2', focus !== null && focus !== i && 'opacity-50')}
              >
                <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: b.color }} />
                <span>
                  <span className="block text-[12.5px]">{b.name}</span>
                  <span className="block text-[15px] font-semibold tabular-nums">
                    {num(counts[b.id])} <span className="text-[12px] font-normal text-muted">({Math.round((counts[b.id] / total) * 100)}%)</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}
