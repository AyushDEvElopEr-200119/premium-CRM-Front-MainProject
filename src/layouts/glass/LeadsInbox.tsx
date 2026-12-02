import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDownUp, Check, ChevronRight, Mail, Phone, Plus, Search, X } from 'lucide-react'
import { brands, type BrandId } from '../../data/ceo'
import { leadStatuses, sourceNames, statusColor, team, type Lead, type LeadSource, type LeadStatus } from '../../data/sales'
import { Avatar, SegmentedControl, Select, cn } from '../../components/ui'
import { spring } from '../../lib/motion'
import { Icon } from '../shared/icons'
import { useLeadList } from '../sales/useLeadList'
import AddLeadSheet from '../sales/AddLeadSheet'
import Widget from './Widget'

const brandById = Object.fromEntries(brands.map((b) => [b.id, b]))
const avatarOf = Object.fromEntries(team.map((t) => [t.name, t.avatar]))
const sourceIcon: Record<LeadSource, string> = {
  Website: 'globe',
  WhatsApp: 'whatsapp',
  Email: 'mail',
  'Phone / IVR': 'phone',
  'Meta Ads': 'meta',
  'Travel Agent': 'agent',
  Corporate: 'building',
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

function dayLabel(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
}
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

function StatusPill({ status }: { status: LeadStatus }) {
  const c = statusColor[status]
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-[var(--tint-1)] px-2.5 text-[11.5px] font-medium">
      <span className="size-1.5 rounded-full" style={{ background: c, boxShadow: `0 0 6px ${c}` }} />
      {status}
    </span>
  )
}

/** Mail-style lead inbox: grouped by day, hover reveals quick actions, selection on the leading edge. */
export default function LeadsInbox({ brand }: { brand: BrandId }) {
  const L = useLeadList(brand)

  // group rows by calendar day, keeping the current sort order
  const groups: { day: string; items: Lead[] }[] = []
  for (const l of L.rows) {
    const day = dayLabel(l.date)
    const g = groups[groups.length - 1]
    if (g && g.day === day) g.items.push(l)
    else groups.push({ day, items: [l] })
  }

  return (
    <Widget
      title="Recent Leads"
      caption={`Showing ${L.rows.length} most recent of ${L.totalAll.toLocaleString('en-GB')}`}
      right={
        <button
          type="button"
          onClick={() => L.setAdding(true)}
          className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--sys-blue)] px-4 text-[13px] font-semibold text-white shadow-[0_6px_18px_-6px_var(--sys-blue)]"
        >
          <Plus size={15} /> New Lead
        </button>
      }
    >
      {/* controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="no-scrollbar max-w-full overflow-x-auto">
          <SegmentedControl
            ariaLabel="Lead list"
            layoutId="glass-leads-tab"
            className="w-max bg-[var(--tint-2)] p-0.5"
            thumbClassName="bg-[var(--thumb)] shadow-[var(--thumb-shadow)]"
            activeTextClassName="text-ink"
            itemClassName="h-7 px-3"
            value={L.tab}
            onChange={L.setTab}
            options={L.tabs}
          />
        </div>
        <label className="flex h-8 min-w-[200px] flex-1 items-center gap-2 rounded-[10px] bg-[var(--tint-2)] px-3 text-[13px] md:max-w-[300px]">
          <Search size={14} className="shrink-0 text-muted" />
          <input
            value={L.query}
            onChange={(e) => L.setQuery(e.target.value)}
            placeholder="Search name, email or phone"
            className="w-full bg-transparent outline-none placeholder:text-muted"
            aria-label="Search leads"
          />
          {L.query && (
            <button type="button" onClick={() => L.setQuery('')} aria-label="Clear search" className="text-muted">
              <X size={13} />
            </button>
          )}
        </label>
        <div className="flex flex-wrap items-center gap-2 md:ml-auto">
          <Select value={L.brandFilter} onChange={(e) => L.setBrandFilter(e.target.value as BrandId)} aria-label="Brand">
            <option value="all">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select value={L.source} onChange={(e) => L.setSource(e.target.value as LeadSource)} aria-label="Source">
            <option value="all">All Sources</option>
            {sourceNames.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select value={L.status} onChange={(e) => L.setStatus(e.target.value as LeadStatus)} aria-label="Status">
            <option value="all">All Status</option>
            {leadStatuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <button
            type="button"
            onClick={() => L.setNewestFirst((v) => !v)}
            className="flex h-8 items-center gap-1.5 rounded-full bg-[var(--tint-2)] px-3 text-[12px] font-medium"
          >
            <ArrowDownUp size={13} /> {L.newestFirst ? 'Newest' : 'Oldest'}
          </button>
        </div>
      </div>

      {/* selection bar */}
      <AnimatePresence initial={false}>
        {L.selected.size > 0 && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="overflow-hidden">
            <div className="mt-3 flex items-center gap-3 rounded-[12px] bg-[var(--sys-blue)]/20 px-3 py-2 text-[13px]">
              <span className="font-semibold">{L.selected.size} selected</span>
              <button type="button" onClick={L.toggleAll} className="text-[var(--sys-blue-ink)] hover:underline">
                {L.allChecked ? 'Deselect all' : 'Select all'}
              </button>
              <button type="button" onClick={() => L.setSelected(new Set())} className="ml-auto text-[var(--sys-blue-ink)] hover:underline">
                Done
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* list */}
      <div className="mt-3 flex flex-col">
        <AnimatePresence initial={false} mode="popLayout">
          {groups.map((g) => (
            <motion.section key={g.day} layout transition={spring} className="mb-2">
              <h4 className="caption sticky top-14 z-[5] -mx-1 px-2 py-1.5 text-[12px] font-semibold text-muted backdrop-blur-xl">{g.day}</h4>
              <ul className="flex flex-col">
                <AnimatePresence initial={false}>
                  {g.items.map((l) => {
                    const b = brandById[l.brand]
                    const sel = L.selected.has(l.id)
                    return (
                      <motion.li
                        key={l.id}
                        layout
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={spring}
                        className={cn(
                          'group relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 rounded-[16px] px-2 py-2.5 transition-colors lg:grid-cols-[auto_auto_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_auto]',
                          sel ? 'bg-[var(--sys-blue)]/15' : 'hover:bg-[var(--tint-3)]',
                          L.justAdded === l.id && 'bg-[var(--sys-blue)]/20',
                        )}
                      >
                        {/* select */}
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={sel}
                          aria-label={`Select ${l.name}`}
                          onClick={() => L.toggle(l.id)}
                          className={cn(
                            'hidden size-5 place-items-center rounded-full ring-1 transition-colors sm:grid',
                            sel ? 'bg-[var(--sys-blue)] text-white ring-[var(--sys-blue)]' : 'ring-[var(--tint-line)] hover:ring-[var(--muted)]',
                          )}
                        >
                          {sel && <Check size={12} strokeWidth={3} />}
                        </button>

                        {/* initials avatar in brand colour */}
                        <span
                          className="grid size-10 place-items-center rounded-full text-[13px] font-semibold text-white"
                          style={{ background: `linear-gradient(140deg, ${b.color}, color-mix(in srgb, ${b.color} 50%, #000))` }}
                          aria-hidden
                        >
                          {initials(l.name)}
                        </span>

                        {/* who + what */}
                        <div className="min-w-0">
                          <p className="flex items-baseline gap-2">
                            <span className="truncate text-[14px] font-semibold tracking-[-0.01em]">{l.name}</span>
                            <span className="caption hidden shrink-0 text-[11.5px] text-muted sm:inline">{timeOf(l.date)}</span>
                          </p>
                          <p className="caption flex items-center gap-1.5 truncate text-[12px] text-muted">
                            <span style={{ color: b.color }}>{b.name}</span>
                            <span>·</span>
                            <Icon name={sourceIcon[l.source]} size={12} />
                            {l.source}
                            <span>·</span>
                            <span className="truncate">{l.service}</span>
                          </p>
                        </div>

                        {/* status (inline on small screens via the last column) */}
                        <div className="hidden lg:block">
                          <StatusPill status={l.status} />
                        </div>

                        {/* owner */}
                        <div className="hidden min-w-0 items-center gap-2 text-[13px] lg:flex">
                          {l.assignee ? (
                            <>
                              <Avatar id={avatarOf[l.assignee]} size={24} />
                              <span className="truncate">{l.assignee}</span>
                            </>
                          ) : (
                            <span className="rounded-full border border-dashed border-[var(--tint-line)] px-2 py-0.5 text-[11.5px] text-muted">Unassigned</span>
                          )}
                        </div>

                        {/* next action */}
                        <div className="hidden min-w-0 lg:block">
                          <p className="truncate text-[13px]">{l.nextAction}</p>
                          <p className="caption text-[11.5px] text-[var(--sys-orange)]">{l.nextWhen}</p>
                        </div>

                        {/* quick actions appear on hover/focus; status on small screens */}
                        <div className="flex items-center justify-end gap-1">
                          <span className="lg:hidden">
                            <StatusPill status={l.status} />
                          </span>
                          <span className="hidden items-center gap-1 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 lg:flex">
                            {l.phone && (
                              <a href={`tel:${l.phone.replace(/\s/g, '')}`} aria-label={`Call ${l.name}`} className="grid size-8 place-items-center rounded-full bg-[var(--tint-2)] text-[var(--sys-blue-ink)] hover:bg-[var(--tint-3)]">
                                <Phone size={14} />
                              </a>
                            )}
                            {l.email && (
                              <a href={`mailto:${l.email}`} aria-label={`Email ${l.name}`} className="grid size-8 place-items-center rounded-full bg-[var(--tint-2)] text-[var(--sys-blue-ink)] hover:bg-[var(--tint-3)]">
                                <Mail size={14} />
                              </a>
                            )}
                          </span>
                          <ChevronRight size={16} className="hidden text-muted lg:block" />
                        </div>
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
              </ul>
            </motion.section>
          ))}
        </AnimatePresence>

        {L.rows.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-[13px] text-muted">
            <Search size={22} />
            No leads match these filters.
            {L.filtersOn && (
              <button type="button" onClick={L.clearFilters} className="font-semibold text-[var(--sys-blue-ink)] hover:underline">
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      <AddLeadSheet open={L.adding} onClose={() => L.setAdding(false)} onAdd={L.addLead} />
    </Widget>
  )
}
