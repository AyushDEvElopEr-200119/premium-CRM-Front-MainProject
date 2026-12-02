import { brandShare, kpis, money, num, type BrandId } from '../../data/ceo'
import { Trend } from '../../components/ui'
import { AnimatedNumber, Reveal } from '../../components/motion'
import { Icon } from '../shared/icons'

/** All six KPIs in one hairline-ruled strip. */
export default function KpiStrip({ brand }: { brand: BrandId }) {
  const share = brandShare[brand]
  return (
    <section aria-label="Key figures" className="overflow-hidden rounded-[16px] shadow-[var(--card-shadow)]">
      <div className="grid grid-cols-2 gap-px bg-[var(--line)] md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((k, i) => (
          <Reveal key={k.key} delay={0.04 + i * 0.04} className="flex min-w-0 flex-col gap-1.5 bg-white p-4">
            <p className="flex items-center gap-1.5 text-[12px] text-muted">
              <span className="text-ink/60">
                <Icon name={k.icon} size={14} />
              </span>
              <span className="truncate">{k.label}</span>
            </p>
            <AnimatedNumber value={k.value * share} format={k.money ? money : num} className="block truncate text-[22px] font-semibold tracking-[-0.03em] tabular-nums" />
            <p className="flex items-center gap-1.5 text-[11.5px]">
              <Trend value={k.change} goodWhenUp={k.key !== 'cost'} />
              <span className="text-muted">vs Sep</span>
            </p>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
