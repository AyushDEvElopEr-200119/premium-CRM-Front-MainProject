import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, ArrowUp, CalendarClock, Mail, MoreVertical, Phone, Plus, Search, X } from 'lucide-react'
import { brands, type BrandId } from '../../data/ceo'
import { leadStatuses, sourceNames, statusColor, team, type LeadSource, type LeadStatus } from '../../data/sales'
import { useLeadList } from './useLeadList'
import { Avatar, Card, CardHeader, SegmentedControl, Select, cn } from '../../components/ui'
import { spring } from '../../lib/motion'
import { Icon } from '../shared/icons'
import AddLeadSheet from './AddLeadSheet'

const sourceIcon: Record<LeadSource, { icon: string; color: string }> = {
  Website: { icon: 'globe', color: 'var(--c5)' },
  WhatsApp: { icon: 'whatsapp', color: 'var(--c4)' },
  Email: { icon: 'mail', color: 'var(--c1)' },
  'Phone / IVR': { icon: 'phone', color: 'var(--c3)' },
  'Meta Ads': { icon: 'meta', color: 'var(--c5)' },
  'Travel Agent': { icon: 'agent', color: 'var(--c3)' },
  Corporate: { icon: 'building', color: 'var(--c6)' },
}

const brandById = Object.fromEntries(brands.map((b) => [b.id, b]))
const avatarOf = Object.fromEntries(team.map((t) => [t.name, t.avatar]))

function when(iso: string) {
  const d = new Date(iso)
  return {
    day: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
  }
}

function Chip({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex h-6 items-center whitespace-nowrap rounded-md px-2 text-[11px] font-semibold"
      style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color: `color-mix(in srgb, ${color} 72%, var(--ink))` }}
    >
      {children}
    </span>
  )
}

/** Recent leads with tabs, filters, search, sort and multi-select. New leads slide in at the top. */
export default function LeadsTable({ brand, className }: { brand: BrandId; className?: string }) {
  const {
    rows, tabs, totalAll, tab, setTab, brandFilter, setBrandFilter, source, setSource, status, setStatus,
    query, setQuery, newestFirst, setNewestFirst, selected, setSelected, allChecked, toggleAll, toggle,
    filtersOn, clearFilters, adding, setAdding, addLead, justAdded,
  } = useLeadList(brand)

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader
        title="Recent Leads"
        right={
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="pill-active flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold"
          >
            <Plus size={15} /> Add Lead
          </button>
        }
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="no-scrollbar max-w-full overflow-x-auto">
          <SegmentedControl ariaLabel="Lead list" layoutId="leads-tab" className="w-max bg-surface-2 p-0.5" itemClassName="text-ink/80" value={tab} onChange={setTab} options={tabs} />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Select value={brandFilter} onChange={(e) => setBrandFilter(e.target.value as BrandId)} aria-label="Brand">
            <option value="all">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select value={source} onChange={(e) => setSource(e.target.value as LeadSource)} aria-label="Source">
            <option value="all">All Sources</option>
            {sourceNames.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value as LeadStatus)} aria-label="Status">
            <option value="all">All Status</option>
            {leadStatuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <label className="flex h-8 w-full items-center gap-2 rounded-full bg-surface-2 px-3 text-[12px] sm:w-[240px]">
            <Search size={14} className="shrink-0 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search leads, name, email, phone…"
              className="w-full bg-transparent outline-none placeholder:text-muted"
              aria-label="Search leads"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="text-muted">
                <X size={13} />
              </button>
            )}
          </label>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {selected.size > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={spring}
            className="overflow-hidden"
          >
            <div className="mt-3 flex items-center gap-3 rounded-xl bg-accent-soft px-3 py-2 text-[12.5px] text-accent-ink">
              <span className="font-semibold">{selected.size} selected</span>
              <button type="button" className="font-semibold hover:underline" onClick={() => setSelected(new Set())}>
                Clear selection
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="no-scrollbar mt-3 overflow-x-auto">
        <table className="w-full min-w-[1040px] text-left text-[12.5px]">
          <thead>
            <tr className="bg-surface-2 text-[11.5px] font-semibold text-muted [&>th]:whitespace-nowrap [&>th]:px-2 [&>th]:py-2.5">
              <th className="w-10 rounded-l-xl">
                <input type="checkbox" checked={allChecked} onChange={toggleAll} aria-label="Select all leads" className="size-4 accent-[var(--accent)]" />
              </th>
              <th>
                <button type="button" onClick={() => setNewestFirst((v) => !v)} className="flex items-center gap-1 hover:text-ink">
                  Date / Time {newestFirst ? <ArrowDown size={12} /> : <ArrowUp size={12} />}
                </button>
              </th>
              <th>Name</th>
              <th>Brand</th>
              <th>Contact</th>
              <th>Source</th>
              <th>Service Type</th>
              <th>Status</th>
              <th>Assigned To</th>
              <th>Next Action</th>
              <th className="w-10 rounded-r-xl" />
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {rows.map((l) => {
                const t = when(l.date)
                const b = brandById[l.brand]
                const src = sourceIcon[l.source]
                return (
                  <motion.tr
                    key={l.id}
                    layout
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0, backgroundColor: justAdded === l.id ? 'color-mix(in srgb, var(--accent) 12%, transparent)' : 'rgba(0,0,0,0)' }}
                    exit={{ opacity: 0 }}
                    transition={spring}
                    className={cn('border-b border-line [&>td]:px-2 [&>td]:py-3', selected.has(l.id) && '!bg-accent-soft')}
                  >
                    <td>
                      <input type="checkbox" checked={selected.has(l.id)} onChange={() => toggle(l.id)} aria-label={`Select ${l.name}`} className="size-4 accent-[var(--accent)]" />
                    </td>
                    <td className="whitespace-nowrap">
                      <p>{t.day}</p>
                      <p className="text-[11px] text-muted">{t.time}</p>
                    </td>
                    <td className="min-w-[110px] max-w-[150px] font-medium leading-snug">{l.name}</td>
                    <td>
                      <Chip color={b.color}>{b.name}</Chip>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <span className="flex gap-1 text-accent">
                          {l.phone && (
                            <a href={`tel:${l.phone.replace(/\s/g, '')}`} aria-label={`Call ${l.name}`} className="grid size-6 place-items-center rounded-full hover:bg-accent-soft">
                              <Phone size={13} />
                            </a>
                          )}
                          {l.email && (
                            <a href={`mailto:${l.email}`} aria-label={`Email ${l.name}`} className="grid size-6 place-items-center rounded-full hover:bg-accent-soft">
                              <Mail size={13} />
                            </a>
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block whitespace-nowrap tabular-nums">{l.phone || '—'}</span>
                          <span className="block max-w-[160px] truncate text-[11px] text-muted" title={l.email}>{l.email}</span>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="flex items-center gap-1.5 whitespace-nowrap">
                        <span style={{ color: src.color }}>
                          <Icon name={src.icon} size={15} />
                        </span>
                        {l.source}
                      </span>
                    </td>
                    <td className="max-w-[120px] leading-snug">{l.service}</td>
                    <td>
                      <Chip color={statusColor[l.status]}>{l.status}</Chip>
                    </td>
                    <td>
                      {l.assignee ? (
                        <span className="flex items-center gap-2 whitespace-nowrap">
                          <Avatar id={avatarOf[l.assignee]} size={26} />
                          {l.assignee}
                        </span>
                      ) : (
                        <span className="text-muted">Unassigned</span>
                      )}
                    </td>
                    <td>
                      <span className="flex items-center gap-2">
                        <CalendarClock size={15} className="shrink-0 text-down" />
                        <span className="whitespace-nowrap">
                          <span className="block">{l.nextAction}</span>
                          <span className="block text-[11px] text-muted">{l.nextWhen}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <button type="button" aria-label={`More actions for ${l.name}`} className="grid size-7 place-items-center rounded-full text-muted hover:bg-surface-2">
                        <MoreVertical size={15} />
                      </button>
                    </td>
                  </motion.tr>
                )
              })}
            </AnimatePresence>
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-[13px] text-muted">
            No leads match these filters.
            {filtersOn && (
              <button type="button" onClick={clearFilters} className="font-semibold text-accent-ink hover:underline">
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
      <p className="mt-3 text-[11.5px] text-muted">
        Showing {rows.length} most recent of {totalAll.toLocaleString('en-GB')} leads
      </p>

      <AddLeadSheet open={adding} onClose={() => setAdding(false)} onAdd={addLead} />
    </Card>
  )
}
