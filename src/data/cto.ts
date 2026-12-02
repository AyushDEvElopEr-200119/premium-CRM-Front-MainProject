// CTO / IT Director view — applications, infrastructure, security, integrations and IT costs.
// Sample figures; replace with live monitoring data. Colors reference palette vars.

import type { BrandId } from './ceo'

export type AppStatus = 'Online' | 'Degraded' | 'Down'
export type Env = 'Production' | 'Staging'

/** `brand: 'all'` = a shared group system (CRM, HRMS…). */
export const applications: { name: string; brand: BrandId; icon: string; env: Env; status: AppStatus; uptime: number; responseMs: number }[] = [
  { name: 'PremiumTransfers.co.uk', brand: 'pt', icon: '', env: 'Production', status: 'Online', uptime: 99.98, responseMs: 420 },
  { name: 'PremiumChauffeur.com', brand: 'pc', icon: '', env: 'Production', status: 'Online', uptime: 99.95, responseMs: 510 },
  { name: 'AnyCar', brand: 'ac', icon: '', env: 'Production', status: 'Online', uptime: 99.92, responseMs: 480 },
  { name: 'CRM (Group)', brand: 'all', icon: 'crm', env: 'Production', status: 'Online', uptime: 99.9, responseMs: 360 },
  { name: 'HRMS', brand: 'all', icon: 'hrms', env: 'Production', status: 'Online', uptime: 99.95, responseMs: 520 },
  { name: 'Marketing Suite', brand: 'all', icon: 'marketing', env: 'Staging', status: 'Online', uptime: 99.8, responseMs: 650 },
  { name: 'Support System', brand: 'all', icon: 'support', env: 'Production', status: 'Degraded', uptime: 99.6, responseMs: 1200 },
  { name: 'Affiliate Portal', brand: 'all', icon: 'affiliate', env: 'Staging', status: 'Online', uptime: 99.88, responseMs: 590 },
]

export const serverMetrics = ['CPU', 'Memory', 'Disk', 'Network'] as const
export type ServerMetric = (typeof serverMetrics)[number]

export const servers: { name: string; load: Record<ServerMetric, number> }[] = [
  { name: 'AWS · Production (Primary)', load: { CPU: 34, Memory: 62, Disk: 48, Network: 41 } },
  { name: 'AWS · Staging', load: { CPU: 22, Memory: 41, Disk: 36, Network: 18 } },
  { name: 'Database Server (RDS)', load: { CPU: 48, Memory: 71, Disk: 62, Network: 37 } },
  { name: 'Application Servers', load: { CPU: 28, Memory: 55, Disk: 44, Network: 52 } },
  { name: 'CI/CD Server', load: { CPU: 18, Memory: 36, Disk: 28, Network: 12 } },
  { name: 'Monitoring Server', load: { CPU: 12, Memory: 49, Disk: 18, Network: 9 } },
]

/** 30-day uptime per brand site, plus daily group uptime for the bar chart. */
export const brandUptime: { brand: Exclude<BrandId, 'all'>; uptime: number; downtimeMins: number }[] = [
  { brand: 'pt', uptime: 99.98, downtimeMins: 2 },
  { brand: 'ac', uptime: 99.92, downtimeMins: 33 },
  { brand: 'pc', uptime: 99.95, downtimeMins: 11 },
]
export const dailyUptime = Array.from({ length: 31 }, (_, i) => {
  // a few days with incidents, the rest at or near 100%
  const dips: Record<number, number> = { 4: 99.2, 11: 98.6, 17: 99.5, 23: 97.9, 27: 99.4 }
  return dips[i] ?? 100 - (Math.abs(Math.sin(i * 2.3)) < 0.2 ? 0.05 : 0)
})

/** Minutes of downtime per brand site per day (index 0 = 1 Oct); totals match `brandUptime`. */
export const brandDowntime: Record<Exclude<BrandId, 'all'>, number[]> = {
  pt: Array.from({ length: 31 }, (_, i) => (i === 11 ? 2 : 0)),
  ac: Array.from({ length: 31 }, (_, i) => ({ 4: 12, 23: 15, 27: 6 })[i] ?? 0),
  pc: Array.from({ length: 31 }, (_, i) => ({ 11: 8, 17: 3 })[i] ?? 0),
}

/** Group p95 response time (ms) per day — spikes line up with the incident days. */
export const dailyLatency = Array.from({ length: 31 }, (_, i) => {
  const spikes: Record<number, number> = { 4: 820, 11: 760, 23: 1120, 27: 690, 30: 640 }
  return spikes[i] ?? Math.round(520 + Math.sin(i * 0.9) * 40 + Math.sin(i * 2.1) * 18)
})

export type ApiCategory = 'Flights' | 'Hotels' | 'Transfers' | 'Payment' | 'Others'
export type ApiStatus = 'Active' | 'Degraded' | 'Inactive'
export const apiCategories: ApiCategory[] = ['Flights', 'Hotels', 'Transfers', 'Payment', 'Others']

type ApiRow = [name: string, type: ApiCategory, status: ApiStatus, success: number, ms: number, checked: string]
export const integrations = (
  [
    ['Amadeus (GDS)', 'Flights', 'Active', 99.8, 620, '2 mins ago'],
    ['Travelport (GDS)', 'Flights', 'Active', 99.6, 710, '3 mins ago'],
    ['Sabre', 'Flights', 'Active', 99.5, 680, '2 mins ago'],
    ['Duffel', 'Flights', 'Active', 99.7, 540, '1 min ago'],
    ['FlightAware', 'Flights', 'Active', 99.9, 310, '1 min ago'],
    ['Aviationstack', 'Flights', 'Active', 99.4, 450, '4 mins ago'],
    ['Kiwi Tequila', 'Flights', 'Inactive', 0, 0, '2 days ago'],
    ['OAG Schedules', 'Flights', 'Active', 99.6, 590, '5 mins ago'],
    ['Hotelbeds', 'Hotels', 'Active', 99.7, 580, '1 min ago'],
    ['Webbeds', 'Hotels', 'Degraded', 97.2, 1800, '5 mins ago'],
    ['Ratehawk', 'Hotels', 'Active', 99.5, 690, '2 mins ago'],
    ['Expedia Rapid', 'Hotels', 'Active', 99.6, 640, '3 mins ago'],
    ['Booking.com Affiliate', 'Hotels', 'Active', 99.4, 720, '4 mins ago'],
    ['TBO Holidays', 'Hotels', 'Active', 99.1, 810, '3 mins ago'],
    ['Stuba', 'Hotels', 'Inactive', 0, 0, '6 days ago'],
    ['Mozio', 'Transfers', 'Active', 99.7, 430, '1 min ago'],
    ['Jayride', 'Transfers', 'Active', 99.5, 520, '2 mins ago'],
    ['Hoppa', 'Transfers', 'Active', 99.3, 610, '3 mins ago'],
    ['Suntransfers', 'Transfers', 'Degraded', 96.8, 1450, '6 mins ago'],
    ['Blacklane Partner', 'Transfers', 'Active', 99.6, 480, '2 mins ago'],
    ['Stripe', 'Payment', 'Active', 99.9, 420, '2 mins ago'],
    ['PayPal', 'Payment', 'Active', 99.6, 560, '3 mins ago'],
    ['Adyen', 'Payment', 'Active', 99.8, 390, '1 min ago'],
    ['Checkout.com', 'Payment', 'Active', 99.7, 410, '2 mins ago'],
    ['GetYourGuide', 'Others', 'Active', 99.9, 490, '1 min ago'],
    ['Google Maps Platform', 'Others', 'Active', 99.99, 180, '1 min ago'],
    ['Twilio SMS', 'Others', 'Active', 99.8, 260, '2 mins ago'],
    ['SendGrid', 'Others', 'Active', 99.7, 300, '2 mins ago'],
  ] satisfies ApiRow[]
).map(([name, type, status, success, ms, checked]) => ({ name, type, status, success, ms, checked }))

export type CheckState = 'ok' | 'warn'
export const security: { label: string; icon: string; state: CheckState; badge: string; note: string }[] = [
  { label: 'Firewall (AWS)', icon: 'firewall', state: 'ok', badge: 'Protected', note: 'No threats' },
  { label: 'DDoS Protection (Cloudflare)', icon: 'ddos', state: 'ok', badge: 'Active', note: '0 attacks' },
  { label: 'SSL Certificates', icon: 'ssl', state: 'ok', badge: 'Valid', note: 'All domains secured' },
  { label: 'Vulnerability Scan', icon: 'scan', state: 'warn', badge: 'No critical', note: '2 medium · 8 low' },
  { label: 'Web Application Firewall', icon: 'waf', state: 'ok', badge: 'Enabled', note: 'All applications' },
  { label: 'Backup Status', icon: 'backup', state: 'ok', badge: 'Healthy', note: 'Last backup 2 hrs ago' },
  { label: 'GDPR / Data Compliance', icon: 'gdpr', state: 'ok', badge: 'Compliant', note: 'On track' },
  { label: 'Access Control', icon: 'access', state: 'ok', badge: 'Secure', note: 'No unusual activity' },
  { label: 'Audit Logs', icon: 'audit', state: 'ok', badge: 'Enabled', note: 'All admin actions tracked' },
  { label: 'Disaster Recovery', icon: 'dr', state: 'ok', badge: 'Ready', note: 'RTO 1 hr · RPO 15 min' },
]

/** `renews: null` = auto-pay, billed monthly. */
export const subscriptions: { service: string; provider: string; renews: string | null; cost: number }[] = [
  { service: 'AWS Cloud Hosting', provider: 'AWS', renews: '2026-11-15', cost: 4320 },
  { service: 'Cloudflare (CDN)', provider: 'Cloudflare', renews: '2026-11-02', cost: 380 },
  { service: 'Google Workspace', provider: 'Google', renews: '2026-12-10', cost: 620 },
  { service: 'Figma (Design)', provider: 'Figma', renews: '2026-11-05', cost: 180 },
  { service: 'Intercom (Chat)', provider: 'Intercom', renews: '2026-12-18', cost: 410 },
  { service: 'Meta Ads', provider: 'Meta', renews: null, cost: 0 },
  { service: 'Google Ads', provider: 'Google', renews: null, cost: 0 },
  { service: 'SendGrid (Email)', provider: 'Twilio', renews: '2026-11-22', cost: 90 },
  { service: 'Datadog (Monitoring)', provider: 'Datadog', renews: '2026-11-12', cost: 540 },
  { service: 'JetBrains (Development)', provider: 'JetBrains', renews: '2027-01-05', cost: 260 },
]
export const TODAY = new Date('2026-10-31')
export const DUE_SOON_DAYS = 14

export const costCategories = [
  { key: 'hosting', label: 'Hosting (AWS)', short: 'Hosting', color: 'var(--c5)' },
  { key: 'api', label: 'API & Integrations', short: 'APIs', color: 'var(--c2)' },
  { key: 'software', label: 'Software & Licences', short: 'Software', color: 'var(--c3)' },
  { key: 'security', label: 'Security (Cloudflare, tools)', short: 'Security', color: 'var(--c1)' },
  { key: 'others', label: 'Others', short: 'Others', color: 'var(--c6)' },
] as const
export type CostKey = (typeof costCategories)[number]['key']

export const itCosts: { month: string; values: Record<CostKey, number> }[] = [
  { month: 'May', values: { hosting: 3980, api: 2410, software: 1940, security: 1280, others: 1520 } },
  { month: 'Jun', values: { hosting: 4120, api: 2560, software: 1990, security: 1310, others: 1640 } },
  { month: 'Jul', values: { hosting: 4050, api: 2490, software: 2020, security: 1350, others: 1580 } },
  { month: 'Aug', values: { hosting: 4410, api: 2780, software: 2080, security: 1390, others: 1900 } },
  { month: 'Sep', values: { hosting: 4690, api: 3120, software: 2150, security: 1480, others: 2100 } },
  { month: 'Oct', values: { hosting: 4320, api: 2850, software: 2110, security: 1450, others: 1730 } },
]
/** Monthly IT budget (£). */
export const itBudget = 14000
export const monthTotal = (i: number) => Object.values(itCosts[i].values).reduce((s, v) => s + v, 0)

export type LogLevel = 'INFO' | 'WARN' | 'ERROR'
export const logs: { time: string; level: LogLevel; service: string; message: string }[] = [
  { time: '10:24', level: 'INFO', service: 'API · Hotelbeds', message: 'API response 200 OK' },
  { time: '09:18', level: 'WARN', service: 'Support System', message: 'Response time > 2s' },
  { time: '08:45', level: 'INFO', service: 'Backup', message: 'Daily backup completed' },
  { time: '06:12', level: 'ERROR', service: 'Webbeds API', message: 'Timeout error (retry successful)' },
  { time: '02:30', level: 'INFO', service: 'SSL', message: 'Certificate renewed' },
  { time: '01:04', level: 'INFO', service: 'Deployment', message: 'CRM staging deploy successful' },
  { time: '00:12', level: 'WARN', service: 'Server CPU', message: 'CPU usage > 80% (5 mins)' },
]

export type Incident = { title: string; kind: 'Incident' | 'Maintenance'; state: string; detail: string; at: string }
export const incidents: Incident[] = [
  { title: 'Webbeds API slowness', kind: 'Incident', state: 'Investigating', detail: 'Since 09:10 · Affecting hotel search', at: '2026-10-31T09:10' },
  { title: 'Database maintenance', kind: 'Maintenance', state: 'Scheduled', detail: '01 Nov 2026, 23:00 – 02:00 (3 hrs)', at: '2026-11-01T23:00' },
  { title: 'Support system upgrade', kind: 'Maintenance', state: 'Scheduled', detail: '02 Nov 2026, 01:00 – 03:00 (2 hrs)', at: '2026-11-02T01:00' },
]

export const ctoKpis = {
  health: { label: 'Excellent', uptime: 98.7 },
  apps: { total: 12, production: 3, staging: 4, other: 5 },
  servers: { total: 18, aws: 12, other: 6 },
  security: { critical: 0, medium: 2 },
}
