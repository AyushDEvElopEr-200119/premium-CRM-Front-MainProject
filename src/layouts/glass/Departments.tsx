import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { departments, departmentTabs } from '../../data/ceo'
import { SegmentedControl, Trend } from '../../components/ui'
import { spring } from '../../lib/motion'
import { Icon } from '../shared/icons'
import Widget from './Widget'
import { AppIcon } from './Widget'

type Tab = (typeof departmentTabs)[number]

export default function Departments() {
  const [tab, setTab] = useState<Tab>('Key Departments')
  return (
    <Widget
      title="Departments"
      caption="All teams at a glance"
      right={
        <SegmentedControl
          ariaLabel="Department view"
          layoutId="glass-dept"
          className="bg-[var(--tint-2)] p-0.5"
          thumbClassName="bg-[var(--thumb)] shadow-[var(--thumb-shadow)]"
            activeTextClassName="text-ink"
          itemClassName="h-7 px-3"
          value={tab}
          onChange={setTab}
          options={departmentTabs.map((t) => ({ value: t, label: t.replace('Key Departments', 'Overview').replace('Team Performance', 'Performance').replace('Cost Overview', 'Costs') }))}
        />
      }
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, filter: 'blur(4px)' }}
          animate={{ opacity: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, filter: 'blur(4px)' }}
          transition={spring}
          className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-4"
        >
          {departments[tab].map((d) => (
            <div key={d.name} className="hover-lift flex min-w-0 flex-col rounded-[16px] bg-[var(--tint-1)] p-3">
              <div className="flex items-center gap-2">
                <AppIcon color={d.color} size={22}>
                  <Icon name={d.icon} size={12} />
                </AppIcon>
                <p className="caption truncate text-[11.5px] font-medium text-muted">{d.name}</p>
              </div>
              <p className="display mt-2.5 truncate text-[21px] font-semibold tabular-nums">{d.value}</p>
              <p className="caption truncate text-[11px] text-muted">{d.unit}</p>
              <Trend value={d.change} className="mt-1.5 text-[11.5px]" />
            </div>
          ))}
        </motion.div>
      </AnimatePresence>
    </Widget>
  )
}
