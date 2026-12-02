import { motion } from 'framer-motion'
import { Headset, MoreHorizontal } from 'lucide-react'
import { springSnappy } from '../../lib/motion'
import { navItems, type NavItem } from '../../data/ceo'
import { Avatar, cn } from '../../components/ui'
import { navIcons } from '../shared/icons'
import { GroupLogo } from '../shared/BrandLogo'

export default function Sidebar({ active, onSelect, pillId }: { active: NavItem; onSelect: (item: NavItem) => void; pillId: string }) {
  return (
    <aside className="flex h-full w-full flex-col">
      <div className="flex items-center gap-3 border-b border-line pb-5">
        <GroupLogo />
        <div className="min-w-0">
          <p className="text-[14.5px] font-semibold leading-tight">Chauffeur Group Platform</p>
          <p className="mt-0.5 text-[10.5px] leading-tight text-muted">One Team. Three Brands. Global Mobility.</p>
        </div>
      </div>

      <nav className="mt-5 flex flex-col gap-1">
        {navItems.map((item) => {
          const Icon = navIcons[item]
          const isActive = item === active
          return (
            <button
              key={item}
              type="button"
              onPointerDown={(e) => e.button === 0 && onSelect(item)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(item)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative flex h-[40px] cursor-pointer items-center gap-3 rounded-full px-4 text-[13px] transition-colors duration-200',
                isActive ? 'text-white' : 'text-ink/80 hover:bg-surface',
              )}
            >
              {isActive && <motion.span layoutId={pillId} transition={springSnappy} className="pill-active absolute inset-0 rounded-full" />}
              <Icon size={16} strokeWidth={isActive ? 2.2 : 1.8} className="relative" />
              <span className="relative">{item}</span>
            </button>
          )
        })}
      </nav>

      <div className="mt-auto pt-6">
        <button type="button" className="card flex w-full items-center gap-3 p-3 text-left">
          <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-ink">
            <Headset size={18} />
          </span>
          <span>
            <span className="block text-[13px] font-semibold">Need Help?</span>
            <span className="block text-[11px] text-muted">Executive Support</span>
          </span>
        </button>
        <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
          <Avatar id={12} size={40} />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold">Subal Upadhyay</p>
            <p className="text-[11px] text-muted">CEO</p>
          </div>
          <button type="button" aria-label="Account menu" className="ml-auto grid size-8 place-items-center rounded-full bg-surface text-muted">
            <MoreHorizontal size={16} />
          </button>
        </div>
      </div>
    </aside>
  )
}
