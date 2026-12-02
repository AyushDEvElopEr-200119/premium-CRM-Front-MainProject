import { useEffect, useState, type ReactNode } from 'react'
import { AlertTriangle, Ban, Banknote, CalendarClock, Check, CheckCheck, Copy, CreditCard, Eye, FileText, Mail, Phone, RotateCcw, UserRoundCog, UserX } from 'lucide-react'
import { apiSend } from '../authApi'
import { useAdmin } from '../store'
import type { BrandId } from '../../data/ceo'
import { ExceptionSheet } from '../reports/ExceptionSheet'
import { TONE, cash, errorText, ukDate, ukDay, ukTime, words } from '../reports/reportsApi'
import { BookingAction, type ActionKind } from './BookingActions'
import { RUNNING, statusOfEntry, sumOf, tripText, type Chauffeur, type LiveBooking } from './bookingModel'
import { Button, Chip, Confirm, Field, Input, Rows, SelectInput, Sheet, Tabs, type ActionItem } from '../ui'

type Kind = ActionKind | 'exception' | 'driver' | 'payment' | 'confirm' | 'progress' | 'unassign'

/** What the menu of a booking needs to know; the rest is loaded when it is opened. */
export type DeskRow = { id: string; reference: string; status: string; pickupAt: string; multi: boolean; driver: '' | 'dispatch' | string; email?: string; phone?: string | null }
export const rowOf = (b: LiveBooking): DeskRow => ({ id: b.id, reference: b.priceBreakdown?.group?.reference ?? b.reference, status: b.status, pickupAt: b.pickupAt, multi: !!b.priceBreakdown?.group, driver: b.driverId ? 'dispatch' : (b.priceBreakdown?.chauffeur?.name ?? ''), email: b.priceBreakdown?.passengerEmail, phone: b.passengerPhone })

/** The step after this one, for a driver without the app. */
const NEXT: Record<string, { to: string; label: string }> = {
  CONFIRMED: { to: 'ASSIGNED', label: 'Mark driver assigned' },
  ASSIGNED: { to: 'DRIVER_EN_ROUTE', label: 'Mark driver on the way' },
  DRIVER_EN_ROUTE: { to: 'ARRIVED', label: 'Mark driver arrived' },
  ARRIVED: { to: 'IN_PROGRESS', label: 'Mark journey started' },
  IN_PROGRESS: { to: 'COMPLETED', label: 'Mark completed' },
}

/**
 * Everything that can be done to a booking, for any list of them: `menu` for a row's three dots, `open` for its
 * details, and `node` to put on the page. A whole multi-day booking is confirmed and cancelled together; the rest
 * is done trip by trip in its details.
 */
export function useBookingDesk(brand: BrandId, onChanged: () => void) {
  const { notify } = useAdmin()
  const [open, setOpen] = useState('')
  const [version, setVersion] = useState(0)
  const [act, setAct] = useState<{ kind: Kind; b: LiveBooking; whole: boolean; to?: string } | null>(null)
  const [loading, setLoading] = useState(false)

  const changed = (message: string) => {
    setAct(null)
    notify(message)
    setVersion((n) => n + 1)
    onChanged()
  }

  async function start(kind: Kind, id: string, whole = false, to = '') {
    if (loading) return
    setLoading(true)
    try {
      setAct({ kind, b: await apiSend<LiveBooking>(`/api/v1/bookings/${id}`), whole, to })
    } catch (e) {
      notify(errorText(e), 'error')
    } finally {
      setLoading(false)
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      notify(`${text} copied`)
    } catch {
      notify('The reference could not be copied', 'error')
    }
  }

  function menu(r: DeskRow): ActionItem[] {
    const over = ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(r.status)
    const started = ['ARRIVED', 'IN_PROGRESS'].includes(r.status)
    const late = new Date(r.pickupAt) < new Date()
    const next = NEXT[r.status]
    const items: (ActionItem | false)[] = [
      { label: 'View full details', icon: Eye, onSelect: () => setOpen(r.id) },
      r.status === 'PENDING' && { label: r.multi ? 'Confirm all days' : 'Confirm booking', icon: Check, onSelect: () => void start('confirm', r.id, r.multi) },
      RUNNING.includes(r.status) && !started && r.driver !== 'dispatch' && { label: r.driver ? 'Change driver' : 'Assign driver', icon: UserRoundCog, onSelect: () => void start('driver', r.id) },
      r.driver === 'dispatch' && ['ASSIGNED', 'DRIVER_EN_ROUTE'].includes(r.status) && { label: 'Take driver off', icon: UserX, onSelect: () => void start('unassign', r.id) },
      !!next && !!r.driver && { label: next.label, icon: CheckCheck, onSelect: () => void start('progress', r.id, false, next.to) },
      !over && !started && { label: 'Change booking', icon: CalendarClock, onSelect: () => void start('amend', r.id) },
      r.status !== 'CANCELLED' && { label: 'Record payment', icon: CreditCard, onSelect: () => void start('payment', r.id) },
      !over && late && r.status !== 'PENDING' && r.status !== 'IN_PROGRESS' && { label: 'Report no-show', icon: UserX, onSelect: () => void start('noshow', r.id) },
      (['ASSIGNED', 'DRIVER_EN_ROUTE'].includes(r.status) || (r.status === 'CONFIRMED' && !!r.driver)) && { label: 'Driver fell away', icon: AlertTriangle, onSelect: () => void start('failure', r.id) },
      (r.status === 'CANCELLED' || r.status === 'NO_SHOW') && { label: 'Rebook', icon: RotateCcw, onSelect: () => void start('rebook', r.id) },
      { label: 'Refund', icon: Banknote, onSelect: () => void start('refund', r.id) },
      { label: 'Open exception', icon: AlertTriangle, onSelect: () => void start('exception', r.id) },
      { label: 'Timeline', icon: FileText, onSelect: () => void start('timeline', r.id) },
      { label: 'Copy reference', icon: Copy, onSelect: () => void copy(r.reference) },
      !!r.email && { label: 'Email customer', icon: Mail, onSelect: () => window.open(`mailto:${encodeURIComponent(r.email!)}?subject=${encodeURIComponent(`Your booking ${r.reference}`)}`) },
      !!r.phone && { label: 'Call customer', icon: Phone, onSelect: () => window.open(`tel:${r.phone!.replace(/[^+\d]/g, '')}`) },
      !over && !started && { label: r.multi ? 'Cancel all days' : 'Cancel booking', icon: Ban, danger: true, onSelect: () => void start('cancel', r.id, r.multi) },
    ]
    return items.filter((x): x is ActionItem => !!x)
  }

  const name = act ? (act.whole ? (act.b.priceBreakdown?.group?.reference ?? act.b.reference) : act.b.reference) : ''
  const send = async (path: string, body: object, message: string) => {
    if (!act) return
    try {
      await apiSend(`/api/v1/${path}`, { method: 'POST', body: JSON.stringify(body) })
      changed(message)
    } catch (e) {
      notify(errorText(e), 'error')
      setAct(null)
    }
  }
  const forms: ActionKind[] = ['amend', 'cancel', 'noshow', 'refund', 'rebook', 'failure', 'timeline']
  const node = (
    <>
      {open && (!act || ['confirm', 'progress', 'unassign'].includes(act.kind)) && <DetailsSheet key={open} id={open} version={version} menu={menu} onClose={() => setOpen('')} onStart={(k, id, whole, to) => void start(k, id, whole, to)} />}
      {act && forms.includes(act.kind as ActionKind) && <BookingAction key={`${act.kind}${act.b.id}`} kind={act.kind as ActionKind} b={{ ...act.b, reference: name }} whole={act.whole} onClose={() => setAct(null)} onDone={changed} />}
      {act?.kind === 'exception' && <ExceptionSheet row={null} brand={brand} booking={act.b} onClose={() => setAct(null)} onSaved={() => { setAct(null); onChanged() }} />}
      {act?.kind === 'driver' && <DriverSheet key={act.b.id} booking={act.b} onClose={() => setAct(null)} onSaved={changed} />}
      {act?.kind === 'payment' && <PaymentSheet key={act.b.id} booking={act.b} onClose={() => setAct(null)} onSaved={changed} />}
      <Confirm keepLabel="Not yet" open={act?.kind === 'confirm'} onClose={() => setAct(null)} title={`Confirm ${name}?`} body="The customer gets their voucher under My Bookings." confirmLabel={act?.whole ? 'Confirm all days' : 'Confirm booking'} onConfirm={() => act && void send(`bookings/${act.b.id}${act.whole ? '/group' : ''}/confirm`, {}, `${name} confirmed`)} />
      <Confirm keepLabel="Back" open={act?.kind === 'progress'} onClose={() => setAct(null)} title={`${words(act?.to ?? '')}: ${name}?`} body="For a driver who doesn’t use the app. It is written in the timeline and can’t be taken back." confirmLabel="Yes" onConfirm={() => act && void send(`bookings/${act.b.id}/progress`, { to: act.to }, `${name}: ${words(act.to ?? '')}`)} />
      <Confirm keepLabel="Back" open={act?.kind === 'unassign'} onClose={() => setAct(null)} title={`Take the driver off ${name}?`} body="The booking goes back to Confirmed, for another driver." confirmLabel="Take off" danger onConfirm={() => act && void send(`dispatch/bookings/${act.b.id}/unassign`, { reason: 'Changed by the office' }, `${name} needs a driver`)} />
    </>
  )
  return { menu, open: setOpen, node }
}

/** A booking in full. A multi-day one day by day, with each trip's own driver, price and actions. */
function DetailsSheet({ id, version, menu, onClose, onStart }: { id: string; version: number; menu: (r: DeskRow) => ActionItem[]; onClose: () => void; onStart: (kind: Kind, id: string, whole?: boolean, to?: string) => void }) {
  const [rows, setRows] = useState<LiveBooking[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    apiSend<LiveBooking[]>(`/api/v1/bookings/${id}/group`)
      .then((next) => live && (setRows(next), setError('')))
      .catch((e) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [id, version])

  if (!rows)
    return (
      <Sheet open width={720} onClose={onClose} title="Booking" footer={<Button variant="plain" className="ml-auto" onClick={onClose}>Close</Button>}>
        {error ? <p role="alert" className="text-[12.5px] text-[var(--sys-red)]">{error}</p> : <p className="text-[12.5px] text-muted">Loading…</p>}
      </Sheet>
    )

  const first = rows[0]
  const p0 = first.priceBreakdown ?? {}
  const multi = !!p0.group
  const reference = p0.group?.reference ?? first.reference
  const status = multi ? statusOfEntry(rows) : first.status
  const days = new Map<number, LiveBooking[]>()
  for (const b of rows) days.set(b.priceBreakdown?.group?.day ?? 1, [...(days.get(b.priceBreakdown?.group?.day ?? 1) ?? []), b])
  const active = rows.filter((b) => b.status !== 'CANCELLED')
  const deposit = active.reduce((n, b) => n + (b.priceBreakdown?.deposit?.amountMinor ?? 0), 0)
  const paid = rows.flatMap((b) => b.payments ?? []).filter((x) => x.status === 'CAPTURED')
  const paidMinor = paid.reduce((n, x) => n + x.amountMinor, 0)
  const total = Math.round(sumOf(rows) * 100)
  const c = first.currency
  const wedding = p0.wedding

  function print() {
    const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (x) => `&#${x.charCodeAt(0)};`)
    const trips = [...days.entries()].map(([day, list]) => `<h2>${multi ? `Day ${day} · ` : ''}${esc(ukDay(list[0].pickupAt))}</h2>${list.map((b) => { const d = b.priceBreakdown?.chauffeur; return `<p><b>${esc(ukTime(b.pickupAt))}</b> ${esc(b.reference)} · ${esc(b.priceBreakdown?.fleetTypeName)}<br>From: ${esc(b.pickupAddress)}${(b.stops ?? []).map((s) => `<br>Via: ${esc(s.address)}`).join('')}<br>To: ${esc(b.dropoffAddress ?? 'As directed')}${b.flightNumber ? `<br>Flight: ${esc(b.flightNumber)}` : ''}${d ? `<br>Driver: ${esc([d.name, d.phone, d.vehicle, d.plate].filter(Boolean).join(' · '))}` : ''}${b.notes ? `<br>${esc(b.notes).replace(/\n/g, '<br>')}` : ''}</p>` }).join('')}`).join('')
    const w = window.open('', '_blank', 'width=800,height=900')
    if (!w) return setError('The browser blocked the print window')
    w.document.write(`<!doctype html><title>Job sheet ${esc(reference)}</title><style>body{font:14px/1.5 Arial;margin:32px;color:#111}h1{font-size:20px}h2{font-size:15px;border-bottom:1px solid #ccc;padding-bottom:4px;margin-top:24px}</style><h1>Job sheet ${esc(reference)}</h1><p>${esc(words(status))}<br>Passenger: ${esc(first.passengerName)} · ${esc(first.passengerPhone)}<br>${first.passengers} passengers, ${first.luggage} bags</p>${trips}`)
    w.document.close()
    w.focus()
    w.print()
  }

  return (
    <Sheet
      open
      width={720}
      onClose={onClose}
      title={reference}
      sub={<span className="flex flex-wrap items-center gap-2"><Chip color={TONE[status] ?? 'var(--sys-gray)'}>{words(status)}</Chip>{multi ? `Multi-day · ${days.size} days, ${rows.length} trips` : tripText(first)} · booked {ukDate(first.createdAt)}</span>}
      footer={
        <>
          {status === 'PENDING' && <Button onClick={() => onStart('confirm', first.id, multi)}>{multi ? 'Confirm all days' : 'Confirm'}</Button>}
          {['PENDING', 'CONFIRMED', 'ASSIGNED', 'DRIVER_EN_ROUTE'].includes(status) && <Button variant="danger" onClick={() => onStart('cancel', first.id, multi)}>{multi ? 'Cancel all days' : 'Cancel booking'}</Button>}
          <Button variant="plain" className="ml-auto" onClick={print}><FileText size={14} /> Job sheet</Button>
          <Button variant="plain" onClick={onClose}>Close</Button>
        </>
      }
    >
      {error && <p role="alert" className="mb-3 text-[12.5px] text-[var(--sys-red)]">{error}</p>}
      <Section title="Customer">
        <Rows
          rows={[
            ['Passenger', first.passengerName ?? '—'],
            ['Phone', first.passengerPhone ? <a key="p" className="text-[var(--sys-blue-ink)] hover:underline" href={`tel:${first.passengerPhone.replace(/[^+\d]/g, '')}`}>{first.passengerPhone}</a> : '—'],
            ['Email', p0.passengerEmail ? <a key="e" className="break-all text-[var(--sys-blue-ink)] hover:underline" href={`mailto:${p0.passengerEmail}`}>{p0.passengerEmail}</a> : '—'],
            ['Travelling', `${first.passengers} passengers, ${first.luggage} bags`],
            ['Booked through', words(first.channel ?? 'WEB')],
            ...(wedding ? ([['Couple', [wedding.bride, wedding.groom].filter(Boolean).join(' & ') || '—'], ['Ceremony', wedding.ceremony], ['Reception', wedding.reception || '—'], ...(wedding.plannerEmail ? [['Planner', wedding.plannerEmail] as [string, string]] : [])] as [string, string][]) : []),
          ]}
        />
      </Section>
      {[...days.entries()].map(([day, trips]) => (
        <Section key={day} title={multi ? `Day ${day} · ${ukDay(trips[0].pickupAt)}` : `Journey · ${ukDay(trips[0].pickupAt)}`} right={cash(Math.round(sumOf(trips) * 100), c)}>
          <ul className="overflow-hidden rounded-[16px] ring-1 ring-inset ring-[var(--hair)]">
            {trips.map((b) => {
              const p = b.priceBreakdown ?? {}
              const actions = menu({ ...rowOf(b), reference: b.reference }).filter((x) => !['View full details', 'Confirm all days', 'Cancel all days', 'Copy reference', 'Email customer', 'Call customer', 'Cancel booking', 'Confirm booking'].includes(x.label))
              return (
                <li key={b.id} className="border-t border-[var(--hair)] px-4 py-3 first:border-t-0">
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="font-semibold tabular-nums">{ukTime(b.pickupAt)}</span>
                    <span className="text-muted">{[p.tripType === 'HOURLY' ? `Hourly, ${b.hours} hours` : '', p.fleetTypeName, (p.vehicles ?? 1) > 1 ? `car ${p.vehicle} of ${p.vehicles}` : '', b.distanceMeters ? `${(b.distanceMeters / 1609.34).toFixed(1)} miles` : ''].filter(Boolean).join(' · ')}</span>
                    {multi && <Chip color={TONE[b.status] ?? 'var(--sys-gray)'}>{words(b.status)}</Chip>}
                    <span className="ml-auto tabular-nums">{cash(Number(b.totalMinor), c)}</span>
                  </div>
                  <p className="mt-1.5 text-[13px]">{b.pickupAddress}</p>
                  {(b.stops ?? []).map((s, i) => <p key={i} className="text-[12.5px] text-muted">via {s.address}</p>)}
                  <p className="text-[13px] text-muted">→ {b.dropoffAddress ?? 'As directed'}{b.flightNumber ? ` · Flight ${b.flightNumber}` : ''}</p>
                  <p className="mt-1 text-[12.5px]">{b.driverId ? 'Driver sent through dispatch' : p.chauffeur?.name ? `Driver: ${[p.chauffeur.name, p.chauffeur.phone, p.chauffeur.vehicle, p.chauffeur.plate].filter(Boolean).join(' · ')}` : <span className="text-muted">No driver yet</span>}</p>
                  {p.lines?.length ? <p className="mt-1 text-[12px] text-muted">{p.lines.map((l) => `${l.label} ${cash(l.amountMinor, c)}`).join(' · ')}</p> : null}
                  {b.cancelReason && <p className="mt-1 text-[12px] text-[var(--sys-red)]">Cancelled: {b.cancelReason}</p>}
                  {b.notes && <p className="mt-1 whitespace-pre-line text-[12px] text-muted">{b.notes}</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {actions.map((a) => <button key={a.label} type="button" onClick={a.onSelect} className={`rounded-full bg-[var(--tint-2)] px-2.5 py-1 text-[11.5px] font-semibold hover:bg-[var(--tint-3)] ${a.danger ? 'text-[var(--sys-red)]' : 'text-ink'}`}>{a.label}</button>)}
                    {multi && ['PENDING', 'CONFIRMED', 'ASSIGNED', 'DRIVER_EN_ROUTE'].includes(b.status) && <button type="button" onClick={() => onStart('cancel', b.id, false)} className="rounded-full bg-[var(--tint-2)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--sys-red)] hover:bg-[var(--tint-3)]">Cancel this trip</button>}
                  </div>
                </li>
              )
            })}
          </ul>
        </Section>
      ))}
      <Section title="Payment">
        <Rows rows={[['Total', <b key="t">{cash(total, c)}</b>], ...(deposit ? ([['Deposit', cash(deposit, c)]] as [string, string][]) : []), ['Paid', cash(paidMinor, c)], ['Still to pay', cash(Math.max(0, total - paidMinor), c)], ...paid.map((x) => [ukDate(x.createdAt), `${cash(x.amountMinor, c)} · ${words(x.provider)}${x.providerRef ? ` · ${x.providerRef}` : ''}`] as [string, string])]} />
      </Section>
    </Sheet>
  )
}

function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-5">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">{title}</h3>
        {right && <span className="text-[12.5px] font-semibold tabular-nums">{right}</span>}
      </div>
      {children}
    </section>
  )
}

type Assignable = { driverId: string; name: string; phone: string; operator: string; vehicle: string; plate: string; availability: string; problem: string }

/** A driver from the list, sent through dispatch, or one typed in. The customer sees either. */
function DriverSheet({ booking, onClose, onSaved }: { booking: LiveBooking; onClose: () => void; onSaved: (message: string) => void }) {
  const saved = booking.priceBreakdown?.chauffeur
  const [draft, setDraft] = useState<Chauffeur>({ name: saved?.name ?? '', phone: saved?.phone ?? '', vehicle: saved?.vehicle ?? '', plate: saved?.plate ?? '' })
  const [list, setList] = useState<Assignable[] | null>(null)
  const [way, setWay] = useState<'list' | 'hand'>(saved ? 'hand' : 'list')
  const [picked, setPicked] = useState('')
  const [offer, setOffer] = useState('DIRECT')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (part: Partial<Chauffeur>) => {
    setDraft((d) => ({ ...d, ...part }))
    setError('')
  }
  useEffect(() => {
    let live = true
    apiSend<Assignable[]>(`/api/v1/dispatch/bookings/${booking.id}/drivers`)
      .then((rows) => {
        if (!live) return
        setList(rows)
        if (!rows.length) setWay('hand')
      })
      .catch((e) => live && (setList([]), setWay('hand'), setError(errorText(e))))
    return () => {
      live = false
    }
  }, [booking.id])

  async function send(call: () => Promise<unknown>, message: string) {
    setBusy(true)
    setError('')
    try {
      await call()
      onSaved(message)
    } catch (e) {
      setBusy(false)
      setError(errorText(e))
    }
  }
  const byHand = (body: Chauffeur, message: string) => send(() => apiSend(`/api/v1/bookings/${booking.id}/chauffeur`, { method: 'PUT', body: JSON.stringify(body) }), message)

  return (
    <Sheet
      open
      width={560}
      onClose={() => !busy && onClose()}
      title={`Driver for ${booking.reference}`}
      sub={`${ukDay(booking.pickupAt)} ${ukTime(booking.pickupAt)} · ${booking.priceBreakdown?.fleetTypeName ?? ''}. The customer sees the first name and initial, the phone number and the car.`}
      onSubmit={() => {
        if (way === 'list') {
          if (booking.status !== 'CONFIRMED') return setError('Only a confirmed booking can be sent to a driver from the list')
          if (!picked) return setError('Choose a driver')
          return void send(() => apiSend(`/api/v1/dispatch/bookings/${booking.id}/assign`, { method: 'POST', body: JSON.stringify({ driverId: picked, mode: offer }) }), offer === 'OFFER' ? `${booking.reference} offered to the driver` : `Driver assigned to ${booking.reference}`)
        }
        const name = draft.name.trim()
        if (name.length < 2) return setError('Enter the driver’s name')
        void byHand({ name, phone: draft.phone.trim(), vehicle: draft.vehicle.trim(), plate: draft.plate.trim().toUpperCase() }, `Driver saved for ${booking.reference}`)
      }}
      footer={
        <>
          {way === 'hand' && saved?.name && <Button variant="danger" disabled={busy} onClick={() => void byHand({ name: '', phone: '', vehicle: '', plate: '' }, `Driver removed from ${booking.reference}`)}>Remove driver</Button>}
          <span role="alert" className="self-center text-[12.5px] text-[var(--sys-red)]">{error}</span>
          <Button variant="plain" className="ml-auto" disabled={busy} onClick={onClose}>Back</Button>
          <Button type="submit" disabled={busy || (way === 'list' && !list?.length)}>{busy ? 'Saving…' : way === 'list' ? 'Assign driver' : 'Save driver'}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Tabs id="driver-way" label="How to assign" value={way} onChange={(v) => { setWay(v); setError('') }} options={[{ value: 'list', label: 'Choose a driver' }, { value: 'hand', label: 'Enter by hand' }]} />
        {way === 'list' ? (
          !list ? <p className="text-[12.5px] text-muted">Loading drivers…</p> : !list.length ? <p className="text-[12.5px] text-muted">No active drivers for this brand in the system yet. Enter the driver by hand, or add drivers for the app first.</p> : (
            <>
              <ul role="radiogroup" aria-label="Drivers" className="max-h-[46vh] overflow-y-auto rounded-[16px] ring-1 ring-inset ring-[var(--hair)]">
                {list.map((d) => (
                  <li key={d.driverId} className="border-t border-[var(--hair)] first:border-t-0">
                    <label className={`flex items-center gap-3 px-4 py-2.5 text-[13px] ${d.problem ? 'opacity-55' : 'cursor-pointer hover:bg-[var(--tint-1)]'}`}>
                      <input type="radio" name="driver" disabled={!!d.problem} checked={picked === d.driverId} onChange={() => { setPicked(d.driverId); setError('') }} />
                      <span className="min-w-0 flex-1"><span className="font-medium">{d.name}</span><span className="block truncate text-[12px] text-muted">{[d.operator, d.vehicle, d.plate, d.phone].filter(Boolean).join(' · ')}</span></span>
                      <Chip color={d.problem ? 'var(--sys-gray)' : 'var(--sys-green)'}>{d.problem || 'Free'}</Chip>
                    </label>
                  </li>
                ))}
              </ul>
              <Field label="How"><SelectInput value={offer} onChange={(e) => setOffer(e.target.value)}><option value="DIRECT">Assign at once</option><option value="OFFER">Offer: the driver accepts in the app</option></SelectInput></Field>
            </>
          )
        ) : (
          <>
            <Field label="Driver’s name"><Input value={draft.name} maxLength={120} autoComplete="off" onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Phone"><Input type="tel" value={draft.phone} maxLength={32} placeholder="+44 7700 900123" autoComplete="off" onChange={(e) => set({ phone: e.target.value })} /></Field>
            <Field label="Car"><Input value={draft.vehicle} maxLength={120} placeholder="Mercedes S-Class" onChange={(e) => set({ vehicle: e.target.value })} /></Field>
            <Field label="Registration"><Input value={draft.plate} maxLength={20} placeholder="LX76 XZZ" onChange={(e) => set({ plate: e.target.value })} /></Field>
          </>
        )}
      </div>
    </Sheet>
  )
}

/** Writes down money received elsewhere. */
function PaymentSheet({ booking, onClose, onSaved }: { booking: LiveBooking; onClose: () => void; onSaved: (message: string) => void }) {
  const paid = (booking.payments ?? []).filter((p) => p.status === 'CAPTURED').reduce((n, p) => n + p.amountMinor, 0)
  const due = Math.max(0, Number(booking.totalMinor) - paid)
  const [amount, setAmount] = useState(due ? (due / 100).toFixed(2) : '')
  const [method, setMethod] = useState('BANK')
  const [reference, setReference] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Sheet
      open
      onClose={() => !busy && onClose()}
      title={`Payment for ${booking.reference}`}
      sub={due ? `${cash(due, booking.currency)} still to pay. This only records money you received; it takes none.` : 'This trip is paid.'}
      onSubmit={() => {
        const minor = Math.round(Number(amount) * 100)
        if (!(minor > 0)) return setError('Enter the amount')
        if (reference.trim().length < 3) return setError('Enter the receipt, transfer or invoice number')
        setBusy(true)
        setError('')
        apiSend(`/api/v1/bookings/${booking.id}/payments`, { method: 'POST', body: JSON.stringify({ amountMinor: minor, method, reference: reference.trim() }) })
          .then(() => onSaved(`Payment for ${booking.reference} recorded`))
          .catch((e) => {
            setError(errorText(e))
            setBusy(false)
          })
      }}
      footer={
        <>
          <span role="alert" className="self-center text-[12.5px] text-[var(--sys-red)]">{error}</span>
          <Button variant="plain" className="ml-auto" disabled={busy} onClick={onClose}>Back</Button>
          <Button type="submit" disabled={busy || !due}>{busy ? 'Saving…' : 'Record payment'}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label={`Amount (${booking.currency})`}><Input inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setError('') }} /></Field>
        <Field label="How was it paid?"><SelectInput value={method} onChange={(e) => setMethod(e.target.value)}><option value="BANK">Bank transfer</option><option value="CARD">Card terminal</option><option value="CASH">Cash</option><option value="INVOICE">Invoice</option></SelectInput></Field>
        <Field label="Receipt, transfer or invoice number"><Input value={reference} maxLength={120} onChange={(e) => { setReference(e.target.value); setError('') }} /></Field>
      </div>
    </Sheet>
  )
}
