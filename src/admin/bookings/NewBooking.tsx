import { useRef, useState } from 'react'
import { apiSend } from '../authApi'
import { cash, errorText, ukIso } from '../reports/reportsApi'
import { PlaceInput, type Place } from './BookingActions'
import { Button, Chip, Field, Input, SectionTitle, SelectInput, Sheet, Switch, Tabs, TextArea } from '../ui'

type Offer = { offerId: string; vehicleClass: { name: string; maxPassengers: number; maxLuggage: number }; price: { totalMinor: number; currency: string }; availability: string }

/** A booking taken by the office for a customer, at the website's prices. */
export function NewBooking({ onClose, onSaved }: { onClose: () => void; onSaved: (message: string) => void }) {
  const [type, setType] = useState<'ONE_WAY' | 'HOURLY'>('ONE_WAY')
  const [pickup, setPickup] = useState<Place | null>(null)
  const [dropoff, setDropoff] = useState<Place | null>(null)
  const [when, setWhen] = useState('')
  const [back, setBack] = useState('')
  const [hours, setHours] = useState('3')
  const [passengers, setPassengers] = useState('1')
  const [luggage, setLuggage] = useState('1')
  const [offers, setOffers] = useState<{ key: string; list: Offer[] } | null>(null)
  const [picked, setPicked] = useState('')
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [company, setCompany] = useState('')
  const [flight, setFlight] = useState('')
  const [notes, setNotes] = useState('')
  const [channel, setChannel] = useState('PHONE')
  const [confirm, setConfirm] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  // One key per offer, so a second press can't book twice
  const keys = useRef<Record<string, string>>({})

  const trip = {
    tripType: type,
    pickup,
    ...(dropoff ? { dropoff } : {}),
    pickupAt: when ? ukIso(when) : '',
    ...(type === 'HOURLY' ? { hours: Number(hours) } : back ? { returnAt: ukIso(back) } : {}),
    passengers: Number(passengers),
    luggage: Number(luggage),
  }
  const key = JSON.stringify(trip)
  const list = offers?.key === key ? offers.list : null
  const offer = list?.find((o) => o.offerId === picked)

  async function search() {
    if (!pickup) return setError('Choose the pickup from the list')
    if (type === 'ONE_WAY' && !dropoff) return setError('Choose the drop-off from the list')
    if (!trip.pickupAt) return setError('Choose the date and time')
    if (type === 'ONE_WAY' && back && ukIso(back) <= trip.pickupAt) return setError('The return must be after the pickup')
    setBusy('search')
    setError('')
    setPicked('')
    try {
      const r = await apiSend<{ offers: Offer[] }>('/api/v1/transfers/desk/search', { method: 'POST', body: key })
      setOffers({ key, list: r.offers })
      if (!r.offers.length) setError('No vehicle has a price for this journey')
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy('')
    }
  }

  async function book() {
    if (!offer) return setError('Choose a vehicle')
    if (!first.trim() || !last.trim()) return setError('Enter the passenger’s first and last name')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter the customer’s email')
    if (phone.replace(/\D/g, '').length < 6) return setError('Enter a phone number')
    if (flight.trim() && !/^[A-Z0-9]{2,3}\d{1,4}[A-Z]?$/i.test(flight.trim())) return setError('Enter a flight number like BA114')
    setBusy('book')
    setError('')
    keys.current[offer.offerId] ??= crypto.randomUUID()
    try {
      const r = await apiSend<{ reference: string; returnReference?: string }>('/api/v1/transfers/desk/bookings', {
        method: 'POST',
        headers: { 'Idempotency-Key': keys.current[offer.offerId] },
        body: JSON.stringify({
          offerId: offer.offerId,
          acceptTotalMinor: offer.price.totalMinor,
          channel,
          confirm,
          leadPassenger: { firstName: first.trim(), lastName: last.trim(), email: email.trim().toLowerCase(), phone: phone.trim() },
          passengers: trip.passengers,
          luggage: trip.luggage,
          ...(company.trim() ? { companyName: company.trim() } : {}),
          ...(flight.trim() ? { flightNumber: flight.trim().toUpperCase() } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        }),
      })
      onSaved(`Booking ${r.reference}${r.returnReference ? ` and return ${r.returnReference}` : ''} made`)
    } catch (e) {
      setError(errorText(e))
      setBusy('')
    }
  }

  return (
    <Sheet
      open
      width={640}
      onClose={() => !busy && onClose()}
      title="New booking"
      sub="For a customer on the phone or by email, at the website’s prices. Times are London time."
      onSubmit={() => void (list?.length ? book() : search())}
      footer={
        <>
          <span role="alert" className="self-center text-[12.5px] text-[var(--sys-red)]">{error}</span>
          <Button variant="plain" className="ml-auto" disabled={!!busy} onClick={onClose}>Back</Button>
          {list?.length ? <Button type="submit" disabled={!!busy || !offer}>{busy === 'book' ? 'Booking…' : offer ? `Book for ${cash(offer.price.totalMinor, offer.price.currency)}` : 'Book'}</Button> : <Button type="submit" disabled={!!busy}>{busy === 'search' ? 'Searching…' : 'Find vehicles'}</Button>}
        </>
      }
    >
      <div className="grid gap-4">
        <Tabs id="new-type" label="Journey" value={type} onChange={setType} options={[{ value: 'ONE_WAY', label: 'One way / return' }, { value: 'HOURLY', label: 'By the hour' }]} />
        <PlaceInput label="Pickup" value={pickup?.address ?? ''} onPick={setPickup} />
        <PlaceInput label={type === 'HOURLY' ? 'Drop-off (if known)' : 'Drop-off'} value={dropoff?.address ?? ''} onPick={setDropoff} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Pickup date and time"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
          {type === 'HOURLY' ? <Field label="Hours"><Input type="number" min={1} max={24} value={hours} onChange={(e) => setHours(e.target.value)} /></Field> : <Field label="Return (optional)"><Input type="datetime-local" value={back} onChange={(e) => setBack(e.target.value)} /></Field>}
          <Field label="Passengers"><Input type="number" min={1} max={50} value={passengers} onChange={(e) => setPassengers(e.target.value)} /></Field>
          <Field label="Bags"><Input type="number" min={0} max={50} value={luggage} onChange={(e) => setLuggage(e.target.value)} /></Field>
        </div>
        {list && list.length > 0 && (
          <>
            <ul role="radiogroup" aria-label="Vehicle" className="overflow-hidden rounded-[16px] ring-1 ring-inset ring-[var(--hair)]">
              {list.map((o) => (
                <li key={o.offerId} className="border-t border-[var(--hair)] first:border-t-0">
                  <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-[13px] hover:bg-[var(--tint-1)]">
                    <input type="radio" name="offer" checked={picked === o.offerId} onChange={() => { setPicked(o.offerId); setError('') }} />
                    <span className="min-w-0 flex-1"><span className="font-medium">{o.vehicleClass.name}</span><span className="block text-[12px] text-muted">up to {o.vehicleClass.maxPassengers} passengers, {o.vehicleClass.maxLuggage} bags</span></span>
                    {o.availability !== 'AVAILABLE' && <Chip color="var(--sys-orange)">No free car</Chip>}
                    <span className="font-semibold tabular-nums">{cash(o.price.totalMinor, o.price.currency)}</span>
                  </label>
                </li>
              ))}
            </ul>
            <SectionTitle>Customer</SectionTitle>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="First name"><Input value={first} maxLength={60} autoComplete="off" onChange={(e) => setFirst(e.target.value)} /></Field>
              <Field label="Last name"><Input value={last} maxLength={60} autoComplete="off" onChange={(e) => setLast(e.target.value)} /></Field>
              <Field label="Email" hint="Finds the customer, or adds a new one"><Input type="email" value={email} maxLength={254} autoComplete="off" onChange={(e) => setEmail(e.target.value)} /></Field>
              <Field label="Phone"><Input type="tel" value={phone} maxLength={32} autoComplete="off" onChange={(e) => setPhone(e.target.value)} /></Field>
              <Field label="Company (optional)"><Input value={company} maxLength={160} onChange={(e) => setCompany(e.target.value)} /></Field>
              <Field label="Flight (optional)"><Input value={flight} maxLength={8} placeholder="BA114" onChange={(e) => setFlight(e.target.value)} /></Field>
            </div>
            <Field label="Notes (optional)"><TextArea value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} /></Field>
            <Field label="Came in by"><SelectInput value={channel} onChange={(e) => setChannel(e.target.value)}><option value="PHONE">Phone</option><option value="EMAIL">Email</option><option value="WHATSAPP">WhatsApp</option><option value="CRM">Office</option></SelectInput></Field>
            <Switch checked={confirm} onChange={setConfirm} label="Confirm it at once" hint="Otherwise it waits under To confirm. The customer is emailed either way." />
          </>
        )}
      </div>
    </Sheet>
  )
}
