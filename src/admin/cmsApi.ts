import { apiSend } from './authApi'
import type { Brand, Rec, Val } from './types'

// Website content and SEO per brand. Each brand's rows live in its own PostgreSQL database
// on the Premium API (the `cms` schema of premium_transfer, premium_anycar, premium_chauffeur).

export const BRANDS: Brand[] = ['pt', 'ac', 'pc']

/** Which business database holds each brand's content. */
export const BRAND_TIER: Record<Brand, 'TRANSFER' | 'ANY_CAR' | 'CHAUFFEUR'> = {
  pt: 'TRANSFER',
  ac: 'ANY_CAR',
  pc: 'CHAUFFEUR',
}

export const BRAND_LABEL: Record<Brand, string> = { pt: 'Premium Transfers', ac: 'AnyCar', pc: 'PremiumChauffeur' }

/** Website (WebCMS, Links) collections kept per brand. Every `seo…` collection is per brand too. */
const CMS_COLLECTIONS = new Set(['cmsPages', 'blogs', 'categories', 'menus', 'redirects', 'links', 'mapPlaces', 'weddingCars', 'weddingExtras', 'tours'])
/** Settings forms kept per brand. */
const CMS_FORMS = new Set(['bookingRules', 'hireRules', 'weddingRules', 'headerFooter', 'sitemap', 'seoB2C', 'seoB2B', 'seoSettings', 'seoProviders', 'siteTheme', 'siteSettings', 'currencies', 'languages', 'maintenance', 'mail', 'mailTemplates', 'maps', 'payments', 'whatsapp', 'sms'])

export const isBrandCollection = (coll: string) => CMS_COLLECTIONS.has(coll) || /^seo[A-Z]/.test(coll)
export const isBrandForm = (key: string) => CMS_FORMS.has(key)

/** Where one brand's copy of a settings form is kept in `data.forms`. */
export const brandFormKey = (key: string, brand: Brand) => `${key}@${brand}`

export const isBrand = (value: unknown): value is Brand => value === 'pt' || value === 'ac' || value === 'pc'

export type BrandContent = { records: Record<string, Rec[]>; settings: Record<string, Record<string, Val>> }

const base = (brand: Brand) => `/api/v1/cms/${BRAND_TIER[brand]}`

/** The highest row id per collection across every brand, so a new row gets an id no brand uses. */
export async function loadLastIds(): Promise<Record<string, number>> {
  const body = await apiSend<Record<string, number>>('/api/v1/cms/ids')
  return body && typeof body === 'object' ? body : {}
}

export async function loadBrandContent(brand: Brand): Promise<BrandContent> {
  const body = await apiSend<{ records?: Record<string, Rec[]>; settings?: Record<string, Record<string, Val>> }>(base(brand))
  const records: Record<string, Rec[]> = {}
  for (const [coll, rows] of Object.entries(body?.records ?? {})) {
    if (!isBrandCollection(coll) || !Array.isArray(rows)) continue
    records[coll] = rows.filter((row) => Number.isInteger(row?.id)).map((row) => ({ ...row, brand }))
  }
  const settings: Record<string, Record<string, Val>> = {}
  for (const [key, form] of Object.entries(body?.settings ?? {})) if (isBrandForm(key) && form && typeof form === 'object') settings[key] = form
  return { records, settings }
}

/** Save one row to its brand. `from` moves it from another brand; the server removes it there once saved. */
export function saveBrandRow(brand: Brand, coll: string, row: Rec, from?: Brand) {
  const data: Record<string, Val> = { ...row }
  delete data.brand
  const body = from && from !== brand ? { data, from: BRAND_TIER[from] } : { data }
  return apiSend<Rec>(`${base(brand)}/records/${encodeURIComponent(coll)}/${row.id}`, { method: 'PUT', body: JSON.stringify(body) })
}

export function deleteBrandRow(brand: Brand, coll: string, id: number) {
  return apiSend<{ deleted: boolean }>(`${base(brand)}/records/${encodeURIComponent(coll)}/${id}`, { method: 'DELETE' })
}

export function saveBrandForm(brand: Brand, key: string, values: Record<string, Val>) {
  return apiSend<Record<string, Val>>(`${base(brand)}/settings/${encodeURIComponent(key)}`, { method: 'PUT', body: JSON.stringify({ data: values }) })
}

/** Sends a test WhatsApp or SMS message with the brand's saved, enabled connection (in its Test or Live mode). */
export function sendTestMessage(brand: Brand, channel: 'whatsapp' | 'sms', body: { to: string; message?: string }) {
  return apiSend<{ connection: string; provider: string; mode: 'test' | 'live'; messageId: string; status: string; logId: string | null }>(`${base(brand)}/messaging/${channel}/test`, { method: 'POST', body: JSON.stringify(body) })
}

export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed'
/** One message of the WhatsApp or SMS log. `checkable`: the provider can be asked what became of it. */
export type MessageEntry = { id: string; provider: string; mode: 'test' | 'live'; connection: string; to: string; message: string; kind: string; sentBy: string; messageId: string; status: MessageStatus; detail: string; checkable: boolean; createdAt: string; statusAt: string | null; checkedAt: string | null }
/** `reports`: the server asks providers for automatic delivery reports. */
export type MessagePage = { items: MessageEntry[]; total: number; page: number; pages: number; counts: Partial<Record<MessageStatus, number>>; keepDays: number; reports: boolean }

export type MailStep = { key: string; label: string; ok: boolean; detail: string }
export type MailTest = { ok: boolean; steps: MailStep[]; note: string; messageId: string; response: string; account: string; logId: string | null }

/** Tries a saved mail account: settings, connection and sign-in, and with `to` a real email. */
export function testMail(brand: Brand, body: { accountId: string; to?: string; message?: string; templateId?: string }) {
  return apiSend<MailTest>(`${base(brand)}/mail/test`, { method: 'POST', body: JSON.stringify(body) })
}

export function listMessages(brand: Brand, channel: 'whatsapp' | 'sms' | 'mail', query: { page: number; status: string; q: string }) {
  const params = new URLSearchParams({ page: String(query.page) })
  if (query.status) params.set('status', query.status)
  if (query.q) params.set('q', query.q)
  return apiSend<MessagePage>(`${base(brand)}/messaging/${channel}/logs?${params.toString()}`)
}

/** Asks the provider about one message now. */
export function checkMessage(brand: Brand, channel: 'whatsapp' | 'sms', id: string) {
  return apiSend<MessageEntry>(`${base(brand)}/messaging/${channel}/logs/${encodeURIComponent(id)}/check`, { method: 'POST' })
}

/** Latest exchange rates for these currencies. The caller saves them with the brand settings. */
export function importExchangeRates(brand: Brand, body: { base: string; codes: string[] }) {
  return apiSend<{ rates: { code: string; rate: number; at: string }[]; missing: string[] }>(`${base(brand)}/currencies/import`, { method: 'POST', body: JSON.stringify(body) })
}

/** Blank phrase-book cells only. The server holds the Google key. */
export function fillTranslations(brand: Brand, body: { source: string; targets: string[]; entries: { key: string; text: string }[] }) {
  return apiSend<{ translations: { key: string; lang: string; text: string }[] }>(`${base(brand)}/translations/fill`, { method: 'POST', body: JSON.stringify(body) })
}

/** Website traffic from the site's own page views (API: TrafficService). */
export type TrafficReport = {
  days: { date: string; views: number; entrances: number; organic: number }[]
  totals: { views: number; entrances: number; organic: number }
  sources: Record<string, number>
  devices: Record<string, number>
  pages: { path: string; views: number; organic: number }[]
  series?: Record<string, { date: string; views: number; organic: number }[]>
}

/** The last `days` days of a brand's website traffic; `paths` adds day-by-day figures for those pages. */
export function loadTraffic(brand: Brand, days: number, paths: string[] = []) {
  const q = new URLSearchParams({ days: String(days) })
  if (paths.length) q.set('paths', paths.join(','))
  return apiSend<TrafficReport>(`${base(brand)}/traffic?${q.toString()}`)
}

export type PlaceSuggestion = { placeId: string; label: string; detail: string }

/** Place names for the search box. Nothing is stored. The map key stays on the server. */
export function suggestMapPlaces(brand: Brand, query: string) {
  return apiSend<{ suggestions: PlaceSuggestion[] }>(`${base(brand)}/maps/suggest`, { method: 'POST', body: JSON.stringify({ query }) })
}

/** Searches the brand's visible map and stores each place. Pass a suggestion id to save that place only. */
export function searchMapPlaces(brand: Brand, query: string, placeId?: string) {
  return apiSend<{ map: { id: string; name: string; provider: string }; places: Rec[] }>(`${base(brand)}/maps/search`, { method: 'POST', body: JSON.stringify(placeId ? { query, placeId } : { query }) })
}

// ── content workflow (Part 28.10 to 28.12) ─────────────────────────────────

/** Pages, blogs and SEO pages go through review and approval before they are public. */
export const WORKFLOW_COLLECTIONS = ['cmsPages', 'blogs', 'seoPages'] as const
export const isWorkflowCollection = (coll: string) => (WORKFLOW_COLLECTIONS as readonly string[]).includes(coll)

export const CONTENT_STATUSES = ['Draft', 'Pending review', 'Changes requested', 'Approved', 'Scheduled', 'Published', 'Updated', 'Archived'] as const
export const contentStatusColor: Record<string, string> = {
  Draft: 'var(--sys-gray)',
  'Pending review': 'var(--sys-orange)',
  'Changes requested': 'var(--sys-red)',
  Approved: 'var(--sys-blue)',
  Scheduled: 'var(--sys-indigo)',
  Published: 'var(--sys-green)',
  Updated: 'var(--sys-teal)',
  Archived: 'var(--sys-gray)',
}

export type WorkflowAction = 'submit' | 'approve' | 'requestChanges' | 'schedule' | 'publish' | 'unpublish' | 'archive'
/** Which steps each status allows, and whether they need publishing rights. Mirrors the server. */
export const WORKFLOW_MOVES: { action: WorkflowAction; label: string; from: string[]; publisher?: boolean; reason?: boolean; when?: boolean; danger?: boolean }[] = [
  { action: 'submit', label: 'Submit for review', from: ['Draft', 'Changes requested', 'Updated'] },
  { action: 'approve', label: 'Approve', from: ['Pending review'], publisher: true },
  { action: 'requestChanges', label: 'Request changes', from: ['Pending review', 'Approved', 'Scheduled'], publisher: true, reason: true, danger: true },
  { action: 'schedule', label: 'Schedule', from: ['Approved', 'Draft', 'Changes requested', 'Updated'], publisher: true, when: true },
  { action: 'publish', label: 'Publish now', from: ['Approved', 'Scheduled', 'Draft', 'Changes requested', 'Updated', 'Pending review'], publisher: true },
  { action: 'unpublish', label: 'Unpublish', from: ['Published', 'Updated'], publisher: true, danger: true },
  { action: 'archive', label: 'Archive', from: ['Draft', 'Pending review', 'Changes requested', 'Approved', 'Scheduled', 'Published', 'Updated'], publisher: true, danger: true },
]

export type SeoIssue = { level: 'error' | 'warning'; field: string; message: string }
export type ContentVersion = { version: number; status: string; changeReason: string; author: string | null; at: string; data: Record<string, Val> }
export type MediaFile = { id: string; name: string; mime: string; size: number; alt: string; uploadedBy: string | null; createdAt: string }

const rowPath = (brand: Brand, coll: string, id: number) => `${base(brand)}/records/${encodeURIComponent(coll)}/${id}`

export function contentTransition(brand: Brand, coll: string, id: number, action: WorkflowAction, opts: { reason?: string; publishAt?: string } = {}) {
  return apiSend<Rec>(`${rowPath(brand, coll, id)}/transition`, { method: 'POST', body: JSON.stringify({ action, ...opts }) })
}

export function seoCheck(brand: Brand, coll: string, id: number) {
  return apiSend<{ ok: boolean; issues: SeoIssue[] }>(`${base(brand)}/seo-check/${encodeURIComponent(coll)}/${id}`)
}

export function contentVersions(brand: Brand, coll: string, id: number) {
  return apiSend<ContentVersion[]>(`${base(brand)}/versions/${encodeURIComponent(coll)}/${id}`)
}

export function restoreVersion(brand: Brand, coll: string, id: number, version: number) {
  return apiSend<Rec>(`${base(brand)}/versions/${encodeURIComponent(coll)}/${id}/restore/${version}`, { method: 'POST', body: '{}' })
}

export const listMedia = (brand: Brand) => apiSend<MediaFile[]>(`${base(brand)}/media`)
export function uploadMedia(brand: Brand, file: File, alt = '') {
  const form = new FormData()
  form.append('file', file)
  if (alt) form.append('alt', alt)
  return apiSend<MediaFile>(`${base(brand)}/media`, { method: 'POST', body: form })
}
export const updateMediaAlt = (brand: Brand, id: string, alt: string) => apiSend<{ id: string; alt: string }>(`${base(brand)}/media/${id}`, { method: 'PATCH', body: JSON.stringify({ alt }) })
export const deleteMedia = (brand: Brand, id: string) => apiSend<{ deleted: boolean }>(`${base(brand)}/media/${id}`, { method: 'DELETE' })
/** The public address of a media file, for pages and posts. */
export const mediaUrl = (brand: Brand, id: string) => `/api/v1/public/${brand}/content/media/${id}`

/** Real DNS and HTTPS check of a domain (SEO → Domain Management). Returns the domain row with `dnsCheck`. */
export const checkDomainDns = (brand: Brand, id: number) => apiSend<Rec>(`${base(brand)}/domains/${id}/check`, { method: 'POST', body: '{}' })
