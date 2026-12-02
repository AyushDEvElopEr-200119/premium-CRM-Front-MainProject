import { columnSamples, parseCsv, type ImportIssue, type ParsedSheet } from './leadImport'
import type { Rec, ServiceTier, Vehicle, VehicleClass, VehicleStatus } from './types'

export { columnSamples, parseCsv }
export type { ImportIssue, ParsedSheet }

export type FleetImportKind = 'types' | 'makes' | 'prices' | 'events' | 'vehicles'

type Field = { id: string; label: string; aliases: string[] }

const TIERS = ['service tier', 'tier', 'service']
const STATUS = ['status']

const TYPES: Field[] = [
  { id: 'name', label: 'Name', aliases: ['name', 'fleet type', 'type', 'class'] },
  { id: 'serviceTier', label: 'Service tier', aliases: TIERS },
  { id: 'example', label: 'Example vehicles', aliases: ['example', 'example vehicles', 'examples', 'vehicles'] },
  { id: 'passengers', label: 'Passengers', aliases: ['passengers', 'passenger', 'seats'] },
  { id: 'luggage', label: 'Luggage', aliases: ['luggage', 'bags', 'bag'] },
  { id: 'status', label: 'Status', aliases: STATUS },
]

const MAKES: Field[] = [
  { id: 'make', label: 'Make', aliases: ['make', 'manufacturer', 'brand'] },
  { id: 'country', label: 'Country', aliases: ['country', 'origin'] },
  { id: 'models', label: 'Models', aliases: ['models', 'model', 'models list'] },
  { id: 'serviceTier', label: 'Service tier', aliases: TIERS },
  { id: 'active', label: 'Available for new vehicles', aliases: ['available', 'available for new vehicles', 'active', 'for new vehicles'] },
]

const PRICES: Field[] = [
  { id: 'fleetType', label: 'Fleet type', aliases: ['fleet type', 'type', 'class', 'vehicle'] },
  { id: 'serviceTier', label: 'Service tier', aliases: TIERS },
  { id: 'status', label: 'Status', aliases: STATUS },
  { id: 'startMiles', label: 'Start miles', aliases: ['start miles', 'from miles', 'start', 'band start'] },
  { id: 'endMiles', label: 'End miles', aliases: ['end miles', 'to miles', 'end', 'band end'] },
  { id: 'price', label: 'Price per mile', aliases: ['price per mile', 'price', 'mile price', 'rate'] },
  { id: 'nightStart', label: 'Night start', aliases: ['night start', 'start night time', 'night from'] },
  { id: 'nightEnd', label: 'Night end', aliases: ['night end', 'end night time', 'night to'] },
  { id: 'nightSurcharge', label: 'Night surcharge', aliases: ['night surcharge', 'night time surcharge', 'night multiple'] },
  { id: 'hourlyPrice', label: 'Hourly price', aliases: ['hourly price', 'hourly', 'per hour'] },
  { id: 'stopChargePerMile', label: 'Stop charge per mile', aliases: ['stop charge per mile', 'stop charge', 'stop'] },
  { id: 'waitingChargePerHour', label: 'Waiting charge per hour', aliases: ['waiting charge per hour', 'waiting charge', 'waiting'] },
  { id: 'centralLondonCharge', label: 'Central London charge', aliases: ['central london charge', 'central london', 'zone 1', 'congestion'] },
  { id: 'airportPickupCharge', label: 'Airport pickup charge', aliases: ['airport pickup charge', 'airport pickup', 'airport pick up'] },
  { id: 'airportDropoffCharge', label: 'Airport dropoff charge', aliases: ['airport dropoff charge', 'airport drop off', 'airport dropoff'] },
]

const EVENTS: Field[] = [
  { id: 'name', label: 'Event name', aliases: ['event', 'event name', 'name'] },
  { id: 'start', label: 'Start date', aliases: ['start', 'start date', 'from'] },
  { id: 'end', label: 'End date', aliases: ['end', 'end date', 'to'] },
  { id: 'location', label: 'Location', aliases: ['location', 'venue', 'place'] },
  { id: 'latitude', label: 'Latitude', aliases: ['latitude', 'lat'] },
  { id: 'longitude', label: 'Longitude', aliases: ['longitude', 'lng', 'lon'] },
  { id: 'radiusMiles', label: 'Radius (miles)', aliases: ['radius', 'radius miles', 'radius (miles)'] },
  { id: 'pricingValue', label: 'Price', aliases: ['price', 'pricing value', 'amount', 'fixed amount'] },
  { id: 'status', label: 'Status', aliases: STATUS },
  { id: 'allFleetTypes', label: 'All fleet types', aliases: ['all fleet types', 'all types', 'every fleet type'] },
  { id: 'classes', label: 'Fleet types', aliases: ['fleet types', 'fleet type', 'types', 'classes'] },
]

const VEHICLES: Field[] = [
  { id: 'reg', label: 'Registration', aliases: ['registration', 'reg', 'plate', 'number plate', 'vrm'] },
  { id: 'make', label: 'Make', aliases: ['make', 'manufacturer'] },
  { id: 'model', label: 'Model', aliases: ['model'] },
  { id: 'fleetType', label: 'Fleet type', aliases: ['fleet type', 'type', 'class'] },
  { id: 'serviceTier', label: 'Service tier', aliases: TIERS },
  { id: 'operator', label: 'Operator', aliases: ['operator', 'company', 'owner'] },
  { id: 'year', label: 'Year', aliases: ['year', 'model year'] },
  { id: 'colour', label: 'Colour', aliases: ['colour', 'color'] },
  { id: 'status', label: 'Status', aliases: STATUS },
  { id: 'passengers', label: 'Passengers', aliases: ['passengers', 'seats'] },
  { id: 'luggage', label: 'Luggage', aliases: ['luggage', 'bags'] },
  { id: 'extraLuggage', label: 'Extra luggage', aliases: ['extra luggage', 'extra bags'] },
  { id: 'largeLuggage', label: 'Large luggage', aliases: ['large luggage', 'large bags'] },
]

export const FLEET_IMPORTS: Record<FleetImportKind, { title: string; noun: string; file: string; hint: string; fields: Field[]; required: string[]; sample: (string | number)[][] }> = {
  types: {
    title: 'Import fleet types',
    noun: 'fleet type',
    file: 'fleet-type-import-sample.csv',
    hint: 'Name, service tier, example vehicles, passengers and luggage',
    fields: TYPES,
    required: ['name', 'example'],
    sample: [
      ['Name', 'Service tier', 'Example vehicles', 'Passengers', 'Luggage', 'Status'],
      ['Business Saloon', 'Transfer', 'Mercedes E-Class', 3, 2, 'Active'],
      ['Executive Minibus', 'Any Car', 'Mercedes Sprinter', 16, 16, 'Active'],
    ],
  },
  makes: {
    title: 'Import vehicle makes',
    noun: 'make',
    file: 'vehicle-make-import-sample.csv',
    hint: 'Make, country, models and the service tier',
    fields: MAKES,
    required: ['make', 'country', 'models'],
    sample: [
      ['Make', 'Country', 'Models', 'Service tier', 'Available for new vehicles'],
      ['Mercedes-Benz', 'Germany', 'E-Class, S-Class', 'Transfer', 'Yes'],
      ['BMW', 'Germany', '5 Series, 7 Series', 'Chauffeur', 'Yes'],
    ],
  },
  prices: {
    title: 'Import fleet prices',
    noun: 'fleet price',
    file: 'fleet-price-import-sample.csv',
    hint: 'One row per mile band. Rows for the same fleet type become one price.',
    fields: PRICES,
    required: ['fleetType', 'startMiles', 'price'],
    sample: [
      ['Fleet type', 'Status', 'Start miles', 'End miles', 'Price per mile', 'Night start', 'Night end', 'Night surcharge', 'Hourly price', 'Stop charge per mile', 'Waiting charge per hour', 'Central London charge', 'Airport pickup charge', 'Airport dropoff charge'],
      ['Business Saloon', 'Active', 0, 10, 3, '23:00', '05:00', 1.3, 55, 1.5, 20, 15, 10, 10],
      ['Business Saloon', 'Active', 10, '', 2.5, '23:00', '05:00', 1.3, 55, 1.5, 20, 15, 10, 10],
    ],
  },
  events: {
    title: 'Import event prices',
    noun: 'event',
    file: 'event-price-import-sample.csv',
    hint: 'Event name, dates, location, radius and a fixed price',
    fields: EVENTS,
    required: ['name', 'start', 'end', 'location', 'radiusMiles', 'pricingValue'],
    sample: [
      ['Event name', 'Start date', 'End date', 'Location', 'Radius miles', 'Price', 'Status', 'All fleet types', 'Fleet types'],
      ['Wimbledon', '2026-07-01', '2026-07-14', 'Wimbledon, London', 5, 25, 'Active', 'No', 'Business Saloon'],
    ],
  },
  vehicles: {
    title: 'Import vehicles',
    noun: 'vehicle',
    file: 'vehicle-import-sample.csv',
    hint: 'Registration, make, model and fleet type. Add an operator column when you have more than one.',
    fields: VEHICLES,
    required: ['reg', 'make', 'model', 'fleetType'],
    sample: [
      ['Registration', 'Make', 'Model', 'Fleet type', 'Year', 'Colour', 'Status', 'Passengers', 'Luggage'],
      ['AB12 CDE', 'Mercedes-Benz', 'E-Class', 'Business Saloon', 2024, 'Black', 'Available', 3, 2],
    ],
  },
}

export function guessFleetMapping(kind: FleetImportKind, headers: string[]): string[] {
  const used = new Set<string>()
  return headers.map((header) => {
    const key = header.trim().toLowerCase()
    const field = FLEET_IMPORTS[kind].fields.find((item) => !used.has(item.id) && item.aliases.includes(key))
    if (!field) return ''
    used.add(field.id)
    return field.id
  })
}

export type FleetImportContext = {
  signedIn: boolean
  classes: VehicleClass[]
  operators: Rec[]
  makes: Rec[]
  prices: Rec[]
  events: Rec[]
  vehicles: Vehicle[]
}

function valueAt(row: string[], mapping: string[], field: string) {
  const index = mapping.indexOf(field)
  return index < 0 ? '' : (row[index] ?? '').trim()
}

function tierOf(value: string): ServiceTier | '' {
  const key = value.trim().toLowerCase().replace(/[\s_-]+/g, '')
  if (!key) return 'TRANSFER'
  if (key === 'anycar' || key === 'any') return 'ANY_CAR'
  if (key === 'transfer' || key === 'transfers') return 'TRANSFER'
  if (key === 'chauffeur' || key === 'chauffeurs') return 'CHAUFFEUR'
  return ''
}

function yes(value: string, fallback: boolean) {
  const key = value.trim().toLowerCase()
  if (!key) return fallback
  if (['yes', 'y', 'true', '1', 'active', 'available', 'on'].includes(key)) return true
  if (['no', 'n', 'false', '0', 'inactive', 'unavailable', 'off'].includes(key)) return false
  return fallback
}

function whole(value: string) {
  if (!/^-?\d+$/.test(value.trim())) return null
  return Number(value.trim())
}

function amount(value: string) {
  const n = Number(value.replace(/[£,\s]/g, ''))
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}

function isoDate(value: string) {
  const text = value.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  const match = text.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})$/)
  if (!match) return ''
  return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`
}

function activeStatus(value: string) {
  const key = value.trim().toLowerCase()
  if (!key || key === 'active') return 'Active'
  if (key === 'inactive') return 'Inactive'
  return ''
}

function matchClass(name: string, tier: string, classes: VehicleClass[], signedIn: boolean): { item?: VehicleClass; error?: string } {
  const key = name.trim().toLowerCase()
  if (!key) return { error: 'Choose a fleet type' }
  let hits = classes.filter((item) => item.name.trim().toLowerCase() === key && (!signedIn || item.apiId))
  const tierValue = tier.trim() ? tierOf(tier) : ''
  if (tier.trim() && !tierValue) return { error: `Service tier “${tier}” isn’t Transfer, Chauffeur or Any Car` }
  if (tierValue) hits = hits.filter((item) => (item.serviceTier ?? 'TRANSFER') === tierValue)
  if (hits.length === 1) return { item: hits[0] }
  if (!hits.length) return { error: `No fleet type named ${name}` }
  return { error: `More than one fleet type is named ${name}. Add a service tier column.` }
}

function typesFrom(sheet: ParsedSheet, mapping: string[], ctx: FleetImportContext) {
  const ready: Rec[] = []
  const issues: ImportIssue[] = []
  const seen = new Set(ctx.classes.map((item) => `${(item.serviceTier ?? 'TRANSFER').toLowerCase()}|${item.name.trim().toLowerCase()}`))
  sheet.rows.forEach((row, index) => {
    const line = index + 2
    const name = valueAt(row, mapping, 'name')
    const example = valueAt(row, mapping, 'example')
    const tier = tierOf(valueAt(row, mapping, 'serviceTier'))
    const passengers = whole(valueAt(row, mapping, 'passengers') || '3')
    const luggage = whole(valueAt(row, mapping, 'luggage') || '2')
    const statusText = valueAt(row, mapping, 'status')
    const status = !statusText ? 'ACTIVE' : statusText.toLowerCase() === 'inactive' ? 'INACTIVE' : statusText.toLowerCase() === 'active' ? 'ACTIVE' : ''
    const reason = !name || name.length < 2 || name.length > 80
      ? 'Name needs 2 to 80 characters'
      : !tier
        ? 'Service tier must be Transfer, Chauffeur or Any Car'
        : !example || example.length < 2 || example.length > 160
          ? 'Example vehicles need 2 to 160 characters'
          : passengers == null || passengers < 1 || passengers > 60
            ? 'Passengers must be from 1 to 60'
            : luggage == null || luggage < 0 || luggage > 60
              ? 'Luggage must be from 0 to 60'
              : !status
                ? 'Status must be Active or Inactive'
                : seen.has(`${tier.toLowerCase()}|${name.toLowerCase()}`)
                  ? 'A fleet type already uses that name for this service'
                  : ''
    if (reason) {
      issues.push({ row: line, name: name || `Row ${line}`, reason })
      return
    }
    seen.add(`${tier.toLowerCase()}|${name.toLowerCase()}`)
    ready.push({ id: 0, name, example, serviceTier: tier, passengers: passengers as number, luggage: luggage as number, status })
  })
  return { ready, issues }
}

function makesFrom(sheet: ParsedSheet, mapping: string[], ctx: FleetImportContext) {
  const ready: Rec[] = []
  const issues: ImportIssue[] = []
  const seen = new Set(ctx.makes.map((item) => `${String(item.serviceTier ?? 'TRANSFER').toLowerCase()}|${String(item.make ?? '').trim().toLowerCase()}`))
  sheet.rows.forEach((row, index) => {
    const line = index + 2
    const make = valueAt(row, mapping, 'make')
    const country = valueAt(row, mapping, 'country')
    const models = valueAt(row, mapping, 'models')
    const tier = tierOf(valueAt(row, mapping, 'serviceTier'))
    const active = yes(valueAt(row, mapping, 'active'), true)
    const key = `${tier.toLowerCase()}|${make.toLowerCase()}`
    const reason = !make || make.length > 80
      ? 'Enter the make'
      : !tier
        ? 'Service tier must be Transfer, Chauffeur or Any Car'
        : country.length < 2 || country.length > 80
          ? 'Enter the country'
          : !models.split(',').map((item) => item.trim()).filter(Boolean).length
            ? 'Enter at least one model'
            : seen.has(key)
              ? 'This make already exists for this service'
              : ''
    if (reason) {
      issues.push({ row: line, name: make || `Row ${line}`, reason })
      return
    }
    seen.add(key)
    ready.push({ id: 0, name: make, make, country, models, serviceTier: tier, active })
  })
  return { ready, issues }
}

function pricesFrom(sheet: ParsedSheet, mapping: string[], ctx: FleetImportContext) {
  const ready: Rec[] = []
  const issues: ImportIssue[] = []
  const priced = new Set(ctx.prices.map((item) => String(item.fleetTypeId ?? '')))
  type Group = { name: string; id: string; status: string; bands: { startMiles: number; endMiles: number | null; price: number }[]; charges: Record<string, string>; row: number }
  const groups = new Map<string, Group>()
  const chargeKeys = ['nightStart', 'nightEnd', 'nightSurcharge', 'hourlyPrice', 'stopChargePerMile', 'waitingChargePerHour', 'centralLondonCharge', 'airportPickupCharge', 'airportDropoffCharge'] as const
  const defaults: Record<(typeof chargeKeys)[number], string> = {
    nightStart: '23:00',
    nightEnd: '05:00',
    nightSurcharge: '1.3',
    hourlyPrice: '55',
    stopChargePerMile: '1.5',
    waitingChargePerHour: '20',
    centralLondonCharge: '15',
    airportPickupCharge: '10',
    airportDropoffCharge: '10',
  }
  sheet.rows.forEach((row, index) => {
    const line = index + 2
    const name = valueAt(row, mapping, 'fleetType')
    const found = matchClass(name, valueAt(row, mapping, 'serviceTier'), ctx.classes, ctx.signedIn)
    const start = whole(valueAt(row, mapping, 'startMiles'))
    const endText = valueAt(row, mapping, 'endMiles')
    const end = endText === '' ? null : whole(endText)
    const price = amount(valueAt(row, mapping, 'price'))
    const status = activeStatus(valueAt(row, mapping, 'status') || 'Active')
    const label = name || `Row ${line}`
    const reason = found.error
      ? found.error
      : start == null || start < 0
        ? 'Start miles must be a whole number from 0'
        : endText !== '' && (end == null || end <= (start as number))
          ? 'End miles must be greater than start miles. Leave it empty for no limit.'
          : price == null || price < 0
            ? 'Each band needs a price'
            : !status
              ? 'Status must be Active or Inactive'
              : ''
    if (reason || !found.item) {
      issues.push({ row: line, name: label, reason: reason || 'Choose a fleet type' })
      return
    }
    const id = found.item.apiId || found.item.id
    if (priced.has(id)) {
      issues.push({ row: line, name: label, reason: 'This fleet type already has a price' })
      return
    }
    const group = groups.get(id) ?? { name: found.item.name, id, status, bands: [], charges: { ...defaults }, row: line }
    group.bands.push({ startMiles: start as number, endMiles: end, price: price as number })
    if (!group.status) group.status = status
    for (const key of chargeKeys) {
      const raw = valueAt(row, mapping, key)
      if (raw) group.charges[key] = raw
    }
    groups.set(id, group)
  })
  for (const group of groups.values()) {
    const bands = [...group.bands].sort((a, b) => a.startMiles - b.startMiles || (a.endMiles ?? Infinity) - (b.endMiles ?? Infinity))
    let reason = ''
    for (let i = 0; i < bands.length; i++) {
      if (bands[i].endMiles == null && i !== bands.length - 1) reason = 'Only the last mile band can have no end miles'
      const previous = bands[i - 1]
      if (!reason && previous && (previous.endMiles == null || bands[i].startMiles < previous.endMiles)) reason = 'Mile bands must not overlap'
    }
    const night = /^(\d{1,2}):([0-5]\d)(?:\s*([AaPp][Mm]))?$/
    if (!reason && !night.test(group.charges.nightStart.trim())) reason = 'Start night time should look like 23:00 or 11:00 PM'
    if (!reason && !night.test(group.charges.nightEnd.trim())) reason = 'End night time should look like 05:00 or 05:00 AM'
    const surcharge = amount(group.charges.nightSurcharge)
    if (!reason && (surcharge == null || surcharge < 0 || surcharge > 100)) reason = 'Night surcharge is a multiple from 0 to 100'
    for (const key of chargeKeys) {
      if (reason || key === 'nightStart' || key === 'nightEnd' || key === 'nightSurcharge') continue
      const n = amount(group.charges[key])
      if (n == null || n < 0) reason = 'Each charge needs a price of 0 or more'
      else group.charges[key] = String(n)
    }
    if (reason) {
      issues.push({ row: group.row, name: group.name, reason })
      continue
    }
    ready.push({
      id: 0,
      name: group.name,
      fleetTypeId: group.id,
      status: group.status,
      bands: JSON.stringify(bands),
      nightStart: group.charges.nightStart.trim(),
      nightEnd: group.charges.nightEnd.trim(),
      nightSurcharge: surcharge as number,
      hourlyPrice: Number(group.charges.hourlyPrice),
      stopChargePerMile: Number(group.charges.stopChargePerMile),
      waitingChargePerHour: Number(group.charges.waitingChargePerHour),
      centralLondonCharge: Number(group.charges.centralLondonCharge),
      airportPickupCharge: Number(group.charges.airportPickupCharge),
      airportDropoffCharge: Number(group.charges.airportDropoffCharge),
    })
  }
  return { ready, issues }
}

function eventsFrom(sheet: ParsedSheet, mapping: string[], ctx: FleetImportContext) {
  const ready: Rec[] = []
  const issues: ImportIssue[] = []
  const seen = new Set(ctx.events.map((item) => `${String(item.name ?? '').trim().toLowerCase()}|${String(item.start ?? '')}`))
  sheet.rows.forEach((row, index) => {
    const line = index + 2
    const name = valueAt(row, mapping, 'name')
    const start = isoDate(valueAt(row, mapping, 'start'))
    const end = isoDate(valueAt(row, mapping, 'end'))
    const location = valueAt(row, mapping, 'location')
    const radius = amount(valueAt(row, mapping, 'radiusMiles'))
    const price = amount(valueAt(row, mapping, 'pricingValue'))
    const status = activeStatus(valueAt(row, mapping, 'status') || 'Active')
    const all = yes(valueAt(row, mapping, 'allFleetTypes'), false)
    const classes = valueAt(row, mapping, 'classes')
    const latText = valueAt(row, mapping, 'latitude')
    const lngText = valueAt(row, mapping, 'longitude')
    const lat = latText === '' ? null : amount(latText)
    const lng = lngText === '' ? null : amount(lngText)
    const names = classes.split(',').map((item) => item.trim()).filter(Boolean)
    let classReason = ''
    if (!all) {
      if (!names.length) classReason = 'Choose fleet types, or turn on all fleet types'
      else {
        for (const typeName of names) {
          const found = matchClass(typeName, '', ctx.classes, ctx.signedIn)
          if (found.error) classReason = found.error
        }
      }
    }
    const key = `${name.toLowerCase()}|${start}`
    const reason = name.length < 2 || name.length > 120
      ? 'Event name needs 2 to 120 characters'
      : !start
        ? 'Start date should be YYYY-MM-DD or DD/MM/YYYY'
        : !end
          ? 'End date should be YYYY-MM-DD or DD/MM/YYYY'
          : end < start
            ? 'End date is before the start'
            : location.length < 2 || location.length > 200
              ? 'Enter the location'
              : radius == null || radius <= 0
                ? 'Enter a radius above 0'
                : price == null || price < 0
                  ? 'Enter a price of 0 or more'
                  : !status
                    ? 'Status must be Active or Inactive'
                    : lat != null && (lat < -90 || lat > 90)
                      ? 'Latitude must be from -90 to 90'
                      : lng != null && (lng < -180 || lng > 180)
                        ? 'Longitude must be from -180 to 180'
                        : classReason
                          ? classReason
                          : seen.has(key)
                            ? 'This event is already listed'
                            : ''
    if (reason) {
      issues.push({ row: line, name: name || `Row ${line}`, reason })
      return
    }
    seen.add(key)
    ready.push({ id: 0, name, start, end, location, venue: location, latitude: lat ?? '', longitude: lng ?? '', radiusMiles: radius as number, pricingType: 'FIXED_AMOUNT', pricingValue: price as number, status, allFleetTypes: all, classes: all ? '' : names.join(', ') })
  })
  return { ready, issues }
}

function vehicleStatus(value: string): VehicleStatus | '' {
  const key = value.trim().toLowerCase()
  if (!key || key === 'available' || key === 'active') return 'Available'
  if (key === 'maintenance') return 'Maintenance'
  if (key === 'off road' || key === 'offroad' || key === 'inactive') return 'Off road'
  return ''
}

function vehiclesFrom(sheet: ParsedSheet, mapping: string[], ctx: FleetImportContext) {
  const ready: Rec[] = []
  const issues: ImportIssue[] = []
  const seen = new Set(ctx.vehicles.map((item) => item.reg.replace(/\s/g, '').toUpperCase()))
  const operators = ctx.operators.filter((item) => !ctx.signedIn || typeof item.apiId === 'string')
  sheet.rows.forEach((row, index) => {
    const line = index + 2
    const reg = valueAt(row, mapping, 'reg').toUpperCase()
    const make = valueAt(row, mapping, 'make')
    const model = valueAt(row, mapping, 'model')
    const found = matchClass(valueAt(row, mapping, 'fleetType'), valueAt(row, mapping, 'serviceTier'), ctx.classes, ctx.signedIn)
    const operatorName = valueAt(row, mapping, 'operator')
    const yearText = valueAt(row, mapping, 'year')
    const year = whole(yearText || String(new Date().getFullYear()))
    const status = vehicleStatus(valueAt(row, mapping, 'status'))
    const passengers = whole(valueAt(row, mapping, 'passengers') || '3')
    const luggage = whole(valueAt(row, mapping, 'luggage') || '2')
    const extra = whole(valueAt(row, mapping, 'extraLuggage') || '0')
    const large = whole(valueAt(row, mapping, 'largeLuggage') || '0')
    let operatorId = ''
    let operatorReason = ''
    if (ctx.signedIn) {
      if (operatorName) {
        const hits = operators.filter((item) => String(item.name ?? '').trim().toLowerCase() === operatorName.toLowerCase())
        if (hits.length === 1) operatorId = String(hits[0].apiId ?? '')
        else operatorReason = hits.length ? `More than one operator is named ${operatorName}` : `No operator named ${operatorName}`
      } else if (operators.length === 1) operatorId = String(operators[0].apiId ?? '')
      else operatorReason = operators.length ? 'Add an operator column' : 'Add an operator before importing vehicles'
    }
    const countOk = (n: number | null) => n != null && n >= 0 && n <= 60
    const reason = reg.length < 2 || reg.length > 20
      ? 'Enter the registration'
      : seen.has(reg.replace(/\s/g, ''))
        ? 'Another vehicle has this registration'
        : !make || make.length > 80
          ? 'Enter the make'
          : !model || model.length > 80
            ? 'Enter the model'
            : found.error || !found.item
              ? found.error || 'Choose a fleet type'
              : operatorReason
                ? operatorReason
                : year == null || year < 1990 || year > 2100
                  ? 'Use a year from 1990 to 2100'
                  : !status
                    ? 'Status must be Available, Maintenance or Off road'
                    : passengers == null || passengers < 1 || passengers > 60
                      ? 'Passengers must be from 1 to 60'
                      : !countOk(luggage) || !countOk(extra) || !countOk(large)
                        ? 'Luggage must be from 0 to 60'
                        : ''
    if (reason || !found.item) {
      issues.push({ row: line, name: reg || make || `Row ${line}`, reason })
      return
    }
    seen.add(reg.replace(/\s/g, ''))
    ready.push({
      id: 0,
      name: reg,
      reg,
      make,
      model,
      classId: found.item.id,
      operatorId,
      colour: valueAt(row, mapping, 'colour'),
      year: year as number,
      status,
      passengers: passengers as number,
      luggage: luggage as number,
      extraLuggage: extra as number,
      largeLuggage: large as number,
    })
  })
  return { ready, issues }
}

/** Turns a mapped spreadsheet into rows the fleet screens can save. Invalid lines are listed, not imported. */
export function fleetRows(kind: FleetImportKind, sheet: ParsedSheet, mapping: string[], ctx: FleetImportContext) {
  if (kind === 'types') return typesFrom(sheet, mapping, ctx)
  if (kind === 'makes') return makesFrom(sheet, mapping, ctx)
  if (kind === 'prices') return pricesFrom(sheet, mapping, ctx)
  if (kind === 'events') return eventsFrom(sheet, mapping, ctx)
  return vehiclesFrom(sheet, mapping, ctx)
}
