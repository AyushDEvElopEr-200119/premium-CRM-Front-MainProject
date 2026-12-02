import { useEffect, useState, type ReactNode } from 'react'
import { AlertCircle, CalendarClock, CarFront, CheckCircle2, Clock, Download, Plus, PoundSterling, Route, UserX, XCircle } from 'lucide-react'
import type { BrandId } from '../../data/ceo'
import Widget from '../../layouts/glass/Widget'
import { apiPage, apiSend } from '../authApi'
import { BRAND_TIER } from '../cmsApi'
import { useAdmin } from '../store'
import { cash, confirmBooking, errorText, ukDate, ukDay, ukInput, ukIso, ukTime, words } from '../reports/reportsApi'
import { Loading, Refresh, StatusChip, useLive } from '../reports/parts'
import { rowOf, useBookingDesk } from './BookingDesk'
import { NewBooking } from './NewBooking'
import OperationsPage from './OperationsPage'
import { TRIP_LABEL, statusOfEntry, tripText, type LiveBooking } from './bookingModel'
import { ActionsMenu, Button, Empty, FilterSelect, SearchBox, StatTiles, Table, Tabs, downloadCsv } from '../ui'

type View = 'upcoming' | 'past'
type Summary = { open: number; today: number; waiting: number; needsDriver: number; live: number; overdue: number; completed: number; cancelled: number; noShows: number; completedMinor: number; unpaid: number }
const STATUSES = { upcoming: ['PENDING', 'CONFIRMED', 'ASSIGNED', 'DRIVER_EN_ROUTE', 'ARRIVED', 'IN_PROGRESS'], past: ['COMPLETED', 'CANCELLED', 'NO_SHOW'] }
const WHEN: Record<View, [string, string][]> = {
  upcoming: [['', 'Any day'], ['today', 'Today'], ['tomorrow', 'Tomorrow'], ['week', 'Next 7 days'], ['overdue', 'Pickup passed']],
  past: [['', 'Any day'], ['last7', 'Last 7 days'], ['last30', 'Last 30 days'], ['last90', 'Last 90 days']],
}
const SIZE = 25
const DAY = 86_400_000

/** Midnight in London, `add` days from today. */
const midnight = (add: number) => ukIso(`${ukInput(new Date(Date.parse(`${ukInput(new Date().toISOString()).slice(0, 10)}T12:00:00Z`) + add * DAY).toISOString()).slice(0, 10)}T00:00`)
function range(when: string): { from?: string; to?: string } {
  if (when === 'today') return { from: midnight(0), to: midnight(1) }
  if (when === 'tomorrow') return { from: midnight(1), to: midnight(2) }
  if (when === 'week') return { from: midnight(0), to: midnight(7) }
  if (when === 'overdue') return { to: new Date(Date.now() - 3_600_000).toISOString() }
  const back = { last7: 7, last30: 30, last90: 90 }[when]
  return back ? { from: midnight(-back) } : {}
}

const tierOf = (brand: BrandId): Record<string, string> => (brand === 'all' ? {} : { serviceTier: BRAND_TIER[brand] })

/** Booking → Upcoming / Past Bookings: live trips. Jobs kept in this browser (quotations, samples) are beside them. */
export function BookingsPage({ brand, view }: { brand: BrandId; view: View }) {
  const { session } = useAdmin()
  const [tab, setTab] = useState<'live' | 'planner'>('live')
  if (!session?.apiId) return <OperationsPage brand={brand} scope={{ when: view, company: false }} />
  return (
    <>
      <Tabs id={`bookings-${view}`} label="Bookings from" value={tab} onChange={setTab} options={[{ value: 'live', label: 'Live bookings' }, { value: 'planner', label: 'Planner' }]} />
      {tab === 'live' ? <LiveBookings brand={brand} view={view} /> : (
        <>
          <p className="text-[12.5px] text-muted">Jobs made from quotations and the sample jobs. They are not live bookings: customers and drivers don’t see them.</p>
          <OperationsPage brand={brand} scope={{ when: view, company: false }} />
        </>
      )}
    </>
  )
}

/** Booking → Website Bookings: what customers booked online, a multi-day booking as one. */
export default function WebsiteBookings({ brand }: { brand: BrandId }) {
  const { session } = useAdmin()
  const [view, setView] = useState<View>('upcoming')
  if (!session?.apiId) return <Widget><Empty>Sign in to the API to see website bookings.</Empty></Widget>
  return <LiveBookings key={view} brand={brand} view={view} online lead={<Tabs id="wb-view" label="When" value={view} onChange={setView} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }]} />} />
}

type Entry = { key: string; reference: string; first: LiveBooking; rows: LiveBooking[]; whole: boolean }
const partOf = (b: LiveBooking) => b.priceBreakdown?.group?.part ?? 0

/** `whole`: the trips of a multi-day booking as one line. */
function entriesOf(rows: LiveBooking[], whole: boolean): Entry[] {
  const out = new Map<string, Entry>()
  for (const b of rows) {
    const g = whole ? b.priceBreakdown?.group : undefined
    const key = g?.reference ?? b.id
    const entry = out.get(key) ?? { key, reference: g?.reference ?? b.reference, first: b, rows: [], whole: !!g }
    entry.rows.push(b)
    out.set(key, entry)
  }
  for (const e of out.values()) {
    e.rows.sort((a, b) => partOf(a) - partOf(b))
    e.first = e.rows[0]
  }
  return [...out.values()]
}

function LiveBookings({ brand, view, online = false, lead }: { brand: BrandId; view: View; online?: boolean; lead?: ReactNode }) {
  const { notify } = useAdmin()
  const [when, setWhen] = useState('')
  const [status, setStatus] = useState('')
  const [driver, setDriver] = useState('')
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState('')
  const [adding, setAdding] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(text.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [text])
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v)
    setPage(1)
    setPicked(new Set())
  }

  const query = (p: number, size: number) => {
    const q = { ...tierOf(brand), view, ...(online ? { source: 'online' } : {}), status, driver, search, ...range(when), page: String(p), pageSize: String(size) }
    return `/api/v1/bookings?${new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][])}`
  }
  const key = [brand, view, when, status, driver, search].join('|')
  const list = useLive(`${key}|${page}`, () => apiPage<LiveBooking>(query(page, SIZE)))
  const tiles = useLive(`${brand}|${online}`, () => apiSend<Summary>(`/api/v1/bookings/summary?${new URLSearchParams({ ...tierOf(brand), ...(online ? { source: 'online' } : {}) })}`))
  const again = () => {
    void list.load()
    void tiles.load()
  }
  const desk = useBookingDesk(brand, again)

  const entries = entriesOf(list.data?.items ?? [], online)
  const statusOf = (e: Entry) => (e.whole ? statusOfEntry(e.rows) : e.first.status)
  const waiting = entries.filter((e) => e.rows.some((b) => b.status === 'PENDING'))
  const chosen = waiting.filter((e) => picked.has(e.key))
  const total = list.data?.pagination?.total ?? entries.length
  const pages = Math.max(1, Math.ceil(total / SIZE))
  const s = tiles.data
  const filtered = !!(when || status || driver || search)
  const clear = () => {
    setWhen('')
    setStatus('')
    setDriver('')
    setText('')
    setSearch('')
    setPage(1)
  }

  /** One after the other; what can't be confirmed is named. */
  async function confirmPicked() {
    setBusy('confirm')
    const failed: string[] = []
    const groups = new Set<string>()
    for (const e of chosen) {
      const g = e.first.priceBreakdown?.group
      if (g && groups.has(g.reference)) continue
      if (g) groups.add(g.reference)
      try {
        await confirmBooking(e.first.id, !!g)
      } catch (err) {
        failed.push(`${e.reference}: ${errorText(err)}`)
      }
    }
    setBusy('')
    setPicked(new Set())
    notify(failed.length ? failed.join(' ') : 'Bookings confirmed', failed.length ? 'error' : undefined)
    again()
  }

  async function exportAll() {
    setBusy('export')
    try {
      const rows: LiveBooking[] = []
      let all = 0
      for (let p = 1; p <= 20; p++) {
        const r = await apiPage<LiveBooking>(query(p, 100))
        rows.push(...r.items)
        all = r.pagination?.total ?? rows.length
        if (rows.length >= all || !r.items.length) break
      }
      downloadCsv(`${online ? 'website-' : ''}bookings-${view}.csv`, [
        ['Reference', 'Date', 'Pickup', 'From', 'To', 'Flight', 'Passenger', 'Phone', 'Email', 'Passengers', 'Bags', 'Service', 'Vehicle', 'Driver', 'Status', 'Price', 'Currency', 'Payment', 'Booked through', 'Booked on'],
        ...rows.map((b) => {
          const p = b.priceBreakdown ?? {}
          return [b.reference, ukDate(b.pickupAt), ukTime(b.pickupAt), b.pickupAddress, b.dropoffAddress ?? '', b.flightNumber ?? '', b.passengerName ?? '', b.passengerPhone ?? '', p.passengerEmail ?? '', b.passengers, b.luggage, p.tripType ? TRIP_LABEL[p.tripType] : 'Transfer', p.fleetTypeName ?? '', driverText(b), words(b.status), Number(b.totalMinor) / 100, b.currency, words(b.paymentStatus ?? ''), words(b.channel ?? ''), ukDate(b.createdAt)]
        }),
      ])
      if (rows.length < all) notify(`The first ${rows.length} of ${all} were exported. Filter for the rest.`)
    } catch (e) {
      notify(errorText(e), 'error')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <StatTiles
        items={view === 'upcoming' ? [
          { label: 'Today', value: s?.today ?? 0, color: 'var(--sys-blue)', icon: <CalendarClock size={13} />, note: `${s?.open ?? 0} open in all` },
          { label: 'To confirm', value: s?.waiting ?? 0, color: 'var(--sys-orange)', icon: <Clock size={13} />, note: 'Waiting for the office' },
          { label: 'Needs a driver', value: s?.needsDriver ?? 0, color: 'var(--sys-red)', icon: <AlertCircle size={13} />, note: 'Confirmed, nobody assigned' },
          { label: 'Live now', value: s?.live ?? 0, color: 'var(--sys-green)', icon: <Route size={13} />, note: 'On the way or on board' },
          { label: 'Pickup passed', value: s?.overdue ?? 0, color: 'var(--sys-purple)', icon: <CarFront size={13} />, note: 'Not started or closed yet' },
        ] : [
          { label: 'Completed', value: s?.completed ?? 0, color: 'var(--sys-green)', icon: <CheckCircle2 size={13} />, note: 'Last 30 days' },
          { label: 'Value', value: (s?.completedMinor ?? 0) / 100, format: (n) => cash(Math.round(n * 100), 'GBP'), color: 'var(--sys-blue)', icon: <PoundSterling size={13} />, note: 'Completed, last 30 days' },
          { label: 'Cancelled', value: s?.cancelled ?? 0, color: 'var(--sys-red)', icon: <XCircle size={13} />, note: 'Last 30 days' },
          { label: 'No-shows', value: s?.noShows ?? 0, color: 'var(--sys-orange)', icon: <UserX size={13} />, note: 'Last 30 days' },
          { label: 'Not paid', value: s?.unpaid ?? 0, color: 'var(--sys-purple)', icon: <AlertCircle size={13} />, note: 'Completed trips' },
        ]}
      />
      <Widget
        title={online ? 'Website bookings' : view === 'upcoming' ? 'Upcoming bookings' : 'Past bookings'}
        caption={list.data ? `${total} ${total === 1 ? 'trip' : 'trips'}` : undefined}
        right={
          <>
            <Refresh busy={list.busy} onClick={again} />
            <Button variant="plain" disabled={!!busy || !total} onClick={() => void exportAll()}><Download size={15} /> {busy === 'export' ? 'Exporting…' : 'Export'}</Button>
            {!online && view === 'upcoming' && (brand === 'all' || brand === 'pt') && <Button onClick={() => setAdding(true)}><Plus size={15} /> New booking</Button>}
          </>
        }
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {lead}
          <FilterSelect aria-label="When" value={when} onChange={(e) => filter(setWhen)(e.target.value)}>{WHEN[view].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</FilterSelect>
          <FilterSelect aria-label="Status" value={status} onChange={(e) => filter(setStatus)(e.target.value)}><option value="">All statuses</option>{STATUSES[view].map((x) => <option key={x} value={x}>{words(x)}</option>)}</FilterSelect>
          {view === 'upcoming' && <FilterSelect aria-label="Driver" value={driver} onChange={(e) => filter(setDriver)(e.target.value)}><option value="">With or without driver</option><option value="none">Without a driver</option><option value="set">With a driver</option></FilterSelect>}
          <SearchBox value={text} onChange={setText} placeholder="Reference, passenger, phone, address, flight…" />
        </div>
        {chosen.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-[14px] bg-[var(--tint-1)] px-4 py-2.5 text-[13px]">
            <span>{chosen.length} chosen</span>
            <Button className="h-8 px-3" disabled={!!busy} onClick={() => void confirmPicked()}>{busy === 'confirm' ? 'Confirming…' : 'Confirm'}</Button>
            <Button variant="plain" className="h-8 px-3" disabled={!!busy} onClick={() => setPicked(new Set())}>Clear</Button>
          </div>
        )}
        {list.error && list.data && <p role="alert" className="mb-2 text-[12.5px] text-[var(--sys-red)]">{list.error} The list is from before.</p>}
        {!list.data ? <Loading error={list.error} onRetry={() => void list.load()} /> : (
          <>
            <Table
              minWidth={940}
              head={[<input key="all" type="checkbox" aria-label="Choose all to confirm" disabled={!waiting.length} checked={waiting.length > 0 && chosen.length === waiting.length} onChange={(e) => setPicked(new Set(e.target.checked ? waiting.map((x) => x.key) : []))} />, 'Pickup', 'Booking', 'Journey', 'Passenger', 'Vehicle', 'Driver', 'Status', 'Price', 'Actions']}
              empty={entries.length === 0 && <Empty action={filtered && <button type="button" className="font-semibold text-[var(--sys-blue-ink)] hover:underline" onClick={clear}>Clear filters</button>}>{filtered ? 'No bookings match.' : online ? 'No website bookings in this view.' : view === 'upcoming' ? 'No upcoming bookings.' : 'No past bookings yet.'}</Empty>}
            >
              {entries.map((e) => {
                const b = e.first
                const p = b.priceBreakdown ?? {}
                const g = p.group
                const st = statusOf(e)
                const last = e.rows[e.rows.length - 1]
                const late = view === 'upcoming' && ['PENDING', 'CONFIRMED', 'ASSIGNED'].includes(st) && new Date(b.pickupAt).getTime() < Date.now() - 3_600_000
                const open = e.rows.some((r) => r.status === 'PENDING')
                return (
                  <tr key={e.key}>
                    <td><input type="checkbox" aria-label={`Choose ${e.reference}`} disabled={!open} checked={open && picked.has(e.key)} onChange={() => setPicked((old) => { const next = new Set(old); if (!next.delete(e.key)) next.add(e.key); return next })} /></td>
                    <td className="whitespace-nowrap">
                      <p className="font-semibold tabular-nums">{ukTime(b.pickupAt)}</p>
                      <p className="text-[11.5px] text-muted">{ukDay(b.pickupAt)}</p>
                      {late && <p className="text-[11.5px] font-medium text-[var(--sys-red)]">Pickup passed</p>}
                    </td>
                    <td className="whitespace-nowrap">
                      <button type="button" className="font-medium text-[var(--sys-blue-ink)] hover:underline" onClick={() => desk.open(b.id)}>{e.reference}</button>
                      <p className="text-[11.5px] text-muted">{g ? (e.whole ? `Multi-day · ${g.days} days, ${g.parts} trips` : `Day ${g.day} of ${g.days}`) : [...new Set([p.tripType ? TRIP_LABEL[p.tripType] : 'Transfer', tripText(b)])].filter(Boolean).join(' · ')}</p>
                      {!online && b.channel && b.channel !== 'WEB' && <p className="text-[11.5px] text-muted">{words(b.channel)}</p>}
                    </td>
                    <td className="max-w-[200px]">
                      <p className="truncate" title={b.pickupAddress}>{b.pickupAddress}</p>
                      <p className="truncate text-[11.5px] text-muted" title={last.dropoffAddress ?? ''}>→ {last.dropoffAddress ?? 'As directed'}{b.flightNumber ? ` · ${b.flightNumber}` : ''}</p>
                      {p.wedding && <p className="truncate text-[11.5px] text-muted">Ceremony: {p.wedding.ceremony}</p>}
                    </td>
                    <td className="max-w-[150px]">
                      <p className="truncate font-medium">{b.passengerName ?? '—'}</p>
                      <p className="truncate text-[11.5px] text-muted" title={p.passengerEmail}>{b.passengerPhone ?? p.passengerEmail ?? ''}</p>
                      <p className="text-[11.5px] text-muted">{b.passengers} pax · {b.luggage} bags</p>
                    </td>
                    <td className="max-w-[130px] truncate text-muted" title={p.fleetTypeName}>{p.fleetTypeName ?? '—'}</td>
                    <td className="max-w-[130px] truncate">{e.rows.some((r) => !driverText(r) && r.status === 'CONFIRMED') ? <span className="rounded-full border border-dashed border-[var(--sys-orange)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--sys-orange)]">Unassigned</span> : driverText(b) || <span className="text-muted">—</span>}</td>
                    <td><StatusChip status={st} /></td>
                    <td className="whitespace-nowrap">
                      <p className="font-semibold tabular-nums">{cash(e.whole && g ? g.totalMinor : Number(b.totalMinor), b.currency)}</p>
                      <p className="text-[11.5px] text-muted">{words(b.paymentStatus ?? '')}</p>
                    </td>
                    <td className="text-right"><ActionsMenu label={`Actions for ${e.reference}`} items={desk.menu({ ...rowOf(b), ...(e.whole ? { status: st, reference: e.reference } : { reference: b.reference }) })} /></td>
                  </tr>
                )
              })}
            </Table>
            {pages > 1 && (
              <div className="mt-3 flex items-center justify-end gap-2 text-[12.5px]">
                <span className="text-muted">Page {page} of {pages}</span>
                <Button variant="plain" className="h-8 px-3" disabled={page <= 1} onClick={() => setPage(page - 1)}>Back</Button>
                <Button variant="plain" className="h-8 px-3" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            )}
          </>
        )}
      </Widget>
      {desk.node}
      {adding && <NewBooking onClose={() => setAdding(false)} onSaved={(message) => { setAdding(false); notify(message); again() }} />}
    </>
  )
}

const driverText = (b: LiveBooking) => (b.driverId ? 'Dispatched' : (b.priceBreakdown?.chauffeur?.name ?? ''))
