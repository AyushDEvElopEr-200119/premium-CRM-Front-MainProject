import { money, num, type BrandId } from '../../data/ceo'
import { salesKpis } from '../../data/sales'
import { IconTile, Trend } from '../../components/ui'
import { Sparkline } from '../../components/charts'
import { AnimatedNumber, Reveal } from '../../components/motion'
import { Icon } from '../shared/icons'
import { AppIcon } from '../glass/Widget'

const formats = { num, money, pct: (n: number) => `${n.toFixed(1)}%` }

/** Six sales KPIs. `light` matches the CEO KPI cards; `glass` matches the dark widgets. */
export default function SalesKpis({ brand, variant }: { brand: BrandId; variant: 'light' | 'glass' | 'strip' }) {
  const items = salesKpis(brand)

  // Lumen light theme: one hairline-ruled strip, same as the Overview KPIs
  if (variant === 'strip')
    return (
      <section aria-label="Key figures" className="overflow-hidden rounded-[16px] shadow-[var(--card-shadow)]">
        <div className="grid grid-cols-2 gap-px bg-[var(--line)] md:grid-cols-3 xl:grid-cols-6">
          {items.map((k, i) => (
            <Reveal key={k.key} delay={0.04 + i * 0.04} className="flex min-w-0 flex-col gap-1.5 bg-white p-4">
              <p className="flex items-center gap-1.5 text-[12px] text-muted">
                <span className="text-ink/60">
                  <Icon name={k.icon} size={14} />
                </span>
                <span className="truncate">{k.label}</span>
              </p>
              <AnimatedNumber value={k.value} format={formats[k.format]} className="block truncate text-[22px] font-semibold tracking-[-0.03em] tabular-nums" />
              <p className="flex items-center gap-1.5 text-[11.5px]">
                <Trend value={k.change} />
                <span className="text-muted">vs Sep</span>
              </p>
            </Reveal>
          ))}
        </div>
      </section>
    )

  if (variant === 'glass')
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {items.map((k, i) => (
          <Reveal key={k.key} delay={0.08 + i * 0.05} className="glass hover-lift flex min-w-0 flex-col rounded-[22px] p-4">
            <div className="flex items-center gap-2">
              <AppIcon color={k.color} size={24}>
                <Icon name={k.icon} size={13} />
              </AppIcon>
              <p className="caption truncate text-[12px] font-medium text-muted">{k.label}</p>
            </div>
            <AnimatedNumber value={k.value} format={formats[k.format]} className="display mt-3 block truncate text-[24px] font-semibold tabular-nums" />
            <div className="mt-1 flex items-center gap-1.5 text-[11.5px]">
              <Trend value={k.change} />
              <span className="caption text-muted">vs Sep</span>
            </div>
            <div className="mt-3">
              <Sparkline data={k.spark} color={k.color} height={30} />
            </div>
          </Reveal>
        ))}
      </div>
    )

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
      {items.map((k, i) => (
        <Reveal key={k.key} delay={0.04 + i * 0.05} className="card hover-lift flex min-w-0 flex-col gap-2 p-4 pb-3">
          <div className="flex items-start gap-3">
            <IconTile color={k.color} size={42}>
              <Icon name={k.icon} size={20} />
            </IconTile>
            <div className="min-w-0">
              <p className="truncate text-[12px] text-muted">{k.label}</p>
              <AnimatedNumber value={k.value} format={formats[k.format]} className="block truncate text-[21px] font-semibold leading-tight tracking-tight tabular-nums" />
            </div>
          </div>
          <p className="flex items-center gap-2 text-[11px]">
            <Trend value={k.change} className="text-[12.5px]" />
            <span className="text-muted">vs last month</span>
          </p>
          <Sparkline data={k.spark} color={k.color} height={36} />
        </Reveal>
      ))}
    </div>
  )
}
