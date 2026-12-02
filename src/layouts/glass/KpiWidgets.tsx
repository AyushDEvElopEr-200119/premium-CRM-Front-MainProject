import { brandShare, kpis, money, num, type BrandId } from '../../data/ceo'
import { Trend } from '../../components/ui'
import { Sparkline } from '../../components/charts'
import { AnimatedNumber, Reveal } from '../../components/motion'
import { Icon } from '../shared/icons'
import { AppIcon } from './Widget'

/** Compact widgets for the remaining KPIs (revenue lives in the hero chart). */
export default function KpiWidgets({ brand }: { brand: BrandId }) {
  const share = brandShare[brand]
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {kpis.slice(1).map((k, i) => (
        <Reveal key={k.key} delay={0.1 + i * 0.05} className="glass hover-lift flex min-w-0 flex-col rounded-[22px] p-4">
          <div className="flex items-center gap-2">
            <AppIcon color={k.color} size={24}>
              <Icon name={k.icon} size={13} />
            </AppIcon>
            <p className="caption truncate text-[12px] font-medium text-muted">{k.label}</p>
          </div>
          <AnimatedNumber
            value={k.value * share}
            format={k.money ? money : num}
            className="display mt-3 block truncate text-[24px] font-semibold tabular-nums"
          />
          <div className="mt-1 flex items-center gap-1.5 text-[11.5px]">
            <Trend value={k.change} goodWhenUp={k.key !== 'cost'} />
            <span className="caption text-muted">vs Sep</span>
          </div>
          <div className="mt-3">
            <Sparkline data={k.spark} color={k.color} height={30} />
          </div>
        </Reveal>
      ))}
    </div>
  )
}
