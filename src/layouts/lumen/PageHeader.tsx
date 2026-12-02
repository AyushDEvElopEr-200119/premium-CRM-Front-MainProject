import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { CalendarDays } from 'lucide-react'
import { brands, type BrandId } from '../../data/ceo'
import { cn } from '../../components/ui'
import { springSnappy } from '../../lib/motion'

/** Title, breadcrumb-ish subtitle, brand filter, date chip and one primary action. */
export default function PageHeader({
  title,
  subtitle,
  brand,
  onBrand,
  action,
}: {
  title: string
  subtitle: string
  brand: BrandId
  onBrand: (b: BrandId) => void
  action?: ReactNode
}) {
  const opts: { id: BrandId; label: string; color?: string }[] = [{ id: 'all', label: 'All brands' }, ...brands.map((b) => ({ id: b.id, label: b.name, color: b.color }))]
  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.03em]">{title}</h1>
        <p className="mt-1 text-[13px] text-muted">{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
        <div role="radiogroup" aria-label="Brand" className="no-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-white p-1 shadow-[0_0_0_1px_#e8e8e3]">
          {opts.map((o) => {
            const on = brand === o.id
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={on}
                onPointerDown={(e) => e.button === 0 && onBrand(o.id)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onBrand(o.id)}
                className={cn('relative flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors', on ? 'text-white' : 'text-muted hover:text-ink')}
              >
                {on && <motion.span layoutId="lumen-brand" transition={springSnappy} className="absolute inset-0 rounded-full bg-ink" />}
                {o.color && <span className="relative size-1.5 rounded-full" style={{ background: o.color }} />}
                <span className="relative">{o.label}</span>
              </button>
            )
          })}
        </div>
        <span className="flex h-9 items-center gap-2 rounded-full bg-white px-3.5 text-[12.5px] font-medium shadow-[0_0_0_1px_#e8e8e3]">
          <CalendarDays size={14} className="text-muted" /> 1 – 31 Oct 2026
        </span>
        {action}
      </div>
    </div>
  )
}
