import { motion } from 'framer-motion'
import { Globe } from 'lucide-react'
import { brandShare, markets, num, type BrandId } from '../../data/ceo'
import { spring } from '../../lib/motion'
import Widget from './Widget'

export default function MarketsList({ brand }: { brand: BrandId }) {
  const share = brandShare[brand]
  const max = Math.max(...markets.map((m) => m.value))
  return (
    <Widget title="Top Markets" caption="Bookings by country">
      <ul className="flex flex-1 flex-col justify-between">
        {markets.map((m, i) => (
          <li key={m.country} className="flex items-center gap-3 py-1.5">
            {m.flag ? (
              <img src={`/flags/${m.flag}.png`} alt="" className="h-[15px] w-[22px] shrink-0 rounded-[3px] object-cover" />
            ) : (
              <Globe size={16} className="w-[22px] shrink-0 text-muted" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span className="truncate">{m.country}</span>
                <span className="font-semibold tabular-nums">{num(m.value * share)}</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-[var(--tint-2)]">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: m.color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${(m.value / max) * 100}%` }}
                  transition={{ ...spring, delay: i * 0.04 }}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Widget>
  )
}
