import type { Val } from './types'

export const DASH_GROUPS = ['Operational', 'CEO', 'Sales', 'CTO', 'SEO'] as const
export type DashGroup = (typeof DASH_GROUPS)[number]

/** `sample`: shows example figures until a data source is connected; the dashboard marks it. */
export type DashWidget = { id: string; group: DashGroup; label: string; detail: string; sample?: boolean }

/** The analytics a role can be given. Super admin always receives every one. */
export const DASH_WIDGETS: DashWidget[] = [
  { id: 'op-today', group: 'Operational', label: 'Today’s numbers', detail: 'Jobs today, upcoming bookings, revenue, enquiries and complaints' },
  { id: 'op-bookings', group: 'Operational', label: 'Bookings by day', detail: 'Last week and the week ahead' },
  { id: 'op-enquiries', group: 'Operational', label: 'New enquiries', detail: 'Enquiry forms waiting for a reply' },
  { id: 'op-pickups', group: 'Operational', label: 'Next pickups', detail: 'Open jobs, soonest first' },
  { id: 'op-attention', group: 'Operational', label: 'Needs attention', detail: 'Unassigned jobs, documents, complaints, drafts, invoices and WhatsApp' },
  { id: 'ceo-kpis', group: 'CEO', label: 'Business KPIs', detail: 'Revenue, bookings, customers, average fare and cancellations this month, against last month' },
  { id: 'ceo-revenue', group: 'CEO', label: 'Revenue', detail: 'Revenue by day over the last 30 days' },
  { id: 'ceo-brands', group: 'CEO', label: 'Brand share', detail: 'How revenue splits across the brands' },
  { id: 'ceo-carousel', group: 'CEO', label: 'Brands', detail: 'Revenue, bookings and customers for each brand this month' },
  { id: 'ceo-services', group: 'CEO', label: 'Services', detail: 'Airport, hourly and point-to-point mix' },
  { id: 'ceo-markets', group: 'CEO', label: 'Markets', detail: 'Airports and areas with the most pickups' },
  { id: 'ceo-upnext', group: 'CEO', label: 'Next 7 days', detail: 'Bookings and revenue already booked for the week ahead' },
  { id: 'ceo-map', group: 'CEO', label: 'Bookings map', detail: 'Where the journeys are', sample: true },
  { id: 'ceo-departments', group: 'CEO', label: 'Departments', detail: 'How each team is performing', sample: true },
  { id: 'ceo-alerts', group: 'CEO', label: 'Group activity', detail: 'Recent activity across the brands', sample: true },
  { id: 'sales-kpis', group: 'Sales', label: 'Sales numbers', detail: 'Open leads, new this week, won this month and quote conversion' },
  { id: 'sales-pipeline', group: 'Sales', label: 'Lead pipeline', detail: 'Open leads and their value at each stage' },
  { id: 'sales-quotes', group: 'Sales', label: 'Quotations', detail: 'Quotations by status and the value accepted' },
  { id: 'sales-sources', group: 'Sales', label: 'Lead sources', detail: 'Where the last 30 days of leads came from' },
  { id: 'cto-status', group: 'CTO', label: 'System status', detail: 'Live check of the API, databases and cache' },
  { id: 'cto-services', group: 'CTO', label: 'Service tiles', detail: 'Each product and whether it is up', sample: true },
  { id: 'cto-kpis', group: 'CTO', label: 'Technology KPIs', detail: 'Health, apps, servers and security', sample: true },
  { id: 'cto-servers', group: 'CTO', label: 'Server load', detail: 'CPU, memory and traffic', sample: true },
  { id: 'cto-spend', group: 'CTO', label: 'Technology spend', detail: 'What the platforms cost this month', sample: true },
  { id: 'cto-activity', group: 'CTO', label: 'Activity', detail: 'Recent technical events', sample: true },
  { id: 'cto-integrations', group: 'CTO', label: 'Integrations', detail: 'Connected systems and their status', sample: true },
  { id: 'cto-security', group: 'CTO', label: 'Security', detail: 'Posture and open risks', sample: true },
  { id: 'cto-renewals', group: 'CTO', label: 'Renewals', detail: 'Subscriptions coming up for renewal', sample: true },
  { id: 'seo-summary', group: 'SEO', label: 'SEO numbers', detail: 'Domains, pages, open issues and pages waiting for review' },
  { id: 'seo-health', group: 'SEO', label: 'Domain health', detail: 'Checklist score for each domain' },
  { id: 'seo-issues', group: 'SEO', label: 'Technical issues', detail: 'Open issues, critical first' },
  { id: 'seo-keywords', group: 'SEO', label: 'Keywords', detail: 'Tracked keywords and the ones with no page yet' },
  { id: 'seo-pages', group: 'SEO', label: 'Pages by status', detail: 'Draft, review, approved and published' },
  { id: 'seo-opportunities', group: 'SEO', label: 'Opportunities', detail: 'Suggested pages that do not exist yet' },
]

const KNOWN = new Set(DASH_WIDGETS.map((item) => item.id))
const OPERATIONAL = DASH_WIDGETS.filter((item) => item.group === 'Operational').map((item) => item.id)

const ids = (group: DashGroup) => DASH_WIDGETS.filter((item) => item.group === group).map((item) => item.id)

/** What a role sees until Dashboard setup saves a choice for it. Roles named after a job get that job's view. */
const DEFAULTS: Record<string, string[]> = {
  CEO: ['op-today', ...ids('CEO'), 'sales-kpis', 'sales-pipeline'],
  CTO: ['op-today', ...ids('CTO'), ...ids('SEO')],
  Sales: ['op-enquiries', ...ids('Sales')],
  Marketing: ['op-enquiries', 'sales-sources', ...ids('SEO')],
  SEO: ids('SEO'),
  Dispatcher: OPERATIONAL,
  Accounts: ['op-today', 'op-attention', 'ceo-revenue', 'ceo-kpis', 'ceo-markets'],
  Viewer: ['op-today', 'op-bookings', 'ceo-revenue'],
}

export function widgetsFor(map: Record<string, Val> | undefined, role: string | undefined) {
  if (!role || role === 'Super admin' || role === 'Admin') return DASH_WIDGETS.map((item) => item.id)
  const saved = map?.[role]
  if (typeof saved === 'string') return saved.split('\n').map((id) => id.trim()).filter((id) => KNOWN.has(id))
  if (DEFAULTS[role]) return DEFAULTS[role]
  // "Sales manager", "SEO Manager", "Group CEO": the first job word in the name decides
  const words = role.toLowerCase().split(/[^a-z]+/)
  const job = Object.keys(DEFAULTS).find((name) => words.includes(name.toLowerCase()))
  return job ? DEFAULTS[job] : OPERATIONAL
}

export const isSample = (id: string) => DASH_WIDGETS.some((item) => item.id === id && item.sample)

export function widgetsIn(group: DashGroup) {
  return DASH_WIDGETS.filter((item) => item.group === group)
}
