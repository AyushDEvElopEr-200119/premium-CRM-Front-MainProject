import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, Coins, Layers, Plug, Server, ShieldCheck, Activity, type LucideIcon } from 'lucide-react'
import { applications, ctoKpis, integrations, itCosts, monthTotal } from '../../data/cto'
import { money } from '../../data/ceo'
import { IconTile, cn } from '../../components/ui'
import { AnimatedNumber, Reveal } from '../../components/motion'
import { AppIcon } from '../glass/Widget'

type Kpi = { key: string; label: string; icon: LucideIcon; color: string; value: ReactNode; foot: ReactNode }

function useKpis(): Kpi[] {
  const { health, apps, servers, security } = ctoKpis
  const active = integrations.filter((i) => i.status === 'Active').length
  const partial = integrations.filter((i) => i.status === 'Degraded').length
  const inactive = integrations.length - active - partial
  const now = monthTotal(itCosts.length - 1)
  const prev = monthTotal(itCosts.length - 2)
  const change = Math.round(((now - prev) / prev) * 100)
  const appIssues = applications.filter((a) => a.status !== 'Online').length

  return [
    {
      key: 'health',
      label: 'Overall System Health',
      icon: Activity,
      color: 'var(--up)',
      value: health.label,
      foot: (
        <span className="flex w-full flex-col gap-1.5">
          <span className="font-semibold text-up">{health.uptime}% uptime</span>
          <span className="flex gap-[3px]" aria-hidden>
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < Math.round((health.uptime / 100) * 12) - 1 ? 'bg-up' : 'bg-surface-2')} />
            ))}
          </span>
        </span>
      ),
    },
    {
      key: 'apps',
      label: 'Live Applications',
      icon: Layers,
      color: 'var(--c5)',
      value: <AnimatedNumber value={apps.total} format={(n) => String(Math.round(n))} />,
      foot: (
        <span className="flex flex-col">
          <span className="text-muted">
            {apps.production} production · {apps.staging} staging · {apps.other} other
          </span>
          <span className={cn('font-semibold', appIssues ? 'text-[color-mix(in_srgb,var(--c3)_70%,var(--ink))]' : 'text-up')}>
            {appIssues} {appIssues === 1 ? 'issue' : 'issues'}
          </span>
        </span>
      ),
    },
    {
      key: 'api',
      label: 'API Integrations',
      icon: Plug,
      color: 'var(--c3)',
      value: <AnimatedNumber value={integrations.length} format={(n) => String(Math.round(n))} />,
      foot: (
        <span className="flex flex-col">
          <span className="text-muted">
            {active} active · {partial} partial · {inactive} inactive
          </span>
          <span className="font-semibold text-[color-mix(in_srgb,var(--c3)_70%,var(--ink))]">{partial + inactive} need attention</span>
        </span>
      ),
    },
    {
      key: 'servers',
      label: 'Active Servers',
      icon: Server,
      color: 'var(--c4)',
      value: <AnimatedNumber value={servers.total} format={(n) => String(Math.round(n))} />,
      foot: (
        <span className="flex flex-col">
          <span className="text-muted">
            AWS ({servers.aws}) · Others ({servers.other})
          </span>
          <span className="font-semibold text-up">All healthy</span>
        </span>
      ),
    },
    {
      key: 'cost',
      label: 'Monthly IT Cost',
      icon: Coins,
      color: 'var(--c1)',
      value: <AnimatedNumber value={now} format={money} />,
      foot: (
        <span className={cn('flex items-center gap-1 font-semibold', change <= 0 ? 'text-up' : 'text-down')}>
          {change <= 0 ? <ArrowDown size={13} /> : <ArrowUp size={13} />}
          {Math.abs(change)}% <span className="font-normal text-muted">vs last month</span>
        </span>
      ),
    },
    {
      key: 'security',
      label: 'Security Status',
      icon: ShieldCheck,
      color: 'var(--up)',
      value: security.critical === 0 ? 'Secure' : 'At risk',
      foot: (
        <span className="text-muted">
          {security.critical} critical · {security.medium} medium
        </span>
      ),
    },
  ]
}

/** Six headline IT figures. `strip` = Lumen hairline strip, `glass` = dark widgets. */
export default function CtoKpis({ variant }: { variant: 'strip' | 'glass' }) {
  const items = useKpis()

  if (variant === 'glass')
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {items.map((k, i) => (
          <Reveal key={k.key} delay={0.08 + i * 0.05} className="glass hover-lift flex min-w-0 flex-col rounded-[22px] p-4">
            <div className="flex items-center gap-2">
              <AppIcon color={k.color} size={24}>
                <k.icon size={13} />
              </AppIcon>
              <p className="caption truncate text-[12px] font-medium text-muted">{k.label}</p>
            </div>
            <p className="display mt-3 truncate text-[24px] font-semibold tabular-nums">{k.value}</p>
            <div className="mt-auto pt-2 text-[11.5px]">{k.foot}</div>
          </Reveal>
        ))}
      </div>
    )

  return (
    <section aria-label="Key figures" className="overflow-hidden rounded-[16px] shadow-[var(--card-shadow)]">
      <div className="grid grid-cols-2 gap-px bg-[var(--line)] md:grid-cols-3 xl:grid-cols-6">
        {items.map((k, i) => (
          <Reveal key={k.key} delay={0.04 + i * 0.04} className="flex min-w-0 flex-col gap-2 bg-white p-4">
            <div className="flex items-center gap-2.5">
              <IconTile color={k.color} size={32} className="rounded-[10px]">
                <k.icon size={16} />
              </IconTile>
              <p className="truncate text-[12px] text-muted">{k.label}</p>
            </div>
            <p className="truncate text-[22px] font-semibold tracking-[-0.03em] tabular-nums">{k.value}</p>
            <div className="mt-auto text-[11.5px]">{k.foot}</div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
