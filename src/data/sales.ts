// Sales & CRM content. Per-brand pipeline counts are the source of truth; every
// other figure (KPIs, funnel, leads by brand) is derived from them so they agree.
import type { BrandId } from './ceo'

type Brand = Exclude<BrandId, 'all'>
type PerBrand = Record<Brand, number>

export const pipelineStages: { key: string; label: string; color: string; byBrand: PerBrand }[] = [
  { key: 'new', label: 'New Leads', color: 'var(--c5)', byBrand: { pt: 420, ac: 486, pc: 342 } },
  { key: 'contacted', label: 'Contacted', color: 'var(--c5)', byBrand: { pt: 310, ac: 352, pc: 250 } },
  { key: 'qualified', label: 'Qualified', color: 'var(--c4)', byBrand: { pt: 214, ac: 246, pc: 182 } },
  { key: 'quote', label: 'Quote Sent', color: 'var(--c1)', byBrand: { pt: 142, ac: 158, pc: 118 } },
  { key: 'negotiation', label: 'Negotiation', color: 'var(--c3)', byBrand: { pt: 106, ac: 118, pc: 96 } },
  { key: 'won', label: 'Won / Booked', color: 'var(--c4)', byBrand: { pt: 96, ac: 102, pc: 88 } },
]

/** Confirmed revenue per brand (sums to £124,650). */
const revenueByBrand: PerBrand = { pt: 41280, ac: 33900, pc: 49470 }

export function stageCount(stageKey: string, brand: BrandId) {
  const s = pipelineStages.find((x) => x.key === stageKey)!
  return brand === 'all' ? s.byBrand.pt + s.byBrand.ac + s.byBrand.pc : s.byBrand[brand]
}

export function salesKpis(brand: BrandId) {
  const leads = stageCount('new', brand)
  const bookings = stageCount('won', brand)
  const revenue = brand === 'all' ? revenueByBrand.pt + revenueByBrand.ac + revenueByBrand.pc : revenueByBrand[brand]
  return [
    { key: 'leads', label: 'Total Leads', value: leads, format: 'num', change: 18, color: 'var(--c5)', icon: 'users', spark: spark(1) },
    { key: 'qualified', label: 'Qualified Leads', value: stageCount('qualified', brand), format: 'num', change: 24, color: 'var(--c2)', icon: 'target', spark: spark(2) },
    { key: 'quotes', label: 'Quotes Sent', value: stageCount('quote', brand), format: 'num', change: 12, color: 'var(--c1)', icon: 'file', spark: spark(3) },
    { key: 'bookings', label: 'Confirmed Bookings', value: bookings, format: 'num', change: 20, color: 'var(--c3)', icon: 'calendar', spark: spark(4) },
    { key: 'conversion', label: 'Conversion Rate', value: (bookings / leads) * 100, format: 'pct', change: 6, color: 'var(--c5)', icon: 'chart', spark: spark(5) },
    { key: 'revenue', label: 'Revenue (Confirmed)', value: revenue, format: 'money', change: 28, color: 'var(--c2)', icon: 'coins', spark: spark(6) },
  ] as const
}

function spark(seed: number) {
  return Array.from({ length: 14 }, (_, i) => Math.round(40 + i * 2.2 + (Math.sin(i * 1.7 + seed) * 0.6 + Math.sin(i * 0.63 + seed * 2) * 0.4) * 6))
}

// ── Daily trend (1–31 Oct), normalised so each series sums to the pipeline totals ──
function wave(n: number, seed: number, growth: number) {
  return Array.from({ length: n }, (_, i) => Math.max(0.2, 1 + growth * i + Math.sin(i * 1.3 + seed) * 0.22 + Math.sin(i * 0.5 + seed * 3) * 0.14))
}
function normalise(weights: number[], total: number) {
  const sum = weights.reduce((s, w) => s + w, 0)
  return weights.map((w) => (w / sum) * total)
}

export const trendSeries = [
  { key: 'new', label: 'Leads', color: 'var(--c5)', weights: wave(31, 1, 0.035) },
  { key: 'qualified', label: 'Qualified', color: 'var(--c4)', weights: wave(31, 2, 0.03) },
  { key: 'quote', label: 'Quotes', color: 'var(--c1)', weights: wave(31, 3, 0.028) },
  { key: 'won', label: 'Bookings', color: 'var(--c3)', weights: wave(31, 4, 0.025) },
] as const

export function dailySeries(brand: BrandId) {
  return trendSeries.map((s) => ({ ...s, values: normalise(s.weights, stageCount(s.key, brand)) }))
}

/** Weekly buckets: 1–7, 8–14, 15–21, 22–28, 29–31 Oct. */
export const weekLabels = ['1–7 Oct', '8–14', '15–21', '22–28', '29–31 Oct']
export function weekly(values: number[]) {
  return [0, 7, 14, 21, 28].map((start) => values.slice(start, start + 7).reduce((s, v) => s + v, 0))
}

export const leadSources = [
  { label: 'Website', pct: 32, icon: 'globe', color: 'var(--c5)' },
  { label: 'WhatsApp', pct: 24, icon: 'whatsapp', color: 'var(--c4)' },
  { label: 'Email', pct: 18, icon: 'mail', color: 'var(--c1)' },
  { label: 'Phone / IVR', pct: 12, icon: 'phone', color: 'var(--c3)' },
  { label: 'Meta Ads', pct: 8, icon: 'meta', color: 'var(--c5)' },
  { label: 'Travel Agents', pct: 4, icon: 'agent', color: 'var(--c6)' },
  { label: 'Corporate', pct: 2, icon: 'building', color: 'var(--c6)' },
]

// ── Leads table ──
export const leadStatuses = ['New', 'Contacted', 'Qualified', 'Quote Sent', 'Negotiation', 'Won', 'Lost'] as const
export type LeadStatus = (typeof leadStatuses)[number]
export const statusColor: Record<LeadStatus, string> = {
  New: 'var(--c5)',
  Contacted: 'var(--c5)',
  Qualified: 'var(--c4)',
  'Quote Sent': 'var(--c1)',
  Negotiation: 'var(--c3)',
  Won: 'var(--c4)',
  Lost: 'var(--c2)',
}

export const sourceNames = ['Website', 'WhatsApp', 'Email', 'Phone / IVR', 'Meta Ads', 'Travel Agent', 'Corporate'] as const
export type LeadSource = (typeof sourceNames)[number]
export const serviceTypes = ['Airport Transfer', 'City to City', 'Hourly Chauffeur', 'Corporate', 'Events & Special'] as const

export const team = [
  { name: 'Alex R.', avatar: 12 },
  { name: 'Maria G.', avatar: 47 },
  { name: 'James T.', avatar: 9 },
  { name: 'Priya K.', avatar: 44 },
  { name: 'Omar A.', avatar: 68 },
]
/** The signed-in user, for "My Leads". */
export const ME = 'Alex R.'

export type Lead = {
  id: number
  date: string // ISO
  name: string
  brand: Brand
  phone: string
  email: string
  source: LeadSource
  service: string
  status: LeadStatus
  assignee: string | null
  nextAction: string
  nextWhen: string
}

export const initialLeads: Lead[] = [
  { id: 1, date: '2026-10-28T10:24', name: 'James Wilson', brand: 'pc', phone: '+44 7700 900123', email: 'james.wilson@corp.com', source: 'Website', service: 'Airport Transfer', status: 'New', assignee: 'Alex R.', nextAction: 'Call today', nextWhen: '10:30 AM' },
  { id: 2, date: '2026-10-28T09:15', name: 'Sarah Khan', brand: 'ac', phone: '+971 50 123 4567', email: 'sarah.khan@email.com', source: 'WhatsApp', service: 'City to City', status: 'Qualified', assignee: 'Maria G.', nextAction: 'Send Quote', nextWhen: '11:00 AM' },
  { id: 3, date: '2026-10-27T18:45', name: 'David Miller', brand: 'pt', phone: '+44 7801 234567', email: 'david.miller@travel.co.uk', source: 'Travel Agent', service: 'Hourly Chauffeur', status: 'Quote Sent', assignee: 'James T.', nextAction: 'Follow Up', nextWhen: '29 Oct' },
  { id: 4, date: '2026-10-27T16:20', name: 'Emirates Travel', brand: 'pc', phone: '+971 4 123 4567', email: 'contact@emiratestravel.ae', source: 'Email', service: 'Corporate', status: 'Negotiation', assignee: 'Priya K.', nextAction: 'Call with team', nextWhen: '2:00 PM' },
  { id: 5, date: '2026-10-27T14:10', name: 'Lisa Brown', brand: 'ac', phone: '+1 202 555 0189', email: 'lisa.brown@gmail.com', source: 'Meta Ads', service: 'Airport Transfer', status: 'Qualified', assignee: 'Omar A.', nextAction: 'Send Quote', nextWhen: '4:00 PM' },
  { id: 6, date: '2026-10-27T11:02', name: 'Hannah Fischer', brand: 'pt', phone: '+49 151 2345 6789', email: 'h.fischer@web.de', source: 'Website', service: 'Airport Transfer', status: 'Contacted', assignee: 'Alex R.', nextAction: 'Qualify needs', nextWhen: '28 Oct' },
  { id: 7, date: '2026-10-26T19:38', name: 'Global Tech Ltd', brand: 'pc', phone: '+44 20 7946 0958', email: 'travel@globaltech.com', source: 'Corporate', service: 'Corporate', status: 'Won', assignee: 'Priya K.', nextAction: 'Onboard account', nextWhen: '30 Oct' },
  { id: 8, date: '2026-10-26T15:12', name: 'Ahmed Al-Sayed', brand: 'ac', phone: '+966 55 123 4567', email: 'ahmed.sayed@mail.sa', source: 'WhatsApp', service: 'City to City', status: 'New', assignee: null, nextAction: 'Assign owner', nextWhen: 'Today' },
  { id: 9, date: '2026-10-26T09:47', name: 'Chloé Martin', brand: 'pc', phone: '+33 6 12 34 56 78', email: 'chloe.martin@orange.fr', source: 'Phone / IVR', service: 'Events & Special', status: 'Quote Sent', assignee: 'Maria G.', nextAction: 'Follow Up', nextWhen: '31 Oct' },
  { id: 10, date: '2026-10-25T17:30', name: 'Tan Wei Ming', brand: 'pt', phone: '+65 9123 4567', email: 'weiming.tan@sg.com', source: 'Meta Ads', service: 'Hourly Chauffeur', status: 'Lost', assignee: 'Omar A.', nextAction: 'Nurture email', nextWhen: '15 Nov' },
  { id: 11, date: '2026-10-25T12:05', name: 'Olivia Harris', brand: 'ac', phone: '+44 7911 123456', email: 'olivia.h@outlook.com', source: 'Email', service: 'Airport Transfer', status: 'New', assignee: null, nextAction: 'Assign owner', nextWhen: 'Today' },
  { id: 12, date: '2026-10-24T08:55', name: 'Sunrise Travel Agency', brand: 'pt', phone: '+44 161 496 0000', email: 'bookings@sunrisetravel.co.uk', source: 'Travel Agent', service: 'Corporate', status: 'Negotiation', assignee: 'Alex R.', nextAction: 'Send contract', nextWhen: '29 Oct' },
]

/** Headline counts for the table tabs (whole CRM, not just the recent rows shown). */
export const leadTabTotals = { all: 1248, mine: 86, unassigned: 124 }
