import type { Rec, Val } from '../types'

// SEO Control Center: entity shapes and sample data. Every metric here is sample data for the
// demo; nothing is fetched from Search Console, a crawler or a keyword provider.

export type Channel = 'B2C' | 'B2B'
export type PageStatus = 'Draft' | 'Pending review' | 'Changes requested' | 'Approved' | 'Published' | 'Archived'

export const pageStatuses: PageStatus[] = ['Draft', 'Pending review', 'Changes requested', 'Approved', 'Published', 'Archived']
export const pageTypes = ['Home', 'City chauffeur', 'Airport transfer', 'Route transfer', 'Hourly chauffeur', 'Full-day hire', 'Corporate chauffeur', 'Vehicle category', 'Wedding & events', 'B2B partner', 'Blog article']
export const variables = ['city', 'airport', 'country', 'origin', 'destination', 'service_type', 'vehicle_type', 'language', 'brand'] as const
export type Variable = (typeof variables)[number]

// Verified service coverage the generator may draw from (source records)
export const sources = {
  city: ['London', 'Manchester', 'Birmingham', 'Edinburgh', 'Oxford', 'Cambridge', 'Paris'],
  airport: ['Heathrow', 'Gatwick', 'Stansted', 'Luton', 'London City', 'Manchester Airport', 'Charles de Gaulle'],
  route: ['Heathrow → Oxford', 'Heathrow → Cambridge', 'Gatwick → Brighton', 'London → Manchester', 'Stansted → Cambridge', 'London → Bath'],
  vehicle: ['Executive Saloon', 'Luxury Saloon', 'Executive MPV', 'Luxury SUV', 'Minibus'],
}

export const statusColor: Record<string, string> = {
  Draft: 'var(--sys-gray)',
  'Pending review': 'var(--sys-orange)',
  'Changes requested': 'var(--sys-red)',
  Approved: 'var(--sys-teal)',
  Scheduled: 'var(--sys-indigo)',
  Published: 'var(--sys-green)',
  Updated: 'var(--sys-blue)',
  Archived: 'var(--sys-gray)',
}
export const channelColor: Record<Channel, string> = { B2C: 'var(--sys-blue)', B2B: 'var(--sys-purple)' }

const d = (i: number, h = 10) => `2026-${i > 31 ? '11' : '10'}-${String(i > 31 ? i - 31 : i).padStart(2, '0')}T${String(h).padStart(2, '0')}:00`

const domains: Rec[] = [
  { id: 1, brand: 'pt', primary: true, maintenance: 'follow', domainName: 'premiumtransfer.co.uk', domainType: 'Primary', channel: 'B2C', tenant: 'Premium Transfers', country: 'United Kingdom', defaultLanguage: 'en-GB', supportedLanguages: 'en-GB', canonicalHost: 'https://www.premiumtransfer.co.uk', verification: 'Not verified', seoStatus: 'Active', health: 86 },
  { id: 2, brand: 'pc', primary: true, maintenance: 'follow', domainName: 'premiumchauffeur.com', domainType: 'Secondary', channel: 'B2C', tenant: 'PremiumChauffeur', country: 'United Kingdom', defaultLanguage: 'en-GB', supportedLanguages: 'en-GB, fr-FR', canonicalHost: 'https://www.premiumchauffeur.com', verification: 'Not verified', seoStatus: 'Active', health: 78 },
  { id: 3, brand: 'ac', primary: true, maintenance: 'follow', domainName: 'anycar.co.uk', domainType: 'Secondary', channel: 'B2C', tenant: 'AnyCar', country: 'United Kingdom', defaultLanguage: 'en-GB', supportedLanguages: 'en-GB', canonicalHost: 'https://www.anycar.co.uk', verification: 'Not verified', seoStatus: 'Active', health: 71 },
  { id: 4, brand: 'pt', primary: false, maintenance: 'follow', domainName: 'premiumtransfer.fr', domainType: 'Country', channel: 'B2C', tenant: 'Premium Transfers', country: 'France', defaultLanguage: 'fr-FR', supportedLanguages: 'fr-FR, en-GB', canonicalHost: 'https://www.premiumtransfer.fr', verification: 'Not verified', seoStatus: 'Setup', health: 54 },
  { id: 5, brand: 'pt', primary: false, maintenance: 'follow', domainName: 'partners.premiumtransfer.co.uk', domainType: 'Subdomain', channel: 'B2B', tenant: 'Premium Transfers', country: 'United Kingdom', defaultLanguage: 'en-GB', supportedLanguages: 'en-GB', canonicalHost: 'https://partners.premiumtransfer.co.uk', verification: 'Not verified', seoStatus: 'Active', health: 82 },
  { id: 6, brand: 'pt', primary: false, maintenance: 'follow', domainName: 'chauffeur.skylinetravel.example', domainType: 'White-label', channel: 'B2B', tenant: 'Skyline Travel (partner)', country: 'United Kingdom', defaultLanguage: 'en-GB', supportedLanguages: 'en-GB', canonicalHost: 'https://chauffeur.skylinetravel.example', verification: 'Not verified', seoStatus: 'Setup', health: 47 },
]

type P = [string, string, number, Channel, string, string, PageStatus, string, number]
const pageRows: P[] = [
  ['Heathrow Airport Chauffeur Transfers', '/heathrow-airport-transfers', 1, 'B2C', 'Airport transfer', 'heathrow chauffeur', 'Published', 'Index', 92],
  ['Gatwick Airport Transfers', '/gatwick-airport-transfers', 1, 'B2C', 'Airport transfer', 'gatwick airport transfer', 'Published', 'Index', 88],
  ['London City Chauffeur Service', '/london-chauffeur', 1, 'B2C', 'City chauffeur', 'chauffeur london', 'Published', 'Index', 84],
  ['Heathrow to Oxford Transfer', '/heathrow-to-oxford', 1, 'B2C', 'Route transfer', 'heathrow to oxford taxi', 'Pending review', 'Index', 71],
  ['Hourly Chauffeur Hire London', '/hourly-chauffeur-london', 1, 'B2C', 'Hourly chauffeur', 'hourly chauffeur london', 'Draft', 'Index', 58],
  ['Wedding Car Hire with Chauffeur', '/wedding-chauffeur', 2, 'B2C', 'Wedding & events', 'wedding chauffeur', 'Published', 'Index', 80],
  ['Mercedes V-Class with Driver', '/mercedes-v-class-chauffeur', 2, 'B2C', 'Vehicle category', 'v class with driver', 'Changes requested', 'Index', 63],
  ['Corporate Chauffeur Accounts', '/corporate-chauffeur', 2, 'B2C', 'Corporate chauffeur', 'corporate chauffeur service', 'Published', 'Index', 86],
  ['Airport Taxi Manchester', '/manchester-airport-taxi', 3, 'B2C', 'Airport transfer', 'manchester airport taxi', 'Published', 'Index', 74],
  ['Chauffeur Paris CDG', '/chauffeur-aeroport-cdg', 4, 'B2C', 'Airport transfer', 'chauffeur aéroport cdg', 'Draft', 'Noindex', 41],
  ['Become a Chauffeur Partner', '/partner-with-us', 5, 'B2B', 'B2B partner', 'chauffeur partner program', 'Published', 'Index', 83],
  ['White-label Chauffeur Booking', '/white-label-booking', 5, 'B2B', 'B2B partner', 'white label chauffeur booking', 'Approved', 'Index', 77],
  ['Agency Solutions', '/travel-agency-chauffeur', 5, 'B2B', 'B2B partner', 'travel agency chauffeur', 'Pending review', 'Index', 69],
  ['Partner Dashboard', '/dashboard', 5, 'B2B', 'B2B partner', '', 'Published', 'Noindex', 30],
  ['Skyline Travel Chauffeurs', '/', 6, 'B2B', 'Home', 'skyline chauffeur', 'Draft', 'Noindex', 46],
]
const seoPages: Rec[] = pageRows.map(([title, slug, domainId, channel, pageType, kw, status, robots, score], i) => ({
  id: pageRows.length - i,
  title,
  slug,
  domainId,
  channel,
  pageType,
  primaryKeyword: kw,
  secondaryKeywords: '',
  intent: channel === 'B2B' ? 'Commercial' : 'Transactional',
  metaTitle: `${title} | ${domainId === 6 ? 'Skyline Travel' : domainId === 3 ? 'AnyCar' : domainId === 2 ? 'PremiumChauffeur' : 'Premium Transfers'}`,
  metaDescription: kw ? `Book ${kw} with fixed prices, licensed chauffeurs and free flight tracking. Available 24/7 with instant confirmation.` : '',
  h1: title,
  content: '',
  canonical: '',
  robots,
  language: domainId === 4 ? 'fr-FR' : 'en-GB',
  country: domainId === 4 ? 'France' : 'United Kingdom',
  ogTitle: '',
  ogImage: '',
  status,
  score,
  version: status === 'Draft' ? 1 : 3,
  reviewer: status === 'Pending review' || status === 'Changes requested' ? 'Rachel Moore' : '',
  comment: status === 'Changes requested' ? 'Meta description is generic — mention 7-seat capacity and luggage.' : '',
  updatedAt: d(31 - i, 9 + (i % 8)),
}))

const versions: Rec[] = seoPages
  .filter((p) => Number(p.version) > 1)
  .flatMap((p) => [
    { pageId: p.id, version: 1, metaTitle: String(p.title), metaDescription: '', changedBy: 'Demo Admin', changedAt: d(3) },
    { pageId: p.id, version: 2, metaTitle: `${String(p.title)} | Premium Transfers`, metaDescription: 'Fixed-price chauffeur service.', changedBy: 'Rachel Moore', changedAt: d(12) },
  ])
  .map((v, i) => ({ id: i + 1, ...v }) as Rec)

const templates: Rec[] = [
  { id: 1, name: 'Airport transfer', pageType: 'Airport transfer', channel: 'B2C', domainId: 1, slugTemplate: '/{airport}-airport-transfers', titleTemplate: '{airport} Airport Chauffeur Transfers | {brand}', descriptionTemplate: 'Pre-book a {vehicle_type} from {airport} with meet & greet, flight tracking and fixed prices. {brand} chauffeurs are licensed and vetted.', h1Template: '{airport} Airport Transfers', priority: 1, enabled: true },
  { id: 2, name: 'City chauffeur', pageType: 'City chauffeur', channel: 'B2C', domainId: 1, slugTemplate: '/chauffeur-{city}', titleTemplate: 'Chauffeur Service in {city} | {brand}', descriptionTemplate: 'Executive chauffeurs in {city} for business, events and airport runs. Book online with {brand}.', h1Template: 'Chauffeur Service in {city}', priority: 2, enabled: true },
  { id: 3, name: 'Route transfer', pageType: 'Route transfer', channel: 'B2C', domainId: 1, slugTemplate: '/{origin}-to-{destination}', titleTemplate: '{origin} to {destination} Transfer | {brand}', descriptionTemplate: 'Door-to-door {origin} to {destination} transfers in a {vehicle_type}. Fixed fare, no surge pricing.', h1Template: '{origin} to {destination} Chauffeur', priority: 3, enabled: true },
  { id: 4, name: 'Vehicle category', pageType: 'Vehicle category', channel: 'B2C', domainId: 2, slugTemplate: '/{vehicle_type}-with-driver', titleTemplate: '{vehicle_type} with Driver in {city} | {brand}', descriptionTemplate: 'Hire a {vehicle_type} with a professional chauffeur in {city}.', h1Template: '{vehicle_type} with Driver', priority: 4, enabled: true },
  { id: 5, name: 'Partner city page', pageType: 'B2B partner', channel: 'B2B', domainId: 5, slugTemplate: '/partners/{city}', titleTemplate: 'Chauffeur Partner Network in {city} | {brand}', descriptionTemplate: 'Join the {brand} partner network and receive pre-paid chauffeur jobs in {city}.', h1Template: 'Become a Partner in {city}', priority: 5, enabled: false },
]

type K = [string, string, string, number, Channel, number, number, number | null, string]
const kwRows: K[] = [
  ['heathrow chauffeur', 'Transactional', '/heathrow-airport-transfers', 1, 'B2C', 2400, 54, 6, 'Airport'],
  ['heathrow airport transfer', 'Transactional', '/heathrow-airport-transfers', 1, 'B2C', 3600, 61, 9, 'Airport'],
  ['gatwick airport transfer', 'Transactional', '/gatwick-airport-transfers', 1, 'B2C', 2900, 52, 11, 'Airport'],
  ['chauffeur london', 'Commercial', '/london-chauffeur', 1, 'B2C', 4400, 68, 14, 'City'],
  ['london chauffeur service', 'Commercial', '/london-chauffeur', 1, 'B2C', 1900, 63, 17, 'City'],
  ['heathrow to oxford taxi', 'Transactional', '/heathrow-to-oxford', 1, 'B2C', 880, 31, null, 'Route'],
  ['hourly chauffeur london', 'Commercial', '/hourly-chauffeur-london', 1, 'B2C', 320, 28, null, 'Hourly'],
  ['wedding chauffeur', 'Commercial', '/wedding-chauffeur', 2, 'B2C', 1300, 37, 8, 'Events'],
  ['v class with driver', 'Commercial', '/mercedes-v-class-chauffeur', 2, 'B2C', 590, 24, 21, 'Vehicle'],
  ['mercedes v class chauffeur', 'Commercial', '/mercedes-v-class-chauffeur', 2, 'B2C', 480, 26, 19, 'Vehicle'],
  ['manchester airport taxi', 'Transactional', '/manchester-airport-taxi', 3, 'B2C', 5400, 58, 23, 'Airport'],
  ['how early to book heathrow chauffeur', 'Informational', '', 1, 'B2C', 140, 12, null, 'Airport'],
  ['chauffeur partner program', 'Commercial', '/partner-with-us', 5, 'B2B', 210, 22, 4, 'Partner'],
  ['white label chauffeur booking', 'Commercial', '/white-label-booking', 5, 'B2B', 90, 18, 7, 'Partner'],
  ['travel agency chauffeur', 'Commercial', '/travel-agency-chauffeur', 5, 'B2B', 170, 29, null, 'Partner'],
  ['chauffeur london', 'Commercial', '/corporate-chauffeur', 1, 'B2C', 4400, 68, 31, 'City'],
  ['chauffeur aéroport cdg', 'Transactional', '/chauffeur-aeroport-cdg', 4, 'B2C', 720, 41, null, 'Airport'],
]
const keywords: Rec[] = kwRows.map(([keyword, intent, targetPage, domainId, channel, volume, difficulty, position, cluster], i) => ({
  id: kwRows.length - i,
  keyword,
  intent,
  targetPage,
  domainId,
  channel,
  country: domainId === 4 ? 'France' : 'United Kingdom',
  language: domainId === 4 ? 'fr-FR' : 'en-GB',
  priority: volume > 2000 ? 'High' : volume > 400 ? 'Medium' : 'Low',
  volume,
  difficulty,
  position,
  cluster,
  source: 'Sample data',
}))

const competitors: Rec[] = [
  { id: 1, domain: 'blacklane.com', channel: 'B2C', market: 'United Kingdom', focus: 'Airport & city chauffeur', overlap: 38, contentGap: 'Route pages, hourly guides', urlPattern: '/en-gb/cities/{city}', snapshotAt: d(29), source: 'Sample data' },
  { id: 2, domain: 'addisonlee.com', channel: 'B2C', market: 'London', focus: 'Executive cars & couriers', overlap: 44, contentGap: 'Corporate case studies', urlPattern: '/services/{service}', snapshotAt: d(29), source: 'Sample data' },
  { id: 3, domain: 'heathrowchauffeurs.example', channel: 'B2C', market: 'Heathrow', focus: 'Airport transfers', overlap: 52, contentGap: 'Terminal pickup guides', urlPattern: '/terminal-{n}-pickup', snapshotAt: d(27), source: 'Sample data' },
  { id: 4, domain: 'chauffeurnetwork.example', channel: 'B2B', market: 'United Kingdom', focus: 'Partner supply network', overlap: 21, contentGap: 'Partner onboarding FAQ', urlPattern: '/partners/{city}', snapshotAt: d(25), source: 'Sample data' },
]

type O = [string, string, number, Channel, string, string, number, string]
const oppRows: O[] = [
  ['Stansted Airport Transfers', 'Airport transfer', 1, 'B2C', 'Airport covered by 14 drivers, no landing page', 'High', 86, 'Airport record · fleet coverage'],
  ['Heathrow to Cambridge', 'Route transfer', 1, 'B2C', '42 completed bookings on this route in 90 days', 'High', 81, 'Route bookings'],
  ['Luton Airport Transfers', 'Airport transfer', 3, 'B2C', 'Airport covered, AnyCar has no page', 'Medium', 72, 'Airport record'],
  ['Luxury SUV with Driver', 'Vehicle category', 2, 'B2C', '6 SUVs in fleet, no category page', 'Medium', 68, 'Vehicle class'],
  ['Corporate Chauffeur Canary Wharf', 'Corporate chauffeur', 1, 'B2C', '9 corporate accounts in E14', 'Medium', 64, 'Corporate accounts'],
  ['Partner network Manchester', 'B2B partner', 5, 'B2B', 'Coverage gap: jobs declined in Manchester', 'Medium', 61, 'Declined jobs'],
  ['Wedding Chauffeur Oxford', 'Wedding & events', 2, 'B2C', 'Seasonal enquiries from Oxfordshire', 'Low', 48, 'Enquiries'],
  ['Hourly Hire Edinburgh', 'Hourly chauffeur', 1, 'B2C', 'No verified driver coverage yet', 'Low', 22, 'Needs coverage'],
]
const opportunities: Rec[] = oppRows.map(([suggestedPage, pageType, domainId, channel, rationale, priority, score, requires], i) => ({ id: oppRows.length - i, suggestedPage, pageType, domainId, channel, intent: channel === 'B2B' ? 'Commercial' : 'Transactional', rationale, priority, score, requires, status: 'New' }))

type L = [string, string, string, string, boolean, number, number]
const locRows: L[] = [
  ['London', 'City', 'United Kingdom', 'Greater London', true, 9, 92],
  ['Heathrow', 'Airport', 'United Kingdom', 'Greater London', true, 6, 88],
  ['Gatwick', 'Airport', 'United Kingdom', 'West Sussex', true, 3, 74],
  ['Stansted', 'Airport', 'United Kingdom', 'Essex', true, 0, 35],
  ['King’s Cross St Pancras', 'Station', 'United Kingdom', 'Greater London', true, 1, 60],
  ['Canary Wharf', 'Business district', 'United Kingdom', 'Greater London', true, 1, 52],
  ['ExCeL London', 'Convention centre', 'United Kingdom', 'Greater London', true, 0, 28],
  ['The Savoy', 'Hotel', 'United Kingdom', 'Greater London', true, 0, 20],
  ['Manchester', 'City', 'United Kingdom', 'Greater Manchester', true, 2, 66],
  ['Oxford', 'City', 'United Kingdom', 'Oxfordshire', true, 1, 48],
  ['Edinburgh', 'City', 'United Kingdom', 'Scotland', false, 0, 10],
  ['Paris', 'City', 'France', 'Île-de-France', true, 1, 40],
]
const locations: Rec[] = locRows.map(([name, type, country, region, verified, pages, completeness], i) => ({ id: locRows.length - i, name, type, country, region, verified, pages, completeness }))

const links: Rec[] = [
  ['/heathrow-to-oxford', '/heathrow-airport-transfers', 'Heathrow airport transfers', 'Route page has no link to its airport hub'],
  ['/london-chauffeur', '/hourly-chauffeur-london', 'hourly chauffeur hire', 'Related service with low inbound links (1)'],
  ['/corporate-chauffeur', '/london-chauffeur', 'chauffeur service in London', 'Commercial intent match'],
  ['/wedding-chauffeur', '/mercedes-v-class-chauffeur', 'Mercedes V-Class', 'Vehicle commonly booked for weddings'],
  ['/gatwick-airport-transfers', '/heathrow-airport-transfers', 'Heathrow transfers', 'Sibling airport pages'],
  ['/partner-with-us', '/white-label-booking', 'white-label booking', 'B2B funnel step'],
].map(([from, to, anchor, reason], i) => ({ id: i + 1, from, to, anchor, reason, status: 'Suggested' }) as Rec)

type I = [string, number, string, 'Critical' | 'Warning' | 'Notice', string, string]
const issueRows: I[] = [
  ['/heathrow-to-oxford', 1, 'Metadata', 'Warning', 'Meta description is 171 characters', 'Shorten to under 155 characters'],
  ['/hourly-chauffeur-london', 1, 'Content', 'Warning', 'Thin content: 180 words', 'Add pricing, vehicles and FAQs (aim for 600+ words)'],
  ['/chauffeur-aeroport-cdg', 4, 'Indexing', 'Notice', 'Page is noindex while draft', 'Expected — review before publishing'],
  ['/old-fleet', 1, 'HTTP status', 'Critical', 'Returns 404 but has 12 internal links', 'Redirect to /our-fleet or remove links'],
  ['/mercedes-v-class-chauffeur', 2, 'Metadata', 'Warning', 'Duplicate title with /v-class-hire', 'Make titles unique per page'],
  ['/dashboard', 5, 'Indexing', 'Critical', 'Private partner dashboard listed in sitemap', 'Remove from sitemap; keep noindex'],
  ['/manchester-airport-taxi', 3, 'Performance', 'Warning', 'Largest image is 1.8 MB', 'Compress hero image'],
  ['/', 6, 'Canonical', 'Critical', 'Canonical points to a different host', 'Set canonical to chauffeur.skylinetravel.example'],
  ['/wedding-chauffeur', 2, 'Headings', 'Notice', 'Two H1 headings', 'Keep one H1'],
  ['/london-chauffeur', 1, 'Links', 'Notice', 'Broken outbound link to a partner site', 'Update or remove the link'],
  ['/partner-with-us', 5, 'Schema', 'Notice', 'Organization schema missing logo', 'Add logo URL'],
]
const issues: Rec[] = issueRows.map(([pageUrl, domainId, category, severity, description, recommendation], i) => ({ id: issueRows.length - i, pageUrl, domainId, category, severity, description, recommendation, status: 'Open', detectedAt: d(32 - (i % 4)) }))

const canonicals: Rec[] = [
  ['/heathrow-airport-transfers?utm_source=google', '/heathrow-airport-transfers', 1],
  ['/london-chauffeur/', '/london-chauffeur', 1],
  ['/v-class-hire', '/mercedes-v-class-chauffeur', 2],
  ['/', 'https://www.premiumtransfer.co.uk/', 6],
  ['/partner-with-us?ref=footer', '/partner-with-us', 5],
].map(([source, canonical, domainId], i) => ({ id: i + 1, source, canonical, domainId, note: '' }) as Rec)

const schemas: Rec[] = [
  { id: 1, name: 'Organization', type: 'Organization', domainId: 1, json: JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: '{brand}', url: 'https://www.premiumtransfer.co.uk', logo: 'https://www.premiumtransfer.co.uk/logo.png' }, null, 2) },
  { id: 2, name: 'Airport transfer service', type: 'Service', domainId: 1, json: JSON.stringify({ '@context': 'https://schema.org', '@type': 'Service', serviceType: 'Airport transfer', name: '{airport} Airport Transfers', areaServed: '{city}', provider: { '@type': 'Organization', name: '{brand}' } }, null, 2) },
  { id: 3, name: 'Breadcrumbs', type: 'BreadcrumbList', domainId: 1, json: JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.premiumtransfer.co.uk/' }, { '@type': 'ListItem', position: 2, name: 'Airport transfers' }] }, null, 2) },
]

const hreflang: Rec[] = [
  { id: 1, cluster: 'Home', lang: 'en-GB', url: 'https://www.premiumtransfer.co.uk/', returns: 'fr-FR, x-default' },
  { id: 2, cluster: 'Home', lang: 'fr-FR', url: 'https://www.premiumtransfer.fr/', returns: 'en-GB, x-default' },
  { id: 3, cluster: 'Home', lang: 'x-default', url: 'https://www.premiumtransfer.co.uk/', returns: 'en-GB, fr-FR' },
  { id: 4, cluster: 'CDG transfers', lang: 'en-GB', url: 'https://www.premiumchauffeur.com/paris-cdg-transfers', returns: 'fr-FR' },
  { id: 5, cluster: 'CDG transfers', lang: 'fr-FR', url: 'https://www.premiumtransfer.fr/chauffeur-aeroport-cdg', returns: '' },
]

const rules: Rec[] = [
  { id: 1, name: 'Draft metadata for new pages', trigger: 'New page', condition: 'Missing metadata', action: 'Create metadata draft', schedule: 'On event', enabled: true, lastRun: d(33, 8) },
  { id: 2, name: 'Weekly technical audit', trigger: 'Schedule', condition: 'All B2C domains', action: 'Run audit', schedule: 'Mondays 06:00', enabled: true, lastRun: d(33, 6) },
  { id: 3, name: 'Review queue for generated pages', trigger: 'New page', condition: 'Generated by landing factory', action: 'Create approval task', schedule: 'On event', enabled: true, lastRun: d(30, 14) },
  { id: 4, name: 'Sitemap refresh on publish', trigger: 'Page updated', condition: 'Status is Published', action: 'Queue sitemap update', schedule: 'On event', enabled: true, lastRun: d(32, 17) },
  { id: 5, name: 'Alert on traffic decline', trigger: 'Performance decline', condition: 'Clicks down 30% week on week', action: 'Notify user', schedule: 'Daily 07:00', enabled: false, lastRun: '' },
]
const runs: Rec[] = [
  { id: 3, ruleId: 1, ruleName: 'Draft metadata for new pages', result: 'Success', detail: 'Test mode: 1 metadata draft would be created', at: d(33, 8) },
  { id: 2, ruleId: 2, ruleName: 'Weekly technical audit', result: 'Success', detail: 'Test mode: audit of 4 domains simulated', at: d(33, 6) },
  { id: 1, ruleId: 4, ruleName: 'Sitemap refresh on publish', result: 'Retrying', detail: 'Simulated timeout — retry 1 of 3', at: d(32, 17) },
]

const experiments: Rec[] = [
  { id: 1, name: 'Price in Heathrow title', hypothesis: 'Showing “from £65” in the title raises CTR', pages: '/heathrow-airport-transfers', baseline: 'CTR 4.1% (sample)', change: 'Title: “Heathrow Chauffeur from £65 | Premium Transfers”', start: '2026-10-01', end: '2026-10-28', success: 'CTR +0.5pp over 4 weeks', status: 'Completed', conclusion: 'Inconclusive — seasonality overlaps; not a controlled test.' },
  { id: 2, name: 'FAQ block on route pages', hypothesis: 'FAQs improve long-tail impressions', pages: '/heathrow-to-oxford', baseline: '1,240 impressions/wk (sample)', change: 'Add 6 FAQs with FAQPage markup removed', start: '2026-11-04', end: '2026-12-02', success: 'Impressions +15%', status: 'Planned', conclusion: '' },
  { id: 3, name: 'Shorter partner page', hypothesis: 'A shorter form lifts partner sign-ups', pages: '/partner-with-us', baseline: '18 sign-ups/month', change: 'Form reduced to 4 fields', start: '2026-10-15', end: '2026-11-15', success: 'Sign-ups +20%', status: 'Running', conclusion: '' },
]

const activity: Rec[] = [
  { id: 6, who: 'Rachel Moore', what: 'requested changes on Mercedes V-Class with Driver', at: d(33, 9) },
  { id: 5, who: 'Demo Admin', what: 'published Corporate Chauffeur Accounts', at: d(32, 16) },
  { id: 4, who: 'Automation', what: 'queued a sitemap update for premiumtransfer.co.uk (simulated)', at: d(32, 17) },
  { id: 3, who: 'Kevin Doyle', what: 'added 4 keywords to the Airport cluster', at: d(31, 11) },
  { id: 2, who: 'Demo Admin', what: 'generated 3 route drafts from the landing factory', at: d(30, 14) },
  { id: 1, who: 'Anita Sharma', what: 'archived old.premiumtransfer.co.uk', at: d(29, 10) },
]

const robotsVersions: Rec[] = [
  { id: 1, domainId: 1, text: 'User-agent: *\nDisallow: /account/\nDisallow: /booking/\nDisallow: /checkout/\n\nSitemap: https://www.premiumtransfer.co.uk/sitemap.xml', savedBy: 'Demo Admin', savedAt: d(20) },
  { id: 2, domainId: 5, text: 'User-agent: *\nDisallow: /dashboard/\nDisallow: /wallet/\nDisallow: /agents/\n\nSitemap: https://partners.premiumtransfer.co.uk/sitemap.xml', savedBy: 'Demo Admin', savedAt: d(22) },
]

export function seoRecords(): Record<string, Rec[]> {
  return {
    seoDomains: domains,
    seoPages,
    seoVersions: versions,
    seoTemplates: templates,
    seoKeywords: keywords,
    seoCompetitors: competitors,
    seoOpportunities: opportunities,
    seoLocations: locations,
    seoLinks: links,
    seoIssues: issues,
    seoCanonicals: canonicals,
    seoSchemas: schemas,
    seoHreflang: hreflang,
    seoRules: rules,
    seoRuns: runs,
    seoExperiments: experiments,
    seoActivity: activity,
    seoRobots: robotsVersions,
    seoSitemapRuns: [],
    seoAiDrafts: [],
  }
}

export function seoForms(): Record<string, Record<string, Val>> {
  const base = { titleSuffix: ' | {brand}', titleMax: 60, descMax: 155, robotsDefault: 'index, follow', ogImage: 'https://www.premiumtransfer.co.uk/og.jpg', sitemapInclude: true, schemaOrg: true, gaProperty: '' }
  return {
    seoB2C: { ...base, indexGenerated: false, defaultSchema: 'Service' },
    seoB2B: { ...base, titleSuffix: ' | Premium Transfers Partners', robotsDefault: 'index, follow', indexGenerated: false, defaultSchema: 'Organization' },
    seoSettings: { requireApproval: true, approvers: 'Super admin', maxBulkDrafts: 25, minWords: 400, blockThinContent: true, highImpactConfirm: true, aiProvider: 'Mock (no provider)', aiTone: 'Professional', showSampleLabels: true, editorsCanPublish: false, keywordProvider: 'Not connected' },
    seoProviders: { searchConsole: false, ga4: false, bing: false, gscProperty: '', ga4Id: '', bingSite: '' },
  }
}

export const brandOf = (domainId: number) => (domainId === 6 ? 'Skyline Travel' : domainId === 3 ? 'AnyCar' : domainId === 2 ? 'PremiumChauffeur' : 'Premium Transfers')

/** Fill `{variable}` placeholders; anything without a value is reported as missing. */
export function fill(template: string, values: Partial<Record<Variable, string>>) {
  const missing = new Set<string>()
  const unknown = new Set<string>()
  const text = template.replace(/\{([a-z_]+)\}/g, (_, k: string) => {
    if (!(variables as readonly string[]).includes(k)) {
      unknown.add(k)
      return `{${k}}`
    }
    const v = values[k as Variable]
    if (!v) {
      missing.add(k)
      return `{${k}}`
    }
    return v
  })
  return { text, missing: [...missing], unknown: [...unknown] }
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/→/g, ' to ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
