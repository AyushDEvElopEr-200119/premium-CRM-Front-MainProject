import type { Airport, ClassId, ServiceType, SiteSettings, VehicleClass } from './types'

export type QuoteInput = {
  service: ServiceType
  classId: ClassId
  miles: number
  hours?: number
  airport?: string
  meetGreet: boolean
  pickupAt: string
}

export type QuoteLine = { label: string; amount: number }

/** Night = pickups from 23:00 to 05:59. */
export const isNight = (iso: string) => {
  const h = new Date(iso).getHours()
  return h >= 23 || h < 6
}

/** Fare breakdown from the Settings → Pricing tables. Rounded to whole pounds like the live site's quotes. */
export function quote(q: QuoteInput, classes: VehicleClass[], airports: Airport[], s: SiteSettings) {
  const c = classes.find((x) => x.id === q.classId) ?? classes[0]
  const lines: QuoteLine[] = []

  if (q.service === 'Hourly') {
    const hours = Math.max(q.hours ?? 0, 2)
    lines.push({ label: `${hours} h × £${c.hourly}`, amount: hours * c.hourly })
  } else {
    const trip = c.baseFare + c.perMile * Math.max(q.miles, 0)
    lines.push({ label: `Journey (${q.miles} mi)`, amount: Math.max(trip, c.minFare) })
  }

  const ap = q.service === 'Airport transfer' ? airports.find((a) => a.code === q.airport) : undefined
  if (ap) {
    lines.push({ label: `${ap.code} pickup fee`, amount: ap.pickupFee })
    if (ap.parking) lines.push({ label: 'Airport parking', amount: ap.parking })
  }
  if (q.meetGreet) lines.push({ label: 'Meet & greet', amount: s.meetGreet })

  const sub = lines.reduce((t, l) => t + l.amount, 0)
  if (q.pickupAt && isNight(q.pickupAt) && s.nightSurcharge) lines.push({ label: `Night surcharge (${s.nightSurcharge}%)`, amount: (sub * s.nightSurcharge) / 100 })

  const total = Math.round(lines.reduce((t, l) => t + l.amount, 0))
  return { lines: lines.map((l) => ({ ...l, amount: Math.round(l.amount * 100) / 100 })), total }
}
