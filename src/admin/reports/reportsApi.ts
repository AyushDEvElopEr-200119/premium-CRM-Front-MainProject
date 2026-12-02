import { apiSend } from '../authApi'
import { BRAND_TIER } from '../cmsApi'
import type { BrandId } from '../../data/ceo'
import type { Brand } from '../types'

/** Live booking reports and the changes behind them (API: reports, booking-changes, exceptions). */

export type Count = { label: string; count: number; valueMinor: number }
export type BookingReport = {
  from: string
  to: string
  currency: string
  trips: number
  bookings: number
  upcoming: number
  completed: number
  cancelled: number
  noShow: number
  cancellationRate: number
  valueMinor: number
  completedMinor: number
  averageMinor: number
  byStatus: Count[]
  byVehicle: Count[]
  byTripType: Count[]
  byChannel: Count[]
  byDay: { day: string; count: number; valueMinor: number }[]
  amendments: { requested: number; implemented: number; waiting: number; rejected: number; rate: number; additionalMinor: number; reductionMinor: number; feesMinor: number; byChange: Count[]; byReason: Count[]; bySource: Count[] }
  cancellations: { count: number; rate: number; customer: number; supplier: number; operations: number; valueMinor: number; chargeMinor: number; refundMinor: number; byInitiator: Count[]; byReason: Count[]; byNotice: Count[] }
  noShows: { count: number; reviewing: number; customer: number; driver: number; rejected: number; chargeMinor: number; averageWait: number }
  refunds: { count: number; requestedMinor: number; openMinor: number; completedMinor: number; failed: number; byType: Count[]; byStatus: Count[] }
  rebookings: { count: number; complimentary: number; waivedMinor: number; additionalMinor: number; completed: number; lost: number; byReason: Count[] }
  exceptions: { count: number; open: number; critical: number; slaBreaches: number; slaRate: number; averageHours: number; impactMinor: number; byPriority: Count[]; byCategory: Count[]; byRootCause: Count[] }
  supply: { failures: number; replaced: number; byKind: Count[] }
}
export type ReportRow = { id: string; reference: string; group: string; status: string; pickupAt: string; totalMinor: number; currency: string; vehicle: string; tripType: string; channel: string; serviceTier: string; pickup: string; dropoff: string | null; passengerName: string; paymentStatus: string; multiDay: boolean; driver: string }
export type SupplyLine = { name: string; jobs: number; completed: number; upcoming: number; cancelled: number; customerNoShows: number; failures: number; driverNoShows: number; offers: number; acceptanceRate: number | null; reliability: number | null; valueMinor: number }
export type OperatorLine = SupplyLine & { operatorId: string; status: string; drivers: number }
export type DriverLine = SupplyLine & { driverId: string | null; phone: string; operator: string; source: string; drivingMinutes: number; km: number; rating: number | null }

type Common = { id: string; bookingId: string; reference: string; createdAt: string; serviceTier: string }
export type Amendment = Common & { status: string; source: string; initiator: string; requestedBy: string; reason: string; changes: string[]; before: Record<string, unknown>; after: Record<string, unknown>; currency: string; priceBefore: number; priceAfter: number; feeMinor: number; differenceMinor: number; impact: { notes?: string[] }; needsApproval: boolean; decidedBy: string; decidedAt: string | null; decisionNote: string }
export type Cancellation = Common & { initiator: string; reason: string; hoursBefore: number; currency: string; bookingValue: number; chargeMinor: number; paidMinor: number; refundMinor: number; cancelledBy: string }
export type NoShow = Common & { kind: string; status: string; arrivedAt: string | null; waitedMinutes: number; contactAttempts: { at: string; how: string; result: string }[]; evidence: string; currency: string; chargeMinor: number; reportedBy: string; decidedBy: string; decisionNote: string }
export type Refund = Common & { type: string; amountMinor: number; currency: string; reason: string; status: string; requestedBy: string; approvedBy: string; providerRef: string; failure: string }
export type Rebooking = Omit<Common, 'bookingId' | 'reference'> & { originalReference: string; replacementReference: string; reasonCode: string; reason: string; complimentary: boolean; currency: string; originalMinor: number; newMinor: number; waivedMinor: number; authorizedBy: string }
export type Failure = Common & { kind: string; reason: string; hoursBefore: number; replacedAt: string | null; reportedBy: string }
export type Exception = Common & { category: string; priority: string; status: string; title: string; detail: string; owner: string; department: string; dueAt: string; escalation: number; rootCause: string; resolution: string; impactMinor: number; createdBy: string; resolvedAt: string | null }
export type TimelineEvent = { at: string; kind: string; title: string; detail: string; by: string }

export type Period = { from: string; to: string }
const query = (brand: BrandId, p: Partial<Period>, more: Record<string, string | number | undefined> = {}) => {
  const q = new URLSearchParams()
  if (p.from) q.set('from', p.from)
  if (p.to) q.set('to', p.to)
  if (brand !== 'all') q.set('serviceTier', BRAND_TIER[brand as Brand])
  for (const [k, v] of Object.entries(more)) if (v !== undefined && v !== '') q.set(k, String(v))
  return q.toString()
}
const post = <T>(path: string, body: unknown = {}, method = 'POST') => apiSend<T>(`/api/v1/${path}`, { method, body: JSON.stringify(body) })

export const bookingReport = (brand: BrandId, p: Period) => apiSend<BookingReport>(`/api/v1/reports/bookings?${query(brand, p)}`)
export const bookingRows = (brand: BrandId, p: Period, more: { status?: string; search?: string; page?: number; pageSize?: number }) => apiSend<{ total: number; page: number; pages: number; items: ReportRow[] }>(`/api/v1/reports/bookings/list?${query(brand, p, more)}`)
export const operatorReport = (brand: BrandId, p: Period) => apiSend<OperatorLine[]>(`/api/v1/reports/operators?${query(brand, p)}`)
export const driverReport = (brand: BrandId, p: Period) => apiSend<DriverLine[]>(`/api/v1/reports/drivers?${query(brand, p)}`)
export const listChanges = <T>(kind: 'amendments' | 'cancellations' | 'no-shows' | 'refunds' | 'rebookings' | 'failures', brand: BrandId, p: Partial<Period>) => apiSend<T[]>(`/api/v1/booking-changes/${kind}?${query(brand, p)}`)
export const listExceptions = (brand: BrandId, p: Partial<Period>, status = '') => apiSend<Exception[]>(`/api/v1/exceptions?${query(brand, p, { status })}`)

export const decideAmendment = (id: string, approve: boolean, note: string) => post(`amendments/${id}/${approve ? 'approve' : 'reject'}`, { note })
export const moveRefund = (id: string, step: string, note: string) => post(`refunds/${id}/${step}`, { note })
export const decideNoShow = (id: string, confirm: boolean, note: string) => post(`no-shows/${id}/${confirm ? 'confirm' : 'reject'}`, { note })
export const addContact = (id: string, how: string, result: string) => post(`no-shows/${id}/contact`, { how, result })
export const updateException = (id: string, body: object) => post(`exceptions/${id}`, body, 'PATCH')
export const createException = (body: object) => post('exceptions', body)

export type AmendPreview = { changes: string[]; currency: string; priceBefore: number; priceAfter: number; feeMinor: number; differenceMinor: number; impact: string[]; needsApproval: boolean }
export const previewAmendment = (id: string, body: object) => post<AmendPreview>(`bookings/${id}/amendments/preview`, body)
export const requestAmendment = (id: string, body: object) => post<Amendment>(`bookings/${id}/amendments`, body)
export type CancelPreview = { free: boolean; hoursBefore: number; bookingValue: number; chargeMinor: number; paidMinor: number; refundMinor: number; dueMinor: number; trips: number; currency: string; policy: { freeCancelHours: number; lateCancelPercent: number } }
export const cancelPreview = (id: string, initiator: string, whole: boolean) => apiSend<CancelPreview>(`/api/v1/bookings/${id}/cancellation?initiator=${initiator}&whole=${whole}`)
export const confirmBooking = (id: string, whole: boolean) => post(`bookings/${id}/${whole ? 'group/' : ''}confirm`)
export const cancelBooking = (id: string, whole: boolean, body: object) => post(`bookings/${id}/${whole ? 'group/' : ''}cancel`, body)
export const reportNoShow = (id: string, body: object) => post(`bookings/${id}/no-show`, body)
export const requestRefund = (id: string, body: object) => post(`bookings/${id}/refunds`, body)
export const rebook = (id: string, body: object) => post<{ replacementReference: string }>(`bookings/${id}/rebook`, body)
export const supplyFailure = (id: string, body: object) => post(`bookings/${id}/supply-failure`, body)
export const timeline = (id: string) => apiSend<TimelineEvent[]>(`/api/v1/bookings/${id}/timeline`)

export const cash = (minor: number, currency = 'GBP') => {
  try {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency, minimumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100)
  } catch {
    return (minor / 100).toFixed(2)
  }
}
const ACRONYMS: Record<string, string> = { WEB: 'Website', APP: 'App', CRM: 'Dashboard', WHATSAPP: 'WhatsApp' }
export const words = (s: string) => ACRONYMS[s] ?? (/^[A-Z0-9_]+$/.test(s) && !/^P\d$/.test(s) ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : s)
/* Journeys are in the UK: their times are London's, whatever this computer's clock says. */
const UK = 'Europe/London'
export const ukTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: UK })
export const ukDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: UK })
export const ukDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: UK })
/** For a date and time field: "2026-08-14T09:30" in London. */
export function ukInput(iso: string): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: UK, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}
/** And back: what was entered as London time. Empty when it isn't a date. */
export function ukIso(input: string): string {
  const wall = Date.parse(`${input}:00Z`)
  if (Number.isNaN(wall)) return ''
  const offset = (t: number) => Date.parse(`${ukInput(new Date(t).toISOString())}:00Z`) - Math.floor(t / 60_000) * 60_000
  return new Date(wall - offset(wall - offset(wall))).toISOString()
}
export const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.')
export const TONE: Record<string, string> = {
  PENDING: 'var(--sys-orange)', REQUESTED: 'var(--sys-orange)', REVIEW: 'var(--sys-orange)', OPEN: 'var(--sys-orange)', ACTION_REQUIRED: 'var(--sys-orange)',
  CONFIRMED: 'var(--sys-blue)', APPROVED: 'var(--sys-blue)', ACKNOWLEDGED: 'var(--sys-blue)', PROCESSING: 'var(--sys-blue)',
  ASSIGNED: 'var(--sys-indigo)', INVESTIGATING: 'var(--sys-indigo)', DRIVER_EN_ROUTE: 'var(--sys-teal)', ARRIVED: 'var(--sys-teal)', IN_PROGRESS: 'var(--sys-teal)',
  COMPLETED: 'var(--sys-green)', IMPLEMENTED: 'var(--sys-green)', RESOLVED: 'var(--sys-green)', VERIFIED: 'var(--sys-green)', CLOSED: 'var(--sys-gray)',
  CANCELLED: 'var(--sys-red)', REJECTED: 'var(--sys-gray)', FAILED: 'var(--sys-red)', NO_SHOW: 'var(--sys-purple)',
  P0: 'var(--sys-red)', P1: 'var(--sys-orange)', P2: 'var(--sys-blue)', P3: 'var(--sys-gray)', P4: 'var(--sys-gray)',
}
