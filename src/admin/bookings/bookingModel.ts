/** A live booking (GET /api/v1/bookings), and what the dashboard makes of it. */

export type Chauffeur = { name: string; phone: string; vehicle: string; plate: string }

/** A booking made on the website (business database, GET /api/v1/bookings). */
export type LiveBooking = {
  id: string
  reference: string
  status: string
  pickupAt: string
  pickupAddress: string
  dropoffAddress: string | null
  hours: number | null
  passengers: number
  luggage: number
  flightNumber: string | null
  passengerName: string | null
  passengerPhone: string | null
  totalMinor: number | string
  currency: string
  createdAt: string
  channel?: string
  paymentStatus?: string
  payments?: { id: string; amountMinor: number; status: string; provider: string; providerRef: string | null; createdAt: string }[]
  distanceMeters?: number | null
  cancelReason?: string | null
  notes?: string | null
  stops?: { address: string }[]
  /** A driver sent through dispatch */
  driverId?: string | null
  priceBreakdown?: {
    /** Part of a multi-day booking: one reference for the customer, one row per trip and car */
    group?: { reference: string; part: number; parts: number; day: number; days: number; trip: number; date: string; totalMinor: number }
    /** The driver the office typed in, shown to the customer */
    chauffeur?: Chauffeur
    tripType?: 'ONE_WAY' | 'HOURLY' | 'MULTI_DAY' | 'WEDDING'
    wedding?: { service: 'HOURLY' | 'FULL_DAY'; hours: number; arrival?: string; ends?: string; ceremony: string; reception: string; bride?: string; groom?: string; childSeats?: number; extras?: string[]; smsUpdates?: boolean; plannerEmail?: string }
    vehicle?: number
    vehicles?: number
    fleetTypeName?: string
    passengerEmail?: string
    days?: number
    hoursPerDay?: number
    endsAt?: string
    returnAt?: string
    returnOf?: string
    deposit?: { amountMinor: number; balanceMinor: number; balanceDueDate: string }
    extras?: { code: string; quantity: number }[]
    lines?: { code: string; label: string; amountMinor: number }[]
  } | null
}

export const TRIP_LABEL = { ONE_WAY: 'One way', HOURLY: 'Hourly', MULTI_DAY: 'Multi-day', WEDDING: 'Wedding' } as const
export const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace('_', ' ')

export function tripText(b: LiveBooking) {
  const p = b.priceBreakdown ?? {}
  if (p.wedding) return `${p.wedding.service === 'FULL_DAY' ? `full day ${p.wedding.arrival ?? ''} to ${p.wedding.ends ?? ''}` : `${p.wedding.hours} hours`}${(p.vehicles ?? 1) > 1 ? ` · car ${p.vehicle} of ${p.vehicles}` : ''}`
  if (p.tripType === 'MULTI_DAY') return `${p.days ?? '?'} days × ${p.hoursPerDay ?? '?'} h`
  if (p.tripType === 'HOURLY') return `${b.hours ?? '?'} hours`
  if (p.returnOf) return `Return of ${p.returnOf}`
  return p.returnAt ? 'With return' : 'One way'
}

/** What a multi-day booking is doing, from its trips. */
export function statusOfEntry(rows: LiveBooking[]) {
  const active = rows.filter((b) => b.status !== 'CANCELLED')
  if (!active.length) return 'CANCELLED'
  const running = ['IN_PROGRESS', 'ARRIVED', 'DRIVER_EN_ROUTE'].find((s) => active.some((b) => b.status === s))
  if (running) return running
  if (active.some((b) => b.status === 'PENDING')) return 'PENDING'
  if (active.every((b) => b.status === active[0].status)) return active[0].status
  return 'CONFIRMED'
}
export const sumOf = (rows: LiveBooking[]) => {
  const active = rows.filter((b) => b.status !== 'CANCELLED')
  return (active.length ? active : rows).reduce((n, b) => n + Number(b.totalMinor), 0) / 100
}

/** Confirmed and not over yet. */
export const RUNNING = ['CONFIRMED', 'ASSIGNED', 'DRIVER_EN_ROUTE', 'ARRIVED', 'IN_PROGRESS']
