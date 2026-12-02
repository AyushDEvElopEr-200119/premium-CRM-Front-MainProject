import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertCircle, CalendarClock, CarFront, CheckCircle2, Download, Plus, PoundSterling, Route } from 'lucide-react'
import type { BrandId } from '../../data/ceo'
import { Avatar } from '../../components/ui'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { useAdmin, useLookups } from '../store'
import { bookingColor, paidColor } from '../status'
import { bookingStatuses, type Booking, type BookingStatus, type ClassId } from '../types'
import { Button, Chip, Empty, FilterSelect, Initials, SearchBox, Table, Tabs, StatTiles, downloadCsv, fmtDay, fmtTime, money, usePaged } from '../ui'
import BookingForm from './BookingForm'
import BookingDetail from './BookingDetail'

type View = 'today' | 'upcoming' | 'unassigned' | 'completed' | 'cancelled' | 'all'

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

export type BookingScope = { when: 'upcoming' | 'past'; company: boolean }

/** Booking → upcoming/past jobs and dispatch. Company Booking is the same list for corporate-account passengers. */
export default function OperationsPage({ brand, scope }: { brand: BrandId; scope?: BookingScope }) {
  const { data, notify } = useAdmin()
  const L = useLookups()
  const [view, setView] = useState<View>('today')
  const [status, setStatus] = useState<'all' | BookingStatus>('all')
  const [cls, setCls] = useState<'all' | ClassId>('all')
  const [query, setQuery] = useState('')
  const [detail, setDetail] = useState<{ id: number; open: boolean } | null>(null)
  const [form, setForm] = useState<{ booking: Booking | null; open: boolean }>({ booking: null, open: false })
  const [flash, setFlash] = useState<number | null>(null)

  const now = new Date()
  const isOpen = (b: Booking) => !['Completed', 'Cancelled'].includes(b.status)
  const scoped = useMemo(
    () => data.bookings.filter((b) => (brand === 'all' || b.brand === brand) && (!scope?.company || L.customer.get(b.customerId)?.accountId != null)),
    [data.bookings, brand, scope?.company, L],
  )

  const counts = useMemo(() => {
    const today = scoped.filter((b) => sameDay(new Date(b.pickupAt), now) && b.status !== 'Cancelled')
    return {
      today: today.length,
      upcoming: scoped.filter((b) => new Date(b.pickupAt) > now && isOpen(b)).length,
      unassigned: scoped.filter((b) => isOpen(b) && !b.driverId).length,
      live: scoped.filter((b) => ['On the way', 'In progress'].includes(b.status)).length,
      doneToday: today.filter((b) => b.status === 'Completed').length,
      revenueToday: today.reduce((t, b) => t + b.fare, 0),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return scoped
      .filter((b) => {
        const t = new Date(b.pickupAt)
        if (scope) return scope.when === 'upcoming' ? isOpen(b) : !isOpen(b)
        if (view === 'today') return sameDay(t, now)
        if (view === 'upcoming') return t > now && isOpen(b)
        if (view === 'unassigned') return isOpen(b) && !b.driverId
        if (view === 'completed') return b.status === 'Completed'
        if (view === 'cancelled') return b.status === 'Cancelled'
        return true
      })
      .filter((b) => status === 'all' || b.status === status)
      .filter((b) => cls === 'all' || b.classId === cls)
      .filter((b) => {
        if (!q) return true
        const c = L.customer.get(b.customerId)
        const d = b.driverId ? L.driver.get(b.driverId) : null
        return [b.ref, b.pickup, b.dropoff, b.flight ?? '', c?.name ?? '', c?.phone ?? '', d?.name ?? ''].some((f) => f.toLowerCase().includes(q))
      })
      .sort((a, b) => ((scope ? scope.when === 'past' : view === 'completed' || view === 'cancelled' || view === 'all') ? b.pickupAt.localeCompare(a.pickupAt) : a.pickupAt.localeCompare(b.pickupAt)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped, view, status, cls, query, L, scope?.when])

  // a job saved here for a passenger without a company account lives under Booking instead
  const flashed = flash ? L.booking.get(flash) : undefined
  const elsewhere = !!scope?.company && !!flashed && L.customer.get(flashed.customerId)?.accountId == null
  useEffect(() => {
    if (elsewhere) notify('Saved under Booking → Upcoming (not a company account)')
  }, [elsewhere, notify])

  const paged = usePaged(rows, `${brand}|${scope?.when}|${view}|${status}|${cls}|${query}`)
  const filtersOn = status !== 'all' || cls !== 'all' || !!query
  const detailBooking = detail ? (L.booking.get(detail.id) ?? null) : null

  function exportCsv() {
    downloadCsv(`bookings-${scope?.when ?? view}.csv`, [
      ['Ref', 'Pickup time', 'Service', 'From', 'To', 'Customer', 'Class', 'Driver', 'Status', 'Fare', 'Payment', 'Paid'],
      ...rows.map((b) => [b.ref, b.pickupAt.replace('T', ' '), b.service, b.pickup, b.dropoff, L.customer.get(b.customerId)?.name ?? '', L.cls.get(b.classId)?.name ?? '', b.driverId ? (L.driver.get(b.driverId)?.name ?? '') : '', b.status, b.fare, b.payment, b.paid]),
    ])
  }

  // Driver board: who is on today and what's next
  const board = data.drivers
    .filter((d) => d.status === 'Active')
    .map((d) => {
      const jobs = data.bookings.filter((b) => b.driverId === d.id && sameDay(new Date(b.pickupAt), now) && b.status !== 'Cancelled').sort((a, b) => a.pickupAt.localeCompare(b.pickupAt))
      const live = jobs.find((b) => ['On the way', 'In progress'].includes(b.status))
      const next = jobs.find((b) => isOpen(b) && new Date(b.pickupAt) > now)
      return { d, jobs, live, next }
    })
    .sort((a, b) => Number(!!b.live) - Number(!!a.live) || b.jobs.length - a.jobs.length)

  return (
    <>
      <StatTiles
        items={[
          { label: 'Jobs today', value: counts.today, color: 'var(--sys-blue)', icon: <CalendarClock size={13} />, note: `${counts.doneToday} completed` },
          { label: 'Live now', value: counts.live, color: 'var(--sys-green)', icon: <Route size={13} />, note: 'On the way or on board' },
          { label: 'Needs a driver', value: counts.unassigned, color: 'var(--sys-orange)', icon: <AlertCircle size={13} />, note: 'Open jobs, unassigned' },
          { label: 'Upcoming', value: counts.upcoming, color: 'var(--sys-purple)', icon: <CarFront size={13} />, note: 'Booked ahead' },
          { label: 'Today’s takings', value: counts.revenueToday, format: (n) => money(Math.round(n)), color: 'var(--c4)', icon: <PoundSterling size={13} />, note: 'Fares for today’s jobs' },
        ]}
      />

      <Reveal>
        <Widget
          title="Bookings"
          caption={`${rows.length} shown · ${scoped.length} in total`}
          right={
            <>
              <Button variant="plain" onClick={exportCsv} aria-label="Export CSV" className="px-3">
                <Download size={15} />
                <span className="hidden sm:inline">Export</span>
              </Button>
              {scope?.when !== 'past' && (
                <Button onClick={() => setForm({ booking: null, open: true })}>
                  <Plus size={15} /> New booking
                </Button>
              )}
            </>
          }
        >
          <div className="flex flex-wrap items-center gap-2">
            {!scope && <Tabs
              id="ops-view"
              label="Booking view"
              value={view}
              onChange={setView}
              options={[
                { value: 'today', label: `Today (${counts.today})` },
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'unassigned', label: `Unassigned (${counts.unassigned})` },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' },
                { value: 'all', label: 'All' },
              ]}
            />}
            <div className="ml-auto flex w-full flex-wrap items-center gap-2 lg:w-auto">
              <FilterSelect value={status} onChange={(e) => setStatus(e.target.value as BookingStatus)} aria-label="Status">
                <option value="all">All statuses</option>
                {bookingStatuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </FilterSelect>
              <FilterSelect value={cls} onChange={(e) => setCls(e.target.value as ClassId)} aria-label="Vehicle class">
                <option value="all">All classes</option>
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </FilterSelect>
              <SearchBox value={query} onChange={setQuery} placeholder="Ref, passenger, address, flight…" />
            </div>
          </div>

          <div className="mt-3">
            <Table
              minWidth={980}
              head={['Pickup', 'Ref', 'Journey', 'Passenger', 'Class', 'Driver', 'Status', 'Fare']}
              empty={
                rows.length === 0 && (
                  <Empty
                    action={
                      filtersOn && (
                        <button
                          type="button"
                          className="font-semibold text-[var(--sys-blue-ink)] hover:underline"
                          onClick={() => {
                            setStatus('all')
                            setCls('all')
                            setQuery('')
                          }}
                        >
                          Clear filters
                        </button>
                      )
                    }
                  >
                    No bookings in this view.
                  </Empty>
                )
              }
            >
              {paged.page.map((b) => {
                const c = L.customer.get(b.customerId)
                const d = b.driverId ? L.driver.get(b.driverId) : null
                return (
                  <motion.tr
                    key={b.id}
                    tabIndex={0}
                    onClick={() => setDetail({ id: b.id, open: true })}
                    onKeyDown={(e) => e.key === 'Enter' && setDetail({ id: b.id, open: true })}
                    animate={{ backgroundColor: flash === b.id ? 'color-mix(in srgb, var(--sys-blue) 14%, transparent)' : 'rgba(0,0,0,0)' }}
                    className="cursor-pointer outline-none focus-visible:bg-[var(--tint-2)]"
                  >
                    <td className="whitespace-nowrap">
                      <p className="font-semibold tabular-nums">{fmtTime(b.pickupAt)}</p>
                      <p className="text-[11.5px] text-muted">{fmtDay(b.pickupAt)}</p>
                    </td>
                    <td className="whitespace-nowrap">
                      <p className="font-medium">{b.ref}</p>
                      <p className="text-[11.5px] text-muted">{b.service}</p>
                    </td>
                    <td className="max-w-[300px]">
                      <p className="truncate" title={b.pickup}>
                        {b.pickup}
                      </p>
                      <p className="truncate text-[11.5px] text-muted" title={b.dropoff}>
                        → {b.dropoff}
                        {b.flight ? ` · ${b.flight}` : ''}
                      </p>
                    </td>
                    <td className="whitespace-nowrap">
                      <p className="font-medium">{c?.name}</p>
                      <p className="text-[11.5px] text-muted">
                        {b.passengers} pax · {b.luggage} bags
                      </p>
                    </td>
                    <td className="whitespace-nowrap text-muted">{L.cls.get(b.classId)?.name}</td>
                    <td className="whitespace-nowrap">
                      {d ? (
                        <span className="flex items-center gap-2">
                          {d.avatar ? <Avatar id={d.avatar} size={24} /> : <Initials name={d.name} size={24} />}
                          {d.name}
                        </span>
                      ) : b.status === 'Cancelled' || b.status === 'Completed' ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <span className="rounded-full border border-dashed border-[var(--sys-orange)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--sys-orange)]">Unassigned</span>
                      )}
                    </td>
                    <td>
                      <Chip color={bookingColor[b.status]}>{b.status}</Chip>
                      {b.handover && <Chip color={b.handover === 'Operationally ready' ? 'var(--sys-green)' : 'var(--sys-orange)'}>{b.handover}</Chip>}
                    </td>
                    <td className="whitespace-nowrap">
                      <p className="font-semibold tabular-nums">{money(b.fare)}</p>
                      <p className="text-[11.5px]" style={{ color: paidColor[b.paid] }}>
                        {b.paid} · {b.payment}
                      </p>
                    </td>
                  </motion.tr>
                )
              })}
            </Table>
            {paged.more}
          </div>
        </Widget>
      </Reveal>

      {scope?.when !== 'past' && <Reveal>
        <Widget title="Driver board" caption="Active chauffeurs and their jobs today">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
            {board.map(({ d, jobs, live, next }) => {
              const v = d.vehicleId ? L.vehicle.get(d.vehicleId) : null
              return (
                <div key={d.id} className="hover-lift flex flex-col gap-2.5 rounded-[18px] bg-[var(--tint-1)] p-3">
                  <div className="flex items-center gap-2.5">
                    {d.avatar ? <Avatar id={d.avatar} size={36} /> : <Initials name={d.name} size={36} />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold">{d.name}</p>
                      <p className="truncate text-[11.5px] text-muted">{v ? `${v.model} · ${v.reg}` : 'No vehicle'}</p>
                    </div>
                    <Chip color={live ? 'var(--sys-green)' : next ? 'var(--sys-blue)' : 'var(--sys-gray)'}>{live ? 'On job' : next ? 'Booked' : 'Free'}</Chip>
                  </div>
                  <p className="flex items-center gap-1.5 text-[12px] text-muted">
                    <CheckCircle2 size={13} /> {jobs.filter((j) => j.status === 'Completed').length}/{jobs.length} jobs done
                  </p>
                  {(live ?? next) && (
                    <button
                      type="button"
                      onClick={() => setDetail({ id: (live ?? next)!.id, open: true })}
                      className="rounded-[12px] bg-[var(--tint-2)] px-2.5 py-2 text-left text-[12px] hover:bg-[var(--tint-3)]"
                    >
                      <span className="font-semibold">{live ? 'Now' : `Next ${fmtTime(next!.pickupAt)}`}</span>
                      <span className="block truncate text-muted">{(live ?? next)!.pickup}</span>
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </Widget>
      </Reveal>}

      <BookingDetail
        booking={detailBooking}
        open={!!detail?.open}
        onClose={() => setDetail((x) => (x ? { ...x, open: false } : x))}
        onEdit={(b) => {
          setDetail((x) => (x ? { ...x, open: false } : x))
          setForm({ booking: b, open: true })
        }}
      />
      <BookingForm
        open={form.open}
        booking={form.booking}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
        onSaved={(id, pickupAt) => {
          // show the saved job where it now lives, with filters cleared
          const t = new Date(pickupAt)
          setView(sameDay(t, new Date()) ? 'today' : t > new Date() ? 'upcoming' : 'all')
          setStatus('all')
          setCls('all')
          setQuery('')
          setFlash(id)
          setTimeout(() => setFlash(null), 1600)
        }}
      />
    </>
  )
}
