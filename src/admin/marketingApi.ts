import { apiSend } from './authApi'

/** Part 28 marketing API. Every list is limited on the server to the brands of the signed-in person. */
const BASE = '/api/v1/admin/marketing'
const json = (method: string, body?: unknown): RequestInit => ({ method, body: JSON.stringify(body ?? {}) })
const q = (params: Record<string, string | undefined>) => {
  const s = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1])).toString()
  return s ? `?${s}` : ''
}

export const CAMPAIGN_STATUSES = ['DRAFT', 'PLANNED', 'APPROVAL_PENDING', 'APPROVED', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED'] as const
export const CAMPAIGN_TYPES = [
  'New customer', 'New market', 'New destination', 'Airport transfer', 'City transfer',
  'Repeat booking', 'Customer reactivation', 'Loyalty', 'Seasonal offer',
  'Travel-agent acquisition', 'Corporate acquisition', 'Partner acquisition',
  'Brand awareness', 'Reputation', 'Content',
  'New service', 'New vehicle category', 'Multi-day chauffeur',
  'Christmas', 'New Year', 'Summer', 'Conference', 'Sports', 'Festival', 'Holiday period',
] as const
export const CHANNELS = ['Organic', 'Paid Search', 'Paid Social', 'Organic Social', 'Email', 'WhatsApp', 'Referral', 'Affiliate', 'Partner', 'Direct', 'Offline', 'Other'] as const
export const SOCIAL_CHANNELS = ['Facebook', 'Instagram', 'LinkedIn', 'X', 'TikTok', 'YouTube'] as const
export const ATTRIBUTION_MODELS = [
  { value: 'last', label: 'Last touch' },
  { value: 'first', label: 'First touch' },
  { value: 'linear', label: 'Linear' },
  { value: 'position', label: 'Position based' },
] as const
export const AUTOMATION_TRIGGERS = [
  { value: 'LEAD_CREATED', label: 'A new lead arrives' },
  { value: 'QUOTE_NO_REPLY', label: 'A sent quotation has no reply after some hours' },
  { value: 'QUOTE_EXPIRED', label: 'A quotation expires' },
  { value: 'QUOTE_CONVERTED', label: 'A quotation becomes a booking' },
  { value: 'CUSTOMER_INACTIVE', label: 'A customer has not booked for some days' },
] as const
export const AUTOMATION_ACTIONS = [
  { value: 'CREATE_TASK', label: 'Create a desk task' },
  { value: 'SEND_EMAIL', label: 'Send an email (only with consent)' },
  { value: 'TAG_LEAD', label: 'Tag the lead' },
  { value: 'ASSIGN_OWNER', label: 'Assign an owner' },
] as const

export type BudgetState = 'ok' | 'warning' | 'critical' | 'exhausted'
export type Campaign = {
  id: number
  code: string
  brand: string
  name: string
  market: string
  country: string
  city: string
  type: string
  objective: string
  channel: string
  audience: string
  landingPage: string
  offer: string
  keywords: string[]
  conversionGoal: string
  startDate: string
  endDate: string
  plannedBudget: number
  approvedBudget: number
  dailyBudget: number
  utmSource: string
  utmMedium: string
  utmCampaign: string
  owner: string
  status: (typeof CAMPAIGN_STATUSES)[number]
  needsExecutive: boolean
  submittedBy: string
  approvedBy: string
  approvedAt: string | null
  statusReason: string
  notes: string
  createdBy: string
  createdAt: string
  impressions: number
  clicks: number
  budget: { base: number; spent: number; remaining: number; percent: number; state: BudgetState }
}
export type SpendRow = { id: number; campaignId: number; date: string; channel: string; amount: number; impressions: number; clicks: number; note: string; by: string }
export type CampaignDetail = Campaign & { spendRows: SpendRow[]; checks: { ready: boolean; missing: string[] } }
export type CampaignInput = Partial<Omit<Campaign, 'id' | 'code' | 'status' | 'budget' | 'impressions' | 'clicks' | 'approvedBudget'>>

export type Metrics = {
  leads: number
  qualified: number
  quotes: number
  accepted: number
  conversions: number
  revenue: number
  spend: number
  impressions: number
  clicks: number
  visits: number
  ctr: number | null
  cpl: number | null
  cpa: number | null
  conversionRate: number | null
  roas: number | null
}
export type Overview = {
  from: string
  to: string
  model: string
  brands: string[]
  note: string
  totals: Metrics
  funnel: { stage: string; value: number }[]
  channels: (Metrics & { channel: string })[]
  brandsBreakdown: (Metrics & { brand: string })[]
  campaigns: (Metrics & { code: string; name: string; brand: string; channel: string; status: string })[]
}
export type Touch = { source: string; medium: string; campaign: string; landing: string; channel: string; at?: string | null }
export type Attribution = { leadRef: string; tracked: boolean; first: Touch; last: Touch; referrer: string; clickId: string; path: { c: string; ch: string; s: string; m: string; l: string; at: string }[]; touches: { event: string; source: string; medium: string; campaign: string; campaignCode: string; landingPage: string; referrer: string; at: string }[] }

export type SegmentRules = { stages?: string[]; sources?: string[]; quoteStatuses?: string[]; noQuote?: boolean; inactiveDays?: number; newWithinDays?: number; vip?: boolean; corporate?: boolean; consent?: 'EMAIL' | 'WHATSAPP' }
export type Segment = { id: number; brand: string; name: string; description: string; rules: SegmentRules; lastCount: number; countedAt: string | null; createdBy: string; createdAt: string }
export type SegmentPreview = { count: number; emailConsent: number; whatsappConsent: number; sample: { name: string; email: string; phone: string; stages: string[]; lastAt: string }[] }
export type Consent = { id: number; brand: string; contact: string; channel: string; granted: boolean; source: string; note: string; by: string; at: string; current: boolean }

export type Message = {
  id: number
  brand: string
  kind: 'EMAIL' | 'WHATSAPP'
  name: string
  segmentId: number | null
  campaignCode: string
  subject: string
  body: string
  status: string
  scheduledAt: string | null
  approvedBy: string
  sentAt: string | null
  recipients: number
  delivered: number
  failed: number
  skipped: number
  createdBy: string
  createdAt: string
}
export type Delivery = { id: number; contact: string; name: string; status: string; error: string; at: string }
export type MessageDetail = Message & { deliveries: Delivery[] }
export type SocialPost = { id: number; brand: string; channels: string[]; caption: string; assets: string[]; campaignCode: string; scheduledAt: string | null; status: string; approvedBy: string; publishedAt: string | null; publishedUrl: string; statusReason: string; createdBy: string; createdAt: string }
export type AutomationAction = { type: string; title?: string; subject?: string; body?: string; assignee?: string; tag?: string }
export type Automation = { id: number; brand: string; name: string; trigger: string; conditions: Record<string, unknown>; actions: AutomationAction[]; enabled: boolean; lastRunAt: string | null; createdBy: string; createdAt: string; runs?: number }
export type AutomationRun = { id: number; subject: string; outcome: string; detail: string; at: string }
export type Alert = { id: number; brand: string; level: 'CRITICAL' | 'WARNING' | 'INFO'; kind: string; message: string; status: string; ackBy: string; createdAt: string }
export type Kpi = { id: string; name: string; definition: string; formula: string; source: string; owner: string; frequency: string; target: number; threshold: number }
export type MarketingSettings = { budgetWarning: number; budgetCritical: number; budgetExhausted: number; executiveThreshold: number; attributionModel: string; cplRiseAlert: number; trackingSilenceHours: number; kpis: Kpi[] }

// settings
export const loadMarketingSettings = () => apiSend<MarketingSettings>(`${BASE}/settings`)
export const saveMarketingSettings = (settings: Partial<MarketingSettings>) => apiSend<MarketingSettings>(`${BASE}/settings`, json('PUT', { settings }))

// campaigns
export const listCampaigns = (brand?: string) => apiSend<Campaign[]>(`${BASE}/campaigns${q({ brand })}`)
export const getCampaign = (id: number) => apiSend<CampaignDetail>(`${BASE}/campaigns/${id}`)
export const createCampaign = (body: CampaignInput) => apiSend<CampaignDetail>(`${BASE}/campaigns`, json('POST', body))
export const updateCampaign = (id: number, body: CampaignInput) => apiSend<CampaignDetail>(`${BASE}/campaigns/${id}`, json('PATCH', body))
export const deleteCampaign = (id: number) => apiSend<{ id: number }>(`${BASE}/campaigns/${id}`, { method: 'DELETE' })
export const duplicateCampaign = (id: number) => apiSend<CampaignDetail>(`${BASE}/campaigns/${id}/duplicate`, json('POST'))
export const campaignStep = (id: number, action: string, extra: { reason?: string; approvedBudget?: number } = {}) => apiSend<CampaignDetail>(`${BASE}/campaigns/${id}/transition`, json('POST', { action, ...extra }))

// spend
export const addSpend = (body: { campaignId: number; date: string; amount: number; impressions?: number; clicks?: number; note?: string }) => apiSend<SpendRow>(`${BASE}/spend`, json('POST', body))
export const deleteSpend = (id: number) => apiSend<{ id: number }>(`${BASE}/spend/${id}`, { method: 'DELETE' })
export const importSpend = (rows: { campaignCode: string; date: string; amount: number; impressions?: number; clicks?: number; note?: string }[]) => apiSend<{ imported: number }>(`${BASE}/spend/import`, json('POST', { rows }))

// tracking and reports
export const buildUtm = (body: { url: string; campaignId?: number; source?: string; medium?: string; campaign?: string; content?: string; term?: string }) => apiSend<{ url: string; params: Record<string, string>; campaignCode: string | null }>(`${BASE}/utm/build`, json('POST', body))
export const loadOverview = (params: { from?: string; to?: string; brand?: string; model?: string }) => apiSend<Overview>(`${BASE}/overview${q(params)}`)
export const loadAttribution = (leadRef: string) => apiSend<Attribution>(`${BASE}/attribution/${encodeURIComponent(leadRef)}`)

// audiences and consent
export const listSegments = (brand?: string) => apiSend<Segment[]>(`${BASE}/segments${q({ brand })}`)
export const saveSegment = (id: number | null, body: { brand?: string; name: string; description?: string; rules: SegmentRules }) => apiSend<Segment>(id ? `${BASE}/segments/${id}` : `${BASE}/segments`, json(id ? 'PUT' : 'POST', body))
export const deleteSegment = (id: number) => apiSend<{ id: number }>(`${BASE}/segments/${id}`, { method: 'DELETE' })
export const previewSegment = (id: number) => apiSend<SegmentPreview>(`${BASE}/segments/${id}/preview`)
export const listConsents = (params: { contact?: string; brand?: string } = {}) => apiSend<Consent[]>(`${BASE}/consents${q(params)}`)
export const saveConsent = (body: { brand: string; contact: string; channel: string; granted: boolean; note?: string }) => apiSend<Consent>(`${BASE}/consents`, json('POST', body))

// email and WhatsApp
export const listMessages = (brand?: string) => apiSend<Message[]>(`${BASE}/messages${q({ brand })}`)
export const getMessage = (id: number) => apiSend<MessageDetail>(`${BASE}/messages/${id}`)
export const saveMessage = (id: number | null, body: { brand?: string; kind: string; name: string; segmentId?: number; campaignCode?: string; subject?: string; body: string; scheduledAt?: string }) => apiSend<Message>(id ? `${BASE}/messages/${id}` : `${BASE}/messages`, json(id ? 'PUT' : 'POST', body))
export const deleteMessage = (id: number) => apiSend<{ id: number }>(`${BASE}/messages/${id}`, { method: 'DELETE' })
export const messageStep = (id: number, action: string, scheduledAt?: string) => apiSend<MessageDetail>(`${BASE}/messages/${id}/transition`, json('POST', { action, ...(scheduledAt ? { scheduledAt } : {}) }))
export const markDelivery = (id: number, status: 'SENT' | 'FAILED', error?: string) => apiSend<{ id: number; status: string }>(`${BASE}/deliveries/${id}`, json('PATCH', { status, ...(error ? { error } : {}) }))

// social
export const listPosts = (brand?: string) => apiSend<SocialPost[]>(`${BASE}/social${q({ brand })}`)
export const savePost = (id: number | null, body: { brand?: string; channels: string[]; caption: string; assets?: string[]; campaignCode?: string; scheduledAt?: string }) => apiSend<SocialPost>(id ? `${BASE}/social/${id}` : `${BASE}/social`, json(id ? 'PUT' : 'POST', body))
export const deletePost = (id: number) => apiSend<{ id: number }>(`${BASE}/social/${id}`, { method: 'DELETE' })
export const postStep = (id: number, action: string, extra: { reason?: string; scheduledAt?: string; publishedUrl?: string } = {}) => apiSend<SocialPost>(`${BASE}/social/${id}/transition`, json('POST', { action, ...extra }))

// automation and alerts
export const listAutomations = (brand?: string) => apiSend<Automation[]>(`${BASE}/automations${q({ brand })}`)
export const saveAutomation = (id: number | null, body: { brand?: string; name: string; trigger: string; conditions?: Record<string, unknown>; actions: AutomationAction[]; enabled?: boolean }) => apiSend<Automation>(id ? `${BASE}/automations/${id}` : `${BASE}/automations`, json(id ? 'PUT' : 'POST', body))
export const deleteAutomation = (id: number) => apiSend<{ id: number }>(`${BASE}/automations/${id}`, { method: 'DELETE' })
export const automationRuns = (id: number) => apiSend<AutomationRun[]>(`${BASE}/automations/${id}/runs`)
export const listAlerts = (status?: string) => apiSend<Alert[]>(`${BASE}/alerts${q({ status })}`)
export const updateAlert = (id: number, status: 'ACKNOWLEDGED' | 'RESOLVED') => apiSend<{ id: number; status: string }>(`${BASE}/alerts/${id}`, json('PATCH', { status }))
