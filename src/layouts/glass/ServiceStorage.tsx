import { useState } from 'react'
import { motion } from 'framer-motion'
import { brandShare, num, serviceTypes, type BrandId } from '../../data/ceo'
import { cn } from '../../components/ui'
import { spring } from '../../lib/motion'
import { Icon } from '../shared/icons'
import Widget from './Widget'

/** iOS Storage-style segmented bar: one glance shows the mix, the list gives detail. */
export default function ServiceStorage({ brand }: { brand: BrandId }) {
  const [focus, setFocus] = useState<number | null>(null)
  const share = brandShare[brand]
  const total = serviceTypes.reduce((s, x) => s + x.value, 0) * share

  return (
    <Widget title="Bookings by Service" caption={`${num(total)} bookings this month`}>
      <div className="flex h-3.5 gap-[3px] overflow-hidden rounded-full">
        {serviceTypes.map((s, i) => (
          <motion.span
            key={s.label}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ background: s.color }}
            initial={{ flexGrow: 0 }}
            animate={{ flexGrow: s.pct, opacity: focus === null || focus === i ? 1 : 0.3 }}
            transition={{ ...spring, delay: i * 0.04 }}
            onPointerEnter={() => setFocus(i)}
            onPointerLeave={() => setFocus(null)}
          />
        ))}
      </div>
      <ul className="mt-4 flex flex-1 flex-col divide-y divide-[var(--hair)]">
        {serviceTypes.map((s, i) => (
          <li
            key={s.label}
            onPointerEnter={() => setFocus(i)}
            onPointerLeave={() => setFocus(null)}
            className={cn('flex items-center gap-3 py-2 text-[13px] transition-opacity', focus !== null && focus !== i && 'opacity-45')}
          >
            <span className="grid size-6 place-items-center rounded-[7px]" style={{ background: s.color, color: '#fff' }}>
              <Icon name={s.icon} size={13} />
            </span>
            <span className="flex-1 truncate">{s.label}</span>
            <span className="font-semibold tabular-nums">{num(s.value * share)}</span>
            <span className="caption w-9 text-right text-[11.5px] text-muted">{s.pct}%</span>
          </li>
        ))}
      </ul>
    </Widget>
  )
}
