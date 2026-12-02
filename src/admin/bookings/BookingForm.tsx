import { useState } from 'react'
import { brands } from '../../data/ceo'
import { useAdmin, type BookingDraft } from '../store'
import { quote } from '../pricing'
import type { Booking, Brand, ClassId, PaymentMethod, ServiceType } from '../types'
import { Button, Field, Input, Rows, SectionTitle, SelectInput, Sheet, Switch, TextArea, money } from '../ui'
import { cn } from '../../components/ui'

type Form = {
  customerId: number | 'new'
  newName: string
  newPhone: string
  newEmail: string
  newBrand: Brand
  service: ServiceType
  airport: string
  fromAirport: boolean
  pickup: string
  dropoff: string
  pickupAt: string
  flight: string
  meetGreet: boolean
  hours: number
  miles: number
  classId: ClassId
  passengers: number
  luggage: number
  payment: PaymentMethod
  notes: string
}

const pad = (n: number) => String(n).padStart(2, '0')
function inTwoHours() {
  const d = new Date(Date.now() + 2 * 3600_000)
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromBooking(b: Booking): Form {
  const fromAirport = !!b.airport && b.pickup.includes(`(${b.airport})`)
  return {
    customerId: b.customerId,
    newName: '',
    newPhone: '',
    newEmail: '',
    newBrand: b.brand,
    service: b.service,
    airport: b.airport ?? 'LHR',
    fromAirport,
    pickup: b.pickup,
    dropoff: b.dropoff,
    pickupAt: b.pickupAt,
    flight: b.flight ?? '',
    meetGreet: b.meetGreet,
    hours: b.hours ?? 3,
    miles: b.miles,
    classId: b.classId,
    passengers: b.passengers,
    luggage: b.luggage,
    payment: b.payment,
    notes: b.notes,
  }
}

const blank = (): Form => ({
  customerId: 'new',
  newName: '',
  newPhone: '',
  newEmail: '',
  newBrand: 'pt',
  service: 'Airport transfer',
  airport: 'LHR',
  fromAirport: true,
  pickup: '',
  dropoff: '',
  pickupAt: inTwoHours(),
  flight: '',
  meetGreet: true,
  hours: 3,
  miles: 18,
  classId: 'saloon',
  passengers: 1,
  luggage: 1,
  payment: 'Card',
  notes: '',
})

/** Create or edit a booking. The fare is quoted live from Settings → Pricing. */
export default function BookingForm({ open, booking, onClose, onSaved }: { open: boolean; booking: Booking | null; onClose: () => void; onSaved?: (id: number, pickupAt: string) => void }) {
  const { data, actions } = useAdmin()
  const [f, setF] = useState<Form>(() => (booking ? fromBooking(booking) : blank()))
  const [tried, setTried] = useState(false)
  // re-seed the form whenever the sheet opens for a different booking
  const [openedFor, setOpenedFor] = useState<number | null | undefined>(undefined)
  if (open && openedFor !== (booking?.id ?? null)) {
    setOpenedFor(booking?.id ?? null)
    setF(booking ? fromBooking(booking) : blank())
    setTried(false)
  }
  if (!open && openedFor !== undefined) setOpenedFor(undefined)

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const cls = data.classes.find((c) => c.id === f.classId)!
  const airport = data.airports.find((a) => a.code === f.airport)
  const customer = f.customerId === 'new' ? null : data.customers.find((c) => c.id === f.customerId)
  const hasAccount = !!customer?.accountId
  const airportLabel = airport ? `${airport.name} (${airport.code})` : ''
  const pickup = f.service === 'Airport transfer' && f.fromAirport ? airportLabel : f.pickup
  const dropoff = f.service === 'Hourly' ? 'As directed' : f.service === 'Airport transfer' && !f.fromAirport ? airportLabel : f.dropoff

  const fresh = quote({ service: f.service, classId: f.classId, miles: f.miles, hours: f.hours, airport: f.airport, meetGreet: f.service === 'Airport transfer' && f.meetGreet, pickupAt: f.pickupAt }, data.classes, data.airports, data.settings)
  // an existing job keeps its agreed fare (e.g. from a quotation) until a pricing input changes
  const priceKeys = ['service', 'classId', 'miles', 'hours', 'airport', 'meetGreet', 'pickupAt'] as const
  const orig = booking ? fromBooking(booking) : null
  const keepFare = !!booking && !!orig && priceKeys.every((k) => f[k] === orig[k])
  const q = keepFare ? { lines: [{ label: 'Agreed fare', amount: booking!.fare }], total: booking!.fare } : fresh

  const errors: Partial<Record<string, string>> = {}
  if (f.customerId === 'new') {
    if (!f.newName.trim()) errors.newName = 'Enter the passenger’s name'
    if (!f.newPhone.trim() && !f.newEmail.trim()) errors.newEmail = 'Add a phone number or an email'
    else if (f.newEmail.trim() && !/^\S+@\S+\.\S+$/.test(f.newEmail.trim())) errors.newEmail = 'That email doesn’t look right'
  }
  if (!f.pickupAt) errors.pickupAt = 'Choose a pickup date and time'
  if (!pickup.trim()) errors.pickup = 'Enter a pickup address'
  if (f.service !== 'Hourly' && !dropoff.trim()) errors.dropoff = 'Enter a drop-off address'
  if (f.service !== 'Hourly' && !(f.miles > 0) && !keepFare) errors.miles = 'Enter the journey distance'
  if (f.service === 'Hourly' && f.hours < 2) errors.hours = 'Minimum hire is 2 hours'
  if (f.passengers > cls.passengers) errors.passengers = `${cls.name} seats ${cls.passengers}`
  if (f.luggage > cls.luggage) errors.luggage = `${cls.name} takes ${cls.luggage} bags`
  if (f.passengers < 1) errors.passengers = 'At least 1 passenger'
  const err = (k: string) => (tried ? errors[k] : undefined)

  function submit() {
    setTried(true)
    if (Object.keys(errors).length) return
    let customerId = f.customerId
    let brand: Brand = customer?.brand ?? f.newBrand
    if (customerId === 'new') {
      const id = data.customers.reduce((m, c) => Math.max(m, c.id), 0) + 1
      actions.saveCustomer({ id: 0, name: f.newName.trim(), phone: f.newPhone.trim(), email: f.newEmail.trim(), brand: f.newBrand, accountId: null, createdAt: new Date().toISOString().slice(0, 16), notes: '' })
      customerId = id
      brand = f.newBrand
    }
    const draft: BookingDraft = {
      id: booking?.id,
      brand,
      customerId,
      pickupAt: f.pickupAt,
      service: f.service,
      pickup: pickup.trim(),
      dropoff: dropoff.trim(),
      airport: f.service === 'Airport transfer' ? f.airport : undefined,
      flight: f.service === 'Airport transfer' && f.fromAirport && f.flight.trim() ? f.flight.trim().toUpperCase() : undefined,
      meetGreet: f.service === 'Airport transfer' && f.meetGreet,
      hours: f.service === 'Hourly' ? f.hours : undefined,
      miles: f.service === 'Hourly' ? 0 : f.miles,
      classId: f.classId,
      passengers: f.passengers,
      luggage: f.luggage,
      fare: q.total,
      status: booking?.status ?? 'Confirmed',
      driverId: booking?.driverId ?? null,
      vehicleId: booking?.vehicleId ?? null,
      payment: f.payment === 'Account' && !hasAccount ? 'Card' : f.payment,
      paid: booking?.paid ?? 'Unpaid',
      notes: f.notes.trim(),
    }
    // a different car class means the assigned car may no longer fit
    if (booking && booking.classId !== f.classId && booking.vehicleId) {
      const v = data.vehicles.find((x) => x.id === booking.vehicleId)
      if (v && v.classId !== f.classId) Object.assign(draft, { driverId: null, vehicleId: null, status: 'Confirmed' })
    }
    const id = actions.saveBooking(draft)
    onClose()
    onSaved?.(id, draft.pickupAt)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={booking ? `Edit ${booking.ref}` : 'New booking'}
      sub={booking ? 'Changes re-quote the fare from current pricing' : 'Fare is quoted live from Settings → Pricing'}
      width={560}
      onSubmit={submit}
      footer={
        <>
          <div className="mr-auto">
            <p className="text-[11.5px] text-muted">Total</p>
            <p className="text-[20px] font-semibold tabular-nums leading-tight">{money(q.total)}</p>
          </div>
          <Button variant="plain" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{booking ? 'Save changes' : 'Create booking'}</Button>
        </>
      }
    >
      <SectionTitle>Passenger</SectionTitle>
      <div className="grid gap-3">
        <Field label="Customer">
          <SelectInput value={String(f.customerId)} onChange={(e) => set('customerId', e.target.value === 'new' ? 'new' : Number(e.target.value))}>
            <option value="new">+ New customer</option>
            {[...data.customers]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.phone || c.email}
                </option>
              ))}
          </SelectInput>
        </Field>
        {f.customerId === 'new' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Full name" error={err('newName')} className="col-span-2 sm:col-span-1">
              <Input value={f.newName} onChange={(e) => set('newName', e.target.value)} placeholder="e.g. Sarah Khan" invalid={!!err('newName')} />
            </Field>
            <Field label="Brand" className="col-span-2 sm:col-span-1">
              <SelectInput value={f.newBrand} onChange={(e) => set('newBrand', e.target.value as Brand)}>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Phone" className="col-span-2 sm:col-span-1">
              <Input value={f.newPhone} onChange={(e) => set('newPhone', e.target.value)} placeholder="+44 7700 900123" inputMode="tel" />
            </Field>
            <Field label="Email" error={err('newEmail')} className="col-span-2 sm:col-span-1">
              <Input value={f.newEmail} onChange={(e) => set('newEmail', e.target.value)} placeholder="name@example.com" inputMode="email" invalid={!!err('newEmail')} />
            </Field>
          </div>
        )}
      </div>

      <SectionTitle>Journey</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 grid grid-cols-3 gap-1 rounded-[12px] bg-[var(--tint-2)] p-1">
          {(['Airport transfer', 'Point to point', 'Hourly'] as ServiceType[]).map((s) => (
            <button key={s} type="button" onClick={() => set('service', s)} className={cn('h-8 rounded-[9px] text-[12.5px] font-medium', f.service === s ? 'bg-[var(--thumb)] shadow-[var(--thumb-shadow)]' : 'text-muted')}>
              {s}
            </button>
          ))}
        </div>

        {f.service === 'Airport transfer' && (
          <>
            <Field label="Airport">
              <SelectInput value={f.airport} onChange={(e) => set('airport', e.target.value)}>
                {data.airports.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.name} ({a.code})
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Direction">
              <SelectInput value={f.fromAirport ? 'from' : 'to'} onChange={(e) => set('fromAirport', e.target.value === 'from')}>
                <option value="from">Pickup from airport</option>
                <option value="to">Drop-off at airport</option>
              </SelectInput>
            </Field>
          </>
        )}

        <Field label="Pickup" error={err('pickup')} className="col-span-2">
          {f.service === 'Airport transfer' && f.fromAirport ? (
            <Input value={airportLabel} readOnly className="text-muted" />
          ) : (
            <Input value={f.pickup} onChange={(e) => set('pickup', e.target.value)} placeholder="Address, hotel or postcode" invalid={!!err('pickup')} />
          )}
        </Field>
        {f.service !== 'Hourly' && (
          <Field label="Drop-off" error={err('dropoff')} className="col-span-2">
            {f.service === 'Airport transfer' && !f.fromAirport ? (
              <Input value={airportLabel} readOnly className="text-muted" />
            ) : (
              <Input value={f.dropoff} onChange={(e) => set('dropoff', e.target.value)} placeholder="Address, hotel or postcode" invalid={!!err('dropoff')} />
            )}
          </Field>
        )}
        <Field label="Pickup date & time" error={err('pickupAt')}>
          <Input type="datetime-local" value={f.pickupAt} onChange={(e) => set('pickupAt', e.target.value)} invalid={!!err('pickupAt')} />
        </Field>
        {f.service === 'Hourly' ? (
          <Field label="Hours" error={err('hours')}>
            <Input type="number" min={2} max={24} value={f.hours} onChange={(e) => set('hours', Number(e.target.value))} invalid={!!err('hours')} />
          </Field>
        ) : (
          <Field label="Distance (miles)" error={err('miles')}>
            <Input type="number" min={1} step={1} value={f.miles} onChange={(e) => set('miles', Number(e.target.value))} invalid={!!err('miles')} />
          </Field>
        )}
        {f.service === 'Airport transfer' && f.fromAirport && (
          <Field label="Flight number" hint="We track the flight and adjust pickup">
            <Input value={f.flight} onChange={(e) => set('flight', e.target.value)} placeholder="e.g. BA117" />
          </Field>
        )}
        {f.service === 'Airport transfer' && (
          <div className={cn('flex items-end', f.fromAirport ? '' : 'col-span-2')}>
            <Switch checked={f.meetGreet} onChange={(v) => set('meetGreet', v)} label="Meet & greet" hint={`Name board in arrivals · ${money(data.settings.meetGreet)}`} />
          </div>
        )}
      </div>

      <SectionTitle>Vehicle</SectionTitle>
      <div className="grid gap-2">
        {data.classes.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => set('classId', c.id)}
            aria-pressed={f.classId === c.id}
            className={cn('flex items-center gap-3 rounded-[14px] p-3 text-left ring-1 transition-colors', f.classId === c.id ? 'bg-[var(--accent-soft)] ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] ring-transparent hover:bg-[var(--tint-2)]')}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold">{c.name}</span>
              <span className="block text-[11.5px] text-muted">
                {c.example} · {c.passengers} seats · {c.luggage} bags
              </span>
            </span>
            <span className="text-[12.5px] font-semibold tabular-nums text-muted">
              {f.service === 'Hourly' ? `£${c.hourly}/h` : `from ${money(c.minFare)}`}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Field label="Passengers" error={err('passengers')}>
          <Input type="number" min={1} value={f.passengers} onChange={(e) => set('passengers', Number(e.target.value))} invalid={!!err('passengers')} />
        </Field>
        <Field label="Luggage" error={err('luggage')}>
          <Input type="number" min={0} value={f.luggage} onChange={(e) => set('luggage', Number(e.target.value))} invalid={!!err('luggage')} />
        </Field>
      </div>

      <SectionTitle>Payment</SectionTitle>
      <div className="grid gap-3">
        <Field label="Method" hint={hasAccount ? 'This customer can be billed to their company account' : undefined}>
          <SelectInput value={f.payment === 'Account' && !hasAccount ? 'Card' : f.payment} onChange={(e) => set('payment', e.target.value as PaymentMethod)}>
            <option value="Card">Card (charged now)</option>
            <option value="Cash">Cash to driver</option>
            {hasAccount && <option value="Account">Company account (invoiced)</option>}
          </SelectInput>
        </Field>
        <Rows rows={[...q.lines.map((l) => [l.label, money(l.amount)] as [string, string]), ['Total', money(q.total)]]} />
        <Field label="Notes for the driver">
          <TextArea value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Child seat, name on board, access codes…" />
        </Field>
      </div>
    </Sheet>
  )
}
