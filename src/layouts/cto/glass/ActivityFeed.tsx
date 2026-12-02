import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CircleAlert, Info, TriangleAlert, Wrench, Zap } from 'lucide-react'
import { TODAY, incidents, logs, type LogLevel } from '../../../data/cto'
import { SegmentedControl } from '../../../components/ui'
import { spring } from '../../../lib/motion'
import Widget, { AppIcon } from '../../glass/Widget'

const level: Record<LogLevel, { color: string; icon: typeof Info }> = {
  INFO: { color: 'var(--sys-blue)', icon: Info },
  WARN: { color: 'var(--sys-orange)', icon: TriangleAlert },
  ERROR: { color: 'var(--sys-red)', icon: CircleAlert },
}
// "Now" for the sample data: 10:30 on the last day of the period
const NOW = new Date(TODAY.getTime() + 10.5 * 3_600_000)

function relative(iso: string) {
  const mins = Math.round((new Date(iso).getTime() - NOW.getTime()) / 60_000)
  const abs = Math.abs(mins)
  const text = abs < 60 ? `${abs} min` : abs < 1440 ? `${Math.round(abs / 60)} hr` : `${Math.round(abs / 1440)} day${abs >= 2880 ? 's' : ''}`
  return mins < 0 ? `${text} ago` : `in ${text}`
}

/** Live Activity cards for incidents and maintenance, then the log stream as notifications. */
export default function ActivityFeed() {
  const [filter, setFilter] = useState<'all' | 'issues'>('all')
  const rows = logs.filter((l) => filter === 'all' || l.level !== 'INFO')

  return (
    <Widget
      title="Activity"
      caption="Incidents, maintenance and alerts"
      right={
        <SegmentedControl
          ariaLabel="Log filter"
          layoutId="cto-glass-logs"
          className="bg-[var(--tint-2)] p-0.5"
          thumbClassName="bg-[var(--thumb)] shadow-[var(--thumb-shadow)]"
          activeTextClassName="text-ink"
          itemClassName="h-7 text-[11.5px]"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'issues', label: 'Issues' },
          ]}
        />
      }
      className="h-full"
    >
      <div className="grid gap-2 sm:grid-cols-3">
        {incidents.map((i) => {
          const live = i.kind === 'Incident'
          const color = live ? 'var(--sys-red)' : 'var(--sys-blue)'
          return (
            <div
              key={i.title}
              className="flex flex-col gap-2 rounded-[18px] p-3"
              style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${color} 22%, transparent), var(--tint-1))`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 30%, transparent)` }}
            >
              <div className="flex items-center gap-2">
                <AppIcon color={color} size={24}>
                  {live ? <Zap size={13} /> : <Wrench size={13} />}
                </AppIcon>
                <span className="caption text-[11px] font-semibold" style={{ color }}>
                  {i.state}
                </span>
                <span className="caption ml-auto text-[11px] text-muted">{relative(i.at)}</span>
              </div>
              <p className="text-[13px] font-semibold leading-snug">{i.title}</p>
              <p className="caption text-[11.5px] leading-snug text-muted">{i.detail}</p>
            </div>
          )
        })}
      </div>

      <ul className="mt-3 flex flex-col">
        <AnimatePresence initial={false} mode="popLayout">
          {rows.map((l) => {
            const { color, icon: Icon } = level[l.level]
            return (
              <motion.li
                key={l.time + l.service}
                layout
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={spring}
                className="flex items-center gap-3 border-b border-[var(--hair)] py-2.5 last:border-0"
              >
                <AppIcon color={color} size={30}>
                  <Icon size={15} />
                </AppIcon>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{l.service}</span>
                  <span className="caption block truncate text-[12px] text-muted">{l.message}</span>
                </span>
                <span className="caption shrink-0 text-[11.5px] tabular-nums text-muted">{l.time}</span>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
    </Widget>
  )
}
