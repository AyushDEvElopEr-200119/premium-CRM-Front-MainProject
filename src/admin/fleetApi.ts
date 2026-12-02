import { apiPage, apiSend } from './authApi'
import { classes as sampleClasses } from './seed'
import type { AdminData, FleetTypeStatus, Rec, ServiceTier, Val, Vehicle, VehicleClass, VehicleStatus } from './types'

/** Fleet types, vehicle makes, fleet prices, event prices, and vehicles. */

export const FLEET_RECORDS = ['makes', 'events', 'fleetPrices'] as const
export type FleetRecord = (typeof FLEET_RECORDS)[number]

export function isFleetRecord(coll: string): coll is FleetRecord {
  return (FLEET_RECORDS as readonly string[]).includes(coll)
}

export type FleetSnapshot = {
  classes: VehicleClass[]
  makes: Rec[]
  prices: Rec[]
  events: Rec[]
  /** Null when the vehicle list could not be loaded. */
  vehicles: Vehicle[] | null
  operators: Rec[]
  vehicleError?: string
  operatorError?: string
}

type ApiFleetType = {
  id: string
  name: string
  serviceTier: ServiceTier
  exampleVehicles: string
  passengers: number
  luggage: number
  status: FleetTypeStatus
  vehicleCount: number
}

type ApiMake = {
  id: string
  make: string
  country: string
  models: string[]
  serviceTier: ServiceTier
  availableForNewVehicles: boolean
}

type ApiBand = { startMiles: number; endMiles: number | null; price: number }

type ApiFleetPrice = {
  id: string
  fleetTypeId: string
  status: 'ACTIVE' | 'INACTIVE'
  nightStart: string
  nightEnd: string
  nightSurcharge: number
  hourlyPrice: number
  stopChargePerMile: number
  waitingChargePerHour: number
  centralLondonCharge: number
  airportPickupCharge: number
  airportDropoffCharge: number
  bands: ApiBand[]
}

type ApiEventType = { id: string; name: string | null; serviceTier: string | null }

type ApiEventPrice = {
  id: string
  eventName: string
  startDate: string
  endDate: string
  location: string
  latitude: number | null
  longitude: number | null
  radiusMiles: number
  pricingType: string
  pricingValue: number
  status: 'ACTIVE' | 'INACTIVE'
  allFleetTypes: boolean
  serviceTier?: ServiceTier
  fleetTypes: ApiEventType[]
}

type ApiVehicle = {
  id: string
  operatorId: string
  fleetTypeId: string | null
  plateNumber: string
  make: string
  model: string
  year: number
  color: string | null
  status: 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE'
  description: string | null
  benchmarkDescription: string | null
  passengers: number
  luggage: number
  extraLuggage: number
  largeLuggage: number
  amenities: string[] | null
  features: string[] | null
  facilities: string[] | null
  rearImage: string[] | null
  backImage: string[] | null
  insideSeatImage: string[] | null
  motExpiresAt: string | null
  insuranceExpiresAt: string | null
}

type ApiOperator = {
  id: string
  name: string
  legalName?: string | null
  email?: string | null
  phone?: string | null
  status: string
  serviceTiers?: string[] | null
  profile?: { contactName?: string; cities?: string; markets?: string; licences?: string } | null
}

const STATUS_TO_API: Record<VehicleStatus, ApiVehicle['status']> = {
  Available: 'ACTIVE',
  Maintenance: 'MAINTENANCE',
  'Off road': 'INACTIVE',
}
const STATUS_FROM_API: Record<ApiVehicle['status'], VehicleStatus> = {
  ACTIVE: 'Available',
  MAINTENANCE: 'Maintenance',
  INACTIVE: 'Off road',
}

function localId(uuid: string) {
  let hash = 2166136261
  for (let i = 0; i < uuid.length; i++) {
    hash ^= uuid.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) % 2_000_000_000 || 1
}

function message(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

async function listAll<T>(path: string): Promise<T[]> {
  const pageSize = 100
  const first = await apiPage<T>(`${path}?page=1&pageSize=${pageSize}`)
  const totalPages = first.pagination?.totalPages ?? 1
  if (totalPages <= 1) return first.items
  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      apiPage<T>(`${path}?page=${index + 2}&pageSize=${pageSize}`).then((page) => page.items),
    ),
  )
  return [...first.items, ...rest.flat()]
}

function fulfilled<T>(result: PromiseSettledResult<T>, fallback: string): T {
  if (result.status === 'rejected') throw result.reason instanceof Error ? result.reason : new Error(fallback)
  return result.value
}

/** Fare numbers stay on the class so quotations can still price a journey. The API stores the catalog, not those fares. */
export function classesFromApi(rows: ApiFleetType[], previous: VehicleClass[]): VehicleClass[] {
  const nameCount = new Map<string, number>()
  for (const row of rows) {
    const key = row.name.trim().toLowerCase()
    nameCount.set(key, (nameCount.get(key) ?? 0) + 1)
  }
  return rows.map((row) => {
    const key = row.name.trim().toLowerCase()
    const sample = nameCount.get(key) === 1 ? sampleClasses.find((item) => item.name.toLowerCase() === key) : undefined
    const id = sample?.id ?? row.id
    const prev = previous.find((item) => item.apiId === row.id) ?? previous.find((item) => item.id === id)
    const fare = prev ?? sample
    return {
      id,
      apiId: row.id,
      name: row.name,
      example: row.exampleVehicles,
      passengers: row.passengers,
      luggage: row.luggage,
      baseFare: fare?.baseFare ?? 25,
      perMile: fare?.perMile ?? 2.6,
      hourly: fare?.hourly ?? 55,
      minFare: fare?.minFare ?? 45,
      serviceTier: row.serviceTier,
      status: row.status,
      vehicleCount: row.vehicleCount,
    }
  })
}

function makeToRec(row: ApiMake): Rec {
  return {
    id: localId(row.id),
    apiId: row.id,
    make: row.make,
    country: row.country,
    models: Array.isArray(row.models) ? row.models.join(', ') : String(row.models ?? ''),
    serviceTier: row.serviceTier,
    active: row.availableForNewVehicles,
  }
}

function priceToRec(row: ApiFleetPrice): Rec {
  return {
    id: localId(row.id),
    apiId: row.id,
    fleetTypeId: row.fleetTypeId,
    status: row.status === 'INACTIVE' ? 'Inactive' : 'Active',
    bands: JSON.stringify(row.bands.map((band) => ({ startMiles: band.startMiles, endMiles: band.endMiles, price: band.price }))),
    nightStart: row.nightStart,
    nightEnd: row.nightEnd,
    nightSurcharge: row.nightSurcharge,
    hourlyPrice: row.hourlyPrice,
    stopChargePerMile: row.stopChargePerMile,
    waitingChargePerHour: row.waitingChargePerHour,
    centralLondonCharge: row.centralLondonCharge,
    airportPickupCharge: row.airportPickupCharge,
    airportDropoffCharge: row.airportDropoffCharge,
  }
}

function eventToRec(row: ApiEventPrice): Rec {
  const names = row.fleetTypes.map((type) => type.name).filter((name): name is string => !!name)
  return {
    id: localId(row.id),
    apiId: row.id,
    name: row.eventName,
    start: row.startDate,
    end: row.endDate,
    location: row.location,
    venue: row.location,
    latitude: row.latitude ?? '',
    longitude: row.longitude ?? '',
    radiusMiles: row.radiusMiles,
    pricingType: row.pricingType || 'FIXED_AMOUNT',
    pricingValue: row.pricingValue,
    status: row.status === 'INACTIVE' ? 'Inactive' : 'Active',
    allFleetTypes: row.allFleetTypes,
    serviceTier: row.serviceTier ?? row.fleetTypes.find((type) => type.serviceTier)?.serviceTier ?? 'TRANSFER',
    classes: row.allFleetTypes ? '' : names.join(', '),
  }
}

function day(value: string | null | undefined) {
  return value ? String(value).slice(0, 10) : ''
}

function joinList(values: string[] | null | undefined) {
  return (values ?? []).join(', ')
}

function photoField(paths: string[] | null | undefined) {
  const photos = (paths ?? []).filter(Boolean).map((src) => ({ name: src.split('/').pop() || 'Photo', src }))
  return photos.length ? JSON.stringify(photos) : ''
}

export function vehicleFromApi(row: ApiVehicle, classes: VehicleClass[]): Vehicle {
  const match = classes.find((item) => item.apiId === row.fleetTypeId || item.id === row.fleetTypeId)
  return {
    id: localId(row.id),
    apiId: row.id,
    operatorId: row.operatorId,
    make: row.make,
    model: row.model,
    reg: row.plateNumber,
    classId: match?.id ?? '',
    colour: row.color ?? '',
    year: row.year,
    motExpiry: day(row.motExpiresAt),
    insuranceExpiry: day(row.insuranceExpiresAt),
    status: STATUS_FROM_API[row.status] ?? 'Available',
    passengers: row.passengers,
    luggage: row.luggage,
    extraLuggage: row.extraLuggage,
    largeLuggage: row.largeLuggage,
    description: row.description ?? '',
    benchmarkDescription: row.benchmarkDescription ?? '',
    amenities: joinList(row.amenities),
    features: joinList(row.features),
    facilities: joinList(row.facilities),
    rearImages: photoField(row.rearImage),
    backImages: photoField(row.backImage),
    insideSeatImages: photoField(row.insideSeatImage),
  }
}

function operatorToRec(row: ApiOperator): Rec {
  const profile = row.profile ?? {}
  const city = String(profile.cities ?? '').split(',')[0]?.trim() ?? ''
  const status = row.status === 'ACTIVE' ? 'Active' : row.status === 'PENDING' ? 'Pending' : row.status === 'SUSPENDED' ? 'Paused' : row.status
  return {
    id: localId(row.id),
    apiId: row.id,
    name: row.name,
    legalName: row.legalName ?? '',
    email: row.email ?? '',
    phone: row.phone ?? '',
    contact: profile.contactName ?? '',
    city,
    coverage: profile.markets || city,
    kind: 'Partner',
    licence: profile.licences ?? '',
    factor: 100,
    status,
    serviceTiers: Array.isArray(row.serviceTiers) ? row.serviceTiers.join(',') : '',
  }
}

export function overlayFleet(current: AdminData, snap: FleetSnapshot): AdminData {
  const localFares = current.classes.filter((item) => !item.apiId)
  return {
    ...current,
    classes: snap.classes.length ? snap.classes : localFares.length ? localFares : sampleClasses.map((item) => ({ ...item })),
    vehicles: snap.vehicles === null ? current.vehicles : snap.vehicles,
    records: {
      ...current.records,
      makes: snap.makes,
      fleetPrices: snap.prices,
      events: snap.events,
      operators: snap.operators,
    },
  }
}

export async function loadFleet(previous: VehicleClass[]): Promise<FleetSnapshot> {
  const [types, makes, prices, events, vehicles, operators] = await Promise.allSettled([
    listAll<ApiFleetType>('/api/v1/fleet-types'),
    listAll<ApiMake>('/api/v1/vehicle-makes'),
    listAll<ApiFleetPrice>('/api/v1/fleet-prices'),
    listAll<ApiEventPrice>('/api/v1/event-prices'),
    listAll<ApiVehicle>('/api/v1/operators/vehicles'),
    listAll<ApiOperator>('/api/v1/operators'),
  ])
  const typeRows = fulfilled(types, 'Fleet types couldn’t be loaded')
  const makeRows = fulfilled(makes, 'Vehicle makes couldn’t be loaded')
  const priceRows = fulfilled(prices, 'Fleet prices couldn’t be loaded')
  const eventRows = fulfilled(events, 'Event prices couldn’t be loaded')
  const classes = classesFromApi(typeRows, previous)
  const priced = classes.length ? classes : previous
  return {
    classes,
    makes: makeRows.map(makeToRec),
    prices: priceRows.map(priceToRec),
    events: eventRows.map(eventToRec),
    vehicles: vehicles.status === 'fulfilled' ? vehicles.value.map((row) => vehicleFromApi(row, priced)) : null,
    operators: operators.status === 'fulfilled' ? operators.value.map(operatorToRec) : [],
    vehicleError: vehicles.status === 'rejected' ? message(vehicles.reason, 'Vehicles couldn’t be loaded') : undefined,
    operatorError: operators.status === 'rejected' ? message(operators.reason, 'Operators couldn’t be loaded') : undefined,
  }
}

export function createFleetType(body: { name: string; serviceTier: ServiceTier; exampleVehicles: string; passengers: number; luggage: number }) {
  return apiSend<ApiFleetType>('/api/v1/fleet-types', { method: 'POST', body: JSON.stringify(body) })
}

export function updateFleetType(id: string, body: { name: string; serviceTier: ServiceTier; exampleVehicles: string; passengers: number; luggage: number }) {
  return apiSend<ApiFleetType>(`/api/v1/fleet-types/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
}

export function setFleetTypeStatus(id: string, status: FleetTypeStatus) {
  return apiSend<ApiFleetType>(`/api/v1/fleet-types/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
}

function apiIdOf(row: Rec) {
  return typeof row.apiId === 'string' ? row.apiId : ''
}

function makeBody(row: Rec) {
  const models = String(row.models ?? '').split(',').map((item) => item.trim()).filter(Boolean)
  if (!models.length) throw new Error('Enter at least one model')
  const serviceTier = String(row.serviceTier || 'TRANSFER')
  if (serviceTier !== 'ANY_CAR' && serviceTier !== 'TRANSFER' && serviceTier !== 'CHAUFFEUR') throw new Error('Choose a service tier')
  return {
    make: String(row.make ?? '').trim(),
    country: String(row.country ?? '').trim(),
    models,
    serviceTier: serviceTier as ServiceTier,
    availableForNewVehicles: row.active !== false,
  }
}

/** Fleet type names to ids, among the fleet types of the event's brand (names repeat across brands). */
function resolveFleetTypeIds(raw: string, classes: VehicleClass[], tier: ServiceTier) {
  const names = raw.split(',').map((item) => item.trim()).filter(Boolean)
  if (!names.length) throw new Error('Choose fleet types, or turn on all fleet types')
  return names.map((name) => {
    const matches = classes.filter((item) => item.apiId && (item.serviceTier ?? 'TRANSFER') === tier && item.name.trim().toLowerCase() === name.toLowerCase())
    if (matches.length !== 1) throw new Error(matches.length ? `More than one fleet type is named ${name}` : `This brand has no fleet type named ${name}`)
    return matches[0].apiId as string
  })
}

function eventBody(row: Rec, classes: VehicleClass[]) {
  const allFleetTypes = row.allFleetTypes === true
  const tier = String(row.serviceTier || '')
  if (tier !== 'ANY_CAR' && tier !== 'TRANSFER' && tier !== 'CHAUFFEUR') throw new Error('Choose the brand')
  const body: Record<string, Val | string[]> = {
    eventName: String(row.name ?? '').trim(),
    startDate: String(row.start ?? ''),
    endDate: String(row.end ?? ''),
    location: String(row.location || row.venue || '').trim(),
    radiusMiles: Number(row.radiusMiles),
    pricingType: 'FIXED_AMOUNT',
    pricingValue: Number(row.pricingValue ?? 0),
    status: row.status === 'Inactive' ? 'INACTIVE' : 'ACTIVE',
    allFleetTypes,
    serviceTier: tier,
  }
  if (!allFleetTypes) body.fleetTypeIds = resolveFleetTypeIds(String(row.classes ?? ''), classes, tier)
  const hasLat = row.latitude !== '' && row.latitude != null
  const hasLng = row.longitude !== '' && row.longitude != null
  if (hasLat !== hasLng) throw new Error('Enter both latitude and longitude, or leave both empty')
  if (hasLat && hasLng) {
    body.latitude = Number(row.latitude)
    body.longitude = Number(row.longitude)
  }
  return body
}

function priceBody(row: Rec) {
  const fleetTypeId = String(row.fleetTypeId ?? '')
  if (!/^[0-9a-f-]{36}$/i.test(fleetTypeId)) throw new Error('Choose a fleet type saved on the server')
  let bands: { startMiles: number; endMiles: number | null; price: number }[] = []
  try {
    const parsed = JSON.parse(String(row.bands || '[]')) as { startMiles?: number; endMiles?: number | null; price?: number }[]
    if (!Array.isArray(parsed)) throw new Error('bands')
    bands = parsed.map((band) => ({
      startMiles: Number(band.startMiles),
      endMiles: band.endMiles == null ? null : Number(band.endMiles),
      price: Number(band.price),
    }))
  } catch {
    throw new Error('Mile bands couldn’t be read')
  }
  return {
    fleetTypeId,
    status: row.status === 'Inactive' ? 'INACTIVE' : 'ACTIVE',
    bands: bands.map((band) => ({
      startMiles: band.startMiles,
      price: band.price,
      ...(band.endMiles == null ? {} : { endMiles: band.endMiles }),
    })),
    nightStart: String(row.nightStart ?? '').trim(),
    nightEnd: String(row.nightEnd ?? '').trim(),
    nightSurcharge: Number(row.nightSurcharge),
    hourlyPrice: Number(row.hourlyPrice),
    stopChargePerMile: Number(row.stopChargePerMile),
    waitingChargePerHour: Number(row.waitingChargePerHour),
    centralLondonCharge: Number(row.centralLondonCharge),
    airportPickupCharge: Number(row.airportPickupCharge),
    airportDropoffCharge: Number(row.airportDropoffCharge),
  }
}

export async function saveFleetRecord(coll: FleetRecord, row: Rec, classes: VehicleClass[]): Promise<Rec> {
  const apiId = apiIdOf(row)
  if (coll === 'makes') {
    const body = makeBody(row)
    const saved = apiId
      ? await apiSend<ApiMake>(`/api/v1/vehicle-makes/${apiId}`, { method: 'PATCH', body: JSON.stringify(body) })
      : await apiSend<ApiMake>('/api/v1/vehicle-makes', { method: 'POST', body: JSON.stringify(body) })
    return makeToRec(saved)
  }
  if (coll === 'events') {
    const body = eventBody(row, classes)
    const saved = apiId
      ? await apiSend<ApiEventPrice>(`/api/v1/event-prices/${apiId}`, { method: 'PATCH', body: JSON.stringify(body) })
      : await apiSend<ApiEventPrice>('/api/v1/event-prices', { method: 'POST', body: JSON.stringify(body) })
    return eventToRec(saved)
  }
  const body = priceBody(row)
  const saved = apiId
    ? await apiSend<ApiFleetPrice>(`/api/v1/fleet-prices/${apiId}`, { method: 'PATCH', body: JSON.stringify(body) })
    : await apiSend<ApiFleetPrice>('/api/v1/fleet-prices', { method: 'POST', body: JSON.stringify(body) })
  return priceToRec(saved)
}

export function deleteFleetRecord(coll: FleetRecord, id: string) {
  const path = coll === 'makes' ? 'vehicle-makes' : coll === 'events' ? 'event-prices' : 'fleet-prices'
  return apiSend<{ id: string }>(`/api/v1/${path}/${id}`, { method: 'DELETE' })
}

type Photo = { name: string; src: string }

function parsePhotos(raw: string | undefined): Photo[] {
  const text = (raw ?? '').trim()
  if (!text) return []
  try {
    const parsed = JSON.parse(text) as { name?: string; src?: string }[]
    if (Array.isArray(parsed)) {
      return parsed.filter((item) => item && item.src).map((item) => ({ name: String(item.name || 'Photo'), src: String(item.src) }))
    }
  } catch {
    /* a name list has no file to upload */
  }
  return []
}

async function photoParts(raw: string | undefined) {
  const keep: string[] = []
  const files: File[] = []
  for (const photo of parsePhotos(raw)) {
    if (photo.src.startsWith('/uploads/')) {
      keep.push(photo.src)
      continue
    }
    if (!photo.src.startsWith('data:')) continue
    const blob = await (await fetch(photo.src)).blob()
    const type = blob.type === 'image/png' || blob.type === 'image/webp' ? blob.type : 'image/jpeg'
    const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'
    const base = photo.name.replace(/\.[a-z0-9]+$/i, '') || 'photo'
    files.push(new File([blob], `${base}.${ext}`, { type }))
  }
  return { keep, files }
}

function appendVehicle(body: FormData, vehicle: Vehicle, fleetTypeId: string) {
  body.append('fleetTypeId', fleetTypeId)
  body.append('plateNumber', vehicle.reg)
  body.append('make', vehicle.make)
  body.append('model', vehicle.model)
  body.append('year', String(vehicle.year))
  if (vehicle.colour.trim()) body.append('color', vehicle.colour.trim())
  if (vehicle.description?.trim()) body.append('description', vehicle.description.trim())
  if (vehicle.benchmarkDescription?.trim()) body.append('benchmarkDescription', vehicle.benchmarkDescription.trim())
  body.append('passengers', String(vehicle.passengers ?? 1))
  body.append('luggage', String(vehicle.luggage ?? 0))
  body.append('extraLuggage', String(vehicle.extraLuggage ?? 0))
  body.append('largeLuggage', String(vehicle.largeLuggage ?? 0))
  body.append('amenities', vehicle.amenities ?? '')
  body.append('features', vehicle.features ?? '')
  body.append('facilities', vehicle.facilities ?? '')
  if (vehicle.motExpiry) body.append('motExpiresAt', vehicle.motExpiry)
  if (vehicle.insuranceExpiry) body.append('insuranceExpiresAt', vehicle.insuranceExpiry)
}

/** Creates or updates a vehicle, including any new photos. */
export async function persistVehicle(vehicle: Vehicle, fleetTypeId: string) {
  const body = new FormData()
  appendVehicle(body, vehicle, fleetTypeId)
  const slots = [
    ['rearImage', vehicle.rearImages],
    ['backImage', vehicle.backImages],
    ['insideSeatImage', vehicle.insideSeatImages],
  ] as const
  if (!vehicle.apiId) {
    if (!vehicle.operatorId) throw new Error('Choose an operator')
    for (const [field, raw] of slots) {
      const parts = await photoParts(raw)
      for (const file of parts.files) body.append(field, file)
    }
    const created = await apiSend<ApiVehicle>(`/api/v1/operators/${vehicle.operatorId}/vehicles`, { method: 'POST', body })
    if (vehicle.status === 'Available') return created
    const statusBody = new FormData()
    statusBody.append('status', STATUS_TO_API[vehicle.status])
    return apiSend<ApiVehicle>(`/api/v1/operators/vehicles/${created.id}`, { method: 'PATCH', body: statusBody })
  }
  body.append('status', STATUS_TO_API[vehicle.status])
  for (const [field, raw] of slots) {
    const parts = await photoParts(raw)
    body.append(`${field}Keep`, parts.keep.join(','))
    for (const file of parts.files) body.append(field, file)
  }
  return apiSend<ApiVehicle>(`/api/v1/operators/vehicles/${vehicle.apiId}`, { method: 'PATCH', body })
}
