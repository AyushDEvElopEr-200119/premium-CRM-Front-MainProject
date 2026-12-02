import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { departments, departmentTabs } from '../../data/ceo'
import { Card, CardHeader, IconTile, SegmentedControl, Trend } from '../../components/ui'
import { spring } from '../../lib/motion'
import { Icon } from '../shared/icons'

export default function DepartmentOverview() {
  const [tab, setTab] = useState<(typeof departmentTabs)[number]>('Key Departments')

  return (
    <Card className="flex flex-col">
      <CardHeader title="Department Overview" />
      <div className="no-scrollbar mt-3 overflow-x-auto">
        <SegmentedControl
          ariaLabel="Department view"
          layoutId="ceo-dept-tab"
          className="w-max bg-surface-2 p-0.5"
          itemClassName="text-ink/80"
          value={tab}
          onChange={setTab}
          options={departmentTabs.map((t) => ({ value: t, label: t }))}
        />
      </div>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ ...spring, duration: 0.25 }}
          className="mt-3 grid flex-1 grid-cols-2 gap-2.5 md:grid-cols-4"
        >
          {departments[tab].map((d) => (
            <div key={d.name} className="hover-lift flex min-w-0 flex-col gap-1 rounded-[16px] bg-surface-2/60 p-3 ring-1 ring-line">
              <div className="flex items-center gap-2">
                <IconTile color={d.color} size={30} className="rounded-[10px]">
                  <Icon name={d.icon} size={15} />
                </IconTile>
                <p className="min-w-0 text-[11.5px] font-semibold leading-tight">{d.name}</p>
              </div>
              <p className="mt-1.5 text-[17px] font-semibold leading-tight">
                {d.value} <span className="text-[10.5px] font-normal text-muted">{d.unit}</span>
              </p>
              <Trend value={d.change} className="text-[11px]" />
            </div>
          ))}
        </motion.div>
      </AnimatePresence>
    </Card>
  )
}
