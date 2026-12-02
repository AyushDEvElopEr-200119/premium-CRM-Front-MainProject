import { ArrowRight } from 'lucide-react'
import { brands, money, num, type BrandId } from '../../data/ceo'
import { Card, CardHeader, Trend, cn } from '../../components/ui'
import BrandLogo from '../shared/BrandLogo'

export default function BrandPerformance({ brand, onBrand }: { brand: BrandId; onBrand: (b: BrandId) => void }) {
  return (
    <Card className="flex flex-col">
      <CardHeader title="Brand Performance" />
      <div className="mt-4 grid flex-1 gap-3 sm:grid-cols-3">
        {brands.map((b) => {
          const dim = brand !== 'all' && brand !== b.id
          return (
            <article
              key={b.id}
              className={cn('hover-lift flex min-w-0 flex-col rounded-[18px] p-2.5 transition-opacity', dim && 'opacity-45')}
              style={{ background: `color-mix(in srgb, ${b.color} 9%, var(--surface))`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${b.color} 22%, transparent)` }}
            >
              <div className="flex items-center gap-2.5 px-1">
                <BrandLogo id={b.id} size={28} />
                <div className="min-w-0">
                  <p className="truncate text-[11.5px] font-semibold">{b.site}</p>
                  <p className="truncate text-[10.5px] text-muted">{b.tagline}</p>
                </div>
              </div>
              <div className="mt-2.5 aspect-[16/9] overflow-hidden rounded-[14px]">
                <img src={b.image} alt={`${b.name} fleet`} className="size-full object-cover transition-transform duration-500 hover:scale-105" />
              </div>
              <div className="mt-3 grid grid-cols-[1.35fr_1fr_1fr] gap-1 px-0.5">
                {[
                  { label: 'Revenue', value: money(b.revenue), t: b.trend.revenue },
                  { label: 'Bookings', value: num(b.bookings), t: b.trend.bookings },
                  { label: 'Customers', value: num(b.customers), t: b.trend.customers },
                ].map((s) => (
                  <div key={s.label} className="min-w-0">
                    <p className="text-[9.5px] text-muted">{s.label}</p>
                    <p className="truncate text-[12.5px] font-semibold tracking-tight">{s.value}</p>
                    <Trend value={s.t} className="text-[10.5px]" />
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onBrand(brand === b.id ? 'all' : b.id)}
                className="mt-3 flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full text-[12px] font-semibold transition-[gap] duration-200 hover:gap-2.5"
                style={{ background: `color-mix(in srgb, ${b.color} 20%, transparent)`, color: `color-mix(in srgb, ${b.color} 70%, var(--ink))` }}
              >
                {brand === b.id ? 'Show All Brands' : 'View Details'} <ArrowRight size={14} />
              </button>
            </article>
          )
        })}
      </div>
    </Card>
  )
}
