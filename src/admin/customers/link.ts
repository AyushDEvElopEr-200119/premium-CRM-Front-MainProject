import type { Customer, Rec } from '../types'

export const CUSTOMER_PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'] as const
export const CUSTOMER_FLAGS = ['VIP', 'Repeat', 'At risk', 'Do not contact'] as const

export const priorityColor: Record<string, string> = {
  Low: 'var(--sys-gray)',
  Normal: 'var(--sys-blue)',
  High: 'var(--sys-orange)',
  Urgent: 'var(--sys-red)',
}

export const flagColor: Record<string, string> = {
  VIP: 'var(--sys-purple)',
  Repeat: 'var(--sys-green)',
  'At risk': 'var(--sys-orange)',
  'Do not contact': 'var(--sys-red)',
}

/** What deleting this customer does, for the confirm dialog. */
export function deleteWarning(c: Customer) {
  return [
    `${c.name} and their notes are removed from the CRM.`,
    c.login ? 'Their website login is suspended, so they can no longer sign in or book.' : '',
    'Customers with bookings or quotations can’t be deleted. This can’t be undone.',
  ]
    .filter(Boolean)
    .join(' ')
}

export function phoneKey(value: string) {
  return value.replace(/\D/g, '')
}

/** Same person when the email matches, or the phone matches and both have a number. */
export function samePerson(customer: { email?: string; phone?: string }, row: { readonly [key: string]: unknown }) {
  const email = String(customer.email ?? '').trim().toLowerCase()
  const phone = phoneKey(String(customer.phone ?? ''))
  const rowEmail = String(row.email ?? '').trim().toLowerCase()
  const rowPhone = phoneKey(String(row.phone ?? ''))
  return (!!email && email === rowEmail) || (!!phone && phone === rowPhone)
}

function nextCustomerId(rows: Customer[]) {
  return rows.reduce((max, row) => Math.max(max, row.id), 0) + 1
}

/** Add a customer for each lead that does not already match by email or phone. Existing customers are left as they are. */
export function syncCustomers(customers: Customer[], leads: readonly Rec[]): Customer[] {
  let next = customers
  for (const lead of leads) {
    const name = String(lead.name ?? '').trim()
    const email = String(lead.email ?? '').trim()
    const phone = String(lead.phone ?? '').trim()
    if (!name || (!email && !phoneKey(phone))) continue
    if (next.some((customer) => samePerson(customer, lead))) continue
    const priority = String(lead.priority ?? '')
    next = [
      {
        id: nextCustomerId(next),
        name,
        email,
        phone,
        brand: 'pt',
        accountId: null,
        createdAt: String(lead.createdAt || new Date().toISOString()),
        notes: '',
        priority: (CUSTOMER_PRIORITIES as readonly string[]).includes(priority) ? priority : 'Normal',
        flag: lead.hot ? 'VIP' : '',
      },
      ...next,
    ]
  }
  return next
}

/** Milliseconds from the lead arriving to the first call, email or other touch. */
export function firstResponseMs(lead: Rec, activities: readonly Rec[], events: readonly Rec[]) {
  const created = Date.parse(String(lead.createdAt ?? ''))
  if (!Number.isFinite(created)) return null
  const times = [
    ...activities.filter((row) => row.leadRef === lead.ref || row.lead === lead.name).map((row) => Date.parse(String(row.at ?? ''))),
    ...events
      .filter((row) => row.leadRef === lead.ref && !/created/i.test(String(row.title ?? '')))
      .map((row) => Date.parse(String(row.at ?? ''))),
  ].filter((time) => Number.isFinite(time) && time >= created - 60_000)
  if (!times.length) return null
  return Math.min(...times) - created
}

export function formatWait(ms: number) {
  const mins = Math.max(0, Math.round(ms / 60_000))
  if (mins < 60) return `${mins}m`
  const hours = Math.round(mins / 60)
  if (hours < 48) return `${hours}h`
  return `${Math.round(hours / 24)}d`
}
