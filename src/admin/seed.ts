import { seoForms, seoRecords } from './seo/data'
import { quote } from './pricing'
import { seedForms, seedRecords } from './records'
import type { Account, Admin, AdminData, Airport, Booking, BookingStatus, Brand, ClassId, Customer, Driver, Invoice, Payment, ServiceType, SiteSettings, Vehicle, VehicleClass } from './types'

// Deterministic sample data. Dates are laid out around the moment the data is first
// created, so "Today" and "Upcoming" always have jobs in them.

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}
let r = rng(20261103)
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]
const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1))

const DAY = 86_400_000
const iso = (t: number) => {
  const d = new Date(t)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const dateOnly = (t: number) => iso(t).slice(0, 10)
/** Local midnight today + day offset + minutes (rounded to 5). */
const at = (now: number, dayOffset: number, minutes: number) => {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d.getTime() + dayOffset * DAY + Math.round(minutes / 5) * 5 * 60_000
}

export const classes: VehicleClass[] = [
  { id: 'saloon', name: 'Business Saloon', example: 'Mercedes E-Class', passengers: 3, luggage: 2, baseFare: 25, perMile: 2.6, hourly: 55, minFare: 45, serviceTier: 'TRANSFER', status: 'ACTIVE' },
  { id: 'executive', name: 'First Class', example: 'Mercedes S-Class', passengers: 3, luggage: 2, baseFare: 35, perMile: 3.4, hourly: 75, minFare: 65, serviceTier: 'CHAUFFEUR', status: 'ACTIVE' },
  { id: 'mpv', name: 'Business Van', example: 'Mercedes V-Class', passengers: 7, luggage: 6, baseFare: 30, perMile: 3.0, hourly: 65, minFare: 60, serviceTier: 'TRANSFER', status: 'ACTIVE' },
  { id: 'luxury', name: 'Luxury', example: 'Rolls-Royce Ghost', passengers: 3, luggage: 2, baseFare: 90, perMile: 6.5, hourly: 180, minFare: 180, serviceTier: 'CHAUFFEUR', status: 'ACTIVE' },
  { id: 'minibus', name: 'Executive Minibus', example: 'Mercedes Sprinter', passengers: 16, luggage: 16, baseFare: 60, perMile: 4.2, hourly: 95, minFare: 120, serviceTier: 'ANY_CAR', status: 'ACTIVE' },
]

export const airports: Airport[] = [
  { code: 'LHR', name: 'London Heathrow', pickupFee: 10, parking: 7 },
  { code: 'LGW', name: 'London Gatwick', pickupFee: 10, parking: 8 },
  { code: 'STN', name: 'London Stansted', pickupFee: 8, parking: 7 },
  { code: 'LTN', name: 'London Luton', pickupFee: 8, parking: 6 },
  { code: 'LCY', name: 'London City', pickupFee: 6, parking: 5 },
]

export const settings: SiteSettings = {
  company: 'Premium Transfers',
  supportEmail: 'support@example.com',
  supportPhone: '+44 20 7946 0000',
  address: '1 Example Street, London',
  vat: 20,
  meetGreet: 15,
  nightSurcharge: 10,
  freeWaiting: 45,
  waitingPerMin: 0.5,
  refPrefix: 'PT',
  emailConfirmations: true,
  smsDriverAlerts: true,
  autoAssign: false,
}

/** Demo sign-in. Shown on the login card; not a real account anywhere. */
export const DEMO_LOGIN = { email: 'admin@demo.test', password: 'demo1234' }

const places = [
  'The Savoy, Strand, WC2R 0EZ',
  'The Dorchester, Park Lane, W1K 1QA',
  'Claridge’s, Brook Street, W1K 4HR',
  'The Shard, 32 London Bridge St, SE1 9SG',
  'Canary Wharf, One Canada Square, E14 5AB',
  'King’s Cross St Pancras, N1C 4QP',
  'Mayfair, 25 Berkeley Square, W1J 6HN',
  'Kensington, 12 Cromwell Road, SW7 2HR',
  'Wimbledon, 40 Parkside, SW19 5NB',
  'Windsor Castle, Windsor, SL4 1NJ',
  'Oxford, Randolph Hotel, OX1 2LN',
  'Cambridge, Trinity Street, CB2 1TQ',
  'Excel London, Royal Victoria Dock, E16 1XL',
  'Wembley Stadium, HA9 0WS',
  'Chelsea, 18 Sloane Square, SW1W 8EG',
  'Richmond, 4 Hill Street, TW9 1TN',
  'Brighton, The Grand, BN1 2FW',
  'Southampton Cruise Terminal, SO14 3QN',
]

const first = ['James', 'Olivia', 'Mohammed', 'Sophie', 'Daniel', 'Amelia', 'Arjun', 'Emily', 'Lucas', 'Hannah', 'Omar', 'Grace', 'Henry', 'Aisha', 'Thomas', 'Chloe', 'William', 'Zara', 'Benjamin', 'Isla', 'Ravi', 'Lily', 'Samuel', 'Fatima', 'George', 'Mia', 'Adam', 'Ella']
const last = ['Smith', 'Khan', 'Patel', 'Williams', 'Brown', 'Taylor', 'Wilson', 'Ahmed', 'Evans', 'Thomas', 'Roberts', 'Walker', 'Wright', 'Clarke', 'Hughes', 'Ali', 'Green', 'Hall', 'Wood', 'Shah', 'Martin', 'Cooper', 'Singh', 'Lewis']

const accounts: Account[] = [
  { id: 1, company: 'Northbridge Capital', contact: 'Laura Bennett', email: 'travel@northbridge.example', phone: '+44 20 7946 0101', creditLimit: 15000, terms: 30, status: 'Active' },
  { id: 2, company: 'Helix Pharma UK', contact: 'Marcus Reid', email: 'ops@helixpharma.example', phone: '+44 20 7946 0102', creditLimit: 10000, terms: 30, status: 'Active' },
  { id: 3, company: 'Aurora Events', contact: 'Priya Nair', email: 'bookings@auroraevents.example', phone: '+44 20 7946 0103', creditLimit: 8000, terms: 14, status: 'Active' },
  { id: 4, company: 'Kingsway Legal LLP', contact: 'Edward Hale', email: 'pa@kingswaylegal.example', phone: '+44 20 7946 0104', creditLimit: 6000, terms: 30, status: 'On hold' },
  { id: 5, company: 'Meridian Hotels', contact: 'Sara Lindqvist', email: 'concierge@meridian.example', phone: '+44 20 7946 0105', creditLimit: 20000, terms: 45, status: 'Active' },
]

const vehicleSpecs: { make: string; model: string; classId: ClassId }[] = [
  { make: 'Mercedes-Benz', model: 'E-Class', classId: 'saloon' },
  { make: 'BMW', model: '5 Series', classId: 'saloon' },
  { make: 'Mercedes-Benz', model: 'E-Class', classId: 'saloon' },
  { make: 'Mercedes-Benz', model: 'S-Class', classId: 'executive' },
  { make: 'BMW', model: '7 Series', classId: 'executive' },
  { make: 'Mercedes-Benz', model: 'V-Class', classId: 'mpv' },
  { make: 'Mercedes-Benz', model: 'V-Class', classId: 'mpv' },
  { make: 'Rolls-Royce', model: 'Ghost', classId: 'luxury' },
  { make: 'Mercedes-Benz', model: 'Sprinter', classId: 'minibus' },
  { make: 'Mercedes-Benz', model: 'S-Class', classId: 'executive' },
  { make: 'Mercedes-Benz', model: 'E-Class', classId: 'saloon' },
  { make: 'Mercedes-Benz', model: 'V-Class', classId: 'mpv' },
]

const driverNames = ['Michael Turner', 'Ahmed Rahman', 'David Okafor', 'Peter Novak', 'Imran Hussain', 'Chris Barnes', 'Tomasz Kowal', 'Lee Harrison', 'Sunil Mehta', 'Gary Fletcher', 'Yusuf Demir', 'Paul Whitaker']
const driverAvatars = [5, 9, 15, 32, 33, 44, 47, 49, 52, 59, 68, null]

export function makeSeed(now = Date.now()): AdminData {
  r = rng(20261103)
  const vehicles: Vehicle[] = vehicleSpecs.map((v, i) => ({
    id: i + 1,
    ...v,
    reg: `${pick(['LB', 'LV', 'LN', 'LR', 'LK'])}${int(19, 25)} ${String.fromCharCode(65 + int(0, 25), 65 + int(0, 25), 65 + int(0, 25))}`,
    colour: pick(['Obsidian Black', 'Obsidian Black', 'Selenite Grey', 'Polar White']),
    year: int(2021, 2026),
    motExpiry: dateOnly(now + int(-10, 320) * DAY),
    insuranceExpiry: dateOnly(now + int(12, 340) * DAY),
    status: i === 10 ? 'Maintenance' : 'Available',
  }))

  const drivers: Driver[] = driverNames.map((name, i) => ({
    id: i + 1,
    name,
    phone: `+44 7700 900${String(int(0, 999)).padStart(3, '0')}`,
    email: `${name.split(' ')[0].toLowerCase()}@drivers.example`,
    avatar: driverAvatars[i],
    licence: `${name.split(' ')[1].slice(0, 5).toUpperCase().padEnd(5, '9')}${int(100000, 999999)}`,
    licenceExpiry: dateOnly(now + int(60, 2400) * DAY),
    pcoExpiry: dateOnly(now + (i === 3 ? 18 : i === 5 ? -4 : int(60, 900)) * DAY),
    joined: dateOnly(now - int(120, 2200) * DAY),
    rating: Math.round((4.5 + r() * 0.5) * 10) / 10,
    status: i === 11 ? 'Suspended' : i === 10 ? 'Off duty' : 'Active',
    vehicleId: i < 11 ? i + 1 : null,
  }))

  const brands: Brand[] = ['pt', 'pt', 'pt', 'pc', 'ac']
  const customers: Customer[] = Array.from({ length: 36 }, (_, i) => {
    const name = `${first[i % first.length]} ${pick(last)}`
    const accountId = i % 6 === 0 ? accounts[(i / 6) % accounts.length].id : null
    return {
      id: i + 1,
      name,
      email: `${name.toLowerCase().replace(/\s/g, '.')}@example.com`,
      phone: `+44 7700 900${String(int(0, 999)).padStart(3, '0')}`,
      brand: pick(brands),
      accountId,
      createdAt: iso(now - int(5, 600) * DAY),
      notes: '',
    }
  })

  const bookings: Booking[] = []
  const payments: Payment[] = []
  // Day offsets: a busy past fortnight, a full today, and the next ten days.
  for (let i = 0; i < 96; i++) {
    const day = i < 46 ? -int(1, 21) : i < 66 ? 0 : int(1, 10)
    const minutes = int(5 * 60, 23 * 60 + 30)
    const pickupT = at(now, day, minutes)
    const c = customers[int(0, customers.length - 1)]
    const service: ServiceType = pick(['Airport transfer', 'Airport transfer', 'Airport transfer', 'Point to point', 'Point to point', 'Hourly'])
    const ap = service === 'Airport transfer' ? pick(airports) : undefined
    const fromAirport = !!ap && r() < 0.55
    const place = pick(places)
    const classId = pick<ClassId>(['saloon', 'saloon', 'saloon', 'executive', 'executive', 'mpv', 'mpv', 'luxury', 'minibus'])
    const cls = classes.find((x) => x.id === classId)!
    const hours = service === 'Hourly' ? int(3, 8) : undefined
    const miles = service === 'Hourly' ? 0 : ap ? int(14, 48) : int(4, 60)
    const meetGreet = fromAirport && r() < 0.7
    const fare = quote({ service, classId, miles, hours, airport: ap?.code, meetGreet, pickupAt: iso(pickupT) }, classes, airports, settings).total

    let status: BookingStatus
    if (day < 0) status = r() < 0.08 ? 'Cancelled' : 'Completed'
    else if (day === 0) {
      const mins = (now - at(now, 0, 0)) / 60_000
      if (minutes < mins - 90) status = 'Completed'
      else if (minutes < mins - 20) status = 'In progress'
      else if (minutes < mins + 40) status = pick(['On the way', 'Assigned'])
      else status = pick(['Assigned', 'Assigned', 'Assigned', 'Confirmed', 'Pending'])
    } else status = day <= 2 ? pick(['Assigned', 'Assigned', 'Confirmed', 'Pending']) : pick(['Confirmed', 'Confirmed', 'Assigned', 'Pending'])

    const assigned = !['Pending', 'Confirmed', 'Cancelled'].includes(status)
    const fits = drivers.filter((d) => d.status === 'Active' && d.vehicleId && vehicles[d.vehicleId - 1].classId === classId && vehicles[d.vehicleId - 1].status === 'Available')
    const drv = assigned && fits.length ? pick(fits) : null
    // no chauffeur for this class (e.g. the only driver of that class is off duty): leave the job open
    if (assigned && !drv && status !== 'Completed') status = 'Confirmed'
    const payment = c.accountId ? 'Account' : pick(['Card', 'Card', 'Card', 'Cash'] as const)
    const paid = status === 'Cancelled' ? (payment === 'Card' ? 'Refunded' : 'Unpaid') : payment === 'Card' ? 'Paid' : status === 'Completed' && payment === 'Cash' ? 'Paid' : 'Unpaid'

    const id = i + 1
    // booked before pickup, and never in the future
    const bookedT = Math.min(pickupT - int(1, 14) * DAY - int(0, 600) * 60_000, now - int(10, 600) * 60_000)
    bookings.push({
      id,
      ref: `PT-${10240 + id}`,
      brand: c.brand,
      customerId: c.id,
      createdAt: iso(bookedT),
      pickupAt: iso(pickupT),
      service,
      pickup: ap && fromAirport ? `${ap.name} (${ap.code})` : place,
      dropoff: service === 'Hourly' ? 'As directed' : ap && !fromAirport ? `${ap.name} (${ap.code})` : pick(places.filter((p) => p !== place)),
      airport: ap?.code,
      flight: fromAirport ? `${pick(['BA', 'EK', 'QR', 'VS', 'AA', 'LH', 'EY'])}${int(10, 999)}` : undefined,
      meetGreet,
      hours,
      miles,
      classId,
      passengers: int(1, cls.passengers),
      luggage: int(0, cls.luggage),
      fare,
      status,
      driverId: drv?.id ?? null,
      vehicleId: drv?.vehicleId ?? null,
      payment,
      paid,
      notes: r() < 0.2 ? pick(['Child seat required', 'VIP — water and newspapers', 'Call on arrival', 'Extra luggage — golf bags']) : '',
      cancelReason: status === 'Cancelled' ? pick(['Customer changed plans', 'Flight cancelled', 'Duplicate booking']) : undefined,
    })

    if (payment !== 'Account' && (paid === 'Paid' || paid === 'Refunded')) {
      payments.push({
        id: payments.length + 1,
        ref: `PAY-${50100 + payments.length + 1}`,
        bookingId: id,
        customerId: c.id,
        amount: fare,
        method: payment,
        status: paid === 'Refunded' ? 'Refunded' : 'Succeeded',
        at: payment === 'Card' ? iso(bookedT) : iso(pickupT + 60 * 60_000),
      })
    }
  }

  // Last month's account work, already invoiced
  const invoices: Invoice[] = accounts.slice(0, 4).map((a, i) => {
    const amount = int(900, 4800)
    const issued = now - int(20, 40) * DAY
    const due = issued + a.terms * DAY
    const paid = i === 0 || i === 3
    return {
      id: i + 1,
      ref: `INV-${2026}${String(i + 101)}`,
      accountId: a.id,
      bookingIds: [],
      amount,
      issued: dateOnly(issued),
      due: dateOnly(due),
      status: paid ? 'Paid' : due < now ? 'Overdue' : 'Sent',
    }
  })

  const admins: Admin[] = [
    { id: 1, name: 'Demo Admin', username: 'demo', email: DEMO_LOGIN.email, password: DEMO_LOGIN.password, role: 'Super admin', brands: ['pt', 'ac', 'pc'], active: true, lastActive: iso(now) },
    { id: 2, name: 'Rachel Moore', username: 'rachel', email: 'rachel@ops.example', password: 'changeme', role: 'Dispatcher', brands: ['pt', 'ac'], active: true, lastActive: iso(now - 2 * 3600_000) },
    { id: 3, name: 'Kevin Doyle', username: 'kevin', email: 'kevin@ops.example', password: 'changeme', role: 'Dispatcher', brands: ['pt'], active: true, lastActive: iso(now - 26 * 3600_000) },
    { id: 4, name: 'Anita Sharma', username: 'anita', email: 'anita@accounts.example', password: 'changeme', role: 'Accounts', brands: ['pt', 'pc'], active: true, lastActive: iso(now - 3 * DAY) },
    { id: 5, name: 'Tom Price', username: 'tom', email: 'tom@ops.example', password: 'changeme', role: 'Viewer', brands: ['ac'], active: false, lastActive: iso(now - 40 * DAY) },
  ]

  const records = seedRecords(now, { drivers, accounts, bookings, customers })
  return { bookings, drivers, vehicles, customers, accounts, payments, invoices, classes, airports, admins, settings, records: { ...records, ...seoRecords() }, forms: { ...seedForms(), ...seoForms() } }
}

export { iso, dateOnly, DAY }
