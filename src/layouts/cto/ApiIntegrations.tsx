import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { apiCategories, integrations, type ApiCategory } from '../../data/cto'
import { Card, CardHeader, SegmentedControl, cn } from '../../components/ui'
import { spring } from '../../lib/motion'
import { Chip, ViewAll } from './parts'
import { statusColor, thead, trow } from './tokens'

type Tab = 'All' | ApiCategory

/** Third-party APIs by category with success rate and latency. Problem rows sort to the top. */
export default function ApiIntegrations({ className }: { className?: string }) {
  const [tab, setTab] = useState<Tab>('All')
  const rank = { Degraded: 0, Inactive: 1, Active: 2 }
  const rows = integrations.filter((i) => tab === 'All' || i.type === tab).sort((a, b) => rank[a.status] - rank[b.status])
  const count = (t: Tab) => (t === 'All' ? integrations.length : integrations.filter((i) => i.type === t).length)

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="API Integrations Status" right={<ViewAll />} />
      <div className="no-scrollbar mt-3 overflow-x-auto">
        <SegmentedControl
          ariaLabel="Category"
          layoutId="cto-api-tab"
          className="w-max bg-surface-2 p-0.5"
          itemClassName="h-7"
          value={tab}
          onChange={setTab}
          options={(['All', ...apiCategories] as Tab[]).map((t) => ({ value: t, label: `${t} (${count(t)})` }))}
        />
      </div>
      <div className="relative mt-3 min-h-[312px] flex-1">
        <div className="no-scrollbar absolute inset-0 overflow-auto">
        <table className="w-full min-w-[440px] text-left text-[12.5px]">
          <thead className="sticky top-0 z-10 bg-surface">
            <tr className={thead}>
              <th>API / Provider</th>
              <th>Status</th>
              <th className="text-right">Success</th>
              <th className="text-right">Response</th>
              <th className="text-right">Checked</th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false} mode="popLayout">
              {rows.map((r) => (
                <motion.tr key={r.name} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring} className={trow}>
                  <td className="whitespace-nowrap">
                    <span className="block font-medium">{r.name}</span>
                    <span className="block text-[11px] text-muted">{r.type}</span>
                  </td>
                  <td>
                    <Chip color={statusColor[r.status]}>{r.status}</Chip>
                  </td>
                  <td className={cn('text-right tabular-nums', r.status === 'Degraded' && 'text-down')}>{r.status === 'Inactive' ? '—' : `${r.success}%`}</td>
                  <td className={cn('whitespace-nowrap text-right tabular-nums', r.ms >= 1000 && 'font-semibold text-down')}>
                    {r.status === 'Inactive' ? '—' : r.ms >= 1000 ? `${(r.ms / 1000).toFixed(1)} s` : `${r.ms} ms`}
                  </td>
                  <td className="whitespace-nowrap text-right text-muted">{r.checked}</td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
        </div>
      </div>
    </Card>
  )
}
