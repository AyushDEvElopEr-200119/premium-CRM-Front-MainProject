import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { logs, type LogLevel } from '../../data/cto'
import { Card, CardHeader, SegmentedControl, cn } from '../../components/ui'
import { spring } from '../../lib/motion'
import { Chip } from './parts'

const levelColor: Record<LogLevel, string> = { INFO: 'var(--c5)', WARN: 'var(--c3)', ERROR: 'var(--down)' }

/** Today's log stream; the filter hides routine INFO lines. */
export default function Logs({ className }: { className?: string }) {
  const [filter, setFilter] = useState<'all' | 'issues'>('all')
  const rows = logs.filter((l) => filter === 'all' || l.level !== 'INFO')

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader
        title="Recent Logs & Alerts"
        right={
          <SegmentedControl
            ariaLabel="Log filter"
            layoutId="cto-log-filter"
            className="bg-surface-2 p-0.5"
            itemClassName="h-7"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'issues', label: 'Issues' },
            ]}
          />
        }
      />
      <ul className="mt-2 flex flex-col">
        <AnimatePresence initial={false} mode="popLayout">
          {rows.map((l) => (
            <motion.li
              key={l.time + l.service}
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={spring}
              className="flex items-center gap-3 border-b border-line py-2 text-[12.5px] last:border-0"
            >
              <span className="w-10 shrink-0 tabular-nums text-muted">{l.time}</span>
              <Chip color={levelColor[l.level]} className="h-5 w-[50px] shrink-0 justify-center px-0 text-[10px] tracking-wide">
                {l.level}
              </Chip>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{l.service}</span>
                <span className="block truncate text-[11.5px] text-muted">{l.message}</span>
              </span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </Card>
  )
}
