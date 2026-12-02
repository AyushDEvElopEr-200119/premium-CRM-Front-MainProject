import { useState } from 'react'
import { brandShare, num, serviceTypes, type BrandId } from '../../data/ceo'
import { Card, CardHeader, Select, cn } from '../../components/ui'
import { Donut } from '../../components/charts'
import { Icon } from '../shared/icons'

export default function ServiceType({ brand }: { brand: BrandId }) {
  const [active, setActive] = useState<number | null>(null)
  const [scope, setScope] = useState<BrandId>('all')
  const share = brandShare[scope === 'all' ? brand : scope]
  const total = serviceTypes.reduce((s, x) => s + x.value, 0) * share
  const shown = active === null ? null : serviceTypes[active]

  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Bookings by Service Type"
        right={
          <Select value={scope} onChange={(e) => setScope(e.target.value as BrandId)} aria-label="Brand filter">
            <option value="all">All Brands</option>
            <option value="pt">PremiumTransfers</option>
            <option value="ac">AnyCar</option>
            <option value="pc">PremiumChauffeur</option>
          </Select>
        }
      />
      <div className="mt-4 flex flex-1 flex-wrap items-center justify-center gap-5">
        <Donut size={160} thickness={26} segments={serviceTypes} active={active} onHover={setActive}>
          <div>
            <p className="text-[24px] font-semibold tracking-tight">{num(shown ? shown.value * share : total)}</p>
            <p className="max-w-[90px] text-[10.5px] leading-tight text-muted">{shown?.label ?? 'Total Bookings'}</p>
          </div>
        </Donut>
        <ul className="flex min-w-[190px] flex-1 flex-col gap-2.5">
          {serviceTypes.map((s, i) => (
            <li
              key={s.label}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              className={cn('flex items-center gap-2.5 text-[12px] transition-opacity', active !== null && active !== i && 'opacity-45')}
            >
              <span style={{ color: s.color }}>
                <Icon name={s.icon} size={15} />
              </span>
              <span className="flex-1 truncate">{s.label}</span>
              <span className="font-semibold">{num(s.value * share)}</span>
              <span className="w-9 text-right text-[11px] text-muted">({s.pct}%)</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}
