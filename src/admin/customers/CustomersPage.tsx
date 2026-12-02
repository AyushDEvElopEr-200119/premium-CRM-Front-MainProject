import { useEffect, useMemo, useState } from 'react'
import { Building2, Download, FileText, Plus, Repeat, Trash2, UserPlus, Users } from 'lucide-react'
import { brands, type BrandId } from '../../data/ceo'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { useAdmin } from '../store'
import { accountColor, bookingColor } from '../status'
import type { Account, AccountStatus, Brand, Customer } from '../types'
import { deleteWarning } from './link'
import { addAccountUser, addContractRate, listAccountUsers, listContractRates } from '../commercialApi'
import { Button, Chip, Confirm, Empty, Field, FilterSelect, Initials, Input, SearchBox, SectionTitle, SelectInput, Sheet, StatTiles, Table, Tabs, TextArea, downloadCsv, fmtDate, fmtDay, money, usePaged } from '../ui'

type Tab = 'customers' | 'accounts'
const brandOf = Object.fromEntries(brands.map((b) => [b.id, b]))

/** Customers → passengers (history, spend) and corporate accounts (credit, balance). */
export default function CustomersPage({ brand, only, go }: { brand: BrandId; only?: Tab; go?: (page: string) => void }) {
  const { data, actions } = useAdmin()
  const [picked, setTab] = useState<Tab>('customers')
  // Opening the page picks up B2C sign-ups and converted leads added since the last load
  const reload = actions.reloadCustomers
  useEffect(() => {
    reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit; `actions` is rebuilt every render
  }, [])
  const tab = only ?? picked
  const [cust, setCust] = useState<{ c: Customer | null; open: boolean }>({ c: null, open: false })
  const [acc, setAcc] = useState<{ a: Account | null; open: boolean }>({ a: null, open: false })

  // Per-customer trips and spend (cancelled jobs excluded)
  const stats = useMemo(() => {
    const m = new Map<number, { trips: number; spend: number; last: string | null }>()
    for (const b of data.bookings) {
      if (b.status === 'Cancelled') continue
      const s = m.get(b.customerId) ?? { trips: 0, spend: 0, last: null }
      s.trips++
      s.spend += b.fare
      if (b.status === 'Completed' && (!s.last || b.pickupAt > s.last)) s.last = b.pickupAt
      m.set(b.customerId, s)
    }
    return m
  }, [data.bookings])

  // Account balance: completed account jobs not yet paid
  const balance = useMemo(() => {
    const byCustomer = new Map(data.customers.map((c) => [c.id, c.accountId]))
    const m = new Map<number, number>()
    for (const b of data.bookings) {
      const a = byCustomer.get(b.customerId)
      if (a && b.payment === 'Account' && b.status === 'Completed' && b.paid === 'Unpaid') m.set(a, (m.get(a) ?? 0) + b.fare)
    }
    return m
  }, [data.bookings, data.customers])

  const scoped = data.customers.filter((c) => brand === 'all' || c.brand === brand)
  const repeat = scoped.filter((c) => (stats.get(c.id)?.trips ?? 0) > 1).length
  const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString()

  return (
    <>
      {only !== 'accounts' && <StatTiles
        items={[
          { label: 'Customers', value: scoped.length, color: 'var(--sys-blue)', icon: <Users size={13} />, note: brand === 'all' ? 'All brands' : brandOf[brand].name },
          { label: 'New this month', value: scoped.filter((c) => c.createdAt >= monthAgo).length, color: 'var(--sys-green)', icon: <UserPlus size={13} />, note: 'Last 30 days' },
          { label: 'Repeat customers', value: repeat, color: 'var(--sys-purple)', icon: <Repeat size={13} />, note: `${scoped.length ? Math.round((repeat / scoped.length) * 100) : 0}% book again` },
          { label: 'Corporate accounts', value: data.accounts.length, color: 'var(--sys-orange)', icon: <Building2 size={13} />, note: `${data.accounts.filter((a) => a.status === 'Active').length} active` },
          { label: 'Owed on account', value: [...balance.values()].reduce((t, v) => t + v, 0), format: (n) => money(Math.round(n)), color: 'var(--sys-red)', icon: <FileText size={13} />, note: 'Completed, not yet paid' },
        ]}
      />}
      <Reveal>
        <Widget
          title={tab === 'customers' ? 'Customers' : 'Corporate accounts'}
          caption={tab === 'customers' ? 'Click a customer to open their proposals, contact and offers' : 'Credit terms and balances'}
          right={
            <Button onClick={() => (tab === 'customers' ? setCust({ c: null, open: true }) : setAcc({ a: null, open: true }))}>
              <Plus size={15} /> {tab === 'customers' ? 'Add customer' : 'Add account'}
            </Button>
          }
        >
          {!only && <Tabs
            id="cust-tab"
            label="Customer section"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'customers', label: `Customers (${scoped.length})` },
              { value: 'accounts', label: `Corporate accounts (${data.accounts.length})` },
            ]}
          />}
          <div className="mt-3">
            {tab === 'customers' ? (
              <CustomerList rows={scoped} stats={stats} onOpen={(c) => (go ? go(`customers/open/${c.id}`) : setCust({ c, open: true }))} />
            ) : (
              <Table head={['Company', 'Contact', 'Passengers', 'Terms', 'Credit limit', 'Balance', 'Status', '']} empty={!data.accounts.length && <Empty>No accounts yet.</Empty>}>
                {data.accounts.map((a) => {
                  const bal = balance.get(a.id) ?? 0
                  const over = bal > a.creditLimit
                  return (
                    <tr key={a.id} className="cursor-pointer" onClick={() => setAcc({ a, open: true })}>
                      <td className="whitespace-nowrap font-medium">
                        <span className="flex items-center gap-2.5">
                          <Initials name={a.company} size={32} color="var(--sys-orange)" />
                          {a.company}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        {a.contact}
                        <span className="block text-[11.5px] text-muted">{a.email}</span>
                      </td>
                      <td className="tabular-nums">{data.customers.filter((c) => c.accountId === a.id).length}</td>
                      <td className="whitespace-nowrap">{a.terms} days</td>
                      <td className="tabular-nums">{money(a.creditLimit)}</td>
                      <td className="whitespace-nowrap font-semibold tabular-nums" style={{ color: over ? 'var(--sys-red)' : undefined }}>
                        {money(bal)}
                        {over && <span className="block text-[11px] font-medium">Over limit</span>}
                      </td>
                      <td>
                        <Chip color={accountColor[a.status]}>{a.status}</Chip>
                      </td>
                      <td>
                        <Button
                          variant="plain"
                          className="h-8 px-3 text-[12px]"
                          onClick={(e) => {
                            e.stopPropagation()
                            actions.createInvoice(a.id)
                          }}
                        >
                          Invoice
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </Table>
            )}
          </div>
        </Widget>
      </Reveal>

      <CustomerSheet {...cust} stats={stats} onClose={() => setCust((x) => ({ ...x, open: false }))} />
      <AccountSheet {...acc} onClose={() => setAcc((x) => ({ ...x, open: false }))} />
    </>
  )
}

function CustomerList({ rows, stats, onOpen }: { rows: Customer[]; stats: Map<number, { trips: number; spend: number; last: string | null }>; onOpen: (c: Customer) => void }) {
  const { data, actions } = useAdmin()
  const [removing, setRemoving] = useState<Customer | null>(null)
  const [query, setQuery] = useState('')
  const [type, setType] = useState<'all' | 'individual' | 'corporate'>('all')
  const [sort, setSort] = useState<'name' | 'spend' | 'trips' | 'recent'>('spend')
  const accName = new Map(data.accounts.map((a) => [a.id, a.company]))
  const q = query.trim().toLowerCase()
  const list = rows
    .filter((c) => type === 'all' || (type === 'corporate' ? !!c.accountId : !c.accountId))
    .filter((c) => !q || [c.name, c.email, c.phone].some((f) => f.toLowerCase().includes(q)))
    .sort((a, b) => {
      const sa = stats.get(a.id), sb = stats.get(b.id)
      if (sort === 'name') return a.name.localeCompare(b.name)
      if (sort === 'trips') return (sb?.trips ?? 0) - (sa?.trips ?? 0)
      if (sort === 'recent') return b.createdAt.localeCompare(a.createdAt)
      return (sb?.spend ?? 0) - (sa?.spend ?? 0)
    })

  const paged = usePaged(list, `${type}|${sort}|${q}|${rows.length}`)

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <FilterSelect value={type} onChange={(e) => setType(e.target.value as typeof type)} aria-label="Customer type">
          <option value="all">All customers</option>
          <option value="individual">Individuals</option>
          <option value="corporate">On a company account</option>
        </FilterSelect>
        <FilterSelect value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
          <option value="spend">Top spend</option>
          <option value="trips">Most trips</option>
          <option value="recent">Newest</option>
          <option value="name">Name A–Z</option>
        </FilterSelect>
        <SearchBox value={query} onChange={setQuery} placeholder="Name, email or phone" />
        <Button
          variant="plain"
          className="ml-auto h-8 px-3 text-[12px]"
          onClick={() => downloadCsv('customers.csv', [['Name', 'Email', 'Phone', 'Brand', 'Account', 'Trips', 'Spend'], ...list.map((c) => [c.name, c.email, c.phone, brandOf[c.brand].name, c.accountId ? (accName.get(c.accountId) ?? '') : '', stats.get(c.id)?.trips ?? 0, stats.get(c.id)?.spend ?? 0])])}
        >
          <Download size={14} /> Export
        </Button>
      </div>
      <Table head={['Customer', 'Contact', 'Brand', 'Account', 'Trips', 'Spend', 'Last trip', '']} empty={!list.length && <Empty>No customers match.</Empty>}>
        {paged.page.map((c) => {
          const s = stats.get(c.id)
          return (
            <tr key={c.id} tabIndex={0} className="cursor-pointer outline-none focus-visible:bg-[var(--tint-2)]" onClick={() => onOpen(c)} onKeyDown={(e) => e.key === 'Enter' && onOpen(c)}>
              <td className="whitespace-nowrap font-medium">
                <span className="flex items-center gap-2.5">
                  <Initials name={c.name} size={32} color="var(--sys-blue)" />
                  {c.name}
                </span>
              </td>
              <td className="whitespace-nowrap">
                {c.phone || '—'}
                <span className="block max-w-[200px] truncate text-[11.5px] text-muted">{c.email}</span>
              </td>
              <td>
                <Chip color={brandOf[c.brand].color}>{brandOf[c.brand].name}</Chip>
              </td>
              <td className="whitespace-nowrap">{c.accountId ? accName.get(c.accountId) : <span className="text-muted">Individual</span>}</td>
              <td className="tabular-nums">{s?.trips ?? 0}</td>
              <td className="font-semibold tabular-nums">{money(s?.spend ?? 0)}</td>
              <td className="whitespace-nowrap text-muted">{s?.last ? fmtDate(s.last) : '—'}</td>
              <td className="w-10 text-right">
                <button
                  type="button"
                  aria-label={`Delete ${c.name}`}
                  title="Delete customer"
                  onClick={(e) => {
                    e.stopPropagation()
                    setRemoving(c)
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                  className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]"
                >
                  <Trash2 size={15} />
                </button>
              </td>
            </tr>
          )
        })}
      </Table>
      {paged.more}
      <Confirm
        open={!!removing}
        title={removing ? `Delete ${removing.name}?` : ''}
        body={removing ? deleteWarning(removing) : undefined}
        confirmLabel="Delete customer"
        danger
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) void actions.deleteCustomer(removing.id)
          setRemoving(null)
        }}
      />
    </>
  )
}

const newCustomer = (): Customer => ({ id: 0, name: '', email: '', phone: '', brand: 'pt', accountId: null, createdAt: new Date().toISOString().slice(0, 16), notes: '' })

function CustomerSheet({ c: initial, open, stats, onClose }: { c: Customer | null; open: boolean; stats: Map<number, { trips: number; spend: number; last: string | null }>; onClose: () => void }) {
  const { data, actions } = useAdmin()
  const [c, setC] = useState<Customer>(initial ?? newCustomer())
  const [tried, setTried] = useState(false)
  const [seen, setSeen] = useState<Customer | null | undefined>(undefined)
  if (open && seen !== initial) {
    setSeen(initial)
    setC(initial ?? newCustomer())
    setTried(false)
  }
  const set = <K extends keyof Customer>(k: K, v: Customer[K]) => setC((x) => ({ ...x, [k]: v }))
  const errors: Record<string, string> = {}
  if (!c.name.trim()) errors.name = 'Enter a name'
  if (!c.phone.trim() && !c.email.trim()) errors.email = 'Add a phone number or an email'
  else if (c.email.trim() && !/^\S+@\S+\.\S+$/.test(c.email.trim())) errors.email = 'That email doesn’t look right'
  else if (c.email.trim() && data.customers.some((o) => o.id !== c.id && o.email.toLowerCase() === c.email.trim().toLowerCase())) errors.email = 'A customer with this email already exists'
  const e = (k: string) => (tried ? errors[k] : undefined)
  const history = initial ? data.bookings.filter((b) => b.customerId === initial.id).sort((a, b) => b.pickupAt.localeCompare(a.pickupAt)) : []
  const s = initial ? stats.get(initial.id) : undefined

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initial ? initial.name : 'Add customer'}
      sub={initial ? `Customer since ${fmtDate(initial.createdAt)} · ${s?.trips ?? 0} trips · ${money(s?.spend ?? 0)}` : undefined}
      onSubmit={() => {
        setTried(true)
        if (Object.keys(errors).length) return
        actions.saveCustomer({ ...c, name: c.name.trim(), email: c.email.trim(), phone: c.phone.trim(), notes: c.notes.trim() })
        onClose()
      }}
      footer={
        <>
          <Button variant="plain" className="flex-1" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" className="flex-1">
            {initial ? 'Save changes' : 'Add customer'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Field label="Full name" error={e('name')} className="col-span-2">
          <Input value={c.name} onChange={(x) => set('name', x.target.value)} invalid={!!e('name')} />
        </Field>
        <Field label="Phone">
          <Input value={c.phone} onChange={(x) => set('phone', x.target.value)} inputMode="tel" />
        </Field>
        <Field label="Email" error={e('email')}>
          <Input value={c.email} onChange={(x) => set('email', x.target.value)} inputMode="email" invalid={!!e('email')} />
        </Field>
        <Field label="Brand">
          <SelectInput value={c.brand} onChange={(x) => set('brand', x.target.value as Brand)}>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Company account">
          <SelectInput value={c.accountId ?? ''} onChange={(x) => set('accountId', x.target.value ? Number(x.target.value) : null)}>
            <option value="">None (pays personally)</option>
            {data.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.company}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Notes" className="col-span-2">
          <TextArea value={c.notes} onChange={(x) => set('notes', x.target.value)} placeholder="Preferences, VIP notes…" />
        </Field>
      </div>

      {initial && (
        <>
          <SectionTitle>Trip history</SectionTitle>
          {history.length ? (
            <ul className="flex flex-col gap-1.5">
              {history.map((b) => (
                <li key={b.id} className="flex items-center gap-3 rounded-[14px] bg-[var(--tint-1)] px-3 py-2.5 text-[12.5px]">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {b.ref} · {fmtDay(b.pickupAt)}
                    </p>
                    <p className="truncate text-muted">
                      {b.pickup} → {b.dropoff}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{money(b.fare)}</p>
                    <p className="text-[11px] font-medium" style={{ color: bookingColor[b.status] }}>
                      {b.status}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-muted">No trips yet.</p>
          )}
        </>
      )}
    </Sheet>
  )
}

const newAccount = (): Account => ({ id: 0, company: '', contact: '', email: '', phone: '', creditLimit: 5000, terms: 30, status: 'Active' })

function AccountSheet({ a: initial, open, onClose }: { a: Account | null; open: boolean; onClose: () => void }) {
  const { data, actions, session, notify } = useAdmin()
  const [people, setPeople] = useState<{ id: number; name: string; email: string; role: string }[]>([])
  const [rates, setRates] = useState<{ id: number; vehicle: string; price: number }[]>([])
  const [personName, setPersonName] = useState('')
  const [personEmail, setPersonEmail] = useState('')
  const [personRole, setPersonRole] = useState('Booker')
  const [rateVehicle, setRateVehicle] = useState('saloon')
  const [ratePrice, setRatePrice] = useState('0')
  const serverId = initial?.serverId
  const [a, setA] = useState<Account>(initial ?? newAccount())
  const [tried, setTried] = useState(false)
  const [seen, setSeen] = useState<Account | null | undefined>(undefined)
  if (open && seen !== initial) {
    setSeen(initial)
    setA(initial ?? newAccount())
    setTried(false)
  }
  const set = <K extends keyof Account>(k: K, v: Account[K]) => setA((x) => ({ ...x, [k]: v }))
  const errors: Record<string, string> = {}
  if (!a.company.trim()) errors.company = 'Enter the company name'
  if (!a.contact.trim()) errors.contact = 'Enter a contact name'
  if (!/^\S+@\S+\.\S+$/.test(a.email.trim())) errors.email = 'Enter a billing email'
  if (!(a.creditLimit >= 0)) errors.creditLimit = 'Enter a credit limit'
  const e = (k: string) => (tried ? errors[k] : undefined)
  const passengers = initial ? data.customers.filter((c) => c.accountId === initial.id) : []
  useEffect(() => {
    if (!open || !serverId || !session?.apiId) return
    void listAccountUsers(serverId).then((rows) => setPeople(rows.map((row) => ({ id: Number(row.id), name: String(row.name), email: String(row.email), role: String(row.role) })))).catch(() => setPeople([]))
    void listContractRates(serverId).then((rows) => setRates(rows.map((row) => ({ id: Number(row.id), vehicle: String(row.vehicle), price: Number(row.price) })))).catch(() => setRates([]))
  }, [open, serverId, session?.apiId])

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initial ? initial.company : 'Add corporate account'}
      sub={initial ? `${passengers.length} passenger${passengers.length === 1 ? '' : 's'} on this account` : 'Passengers on the account can book with invoice billing'}
      onSubmit={() => {
        setTried(true)
        if (Object.keys(errors).length) return
        actions.saveAccount({ ...a, company: a.company.trim(), contact: a.contact.trim(), email: a.email.trim(), phone: a.phone.trim() })
        onClose()
      }}
      footer={
        <>
          <Button variant="plain" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1">
            {initial ? 'Save account' : 'Add account'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Field label="Company" error={e('company')} className="col-span-2">
          <Input value={a.company} onChange={(x) => set('company', x.target.value)} invalid={!!e('company')} />
        </Field>
        <Field label="Contact name" error={e('contact')}>
          <Input value={a.contact} onChange={(x) => set('contact', x.target.value)} invalid={!!e('contact')} />
        </Field>
        <Field label="Phone">
          <Input value={a.phone} onChange={(x) => set('phone', x.target.value)} inputMode="tel" />
        </Field>
        <Field label="Billing email" error={e('email')} className="col-span-2">
          <Input value={a.email} onChange={(x) => set('email', x.target.value)} inputMode="email" invalid={!!e('email')} />
        </Field>
        <Field label="Credit limit (£)" error={e('creditLimit')}>
          <Input type="number" min={0} step={500} value={a.creditLimit} onChange={(x) => set('creditLimit', Number(x.target.value))} invalid={!!e('creditLimit')} />
        </Field>
        <Field label="Payment terms">
          <SelectInput value={a.terms} onChange={(x) => set('terms', Number(x.target.value))}>
            {[7, 14, 30, 45, 60].map((t) => (
              <option key={t} value={t}>
                {t} days
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Status">
          <SelectInput value={a.status} onChange={(x) => set('status', x.target.value as AccountStatus)}>
            <option>Active</option>
            <option>On hold</option>
          </SelectInput>
        </Field>
        <Field label="Kind">
          <SelectInput value={a.kind || 'Corporate'} onChange={(x) => set('kind', x.target.value as 'Corporate' | 'Agency')}>
            <option>Corporate</option>
            <option>Agency</option>
          </SelectInput>
        </Field>
        <Field label="Market">
          <Input value={a.market ?? ''} onChange={(x) => set('market', x.target.value)} placeholder="UK" />
        </Field>
        <Field label="Policy max price (£)">
          <Input type="number" min={0} value={a.maxPrice ?? 0} onChange={(x) => set('maxPrice', Number(x.target.value))} />
        </Field>
        <Field label="Contract ends" className="col-span-2">
          <Input type="date" value={(a.contractEnd ?? '').slice(0, 10)} onChange={(x) => set('contractEnd', x.target.value)} />
        </Field>
        <Field label="Cost centres" className="col-span-2">
          <TextArea rows={2} value={a.costCentres ?? ''} onChange={(x) => set('costCentres', x.target.value)} placeholder="One cost centre on each line" />
        </Field>
      </div>
      {passengers.length > 0 && (
        <>
          <SectionTitle>Passengers</SectionTitle>
          <ul className="flex flex-col gap-1.5">
            {passengers.map((p) => (
              <li key={p.id} className="flex items-center gap-2.5 rounded-[14px] bg-[var(--tint-1)] px-3 py-2 text-[12.5px]">
                <Initials name={p.name} size={28} color="var(--sys-blue)" />
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                <span className="truncate text-muted">{p.email}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {serverId && session?.apiId && (
        <div className="mt-4 flex flex-col gap-3">
          <SectionTitle>People who can book</SectionTitle>
          {people.map((person) => <p key={person.id} className="text-[13px]">{person.name} · {person.email} · {person.role}</p>)}
          <div className="grid grid-cols-2 gap-2">
            <Input value={personName} onChange={(event) => setPersonName(event.target.value)} placeholder="Name" />
            <Input value={personEmail} onChange={(event) => setPersonEmail(event.target.value)} placeholder="Email" />
            <SelectInput value={personRole} onChange={(event) => setPersonRole(event.target.value)}>
              <option>Booker</option>
              <option>Approver</option>
              <option>Admin</option>
            </SelectInput>
            <Button type="button" onClick={() => void addAccountUser(serverId, { name: personName, email: personEmail, role: personRole }).then((row) => { setPeople((list) => [...list, { id: Number(row.id), name: String(row.name), email: String(row.email), role: String(row.role) }]); setPersonName(''); setPersonEmail(''); notify('Person added to this account') }).catch((error: unknown) => notify(error instanceof Error ? error.message : 'Couldn’t add that person', 'error'))}>Add person</Button>
          </div>
          <SectionTitle>Contract rates</SectionTitle>
          {rates.map((rate) => <p key={rate.id} className="text-[13px]">{rate.vehicle} · {money(rate.price)}</p>)}
          <div className="grid grid-cols-2 gap-2">
            <Input value={rateVehicle} onChange={(event) => setRateVehicle(event.target.value)} placeholder="Vehicle" />
            <Input value={ratePrice} onChange={(event) => setRatePrice(event.target.value)} placeholder="Price" />
            <Button type="button" onClick={() => void addContractRate(serverId, { vehicle: rateVehicle, price: Number(ratePrice) || 0 }).then((row) => { setRates((list) => [...list, { id: Number(row.id), vehicle: String(row.vehicle), price: Number(row.price) }]); notify('Contract rate saved. Quotes for this account use it.') }).catch((error: unknown) => notify(error instanceof Error ? error.message : 'Couldn’t save that rate', 'error'))}>Add rate</Button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
