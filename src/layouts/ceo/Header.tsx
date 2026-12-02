import { motion } from 'framer-motion'
import { Bell, CalendarDays, Layers, Menu } from 'lucide-react'
import { brands, type BrandId } from '../../data/ceo'
import { IconButton, ThemeToggle, cn } from '../../components/ui'
import { springSnappy } from '../../lib/motion'
import BrandLogo from '../shared/BrandLogo'

export default function Header({
  title,
  subtitle,
  brand,
  onBrand,
  onMenu,
}: {
  title: string
  subtitle: string
  brand: BrandId
  onBrand: (b: BrandId) => void
  onMenu: () => void
}) {
  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <IconButton className="bg-surface lg:hidden" onClick={onMenu} aria-label="Open menu">
          <Menu size={18} />
        </IconButton>
        <div className="mr-auto min-w-0">
          <h1 className="text-[26px] font-semibold tracking-[-0.03em] sm:text-[30px]">{title}</h1>
          <p className="text-[12.5px] text-muted">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <label className="hidden h-11 items-center gap-2 rounded-full bg-surface px-4 text-[12px] shadow-[var(--card-shadow)] md:flex">
            <CalendarDays size={15} className="text-muted" />
            01 Oct 2026 - 31 Oct 2026
          </label>
          <ThemeToggle />
          <IconButton className="relative size-11 bg-surface shadow-[var(--card-shadow)]" aria-label="Notifications">
            <Bell size={17} />
            <motion.span
              className="absolute -right-0.5 -top-0.5 grid size-[18px] place-items-center rounded-full bg-[var(--c2)] text-[9.5px] font-semibold text-white"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ ...springSnappy, delay: 0.5 }}
            >
              12
            </motion.span>
          </IconButton>
          <span className="pill-active grid size-11 place-items-center rounded-full text-[13px] font-semibold">SU</span>
        </div>
      </div>

      {/* Brand switcher — the active background slides between brands */}
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        <button
          type="button"
          onPointerDown={(e) => e.button === 0 && onBrand('all')}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onBrand('all')}
          aria-pressed={brand === 'all'}
          className={cn(
            'card relative flex h-[52px] shrink-0 cursor-pointer items-center gap-3 rounded-[18px] pl-2 pr-5 text-left transition-colors duration-200',
            brand === 'all' && 'text-white',
          )}
        >
          {brand === 'all' && <Thumb />}
          <span className={cn('relative grid size-9 place-items-center rounded-[12px]', brand === 'all' ? 'bg-white/15' : 'bg-accent-soft text-accent-ink')}>
            <Layers size={17} />
          </span>
          <span className="relative">
            <span className="block text-[13px] font-semibold">All Brands</span>
            <span className={cn('block text-[11px]', brand === 'all' ? 'text-white/70' : 'text-muted')}>3 Brands</span>
          </span>
        </button>
        {brands.map((b) => {
          const active = brand === b.id
          return (
            <button
              key={b.id}
              type="button"
              onPointerDown={(e) => e.button === 0 && onBrand(b.id)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onBrand(b.id)}
              aria-pressed={active}
              className={cn(
                'card relative flex h-[52px] shrink-0 cursor-pointer items-center gap-3 rounded-[18px] pl-2 pr-5 text-left transition-colors duration-200',
                active && 'text-white',
              )}
            >
              {active && <Thumb />}
              <BrandLogo id={b.id} className="relative" />
              <span className="relative">
                <span className="block text-[13px] font-semibold">{b.name}</span>
                <span className={cn('block text-[11px]', active ? 'text-white/70' : 'text-muted')}>{b.tagline}</span>
              </span>
            </button>
          )
        })}
      </div>
    </header>
  )
}

/** Active brand background — slides between brands on a critically damped spring. */
function Thumb() {
  return <motion.span layoutId="ceo-brand-thumb" transition={springSnappy} className="pill-active absolute inset-0 rounded-[inherit]" />
}
