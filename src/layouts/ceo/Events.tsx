import { events } from '../../data/ceo'
import { Card, CardHeader } from '../../components/ui'
import { Icon } from '../shared/icons'
import { cn } from '../../components/ui'

// Dashboard reporting date (data is for October 2026).
const TODAY = new Date(2026, 9, 30)
const monthIndex: Record<string, number> = { OCT: 9, NOV: 10 }

function relative(day: string, month: string) {
  const d = new Date(2026, monthIndex[month], Number(day))
  const diff = Math.round((d.getTime() - TODAY.getTime()) / 86_400_000)
  if (diff === 0) return { text: 'Today', tone: 'now' as const }
  if (diff === 1) return { text: 'Tomorrow', tone: 'soon' as const }
  if (diff < 0) return { text: `${-diff} day${diff === -1 ? '' : 's'} ago`, tone: 'past' as const }
  return { text: `In ${diff} days`, tone: diff <= 7 ? ('soon' as const) : ('later' as const) }
}

export default function Events() {
  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Upcoming Key Events"
        right={
          <button type="button" className="text-[11.5px] font-semibold text-accent-ink hover:underline">
            View All
          </button>
        }
      />
      <ul className="mt-3 flex flex-1 flex-col justify-between gap-2">
        {events.map((e) => {
          const r = relative(e.day, e.month)
          return (
          <li key={e.title} className={cn('flex items-center gap-3 rounded-[14px] p-1 transition-colors hover:bg-surface-2', r.tone === 'past' && 'opacity-60')}>
            <span
              className="grid h-12 w-11 shrink-0 place-content-center rounded-[12px] text-center"
              // yellow/peach badge needs dark text for contrast
              style={{ background: e.color, color: e.color === 'var(--c3)' ? '#1a1530' : '#fff', boxShadow: `0 6px 14px -8px ${e.color}` }}
            >
              <span className="text-[15px] font-bold leading-none">{e.day}</span>
              <span className="mt-0.5 text-[9px] font-semibold">{e.month}</span>
            </span>
            <span className="text-muted">
              <Icon name={e.icon} size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px]">
                <span className="font-semibold">{e.title}</span>
                {e.titleSuffix}
              </p>
              <p className="truncate text-[10.5px] text-muted">{e.dept}</p>
              {e.place && <p className="truncate text-[10.5px] text-muted">{e.place}</p>}
            </div>
            <span
              className={cn(
                'shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-semibold whitespace-nowrap',
                r.tone === 'now' && 'bg-[var(--c2)] text-white',
                r.tone === 'soon' && 'bg-accent-soft text-accent-ink',
                (r.tone === 'later' || r.tone === 'past') && 'bg-surface-2 text-muted',
              )}
            >
              {r.text}
            </span>
          </li>
          )
        })}
      </ul>
    </Card>
  )
}
