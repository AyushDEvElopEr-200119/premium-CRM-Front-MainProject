import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, Download, MapPin, Search, Send } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { cn } from '../../components/ui'
import Widget from '../../layouts/glass/Widget'
import { OPERATORS, operatorOffers, type OperatorOffer } from '../operators'
import { matchPlace, roadMiles, searchPlaces, type Place } from '../places'
import { useAdmin } from '../store'
import { BrandPicker } from '../BrandPicker'
import { isBrand } from '../cmsApi'
import type { ClassId, Rec, ServiceType } from '../types'
import { Button, Chip, Field, Input, Switch, TextArea, money } from '../ui'
import { fleetOf } from '../fleet'
import { leadNow } from '../leads'
import { nextQuoteRef, quoteAsOf, quoteSnapshot } from '../quotes'

const DRAFT_KEY = 'pt-quote-wizard'
const STEPS = ['Customer', 'Journey', 'Pricing', 'Add-ons', 'Supplier', 'Quote', 'Preview'] as const

type QtyKey = 'child' | 'booster' | 'convertible' | 'flowers'
type FlagKey = 'alcohol' | 'airportAssist' | 'protection'

const QTY_ADDONS: { key: QtyKey; label: string; each: number }[] = [
  { key: 'child', label: 'Child Seat', each: 10 },
  { key: 'booster', label: 'Booster Seat', each: 10 },
  { key: 'convertible', label: 'Convertible Seat', each: 15 },
  { key: 'flowers', label: 'Bouquet of Flowers', each: 35 },
]
const FLAG_ADDONS: { key: FlagKey; label: string; price: number }[] = [
  { key: 'alcohol', label: 'Alcohol Package', price: 45 },
  { key: 'airportAssist', label: 'Airport Assistance', price: 25 },
  { key: 'protection', label: 'Close Protection', price: 150 },
]

const pounds = (n: number) => n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const amount = (v: string) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

type Draft = {
  quoteId?: number
  copyFromId?: number
  fromVersion?: number
  leadId?: number
  leadRef?: string
  /** pt, ac or pc: from the lead, customer or quotation it starts from. */
  brand?: string
  name: string
  email: string
  phone: string
  company: string
  pickupText: string
  dropoffText: string
  pickupAt: string
  vehicle: string
  passengers: number
}

const soon = () => {
  const d = new Date(Date.now() + 86_400_000)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T10:00`
}

function readDraft(): Draft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<Draft>
    return {
      quoteId: typeof v.quoteId === 'number' ? v.quoteId : undefined,
      copyFromId: typeof v.copyFromId === 'number' ? v.copyFromId : undefined,
      fromVersion: typeof v.fromVersion === 'number' ? v.fromVersion : undefined,
      leadId: typeof v.leadId === 'number' ? v.leadId : undefined,
      leadRef: v.leadRef ? String(v.leadRef) : undefined,
      name: String(v.name ?? ''),
      email: String(v.email ?? ''),
      phone: String(v.phone ?? ''),
      company: String(v.company ?? ''),
      pickupText: String(v.pickupText ?? ''),
      dropoffText: String(v.dropoffText ?? ''),
      pickupAt: String(v.pickupAt || soon()),
      vehicle: String(v.vehicle ?? 'saloon'),
      passengers: Number(v.passengers) || 1,
    }
  } catch {
    return null
  }
}

/** Open the wizard on one saved version. Edit keeps the quotation. Copy sends that journey to someone else. */
export function openVersion(quote: Rec, version: Rec | null, mode: 'edit' | 'copy') {
  const merged = quoteAsOf(quote, version)
  const copy = mode === 'copy'
  openQuoteWizard({
    quoteId: copy ? undefined : quote.id,
    copyFromId: copy ? quote.id : undefined,
    fromVersion: Number(version?.version) || Number(quote.version) || 1,
    brand: isBrand(quote.brand) ? quote.brand : undefined,
    name: copy ? '' : String(merged.name ?? ''),
    email: copy ? '' : String(merged.email ?? ''),
    phone: copy ? '' : String(merged.phone ?? ''),
    company: copy ? '' : String(merged.company ?? ''),
    pickupText: String(merged.pickup ?? ''),
    dropoffText: String(merged.dropoff ?? ''),
    pickupAt: String(merged.pickupAt ?? ''),
    vehicle: String(merged.vehicle ?? 'saloon'),
    passengers: Number(merged.passengers) || 1,
  })
}

/** The wizard draft for an existing quotation, so Edit uses the same steps as a new quote. */
export function quotationDraft(r: Rec): Draft {
  return {
    quoteId: r.id,
    brand: isBrand(r.brand) ? r.brand : undefined,
    name: String(r.name ?? ''),
    email: String(r.email ?? ''),
    phone: String(r.phone ?? ''),
    company: String(r.company ?? ''),
    pickupText: String(r.pickup ?? ''),
    dropoffText: String(r.dropoff ?? ''),
    pickupAt: String(r.pickupAt ?? ''),
    vehicle: String(r.vehicle ?? 'saloon'),
    passengers: Number(r.passengers) || 1,
  }
}

/** Remember who the quote is for, then open the wizard. Pass null for a blank quotation. */
export function openQuoteWizard(draft: Draft | null) {
  if (draft) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
  else sessionStorage.removeItem(DRAFT_KEY)
  window.location.hash = '/quotations/new'
}

function asClass(v: string): ClassId {
  return v.trim() || 'saloon'
}

/** Search field that suggests airports, hotels and stations as you type. */
function PlaceSearch({ label, place, hint, exclude, onPick }: { label: string; place: Place | null; hint?: string; exclude?: string; onPick: (p: Place | null) => void }) {
  const id = useId()
  const listId = `${id}-list`
  const box = useRef<HTMLDivElement>(null)
  const [text, setText] = useState(place?.label ?? '')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const results = useMemo(() => searchPlaces(open ? text : '').filter((p) => p.id !== exclude), [text, open, exclude])

  useEffect(() => setText(place?.label ?? ''), [place])
  useEffect(() => setActive(0), [text, open])
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  function choose(p: Place) {
    onPick(p)
    setText(p.label)
    setOpen(false)
  }

  return (
    <div ref={box} className="relative">
      <Field label={label} hint={place ? place.detail : hint} group>
        <div className={cn('flex h-11 items-center gap-2 rounded-[12px] bg-[var(--pt-field,var(--tint-2))] px-3 ring-1 ring-inset ring-[var(--hair)] transition-[box-shadow,background-color] focus-within:bg-[var(--pt-field-focus,var(--raised))] focus-within:ring-2 focus-within:ring-[var(--sys-blue)]')}>
          <Search size={15} className="shrink-0 text-muted" />
          <input
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-label={label}
            value={text}
            placeholder="Search airport, hotel, station or area"
            className="w-full min-w-0 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted/70"
            onChange={(e) => {
              setText(e.target.value)
              setOpen(true)
              if (place && e.target.value !== place.label) onPick(null)
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setOpen(true)
                setActive((n) => Math.min(n + 1, Math.max(results.length - 1, 0)))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((n) => Math.max(n - 1, 0))
              } else if (e.key === 'Enter' && open && results[active]) {
                e.preventDefault()
                choose(results[active])
              } else if (e.key === 'Escape') setOpen(false)
            }}
          />
          {place && (
            <button type="button" aria-label={`Clear ${label}`} className="text-[12px] font-semibold text-muted hover:text-ink" onClick={() => { onPick(null); setText(''); setOpen(true) }}>
              Clear
            </button>
          )}
        </div>
      </Field>
      {open && (
        <ul id={listId} role="listbox" aria-label={label} className="absolute z-20 mt-1.5 max-h-72 w-full overflow-auto rounded-[16px] bg-[var(--raised)] p-1.5 shadow-[var(--raised-shadow)] ring-1 ring-[var(--hair)]">
          {results.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-muted">No places match “{text.trim()}”.</li>}
          {!text.trim() && results.length > 0 && <li className="px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Airports and stations</li>}
          {results.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(p)}
                className={cn('flex w-full items-center gap-3 rounded-[12px] px-2.5 py-2 text-left', i === active && 'bg-[var(--tint-2)]')}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--tint-2)] text-muted">
                  <MapPin size={14} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium">{p.label}</span>
                  <span className="block truncate text-[11.5px] text-muted">{p.detail}</span>
                </span>
                <span className="shrink-0 text-[11px] font-semibold text-muted">{p.kind}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function QuoteWizardPage({ go }: { go: (id: string) => void }) {
  const { data, actions, session } = useAdmin()
  const draft = useMemo(() => readDraft(), [])
  const revising = (data.records.quotations ?? []).find((r) => r.id === draft?.quoteId)
  const copying = !revising && draft?.copyFromId ? (data.records.quotations ?? []).find((r) => r.id === draft.copyFromId) : undefined
  const basis = revising ?? copying
  const knownCustomer = !!draft?.name
  const [step, setStep] = useState(knownCustomer ? 1 : 0)
  const [unlocked, setUnlocked] = useState(knownCustomer ? 1 : 0)
  const [source, setSource] = useState<'existing' | 'new' | null>(knownCustomer ? 'new' : null)
  const [customerQuery, setCustomerQuery] = useState('')
  const [customerId, setCustomerId] = useState<number | null>(null)
  const [loadedRef, setLoadedRef] = useState('')
  const [pickup, setPickup] = useState<Place | null>(() => matchPlace(draft?.pickupText ?? '') ?? null)
  const [dropoff, setDropoff] = useState<Place | null>(() => matchPlace(draft?.dropoffText ?? '') ?? null)
  const [pickupAt, setPickupAt] = useState(draft?.pickupAt || soon())
  const [passengers, setPassengers] = useState(draft?.passengers || 1)
  const [classId, setClassId] = useState<ClassId>(asClass(draft?.vehicle ?? 'saloon'))
  const [meet, setMeet] = useState(true)
  const [customMiles, setCustomMiles] = useState<number | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [asked, setAsked] = useState<string[]>([])
  const [replies, setReplies] = useState<Record<string, string>>({})
  const [awarded, setAwarded] = useState('')
  const [cust, setCust] = useState({ name: draft?.name ?? '', email: draft?.email ?? '', phone: draft?.phone ?? '', company: draft?.company ?? '' })
  const [brand, setBrand] = useState<unknown>(draft?.brand)
  const [qty, setQty] = useState<Record<QtyKey, number>>({ child: 0, booster: 0, convertible: 0, flowers: 0 })
  const [flags, setFlags] = useState<Record<FlagKey, boolean>>({ alcohol: false, airportAssist: false, protection: false })
  const [parking, setParking] = useState('0')
  const [waiting, setWaiting] = useState('0')
  const [discount, setDiscount] = useState('0')
  const [adjustment, setAdjustment] = useState('0')
  const [validity, setValidity] = useState('48')
  const [notes, setNotes] = useState('')
  const [customerNotes, setCustomerNotes] = useState('')
  const [fareOverride, setFareOverride] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const quoteRef = useRef(revising ? String(revising.ref) : '')
  const appliedRevision = useRef(false)
  const keptJourney = !!draft?.copyFromId

  const airport = pickup?.airport ?? dropoff?.airport
  const service: ServiceType = airport ? 'Airport transfer' : 'Point to point'
  const samePlace = !!pickup && !!dropoff && pickup.id === dropoff.id
  const estimate = pickup && dropoff && !samePlace ? roadMiles(pickup, dropoff) : null
  const miles = customMiles ?? estimate ?? 1

  const offers = useMemo(() => {
    if (!pickup || !dropoff || samePlace) return [] as OperatorOffer[]
    return operatorOffers(
      { service, classId, miles, airport, meetGreet: !!airport && meet, pickupAt },
      data.classes,
      data.airports,
      data.settings,
    )
  }, [pickup, dropoff, samePlace, service, classId, miles, airport, meet, pickupAt, data.classes, data.airports, data.settings])

  useEffect(() => {
    if (!awarded || offers.length === 0) return
    if (!offers.some((o) => o.id === awarded)) setAwarded('')
  }, [offers, awarded])

  const allSuppliers = offers.length > 0 && offers.every((o) => picked.includes(o.id))
  const guide = offers.find((o) => o.kind === 'Own fleet') ?? offers[0]
  const selected = offers.find((o) => o.id === awarded) ?? null
  const replyFare = awarded ? amount(replies[awarded] ?? '') : 0
  const cls = data.classes.find((c) => c.id === classId)
  const childEach = Number(data.forms.master?.childSeatFee) || QTY_ADDONS[0].each
  const addonLines = [
    ...QTY_ADDONS.map((item) => ({ label: item.label, qty: qty[item.key], amount: qty[item.key] * (item.key === 'child' ? childEach : item.each), each: item.key === 'child' ? childEach : item.each })),
    ...FLAG_ADDONS.filter((item) => flags[item.key]).map((item) => ({ label: item.label, qty: 1, amount: item.price, each: item.price })),
  ].filter((line) => line.qty > 0)
  const baseFare = fareOverride ?? (replyFare > 0 ? replyFare : guide?.price ?? 0)
  const extrasTotal = addonLines.reduce((sum, line) => sum + line.amount, 0)
  const calculated = baseFare + extrasTotal
  const park = Math.max(0, amount(parking))
  const wait = Math.max(0, amount(waiting))
  const off = Math.max(0, amount(discount))
  const adj = amount(adjustment)
  const finalPrice = Math.max(0, Math.round((calculated + park + wait - off + adj) * 100) / 100)
  const validHours = validity.trim() === '' ? 0 : Math.max(0, amount(validity))

  function quotesFor(email: string, name: string) {
    const e = email.trim().toLowerCase()
    const n = name.trim().toLowerCase()
    return (data.records.quotations ?? [])
      .filter((q) => (e ? String(q.email ?? '').toLowerCase() === e : n && String(q.name ?? '').toLowerCase() === n))
      .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')))
  }

  function clearTrip() {
    setPickup(null)
    setDropoff(null)
    setPickupAt(soon())
    setPassengers(1)
    setClassId('saloon')
    setCustomMiles(null)
    setPicked([])
    setAsked([])
    setReplies({})
    setAwarded('')
    setQty({ child: 0, booster: 0, convertible: 0, flowers: 0 })
    setFlags({ alcohol: false, airportAssist: false, protection: false })
    setParking('0')
    setWaiting('0')
    setDiscount('0')
    setAdjustment('0')
    setValidity('48')
    setNotes('')
    setCustomerNotes('')
    setFareOverride(null)
    setLoadedRef('')
    setUnlocked(0)
  }

  /** Keep a saved total until the journey or operator changes. Older quotes only store the final price. */
  function quotedFare(q: Rec) {
    const extras =
      Math.max(0, Number(q.childSeats) || 0) * childEach +
      Math.max(0, Number(q.boosterSeats) || 0) * QTY_ADDONS[1].each +
      Math.max(0, Number(q.convertibleSeats) || 0) * QTY_ADDONS[2].each +
      Math.max(0, Number(q.flowers) || 0) * QTY_ADDONS[3].each +
      FLAG_ADDONS.filter((item) => q[item.key === 'protection' ? 'closeProtection' : item.key] === true).reduce((sum, item) => sum + item.price, 0)
    const breakdown = q.calculated !== undefined && q.calculated !== null && String(q.calculated) !== ''
    const base = breakdown ? Number(q.calculated) - extras : Number(q.price) - extras
    return Number.isFinite(base) && (breakdown || Number(q.price) > 0) ? Math.max(0, Math.round(base * 100) / 100) : null
  }

  function releaseFare() {
    setFareOverride(null)
  }

  /** Copy a saved quotation into the wizard, including the journey, extras and price. */
  function applyQuotation(q: Rec) {
    setPickup(matchPlace(String(q.pickup ?? '')) ?? null)
    setDropoff(matchPlace(String(q.dropoff ?? '')) ?? null)
    setPickupAt(String(q.pickupAt || soon()))
    setClassId(asClass(String(q.vehicle ?? 'saloon')))
    setPassengers(Math.max(1, Number(q.passengers) || 1))
    const storedMiles = Number(q.miles)
    const noted = String(q.notes ?? '').match(/(\d+(?:\.\d+)?) miles/)
    setCustomMiles(Number.isFinite(storedMiles) && storedMiles > 0 ? storedMiles : noted ? Number(noted[1]) : null)
    setQty({
      child: Math.max(0, Number(q.childSeats) || 0),
      booster: Math.max(0, Number(q.boosterSeats) || 0),
      convertible: Math.max(0, Number(q.convertibleSeats) || 0),
      flowers: Math.max(0, Number(q.flowers) || 0),
    })
    setFlags({ alcohol: q.alcohol === true, airportAssist: q.airportAssist === true, protection: q.closeProtection === true })
    setParking(String(Number(q.parking) || 0))
    setWaiting(String(Number(q.waiting) || 0))
    setDiscount(String(Number(q.discount) || 0))
    setAdjustment(String(Number(q.adjustment) || 0))
    setValidity(q.validityHours === undefined || q.validityHours === null || q.validityHours === '' ? '48' : String(q.validityHours))
    const raw = String(q.notes ?? '')
    const cut = raw.indexOf(' · Operator:')
    setNotes(cut === -1 ? (raw.startsWith('Operator:') ? '' : raw) : raw.slice(0, cut).trim())
    setCustomerNotes(String(q.customerNotes ?? ''))
    const found = OPERATORS.find((o) => o.name === q.operator)?.id ?? ''
    const fare = quotedFare(q)
    setFareOverride(fare)
    if (found) {
      setPicked([found])
      setAsked([found])
      setAwarded(found)
      setReplies(fare == null ? {} : { [found]: String(fare) })
    }
    if (q.company) setCust((c) => ({ ...c, company: String(q.company) }))
    setLoadedRef(String(q.ref ?? ''))
  }

  useEffect(() => {
    if (!basis || appliedRevision.current) return
    appliedRevision.current = true
    const snap = draft?.fromVersion
      ? (data.records.quotationVersions ?? []).find((v) => v.quoteRef === basis.ref && Number(v.version) === draft.fromVersion)
      : undefined
    applyQuotation(quoteAsOf(basis, snap ?? null))
    if (copying) {
      quoteRef.current = ''
      setCust({ name: '', email: '', phone: '', company: '' })
      setCustomerId(null)
      setLoadedRef('')
      setStep(0)
      setUnlocked(0)
      return
    }
    quoteRef.current = String(basis.ref)
    setUnlocked(STEPS.length - 1)
    setStep(1)
  }, [basis, copying, data.records.quotationVersions, draft?.fromVersion])

  function chooseExisting(email: string, name: string, phone: string, company: string, id: number | null) {
    setSource('existing')
    setCustomerId(id)
    setCust({ name, email, phone, company })
    setErr('')
    if (keptJourney) return
    const latest = quotesFor(email, name)[0]
    if (latest) applyQuotation(latest)
    else clearTrip()
    setErr('')
  }

  function next() {
    setErr('')
    if (step === 0) {
      if (!isBrand(brand)) return setErr('Choose the brand this quotation is for.')
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cust.email)
      if (source === 'existing' && !cust.email) return setErr('Choose an existing customer.')
      if (source !== 'existing' && (!cust.name.trim() || !emailOk)) return setErr('Enter the customer name and a valid email.')
      setUnlocked(loadedRef || keptJourney ? STEPS.length - 1 : 1)
      setStep(1)
      return
    }
    if (step === 1) {
      if (!pickup || !dropoff) return setErr('Search and choose both a pickup and a drop-off.')
      if (samePlace) return setErr('Pickup and drop-off need to be different places.')
      if (!pickupAt) return setErr('Choose a pickup date and time.')
      setUnlocked((n) => Math.max(n, 2))
      setStep(2)
      return
    }
    if (step === 4) {
      if (picked.length === 0) return setErr('Choose at least one supplier.')
      setAsked(picked)
      if (awarded && !picked.includes(awarded)) setAwarded('')
      setUnlocked((n) => Math.max(n, 5))
      setStep(5)
      return
    }
    if (step === 5) {
      const price = amount(replies[awarded] ?? '')
      if (!awarded || !offers.some((o) => o.id === awarded)) return setErr('Award the supplier whose quote came back.')
      if (price <= 0) return setErr('Enter the price that came back before the preview.')
      setUnlocked((n) => Math.max(n, 6))
      setStep(6)
      return
    }
    setUnlocked((n) => Math.max(n, step + 1))
    setStep((s) => Math.min(s + 1, STEPS.length - 1))
  }

  function ensureRef() {
    if (quoteRef.current) return quoteRef.current
    quoteRef.current = nextQuoteRef(data.records.quotations ?? [])
    return quoteRef.current
  }

  function save(mode: 'Draft' | 'Sent' | 'keep') {
    if (!pickup || !dropoff || !selected) return
    if (!cust.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cust.email)) {
      setErr('Add the customer name and a valid email.')
      setStep(0)
      return
    }
    if (!isBrand(brand)) {
      setErr('Choose the brand this quotation is for.')
      setStep(0)
      return
    }
    const email = cust.email.trim().toLowerCase()
    if (!customerId && !data.customers.some((c) => c.email.toLowerCase() === email)) {
      actions.saveCustomer({ id: 0, name: cust.name.trim(), email: cust.email.trim(), phone: cust.phone.trim(), brand, accountId: null, createdAt: leadNow(), notes: '' })
    }
    setErr('')
    const ref = ensureRef()
    const until = validHours > 0 ? new Date(Date.now() + validHours * 3_600_000) : null
    const validUntil = until
      ? `${until.getFullYear()}-${String(until.getMonth() + 1).padStart(2, '0')}-${String(until.getDate()).padStart(2, '0')}T${String(until.getHours()).padStart(2, '0')}:${String(until.getMinutes()).padStart(2, '0')}`
      : ''
    const copiedFrom = copying ? `From ${copying.ref} version ${draft?.fromVersion || copying.version || 1}` : ''
    const note = [notes.trim(), `Operator: ${selected.name}`, `${miles} miles`, service, cust.company && cust.company, draft?.leadRef && `From ${draft.leadRef}`, copiedFrom].filter(Boolean).join(' · ')
    const kept = revising && ['Sent', 'Negotiating', 'Accepted', 'Declined', 'Expired', 'Converted'].includes(String(revising.status)) ? String(revising.status) : 'Draft'
    const status = revising && String(revising.status) === 'Converted' ? 'Converted' : mode === 'keep' ? kept : mode
    const version = revising ? (Number(revising.version) || 1) + 1 : 1
    const by = session?.name || 'Unassigned'
    const record = {
      id: revising?.id ?? 0,
      ref,
      brand,
      name: cust.name.trim(),
      email: cust.email.trim(),
      phone: cust.phone.trim(),
      company: cust.company.trim(),
      customerId,
      pickup: pickup.label,
      dropoff: dropoff.label,
      pickupAt,
      vehicle: classId,
      passengers,
      miles,
      price: finalPrice,
      calculated,
      parking: park,
      waiting: wait,
      discount: off,
      adjustment: adj,
      childSeats: qty.child,
      boosterSeats: qty.booster,
      convertibleSeats: qty.convertible,
      flowers: qty.flowers,
      alcohol: flags.alcohol,
      airportAssist: flags.airportAssist,
      closeProtection: flags.protection,
      validityHours: validHours,
      validUntil,
      status,
      version,
      paymentStatus: revising?.paymentStatus ?? 'Unpaid',
      operator: selected.name,
      createdAt: revising?.createdAt || leadNow(),
      notes: note,
      customerNotes: customerNotes.trim(),
    }
    if (revising && !(data.records.quotationVersions ?? []).some((v) => v.quoteRef === revising.ref)) {
      actions.saveRecord('quotationVersions', quoteSnapshot(revising, Number(revising.version) || 1, 'Original', String(revising.createdAt || leadNow())), '')
    }
    actions.saveRecord('quotations', record, revising ? `Version ${version} of ${ref} saved` : status === 'Sent' ? `Proposal ${ref} sent to ${cust.name.trim()}` : `Quotation ${ref} saved`)
    actions.saveRecord('quotationVersions', quoteSnapshot(record, version, by), '')
    actions.saveRecord('quotationEvents', { id: 0, quoteRef: ref, at: leadNow(), title: revising ? `Revised to version ${version}` : 'Quotation created', detail: `${selected.name} · ${money(finalPrice)}`, status }, '')
    if (mode === 'Sent') actions.saveRecord('quotationEvents', { id: 0, quoteRef: ref, at: leadNow(), title: 'Proposal sent', detail: cust.email.trim(), status: 'Sent' }, '')
    if (copying) actions.saveRecord('quotationEvents', { id: 0, quoteRef: copying.ref, at: leadNow(), title: `Version ${draft?.fromVersion || copying.version || 1} sent to ${cust.name.trim()}`, detail: `New quotation ${ref}`, status: String(copying.status ?? '') }, '')
    if (draft?.leadId) {
      const lead = (data.records.leads ?? []).find((r) => r.id === draft.leadId)
      if (lead && lead.stage !== 'Won' && lead.stage !== 'Lost') {
        actions.saveRecord('leads', { ...lead, stage: 'Quote' }, '')
        actions.saveRecord('leadEvents', { id: 0, leadRef: String(lead.ref), at: leadNow(), title: status === 'Sent' ? `Quote ${ref} sent` : `Quotation ${ref}`, detail: `${selected.name} · ${money(finalPrice)}`, stage: 'Quote' }, '')
      }
    }
    sessionStorage.removeItem(DRAFT_KEY)
    go('quotations/all')
  }

  const q = customerQuery.trim().toLowerCase()
  const seen = new Set<string>()
  const customerChoices = [
    ...data.customers.map((c) => ({
      id: c.id as number | null,
      name: c.name,
      email: c.email,
      phone: c.phone,
      company: data.accounts.find((a) => a.id === c.accountId)?.company ?? '',
      quotes: quotesFor(c.email, c.name).length,
    })),
    ...(data.records.quotations ?? []).flatMap((row) => {
      const email = String(row.email ?? '')
      if (!email || data.customers.some((c) => c.email.toLowerCase() === email.toLowerCase())) return []
      return [{ id: null as number | null, name: String(row.name ?? ''), email, phone: String(row.phone ?? ''), company: String(row.company ?? ''), quotes: quotesFor(email, String(row.name ?? '')).length }]
    }),
  ]
    .filter((person) => {
      const key = person.email.toLowerCase()
      if (!key || seen.has(key)) return false
      seen.add(key)
      if (!q) return true
      return person.name.toLowerCase().includes(q) || person.email.toLowerCase().includes(q) || person.phone.includes(q) || person.company.toLowerCase().includes(q)
    })
    .sort((a, b) => b.quotes - a.quotes || a.name.localeCompare(b.name))
  const shownCustomers = q ? customerChoices : customerChoices.slice(0, 12)

  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-4">
      <Reveal>
        <ol className="no-scrollbar flex gap-2 overflow-x-auto" aria-label="Quotation steps">
          {STEPS.map((label, i) => {
            const done = i < step
            const on = i === step
            return (
              <li key={label} className="min-w-[6.75rem] flex-1">
                <button
                  type="button"
                  disabled={i > unlocked}
                  onClick={() => {
                    if (i === step || i > unlocked) return
                    setErr('')
                    setStep(i)
                  }}
                  className={cn(
                    'flex h-10 w-full items-center justify-center gap-1.5 rounded-full px-2 text-[12.5px] font-semibold transition-colors',
                    on && 'bg-[var(--sys-blue)] text-white',
                    done && 'bg-[color-mix(in_srgb,var(--sys-blue)_12%,transparent)] text-[var(--sys-blue-ink,var(--sys-blue))]',
                    !on && !done && 'bg-[var(--tint-2)] text-muted',
                  )}
                >
                  <span className={cn('grid size-5 place-items-center rounded-full text-[11px]', on ? 'bg-white/20' : 'bg-[var(--tint-3)]')}>{done ? <Check size={12} /> : i + 1}</span>
                  {label}
                </button>
              </li>
            )
          })}
        </ol>
      </Reveal>

      {draft?.leadRef && (
        <p className="px-1 text-[13px] text-muted">
          Quoting for <span className="font-semibold text-ink">{draft.name || 'this lead'}</span>
          <span className="font-mono"> · {draft.leadRef}</span>
        </p>
      )}

      {copying && (
        <p className="px-1 text-[13px] text-muted">
          Sending version {draft?.fromVersion || copying.version || 1} of <span className="font-mono font-semibold text-ink">{copying.ref}</span> to another customer. Saving creates a new quotation.
        </p>
      )}

      {loadedRef && step > 0 && (
        <p className="px-1 text-[13px] text-muted">
          {revising ? (
            <>Editing <span className="font-mono font-semibold text-ink">{revising.ref}</span>. Saving keeps version {Number(revising.version) || 1} and stores this as version {(Number(revising.version) || 1) + 1}.</>
          ) : (
            <>Filled from <span className="font-mono font-semibold text-ink">{loadedRef}</span>. Change any step before you preview.</>
          )}
        </p>
      )}

      {step === 0 && (
        <Reveal>
          <Widget title="Customer" caption="Start from someone we already know, or enter their details.">
            <div className="mb-4">
              <BrandPicker id="quote-brand" value={brand} onChange={setBrand} error={err && !isBrand(brand) ? 'Choose a brand' : undefined} />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button type="button" aria-pressed={source === 'existing'} onClick={() => { setSource('existing'); setErr('') }} className={cn('rounded-[16px] px-4 py-3 text-left ring-1', source === 'existing' ? 'bg-[color-mix(in_srgb,var(--sys-blue)_8%,transparent)] ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] ring-[var(--hair)] hover:bg-[var(--tint-2)]')}>
                <span className="block text-[14px] font-semibold">Existing customer</span>
                <span className="mt-0.5 block text-[12.5px] text-muted">{keptJourney ? 'The journey stays. Only the customer changes.' : 'Search by name, phone or email. A previous quotation fills the rest.'}</span>
              </button>
              <button type="button" aria-pressed={source === 'new'} onClick={() => { if (source === 'new') return; setSource('new'); setCustomerId(null); if (!keptJourney) clearTrip(); setCust({ name: '', email: '', phone: '', company: '' }); setErr('') }} className={cn('rounded-[16px] px-4 py-3 text-left ring-1', source === 'new' ? 'bg-[color-mix(in_srgb,var(--sys-blue)_8%,transparent)] ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] ring-[var(--hair)] hover:bg-[var(--tint-2)]')}>
                <span className="block text-[14px] font-semibold">New customer</span>
                <span className="mt-0.5 block text-[12.5px] text-muted">Fill in the name, email, phone and company.</span>
              </button>
            </div>
            {source === 'existing' && (
              <div className="mt-4">
                <Field label="Search customers">
                  <Input value={customerQuery} onChange={(e) => setCustomerQuery(e.target.value)} placeholder="Name, phone or email" aria-label="Search customers" />
                </Field>
                <ul className="mt-2 max-h-72 overflow-auto rounded-[16px] bg-[var(--tint-1)] p-1.5 ring-1 ring-[var(--hair)]">
                  {shownCustomers.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-muted">No customers match.</li>}
                  {shownCustomers.map((person) => {
                    const on = cust.email.toLowerCase() === person.email.toLowerCase() && !!person.email
                    return (
                      <li key={`${person.email}-${person.name}`}>
                        <button type="button" aria-pressed={on} onClick={() => chooseExisting(person.email, person.name, person.phone, person.company, person.id)} className={cn('flex w-full items-center gap-3 rounded-[12px] px-2.5 py-2 text-left', on && 'bg-[var(--raised)]')}>
                          <span className={cn('grid size-5 shrink-0 place-items-center rounded-full ring-1', on ? 'bg-[var(--sys-blue)] text-white ring-[var(--sys-blue)]' : 'ring-[var(--hair)]')}>{on && <Check size={12} />}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13.5px] font-semibold">{person.name}</span>
                            <span className="block truncate text-[12px] text-muted">{[person.email, person.phone, person.company].filter(Boolean).join(' · ')}</span>
                          </span>
                          <span className="shrink-0 text-[12px] font-medium text-muted">{person.quotes === 0 ? 'No quotations' : `${person.quotes} quotation${person.quotes === 1 ? '' : 's'}`}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
            {source === 'new' && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Customer name">
                  <Input value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} />
                </Field>
                <Field label="Email">
                  <Input type="email" value={cust.email} onChange={(e) => setCust({ ...cust, email: e.target.value })} />
                </Field>
                <Field label="Phone">
                  <Input type="tel" value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} />
                </Field>
                <Field label="Company">
                  <Input value={cust.company} onChange={(e) => setCust({ ...cust, company: e.target.value })} />
                </Field>
              </div>
            )}
          </Widget>
        </Reveal>
      )}

      {step === 1 && (
        <Reveal>
          <Widget title="Search the journey" caption="Pick a pickup and a drop-off. Miles are estimated from the two places.">
            <div className="grid gap-4">
              <PlaceSearch label="Pickup" place={pickup} exclude={dropoff?.id} hint={draft?.pickupText && !pickup ? `Lead says “${draft.pickupText}”. Search to choose it.` : undefined} onPick={(p) => { releaseFare(); setPickup(p); setCustomMiles(null) }} />
              <PlaceSearch label="Drop-off" place={dropoff} exclude={pickup?.id} hint={draft?.dropoffText && !dropoff ? `Lead says “${draft.dropoffText}”. Search to choose it.` : undefined} onPick={(p) => { releaseFare(); setDropoff(p); setCustomMiles(null) }} />
              {pickup && dropoff && !samePlace && (
                <p className="flex items-center gap-2 rounded-[14px] bg-[var(--tint-1)] px-3.5 py-3 text-[13px]">
                  <MapPin size={14} className="shrink-0 text-[var(--sys-blue)]" />
                  <span className="min-w-0 flex-1 truncate">{pickup.label} → {dropoff.label}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{miles} mi</span>
                </p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Pickup date & time">
                  <Input type="datetime-local" value={pickupAt} onChange={(e) => { releaseFare(); setPickupAt(e.target.value) }} />
                </Field>
                <Field label="Passengers">
                  <Input type="number" min={1} max={16} value={passengers} onChange={(e) => setPassengers(Math.max(1, Number(e.target.value) || 1))} />
                </Field>
                <Field label="Road miles" hint="Estimated. Change it if you know the route.">
                  <Input type="number" min={1} value={miles} onChange={(e) => { releaseFare(); setCustomMiles(Math.max(1, Number(e.target.value) || 1)) }} />
                </Field>
              </div>
              <Field label="Vehicle" group>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label="Vehicle">
                  {data.classes.map((c) => {
                    const profile = fleetOf(c.id, c)
                    const on = classId === c.id
                    return (
                      <button key={c.id} type="button" aria-pressed={on} onClick={() => { releaseFare(); setClassId(c.id) }} className={cn('flex gap-3 rounded-[16px] p-2 text-left ring-1', on ? 'bg-[color-mix(in_srgb,var(--sys-blue)_8%,transparent)] ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] ring-[var(--hair)] hover:bg-[var(--tint-2)]')}>
                        <img src={profile.image} alt="" className="h-16 w-24 shrink-0 rounded-[10px] object-cover" />
                        <span className="min-w-0 py-0.5">
                          <span className="block truncate text-[13.5px] font-semibold">{c.name}</span>
                          <span className="block truncate text-[12px] text-muted">{c.example}</span>
                          <span className="mt-1 block text-[12px] leading-4 text-muted">{profile.description}</span>
                          <span className="mt-1 block text-[11.5px] leading-4 text-muted">{profile.benefits.join(' · ')}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </Field>
              {airport && <Switch checked={meet} onChange={(v) => { releaseFare(); setMeet(v) }} label="Meet & greet" hint={`Name board in arrivals · ${money(data.settings.meetGreet)}`} />}
            </div>
          </Widget>
        </Reveal>
      )}

      {step === 2 && (
        <Reveal>
          <Widget title="Pricing" caption={replyFare > 0 && selected ? `Using ${selected.name}'s quote, plus extras and adjustments.` : 'A guide from the rate card. Extras come next, then a supplier prices the journey.'}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <MoneyBox label="Calculated Fare" value={pounds(calculated)} readOnly />
              <MoneyBox label="Parking Charge (£)" value={parking} onChange={setParking} />
              <MoneyBox label="Waiting Charge (£)" value={waiting} onChange={setWaiting} />
              <MoneyBox label="Discount" value={discount} onChange={setDiscount} />
              <MoneyBox label="Manual Adjustment" value={adjustment} onChange={setAdjustment} />
              <MoneyBox label="Final Quoted Price" value={pounds(finalPrice)} readOnly tone="final" />
            </div>
            <div className="mt-4 max-w-md">
              <Field label="Validity (hours, optional)" hint="Applied when sending. Leave blank / 0 for no expiry.">
                <Input type="number" min={0} aria-label="Validity (hours, optional)" value={validity} onChange={(e) => setValidity(e.target.value)} />
              </Field>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Notes" hint="Kept on the quotation. Not shown to the customer.">
                <TextArea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Internal note for the desk" />
              </Field>
              <Field label="Customer notes" hint="Printed on the proposal the customer receives.">
                <TextArea rows={4} value={customerNotes} onChange={(e) => setCustomerNotes(e.target.value)} placeholder="Anything the customer should know" />
              </Field>
            </div>
          </Widget>
        </Reveal>
      )}

      {step === 3 && (
        <Reveal>
          <Widget title="Extras" caption="Seats, flowers and services added to this journey.">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {QTY_ADDONS.map((item) => {
                const each = item.key === 'child' ? childEach : item.each
                return (
                  <Field key={item.key} label={item.label} hint={`${money(each)} each`}>
                    <Input
                      type="number"
                      min={0}
                      aria-label={item.label}
                      value={qty[item.key]}
                      onChange={(e) => setQty({ ...qty, [item.key]: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                    />
                  </Field>
                )
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
              {FLAG_ADDONS.map((item) => (
                <label key={item.key} className="flex items-center gap-2 text-[13.5px] font-medium">
                  <input type="checkbox" className="size-4 accent-[var(--sys-blue)]" checked={flags[item.key]} onChange={(e) => setFlags({ ...flags, [item.key]: e.target.checked })} />
                  {item.label}
                  <span className="font-normal text-muted">{money(item.price)}</span>
                </label>
              ))}
            </div>
          </Widget>
        </Reveal>
      )}

      {step === 4 && pickup && dropoff && (
        <Reveal>
          <Widget title="Suppliers" caption={`${pickup.label} → ${dropoff.label} · ${miles} mi · ${cls?.name ?? ''}. Ask who can run it. Their price comes back on the next step.`}>
            {offers.length === 0 && <p className="text-[13px] text-muted">No supplier covers this vehicle.</p>}
            <ul className="flex flex-col gap-2">
              {offers.length > 0 && (
                <li>
                  <button
                    type="button"
                    aria-pressed={allSuppliers}
                    onClick={() => setPicked(allSuppliers ? [] : offers.map((o) => o.id))}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-[16px] px-3.5 py-3 text-left ring-1 transition-colors',
                      allSuppliers ? 'bg-[color-mix(in_srgb,var(--sys-blue)_8%,transparent)] ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] ring-[var(--hair)] hover:bg-[var(--tint-2)]',
                    )}
                  >
                    <span className={cn('grid size-5 shrink-0 place-items-center rounded-full ring-1', allSuppliers ? 'bg-[var(--sys-blue)] text-white ring-[var(--sys-blue)]' : 'ring-[var(--hair)]')}>
                      {allSuppliers && <Check size={12} />}
                    </span>
                    <span className="text-[14px] font-semibold tracking-[-0.01em]">Select all</span>
                  </button>
                </li>
              )}
              {offers.map((o) => {
                const on = picked.includes(o.id)
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPicked((ids) => (ids.includes(o.id) ? ids.filter((id) => id !== o.id) : [...ids, o.id]))}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-[16px] px-3.5 py-3 text-left ring-1 transition-colors',
                        on ? 'bg-[color-mix(in_srgb,var(--sys-blue)_8%,transparent)] ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] ring-[var(--hair)] hover:bg-[var(--tint-2)]',
                      )}
                    >
                      <span className={cn('grid size-5 shrink-0 place-items-center rounded-full ring-1', on ? 'bg-[var(--sys-blue)] text-white ring-[var(--sys-blue)]' : 'ring-[var(--hair)]')}>
                        {on && <Check size={12} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[14px] font-semibold tracking-[-0.01em]">{o.name}</span>
                          <Chip color={o.kind === 'Own fleet' ? 'var(--sys-blue)' : 'var(--sys-gray)'}>{o.kind}</Chip>
                          {asked.includes(o.id) && <Chip color="var(--sys-orange)">Asked</Chip>}
                        </span>
                        <span className="mt-0.5 block text-[12.5px] text-muted">{o.example} · {o.note}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Widget>
        </Reveal>
      )}

      {step === 5 && pickup && dropoff && (
        <Reveal>
          <Widget title="Supplier quotes" caption="Enter the price when it comes back, then award one. Preview opens after a quote is awarded.">
            {asked.length === 0 && <p className="text-[13px] text-muted">Send the journey to a supplier first.</p>}
            <ul className="flex flex-col gap-2">
              {offers.filter((o) => asked.includes(o.id)).map((o) => {
                const on = awarded === o.id
                return (
                  <li key={o.id} className={cn('flex flex-col gap-3 rounded-[16px] px-3.5 py-3 ring-1 sm:flex-row sm:items-center', on ? 'bg-[color-mix(in_srgb,var(--sys-blue)_8%,transparent)] ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] ring-[var(--hair)]')}>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[14px] font-semibold tracking-[-0.01em]">{o.name}</span>
                        {on && <Chip color="var(--sys-green)">Awarded</Chip>}
                      </span>
                      <span className="mt-0.5 block text-[12.5px] text-muted">{o.kind} · {o.example}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Field label="Their quote (£)">
                        <Input
                          type="number"
                          min={0}
                          aria-label={`${o.name} quote`}
                          value={replies[o.id] ?? ''}
                          onChange={(e) => {
                            setReplies({ ...replies, [o.id]: e.target.value })
                            if (awarded === o.id) releaseFare()
                          }}
                        />
                      </Field>
                        <Button
                        variant={on ? 'plain' : 'primary'}
                        className="mt-6 h-11 shrink-0 px-3"
                        aria-pressed={on}
                        onClick={() => {
                          const price = amount(replies[o.id] ?? '')
                          if (price <= 0) return setErr('Enter the price that came back before you award it.')
                          setErr('')
                          releaseFare()
                          setAwarded(o.id)
                        }}
                      >
                        {on ? 'Awarded' : 'Award'}
                      </Button>
                    </span>
                  </li>
                )
              })}
            </ul>
            {selected && replyFare > 0 && (
              <p className="mt-4 text-[13.5px]">
                Awarded to <span className="font-semibold">{selected.name}</span>
                <span className="ml-2 font-bold tabular-nums">{money(finalPrice)}</span>
                <span className="text-muted"> for the customer, including extras</span>
              </p>
            )}
          </Widget>
        </Reveal>
      )}

      {step === 6 && selected && pickup && dropoff && (
        <Reveal>
          <Proposal
            refNo={ensureRef()}
            brand={data.settings.company}
            brandEmail={data.settings.supportEmail}
            brandPhone={data.settings.supportPhone}
            brandAddress={data.settings.address}
            customer={cust}
            pickup={pickup.label}
            dropoff={dropoff.label}
            pickupAt={pickupAt}
            vehicle={`${cls?.name ?? ''} · ${cls?.example ?? ''}`}
            classId={classId}
            passengers={passengers}
            operator={selected.name}
            miles={miles}
            service={service}
            baseFare={baseFare}
            lines={addonLines}
            parking={park}
            waiting={wait}
            discount={off}
            adjustment={adj}
            total={finalPrice}
            validity={validHours > 0 ? `Valid for ${validHours} hour${validHours === 1 ? '' : 's'}` : 'No expiry'}
            customerNotes={customerNotes.trim()}
          />
        </Reveal>
      )}

      {err && <p className="px-1 text-[13px] text-[var(--sys-red)]">{err}</p>}

      <div className="flex items-center gap-2">
        <Button variant="plain" onClick={() => (step === 0 ? go('quotations/all') : (setErr(''), setStep((s) => s - 1)))}>
          {step === 0 ? 'Cancel' : 'Back'}
        </Button>
        {step < 6 ? (
          <Button className="ml-auto" onClick={next}>
            {step === 0 && <>Continue <ArrowRight size={15} /></>}
            {step === 1 && <>Set pricing <ArrowRight size={15} /></>}
            {step === 2 && <>Add extras <ArrowRight size={15} /></>}
            {step === 3 && <>Ask suppliers <ArrowRight size={15} /></>}
            {step === 4 && <>Send request <ArrowRight size={15} /></>}
            {step === 5 && <>Preview <ArrowRight size={15} /></>}
          </Button>
        ) : (
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            <Button variant="plain" onClick={() => printProposal(ensureRef())}>
              <Download size={15} /> Download as PDF
            </Button>
            <Button variant="plain" onClick={() => save(revising ? 'keep' : 'Draft')}>
              {revising ? 'Save revision' : 'Save as Draft'}
            </Button>
            {revising?.status !== 'Converted' && (
              <Button onClick={() => save('Sent')}>
                <Send size={15} /> Send Proposal
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function MoneyBox({ label, value, onChange, readOnly, tone }: { label: string; value: string; onChange?: (v: string) => void; readOnly?: boolean; tone?: 'final' }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[12.5px] font-medium text-muted">{label}</span>
      <span className="flex h-11 overflow-hidden rounded-[12px] bg-[var(--pt-field,var(--tint-2))] ring-1 ring-inset ring-[var(--hair)] focus-within:bg-[var(--pt-field-focus,var(--raised))] focus-within:ring-2 focus-within:ring-[var(--sys-blue)]">
        <span className="grid w-11 shrink-0 place-items-center bg-[var(--tint-2)] text-[13px] text-muted">£</span>
        <input
          aria-label={label}
          inputMode="decimal"
          readOnly={readOnly}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          className={cn('w-full min-w-0 bg-transparent px-3 text-[14px] tabular-nums outline-none', readOnly && tone !== 'final' && 'text-muted', tone === 'final' && 'font-semibold text-[var(--sys-green)]')}
        />
      </span>
    </label>
  )
}

type ProposalLine = { label: string; qty: number; amount: number; each: number }

/** The proposal the customer receives. White paper so a PDF stays readable. */
function Proposal({
  refNo,
  brand,
  brandEmail,
  brandPhone,
  brandAddress,
  customer,
  pickup,
  dropoff,
  pickupAt,
  vehicle,
  classId,
  passengers,
  operator,
  miles,
  service,
  baseFare,
  lines,
  parking,
  waiting,
  discount,
  adjustment,
  total,
  validity,
  customerNotes,
}: {
  refNo: string
  brand: string
  brandEmail: string
  brandPhone: string
  brandAddress: string
  customer: { name: string; email: string; phone: string; company: string }
  pickup: string
  dropoff: string
  pickupAt: string
  vehicle: string
  classId: string
  passengers: number
  operator: string
  miles: number
  service: string
  baseFare: number
  lines: ProposalLine[]
  parking: number
  waiting: number
  discount: number
  adjustment: number
  total: number
  validity: string
  customerNotes: string
}) {
  const travel = new Date(pickupAt)
  const when = Number.isNaN(travel.getTime()) ? pickupAt : travel.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  const issued = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const car = fleetOf(classId)
  const rows: { label: string; detail: string; amount: number; image?: string; description?: string; benefits?: string[] }[] = [
    { label: vehicle, detail: `Chauffeur transfer · ${operator} · ${miles} miles · ${service}`, amount: baseFare, image: car.image, description: car.description, benefits: car.benefits },
    ...lines.map((line) => ({ label: line.label, detail: line.qty > 1 ? `${line.qty} × £${pounds(line.each)}` : '', amount: line.amount })),
  ]
  if (parking) rows.push({ label: 'Parking charge', detail: '', amount: parking })
  if (waiting) rows.push({ label: 'Waiting charge', detail: '', amount: waiting })
  if (discount) rows.push({ label: 'Discount', detail: '', amount: -discount })
  if (adjustment) rows.push({ label: 'Adjustment', detail: '', amount: adjustment })

  return (
    <article id="quote-preview" className="overflow-hidden rounded-[22px] bg-white text-[#1d1d1f] shadow-[0_24px_60px_-32px_rgba(0,0,0,.5)] ring-1 ring-black/10">
      <header className="flex flex-wrap items-start justify-between gap-4 bg-[#1d1d1f] px-6 py-5 text-white sm:px-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">Proposal</p>
          <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">{brand}</h2>
          <p className="mt-1 max-w-sm text-[12px] leading-5 text-white/70">{brandAddress}</p>
        </div>
        <div className="text-left sm:text-right">
          <p className="font-mono text-[15px] font-semibold">{refNo}</p>
          <p className="mt-1 text-[12px] text-white/70">Issued {issued}</p>
          <p className="text-[12px] text-white/70">{validity}</p>
        </div>
      </header>
      <div className="grid gap-6 px-6 py-6 sm:grid-cols-2 sm:px-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6e6e73]">Prepared for</p>
          <p className="mt-1 text-[16px] font-semibold">{customer.name}</p>
          {customer.company && <p className="text-[13px] text-[#6e6e73]">{customer.company}</p>}
          <p className="mt-1 text-[13px] text-[#6e6e73]">{customer.email}</p>
          {customer.phone && <p className="text-[13px] text-[#6e6e73]">{customer.phone}</p>}
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6e6e73]">Journey</p>
          <p className="mt-1 text-[14px] font-medium">{pickup}</p>
          <p className="text-[13px] text-[#6e6e73]">to {dropoff}</p>
          <p className="mt-2 text-[13px]">{when}</p>
          <p className="text-[13px] text-[#6e6e73]">{passengers} passenger{passengers === 1 ? '' : 's'}</p>
        </div>
      </div>
      <table className="w-full border-t border-[#ececee] text-left text-[13px]">
        <thead>
          <tr className="text-[11px] uppercase tracking-[0.06em] text-[#6e6e73]">
            <th className="px-6 py-2 font-semibold sm:px-8">Description</th>
            <th className="px-6 py-2 text-right font-semibold sm:px-8">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-[#f2f2f4]">
              <td className="px-6 py-3 sm:px-8">
                <div className="flex items-start gap-3">
                  {row.image && <img src={row.image} alt="" className="h-[76px] w-[118px] shrink-0 rounded-[10px] bg-[#f2f2f4] object-cover" />}
                  <div className="min-w-0">
                    <span className="block font-semibold">{row.label}</span>
                    {row.description && <span className="mt-0.5 block text-[12.5px] leading-5 text-[#3a3a3c]">{row.description}</span>}
                    {row.benefits && (
                      <span className="mt-1.5 flex flex-wrap gap-1">
                        {row.benefits.map((benefit) => (
                          <span key={benefit} className="rounded-full bg-[#f2f2f4] px-2 py-0.5 text-[11px] text-[#3a3a3c]">{benefit}</span>
                        ))}
                      </span>
                    )}
                    {row.detail && <span className="mt-1 block text-[12px] text-[#6e6e73]">{row.detail}</span>}
                  </div>
                </div>
              </td>
              <td className="px-6 py-3 text-right align-top font-medium tabular-nums sm:px-8">{row.amount < 0 ? `−£${pounds(-row.amount)}` : `£${pounds(row.amount)}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-end justify-between gap-4 border-t border-[#ececee] px-6 py-5 sm:px-8">
        <div className="max-w-md text-[13px] leading-5 text-[#6e6e73]">
          {customerNotes && <p className="mb-2 text-[#1d1d1f]">{customerNotes}</p>}
          <p>This proposal is prepared for {customer.name}. Reply to accept and we will confirm the chauffeur.</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6e6e73]">Total</p>
          <p className="text-[28px] font-semibold tabular-nums tracking-[-0.03em] text-[#0b7a43]">£{pounds(total)}</p>
        </div>
      </div>
      <footer className="flex flex-wrap justify-between gap-2 border-t border-[#ececee] px-6 py-3 text-[12px] text-[#6e6e73] sm:px-8">
        <span>{brandPhone}</span>
        <span>{brandEmail}</span>
      </footer>
    </article>
  )
}

/** The proposal for a saved quotation or one of its versions. */
export function QuotePreview({ quote }: { quote: Rec }) {
  const { data } = useAdmin()
  const classId = asClass(String(quote.vehicle ?? 'saloon'))
  const cls = data.classes.find((c) => c.id === classId)
  const fee = Number(data.forms.master?.childSeatFee) || 10
  const qty = [
    { label: 'Child Seat', n: Number(quote.childSeats) || 0, each: fee },
    { label: 'Booster Seat', n: Number(quote.boosterSeats) || 0, each: 10 },
    { label: 'Convertible Seat', n: Number(quote.convertibleSeats) || 0, each: 15 },
    { label: 'Bouquet of Flowers', n: Number(quote.flowers) || 0, each: 35 },
  ].filter((line) => line.n > 0)
  const flags = [
    quote.alcohol === true ? { label: 'Alcohol Package', n: 1, each: 45 } : null,
    quote.airportAssist === true ? { label: 'Airport Assistance', n: 1, each: 25 } : null,
    quote.closeProtection === true ? { label: 'Close Protection', n: 1, each: 150 } : null,
  ].filter((line) => !!line)
  const lines = [...qty, ...flags].map((line) => ({ label: line.label, qty: line.n, each: line.each, amount: line.n * line.each }))
  const extras = lines.reduce((t, line) => t + line.amount, 0)
  const park = Number(quote.parking) || 0
  const wait = Number(quote.waiting) || 0
  const off = Number(quote.discount) || 0
  const adj = Number(quote.adjustment) || 0
  const total = Number(quote.price) || 0
  const calculated = Number(quote.calculated) || 0
  const baseFare = calculated > 0 ? Math.max(0, Math.round((calculated - extras) * 100) / 100) : Math.max(0, Math.round((total - park - wait + off - adj) * 100) / 100)
  const noted = String(quote.notes ?? '').match(/(\d+(?:\.\d+)?) miles/)
  const miles = Number(quote.miles) || (noted ? Number(noted[1]) : 0)
  const hours = quote.validityHours === '' || quote.validityHours == null ? NaN : Number(quote.validityHours)
  const airport = /airport|heathrow|gatwick|stansted|luton/i.test(`${quote.pickup} ${quote.dropoff}`)
  return (
    <Proposal
      refNo={String(quote.ref ?? '')}
      brand={data.settings.company}
      brandEmail={data.settings.supportEmail}
      brandPhone={data.settings.supportPhone}
      brandAddress={data.settings.address}
      customer={{ name: String(quote.name ?? ''), email: String(quote.email ?? ''), phone: String(quote.phone ?? ''), company: String(quote.company ?? '') }}
      pickup={String(quote.pickup ?? '')}
      dropoff={String(quote.dropoff ?? '')}
      pickupAt={String(quote.pickupAt ?? '')}
      vehicle={`${cls?.name ?? 'Vehicle'} · ${cls?.example ?? ''}`}
      classId={classId}
      passengers={Math.max(1, Number(quote.passengers) || 1)}
      operator={String(quote.operator || 'Premium Transfers')}
      miles={miles}
      service={airport ? 'Airport transfer' : 'Point to point'}
      baseFare={baseFare}
      lines={lines}
      parking={park}
      waiting={wait}
      discount={off}
      adjustment={adj}
      total={total}
      validity={hours > 0 ? `Valid for ${hours} hour${hours === 1 ? '' : 's'}` : 'No expiry'}
      customerNotes={String(quote.customerNotes ?? '')}
    />
  )
}

/** Open the proposal in a print view so it can be saved as a PDF. */
export function printProposal(title: string) {
  const node = document.getElementById('quote-preview')
  if (!node) return
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  const win = frame.contentWindow
  if (!doc || !win) {
    frame.remove()
    return
  }
  doc.open()
  doc.write(`<!doctype html><html><head><title>${title}</title><base href="${location.origin}/"></head><body style="margin:24px;background:#fff"></body></html>`)
  doc.close()
  document.querySelectorAll('link[rel="stylesheet"], style').forEach((el) => doc.head.appendChild(el.cloneNode(true)))
  doc.body.appendChild(node.cloneNode(true))
  setTimeout(() => {
    win.focus()
    win.print()
    setTimeout(() => frame.remove(), 1000)
  }, 250)
}
