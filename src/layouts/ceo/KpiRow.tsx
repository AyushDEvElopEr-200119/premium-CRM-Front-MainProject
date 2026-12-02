import { kpis, brandShare, money, num, type BrandId } from '../../data/ceo'
import { IconTile, Trend } from '../../components/ui'
import { Sparkline } from '../../components/charts'
import { AnimatedNumber, Reveal } from '../../components/motion'
import { Icon } from '../shared/icons'

export default function KpiRow({ brand }: { brand: BrandId }) {
  const share = brandShare[brand]
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
      {kpis.map((k, i) => (
        <Reveal key={k.key} delay={0.04 + i * 0.05} className="card hover-lift flex min-w-0 flex-col gap-2 p-4 pb-3">
          <div className="flex items-start gap-3">
            <IconTile color={k.color} size={42}>
              <Icon name={k.icon} size={20} />
            </IconTile>
            <div className="min-w-0">
              <p className="truncate text-[12px] text-muted">{k.label}</p>
              <AnimatedNumber
                value={k.value * share}
                format={k.money ? money : num}
                className="block truncate text-[21px] font-semibold leading-tight tracking-tight tabular-nums"
              />
            </div>
          </div>
          <p className="flex items-center gap-2 text-[11px]">
            <Trend value={k.change} goodWhenUp={k.key !== 'cost'} className="text-[12.5px]" />
            <span className="text-muted">vs last month</span>
          </p>
          <Sparkline data={k.spark} color={k.color} height={36} />
        </Reveal>
      ))}
    </div>
  )
}
