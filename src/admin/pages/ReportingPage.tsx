import { useState } from 'react'
import { Download } from 'lucide-react'
import type { BrandId } from '../../data/ceo'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { useAdmin } from '../store'
import { invoiceColor } from '../status'
import { Button, Chip, FilterSelect, StatTiles, Table, daysUntil, downloadCsv, fmtDate, money } from '../ui'
import { BarChart3, PoundSterling, XCircle } from 'lucide-react'

export type ReportKind = 'revenue' | 'payments'
type Range = '7' | '30' | '90' | '365'

function Bars({ rows, format = (n: number) => String(n) }: { rows: { label: string; value: number; color?: string }[]; format?: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[120px_1fr_70px] items-center gap-3 text-[12.5px]">
          <span className="truncate text-muted">{r.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-[var(--tint-2)]">
            <span className="block h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? 'var(--sys-blue)' }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{format(r.value)}</span>
        </div>
      ))}
    </div>
  )
}

/** Reporting: revenue and payments over a chosen period, with CSV export. Bookings, operators and drivers are live (reports/). */
export default function ReportingPage({ kind, brand }: { kind: ReportKind; brand: BrandId }) {
  const { data } = useAdmin()
  const [range, setRange] = useState<Range>('30')
  const since = Date.now() - Number(range) * 86_400_000
  const inRange = data.bookings.filter((b) => (brand === 'all' || b.brand === brand) && new Date(b.pickupAt).getTime() >= since && new Date(b.pickupAt).getTime() <= Date.now() + 30 * 86_400_000)
  const live = inRange.filter((b) => b.status !== 'Cancelled')
  const done = inRange.filter((b) => b.status === 'Completed')
  const sum = (xs: { fare: number }[]) => xs.reduce((t, b) => t + b.fare, 0)
  const gbp = (n: number) => money(Math.round(n))

  const periodPicker = (
    <>
      <FilterSelect value={range} onChange={(e) => setRange(e.target.value as Range)} aria-label="Period">
        <option value="7">Last 7 days</option>
        <option value="30">Last 30 days</option>
        <option value="90">Last 90 days</option>
        <option value="365">Last 12 months</option>
      </FilterSelect>
    </>
  )

  if (kind === 'revenue') {
    const byClass = data.classes.map((c) => ({ label: c.name, value: sum(done.filter((b) => b.classId === c.id)) }))
    const byMethod = (['Card', 'Cash', 'Account'] as const).map((m) => ({ label: m, value: sum(done.filter((b) => b.payment === m)), color: 'var(--sys-green)' }))
    const byBrand = [['pt', 'Premium Transfers'], ['ac', 'AnyCar'], ['pc', 'Premium Chauffeur']].map(([id, label]) => ({ label, value: sum(done.filter((b) => b.brand === id)), color: 'var(--sys-purple)' }))
    const vat = sum(done) - sum(done) / (1 + data.settings.vat / 100)
    return (
      <>
        <StatTiles
          items={[
            { label: 'Revenue', value: sum(done), format: gbp, color: 'var(--sys-green)', icon: <PoundSterling size={13} />, note: 'Completed journeys' },
            { label: 'Booked ahead', value: sum(live.filter((b) => b.status !== 'Completed')), format: gbp, color: 'var(--sys-blue)', icon: <BarChart3 size={13} />, note: 'Open jobs' },
            { label: 'VAT included', value: vat, format: gbp, color: 'var(--sys-orange)', icon: <PoundSterling size={13} />, note: `${data.settings.vat}%` },
            { label: 'Net of VAT', value: sum(done) - vat, format: gbp, color: 'var(--sys-purple)', icon: <PoundSterling size={13} /> },
          ]}
        />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          <Reveal>
            <Widget title="Revenue by vehicle class" right={periodPicker}>
              <Bars rows={byClass} format={gbp} />
            </Widget>
          </Reveal>
          <Reveal delay={0.05}>
            <Widget title="By payment method" right={<Button variant="plain" onClick={() => downloadCsv('revenue-report.csv', [['Group', 'Revenue'], ...byClass.map((r) => [r.label, r.value]), [], ...byMethod.map((r) => [r.label, r.value]), [], ...byBrand.map((r) => [r.label, r.value])])}><Download size={15} /> Export</Button>}>
              <Bars rows={byMethod} format={gbp} />
              <h4 className="mb-2.5 mt-5 text-[12px] font-semibold text-muted">By brand</h4>
              <Bars rows={byBrand} format={gbp} />
            </Widget>
          </Reveal>
        </div>
      </>
    )
  }

  const pays = data.payments.filter((p) => new Date(p.at).getTime() >= since)
  const ok = pays.filter((p) => p.status === 'Succeeded')
  const stateOf = (s: string, due: string) => (s === 'Sent' && daysUntil(due) < 0 ? 'Overdue' : s) as keyof typeof invoiceColor
  return (
    <>
      <StatTiles
        items={[
          { label: 'Collected', value: ok.reduce((t, p) => t + p.amount, 0), format: gbp, color: 'var(--sys-green)', icon: <PoundSterling size={13} />, note: `${ok.length} payments` },
          { label: 'Refunded', value: pays.filter((p) => p.status === 'Refunded').reduce((t, p) => t + p.amount, 0), format: gbp, color: 'var(--sys-gray)', icon: <XCircle size={13} /> },
          { label: 'Invoiced', value: data.invoices.reduce((t, i) => t + i.amount, 0), format: gbp, color: 'var(--sys-blue)', icon: <BarChart3 size={13} />, note: `${data.invoices.length} invoices` },
          { label: 'Overdue', value: data.invoices.filter((i) => stateOf(i.status, i.due) === 'Overdue').reduce((t, i) => t + i.amount, 0), format: gbp, color: 'var(--sys-red)', icon: <XCircle size={13} /> },
        ]}
      />
      <Reveal>
        <Widget title="Account invoices" caption="Manage invoices under Corporate → Accounts" right={<Button variant="plain" onClick={() => downloadCsv('invoices.csv', [['Invoice', 'Account', 'Issued', 'Due', 'Amount', 'Status'], ...data.invoices.map((i) => [i.ref, data.accounts.find((a) => a.id === i.accountId)?.company ?? '', i.issued, i.due, i.amount, stateOf(i.status, i.due)])])}><Download size={15} /> Export</Button>}>
          <Table minWidth={620} head={['Invoice', 'Account', 'Issued', 'Due', 'Amount', 'Status']}>
            {data.invoices.map((i) => (
              <tr key={i.id}>
                <td className="font-medium">{i.ref}</td>
                <td>{data.accounts.find((a) => a.id === i.accountId)?.company}</td>
                <td className="whitespace-nowrap">{fmtDate(i.issued)}</td>
                <td className="whitespace-nowrap">{fmtDate(i.due)}</td>
                <td className="font-semibold tabular-nums">{money(i.amount)}</td>
                <td><Chip color={invoiceColor[stateOf(i.status, i.due)]}>{stateOf(i.status, i.due)}</Chip></td>
              </tr>
            ))}
          </Table>
        </Widget>
      </Reveal>
    </>
  )
}
