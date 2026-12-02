import { leadNow } from './leads'
import type { Rec } from './types'

export const QUOTE_STATUSES = ['Draft', 'Sent', 'Negotiating', 'Accepted', 'Declined', 'Expired', 'Converted'] as const

/** Statuses in which the price can still be negotiated. */
export const OPEN_QUOTE_STATUSES = ['Sent', 'Negotiating'] as const
export const isOpenQuote = (q: Rec | null | undefined) => !!q && (OPEN_QUOTE_STATUSES as readonly string[]).includes(String(q.status))

const QUOTE_REF_BASE = 202640

/** Next quotation number from the live list. An empty list starts at QT-202641. */
export function nextQuoteRef(rows: Rec[]) {
  const n = rows.reduce((max, row) => {
    const num = Number(String(row.ref ?? '').replace(/\D/g, ''))
    return Number.isFinite(num) ? Math.max(max, num) : max
  }, QUOTE_REF_BASE)
  return `QT-${n + 1}`
}

export const quoteStatusColor: Record<string, string> = {
  Draft: 'var(--sys-gray)',
  Sent: 'var(--sys-blue)',
  Negotiating: 'var(--sys-orange)',
  Accepted: 'var(--sys-green)',
  Declined: 'var(--sys-red)',
  Expired: 'var(--sys-gray)',
  Converted: 'var(--sys-purple)',
}

export const offerStatusColor: Record<string, string> = {
  Open: 'var(--sys-blue)',
  Countered: 'var(--sys-gray)',
  Accepted: 'var(--sys-green)',
  Rejected: 'var(--sys-red)',
  'Pending approval': 'var(--sys-orange)',
  Refused: 'var(--sys-red)',
  Withdrawn: 'var(--sys-gray)',
}

export const followUpColor: Record<string, string> = {
  Scheduled: 'var(--sys-blue)',
  Due: 'var(--sys-orange)',
  Sent: 'var(--sys-green)',
  Done: 'var(--sys-green)',
  Skipped: 'var(--sys-gray)',
  Cancelled: 'var(--sys-gray)',
  Failed: 'var(--sys-red)',
}

/** Price a quotation was first sent at, falling back to today's price for old rows. */
export const firstPrice = (q: Rec) => Number(q.firstSentPrice) || Number(q.price) || 0

/** Discount given in negotiation so far, as money and percent of the first price. */
export function negotiatedOff(q: Rec) {
  const first = firstPrice(q)
  const now = Number(q.agreedPrice) || Number(q.price) || 0
  const off = Math.max(0, Math.round((first - now) * 100) / 100)
  return { off, percent: first > 0 ? (off / first) * 100 : 0 }
}

/** A frozen copy of a quotation, kept when it is created or revised. */
export function quoteSnapshot(q: Rec, version: number, by: string, at = leadNow()): Rec {
  return {
    id: 0,
    quoteRef: q.ref,
    version,
    at,
    by,
    price: q.price ?? 0,
    status: q.status ?? 'Draft',
    pickup: q.pickup ?? '',
    dropoff: q.dropoff ?? '',
    pickupAt: q.pickupAt ?? '',
    vehicle: q.vehicle ?? '',
    operator: q.operator ?? '',
    name: q.name ?? '',
    email: q.email ?? '',
    phone: q.phone ?? '',
    company: q.company ?? '',
    miles: q.miles ?? 0,
    passengers: q.passengers ?? 1,
    parking: q.parking ?? 0,
    waiting: q.waiting ?? 0,
    discount: q.discount ?? 0,
    adjustment: q.adjustment ?? 0,
    calculated: q.calculated ?? 0,
    childSeats: q.childSeats ?? 0,
    boosterSeats: q.boosterSeats ?? 0,
    convertibleSeats: q.convertibleSeats ?? 0,
    flowers: q.flowers ?? 0,
    alcohol: q.alcohol === true,
    airportAssist: q.airportAssist === true,
    closeProtection: q.closeProtection === true,
    validityHours: Number(q.validityHours) || 0,
    validUntil: q.validUntil ?? '',
    notes: q.notes ?? '',
    customerNotes: q.customerNotes ?? '',
  }
}

const TEXT_KEYS = ['name', 'email', 'phone', 'company', 'pickup', 'dropoff', 'pickupAt', 'vehicle', 'operator', 'status', 'customerNotes', 'notes', 'validUntil'] as const
const NUMBER_KEYS = ['price', 'miles', 'passengers', 'parking', 'waiting', 'discount', 'adjustment', 'calculated', 'childSeats', 'boosterSeats', 'convertibleSeats', 'flowers', 'validityHours'] as const
const FLAG_KEYS = ['alcohol', 'airportAssist', 'closeProtection'] as const

/** The live quotation with one saved version laid over it. Missing version fields stay as they are now. */
export function quoteAsOf(quote: Rec, version: Rec | null): Rec {
  if (!version) return quote
  const next: Rec = { ...quote }
  for (const key of TEXT_KEYS) {
    if (version[key] !== undefined && version[key] !== null && version[key] !== '') next[key] = version[key]
  }
  for (const key of NUMBER_KEYS) {
    if (version[key] !== undefined && version[key] !== null && version[key] !== '') next[key] = version[key]
  }
  for (const key of FLAG_KEYS) {
    if (typeof version[key] === 'boolean') next[key] = version[key]
  }
  return next
}

/** The negotiation limits from the quotation settings, with the same defaults as the server. */
export function negotiationRules(form: Record<string, unknown> | undefined) {
  const n = (v: unknown, d: number) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? d : Number(v))
  return { maxDiscount: n(form?.negMaxDiscount, 10), floorPercent: n(form?.negFloorPercent, 85), maxRounds: n(form?.negMaxRounds, 3) }
}

/** Rules a price of ours would break. Any one means a manager must approve it. Mirrors the API. */
export function offerBreaches(q: Rec, amount: number, round: number, rules: ReturnType<typeof negotiationRules>) {
  const why: string[] = []
  const base = firstPrice(q)
  if (base > 0 && amount < base) {
    const off = ((base - amount) / base) * 100
    if (off > rules.maxDiscount + 1e-9) why.push(`${off.toFixed(1)}% off the first price (limit ${rules.maxDiscount}%)`)
  }
  const calculated = Number(q.calculated) || 0
  const floor = Math.round(calculated * rules.floorPercent) / 100
  if (rules.floorPercent > 0 && calculated > 0 && amount < floor) why.push(`below ${rules.floorPercent}% of the calculated fare (£${floor.toFixed(2)})`)
  if (round > rules.maxRounds) why.push(`round ${round} of a ${rules.maxRounds}-round limit`)
  return why
}
