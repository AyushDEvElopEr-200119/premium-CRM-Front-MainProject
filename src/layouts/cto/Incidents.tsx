import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Wrench } from 'lucide-react'
import { incidents, type Incident } from '../../data/cto'
import { Card, CardHeader, IconTile, SegmentedControl, cn } from '../../components/ui'
import { spring } from '../../lib/motion'
import { Chip, ViewAll } from './parts'

type Tab = 'All' | Incident['kind']

/** Open incidents and planned maintenance windows. */
export default function Incidents({ className }: { className?: string }) {
  const [tab, setTab] = useState<Tab>('All')
  const rows = incidents.filter((i) => tab === 'All' || i.kind === tab)
  const count = (t: Tab) => (t === 'All' ? incidents.length : incidents.filter((i) => i.kind === t).length)

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Active Incidents & Maintenance" right={<ViewAll />} />
      <SegmentedControl
        ariaLabel="Type"
        layoutId="cto-incident-tab"
        className="mt-3 w-full bg-surface-2 p-0.5"
        itemClassName="h-7 flex-1 justify-center whitespace-nowrap px-2"
        value={tab}
        onChange={setTab}
        options={(['All', 'Incident', 'Maintenance'] as Tab[]).map((t) => ({ value: t, label: `${t === 'Incident' ? 'Incidents' : t} ${count(t)}` }))}
      />
      <ul className="mt-3 flex flex-col">
        <AnimatePresence initial={false} mode="popLayout">
          {rows.map((i) => {
            const live = i.kind === 'Incident'
            const color = live ? 'var(--down)' : 'var(--c5)'
            return (
              <motion.li
                key={i.title}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={spring}
                className="flex items-center gap-3 border-b border-line py-3 last:border-0"
              >
                <IconTile color={color} size={34} className="rounded-[10px]">
                  {live ? <AlertTriangle size={16} /> : <Wrench size={16} />}
                </IconTile>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold">{i.title}</p>
                  <p className="truncate text-[11.5px] text-muted">{i.detail}</p>
                </div>
                <Chip color={live ? 'var(--down)' : 'var(--c3)'}>{i.state}</Chip>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
    </Card>
  )
}
