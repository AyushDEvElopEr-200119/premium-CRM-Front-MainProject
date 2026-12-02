import { LEAD_OWNERS, LEAD_SOURCES, LEAD_STAGES } from './leads'
import { OPERATORS } from './operators'
import type { Account, Booking, Customer, Driver, Rec, Val } from './types'

// Sample rows for the simple list pages (enquiries, CMS, master data…). Deterministic,
// laid out around the moment the data is created, like seed.ts.

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const DAY = 86_400_000
const pad = (n: number) => String(n).padStart(2, '0')
const iso = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const day = (t: number) => iso(t).slice(0, 10)
/** Rounds to the quarter hour so times look like real bookings. */
const q15 = (t: number) => Math.round(t / 900_000) * 900_000

const people = ['Hannah Whitfield', 'Rahul Verma', 'Sophie Laurent', 'Marcus Grant', 'Leila Haddad', 'Oliver Bennett', 'Chen Wei', 'Aisha Bello', 'Jack Morrison', 'Nadia Petrova', 'Ethan Clarke', 'Priya Desai', 'Lucas Romero', 'Grace O’Neill', 'Samir Haddad', 'Emma Fischer', 'Daniel Osei', 'Isabella Rossi', 'Tom Hargreaves', 'Yasmin Ali']
const places = ['Heathrow Airport Terminal 5', 'Gatwick Airport North Terminal', 'Stansted Airport', 'London City Airport', 'Luton Airport', 'The Savoy, Strand WC2R', 'The Dorchester, Park Lane W1K', 'Canary Wharf E14', 'King’s Cross St Pancras N1C', 'Southampton Cruise Terminal', 'Oxford OX1', 'Cambridge CB2', 'Windsor SL4', 'Wembley Stadium HA9', 'Excel London E16', 'Mayfair W1J', 'Kensington SW7', 'Brighton BN1']
const classIds = ['saloon', 'executive', 'mpv', 'luxury', 'minibus']
const classNames: Record<string, string> = { saloon: 'Business Saloon', executive: 'First Class', mpv: 'Business MPV', luxury: 'Luxury', minibus: 'Minibus' }
const admins = ['Demo Admin', 'Rachel Moore', 'Kevin Doyle', 'Anita Sharma']

const email = (name: string, host = 'example.com') => `${name.toLowerCase().replace(/[^a-z ]/g, '').replace(/ /g, '.')}@${host}`
const phone = (i: number) => `+44 7700 900${String(i % 1000).padStart(3, '0')}`

export function seedRecords(now: number, ctx: { drivers: Driver[]; accounts: Account[]; bookings: Booking[]; customers: Customer[] }): Record<string, Rec[]> {
  const r = rng(77031)
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1))
  const ago = (maxDays: number) => iso(now - int(5, maxDays * 24 * 60) * 60_000)
  const ahead = (lo: number, hi: number) => iso(q15(now + int(lo * 24, hi * 24) * 3600_000))
  const journey = () => {
    const a = pick(places)
    let b = pick(places)
    while (b === a) b = pick(places)
    return { pickup: a, dropoff: b }
  }
  const many = (n: number, make: (i: number) => Omit<Rec, 'id'>) => Array.from({ length: n }, (_, i) => ({ id: n - i, ...make(i) }) as Rec).sort((a, b) => b.id - a.id)
  const person = (i: number) => {
    const name = people[(i * 7 + 3) % people.length]
    return { name, email: email(name), phone: phone(i * 13 + 7) }
  }

  const checkout = many(14, (i) => {
    const cls = pick(classIds)
    return { ref: `CHK-${4810 + i}`, ...person(i), ...journey(), pickupAt: ahead(1, 30), vehicle: cls, amount: int(65, 420), step: pick(['Payment failed', 'Card declined', '3-D Secure abandoned', 'Awaiting call-back']), status: pick(['New', 'New', 'Contacted', 'Converted', 'Lost']), receivedAt: ago(10), notes: '' }
  })
  const quote = many(16, (i) => ({ ref: `QE-${3320 + i}`, ...person(i + 3), service: pick(['Airport transfer', 'Point to point', 'Hourly', 'Wedding', 'Corporate event']), ...journey(), pickupAt: ahead(2, 60), passengers: int(1, 14), luggage: int(0, 10), vehicle: pick(classIds), status: pick(['New', 'New', 'Quoted', 'Converted', 'Closed']), receivedAt: ago(14), notes: pick(['Return journey needed', 'Child seat please', 'Flight lands late evening', '', '']) }))
  const contact = many(12, (i) => ({ ...person(i + 5), subject: pick(['Lost property', 'Invoice copy', 'Change booking time', 'Driver feedback', 'Partnership', 'General question']), message: pick(['I left an umbrella in the car on Tuesday evening, can you check?', 'Please send a VAT invoice for my last trip.', 'Can my pickup be moved 30 minutes earlier?', 'The chauffeur was excellent — thank you.', 'We are a hotel in Mayfair looking for a transport partner.', 'Do you cover Southampton cruise terminal?']), status: pick(['New', 'New', 'Replied', 'Closed']), receivedAt: ago(12) }))
  const carrier = many(9, (i) => {
    const name = people[(i * 5 + 1) % people.length]
    return { name, company: `${name.split(' ')[1]} ${pick(['Executive Cars', 'Chauffeurs Ltd', 'Travel', 'Private Hire'])}`, email: email(name), phone: phone(i * 3 + 40), city: pick(['London', 'Manchester', 'Birmingham', 'Bristol', 'Leeds', 'Edinburgh']), fleetSize: int(1, 25), vehicles: pick(['E-Class, V-Class', 'S-Class', 'V-Class, Sprinter', 'BMW 5 Series', 'E-Class']), operatorLicence: `PHV-${int(100000, 999999)}`, status: pick(['New', 'Under review', 'Approved', 'Rejected']), receivedAt: ago(30) }
  })
  const business = many(10, (i) => {
    const contactName = people[(i * 3 + 2) % people.length]
    return { company: pick(['Lumen Analytics', 'Blackfriars Bank', 'Orchid Hotels', 'Vantage Legal', 'Northwind Logistics', 'Pinnacle Events', 'Harbour Insurance', 'Atlas Consulting', 'Crescent Media', 'Sterling Pharma'].slice(i, i + 1)), contact: contactName, email: email(contactName, 'company.example'), phone: phone(i * 11 + 9), industry: pick(['Finance', 'Hospitality', 'Legal', 'Events', 'Pharma', 'Consulting']), monthlyTrips: int(10, 200), message: pick(['Looking for a monthly account for airport runs.', 'Need roadshow transport for 3 days in November.', 'Can you invoice us monthly with cost centres?', 'We want a dedicated chauffeur for our CEO.']), status: pick(['New', 'Contacted', 'Account opened', 'Closed']), receivedAt: ago(30) }
  })
  const chatAi = many(12, (i) => ({ ...person(i + 9), ...journey(), pickupAt: ahead(1, 20), passengers: int(1, 6), intent: pick(['Price check', 'Ready to book', 'Return trip', 'Group travel', 'Changing booking']), summary: pick(['Asked for a fixed price to Heathrow T5 for 2 passengers with 3 bags.', 'Wanted an MPV for a family of 5 with a child seat.', 'Compared Business Saloon and First Class for a client pickup.', 'Asked whether waiting time is free for delayed flights.', 'Wants a 4-hour hourly hire for a wedding.']), quotedPrice: int(55, 380), status: pick(['New', 'New', 'Followed up', 'Converted', 'Closed']), receivedAt: ago(7) }))
  const abandon = many(15, (i) => ({ ...person(i + 11), ...journey(), pickupAt: ahead(1, 25), vehicle: pick(classIds), amount: int(60, 460), step: pick(['Vehicle selection', 'Passenger details', 'Payment']), status: pick(['Not contacted', 'Not contacted', 'Email sent', 'Recovered', 'Lost']), abandonedAt: ago(6) }))

  const owners = LEAD_OWNERS.filter((o) => o !== 'Unassigned')
  const leads = many(16, (i) => {
    const stage = pick(LEAD_STAGES)
    const owner = stage === 'New' ? 'Unassigned' : pick(owners)
    const created = ago(21)
    return {
      ref: `LD-${2401 + i}`,
      ...person(i + 1),
      company: pick(['', '', 'Lumen Analytics', 'Orchid Hotels', 'Vantage Legal', 'Pinnacle Events', 'Harbour Insurance', 'Atlas Consulting']),
      source: pick(LEAD_SOURCES),
      owner,
      stage,
      value: int(80, 920),
      ...journey(),
      pickupAt: ahead(1, 40),
      vehicle: pick(classIds),
      createdAt: created,
      assignedAt: owner === 'Unassigned' ? '' : created,
      assignedBy: owner === 'Unassigned' ? '' : pick(admins),
      convertedRef: stage === 'Won' ? `PT-${10420 + i}` : '',
      notes: pick(['Asked for a meet and greet', 'Corporate account enquiry', 'Repeat traveller', 'Needs a child seat', '', '']),
    }
  })
  const leadSources: Rec[] = [
    { id: 8, name: 'Website', channel: 'Organic', budget: 0, active: true, notes: 'Quote form, contact form and booking chat' },
    { id: 7, name: 'Google Ads', channel: 'Paid', budget: 2400, active: true, notes: 'Airport and chauffeur keywords' },
    { id: 6, name: 'Phone', channel: 'Direct', budget: 0, active: true, notes: 'Calls to the reservations desk' },
    { id: 5, name: 'Referral', channel: 'Partner', budget: 400, active: true, notes: 'Customers and chauffeurs who pass a name on' },
    { id: 4, name: 'Partner', channel: 'Partner', budget: 800, active: true, notes: 'Hotels, concierges and travel agents' },
    { id: 3, name: 'WhatsApp', channel: 'Direct', budget: 0, active: true, notes: 'Messages to the booking number' },
    { id: 2, name: 'Event', channel: 'Event', budget: 1200, active: true, notes: 'Weddings, conferences and roadshows' },
    { id: 1, name: 'Walk-in', channel: 'Direct', budget: 0, active: false, notes: 'Desk at the Hounslow office' },
  ]
  const leadActivities = many(18, (i) => {
    const lead = leads[i % leads.length]
    return {
      lead: lead.name,
      leadRef: lead.ref,
      type: pick(['Call', 'Email', 'Meeting', 'Note', 'WhatsApp', 'Task']),
      summary: pick(['Confirmed the pickup terminal and flight number.', 'Sent a fixed-price quotation by email.', 'No answer — left a voicemail.', 'Asked for a V-Class and a child seat.', 'Hotel concierge introduced the guest.', 'Agreed a monthly account for airport runs.', 'Follow up after the proposal expires.']),
      outcome: pick(['Done', 'Done', 'No answer', 'Follow-up', 'Planned']),
      by: pick(admins),
      at: ago(14),
    }
  })

  const quotations = many(14, (i) => {
    const cls = pick(classIds)
    const sent = now - int(1, 20) * DAY
    const status = pick(['Draft', 'Sent', 'Sent', 'Accepted', 'Declined', 'Converted'])
    return { ref: `QT-${2026}${pad(i + 40)}`, ...person(i + 2), ...journey(), pickupAt: ahead(2, 45), vehicle: cls, passengers: int(1, 6), price: int(75, 650), validUntil: day(sent + 14 * DAY), status, paymentStatus: status === 'Converted' ? 'Paid' : status === 'Declined' ? 'Unpaid' : pick(['Unpaid', 'Unpaid', 'Paid']), operator: pick(OPERATORS).name, createdAt: iso(sent), notes: '' }
  })

  const jobs: Rec[] = [
    { id: 6, title: 'Executive Chauffeur (Self-employed)', department: 'Chauffeurs', location: 'London Heathrow', type: 'Self-employed', salary: '£28–£40 per hour', posted: day(now - 4 * DAY), closing: day(now + 26 * DAY), status: 'Open', description: 'Mercedes S-Class or E-Class, PCO licence and 3 years’ chauffeur experience required.' },
    { id: 5, title: 'Night Shift Dispatcher', department: 'Operations', location: 'Hounslow office', type: 'Full-time', salary: '£31,000 a year', posted: day(now - 9 * DAY), closing: day(now + 12 * DAY), status: 'Open', description: 'Run the overnight board, airport arrivals and driver allocation.' },
    { id: 4, title: 'Customer Service Advisor', department: 'Customer service', location: 'Hybrid, London', type: 'Full-time', salary: '£26,500 a year', posted: day(now - 15 * DAY), closing: day(now + 5 * DAY), status: 'Open', description: 'Phone, email and live chat support for bookings and corporate clients.' },
    { id: 3, title: 'MPV Chauffeur (Weekend)', department: 'Chauffeurs', location: 'Gatwick', type: 'Part-time', salary: '£25 per hour', posted: day(now - 30 * DAY), closing: day(now - 2 * DAY), status: 'Closed', description: 'V-Class driver for weekend airport and cruise transfers.' },
    { id: 2, title: 'Fleet Maintenance Coordinator', department: 'Fleet', location: 'Hounslow depot', type: 'Full-time', salary: '£33,000 a year', posted: day(now - 40 * DAY), closing: day(now - 10 * DAY), status: 'Closed', description: 'Book MOTs, services and repairs; keep the fleet on the road.' },
    { id: 1, title: 'Corporate Account Manager', department: 'Sales', location: 'London', type: 'Full-time', salary: '£42,000 + commission', posted: day(now - 1 * DAY), closing: day(now + 40 * DAY), status: 'Draft', description: 'Grow and look after our corporate travel accounts.' },
  ]
  const applications = many(16, (i) => {
    const name = people[(i * 9 + 4) % people.length]
    return { name, email: email(name), phone: phone(i * 17 + 3), job: pick(jobs.filter((j) => j.status !== 'Draft').map((j) => j.title as string)), experience: int(0, 15), pcoLicence: r() > 0.4, appliedAt: ago(25), status: pick(['New', 'New', 'Shortlisted', 'Interview', 'Hired', 'Rejected']), notes: '' }
  })

  const reminders = many(18, (i) => {
    const d = ctx.drivers[(i * 5) % ctx.drivers.length]
    return { driver: d.name, document: pick(['PCO licence', 'Driving licence', 'Vehicle MOT', 'Vehicle insurance', 'PCO vehicle licence']), channel: pick(['Email', 'SMS', 'WhatsApp']), sentAt: ago(45), sentBy: pick([...admins, 'Automatic']), status: r() > 0.12 ? 'Delivered' : 'Failed' }
  })

  const deferred = many(11, (i) => {
    const acc = ctx.accounts[i % ctx.accounts.length]
    const b = ctx.bookings[(i * 7) % ctx.bookings.length]
    return { account: acc.company, booking: b.ref, description: pick(['Waiting time — 25 mins', 'Car park charges', 'Extra stop on route', 'Congestion charge', 'Late-night surcharge', 'Additional luggage']), amount: pick([12.5, 18, 22, 35, 9.5, 15]), date: day(now - int(0, 25) * DAY), status: pick(['Pending', 'Pending', 'Invoiced', 'Waived']) }
  })

  const trade: Rec[] = [
    { id: 6, company: 'Mayfair Concierge Co.', contact: 'Isabelle Hart', email: 'isabelle@mayfairconcierge.example', phone: '+44 20 7946 0210', type: 'Concierge', commission: 10, bookingsMonth: 34, status: 'Active' },
    { id: 5, company: 'Globe Travel Agents', contact: 'Ravi Kapoor', email: 'ravi@globetravel.example', phone: '+44 20 7946 0211', type: 'Travel agent', commission: 12, bookingsMonth: 51, status: 'Active' },
    { id: 4, company: 'Thameside Hotel Group', contact: 'Helen Price', email: 'helen@thameside.example', phone: '+44 20 7946 0212', type: 'Hotel', commission: 8, bookingsMonth: 22, status: 'Active' },
    { id: 3, company: 'NorthStar Cars', contact: 'Gary Lowe', email: 'gary@northstarcars.example', phone: '+44 161 496 0213', type: 'Operator', commission: 15, bookingsMonth: 9, status: 'Paused' },
    { id: 2, company: 'Cruise Connect UK', contact: 'Maria Lopez', email: 'maria@cruiseconnect.example', phone: '+44 23 8049 0214', type: 'Travel agent', commission: 10, bookingsMonth: 18, status: 'Active' },
    { id: 1, company: 'Elite Events London', contact: 'Josh Turner', email: 'josh@eliteevents.example', phone: '+44 20 7946 0215', type: 'Events', commission: 7.5, bookingsMonth: 6, status: 'Active' },
  ]

  const makes: Rec[] = [
    ['Mercedes-Benz', 'E-Class, S-Class, V-Class, Sprinter, EQE', 'Germany'],
    ['BMW', '5 Series, 7 Series, i7, X5', 'Germany'],
    ['Audi', 'A6, A8, Q7', 'Germany'],
    ['Rolls-Royce', 'Ghost, Phantom, Cullinan', 'United Kingdom'],
    ['Bentley', 'Flying Spur, Bentayga', 'United Kingdom'],
    ['Range Rover', 'Autobiography, Sport', 'United Kingdom'],
    ['Tesla', 'Model S, Model X', 'United States'],
    ['Toyota', 'Prius+, Alphard', 'Japan'],
  ].map(([make, models, country], i, a) => ({ id: a.length - i, make, models, country, serviceTier: 'TRANSFER', active: make !== 'Toyota' }))

  const events: Rec[] = [
    { id: 6, name: 'Wimbledon Championships', venue: 'All England Club, SW19', location: 'Wimbledon, London', start: '2027-06-28', end: '2027-07-11', radiusMiles: 5, latitude: 51.4343, longitude: -0.214, pricingType: 'FIXED_AMOUNT', pricingValue: 15, allFleetTypes: false, classes: 'Business Saloon, First Class', uplift: 25, status: 'Active' },
    { id: 5, name: 'Royal Ascot', venue: 'Ascot Racecourse, SL5', location: 'Ascot Racecourse, SL5', start: '2027-06-15', end: '2027-06-19', radiusMiles: 8, latitude: 51.4089, longitude: -0.6714, pricingType: 'FIXED_AMOUNT', pricingValue: 25, allFleetTypes: false, classes: 'First Class, Luxury', uplift: 30, status: 'Active' },
    { id: 4, name: 'Christmas & New Year', venue: 'All journeys', location: 'London', start: day(now + 50 * DAY), end: day(now + 60 * DAY), radiusMiles: 30, pricingType: 'FIXED_AMOUNT', pricingValue: 20, allFleetTypes: true, classes: 'All classes', uplift: 50, status: 'Active' },
    { id: 3, name: 'NFL London Games', venue: 'Tottenham Hotspur Stadium, N17', location: 'Tottenham Hotspur Stadium, N17', start: day(now - 3 * DAY), end: day(now + 4 * DAY), radiusMiles: 3, pricingType: 'FIXED_AMOUNT', pricingValue: 12, allFleetTypes: false, classes: 'Business MPV, Minibus', uplift: 20, status: 'Active' },
    { id: 2, name: 'Silverstone Grand Prix', venue: 'Silverstone, NN12', location: 'Silverstone, NN12', start: '2026-07-03', end: '2026-07-05', radiusMiles: 10, pricingType: 'FIXED_AMOUNT', pricingValue: 35, allFleetTypes: true, classes: 'All classes', uplift: 35, status: 'Inactive' },
    { id: 1, name: 'Chelsea Flower Show', venue: 'Royal Hospital Chelsea, SW3', location: 'Royal Hospital Chelsea, SW3', start: '2026-05-19', end: '2026-05-23', radiusMiles: 2, pricingType: 'FIXED_AMOUNT', pricingValue: 10, allFleetTypes: false, classes: 'Business Saloon, First Class', uplift: 15, status: 'Inactive' },
  ]

  const fleetPrices: Rec[] = [
    { id: 2, fleetTypeId: 'saloon', status: 'Active', bands: JSON.stringify([{ startMiles: 0, endMiles: 10, price: 3 }, { startMiles: 10, price: 2.4 }]), nightStart: '23:00', nightEnd: '05:00', nightSurcharge: 1.3, hourlyPrice: 55, stopChargePerMile: 1.5, waitingChargePerHour: 20, centralLondonCharge: 15, airportPickupCharge: 10, airportDropoffCharge: 10 },
    { id: 1, fleetTypeId: 'executive', status: 'Active', bands: JSON.stringify([{ startMiles: 0, endMiles: 15, price: 4.5 }, { startMiles: 15, price: 3.2 }]), nightStart: '23:00', nightEnd: '05:00', nightSurcharge: 1.3, hourlyPrice: 75, stopChargePerMile: 2, waitingChargePerHour: 30, centralLondonCharge: 20, airportPickupCharge: 15, airportDropoffCharge: 15 },
  ]

  const complaints = many(10, (i) => {
    const b = ctx.bookings[(i * 11 + 3) % ctx.bookings.length]
    const c = ctx.customers.find((x) => x.id === b.customerId)
    const cat = pick(['Late pickup', 'Vehicle condition', 'Driver conduct', 'Billing', 'Wrong route', 'Lost property'])
    return { ref: `CMP-${1180 + i}`, customer: c?.name ?? 'Guest', booking: b.ref, category: cat, priority: pick(['Low', 'Medium', 'Medium', 'High']), receivedAt: ago(30), assignedTo: pick(admins), status: pick(['Open', 'Open', 'Investigating', 'Resolved', 'Closed']), details: { 'Late pickup': 'Driver arrived 25 minutes after the booked time; customer nearly missed the train.', 'Vehicle condition': 'Car interior was not clean and smelled of smoke.', 'Driver conduct': 'Driver was on the phone for most of the journey.', Billing: 'Charged waiting time even though the flight landed on time.', 'Wrong route': 'Driver took the M25 in heavy traffic despite customer asking for the M4.', 'Lost property': 'Customer left a laptop bag in the back seat.' }[cat] as string, resolution: '' }
  })

  const notifications = many(16, (i) => {
    const b = ctx.bookings[(i * 5 + 1) % ctx.bookings.length]
    const type = pick(['Booking', 'Booking', 'Driver', 'Payment', 'Enquiry', 'System'])
    const text: Record<string, [string, string]> = {
      Booking: ['New booking received', `${b.ref} · ${b.pickup.split(',')[0]} → ${b.dropoff.split(',')[0]}`],
      Driver: ['Driver document expiring', `${ctx.drivers[i % ctx.drivers.length].name}'s PCO licence expires within 30 days`],
      Payment: ['Payment received', `£${b.fare} card payment for ${b.ref}`],
      Enquiry: ['New quote enquiry', `${people[i % people.length]} asked for a price`],
      System: ['Daily backup completed', 'All booking data was backed up successfully'],
    }
    return { title: text[type][0], message: text[type][1], type, at: ago(4), read: i > 5 }
  })

  const broadcasts: Rec[] = [
    { id: 5, title: 'Heathrow T5 roadworks', message: 'Expect delays on the Western Perimeter Road this weekend. Allow 15 extra minutes for T5 pickups.', audience: 'All drivers', channel: 'Push', scheduledFor: iso(q15(now + 20 * 3600_000)), recipients: 12, status: 'Scheduled' },
    { id: 4, title: 'Winter offer — 10% off airport transfers', message: 'Book any airport transfer before 31 December and save 10% with code WINTER10.', audience: 'All customers', channel: 'Email', scheduledFor: iso(now - 3 * DAY), recipients: 36, status: 'Sent' },
    { id: 3, title: 'New monthly invoicing', message: 'From next month your invoice will include cost-centre references.', audience: 'Corporate accounts', channel: 'Email', scheduledFor: iso(now - 9 * DAY), recipients: 5, status: 'Sent' },
    { id: 2, title: 'Dress code reminder', message: 'Dark suit, white shirt and plain tie for all First Class and Luxury jobs.', audience: 'All drivers', channel: 'WhatsApp', scheduledFor: iso(now - 14 * DAY), recipients: 12, status: 'Sent' },
    { id: 1, title: 'Christmas rota', message: 'Please confirm your availability for 24–26 December by Friday.', audience: 'All drivers', channel: 'SMS', scheduledFor: '', recipients: 0, status: 'Draft' },
  ]

  const cmsPages: Rec[] = [
    ['Home', '/', 'Home', 'Premium Transfers — Chauffeur & Airport Transfers in London'],
    ['About Us', '/about-us', 'Default', 'About Premium Transfers'],
    ['Heathrow Airport Transfers', '/heathrow-airport-transfers', 'Airport', 'Heathrow Airport Transfers | Fixed Prices'],
    ['Gatwick Airport Transfers', '/gatwick-airport-transfers', 'Airport', 'Gatwick Airport Transfers | Meet & Greet'],
    ['Stansted Airport Transfers', '/stansted-airport-transfers', 'Airport', 'Stansted Airport Transfers'],
    ['Cruise Port Transfers', '/cruise-port-transfers', 'Service', 'Southampton & Dover Cruise Transfers'],
    ['Corporate Travel', '/corporate-travel', 'Service', 'Corporate Chauffeur Accounts'],
    ['Wedding Cars', '/wedding-cars', 'Service', 'Wedding Chauffeur Hire'],
    ['Our Fleet', '/our-fleet', 'Default', 'Our Fleet — Mercedes, BMW & Rolls-Royce'],
    ['Become A Carrier', '/become-a-carrier', 'Landing', 'Drive With Premium Transfers'],
    ['Contact Us', '/contact-us', 'Default', 'Contact Premium Transfers'],
    ['Terms & Conditions', '/terms-and-conditions', 'Default', 'Terms & Conditions'],
    ['Privacy Policy', '/privacy-policy', 'Default', 'Privacy Policy'],
  ].map(([title, slug, template, seo], i, a) => ({ id: a.length - i, title, slug, template, seoTitle: seo, metaDescription: `${title} with Premium Transfers — fixed prices, professional chauffeurs and 24/7 support.`, status: i === 7 ? 'Draft' : 'Published', updatedAt: ago(60), content: '' }))

  const categories: Rec[] = [
    ['Airport Guides', 'airport-guides', 'Terminal tips and pickup points'],
    ['Travel Tips', 'travel-tips', 'Getting around London and the UK'],
    ['Corporate Travel', 'corporate-travel', 'Advice for travel managers'],
    ['Events', 'events', 'Big events and how to get there'],
    ['Company News', 'company-news', 'Fleet updates and announcements'],
  ].map(([name, slug, description], i, a) => ({ id: a.length - i, name, slug, description, active: true }))

  const blogs: Rec[] = [
    ['Where to meet your chauffeur at Heathrow Terminal 5', 'Airport Guides', 'Published'],
    ['Gatwick North vs South: which terminal is your flight?', 'Airport Guides', 'Published'],
    ['10 tips for stress-free family airport transfers', 'Travel Tips', 'Published'],
    ['How corporate accounts save your team time', 'Corporate Travel', 'Published'],
    ['Getting to Wimbledon without the queues', 'Events', 'Published'],
    ['Meet our new Mercedes EQE electric saloons', 'Company News', 'Published'],
    ['Southampton cruise terminals explained', 'Travel Tips', 'Draft'],
    ['What is meet & greet and is it worth it?', 'Airport Guides', 'Draft'],
  ].map(([title, category, status], i, a) => ({ id: a.length - i, title, slug: `/blog/${String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}`, category, author: pick(admins), status, publishedAt: status === 'Published' ? day(now - (i + 1) * 9 * DAY) : '', excerpt: '', content: '' }))

  const menus: Rec[] = [
    ['Home', '/', 'Header', 1],
    ['Airport Transfers', '/heathrow-airport-transfers', 'Header', 2],
    ['Our Fleet', '/our-fleet', 'Header', 3],
    ['Corporate', '/corporate-travel', 'Header', 4],
    ['Blog', '/blog', 'Header', 5],
    ['Contact', '/contact-us', 'Header', 6],
    ['About Us', '/about-us', 'Footer', 1],
    ['Become A Carrier', '/become-a-carrier', 'Footer', 2],
    ['Cruise Transfers', '/cruise-port-transfers', 'Footer', 3],
    ['Terms & Conditions', '/terms-and-conditions', 'Footer legal', 1],
    ['Privacy Policy', '/privacy-policy', 'Footer legal', 2],
  ].map(([label, url, location, order], i, a) => ({ id: a.length - i, label, url, location, order, newTab: false, active: true }))

  const redirects: Rec[] = [
    ['/heathrow', '/heathrow-airport-transfers', '301', 412],
    ['/gatwick', '/gatwick-airport-transfers', '301', 268],
    ['/fleet', '/our-fleet', '301', 95],
    ['/careers', '/become-a-carrier', '302', 37],
    ['/blog/heathrow-t5-pickup', '/blog/where-to-meet-your-chauffeur-at-heathrow-terminal-5', '301', 54],
  ].map(([from, to, type, hits], i, a) => ({ id: a.length - i, from, to, type, hits, active: true }))

  const links: Rec[] = [
    ['Book online', 'https://www.premiumtransfer.co.uk/book', 'Booking widget', 1840],
    ['Driver app (Android)', 'https://play.google.com/store', 'App', 96],
    ['Driver app (iOS)', 'https://apps.apple.com', 'App', 71],
    ['Facebook', 'https://facebook.com', 'Social', 230],
    ['Instagram', 'https://instagram.com', 'Social', 410],
    ['Trustpilot reviews', 'https://uk.trustpilot.com', 'Partner', 655],
    ['Corporate account form', 'https://www.premiumtransfer.co.uk/corporate-travel', 'Internal', 88],
  ].map(([title, url, group, clicks], i, a) => ({ id: a.length - i, title, url, group, clicks, active: true }))

  const markups: Rec[] = [
    { id: 6, name: 'Weekend uplift', appliesTo: 'Day of week', target: 'Saturday, Sunday', kind: 'Percent', value: 10, start: '', end: '', active: true },
    { id: 5, name: 'Late-night (23:00–06:00)', appliesTo: 'Time band', target: '23:00–05:59', kind: 'Percent', value: 15, start: '', end: '', active: true },
    { id: 4, name: 'Heathrow congestion', appliesTo: 'Airport', target: 'LHR', kind: 'Fixed', value: 5, start: '', end: '', active: true },
    { id: 3, name: 'Luxury class premium', appliesTo: 'Vehicle class', target: 'Luxury', kind: 'Percent', value: 8, start: '', end: '', active: true },
    { id: 2, name: 'Bank holiday', appliesTo: 'Date range', target: 'UK bank holidays', kind: 'Percent', value: 20, start: day(now + 52 * DAY), end: day(now + 55 * DAY), active: true },
    { id: 1, name: 'Fuel surcharge', appliesTo: 'All journeys', target: 'All', kind: 'Fixed', value: 2.5, start: '', end: '', active: false },
  ]
  const discounts: Rec[] = [
    { id: 6, code: 'WELCOME10', description: '10% off your first booking', kind: 'Percent', value: 10, minSpend: 0, used: 184, maxUses: 0, expires: day(now + 120 * DAY), active: true },
    { id: 5, code: 'WINTER10', description: 'Winter airport transfers', kind: 'Percent', value: 10, minSpend: 50, used: 37, maxUses: 500, expires: day(now + 58 * DAY), active: true },
    { id: 4, code: 'RETURN15', description: '£15 off return journeys', kind: 'Fixed', value: 15, minSpend: 120, used: 62, maxUses: 0, expires: day(now + 200 * DAY), active: true },
    { id: 3, code: 'CORP5', description: 'Corporate referral', kind: 'Percent', value: 5, minSpend: 0, used: 12, maxUses: 100, expires: '', active: true },
    { id: 2, code: 'SUMMER20', description: 'Summer sale', kind: 'Percent', value: 20, minSpend: 80, used: 410, maxUses: 400, expires: day(now - 60 * DAY), active: false },
    { id: 1, code: 'CRUISE25', description: '£25 off cruise transfers', kind: 'Fixed', value: 25, minSpend: 150, used: 9, maxUses: 50, expires: day(now + 90 * DAY), active: true },
  ]

  // WhatsApp threads: one row per message, grouped by contact on the page
  const wa: Rec[] = []
  const chats: [string, string, [boolean, string][]][] = [
    [people[0], phone(1), [[false, 'Hi, is my driver on the way? Booking PT-10251'], [true, 'Good morning! Yes, Michael is 10 minutes away in a black E-Class.'], [false, 'Perfect, thank you']]],
    [ctx.drivers[1].name, ctx.drivers[1].phone, [[true, 'Can you take a T5 pickup at 14:30 today?'], [false, 'Yes no problem'], [true, 'Thanks — job sent to your app.']]],
    [people[4], phone(4), [[false, 'Do you have a car seat for a 2 year old?'], [true, 'We do — I’ve added a child seat to your booking free of charge.']]],
    [people[7], phone(7), [[false, 'My flight is delayed by 2 hours, BA 117'], [true, 'No problem, we track flights automatically. Your driver will be there when you land.'], [false, 'Great 👍']]],
    [ctx.drivers[4].name, ctx.drivers[4].phone, [[false, 'Stuck on the M25, about 15 min late for the Savoy job'], [true, 'Thanks for the heads-up, I’ll let the customer know.']]],
  ]
  chats.forEach(([name, ph, msgs], ci) =>
    msgs.forEach(([out, text], mi) => wa.push({ id: wa.length + 1, contact: name, phone: ph, outgoing: out, text, at: iso(now - (ci * 5 + 3) * 3600_000 + mi * 4 * 60_000), read: ci > 1 || out })),
  )

  const operatorMeta: Record<string, { contact: string; city: string; coverage: string; vehicles: string; licence: string }> = {
    heathrow: { contact: 'Priya Shah', city: 'Hounslow', coverage: 'Heathrow and west London', vehicles: 'Saloon, First Class, V-Class', licence: 'PHV-184220' },
    capital: { contact: 'James Okonkwo', city: 'London', coverage: 'Groups, MPV and minibus', vehicles: 'V-Class, Sprinter', licence: 'PHV-220418' },
    city: { contact: 'Helen Price', city: 'London', coverage: 'Central London, 45 minutes’ notice', vehicles: 'Saloon, First Class', licence: 'PHV-193004' },
    pt: { contact: 'Demo Admin', city: 'Hounslow', coverage: 'Own fleet, all vehicle classes', vehicles: 'Saloon, First Class, V-Class, Luxury, Minibus', licence: 'PHV-100001' },
    south: { contact: 'Mark Ellis', city: 'Crawley', coverage: 'Gatwick, Brighton and Southampton', vehicles: 'Saloon, First Class, V-Class', licence: 'PHV-241776' },
    sterling: { contact: 'Claire Dunn', city: 'London', coverage: 'First Class and luxury', vehicles: 'S-Class, Luxury', licence: 'PHV-255910' },
    mayfair: { contact: 'Hugo Lang', city: 'London', coverage: 'Rolls-Royce, by request', vehicles: 'Rolls-Royce Ghost', licence: 'PHV-268331' },
  }
  const operators = OPERATORS.map((op, i) => {
    const meta = operatorMeta[op.id]
    return { id: OPERATORS.length - i, name: op.name, kind: op.kind, contact: meta.contact, email: email(meta.contact, 'operators.example'), phone: phone(80 + i), city: meta.city, coverage: meta.coverage, vehicles: meta.vehicles, factor: Math.round(op.factor * 100), licence: meta.licence, status: 'Active' } as Rec
  })
  const vehicleSeed: [string, string, string, string, number, string][] = [
    ['Heathrow Executive Cars', 'HX21 HEC', 'saloon', 'Mercedes E-Class', 3, 'Available'],
    ['Heathrow Executive Cars', 'HX70 SFE', 'executive', 'Mercedes S-Class', 3, 'On job'],
    ['Capital MPV Hire', 'CA19 MPV', 'mpv', 'Mercedes V-Class', 7, 'Available'],
    ['Capital MPV Hire', 'CA22 SPR', 'minibus', 'Mercedes Sprinter', 16, 'Available'],
    ['City Chauffeur Co', 'CC18 ECL', 'saloon', 'Mercedes E-Class', 3, 'Available'],
    ['Premium Transfers', 'PT70 OWN', 'executive', 'Mercedes S-Class', 3, 'Available'],
    ['South Coast Transfers', 'SC21 GAT', 'saloon', 'Mercedes E-Class', 3, 'Off road'],
    ['Sterling Private Hire', 'ST22 SLX', 'luxury', 'Mercedes S-Class', 3, 'Available'],
    ['Mayfair Chauffeurs', 'MF21 GHO', 'luxury', 'Rolls-Royce Ghost', 3, 'Available'],
  ]
  const operatorVehicles = vehicleSeed.map((row, i) => ({ id: vehicleSeed.length - i, operator: row[0], registration: row[1], vehicle: row[2], make: row[3], seats: row[4], status: row[5] }) as Rec)
  const operatorCompliance = OPERATORS.flatMap((op, i) => {
    const licence = operatorMeta[op.id].licence
    const expiring = op.id === 'south'
    return [
      { id: i * 2 + 2, operator: op.name, document: 'Operator licence', reference: licence, expires: day(now + (expiring ? 12 : 420) * DAY), status: expiring ? 'Expiring' : 'Valid' },
      { id: i * 2 + 1, operator: op.name, document: 'Insurance', reference: `INS-${licence.slice(4)}`, expires: day(now + 300 * DAY), status: 'Valid' },
    ] as Rec[]
  }).sort((a, b) => Number(b.id) - Number(a.id))
  const operatorJobs = [
    { id: 4, ref: 'OJ-3104', operator: 'Heathrow Executive Cars', pickup: 'Heathrow Airport Terminal 5', dropoff: 'The Dorchester, Park Lane W1K', pickupAt: ahead(1, 2), vehicle: 'saloon', fare: 114, status: 'Offered' },
    { id: 3, ref: 'OJ-3103', operator: 'Capital MPV Hire', pickup: 'The Savoy, Strand WC2R', dropoff: 'Luton Airport', pickupAt: ahead(2, 4), vehicle: 'mpv', fare: 168, status: 'Accepted' },
    { id: 2, ref: 'OJ-3102', operator: 'City Chauffeur Co', pickup: 'Mayfair W1J', dropoff: 'London City Airport', pickupAt: ahead(1, 3), vehicle: 'executive', fare: 92, status: 'Offered' },
    { id: 1, ref: 'OJ-3101', operator: 'South Coast Transfers', pickup: 'Gatwick Airport North Terminal', dropoff: 'Brighton BN1', pickupAt: ago(3), vehicle: 'saloon', fare: 86, status: 'Completed' },
  ] as Rec[]
  const operatorSettlements = [
    { id: 3, operator: 'Heathrow Executive Cars', period: 'October 2026', jobs: 22, amount: 2840, status: 'Due' },
    { id: 2, operator: 'Capital MPV Hire', period: 'October 2026', jobs: 9, amount: 1460, status: 'Due' },
    { id: 1, operator: 'City Chauffeur Co', period: 'September 2026', jobs: 14, amount: 1710, status: 'Paid' },
  ] as Rec[]

  return { checkout, quote, contact, carrier, business, chatAi, abandon, leads, leadSources, leadActivities, quotations, jobs, applications, operators, operatorVehicles, operatorCompliance, operatorJobs, operatorSettlements, reminders, deferred, trade, makes, events, fleetPrices, complaints, notifications, broadcasts, cmsPages, blogs, categories, menus, redirects, links, markups, discounts, whatsapp: wa, media: [] }
}

export function seedForms(): Record<string, Record<string, Val>> {
  return {
    compliance: { pcoWarnDays: 30, licenceWarnDays: 30, motWarnDays: 21, insuranceWarnDays: 21, autoReminders: true, reminderChannel: 'Email', repeatEveryDays: 7, blockExpired: true, notifyAdmins: true },
    // What the website shows until a brand saves its own (see the website's Header and Footer)
    headerFooter: { phone: '+44 20 7946 0958', email: '', whatsapp: '', headerCta: 'Book Now', topBar: '', footerAbout: 'London’s premier chauffeur service. Luxury travel, redefined.', address: '', copyright: '© 2026 Premium Transfers. All rights reserved.', facebook: '', instagram: '', tiktok: '', linkedin: '', youtube: '', showTrustpilot: false, newsletterShow: true, newsletterEyebrow: 'Stay Connected', newsletterHeading: 'Get Exclusive Offers & Travel\nInsights', newsletterText: 'Join 10,000+ discerning travellers. Receive first access to new routes, seasonal promotions, and luxury travel tips - delivered straight to your inbox.', newsletterPlaceholder: 'Enter your email address', newsletterNote: 'We respect your privacy. Unsubscribe at any time.', appUsersAndroid: '', appUsersIos: '', appDriversAndroid: '', appDriversIos: '' },
    master: { currency: 'GBP', timezone: 'Europe/London', dateFormat: 'DD/MM/YYYY', distanceUnit: 'Miles', minNoticeHours: 3, maxAdvanceDays: 365, cancelFreeHours: 24, cancelFeePercent: 50, childSeatFee: 10, extraStopFee: 15, bookingEmail: 'bookings@premiumtransfer.example', allowGuestCheckout: true, requireFlightNumber: true },
    roles: {},
    leads: {
      defaultSource: 'Website',
      defaultOwner: 'Unassigned',
      autoAssign: 'Leave unassigned',
      duplicateCheck: true,
      duplicateMatch: 'Email or phone',
      duplicateAction: 'Warn and allow',
      responseHours: 1,
      responseRemind: true,
      escalateAfterHours: 4,
      escalateTo: 'Sales manager',
      followUp: true,
      followUpDays: 2,
      followUpChannel: 'Task',
      staleDays: 14,
      staleAction: 'Notify owner',
      qualifyPhone: false,
      qualifyJourney: false,
      qualifyDate: false,
      qualifyMinValue: 0,
      convertNeedsQuote: false,
      lostReason: true,
      lostReasons: 'Price\nCompetitor\nNo response\nRequirement cancelled\nDate unavailable\nService unavailable\nPayment issue\nOther',
    },
    operators: {
      offerCheapest: true,
      offerWindowMinutes: 20,
      requireLicence: true,
      complianceWarnDays: 30,
      payoutCycle: 'Monthly',
      payoutDay: 7,
      commission: 15,
      autoSettle: false,
    },
    quotations: {
      hour1Enabled: true,
      hour1Channel: 'Email',
      hour1Message: 'Your Premium Transfers quotation is ready. Reply to this message to book — the price is held for 14 days.',
      hour24Enabled: true,
      hour24Channel: 'Email',
      hour24Message: 'Your quotation is still open. Confirm today and we will hold the vehicle for you.',
      waEnabled: true,
      waAfterHours: 4,
      waMessage: 'Hi, this is Premium Transfers. Your quotation is ready whenever you would like to go ahead.',
      discountEnabled: false,
      discountAfterHours: 48,
      discountKind: 'Percent',
      discountValue: 10,
      discountCode: 'QUOTE10',
      discountMessage: 'We can take 10% off this quotation if you book in the next 24 hours. Use code QUOTE10.',
      callEnabled: true,
      callAfterHours: 2,
      callWho: 'Dispatch desk',
      callScript: 'Call the customer, confirm the journey and ask if they would like to book at the quoted price.',
      negMaxDiscount: 10,
      negFloorPercent: 85,
      negMaxRounds: 3,
      negExpire: true,
    },
    sitemap: { lastGenerated: '' },
  }
}

export { classNames }
