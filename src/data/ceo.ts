// All dashboard content for the Chauffeur Group CEO view.
// Colors reference CSS palette vars so they adapt to the light / dark theme.

export type BrandId = 'all' | 'pt' | 'ac' | 'pc'

export const brands = [
  { id: 'pt' as const, name: 'PremiumTransfers', site: 'PremiumTransfers.co.uk', tagline: 'London Chauffeur', color: 'var(--brand-pt)', image: '/img/brands/premium-transfers.jpg', revenue: 423580, revenueShare: 34, bookings: 1286, customers: 842, trend: { revenue: 16, bookings: 14, customers: 12 } },
  { id: 'ac' as const, name: 'AnyCar', site: 'AnyCar', tagline: 'Global Economy', color: 'var(--brand-ac)', image: '/img/brands/anycar.jpg', revenue: 356420, revenueShare: 29, bookings: 1184, customers: 1024, trend: { revenue: 18, bookings: 17, customers: 15 } },
  { id: 'pc' as const, name: 'PremiumChauffeur', site: 'PremiumChauffeur.com', tagline: 'Global Luxury', color: 'var(--brand-pc)', image: '/img/brands/premium-chauffeur.jpg', revenue: 468320, revenueShare: 37, bookings: 1816, customers: 980, trend: { revenue: 20, bookings: 18, customers: 10 } },
]

/** Share of group totals per brand — used to scale group figures when a brand is selected. */
export const brandShare: Record<BrandId, number> = { all: 1, pt: 0.34, ac: 0.29, pc: 0.37 }

export const navItems = [
  'CEO Dashboard',
  'CTO Dashboard',
  'Sales & CRM',
  'Operations',
  'Marketing',
  'Support',
  'Procurement',
  'Finance & Accounts',
  'HRMS',
  'Fleet & Chauffeurs',
  'Customers',
  'Reports & Analytics',
  'Affiliates',
  'Projects',
  'Settings',
] as const

export type NavItem = (typeof navItems)[number]

// Deterministic pseudo-random series so the charts look organic but stable.
function series(n: number, base: number, growth: number, wobble: number, seed: number) {
  return Array.from({ length: n }, (_, i) => {
    const noise = Math.sin(i * 1.7 + seed) * 0.6 + Math.sin(i * 0.63 + seed * 2) * 0.4
    return Math.round(base + growth * i + noise * wobble)
  })
}

export const kpis = [
  { key: 'revenue', label: 'Total Revenue', value: 1248320, money: true, change: 18, color: 'var(--c4)', icon: 'coins', spark: series(14, 40, 2.2, 6, 1) },
  { key: 'bookings', label: 'Total Bookings', value: 4286, money: false, change: 15, color: 'var(--c5)', icon: 'calendar', spark: series(14, 40, 2.4, 5, 2) },
  { key: 'customers', label: 'Active Customers', value: 2846, money: false, change: 12, color: 'var(--c1)', icon: 'users', spark: series(14, 40, 2, 6, 3) },
  { key: 'gross', label: 'Gross Profit', value: 412560, money: true, change: 20, color: 'var(--c3)', icon: 'chart', spark: series(14, 40, 2.6, 5, 4) },
  { key: 'net', label: 'Net Profit', value: 186450, money: true, change: 22, color: 'var(--c4)', icon: 'wallet', spark: series(14, 40, 2.3, 6, 5) },
  { key: 'cost', label: 'Operational Cost', value: 226110, money: true, change: 8, color: 'var(--c2)', icon: 'lock', spark: series(14, 40, 1.6, 6, 6) },
] as const

/** Daily revenue (£) and bookings for 1–31 Oct. */
export const trend = {
  revenue: series(31, 58000, 2900, 16000, 7).map((v) => Math.max(v, 40000)),
  bookings: series(31, 92, 2.2, 10, 8),
}

export const mapPins = [
  { label: 'UK', value: 1286, coords: [-2, 53] as [number, number], color: 'var(--c5)', side: 'left' as const },
  { label: 'Europe', value: 862, coords: [24, 55] as [number, number], color: 'var(--c1)' },
  { label: 'Middle East', value: 648, coords: [54, 24] as [number, number], color: 'var(--c3)', side: 'below' as const },
  { label: 'Americas', value: 320, coords: [-100, 40] as [number, number], color: 'var(--c4)', side: 'left' as const },
  { label: 'Asia', value: 592, coords: [102, 30] as [number, number], color: 'var(--c4)' },
  { label: 'Africa', value: 418, coords: [12, -6] as [number, number], color: 'var(--c2)', side: 'left' as const },
]

export const serviceTypes = [
  { label: 'Airport Transfers', value: 1842, pct: 43, icon: 'plane', color: 'var(--c5)' },
  { label: 'City Transfers', value: 846, pct: 20, icon: 'car', color: 'var(--c1)' },
  { label: 'Hourly Chauffeur', value: 728, pct: 17, icon: 'clock', color: 'var(--c3)' },
  { label: 'Corporate Travel', value: 428, pct: 10, icon: 'building', color: 'var(--c4)' },
  { label: 'Events & Special', value: 238, pct: 6, icon: 'party', color: 'var(--c2)' },
  { label: 'Others', value: 204, pct: 4, icon: 'more', color: 'var(--c6)' },
]

export const markets = [
  { country: 'UK', flag: 'gb', value: 1286, pct: 30, color: 'var(--c5)' },
  { country: 'UAE', flag: 'ae', value: 612, pct: 14, color: 'var(--c1)' },
  { country: 'USA', flag: 'us', value: 428, pct: 10, color: 'var(--c3)' },
  { country: 'France', flag: 'fr', value: 316, pct: 7, color: 'var(--c5)' },
  { country: 'Saudi Arabia', flag: 'sa', value: 298, pct: 7, color: 'var(--c4)' },
  { country: 'Germany', flag: 'de', value: 264, pct: 6, color: 'var(--c3)' },
  { country: 'Singapore', flag: 'sg', value: 210, pct: 5, color: 'var(--c2)' },
  { country: 'Other', flag: '', value: 872, pct: 21, color: 'var(--c6)' },
]

export type DeptTile = { name: string; icon: string; color: string; value: string; unit: string; change: number }

export const departmentTabs = ['Key Departments', 'Team Performance', 'Cost Overview'] as const

export const departments: Record<(typeof departmentTabs)[number], DeptTile[]> = {
  'Key Departments': [
    { name: 'Sales & CRM', icon: 'user', color: 'var(--c5)', value: '2,846', unit: 'Leads', change: 15 },
    { name: 'Operations', icon: 'home', color: 'var(--c3)', value: '4,286', unit: 'Bookings', change: 12 },
    { name: 'Marketing', icon: 'chart', color: 'var(--c1)', value: '1,842', unit: 'Marketing Leads', change: 22 },
    { name: 'Support', icon: 'clock', color: 'var(--c2)', value: '247', unit: 'Open Tickets', change: -12 },
    { name: 'Procurement', icon: 'box', color: 'var(--c3)', value: '124', unit: 'Active Suppliers', change: 8 },
    { name: 'Finance & Accounts', icon: 'wallet', color: 'var(--c5)', value: '£226,110', unit: 'Total Expenses', change: 8 },
    { name: 'HRMS', icon: 'users', color: 'var(--c4)', value: '48', unit: 'Employees', change: 4 },
    { name: 'Affiliates', icon: 'handshake', color: 'var(--c1)', value: '186', unit: 'Active Partners', change: 20 },
  ],
  'Team Performance': [
    { name: 'Sales & CRM', icon: 'user', color: 'var(--c5)', value: '92%', unit: 'Target hit', change: 6 },
    { name: 'Operations', icon: 'home', color: 'var(--c3)', value: '97%', unit: 'On-time rides', change: 2 },
    { name: 'Marketing', icon: 'chart', color: 'var(--c1)', value: '4.8x', unit: 'ROAS', change: 11 },
    { name: 'Support', icon: 'clock', color: 'var(--c2)', value: '18m', unit: 'Avg. response', change: -9 },
    { name: 'Procurement', icon: 'box', color: 'var(--c3)', value: '88%', unit: 'SLA met', change: 3 },
    { name: 'Finance & Accounts', icon: 'wallet', color: 'var(--c5)', value: '3d', unit: 'Month close', change: 25 },
    { name: 'HRMS', icon: 'users', color: 'var(--c4)', value: '94%', unit: 'Retention', change: 1 },
    { name: 'Affiliates', icon: 'handshake', color: 'var(--c1)', value: '4.7★', unit: 'Partner rating', change: 2 },
  ],
  'Cost Overview': [
    { name: 'Sales & CRM', icon: 'user', color: 'var(--c5)', value: '£28,400', unit: 'This month', change: 4 },
    { name: 'Operations', icon: 'home', color: 'var(--c3)', value: '£96,250', unit: 'This month', change: 9 },
    { name: 'Marketing', icon: 'chart', color: 'var(--c1)', value: '£31,800', unit: 'This month', change: 14 },
    { name: 'Support', icon: 'clock', color: 'var(--c2)', value: '£12,600', unit: 'This month', change: -3 },
    { name: 'Procurement', icon: 'box', color: 'var(--c3)', value: '£18,940', unit: 'This month', change: 6 },
    { name: 'Finance & Accounts', icon: 'wallet', color: 'var(--c5)', value: '£9,720', unit: 'This month', change: 2 },
    { name: 'HRMS', icon: 'users', color: 'var(--c4)', value: '£21,300', unit: 'This month', change: 5 },
    { name: 'Affiliates', icon: 'handshake', color: 'var(--c1)', value: '£7,100', unit: 'Commissions', change: 12 },
  ],
}

export const activities = [
  { title: 'New corporate client onboarded - GlobalTech Ltd', dept: 'Sales', time: '2 hours ago', icon: 'plane', color: 'var(--c5)' },
  { title: 'Supplier contract renewed - Elite Chauffeur UK', dept: 'Procurement', time: '4 hours ago', icon: 'refresh', color: 'var(--c4)' },
  { title: 'Refund processed - Booking PC-12847', dept: 'Support', time: '5 hours ago', icon: 'refund', color: 'var(--c2)' },
  { title: 'October payroll approved', dept: 'HRMS', time: '6 hours ago', icon: 'payroll', color: 'var(--c3)' },
  { title: 'New Meta campaign launched - Airport Transfers', dept: 'Marketing', time: '8 hours ago', icon: 'megaphone', color: 'var(--c1)' },
  { title: 'Vehicle added to fleet - Mercedes S-Class', dept: 'Operations', time: '10 hours ago', icon: 'car', color: 'var(--c1)' },
  { title: 'Monthly financial report generated', dept: 'Finance', time: '12 hours ago', icon: 'file', color: 'var(--c3)' },
]

export const events = [
  { day: '28', month: 'OCT', title: 'Dubai Travel Expo', titleSuffix: ' - Supplier Meeting', dept: 'Business Development', place: 'Dubai, UAE', icon: 'plane', color: 'var(--c2)' },
  { day: '30', month: 'OCT', title: 'Quarterly Strategy Review', dept: 'Management', place: 'Online Meeting', icon: 'calendar', color: 'var(--c2)' },
  { day: '02', month: 'NOV', title: 'New Vehicle Delivery (S-Class)', dept: 'Operations', place: '', icon: 'car', color: 'var(--c5)' },
  { day: '05', month: 'NOV', title: 'Marketing Campaign Review', dept: 'Marketing', place: 'Online Meeting', icon: 'building', color: 'var(--c5)' },
  { day: '10', month: 'NOV', title: 'Supplier Performance Review', dept: 'Procurement', place: '', icon: 'users', color: 'var(--c3)' },
]

export const money = (n: number) => '£' + Math.round(n).toLocaleString('en-GB')
export const num = (n: number) => Math.round(n).toLocaleString('en-GB')
export const compactMoney = (n: number) =>
  n >= 1_000_000 ? `£${(Math.floor(n / 10_000) / 100).toFixed(2)}M` : n >= 1000 ? `£${Math.round(n / 1000)}K` : money(n)
