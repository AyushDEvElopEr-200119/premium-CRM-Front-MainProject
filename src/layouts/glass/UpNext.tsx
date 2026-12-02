import { MapPin } from 'lucide-react'
import { events } from '../../data/ceo'
import Widget from './Widget'

/** Calendar-widget style list: color bar = category, date block on the left. */
export default function UpNext() {
  return (
    <Widget
      title="Up Next"
      caption="Key events"
      right={
        <button type="button" className="text-[12.5px] font-medium text-[var(--sys-blue)] hover:text-[var(--sys-blue-ink)]">
          See All
        </button>
      }
    >
      <ul className="flex flex-1 flex-col gap-2">
        {events.map((e) => (
          <li key={e.title} className="flex items-stretch gap-3 rounded-[14px] bg-[var(--tint-1)] p-2.5">
            <div className="flex w-10 shrink-0 flex-col items-center justify-center">
              <span className="caption text-[10px] font-semibold" style={{ color: e.color }}>
                {e.month}
              </span>
              <span className="display text-[20px] font-semibold">{e.day}</span>
            </div>
            <span className="w-[3px] shrink-0 rounded-full" style={{ background: e.color }} />
            <div className="min-w-0 flex-1 py-0.5">
              <p className="truncate text-[13px] font-semibold tracking-[-0.01em]">
                {e.title}
                <span className="font-normal text-muted">{e.titleSuffix}</span>
              </p>
              <p className="caption truncate text-[11.5px] text-muted">
                {e.dept}
                {e.place && (
                  <>
                    {' · '}
                    <MapPin size={10} className="mb-px inline" /> {e.place}
                  </>
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Widget>
  )
}
