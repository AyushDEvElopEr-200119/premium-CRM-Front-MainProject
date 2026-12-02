import { LEAD_PRIORITIES, leadSla, leadWorkStatus, type LeadSettings } from './leads'
import type { Rec } from './types'
import { Button, FilterSelect } from './ui'

export type LeadFilter = {
  source: string
  owner: string
  priority: string
  status: string
  sla: string
  followUp: string
  created: string
  hot: string
}

export const emptyLeadFilter = (): LeadFilter => ({
  source: '',
  owner: '',
  priority: '',
  status: '',
  sla: '',
  followUp: '',
  created: '',
  hot: '',
})

const WORK = ['New', 'Working', 'Waiting', 'Done'] as const

export function leadFilterOn(filter: LeadFilter) {
  return Object.values(filter).some(Boolean)
}

function dayOf(value: unknown) {
  const match = String(value ?? '').match(/\d{4}-\d{2}-\d{2}/)
  return match ? match[0] : ''
}

function today() {
  const date = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function openFollowUp(ref: string, records: Rec[]) {
  return records.some((row) => row.leadRef === ref && row.kind === 'followup' && row.status !== 'Done')
}

/** A lead stays in the list when every chosen filter matches. Empty filters are ignored. */
export function leadMatches(lead: Rec, filter: LeadFilter, ctx: { records: Rec[]; settings: LeadSettings; me: string }) {
  if (filter.source && String(lead.source ?? '') !== filter.source) return false
  const owner = String(lead.owner || 'Unassigned')
  if (filter.owner === 'mine' && owner !== ctx.me) return false
  if (filter.owner === 'unassigned' && owner !== 'Unassigned') return false
  if (filter.owner && filter.owner !== 'mine' && filter.owner !== 'unassigned' && owner !== filter.owner) return false
  if (filter.priority && String(lead.priority || 'Normal') !== filter.priority) return false
  if (filter.status && leadWorkStatus(lead) !== filter.status) return false
  if (filter.sla && leadSla(lead, ctx.settings).label !== filter.sla) return false
  if (filter.followUp === 'open' && !openFollowUp(String(lead.ref ?? ''), ctx.records)) return false
  if (filter.followUp === 'none' && openFollowUp(String(lead.ref ?? ''), ctx.records)) return false
  if (filter.created === 'today' && dayOf(lead.createdAt) !== today()) return false
  if (filter.hot === 'hot' && !lead.hot) return false
  return true
}

/** Immediate filters, using the same pill menus as the other lists. */
export function LeadFilterBar({
  value,
  onChange,
  sources,
  owners,
}: {
  value: LeadFilter
  onChange: (next: LeadFilter) => void
  sources: string[]
  owners: string[]
}) {
  const set = (patch: Partial<LeadFilter>) => onChange({ ...value, ...patch })
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FilterSelect aria-label="Source" value={value.source} onChange={(e) => set({ source: e.target.value })}>
        <option value="">All sources</option>
        {sources.map((name) => (
          <option key={name} value={name}>{name}</option>
        ))}
      </FilterSelect>
      <FilterSelect aria-label="Owner" value={value.owner} onChange={(e) => set({ owner: e.target.value })}>
        <option value="">Anyone</option>
        <option value="mine">Mine</option>
        <option value="unassigned">Unassigned</option>
        {owners.map((name) => (
          <option key={name} value={name}>{name}</option>
        ))}
      </FilterSelect>
      <FilterSelect aria-label="Priority" value={value.priority} onChange={(e) => set({ priority: e.target.value })}>
        <option value="">Any priority</option>
        {LEAD_PRIORITIES.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </FilterSelect>
      <FilterSelect aria-label="Status" value={value.status} onChange={(e) => set({ status: e.target.value })}>
        <option value="">Any status</option>
        {WORK.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </FilterSelect>
      <FilterSelect aria-label="SLA" value={value.sla} onChange={(e) => set({ sla: e.target.value })}>
        <option value="">Any SLA</option>
        <option>Met</option>
        <option>Pending</option>
        <option>Overdue</option>
      </FilterSelect>
      <FilterSelect aria-label="Follow-up" value={value.followUp} onChange={(e) => set({ followUp: e.target.value })}>
        <option value="">Any follow-up</option>
        <option value="open">Has a follow-up</option>
        <option value="none">No follow-up</option>
      </FilterSelect>
      <FilterSelect aria-label="Created" value={value.created} onChange={(e) => set({ created: e.target.value })}>
        <option value="">Any time</option>
        <option value="today">Today</option>
      </FilterSelect>
      <FilterSelect aria-label="Hot" value={value.hot} onChange={(e) => set({ hot: e.target.value })}>
        <option value="">Any lead</option>
        <option value="hot">Hot</option>
      </FilterSelect>
      {leadFilterOn(value) && (
        <Button variant="plain" className="h-9 px-3 text-[12.5px]" onClick={() => onChange(emptyLeadFilter())}>
          Clear
        </Button>
      )}
    </div>
  )
}
