import { AlertTriangle, Building2, CheckCircle2, Download, PoundSterling, Users } from 'lucide-react'
import type { BrandId } from '../../data/ceo'
import Widget from '../../layouts/glass/Widget'
import { useAdmin } from '../store'
import { Button, Empty, StatTiles, Table, downloadCsv } from '../ui'
import { Loading, Refresh, useLive, usePeriod } from './parts'
import { cash, driverReport, operatorReport, words, type SupplyLine } from './reportsApi'

const percent = (n: number | null) => (n === null ? '—' : `${n}%`)
const tone = (n: number | null) => (n === null ? undefined : n >= 95 ? 'text-[var(--sys-green)]' : n >= 85 ? 'text-[var(--sys-orange)]' : 'text-[var(--sys-red)]')
const total = (rows: SupplyLine[], k: 'jobs' | 'completed' | 'failures' | 'driverNoShows' | 'valueMinor' | 'upcoming') => rows.reduce((n, r) => n + r[k], 0)
const HEAD = ['Jobs', 'Completed', 'Upcoming', 'Cancelled', 'Customer no-shows', 'Fell away', 'Driver no-shows', 'Accepted', 'Reliability', 'Value']

function Figures({ r }: { r: SupplyLine }) {
  return (
    <>
      <td className="tabular-nums">{r.jobs}</td>
      <td className="tabular-nums">{r.completed}</td>
      <td className="tabular-nums">{r.upcoming}</td>
      <td className="tabular-nums">{r.cancelled}</td>
      <td className="tabular-nums">{r.customerNoShows}</td>
      <td className={`tabular-nums ${r.failures ? 'font-semibold text-[var(--sys-red)]' : ''}`}>{r.failures}</td>
      <td className={`tabular-nums ${r.driverNoShows ? 'font-semibold text-[var(--sys-red)]' : ''}`}>{r.driverNoShows}</td>
      <td className="tabular-nums">{percent(r.acceptanceRate)}</td>
      <td className={`font-semibold tabular-nums ${tone(r.reliability) ?? ''}`}>{percent(r.reliability)}</td>
      <td className="whitespace-nowrap font-semibold tabular-nums">{cash(r.valueMinor)}</td>
    </>
  )
}
const csv = (r: SupplyLine) => [r.jobs, r.completed, r.upcoming, r.cancelled, r.customerNoShows, r.failures, r.driverNoShows, r.acceptanceRate ?? '', r.reliability ?? '', r.valueMinor / 100]

function Tiles({ rows, what, icon }: { rows: SupplyLine[]; what: string; icon: 'operators' | 'drivers' }) {
  const active = rows.filter((r) => r.jobs).length
  return (
    <StatTiles
      items={[
        { label: what, value: rows.length, color: 'var(--sys-blue)', icon: icon === 'operators' ? <Building2 size={13} /> : <Users size={13} />, note: `${active} with jobs` },
        { label: 'Jobs completed', value: total(rows, 'completed'), color: 'var(--sys-green)', icon: <CheckCircle2 size={13} />, note: `${total(rows, 'jobs')} jobs, ${total(rows, 'upcoming')} upcoming` },
        { label: 'Fell away', value: total(rows, 'failures'), color: 'var(--sys-red)', icon: <AlertTriangle size={13} />, note: `${total(rows, 'driverNoShows')} driver no-shows` },
        { label: 'Completed value', value: total(rows, 'valueMinor'), format: (n) => cash(Math.round(n)), color: 'var(--sys-purple)', icon: <PoundSterling size={13} />, note: 'What customers paid' },
      ]}
    />
  )
}

/** Reporting → Operator Report, live. */
export function OperatorReport({ brand }: { brand: BrandId }) {
  const { session } = useAdmin()
  const { period, picker, key } = usePeriod()
  const live = useLive(`${brand}|${key}`, () => operatorReport(brand, period))
  if (!session?.apiId) return <Widget><Empty>Sign in to the API to see live reports.</Empty></Widget>
  const rows = live.data
  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2">{picker}<Refresh busy={live.busy} onClick={() => void live.load()} /></div>
      {!rows ? <Widget><Loading error={live.error} onRetry={() => void live.load()} /></Widget> : (
        <>
          <Tiles rows={rows} what="Operators" icon="operators" />
          <Widget title="Operator performance" caption="Reliability: jobs kept out of all taken on" right={<Button variant="plain" disabled={!rows.length} onClick={() => downloadCsv('operator-report.csv', [['Operator', 'Status', 'Drivers', ...HEAD], ...rows.map((r) => [r.name, r.status, r.drivers, ...csv(r)])])}><Download size={15} /> Export</Button>}>
            <Table minWidth={1080} head={['Operator', 'Drivers', ...HEAD]} empty={rows.length ? undefined : <Empty>No operators yet.</Empty>}>
              {rows.map((r) => <tr key={r.operatorId}><td className="whitespace-nowrap font-medium">{r.name}<p className="text-[11.5px] font-normal text-muted">{words(r.status)}</p></td><td className="tabular-nums">{r.drivers}</td><Figures r={r} /></tr>)}
            </Table>
          </Widget>
        </>
      )}
    </>
  )
}

/** Reporting → Driver Report, live: dispatched drivers and those the office entered on a booking. */
export function DriverReport({ brand }: { brand: BrandId }) {
  const { session } = useAdmin()
  const { period, picker, key } = usePeriod()
  const live = useLive(`${brand}|${key}`, () => driverReport(brand, period))
  if (!session?.apiId) return <Widget><Empty>Sign in to the API to see live reports.</Empty></Widget>
  const rows = live.data
  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2">{picker}<Refresh busy={live.busy} onClick={() => void live.load()} /></div>
      {!rows ? <Widget><Loading error={live.error} onRetry={() => void live.load()} /></Widget> : (
        <>
          <Tiles rows={rows} what="Drivers" icon="drivers" />
          <Widget title="Driver performance" right={<Button variant="plain" disabled={!rows.length} onClick={() => downloadCsv('driver-report.csv', [['Driver', 'Phone', 'Operator', 'Source', ...HEAD, 'Driving minutes', 'Km', 'Rating'], ...rows.map((r) => [r.name, r.phone, r.operator, r.source, ...csv(r), r.drivingMinutes, r.km, r.rating ?? ''])])}><Download size={15} /> Export</Button>}>
            <Table minWidth={1180} head={['Driver', ...HEAD, 'Driving', 'Rating']} empty={rows.length ? undefined : <Empty>No driver had a job in this period. Add one to a booking under Website Bookings.</Empty>}>
              {rows.map((r) => <tr key={r.driverId ?? `${r.name}${r.phone}`}><td className="whitespace-nowrap font-medium">{r.name}<p className="text-[11.5px] font-normal text-muted">{[r.operator || r.source, r.phone].filter(Boolean).join(' · ')}</p></td><Figures r={r} /><td className="whitespace-nowrap tabular-nums">{r.drivingMinutes ? `${Math.floor(r.drivingMinutes / 60)} h ${r.drivingMinutes % 60} min` : '—'}</td><td className="tabular-nums">{r.rating ? `${r.rating.toFixed(1)} ★` : '—'}</td></tr>)}
            </Table>
          </Widget>
        </>
      )}
    </>
  )
}
