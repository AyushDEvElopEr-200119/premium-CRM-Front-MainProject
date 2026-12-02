import { useState } from 'react'
import { Calculator, FileText } from 'lucide-react'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { useAdmin } from '../store'
import { quote } from '../pricing'
import type { ClassId, ServiceType } from '../types'
import { Button, Field, Input, SelectInput, Switch, Table, money } from '../ui'
import { cn } from '../../components/ui'

const soon = () => {
  const d = new Date(Date.now() + 86_400_000)
  d.setHours(10, 0, 0, 0)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T10:00`
}

/** Price Calculator: the same fare engine the bookings use, with every class side by side. */
export default function PriceCalculatorPage({ go }: { go: (id: string) => void }) {
  const { data, actions, notify } = useAdmin()
  const [service, setService] = useState<ServiceType>('Airport transfer')
  const [classId, setClassId] = useState<ClassId>('saloon')
  const [airport, setAirport] = useState(data.airports[0]?.code ?? '')
  const [pickup, setPickup] = useState('')
  const [dropoff, setDropoff] = useState('')
  const [miles, setMiles] = useState(18)
  const [hours, setHours] = useState(3)
  const [meetGreet, setMeetGreet] = useState(true)
  const [pickupAt, setPickupAt] = useState(soon)
  const [cust, setCust] = useState({ name: '', email: '', phone: '' })
  const [err, setErr] = useState('')

  const q = (id: ClassId) => quote({ service, classId: id, miles, hours, airport, meetGreet: service === 'Airport transfer' && meetGreet, pickupAt }, data.classes, data.airports, data.settings)
  const result = q(classId)
  const ap = data.airports.find((a) => a.code === airport)
  const from = service === 'Airport transfer' ? (pickup || ap?.name || '') : pickup
  const segCls = (on: boolean) => cn('h-8 flex-1 rounded-[9px] px-3 text-[12.5px] font-medium transition-colors', on ? 'bg-[var(--thumb)] text-ink shadow-[var(--thumb-shadow)]' : 'text-muted hover:text-ink')

  function saveQuotation() {
    if (!cust.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cust.email) || !from.trim() || !dropoff.trim()) {
      setErr('Add the pickup, drop-off, customer name and a valid email to save a quotation.')
      return
    }
    setErr('')
    const list = data.records.quotations ?? []
    actions.saveRecord(
      'quotations',
      { id: 0, ref: `QT-2026${String(list.length + 41).padStart(2, '0')}`, ...cust, pickup: from, dropoff, pickupAt, vehicle: classId, passengers: 1, price: result.total, validUntil: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10), status: 'Draft', createdAt: new Date().toISOString().slice(0, 16), notes: `${service} · ${service === 'Hourly' ? `${hours} h` : `${miles} mi`}` },
      'Quotation saved as draft',
    )
    go('quotations/all')
  }
  function book() {
    if (!cust.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cust.email) || !from.trim() || !dropoff.trim()) {
      setErr('Add the pickup, drop-off, customer name and a valid email to create a booking.')
      return
    }
    setErr('')
    const ref = actions.convertToBooking({ ...cust, pickup: from, dropoff, pickupAt, classId, fare: result.total })
    notify(`Booking ${ref} created`)
    go('booking/upcoming')
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
      <Reveal className="xl:col-span-7">
        <Widget title="Journey" caption="Prices use the Fleet Price tables and site settings">
          <div className="flex gap-1 rounded-[11px] bg-[var(--tint-2)] p-0.5" role="group" aria-label="Service">
            {(['Airport transfer', 'Point to point', 'Hourly'] as ServiceType[]).map((s) => (
              <button key={s} type="button" aria-pressed={service === s} onClick={() => setService(s)} className={segCls(service === s)}>
                {s}
              </button>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {service === 'Airport transfer' && (
              <Field label="Airport">
                <SelectInput value={airport} onChange={(e) => setAirport(e.target.value)}>
                  {data.airports.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.name} ({a.code})
                    </option>
                  ))}
                </SelectInput>
              </Field>
            )}
            <Field label="Pickup date & time">
              <Input type="datetime-local" value={pickupAt} onChange={(e) => setPickupAt(e.target.value)} />
            </Field>
            <Field label="Pickup" className={service === 'Airport transfer' ? 'sm:col-span-2' : undefined}>
              <Input value={pickup} onChange={(e) => setPickup(e.target.value)} placeholder={service === 'Airport transfer' ? (ap?.name ?? 'Terminal') : 'Address or postcode'} />
            </Field>
            <Field label="Drop-off" className="sm:col-span-2">
              <Input value={dropoff} onChange={(e) => setDropoff(e.target.value)} placeholder="Address or postcode" />
            </Field>
            {service === 'Hourly' ? (
              <Field label="Hours" hint="Minimum 2 hours">
                <Input type="number" min={1} value={hours} onChange={(e) => setHours(Number(e.target.value))} />
              </Field>
            ) : (
              <Field label="Distance (miles)">
                <Input type="number" min={0} value={miles} onChange={(e) => setMiles(Number(e.target.value))} />
              </Field>
            )}
            <Field label="Vehicle">
              <SelectInput value={classId} onChange={(e) => setClassId(e.target.value as ClassId)}>
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.example}
                  </option>
                ))}
              </SelectInput>
            </Field>
            {service === 'Airport transfer' && (
              <div className="sm:col-span-2">
                <Switch checked={meetGreet} onChange={setMeetGreet} label="Meet & greet" hint={`Name board in arrivals · ${money(data.settings.meetGreet)}`} />
              </div>
            )}
          </div>

          <h4 className="mt-6 text-[13px] font-semibold">Customer (to save or book)</h4>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input placeholder="Name" aria-label="Customer name" value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} />
            <Input placeholder="Email" aria-label="Customer email" type="email" value={cust.email} onChange={(e) => setCust({ ...cust, email: e.target.value })} />
            <Input placeholder="Phone" aria-label="Customer phone" type="tel" value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} />
          </div>
          {err && <p className="mt-2 text-[12px] text-[var(--sys-red)]">{err}</p>}
        </Widget>
      </Reveal>

      <div className="flex flex-col gap-4 xl:col-span-5">
        <Reveal delay={0.05}>
          <Widget title="Price" caption={data.classes.find((c) => c.id === classId)?.name}>
            <div className="flex items-end gap-2">
              <span className="display text-[40px] font-bold tabular-nums leading-none">{money(result.total)}</span>
              <span className="pb-1 text-[12px] text-muted">inc. VAT {data.settings.vat}%</span>
            </div>
            <dl className="mt-4 divide-y divide-[var(--hair)] rounded-[16px] bg-[var(--tint-1)] px-3.5 text-[13px]">
              {result.lines.map((l) => (
                <div key={l.label} className="flex py-2.5">
                  <dt className="flex-1 text-muted">{l.label}</dt>
                  <dd className="font-medium tabular-nums">{money(l.amount)}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex gap-2">
              <Button variant="plain" className="flex-1" onClick={saveQuotation}>
                <FileText size={15} /> Save quotation
              </Button>
              <Button className="flex-1" onClick={book}>
                <Calculator size={15} /> Create booking
              </Button>
            </div>
          </Widget>
        </Reveal>
        <Reveal delay={0.1}>
          <Widget title="All vehicles" caption="Same journey, every class">
            <Table minWidth={320} head={['Vehicle', 'Seats', 'Price']}>
              {data.classes.map((c) => (
                <tr key={c.id} className={cn('cursor-pointer', c.id === classId && '[&>td]:bg-[color-mix(in_srgb,var(--sys-blue)_10%,transparent)] [&>td:first-child]:rounded-l-[12px] [&>td:last-child]:rounded-r-[12px]')} onClick={() => setClassId(c.id)}>
                  <td>
                    <span className="font-medium">{c.name}</span>
                    <span className="block text-[11.5px] text-muted">{c.example}</span>
                  </td>
                  <td className="tabular-nums">
                    {c.passengers} · {c.luggage} bags
                  </td>
                  <td className="font-semibold tabular-nums">{money(q(c.id).total)}</td>
                </tr>
              ))}
            </Table>
          </Widget>
        </Reveal>
      </div>
    </div>
  )
}
