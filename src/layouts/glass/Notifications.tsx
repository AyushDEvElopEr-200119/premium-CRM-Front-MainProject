import { activities } from '../../data/ceo'
import { Icon } from '../shared/icons'
import Widget, { AppIcon } from './Widget'

/** Recent activity as a notification stack — app icon, source, time, message. */
export default function Notifications() {
  return (
    <Widget
      title="Recent Activity"
      caption="Across all departments · Today"
      right={
        <button type="button" className="text-[12.5px] font-medium text-[var(--sys-blue)] hover:text-[var(--sys-blue-ink)]">
          See All
        </button>
      }
    >
      <ul className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
        {activities.map((a) => (
          <li key={a.title} className="flex gap-3 rounded-[16px] bg-[var(--tint-1)] p-3">
            <AppIcon color={a.color} size={34}>
              <Icon name={a.icon} size={17} />
            </AppIcon>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <p className="caption text-[12px] font-semibold">{a.dept}</p>
                <span className="caption ml-auto shrink-0 text-[11px] text-muted">{a.time}</span>
              </div>
              <p className="mt-0.5 text-[13px] leading-snug text-ink/90">{a.title}</p>
            </div>
          </li>
        ))}
      </ul>
    </Widget>
  )
}
