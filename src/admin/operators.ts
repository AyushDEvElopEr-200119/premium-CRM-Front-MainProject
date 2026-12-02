import { quote, type QuoteInput } from './pricing'
import type { Airport, ClassId, SiteSettings, VehicleClass } from './types'

export type Operator = {
  id: string
  name: string
  kind: 'Own fleet' | 'Partner'
  /** Applied to the fleet-price fare. Below 1 is cheaper than our own rate card. */
  factor: number
  classes: ClassId[] | 'all'
  note: string
}

export const OPERATORS: Operator[] = [
  { id: 'heathrow', name: 'Heathrow Executive Cars', kind: 'Partner', factor: 0.86, classes: ['saloon', 'executive', 'mpv'], note: 'Airport specialist. Saloon, First Class and V-Class.' },
  { id: 'capital', name: 'Capital MPV Hire', kind: 'Partner', factor: 0.82, classes: ['mpv', 'minibus'], note: 'V-Class and Sprinter for groups.' },
  { id: 'city', name: 'City Chauffeur Co', kind: 'Partner', factor: 0.93, classes: ['saloon', 'executive'], note: 'Central London, about 45 minutes’ notice.' },
  { id: 'pt', name: 'Premium Transfers', kind: 'Own fleet', factor: 1, classes: 'all', note: 'Our own chauffeurs and the rate card in Fleet Price.' },
  { id: 'south', name: 'South Coast Transfers', kind: 'Partner', factor: 1.04, classes: ['saloon', 'executive', 'mpv'], note: 'Gatwick, Brighton and Southampton.' },
  { id: 'sterling', name: 'Sterling Private Hire', kind: 'Partner', factor: 1.18, classes: ['executive', 'luxury'], note: 'First Class and luxury, at a premium.' },
  { id: 'mayfair', name: 'Mayfair Chauffeurs', kind: 'Partner', factor: 1.32, classes: ['luxury'], note: 'Rolls-Royce and similar, by request.' },
]

export type OperatorOffer = Operator & { price: number; example: string }

/** Every operator who can run this vehicle, cheapest first. Prices come from the live fare engine. */
export function operatorOffers(input: QuoteInput, classes: VehicleClass[], airports: Airport[], settings: SiteSettings): OperatorOffer[] {
  const base = quote(input, classes, airports, settings).total
  const example = classes.find((c) => c.id === input.classId)?.example ?? ''
  return OPERATORS.filter((op) => op.classes === 'all' || op.classes.includes(input.classId))
    .map((op) => ({ ...op, example, price: Math.max(1, Math.round(base * op.factor)) }))
    .sort((a, b) => a.price - b.price || a.name.localeCompare(b.name))
}
