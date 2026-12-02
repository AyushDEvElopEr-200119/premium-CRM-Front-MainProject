import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import type { Rec } from './types'

export type QuoteFilter = {
  q: string
  status: string
  payment: string
  customer: string
  vehicle: string
  operator: string
  createdFrom: string
  createdTo: string
  pickupFrom: string
  pickupTo: string
}

export const emptyQuoteFilter = (): QuoteFilter => ({
  q: '',
  status: '',
  payment: '',
  customer: '',
  vehicle: '',
  operator: '',
  createdFrom: '',
  createdTo: '',
  pickupFrom: '',
  pickupTo: '',
})

export const PAYMENT_STATUSES = ['Unpaid', 'Paid', 'Refunded'] as const

/** Operator saved on the quote, or the one named in the wizard note. */
export function quoteOperator(r: Rec) {
  const named = String(r.operator ?? '').trim()
  if (named && named !== 'Unassigned') return named
  const m = String(r.notes ?? '').match(/Operator:\s*([^·]+)/)
  return m ? m[1].trim() : ''
}

function dayOf(v: unknown) {
  const m = String(v ?? '').match(/\d{4}-\d{2}-\d{2}/)
  return m ? m[0] : ''
}

function includes(value: unknown, q: string) {
  return String(value ?? '').toLowerCase().includes(q)
}

/** A quote with no payment recorded is unpaid, unless it was already converted into a booking. */
function quotePayment(r: Rec) {
  const named = String(r.paymentStatus ?? '').trim()
  if (named) return named
  return String(r.status) === 'Converted' ? 'Paid' : 'Unpaid'
}

/** True when a quotation passes the applied filter. Empty fields are ignored. */
export function quoteMatches(r: Rec, f: QuoteFilter) {
  const q = f.q.trim().toLowerCase()
  if (q && ![r.ref, r.name, r.phone].some((v) => includes(v, q))) return false
  if (f.status && String(r.status ?? '') !== f.status) return false
  if (f.payment && quotePayment(r) !== f.payment) return false
  const customer = f.customer.trim().toLowerCase()
  if (customer && ![r.name, r.phone, r.email].some((v) => includes(v, customer))) return false
  if (f.vehicle && String(r.vehicle ?? '') !== f.vehicle) return false
  if (f.operator && quoteOperator(r) !== f.operator) return false
  const created = dayOf(r.createdAt)
  const pickup = dayOf(r.pickupAt)
  if (f.createdFrom && (!created || created < f.createdFrom)) return false
  if (f.createdTo && (!created || created > f.createdTo)) return false
  if (f.pickupFrom && (!pickup || pickup < f.pickupFrom)) return false
  if (f.pickupTo && (!pickup || pickup > f.pickupTo)) return false
  return true
}

const ctl =
  'h-9 w-full rounded-[8px] bg-[var(--raised)] px-2.5 text-[13px] text-ink outline-none ring-1 ring-[var(--hair)] placeholder:text-muted/70 focus:ring-2 focus:ring-[var(--sys-blue)]'

function Label({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[12px] font-medium text-muted">{label}</span>
      {children}
    </label>
  )
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <Label label={label}>
      <span className="relative block">
        <select aria-label={label} className={`${ctl} cursor-pointer appearance-none pr-8`} value={value} onChange={(e) => onChange(e.target.value)}>
          {children}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
      </span>
    </Label>
  )
}

/** The quotations filter bar: search, status, payment, customer, vehicle, operator and the two date ranges. */
export function QuoteFilterBar({
  form,
  onChange,
  statuses,
  vehicles,
  operators,
  onApply,
  onReset,
}: {
  form: QuoteFilter
  onChange: (next: QuoteFilter) => void
  statuses: string[]
  vehicles: { id: string; name: string }[]
  operators: string[]
  onApply: () => void
  onReset: () => void
}) {
  const set = (patch: Partial<QuoteFilter>) => onChange({ ...form, ...patch })
  return (
    <form
      className="mb-4 flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        onApply()
      }}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <Label label="Search">
          <input className={ctl} placeholder="Number, name, phone" aria-label="Search" value={form.q} onChange={(e) => set({ q: e.target.value })} />
        </Label>
        <Select label="Status" value={form.status} onChange={(status) => set({ status })}>
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <Select label="Payment Status" value={form.payment} onChange={(payment) => set({ payment })}>
          <option value="">All</option>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <Label label="Customer">
          <input className={ctl} placeholder="Name / phone / email" aria-label="Customer" value={form.customer} onChange={(e) => set({ customer: e.target.value })} />
        </Label>
        <Select label="Vehicle" value={form.vehicle} onChange={(vehicle) => set({ vehicle })}>
          <option value="">All vehicles</option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </Select>
        <Select label="Assigned Operator" value={form.operator} onChange={(operator) => set({ operator })}>
          <option value="">All operators</option>
          {operators.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <Label label="Created date from">
          <input className={ctl} type="date" aria-label="Created date from" value={form.createdFrom} onChange={(e) => set({ createdFrom: e.target.value })} />
        </Label>
        <Label label="Created date to">
          <input className={ctl} type="date" aria-label="Created date to" value={form.createdTo} onChange={(e) => set({ createdTo: e.target.value })} />
        </Label>
        <Label label="Pickup date from">
          <input className={ctl} type="date" aria-label="Pickup date from" value={form.pickupFrom} onChange={(e) => set({ pickupFrom: e.target.value })} />
        </Label>
        <Label label="Pickup date to">
          <input className={ctl} type="date" aria-label="Pickup date to" value={form.pickupTo} onChange={(e) => set({ pickupTo: e.target.value })} />
        </Label>
        <div className="flex items-end gap-2 sm:col-span-2">
          <button type="submit" className="h-9 flex-1 rounded-[8px] bg-[color-mix(in_srgb,var(--sys-blue)_16%,var(--raised))] text-[13px] font-medium text-[var(--sys-blue-ink)] ring-1 ring-[color-mix(in_srgb,var(--sys-blue)_28%,transparent)] hover:bg-[color-mix(in_srgb,var(--sys-blue)_24%,var(--raised))]">
            Filter
          </button>
          <button type="button" onClick={onReset} className="h-9 flex-1 rounded-[8px] bg-[var(--raised)] text-[13px] font-medium text-ink ring-1 ring-[var(--hair)] hover:bg-[var(--tint-2)]">
            Reset
          </button>
        </div>
      </div>
    </form>
  )
}
