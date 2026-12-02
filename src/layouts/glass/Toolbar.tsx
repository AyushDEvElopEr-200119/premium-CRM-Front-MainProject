import { motion, useScroll, useTransform } from 'framer-motion'
import { Bell, CalendarDays, Menu } from 'lucide-react'
import { brands, type BrandId } from '../../data/ceo'
import { IconButton, SegmentedControl, ThemeToggle } from '../../components/ui'
import AccountMenu from '../../admin/AccountMenu'
import { useAdmin } from '../../admin/store'

/**
 * Floating translucent toolbar: content scrolls underneath, a soft scroll-edge
 * replaces a hard divider, and the compact title fades in as the large title scrolls away.
 */
export default function Toolbar({ title, brand, onBrand, onMenu, onSettings, onNotifications, group }: { title: string; brand: BrandId; onBrand: (b: BrandId) => void; onMenu: () => void; onSettings: () => void; onNotifications: () => void; group?: boolean }) {
  const { data, brands: mine } = useAdmin()
  // Only the brands on this person's account; All Brands when there is more than one
  const shown = brands.filter((b) => mine.includes(b.id))
  const options = [...(shown.length > 1 ? [{ value: 'all' as const, label: 'All Brands' }] : []), ...shown.map((b) => ({ value: b.id, label: b.name }))]
  const unread = group ? 12 : (data.records.notifications ?? []).filter((n) => !n.read).length
  const { scrollY } = useScroll()
  const titleOpacity = useTransform(scrollY, [40, 90], [0, 1])
  const edgeOpacity = useTransform(scrollY, [0, 24], [0, 1])

  return (
    <div className="glass-thin sticky top-0 z-30">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
        <IconButton className="bg-[var(--tint-2)] lg:hidden" onClick={onMenu} aria-label="Open navigation">
          <Menu size={17} />
        </IconButton>
        <motion.p style={{ opacity: titleOpacity }} className="hidden w-[150px] shrink-0 text-[14px] font-semibold tracking-[-0.01em] md:block">
          {title}
        </motion.p>

        <div className="no-scrollbar min-w-0 flex-1 overflow-x-auto md:flex md:justify-center">
          <SegmentedControl
            ariaLabel="Brand"
            layoutId="glass-brand"
            className="w-max bg-[var(--tint-2)] p-0.5"
            thumbClassName="bg-[var(--thumb)] shadow-[var(--thumb-shadow)]"
            activeTextClassName="text-ink"
            itemClassName="h-7 text-[12px]"
            value={brand}
            onChange={onBrand}
            options={options}
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden h-8 items-center gap-1.5 rounded-full bg-[var(--tint-2)] px-3 text-[12px] font-medium xl:flex">
            <CalendarDays size={14} className="text-[var(--sys-blue)]" /> {group ? 'Oct 1 – 31, 2026' : new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
          <ThemeToggle className="!bg-[var(--tint-2)] !shadow-none" />
          <IconButton className="relative bg-[var(--tint-2)]" aria-label={`Notifications, ${unread} unread`} onClick={onNotifications}>
            <Bell size={16} />
            {unread > 0 && <motion.span
              className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--sys-red)] px-1 text-[9.5px] font-bold text-white"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.3, delay: 0.5 }}
            >
              {unread}
            </motion.span>}
          </IconButton>
          <AccountMenu onSettings={onSettings} name={group ? 'Subal Upadhyay' : undefined} />
        </div>
      </div>
      <motion.div style={{ opacity: edgeOpacity }} className="scroll-edge pointer-events-none absolute inset-x-0 bottom-0" />
    </div>
  )
}
