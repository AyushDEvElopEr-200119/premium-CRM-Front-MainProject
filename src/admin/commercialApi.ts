import { apiSend } from './authApi'
import type { Rec } from './types'

export type DuplicateGroup = { key: string; customers: { id: string; email: string; phone: string | null; firstName: string; lastName: string; companyName: string | null }[] }
export type Assist = { leadRef: string; score: number; reasons: string[]; suggestion: string; status: string }
export type FunnelRow = { stage: string; count: number }
export type ForecastRow = { bucket: string; count: number; value: number; weighted: number }
export type HealthRow = { ref: string; name: string; brand: string; score: number; reasons: string[] }
export type IncentiveResult = { id: number; name: string; metric: string; period: string; actual: number; threshold: number; payable: number }

const accountBody = (row: Rec) => ({
  brand: row.brand || undefined,
  kind: row.kind || 'Corporate',
  name: row.name || row.company,
  contact: row.contact,
  email: row.email,
  phone: row.phone,
  owner: row.owner,
  status: row.status,
  creditLimit: Number(row.creditLimit) || 0,
  terms: Number(row.terms) || 30,
  market: row.market,
  maxPrice: Number(row.maxPrice) || 0,
  vehicle: row.vehicle,
  costCentres: row.costCentres,
  contractStart: row.contractStart,
  contractEnd: row.contractEnd,
  notes: row.notes,
})

const affiliateBody = (row: Rec) => ({
  brand: row.brand || undefined,
  company: row.company,
  contact: row.contact,
  email: row.email,
  phone: row.phone,
  website: row.website,
  market: row.market,
  commissionType: row.commissionType || 'Percent',
  commissionValue: Number(row.commissionValue) || 0,
  status: row.status,
  trackingCode: row.trackingCode,
  contractUntil: row.contractUntil,
  payee: row.payee,
  disputeDays: Number(row.disputeDays) || 14,
  notes: row.notes,
})

export const lifecycleRules = () => apiSend<{ staleDays: number; atRiskDays: number; vipSpend: number; segments: string[] }>('/api/v1/admin/customers/lifecycle')
export const saveLifecycleRules = (row: Partial<Rec>) => apiSend('/api/v1/admin/customers/lifecycle', { method: 'PUT', body: JSON.stringify({ staleDays: Number(row.staleDays) || 90, atRiskDays: Number(row.atRiskDays) || 45, vipSpend: Number(row.vipSpend) || 0, segments: row.segments }) })
export const listDuplicates = () => apiSend<DuplicateGroup[]>('/api/v1/admin/customers/duplicates')
export const mergeCustomers = (keeperId: string, mergedId: string) => apiSend('/api/v1/admin/customers/merge', { method: 'POST', body: JSON.stringify({ keeperId, mergedId }) })
export const listTasks = () => apiSend<Rec[]>('/api/v1/admin/customers/tasks')

export const listAccounts = () => apiSend<Rec[]>('/api/v1/admin/accounts')
export const createAccount = (row: Rec) => apiSend<Rec>('/api/v1/admin/accounts', { method: 'POST', body: JSON.stringify(accountBody(row)) })
export const updateAccount = (id: number, row: Rec) => apiSend<Rec>(`/api/v1/admin/accounts/${id}`, { method: 'PATCH', body: JSON.stringify(accountBody(row)) })
export const listAccountUsers = (id: number) => apiSend<Rec[]>(`/api/v1/admin/accounts/${id}/users`)
export const addAccountUser = (id: number, row: Partial<Rec>) => apiSend<Rec>(`/api/v1/admin/accounts/${id}/users`, { method: 'POST', body: JSON.stringify({ name: row.name, email: row.email, role: row.role || 'Booker' }) })
export const listContractRates = (id: number) => apiSend<Rec[]>(`/api/v1/admin/accounts/${id}/rates`)
export const addContractRate = (id: number, row: Partial<Rec>) => apiSend<Rec>(`/api/v1/admin/accounts/${id}/rates`, { method: 'POST', body: JSON.stringify({ service: row.service, vehicle: row.vehicle, price: Number(row.price) || 0 }) })

export const createAffiliate = (row: Rec) => apiSend<Rec>('/api/v1/admin/affiliates', { method: 'POST', body: JSON.stringify(affiliateBody(row)) })
export const updateAffiliate = (id: number, row: Rec) => apiSend<Rec>(`/api/v1/admin/affiliates/${id}`, { method: 'PATCH', body: JSON.stringify(affiliateBody(row)) })
export const listAttributions = (status?: string) => apiSend<Rec[]>(`/api/v1/admin/affiliates/attributions${status ? `?status=${encodeURIComponent(status)}` : ''}`)
export const reviewAttribution = (id: number, decision: 'release' | 'void') => apiSend<Rec>(`/api/v1/admin/affiliates/attributions/${id}/review`, { method: 'POST', body: JSON.stringify({ decision }) })
export const payoutAttribution = (id: number) => apiSend<Rec>(`/api/v1/admin/affiliates/attributions/${id}/payout`, { method: 'POST', body: '{}' })
export const recordAffiliateClick = (trackingCode: string, visitorKey: string, landing = '') => apiSend('/api/v1/admin/affiliates/clicks', { method: 'POST', body: JSON.stringify({ trackingCode, visitorKey, landing }) })

export const revenueFunnel = () => apiSend<FunnelRow[]>('/api/v1/admin/revenue/funnel')
export const revenueForecast = () => apiSend<ForecastRow[]>('/api/v1/admin/revenue/forecast')
export const accountHealth = () => apiSend<HealthRow[]>('/api/v1/admin/revenue/health')
export const listTargets = () => apiSend<Rec[]>('/api/v1/admin/revenue/targets')
export const saveTarget = (row: Partial<Rec>) => apiSend<Rec>(row.id ? `/api/v1/admin/revenue/targets/${row.id}` : '/api/v1/admin/revenue/targets', { method: row.id ? 'PATCH' : 'POST', body: JSON.stringify({ brand: row.brand, scope: row.scope || 'person', name: row.name, period: row.period, metric: row.metric || 'Revenue', amount: Number(row.amount) || 0 }) })
export const listIncentives = () => apiSend<Rec[]>('/api/v1/admin/revenue/incentives')
export const saveIncentive = (row: Partial<Rec>) => apiSend<Rec>(row.id ? `/api/v1/admin/revenue/incentives/${row.id}` : '/api/v1/admin/revenue/incentives', { method: row.id ? 'PATCH' : 'POST', body: JSON.stringify({ brand: row.brand, name: row.name, metric: row.metric || 'Revenue', threshold: Number(row.threshold) || 0, ratePercent: Number(row.ratePercent) || 0, status: row.status || 'Draft', period: row.period }) })
export const calculatedIncentives = () => apiSend<IncentiveResult[]>('/api/v1/admin/revenue/incentives/calculated')

export const postInbound = (row: Partial<Rec>) => apiSend<Rec>('/api/v1/admin/channels/inbound', { method: 'POST', body: JSON.stringify({ channel: row.channel, brand: row.brand, from: row.from, body: row.body, name: row.name, externalId: row.externalId }) })
export const listMessages = () => apiSend<Rec[]>('/api/v1/admin/channels/messages')
export const leadAssist = (ref: string) => apiSend<Assist>(`/api/v1/admin/leads/${encodeURIComponent(ref)}/assist`)
export const confirmAssist = (ref: string) => apiSend<Assist>(`/api/v1/admin/leads/${encodeURIComponent(ref)}/assist/confirm`, { method: 'POST', body: '{}' })
export const dismissAssist = (ref: string) => apiSend<Assist>(`/api/v1/admin/leads/${encodeURIComponent(ref)}/assist/dismiss`, { method: 'POST', body: '{}' })
