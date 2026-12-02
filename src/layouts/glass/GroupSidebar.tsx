import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Headset, Search } from 'lucide-react'
import { springSnappy } from '../../lib/motion'
import type { NavItem } from '../../data/ceo'
import { Avatar, cn } from '../../components/ui'
import { navIcons } from '../shared/icons'
import { GroupLogo } from '../shared/BrandLogo'

// Chauffeur Group navigation, unchanged, shown on the CEO, CTO and Sales dashboards.
// Group modules open the matching Premium Transfers admin page.
const groups: { title: string; items: NavItem[] }[] = [
  { title: 'Overview', items: ['CEO Dashboard', 'CTO Dashboard', 'Reports & Analytics'] },
  { title: 'Business', items: ['Sales & CRM', 'Marketing', 'Customers', 'Affiliates'] },
  { title: 'Operations', items: ['Operations', 'Fleet & Chauffeurs', 'Support', 'Procurement'] },
  { title: 'Company', items: ['Finance & Accounts', 'HRMS', 'Projects', 'Settings'] },
]

export const groupTarget: Record<NavItem, string> = {
  'CEO Dashboard': 'group/ceo',
  'CTO Dashboard': 'group/cto',
  'Reports & Analytics': 'reporting/bookings',
  'Sales & CRM': 'group/sales',
  Marketing: 'broadcast',
  Customers: 'customers',
  Affiliates: 'trade',
  Operations: 'booking/upcoming',
  'Fleet & Chauffeurs': 'drivers/list',
  Support: 'complaints',
  Procurement: 'group/procurement',
  'Finance & Accounts': 'corporate/accounts',
  HRMS: 'jobs/applications',
  Projects: 'group/projects',
  Settings: 'system-settings',
}

export default function GroupSidebar({ active, onSelect, pillId }: { active: string; onSelect: (id: string) => void; pillId: string }) {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return groups.map((g) => ({ ...g, items: g.items.filter((i) => i.toLowerCase().includes(q)) })).filter((g) => g.items.length)
  }, [query])

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-1">
        <GroupLogo size={38} />
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold leading-tight tracking-[-0.01em]">Chauffeur Group</p>
          <p className="caption text-[11px] text-muted">Three brands · Global mobility</p>
        </div>
      </div>

      <label className="mt-5 flex h-8 items-center gap-2 rounded-[9px] bg-[var(--tint-2)] px-2.5 text-[12.5px]">
        <Search size={14} className="text-muted" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" className="w-full bg-transparent outline-none placeholder:text-muted" />
      </label>

      <nav className="mt-4 flex flex-col gap-4">
        {filtered.map((g) => (
          <div key={g.title}>
            <p className="caption mb-1 px-2.5 text-[11px] font-semibold text-muted">{g.title}</p>
            <div className="flex flex-col gap-px">
              {g.items.map((item) => {
                const Icon = navIcons[item]
                const isActive = groupTarget[item] === active
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onSelect(groupTarget[item])}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'relative flex h-8 cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 text-left text-[13px] transition-colors duration-150',
                      isActive ? 'font-medium text-ink' : 'text-ink/85 hover:bg-[var(--tint-3)]',
                    )}
                  >
                    {isActive && <motion.span layoutId={pillId} transition={springSnappy} className="absolute inset-0 rounded-[8px] bg-[var(--sys-blue)]/25" />}
                    <Icon size={15} className={cn('relative', isActive ? 'text-[var(--sys-blue-ink)]' : 'text-[var(--sys-blue)]')} />
                    <span className="relative">{item}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        {!filtered.length && <p className="px-2.5 text-[12px] text-muted">No matches for “{query}”</p>}
      </nav>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        <button type="button" className="flex items-center gap-2.5 rounded-[12px] bg-[var(--tint-1)] p-2.5 text-left hover:bg-[var(--tint-3)]">
          <span className="grid size-8 place-items-center rounded-[9px] bg-[var(--sys-blue)] text-white">
            <Headset size={15} />
          </span>
          <span>
            <span className="block text-[12.5px] font-semibold">Need help?</span>
            <span className="caption block text-[11px] text-muted">Executive Support</span>
          </span>
        </button>
        <div className="flex items-center gap-2.5 px-1">
          <Avatar id={12} size={34} />
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-semibold">Subal Upadhyay</p>
            <p className="caption text-[11px] text-muted">Chief Executive</p>
          </div>
        </div>
      </div>
    </div>
  )
}
