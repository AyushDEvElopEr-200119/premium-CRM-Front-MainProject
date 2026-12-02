import { motion } from 'framer-motion'
import { num, type BrandId } from '../../data/ceo'
import { leadSources, stageCount } from '../../data/sales'
import { Card, CardHeader, cn } from '../../components/ui'
import { spring } from '../../lib/motion'
import { Icon } from '../shared/icons'

export default function LeadSources({ brand, className }: { brand: BrandId; className?: string }) {
  const leads = stageCount('new', brand)
  const max = leadSources[0].pct
  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Lead Sources" />
      <ul className="mt-4 flex flex-1 flex-col justify-between gap-2.5">
        {leadSources.map((s, i) => (
          <li key={s.label} className="group flex items-center gap-3 text-[12.5px]">
            <span className="w-5 shrink-0" style={{ color: s.color }}>
              <Icon name={s.icon} size={16} />
            </span>
            <span className="w-[92px] shrink-0 truncate">{s.label}</span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
              <motion.span
                className="block h-full rounded-full"
                style={{ background: s.color }}
                initial={{ width: 0 }}
                animate={{ width: `${(s.pct / max) * 100}%` }}
                transition={{ ...spring, delay: i * 0.04 }}
              />
            </span>
            {/* share by default, absolute count on hover */}
            <span className="w-11 text-right font-semibold tabular-nums">
              <span className="group-hover:hidden">{s.pct}%</span>
              <span className="hidden group-hover:inline">{num((leads * s.pct) / 100)}</span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
