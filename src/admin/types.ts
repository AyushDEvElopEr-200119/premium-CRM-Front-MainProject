// Premium Transfers admin — data model. Everything is sample data held in the browser
// (see store.tsx); the shapes are kept close to what a transfer booking backend returns.

export type Brand = 'pt' | 'ac' | 'pc'

/** A fleet type id. The five originals are saloon, executive, mpv, luxury and minibus. */
export type ClassId = string

export type ServiceTier = 'ANY_CAR' | 'TRANSFER' | 'CHAUFFEUR'
export type FleetTypeStatus = 'ACTIVE' | 'INACTIVE'

export type VehicleClass = {
  id: ClassId
  name: string
  example: string
  passengers: number
  luggage: number
  baseFare: number
  perMile: number
  hourly: number
  minFare: number
  /** ANY_CAR, TRANSFER, or CHAUFFEUR. */
  serviceTier?: ServiceTier
  status?: FleetTypeStatus
  /** Set once this type is stored on the Premium API. */
  apiId?: string
  /** Vehicles on the server that use this type. */
  vehicleCount?: number
}

export type Airport = { code: string; name: string; pickupFee: number; parking: number }

export type ServiceType = 'Airport transfer' | 'Point to point' | 'Hourly'

export const bookingStatuses = ['Pending', 'Confirmed', 'Assigned', 'On the way', 'In progress', 'Completed', 'Cancelled'] as const
export type BookingStatus = (typeof bookingStatuses)[number]

export type PaymentMethod = 'Card' | 'Cash' | 'Account'
export type PaymentState = 'Paid' | 'Unpaid' | 'Refunded'

export type Booking = {
  id: number
  ref: string
  brand: Brand
  customerId: number
  createdAt: string
  pickupAt: string
  service: ServiceType
  pickup: string
  dropoff: string
  airport?: string
  flight?: string
  meetGreet: boolean
  hours?: number
  miles: number
  classId: ClassId
  passengers: number
  luggage: number
  fare: number
  status: BookingStatus
  driverId: number | null
  vehicleId: number | null
  payment: PaymentMethod
  paid: PaymentState
  notes: string
  cancelReason?: string
  /** Empty until sales confirm it, then Commercially confirmed, then Operationally ready. */
  handover?: '' | 'Commercially confirmed' | 'Operationally ready'
  /** Sales quotation this booking was converted from. */
  quoteId?: number
}

export type DriverStatus = 'Active' | 'Off duty' | 'Suspended'
export type Driver = {
  id: number
  name: string
  phone: string
  email: string
  avatar: number | null
  licence: string
  licenceExpiry: string
  pcoExpiry: string
  joined: string
  rating: number
  status: DriverStatus
  vehicleId: number | null
}

export type VehicleStatus = 'Available' | 'Maintenance' | 'Off road'
export type Vehicle = {
  id: number
  make: string
  model: string
  reg: string
  classId: ClassId
  colour: string
  year: number
  motExpiry: string
  insuranceExpiry: string
  status: VehicleStatus
  passengers?: number
  luggage?: number
  extraLuggage?: number
  largeLuggage?: number
  description?: string
  benchmarkDescription?: string
  amenities?: string
  features?: string
  facilities?: string
  rearImages?: string
  backImages?: string
  insideSeatImages?: string
  /** Set once this vehicle is stored on the Premium API. */
  apiId?: string
  /** Operator that owns the vehicle on the server. */
  operatorId?: string
}

export type Customer = {
  id: number
  /** The customer's id on the Premium API, once saved there. */
  apiId?: string
  /** Added here while signed in and not on the server yet (waiting to save, or no email). Kept when the list reloads. */
  pending?: boolean
  /** Has a website (B2C) login on the server. */
  login?: boolean
  name: string
  email: string
  phone: string
  brand: Brand
  accountId: number | null
  createdAt: string
  notes: string
  /** Low, Normal, High or Urgent. Older customers may not have one yet. */
  priority?: string
  /** VIP, Repeat, At risk or Do not contact. */
  flag?: string
}

export type AccountStatus = 'Active' | 'On hold'
export type Account = {
  id: number
  /** Set once the account is stored on the Premium API. */
  serverId?: number
  ref?: string
  company: string
  contact: string
  email: string
  phone: string
  creditLimit: number
  terms: number
  status: AccountStatus
  kind?: 'Corporate' | 'Agency'
  market?: string
  owner?: string
  maxPrice?: number
  costCentres?: string
  contractEnd?: string
}

export type PaymentStatus = 'Succeeded' | 'Pending' | 'Refunded' | 'Failed'
export type Payment = {
  id: number
  ref: string
  bookingId: number
  customerId: number
  amount: number
  method: PaymentMethod
  status: PaymentStatus
  at: string
}

export type InvoiceStatus = 'Draft' | 'Sent' | 'Paid' | 'Overdue'
export type Invoice = {
  id: number
  ref: string
  accountId: number
  bookingIds: number[]
  amount: number
  issued: string
  due: string
  status: InvoiceStatus
}

/** A built-in role, or one added under Roles & Permissions. */
export type Role = string
export type Admin = {
  id: number
  /** Set when this person signed in through the API. The id above stays local. */
  apiId?: string
  name: string
  email: string
  /** Staff sign-in name. Older saved admins may not have one yet. */
  username?: string
  password: string
  role: Role
  /** Brand ids this person can handle: pt, ac, pc. */
  brands?: string[]
  /** API permission keys from the server (quotation:approve, …). Absent for local demo admins. */
  permissions?: string[]
  active: boolean
  lastActive: string
}

export type SiteSettings = {
  company: string
  supportEmail: string
  supportPhone: string
  address: string
  vat: number
  meetGreet: number
  nightSurcharge: number
  freeWaiting: number
  waitingPerMin: number
  refPrefix: string
  emailConfirmations: boolean
  smsDriverAlerts: boolean
  autoAssign: boolean
}

/** A row in one of the simple list pages (enquiries, CMS, master data…); see resources.tsx. */
export type Val = string | number | boolean | null
export type Rec = { id: number; [key: string]: Val }

export type AdminData = {
  bookings: Booking[]
  drivers: Driver[]
  vehicles: Vehicle[]
  customers: Customer[]
  accounts: Account[]
  payments: Payment[]
  invoices: Invoice[]
  classes: VehicleClass[]
  airports: Airport[]
  admins: Admin[]
  settings: SiteSettings
  records: Record<string, Rec[]>
  forms: Record<string, Record<string, Val>>
}
