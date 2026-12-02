import { useEffect, useState } from 'react'
import { AlertTriangle, BarChart3, CheckCircle2, Clock, Download, PencilLine, PoundSterling, RotateCcw, UserX, XCircle } from 'lucide-react'
import type { BrandId } from '../../data/ceo'
import Widget from '../../layouts/glass/Widget'
import { useAdmin } from '../store'
import { ActionsMenu, Button, Chip, Empty, FilterSelect, SearchBox, StatTiles, Table, Tabs, downloadCsv } from '../ui'
import { Bars, Loading, NoteSheet, Refresh, StatusChip, Trend, useLive, usePeriod } from './parts'
import { useBookingDesk } from '../bookings/BookingDesk'
import { ExceptionSheet } from './ExceptionSheet'
import {
  addContact,
  bookingReport,
  bookingRows,
  cash,
  confirmBooking,
  decideAmendment,
  decideNoShow,
  errorText,
  listChanges,
  listExceptions,
  moveRefund,
  ukDate,
  ukTime,
  words,
  TONE,
  type Amendment,
  type BookingReport as Report,
  type Cancellation,
  type Exception,
  type Failure,
  type NoShow,
  type Period,
  type Rebooking,
  type Refund,
} from './reportsApi'

type Tab = 'overview' | 'amendments' | 'cancellations' | 'noshows' | 'rebooking' | 'refunds' | 'exceptions'
const when = (s: string) => `${ukDate(s)} ${ukTime(s)}`
const note = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** Reporting → Booking Report: live bookings, and everything that happened to them after they were made. */
export default function BookingReport({ brand }: { brand: BrandId }) {
  const { session } = useAdmin()
  const { period, picker, key } = usePeriod()
  const [tab, setTab] = useState<Tab>('overview')
  const report = useLive(`${brand}|${key}`, () => bookingReport(brand, period))
  if (!session?.apiId) return <Widget><Empty>Sign in to the API to see live reports.</Empty></Widget>
  const r = report.data
  const open = (n?: number) => (n ? ` (${n})` : '')
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Tabs
          id="booking-report"
          label="Booking report section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'amendments', label: `Amendments${open(r?.amendments.waiting)}` },
            { value: 'cancellations', label: 'Cancellations' },
            { value: 'noshows', label: `No-shows${open(r?.noShows.reviewing)}` },
            { value: 'rebooking', label: 'Rebooking' },
            { value: 'refunds', label: 'Refunds' },
            { value: 'exceptions', label: `Exceptions${open(r?.exceptions.open)}` },
          ]}
        />
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {picker}
          <Refresh busy={report.busy} onClick={() => void report.load()} />
        </span>
      </div>
      {report.error && r && <p role="alert" className="text-[12.5px] text-[var(--sys-red)]">{report.error} The figures below are from before.</p>}
      {!r ? <Widget><Loading error={report.error} onRetry={() => void report.load()} /></Widget> : (
        <>
          {tab === 'overview' && <Overview r={r} brand={brand} period={period} listKey={`${brand}|${key}`} onChanged={() => void report.load()} />}
          {tab === 'amendments' && <Amendments r={r} brand={brand} period={period} listKey={`${brand}|${key}`} onChanged={() => void report.load()} />}
          {tab === 'cancellations' && <Cancellations r={r} brand={brand} period={period} listKey={`${brand}|${key}`} />}
          {tab === 'noshows' && <NoShows r={r} brand={brand} period={period} listKey={`${brand}|${key}`} onChanged={() => void report.load()} />}
          {tab === 'rebooking' && <Rebookings r={r} brand={brand} period={period} listKey={`${brand}|${key}`} />}
          {tab === 'refunds' && <Refunds r={r} brand={brand} period={period} listKey={`${brand}|${key}`} onChanged={() => void report.load()} />}
          {tab === 'exceptions' && <Exceptions r={r} brand={brand} period={period} listKey={`${brand}|${key}`} onChanged={() => void report.load()} />}
        </>
      )}
    </>
  )
}

type Section = { r: Report; brand: BrandId; period: Period; listKey: string }
const two = 'grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2'
const ExportButton = ({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) => <Button variant="plain" disabled={disabled} onClick={onClick}><Download size={15} /> Export</Button>

function Overview({ r, brand, period, listKey, onChanged }: Section & { onChanged: () => void }) {
  const { notify } = useAdmin()
  const [status, setStatus] = useState('')
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [exporting, setExporting] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(text.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [text])
  const list = useLive(`${listKey}|${status}|${search}|${page}`, () => bookingRows(brand, period, { status, search, page, pageSize: 15 }))
  const money = (n: number) => cash(Math.round(n), r.currency)
  const again = () => {
    void list.load()
    onChanged()
  }
  const desk = useBookingDesk(brand, again)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [confirming, setConfirming] = useState(false)
  const items = list.data?.items ?? []
  const waiting = items.filter((b) => b.status === 'PENDING')
  const chosen = waiting.filter((b) => picked.has(b.id))
  const pick = (id: string) => setPicked((old) => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next })

  /** One after the other; what can't be confirmed is named. */
  async function confirmPicked() {
    setConfirming(true)
    const failed: string[] = []
    const groups = new Set<string>()
    for (const b of chosen) {
      if (b.multiDay && groups.has(b.group)) continue
      groups.add(b.group)
      try {
        await confirmBooking(b.id, b.multiDay)
      } catch (e) {
        failed.push(`${b.reference}: ${errorText(e)}`)
      }
    }
    setConfirming(false)
    setPicked(new Set())
    notify(failed.length ? failed.join(' ') : 'Bookings confirmed', failed.length ? 'error' : undefined)
    again()
  }

  async function exportAll() {
    setExporting(true)
    try {
      const rows: (string | number)[][] = [['Reference', 'Pickup', 'Service', 'Vehicle', 'Passenger', 'From', 'To', 'Channel', 'Status', 'Payment', 'Price']]
      for (let p = 1; p <= 20; p++) {
        const next = await bookingRows(brand, period, { status, search, page: p, pageSize: 1000 })
        rows.push(...next.items.map((b) => [b.reference, b.pickupAt, b.tripType, b.vehicle, b.passengerName, b.pickup, b.dropoff ?? '', words(b.channel), words(b.status), words(b.paymentStatus), (b.totalMinor / 100).toFixed(2)]))
        if (p >= next.pages) break
      }
      downloadCsv('booking-report.csv', rows)
    } catch (e) {
      notify(errorText(e), 'error')
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <StatTiles
        items={[
          { label: 'Bookings', value: r.bookings, color: 'var(--sys-blue)', icon: <BarChart3 size={13} />, note: `${note(r.trips, 'trip')}, ${r.upcoming} upcoming` },
          { label: 'Completed', value: r.completed, color: 'var(--sys-green)', icon: <CheckCircle2 size={13} />, note: `${money(r.completedMinor)} earned` },
          { label: 'Cancelled', value: r.cancelled, color: 'var(--sys-red)', icon: <XCircle size={13} />, note: `${r.cancellationRate}% of trips` },
          { label: 'Value', value: r.valueMinor, format: money, color: 'var(--sys-purple)', icon: <PoundSterling size={13} />, note: `${money(r.averageMinor)} a trip` },
        ]}
      />
      <Widget title="Trips per day" caption="By pickup date, London time"><Trend days={r.byDay} /></Widget>
      <div className={two}>
        <Widget title="By status"><Bars rows={r.byStatus.map((s) => ({ ...s, color: TONE[s.label] }))} /></Widget>
        <Widget title="By vehicle class">
          <Bars rows={r.byVehicle} />
          <h4 className="mb-2.5 mt-5 text-[12px] font-semibold text-muted">By service</h4>
          <Bars rows={r.byTripType} color="var(--sys-purple)" />
          <h4 className="mb-2.5 mt-5 text-[12px] font-semibold text-muted">By channel</h4>
          <Bars rows={r.byChannel} color="var(--sys-teal)" />
        </Widget>
      </div>
      <Widget title="Booking list" right={<ExportButton disabled={exporting || !list.data?.total} onClick={() => void exportAll()} />}>
        <div className="mb-3 flex flex-wrap gap-2">
          <SearchBox value={text} onChange={setText} placeholder="Reference, passenger, address…" />
          <FilterSelect aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
            <option value="">All statuses</option>
            {r.byStatus.map((s) => <option key={s.label} value={s.label}>{words(s.label)} ({s.count})</option>)}
          </FilterSelect>
        </div>
        {chosen.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-[14px] bg-[var(--tint-1)] px-4 py-2.5 text-[13px]">
            <span>{note(chosen.length, 'trip')} chosen</span>
            <Button className="h-8 px-3" disabled={confirming} onClick={() => void confirmPicked()}>{confirming ? 'Confirming…' : 'Confirm'}</Button>
            <Button variant="plain" className="h-8 px-3" disabled={confirming} onClick={() => setPicked(new Set())}>Clear</Button>
          </div>
        )}
        {!list.data ? <Loading error={list.error} onRetry={() => void list.load()} /> : (
          <>
            <Table minWidth={900} head={[<input key="all" type="checkbox" aria-label="Choose all waiting" disabled={!waiting.length} checked={waiting.length > 0 && chosen.length === waiting.length} onChange={(e) => setPicked(new Set(e.target.checked ? waiting.map((b) => b.id) : []))} />, 'Ref', 'Pickup', 'Journey', 'Service', 'Passenger', 'Driver', 'Status', 'Price', 'Actions']} empty={list.data.items.length ? undefined : <Empty>No bookings match.</Empty>}>
              {list.data.items.map((b) => (
                <tr key={b.id}>
                  <td><input type="checkbox" aria-label={`Choose ${b.reference}`} disabled={b.status !== 'PENDING'} checked={picked.has(b.id) && b.status === 'PENDING'} onChange={() => pick(b.id)} /></td>
                  <td className="whitespace-nowrap"><button type="button" className="font-medium text-[var(--sys-blue-ink)] hover:underline" onClick={() => desk.open(b.id)}>{b.reference}</button></td>
                  <td className="whitespace-nowrap">{ukDate(b.pickupAt)}<p className="text-[11.5px] text-muted">{ukTime(b.pickupAt)}</p></td>
                  <td className="max-w-[200px]"><p className="truncate" title={b.pickup}>{b.pickup}</p><p className="truncate text-[11.5px] text-muted">→ {b.dropoff ?? 'As directed'}</p></td>
                  <td className="max-w-[150px]">{b.tripType}<p className="truncate text-[11.5px] text-muted" title={b.vehicle}>{b.vehicle}</p></td>
                  <td className="max-w-[150px] truncate" title={b.passengerName ?? ''}>{b.passengerName}</td>
                  <td className="max-w-[120px] truncate">{b.driver === 'dispatch' ? 'Dispatched' : b.driver || <span className="text-muted">—</span>}</td>
                  <td><StatusChip status={b.status} /></td>
                  <td className="whitespace-nowrap font-semibold tabular-nums">{cash(b.totalMinor, b.currency)}<p className="text-[11.5px] font-normal text-muted">{words(b.paymentStatus)}</p></td>
                  <td className="text-right"><ActionsMenu label={`Actions for ${b.reference}`} items={desk.menu({ id: b.id, reference: b.multiDay ? b.group : b.reference, status: b.status, pickupAt: b.pickupAt, multi: b.multiDay, driver: b.driver })} /></td>
                </tr>
              ))}
            </Table>
            <div className="mt-3 flex items-center justify-between gap-2 text-[12px] text-muted">
              <span>{note(list.data.total, 'trip')} · page {list.data.page} of {list.data.pages}</span>
              <span className="flex gap-2">
                <Button variant="plain" className="h-8 px-3" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</Button>
                <Button variant="plain" className="h-8 px-3" disabled={page >= list.data.pages} onClick={() => setPage(page + 1)}>Older</Button>
              </span>
            </div>
          </>
        )}
      </Widget>
      {desk.node}
    </>
  )
}

const show = (v: unknown): string => (v === null || v === undefined || v === '' ? '—' : Array.isArray(v) ? v.map(show).join('; ') || 'None' : typeof v === 'object' ? String((v as { address?: string }).address ?? '') : typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? when(v) : String(v))
const FIELDS: [string, string][] = [['pickupAt', 'Date and time'], ['pickup', 'Pickup'], ['dropoff', 'Destination'], ['stops', 'Stops'], ['hours', 'Hours'], ['passengers', 'Passengers'], ['luggage', 'Luggage'], ['flightNumber', 'Flight'], ['passengerName', 'Passenger name'], ['passengerPhone', 'Phone'], ['vehicle', 'Vehicle']]

function Amendments({ r, brand, period, listKey, onChanged }: Section & { onChanged: () => void }) {
  const { notify } = useAdmin()
  const list = useLive(`am|${listKey}`, () => listChanges<Amendment>('amendments', brand, period))
  const [decide, setDecide] = useState<{ row: Amendment; approve: boolean } | null>(null)
  const a = r.amendments
  const c = r.currency
  return (
    <>
      <StatTiles
        items={[
          { label: 'Asked for', value: a.requested, color: 'var(--sys-blue)', icon: <PencilLine size={13} />, note: `${a.rate}% of trips` },
          { label: 'Waiting', value: a.waiting, color: 'var(--sys-orange)', icon: <Clock size={13} />, note: `${a.implemented} done, ${a.rejected} rejected` },
          { label: 'Additional revenue', value: a.additionalMinor, format: (n) => cash(Math.round(n), c), color: 'var(--sys-green)', icon: <PoundSterling size={13} />, note: `${cash(a.feesMinor, c)} in fees` },
          { label: 'Reductions', value: a.reductionMinor, format: (n) => cash(Math.round(n), c), color: 'var(--sys-red)', icon: <PoundSterling size={13} /> },
        ]}
      />
      <div className={two}>
        <Widget title="What was changed"><Bars rows={a.byChange} /></Widget>
        <Widget title="Where it came from">
          <Bars rows={a.bySource} color="var(--sys-purple)" />
          <h4 className="mb-2.5 mt-5 text-[12px] font-semibold text-muted">Reasons</h4>
          <Bars rows={a.byReason} color="var(--sys-teal)" />
        </Widget>
      </div>
      <Widget title="Amendments" caption="Whoever asks for a change of price can’t approve it" right={<ExportButton disabled={!list.data?.length} onClick={() => downloadCsv('amendments.csv', [['Reference', 'Asked', 'By', 'Source', 'Change', 'Reason', 'Before', 'After', 'Difference', 'Status', 'Decided by'], ...(list.data ?? []).map((x) => [x.reference, x.createdAt, x.requestedBy, x.source, x.changes.join(', '), x.reason, x.priceBefore / 100, (x.priceAfter + x.feeMinor) / 100, x.differenceMinor / 100, x.status, x.decidedBy])])} />}>
        {!list.data ? <Loading error={list.error} onRetry={() => void list.load()} /> : (
          <Table minWidth={900} head={['Ref', 'Asked for', 'Change', 'Price', 'Status', '']} empty={list.data.length ? undefined : <Empty>No changes in this period.</Empty>}>
            {list.data.map((x) => (
              <tr key={x.id}>
                <td className="whitespace-nowrap font-medium">{x.reference}</td>
                <td className="max-w-[200px]"><p className="whitespace-nowrap">{when(x.createdAt)}</p><p className="truncate text-[11.5px] text-muted">{words(x.source)} · {x.requestedBy}</p></td>
                <td className="max-w-[320px]">
                  {FIELDS.filter(([k]) => JSON.stringify(x.before[k]) !== JSON.stringify(x.after[k])).map(([k, l]) => <p key={k} className="text-[12px]"><span className="text-muted">{l}:</span> <s className="text-muted">{show(x.before[k])}</s> → {show(x.after[k])}</p>)}
                  <p className="text-[11.5px] text-muted">{x.reason}</p>
                </td>
                <td className="whitespace-nowrap tabular-nums">{cash(x.priceBefore, x.currency)} → {cash(x.priceAfter + x.feeMinor, x.currency)}<p className="text-[11.5px] text-muted">{x.differenceMinor ? `${x.differenceMinor > 0 ? '+' : '−'}${cash(Math.abs(x.differenceMinor), x.currency)}` : 'Same price'}</p></td>
                <td><StatusChip status={x.status} />{x.decisionNote && <p className="max-w-[160px] truncate text-[11.5px] text-muted" title={x.decisionNote}>{x.decisionNote}</p>}</td>
                <td className="whitespace-nowrap text-right">
                  {x.status === 'REQUESTED' && (
                    <span className="flex justify-end gap-2">
                      <Button className="h-8 px-3" onClick={() => setDecide({ row: x, approve: true })}>Approve</Button>
                      <Button variant="plain" className="h-8 px-3" onClick={() => setDecide({ row: x, approve: false })}>Reject</Button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Widget>
      {decide && (
        <NoteSheet
          title={`${decide.approve ? 'Approve' : 'Reject'} the change of ${decide.row.reference}`}
          sub={decide.approve ? 'The booking is changed at once.' : 'The booking stays as it is.'}
          label={decide.approve ? 'Note (optional)' : 'Why is it rejected?'}
          confirm={decide.approve ? 'Approve and apply' : 'Reject'}
          danger={!decide.approve}
          required={!decide.approve}
          onClose={() => setDecide(null)}
          onSend={async (n) => {
            await decideAmendment(decide.row.id, decide.approve, n)
            notify(`Change of ${decide.row.reference} ${decide.approve ? 'applied' : 'rejected'}`)
            setDecide(null)
            void list.load()
            onChanged()
          }}
        >
          {decide.approve && !!decide.row.impact.notes?.length && <ul className="grid gap-1 rounded-[12px] bg-[var(--tint-1)] px-4 py-3 text-[12.5px]">{decide.row.impact.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        </NoteSheet>
      )}
    </>
  )
}

function Cancellations({ r, brand, period, listKey }: Section) {
  const list = useLive(`ca|${listKey}`, () => listChanges<Cancellation>('cancellations', brand, period))
  const c = r.cancellations
  const m = (n: number) => cash(Math.round(n), r.currency)
  return (
    <>
      <StatTiles
        items={[
          { label: 'Cancellations', value: c.count, color: 'var(--sys-red)', icon: <XCircle size={13} />, note: `${c.rate}% of trips · ${m(c.valueMinor)} value` },
          { label: 'By customers', value: c.customer, color: 'var(--sys-blue)', icon: <UserX size={13} />, note: `${c.supplier} by suppliers, ${c.operations} by operations` },
          { label: 'Charged', value: c.chargeMinor, format: m, color: 'var(--sys-green)', icon: <PoundSterling size={13} /> },
          { label: 'To be refunded', value: c.refundMinor, format: m, color: 'var(--sys-orange)', icon: <PoundSterling size={13} /> },
        ]}
      />
      <div className={two}>
        <Widget title="Whose side"><Bars rows={c.byInitiator} color="var(--sys-red)" /><h4 className="mb-2.5 mt-5 text-[12px] font-semibold text-muted">Notice given</h4><Bars rows={c.byNotice} color="var(--sys-orange)" /></Widget>
        <Widget title="Reasons"><Bars rows={c.byReason} color="var(--sys-purple)" /></Widget>
      </div>
      <Widget title="Cancellations" right={<ExportButton disabled={!list.data?.length} onClick={() => downloadCsv('cancellations.csv', [['Reference', 'Cancelled', 'Side', 'By', 'Reason', 'Hours before', 'Value', 'Charge', 'Paid', 'Refund'], ...(list.data ?? []).map((x) => [x.reference, x.createdAt, x.initiator, x.cancelledBy, x.reason, x.hoursBefore, x.bookingValue / 100, x.chargeMinor / 100, x.paidMinor / 100, x.refundMinor / 100])])} />}>
        {!list.data ? <Loading error={list.error} onRetry={() => void list.load()} /> : (
          <Table minWidth={820} head={['Ref', 'Cancelled', 'Side', 'Reason', 'Notice', 'Value', 'Charge', 'Refund']} empty={list.data.length ? undefined : <Empty>No cancellations in this period.</Empty>}>
            {list.data.map((x) => (
              <tr key={x.id}>
                <td className="whitespace-nowrap font-medium">{x.reference}</td>
                <td className="whitespace-nowrap">{when(x.createdAt)}<p className="max-w-[180px] truncate text-[11.5px] text-muted">{x.cancelledBy}</p></td>
                <td>{words(x.initiator)}</td>
                <td className="max-w-[220px] truncate" title={x.reason}>{x.reason}</td>
                <td className="whitespace-nowrap tabular-nums">{x.hoursBefore >= 48 ? `${Math.round(x.hoursBefore / 24)} days` : `${Math.round(x.hoursBefore * 10) / 10} h`}</td>
                <td className="tabular-nums">{cash(x.bookingValue, x.currency)}</td>
                <td className="tabular-nums">{cash(x.chargeMinor, x.currency)}</td>
                <td className="tabular-nums">{cash(x.refundMinor, x.currency)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Widget>
    </>
  )
}

function NoShows({ r, brand, period, listKey, onChanged }: Section & { onChanged: () => void }) {
  const { notify } = useAdmin()
  const list = useLive(`ns|${listKey}`, () => listChanges<NoShow>('no-shows', brand, period))
  const failures = useLive(`fa|${listKey}`, () => listChanges<Failure>('failures', brand, period))
  const [decide, setDecide] = useState<{ row: NoShow; step: 'confirm' | 'reject' | 'contact' } | null>(null)
  const n = r.noShows
  const done = (text: string) => {
    notify(text)
    setDecide(null)
    void list.load()
    onChanged()
  }
  return (
    <>
      <StatTiles
        items={[
          { label: 'Waiting for review', value: n.reviewing, color: 'var(--sys-orange)', icon: <Clock size={13} />, note: `${n.count} reported, ${n.rejected} rejected` },
          { label: 'Customer no-shows', value: n.customer, color: 'var(--sys-purple)', icon: <UserX size={13} />, note: `${cash(n.chargeMinor, r.currency)} charged` },
          { label: 'Driver no-shows', value: n.driver, color: 'var(--sys-red)', icon: <AlertTriangle size={13} /> },
          { label: 'Drivers and operators who fell away', value: r.supply.failures, color: 'var(--sys-red)', icon: <AlertTriangle size={13} />, note: `${r.supply.replaced} replaced` },
        ]}
      />
      <Widget title="No-shows" caption="Confirmed only with enough waiting time and an attempt to reach the customer">
        {!list.data ? <Loading error={list.error} onRetry={() => void list.load()} /> : (
          <Table minWidth={860} head={['Ref', 'Who', 'Evidence', 'Contact attempts', 'Charge', 'Status', '']} empty={list.data.length ? undefined : <Empty>No no-shows in this period.</Empty>}>
            {list.data.map((x) => (
              <tr key={x.id}>
                <td className="whitespace-nowrap font-medium">{x.reference}<p className="text-[11.5px] font-normal text-muted">{when(x.createdAt)}</p></td>
                <td>{words(x.kind)}</td>
                <td className="max-w-[240px] text-[12px]">{x.arrivedAt ? `Arrived ${ukTime(x.arrivedAt)}, waited ${x.waitedMinutes} min` : 'No arrival recorded'}<p className="truncate text-muted" title={x.evidence}>{x.evidence}</p></td>
                <td className="text-[12px]">{x.contactAttempts.length ? x.contactAttempts.map((c, i) => <p key={i}>{ukTime(c.at)} {words(c.how)}{c.result ? `: ${c.result}` : ''}</p>) : '—'}</td>
                <td className="tabular-nums">{cash(x.chargeMinor, x.currency)}</td>
                <td><StatusChip status={x.status} /></td>
                <td className="whitespace-nowrap text-right">
                  {x.status === 'REVIEW' && (
                    <span className="flex justify-end gap-2">
                      <Button variant="plain" className="h-8 px-3" onClick={() => setDecide({ row: x, step: 'contact' })}>Add contact</Button>
                      <Button className="h-8 px-3" onClick={() => setDecide({ row: x, step: 'confirm' })}>Confirm</Button>
                      <Button variant="plain" className="h-8 px-3" onClick={() => setDecide({ row: x, step: 'reject' })}>Reject</Button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Widget>
      <Widget title="Operators, drivers and cars that fell away" right={<ExportButton disabled={!failures.data?.length} onClick={() => downloadCsv('supply-failures.csv', [['Reference', 'When', 'What', 'Reason', 'Hours before', 'Replaced', 'Reported by'], ...(failures.data ?? []).map((x) => [x.reference, x.createdAt, x.kind, x.reason, x.hoursBefore, x.replacedAt ?? '', x.reportedBy])])} />}>
        {!failures.data ? <Loading error={failures.error} onRetry={() => void failures.load()} /> : (
          <Table minWidth={700} head={['Ref', 'When', 'What', 'Reason', 'Before pickup', 'Replaced']} empty={failures.data.length ? undefined : <Empty>Nobody fell away in this period.</Empty>}>
            {failures.data.map((x) => (
              <tr key={x.id}>
                <td className="whitespace-nowrap font-medium">{x.reference}</td>
                <td className="whitespace-nowrap">{when(x.createdAt)}</td>
                <td>{words(x.kind)}</td>
                <td className="max-w-[260px] truncate" title={x.reason}>{x.reason}</td>
                <td className="tabular-nums">{Math.round(x.hoursBefore * 10) / 10} h</td>
                <td>{x.replacedAt ? when(x.replacedAt) : <Chip color="var(--sys-red)">Not yet</Chip>}</td>
              </tr>
            ))}
          </Table>
        )}
      </Widget>
      {decide && (
        <NoteSheet
          key={decide.step}
          title={decide.step === 'contact' ? `Contact attempt for ${decide.row.reference}` : `${decide.step === 'confirm' ? 'Confirm' : 'Reject'} the no-show of ${decide.row.reference}`}
          sub={decide.step === 'confirm' && decide.row.kind === 'CUSTOMER' ? 'The booking is closed as a no-show and charged by its rules.' : undefined}
          label={decide.step === 'contact' ? 'What happened? (phone call)' : 'What is the decision based on?'}
          confirm={decide.step === 'contact' ? 'Add attempt' : decide.step === 'confirm' ? 'Confirm no-show' : 'Reject'}
          danger={decide.step === 'confirm'}
          onClose={() => setDecide(null)}
          onSend={async (text) => {
            if (decide.step === 'contact') await addContact(decide.row.id, 'PHONE', text)
            else await decideNoShow(decide.row.id, decide.step === 'confirm', text)
            done(decide.step === 'contact' ? 'Contact attempt added' : `No-show ${decide.step === 'confirm' ? 'confirmed' : 'rejected'}`)
          }}
        />
      )}
    </>
  )
}

function Rebookings({ r, brand, period, listKey }: Section) {
  const list = useLive(`rb|${listKey}`, () => listChanges<Rebooking>('rebookings', brand, period))
  const b = r.rebookings
  const m = (n: number) => cash(Math.round(n), r.currency)
  return (
    <>
      <StatTiles
        items={[
          { label: 'Rebooked', value: b.count, color: 'var(--sys-blue)', icon: <RotateCcw size={13} />, note: `${b.completed} completed, ${b.lost} lost` },
          { label: 'Free of charge', value: b.complimentary, color: 'var(--sys-orange)', icon: <CheckCircle2 size={13} /> },
          { label: 'Waived', value: b.waivedMinor, format: m, color: 'var(--sys-red)', icon: <PoundSterling size={13} /> },
          { label: 'Additional price', value: b.additionalMinor, format: m, color: 'var(--sys-green)', icon: <PoundSterling size={13} /> },
        ]}
      />
      <Widget title="Reasons"><Bars rows={b.byReason} /></Widget>
      <Widget title="Rebookings" right={<ExportButton disabled={!list.data?.length} onClick={() => downloadCsv('rebookings.csv', [['Original', 'Replacement', 'When', 'Reason', 'Detail', 'Original price', 'New price', 'Waived', 'By'], ...(list.data ?? []).map((x) => [x.originalReference, x.replacementReference, x.createdAt, x.reasonCode, x.reason, x.originalMinor / 100, x.newMinor / 100, x.waivedMinor / 100, x.authorizedBy])])} />}>
        {!list.data ? <Loading error={list.error} onRetry={() => void list.load()} /> : (
          <Table minWidth={760} head={['Original', 'Replacement', 'When', 'Reason', 'Price', 'Waived', 'By']} empty={list.data.length ? undefined : <Empty>No rebookings in this period.</Empty>}>
            {list.data.map((x) => (
              <tr key={x.id}>
                <td className="whitespace-nowrap font-medium">{x.originalReference}</td>
                <td className="whitespace-nowrap font-medium">{x.replacementReference}</td>
                <td className="whitespace-nowrap">{when(x.createdAt)}</td>
                <td className="max-w-[240px]"><p>{words(x.reasonCode)}</p><p className="truncate text-[11.5px] text-muted" title={x.reason}>{x.reason}</p></td>
                <td className="whitespace-nowrap tabular-nums">{cash(x.originalMinor, x.currency)} → {cash(x.newMinor, x.currency)}</td>
                <td className="tabular-nums">{cash(x.waivedMinor, x.currency)}</td>
                <td className="max-w-[160px] truncate">{x.authorizedBy}</td>
              </tr>
            ))}
          </Table>
        )}
      </Widget>
    </>
  )
}

const REFUND_STEPS: Record<string, { step: string; label: string; field: string; danger?: boolean; required?: boolean }[]> = {
  REQUESTED: [{ step: 'approve', label: 'Approve', field: 'Note (optional)', required: false }, { step: 'reject', label: 'Reject', field: 'Why is it rejected?', danger: true }],
  APPROVED: [{ step: 'complete', label: 'Mark refunded', field: 'Payment provider’s reference' }, { step: 'fail', label: 'Failed', field: 'What did the provider say?', danger: true }],
  PROCESSING: [{ step: 'complete', label: 'Mark refunded', field: 'Payment provider’s reference' }, { step: 'fail', label: 'Failed', field: 'What did the provider say?', danger: true }],
  FAILED: [{ step: 'retry', label: 'Try again', field: 'Note (optional)', required: false }],
}

function Refunds({ r, brand, period, listKey, onChanged }: Section & { onChanged: () => void }) {
  const { notify } = useAdmin()
  const list = useLive(`rf|${listKey}`, () => listChanges<Refund>('refunds', brand, period))
  const [move, setMove] = useState<{ row: Refund; step: (typeof REFUND_STEPS)[string][number] } | null>(null)
  const f = r.refunds
  const m = (n: number) => cash(Math.round(n), r.currency)
  return (
    <>
      <StatTiles
        items={[
          { label: 'Waiting for approval', value: f.requestedMinor, format: m, color: 'var(--sys-orange)', icon: <Clock size={13} />, note: note(f.count, 'refund') },
          { label: 'Approved, not yet paid', value: f.openMinor, format: m, color: 'var(--sys-blue)', icon: <PoundSterling size={13} /> },
          { label: 'Refunded', value: f.completedMinor, format: m, color: 'var(--sys-green)', icon: <CheckCircle2 size={13} /> },
          { label: 'Failed', value: f.failed, color: 'var(--sys-red)', icon: <XCircle size={13} /> },
        ]}
      />
      <div className={two}><Widget title="By type"><Bars rows={f.byType} format={(_, x) => cash(x.valueMinor, r.currency)} /></Widget><Widget title="By status"><Bars rows={f.byStatus.map((s) => ({ ...s, color: TONE[s.label] }))} format={(_, x) => cash(x.valueMinor, r.currency)} /></Widget></div>
      <Widget title="Refunds" caption="The money is sent in the payment provider’s dashboard; here it is approved and recorded" right={<ExportButton disabled={!list.data?.length} onClick={() => downloadCsv('refunds.csv', [['Reference', 'Asked', 'By', 'Type', 'Amount', 'Reason', 'Status', 'Approved by', 'Provider reference'], ...(list.data ?? []).map((x) => [x.reference, x.createdAt, x.requestedBy, x.type, x.amountMinor / 100, x.reason, x.status, x.approvedBy, x.providerRef])])} />}>
        {!list.data ? <Loading error={list.error} onRetry={() => void list.load()} /> : (
          <Table minWidth={820} head={['Ref', 'Asked for', 'Type', 'Amount', 'Reason', 'Status', '']} empty={list.data.length ? undefined : <Empty>No refunds in this period.</Empty>}>
            {list.data.map((x) => (
              <tr key={x.id}>
                <td className="whitespace-nowrap font-medium">{x.reference}</td>
                <td className="whitespace-nowrap">{when(x.createdAt)}<p className="max-w-[170px] truncate text-[11.5px] text-muted">{x.requestedBy}</p></td>
                <td className="whitespace-nowrap">{words(x.type)}</td>
                <td className="whitespace-nowrap font-semibold tabular-nums">{cash(x.amountMinor, x.currency)}</td>
                <td className="max-w-[220px]"><p className="truncate" title={x.reason}>{x.reason}</p>{(x.failure || x.providerRef) && <p className="truncate text-[11.5px] text-muted">{x.failure || x.providerRef}</p>}</td>
                <td><StatusChip status={x.status} />{x.approvedBy && <p className="max-w-[150px] truncate text-[11.5px] text-muted">{x.approvedBy}</p>}</td>
                <td className="whitespace-nowrap text-right"><span className="flex justify-end gap-2">{(REFUND_STEPS[x.status] ?? []).map((s) => <Button key={s.step} variant={s.danger ? 'plain' : 'primary'} className="h-8 px-3" onClick={() => setMove({ row: x, step: s })}>{s.label}</Button>)}</span></td>
              </tr>
            ))}
          </Table>
        )}
      </Widget>
      {move && (
        <NoteSheet
          title={`${move.step.label}: ${cash(move.row.amountMinor, move.row.currency)} for ${move.row.reference}`}
          label={move.step.field}
          confirm={move.step.label}
          danger={move.step.danger}
          required={move.step.required !== false}
          onClose={() => setMove(null)}
          onSend={async (text) => {
            await moveRefund(move.row.id, move.step.step, text)
            notify(`Refund of ${move.row.reference} updated`)
            setMove(null)
            void list.load()
            onChanged()
          }}
        />
      )}
    </>
  )
}

function Exceptions({ r, brand, period, listKey, onChanged }: Section & { onChanged: () => void }) {
  const list = useLive(`ex|${listKey}`, async () => {
    // The open ones whatever their age, and the period's
    const [open, all] = await Promise.all([listExceptions(brand, {}, 'OPEN_ALL'), listExceptions(brand, period)])
    return [...new Map([...open, ...all].map((x) => [x.id, x])).values()]
  })
  const [edit, setEdit] = useState<Exception | 'new' | null>(null)
  const x = r.exceptions
  const late = (e: Exception) => !e.resolvedAt && new Date(e.dueAt) < new Date()
  return (
    <>
      <StatTiles
        items={[
          { label: 'Open', value: x.open, color: 'var(--sys-orange)', icon: <AlertTriangle size={13} />, note: `${x.critical} critical` },
          { label: 'Past their time', value: x.slaBreaches, color: 'var(--sys-red)', icon: <Clock size={13} />, note: `${x.slaRate}% in time` },
          { label: 'Hours to resolve', value: x.averageHours, format: (n) => n.toFixed(1), color: 'var(--sys-blue)', icon: <Clock size={13} /> },
          { label: 'Cost', value: x.impactMinor, format: (n) => cash(Math.round(n), r.currency), color: 'var(--sys-purple)', icon: <PoundSterling size={13} /> },
        ]}
      />
      <div className={two}>
        <Widget title="By priority"><Bars rows={x.byPriority.map((s) => ({ ...s, color: TONE[s.label] }))} /></Widget>
        <Widget title="By category"><Bars rows={x.byCategory} color="var(--sys-purple)" /><h4 className="mb-2.5 mt-5 text-[12px] font-semibold text-muted">Root causes</h4><Bars rows={x.byRootCause} color="var(--sys-teal)" empty="None written down yet." /></Widget>
      </div>
      <Widget title="Exceptions" right={<><Button className="h-9" onClick={() => setEdit('new')}>New exception</Button><ExportButton disabled={!list.data?.length} onClick={() => downloadCsv('exceptions.csv', [['Reference', 'Priority', 'Category', 'Title', 'Owner', 'Opened', 'Due', 'Status', 'Root cause', 'Resolution', 'Cost'], ...(list.data ?? []).map((e) => [e.reference, e.priority, e.category, e.title, e.owner, e.createdAt, e.dueAt, e.status, e.rootCause, e.resolution, e.impactMinor / 100])])} /></>}>
        {!list.data ? <Loading error={list.error} onRetry={() => void list.load()} /> : (
          <Table minWidth={820} head={['Priority', 'What', 'Booking', 'Owner', 'Due', 'Status', '']} empty={list.data.length ? undefined : <Empty>Nothing went wrong in this period.</Empty>}>
            {list.data.map((e) => (
              <tr key={e.id}>
                <td><Chip color={TONE[e.priority]}>{e.priority}</Chip></td>
                <td className="max-w-[280px]"><p className="font-medium">{e.title}</p><p className="truncate text-[11.5px] text-muted" title={e.detail}>{words(e.category)}{e.detail ? ` · ${e.detail}` : ''}</p></td>
                <td className="whitespace-nowrap">{e.reference || '—'}</td>
                <td className="whitespace-nowrap">{e.owner}{e.escalation ? <p className="text-[11.5px] text-[var(--sys-red)]">Escalated ×{e.escalation}</p> : null}</td>
                <td className={`whitespace-nowrap ${late(e) ? 'font-semibold text-[var(--sys-red)]' : ''}`}>{when(e.dueAt)}</td>
                <td><StatusChip status={e.status} /></td>
                <td className="text-right"><Button variant="plain" className="h-8 px-3" onClick={() => setEdit(e)}>Open</Button></td>
              </tr>
            ))}
          </Table>
        )}
      </Widget>
      {edit && <ExceptionSheet row={edit === 'new' ? null : edit} brand={brand} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); void list.load(); onChanged() }} />}
    </>
  )
}
