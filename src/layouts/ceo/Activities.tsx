import { activities } from '../../data/ceo'
import { Card, CardHeader, IconTile } from '../../components/ui'
import { Icon } from '../shared/icons'

export default function Activities() {
  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Recent Activities"
        sub="(All Departments)"
        right={
          <button type="button" className="text-[11.5px] font-semibold text-accent-ink hover:underline">
            View All
          </button>
        }
      />
      <ul className="mt-3 flex flex-1 flex-col justify-between">
        {activities.map((a) => (
          <li key={a.title} className="flex items-center gap-3 rounded-[14px] p-1.5 transition-colors hover:bg-surface-2">
            <IconTile color={a.color} size={30} className="rounded-full">
              <Icon name={a.icon} size={14} />
            </IconTile>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px]">{a.title}</p>
              <p className="text-[10.5px] text-muted">{a.dept}</p>
            </div>
            <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[10.5px] text-muted">{a.time}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
