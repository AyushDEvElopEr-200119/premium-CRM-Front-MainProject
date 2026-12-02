import { apiSend } from './authApi'
import type { Rec, Val } from './types'

/** Quotations, their saved versions, and the timeline written from the office. */
export type QuoteCollection = 'quotations' | 'quotationVersions' | 'quotationEvents'

export type QuoteBundle = {
  quotations: Rec[]
  versions: Rec[]
  events: Rec[]
  /** Counter offers and revised prices, newest first. */
  offers?: Rec[]
  /** Reminders and calls after a quotation is sent, soonest first. */
  followUps?: Rec[]
  /** Quotation settings form: reminders and negotiation limits. */
  settings?: Record<string, Val>
}

const PATH: Record<QuoteCollection, string> = {
  quotations: '/api/v1/admin/quotations',
  quotationVersions: '/api/v1/admin/quotation-versions',
  quotationEvents: '/api/v1/admin/quotation-events',
}

const KEYS: Record<QuoteCollection, string[]> = {
  quotations: ['id', 'ref', 'brand', 'name', 'email', 'phone', 'company', 'customerId', 'pickup', 'dropoff', 'pickupAt', 'vehicle', 'passengers', 'miles', 'price', 'calculated', 'parking', 'waiting', 'discount', 'adjustment', 'childSeats', 'boosterSeats', 'convertibleSeats', 'flowers', 'alcohol', 'airportAssist', 'closeProtection', 'validityHours', 'validUntil', 'status', 'version', 'paymentStatus', 'operator', 'createdAt', 'notes', 'customerNotes', 'opportunityRef', 'handover', 'bookingRef'],
  quotationVersions: ['id', 'quoteRef', 'version', 'at', 'by', 'name', 'email', 'phone', 'company', 'pickup', 'dropoff', 'pickupAt', 'vehicle', 'operator', 'status', 'price', 'miles', 'passengers', 'parking', 'waiting', 'discount', 'adjustment', 'calculated', 'childSeats', 'boosterSeats', 'convertibleSeats', 'flowers', 'alcohol', 'airportAssist', 'closeProtection', 'validityHours', 'validUntil', 'notes', 'customerNotes'],
  quotationEvents: ['id', 'quoteRef', 'at', 'title', 'detail', 'status'],
}

const UPDATE_SKIP = new Set(['id', 'ref', 'createdAt'])

export function isQuoteCollection(coll: string): coll is QuoteCollection {
  return coll in PATH
}

function pick(row: Rec, keys: string[], update = false) {
  const out: Record<string, Val> = {}
  for (const key of keys) {
    if (update && UPDATE_SKIP.has(key)) continue
    if (key === 'id' && !row.id) continue
    if (row[key] !== undefined) out[key] = row[key]
  }
  return out
}

export function loadQuoteBundle() {
  return apiSend<QuoteBundle>('/api/v1/admin/quotations')
}

export function createQuoteRow(coll: QuoteCollection, row: Rec) {
  return apiSend<Rec>(PATH[coll], { method: 'POST', body: JSON.stringify(pick(row, KEYS[coll])) })
}

export function updateQuoteRow(id: number, row: Rec) {
  return apiSend<Rec>(`${PATH.quotations}/${id}`, { method: 'PATCH', body: JSON.stringify(pick(row, KEYS.quotations, true)) })
}

export function deleteQuoteRow(coll: QuoteCollection, id: number) {
  return apiSend<{ id: number }>(`${PATH[coll]}/${id}`, { method: 'DELETE' })
}

// ── negotiation ──────────────────────────────────────────────────────────

export const OFFER_CHANNELS = ['Phone', 'Email', 'WhatsApp', 'SMS', 'In person', 'Website'] as const
export const DECLINE_REASONS = ['Price too high', 'Booked elsewhere', 'Plans changed', 'No response', 'Vehicle not suitable', 'Date not available', 'Other'] as const
export const FOLLOW_UP_CHANNELS = ['Email', 'SMS', 'WhatsApp', 'Phone'] as const

export type OfferResult = { quoteId: number; ref: string; status: string; price: number; approval: string; offer: Rec | null }

const post = <T,>(path: string, body: unknown = {}) => apiSend<T>(path, { method: 'POST', body: JSON.stringify(body) })

/** A customer counter offer, or a new price from us. Ours waits for a manager when it breaks the limits. */
export function makeOffer(quoteId: number, body: { party: 'Customer' | 'Company'; amount: number; channel?: string; note?: string }) {
  return post<OfferResult>(`${PATH.quotations}/${quoteId}/offers`, body)
}

export function decideOffer(offerId: number, decision: 'Approve' | 'Refuse', note?: string) {
  return post<OfferResult>(`/api/v1/admin/quotation-offers/${offerId}/decision`, { decision, ...(note ? { note } : {}) })
}

export function withdrawOffer(offerId: number) {
  return post<OfferResult>(`/api/v1/admin/quotation-offers/${offerId}/withdraw`)
}

/** Accept our current price, or the customer's open counter offer when `offerId` is given. */
export function acceptQuote(quoteId: number, body: { offerId?: number; note?: string } = {}) {
  return post<OfferResult>(`${PATH.quotations}/${quoteId}/accept`, body)
}

export function declineQuote(quoteId: number, reason: string, note?: string) {
  return post<OfferResult>(`${PATH.quotations}/${quoteId}/decline`, { reason, ...(note ? { note } : {}) })
}

/** Accepts the quotation commercially and stores the office booking reference. Does not mark it operationally ready. */
export function convertSalesQuote(quoteId: number, bookingRef: string) {
  return post<Rec>(`${PATH.quotations}/${quoteId}/convert`, { bookingRef })
}

/** Operations accept a commercially confirmed booking. */
export function markQuoteReady(quoteId: number) {
  return post<Rec>(`${PATH.quotations}/${quoteId}/ready`)
}

export function reopenQuote(quoteId: number, validUntil: string, note?: string) {
  return post<OfferResult>(`${PATH.quotations}/${quoteId}/reopen`, { validUntil, ...(note ? { note } : {}) })
}

export function addFollowUp(body: { quoteRef: string; title: string; channel: string; dueAt: string; message?: string; assignee?: string }) {
  return post<Rec>('/api/v1/admin/quotation-follow-ups', body)
}

export function updateFollowUp(id: number, body: { status?: 'Scheduled' | 'Due' | 'Done' | 'Skipped'; dueAt?: string; note?: string; assignee?: string }) {
  return apiSend<Rec>(`/api/v1/admin/quotation-follow-ups/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
}

export function saveQuoteSettings(settings: Record<string, Val>) {
  return apiSend<Record<string, Val>>('/api/v1/admin/quotation-settings', { method: 'PUT', body: JSON.stringify({ settings }) })
}
