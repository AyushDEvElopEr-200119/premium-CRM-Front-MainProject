import type { Booking, Customer } from '../types'

export type SegmentRules = { staleDays: number; atRiskDays: number; vipSpend: number; segments: string[] }

export const DEFAULT_SEGMENTS = ['New', 'Returning', 'VIP', 'Inactive', 'At-risk']

export function segmentRules(forms: Record<string, Record<string, import('../types').Val>> | undefined): SegmentRules {
  const saved = forms?.customerLifecycle ?? {}
  const staleDays = Number(saved.staleDays)
  const atRiskDays = Number(saved.atRiskDays)
  const vipSpend = Number(saved.vipSpend)
  const lines = String(saved.segments ?? '').split('\n').map((line) => line.trim()).filter(Boolean)
  return {
    staleDays: Number.isFinite(staleDays) && staleDays > 0 ? staleDays : 90,
    atRiskDays: Number.isFinite(atRiskDays) && atRiskDays > 0 ? atRiskDays : 45,
    vipSpend: Number.isFinite(vipSpend) && vipSpend >= 0 ? vipSpend : 5000,
    segments: lines.length ? lines : DEFAULT_SEGMENTS,
  }
}

/** The first configured segment that matches this customer's journeys. */
export function customerSegment(customer: Customer, bookings: Booking[], rules: SegmentRules = segmentRules(undefined)) {
  const live = bookings.filter((booking) => booking.customerId === customer.id && booking.status !== 'Cancelled')
  const spend = live.reduce((sum, booking) => sum + booking.fare, 0)
  const last = live.filter((booking) => booking.status === 'Completed').map((booking) => booking.pickupAt).sort().at(-1)
  const idleDays = last ? (Date.now() - new Date(last).getTime()) / 86_400_000 : (Date.now() - new Date(customer.createdAt).getTime()) / 86_400_000
  const allowed = new Set(rules.segments)
  const pick = (name: string) => (allowed.has(name) ? name : '')
  if ((customer.flag === 'VIP' || spend >= rules.vipSpend) && pick('VIP')) return 'VIP'
  if ((!Number.isFinite(idleDays) || idleDays >= rules.staleDays) && pick('Inactive')) return 'Inactive'
  if (live.length > 0 && idleDays >= rules.atRiskDays && pick('At-risk')) return 'At-risk'
  if (live.length >= 2 && pick('Returning')) return 'Returning'
  return pick('New') || rules.segments[0] || 'New'
}
