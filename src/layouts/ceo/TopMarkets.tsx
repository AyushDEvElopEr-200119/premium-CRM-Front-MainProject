import { useState } from 'react'
import { motion } from 'framer-motion'
import { Globe } from 'lucide-react'
import { brandShare, markets, num, type BrandId } from '../../data/ceo'
import { Card, CardHeader, Select } from '../../components/ui'
import { spring } from '../../lib/motion'

export default function TopMarkets({ brand }: { brand: BrandId }) {
  const [scope, setScope] = useState<BrandId>('all')
  const share = brandShare[scope === 'all' ? brand : scope]
  const max = Math.max(...markets.map((m) => m.value))

  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Top Markets (Bookings)"
        right={
          <Select value={scope} onChange={(e) => setScope(e.target.value as BrandId)} aria-label="Brand filter">
            <option value="all">All Brands</option>
            <option value="pt">PremiumTransfers</option>
            <option value="ac">AnyCar</option>
            <option value="pc">PremiumChauffeur</option>
          </Select>
        }
      />
      <ul className="mt-4 flex flex-1 flex-col justify-between gap-2.5">
        {markets.map((m, i) => (
          <li key={m.country} className="flex items-center gap-3 text-[12px]">
            {m.flag ? (
              <img src={`/flags/${m.flag}.png`} alt="" className="h-[14px] w-5 shrink-0 rounded-[3px] object-cover" />
            ) : (
              <Globe size={16} className="w-5 shrink-0 text-muted" />
            )}
            <span className="w-[84px] shrink-0 truncate">{m.country}</span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
              <motion.span
                className="block h-full rounded-full"
                style={{ background: m.color }}
                initial={{ width: 0 }}
                animate={{ width: `${(m.value / max) * 100}%` }}
                transition={{ ...spring, delay: i * 0.05 }}
              />
            </span>
            <span className="w-11 text-right font-semibold">{num(m.value * share)}</span>
            <span className="w-8 text-right text-[11px] text-muted">{m.pct}%</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
