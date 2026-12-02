import { DUE_SOON_DAYS, TODAY, subscriptions } from '../../data/cto'
import { Card, CardHeader, cn } from '../../components/ui'
import { Chip, ViewAll } from './parts'

const DAY = 86_400_000
const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

/** SaaS renewals, soonest first; anything renewing within two weeks is flagged. */
export default function Subscriptions({ className }: { className?: string }) {
  const rows = subscriptions
    .map((s) => {
      const days = s.renews ? Math.round((new Date(s.renews).getTime() - TODAY.getTime()) / DAY) : null
      return { ...s, days, due: days != null && days <= DUE_SOON_DAYS }
    })
    .sort((a, b) => (a.days ?? Infinity) - (b.days ?? Infinity))
  const dueCount = rows.filter((r) => r.due).length

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Subscriptions & Renewals" right={<ViewAll />} />
      {dueCount > 0 && <p className="mt-1 text-[12px] text-muted">{dueCount} renew in the next {DUE_SOON_DAYS} days</p>}
      <ul className="mt-2 flex flex-1 flex-col justify-between">
        {rows.map((r) => (
          <li key={r.service} className="flex items-center gap-3 border-b border-line py-2 text-[12.5px] last:border-0">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{r.service}</p>
              <p className="truncate text-[11px] text-muted">
                {r.provider} · <span className="tabular-nums">{r.renews ? fmt(r.renews) : 'Auto-pay'}</span>
                {r.due && <span className="text-ink"> · in {r.days} days</span>}
              </p>
            </div>
            <span className="shrink-0">{r.due ? <Chip color="var(--c3)">Due soon</Chip> : <Chip color="var(--up)">Active</Chip>}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
