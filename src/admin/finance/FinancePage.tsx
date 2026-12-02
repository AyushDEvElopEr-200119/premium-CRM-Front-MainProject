import { useState } from 'react'
import { AlertTriangle, Banknote, Download, FilePlus2, Hourglass, Undo2, Wallet } from 'lucide-react'
import type { BrandId } from '../../data/ceo'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { useAdmin, useLookups } from '../store'
import { invoiceColor, paymentColor } from '../status'
import type { Invoice, PaymentMethod, PaymentStatus } from '../types'
import { Button, Chip, Confirm, Empty, Field, FilterSelect, SearchBox, SelectInput, StatTiles, Table, Tabs, daysUntil, downloadCsv, fmtDate, fmtTime, money, usePaged } from '../ui'

type Tab = 'payments' | 'invoices'

/** Finance & Accounts → card/cash takings with refunds, and invoices for company accounts. */
export default function FinancePage({ brand }: { brand: BrandId }) {
  const { data, actions } = useAdmin()
  const L = useLookups()
  const [tab, setTab] = useState<Tab>('payments')
  const [method, setMethod] = useState<'all' | PaymentMethod>('all')
  const [status, setStatus] = useState<'all' | PaymentStatus>('all')
  const [query, setQuery] = useState('')
  const [refundId, setRefundId] = useState<number | null>(null)
  const [newInvoice, setNewInvoice] = useState(false)
  const [invAccount, setInvAccount] = useState<number>(data.accounts[0]?.id ?? 0)

  const inBrand = (bookingId: number) => brand === 'all' || L.booking.get(bookingId)?.brand === brand
  const payments = data.payments.filter((p) => inBrand(p.bookingId))
  const collected = payments.filter((p) => p.status === 'Succeeded').reduce((t, p) => t + p.amount, 0)
  const refunded = payments.filter((p) => p.status === 'Refunded').reduce((t, p) => t + p.amount, 0)
  const unpaidJobs = data.bookings.filter((b) => (brand === 'all' || b.brand === brand) && b.status === 'Completed' && b.paid === 'Unpaid')
  // a sent invoice past its due date counts as overdue
  const stateOf = (i: Invoice) => (i.status === 'Sent' && daysUntil(i.due) < 0 ? 'Overdue' : i.status)
  const invoiceDue = data.invoices.filter((i) => i.status === 'Sent' || i.status === 'Overdue')

  const q = query.trim().toLowerCase()
  const rows = payments
    .filter((p) => (method === 'all' || p.method === method) && (status === 'all' || p.status === status))
    .filter((p) => !q || [p.ref, L.booking.get(p.bookingId)?.ref ?? '', L.customer.get(p.customerId)?.name ?? ''].some((f) => f.toLowerCase().includes(q)))
    .sort((a, b) => b.at.localeCompare(a.at))
  const paged = usePaged(rows, `${brand}|${method}|${status}|${q}`)
  const refundPay = refundId ? data.payments.find((p) => p.id === refundId) : null

  function invoiceCsv(i: Invoice) {
    const acc = L.account.get(i.accountId)
    downloadCsv(`${i.ref}.csv`, [
      [`${data.settings.company} — ${i.ref}`],
      ['Bill to', acc?.company ?? ''],
      ['Issued', i.issued, 'Due', i.due],
      [],
      ['Booking', 'Date', 'Passenger', 'Journey', 'Amount'],
      ...i.bookingIds.map((id) => {
        const b = L.booking.get(id)!
        return [b.ref, b.pickupAt.slice(0, 10), L.customer.get(b.customerId)?.name ?? '', `${b.pickup} → ${b.dropoff}`, b.fare]
      }),
      [],
      ['', '', '', 'Total (inc. VAT)', i.amount],
    ])
  }

  return (
    <>
      <StatTiles
        items={[
          { label: 'Collected', value: collected, format: (n) => money(Math.round(n)), color: 'var(--sys-green)', icon: <Wallet size={13} />, note: `${payments.filter((p) => p.status === 'Succeeded').length} payments` },
          { label: 'Refunded', value: refunded, format: (n) => money(Math.round(n)), color: 'var(--sys-gray)', icon: <Undo2 size={13} />, note: `${payments.filter((p) => p.status === 'Refunded').length} refunds` },
          { label: 'Unpaid jobs', value: unpaidJobs.reduce((t, b) => t + b.fare, 0), format: (n) => money(Math.round(n)), color: 'var(--sys-orange)', icon: <Hourglass size={13} />, note: `${unpaidJobs.length} completed, awaiting payment` },
          { label: 'Invoices due', value: invoiceDue.reduce((t, i) => t + i.amount, 0), format: (n) => money(Math.round(n)), color: 'var(--sys-blue)', icon: <Banknote size={13} />, note: `${invoiceDue.length} sent or overdue` },
          { label: 'Overdue', value: data.invoices.filter((i) => stateOf(i) === 'Overdue').length, color: 'var(--sys-red)', icon: <AlertTriangle size={13} />, note: 'Invoices past due date' },
        ]}
      />
      <Reveal>
        <Widget
          title={tab === 'payments' ? 'Payments' : 'Invoices'}
          caption={tab === 'payments' ? 'Card and cash takings from bookings' : `Company accounts are billed in arrears · VAT ${data.settings.vat}% included`}
          right={
            tab === 'payments' ? (
              <Button
                variant="plain"
                onClick={() => downloadCsv('payments.csv', [['Ref', 'Date', 'Booking', 'Customer', 'Method', 'Amount', 'Status'], ...rows.map((p) => [p.ref, p.at.replace('T', ' '), L.booking.get(p.bookingId)?.ref ?? '', L.customer.get(p.customerId)?.name ?? '', p.method, p.amount, p.status])])}
              >
                <Download size={15} /> Export
              </Button>
            ) : (
              <Button onClick={() => setNewInvoice(true)}>
                <FilePlus2 size={15} /> New invoice
              </Button>
            )
          }
        >
          <Tabs
            id="fin-tab"
            label="Finance section"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'payments', label: `Payments (${payments.length})` },
              { value: 'invoices', label: `Invoices (${data.invoices.length})` },
            ]}
          />
          <div className="mt-3">
            {tab === 'payments' ? (
              <>
                <div className="mb-3 flex flex-wrap gap-2">
                  <FilterSelect value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} aria-label="Method">
                    <option value="all">All methods</option>
                    <option>Card</option>
                    <option>Cash</option>
                  </FilterSelect>
                  <FilterSelect value={status} onChange={(e) => setStatus(e.target.value as PaymentStatus)} aria-label="Payment status">
                    <option value="all">All statuses</option>
                    <option>Succeeded</option>
                    <option>Refunded</option>
                  </FilterSelect>
                  <SearchBox value={query} onChange={setQuery} placeholder="Payment, booking or customer" />
                </div>
                <Table head={['Payment', 'Date', 'Booking', 'Customer', 'Method', 'Amount', 'Status', '']} empty={!rows.length && <Empty>No payments match.</Empty>}>
                  {paged.page.map((p) => (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap font-medium">{p.ref}</td>
                      <td className="whitespace-nowrap">
                        {fmtDate(p.at)}
                        <span className="block text-[11.5px] text-muted">{fmtTime(p.at)}</span>
                      </td>
                      <td className="whitespace-nowrap">{L.booking.get(p.bookingId)?.ref}</td>
                      <td className="whitespace-nowrap">{L.customer.get(p.customerId)?.name}</td>
                      <td>{p.method}</td>
                      <td className="font-semibold tabular-nums">{money(p.amount)}</td>
                      <td>
                        <Chip color={paymentColor[p.status]}>{p.status}</Chip>
                      </td>
                      <td>
                        {p.status === 'Succeeded' && (
                          <Button variant="plain" className="h-8 px-3 text-[12px]" onClick={() => setRefundId(p.id)}>
                            Refund
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </Table>
                {paged.more}
              </>
            ) : (
              <Table head={['Invoice', 'Account', 'Issued', 'Due', 'Jobs', 'Amount', 'Status', '']} empty={!data.invoices.length && <Empty>No invoices yet.</Empty>}>
                {data.invoices.map((i) => {
                  const d = daysUntil(i.due)
                  return (
                    <tr key={i.id}>
                      <td className="whitespace-nowrap font-medium">{i.ref}</td>
                      <td className="whitespace-nowrap">{L.account.get(i.accountId)?.company}</td>
                      <td className="whitespace-nowrap">{fmtDate(i.issued)}</td>
                      <td className="whitespace-nowrap">
                        {fmtDate(i.due)}
                        {i.status !== 'Paid' && (
                          <span className="block text-[11.5px] font-medium" style={{ color: d < 0 ? 'var(--sys-red)' : 'var(--muted)' }}>
                            {d < 0 ? `${-d} days late` : `in ${d} days`}
                          </span>
                        )}
                      </td>
                      <td className="tabular-nums">{i.bookingIds.length || '—'}</td>
                      <td className="font-semibold tabular-nums">{money(i.amount)}</td>
                      <td>
                        <Chip color={invoiceColor[stateOf(i)]}>{stateOf(i)}</Chip>
                      </td>
                      <td>
                        <span className="flex justify-end gap-1.5">
                          {i.status === 'Draft' && (
                            <Button className="h-8 px-3 text-[12px]" onClick={() => actions.setInvoiceStatus(i.id, 'Sent')}>
                              Send
                            </Button>
                          )}
                          {(i.status === 'Sent' || i.status === 'Overdue') && (
                            <Button variant="plain" className="h-8 px-3 text-[12px]" onClick={() => actions.setInvoiceStatus(i.id, 'Paid')}>
                              Mark paid
                            </Button>
                          )}
                          {i.bookingIds.length > 0 && (
                            <button type="button" onClick={() => invoiceCsv(i)} aria-label={`Download ${i.ref}`} className="grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-ink">
                              <Download size={14} />
                            </button>
                          )}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </Table>
            )}
          </div>
        </Widget>
      </Reveal>

      <Confirm
        open={!!refundPay}
        onClose={() => setRefundId(null)}
        title={`Refund ${refundPay ? money(refundPay.amount) : ''}?`}
        body={refundPay && `${refundPay.ref} for ${L.booking.get(refundPay.bookingId)?.ref} goes back to ${L.customer.get(refundPay.customerId)?.name} by ${refundPay.method.toLowerCase()}.`}
        confirmLabel="Issue refund"
        danger
        onConfirm={() => refundPay && actions.refund(refundPay.id)}
      />
      <Confirm open={newInvoice} onClose={() => setNewInvoice(false)} title="New invoice" body="Bills every completed, unpaid job on the account that isn’t on an invoice yet." confirmLabel="Create draft" onConfirm={() => actions.createInvoice(invAccount)}>
        <div className="mt-4">
          <Field label="Account">
            <SelectInput value={invAccount} onChange={(e) => setInvAccount(Number(e.target.value))}>
              {data.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.company}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>
      </Confirm>
    </>
  )
}
