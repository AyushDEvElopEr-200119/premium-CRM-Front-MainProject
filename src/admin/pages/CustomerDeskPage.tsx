import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowLeft,
  Car,
  Clock,
  FileText,
  Gift,
  History,
  Mail,
  MessageCircle,
  Phone,
  Send,
  StickyNote,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react'
import { brands } from '../../data/ceo'
import { cn } from '../../components/ui'
import { useAdmin } from '../store'
import { bookingColor } from '../status'
import { classNames } from '../records'
import { quoteStatusColor } from '../quotes'
import { leadNow, leadStageColor, openLead } from '../leads'
import { CUSTOMER_FLAGS, CUSTOMER_PRIORITIES, deleteWarning, flagColor, priorityColor, samePerson } from '../customers/link'
import { customerSegment, segmentRules } from '../customers/segment'
import type { Brand, Customer, Rec } from '../types'
import { addCustomerNote, listCustomerNotes, type ApiNote } from '../customerApi'
import { openQuoteWizard, quotationDraft } from './QuoteWizardPage'
import { QuoteConnectSheet } from './QuoteConnect'
import { QuoteTimelineSheet } from './QuoteTimeline'
import { Button, Chip, Confirm, Field, Initials, Input, SelectInput, Sheet, Tabs, TextArea, fmtDate, fmtDay, fmtTime, money } from '../ui'

type Tab = 'proposals' | 'bookings' | 'offers' | 'contact' | 'notes' | 'leads' | 'history'
type Channel = 'Call' | 'WhatsApp' | 'Email'
type Ask = { title: string; body: string; confirm: string; danger?: boolean; run: () => void }

/** Local log for each customer: notes, contact touches and offers. Kept in the browser with the rest of the sample data. */
const COLL = 'customerRecords'
const OFFER_STATUSES = ['Sent', 'Accepted', 'Declined', 'Expired'] as const
const offerColor: Record<string, string> = { Sent: 'var(--sys-blue)', Accepted: 'var(--sys-green)', Declined: 'var(--sys-red)', Expired: 'var(--sys-gray)' }
const brandOf = Object.fromEntries(brands.map((b) => [b.id, b]))

function when(value: string) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return `${fmtDate(value)} ${fmtTime(value)}`
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || 'there'
}

function inDays(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
}

function openLink(href: string, blank: boolean) {
  const a = document.createElement('a')
  a.href = href
  if (blank) {
    a.target = '_blank'
    a.rel = 'noreferrer'
  }
  document.body.appendChild(a)
  a.click()
  a.remove()
}

function contactText(channel: Channel, name: string, agent: string) {
  const first = firstName(name)
  if (channel === 'Email') return `Hello ${first},\n\nThis is ${agent} at Premium Transfers. I wanted to check in about your next journey with us.\n\nReply to this email and I'll send the vehicle options and price.\n\n${agent}\nPremium Transfers`
  if (channel === 'WhatsApp') return `Hi ${first}, this is ${agent} from Premium Transfers. Is there a journey coming up we can help with?`
  return ''
}

function offerText(name: string, title: string, discount: number, until: string, agent: string) {
  const first = firstName(name)
  const off = discount > 0 ? ` — ${discount}% off` : ''
  const valid = until ? ` Valid until ${fmtDate(until)}.` : ''
  return `Hi ${first}, ${title}${off} on your next Premium Transfers journey.${valid} Reply here to book. — ${agent}`
}

/** One customer’s own page: contact, proposals, offers, trips and everything logged against them. */
export function CustomerDeskPage({ id, go }: { id: number; go: (page: string) => void }) {
  const { data, actions, session, notify, staff } = useAdmin()
  const customer = data.customers.find((c) => c.id === id)
  const apiId = session?.apiId ? customer?.apiId : undefined
  // Notes kept on the API for this customer; null until loaded (or when the customer is local only)
  const [serverNotes, setServerNotes] = useState<{ for: string; rows: ApiNote[] } | null>(null)
  const [savingNote, setSavingNote] = useState(false)
  const [tab, setTab] = useState<Tab>('proposals')
  const [ask, setAsk] = useState<Ask | null>(null)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [tried, setTried] = useState(false)
  const [channel, setChannel] = useState<Channel | null>(null)
  const [message, setMessage] = useState('')
  const [subject, setSubject] = useState('')
  const [outcome, setOutcome] = useState('Connected')
  const [note, setNote] = useState('')
  const [offering, setOffering] = useState(false)
  const [offerTitle, setOfferTitle] = useState('')
  const [offerDiscount, setOfferDiscount] = useState('10')
  const [offerUntil, setOfferUntil] = useState(inDays(14))
  const [offerVia, setOfferVia] = useState<'WhatsApp' | 'Email'>('WhatsApp')
  const [sendQuote, setSendQuote] = useState<Rec | null>(null)
  const [timeline, setTimeline] = useState<Rec | null>(null)
  // Taken once when the desk opens, so render stays pure
  const [now] = useState(() => new Date().toISOString().slice(0, 16))
  const today = now.slice(0, 10)

  const trips = useMemo(
    () => (customer ? data.bookings.filter((b) => b.customerId === customer.id).sort((a, b) => b.pickupAt.localeCompare(a.pickupAt)) : []),
    [data.bookings, customer],
  )

  useEffect(() => {
    if (!apiId) return
    let live = true
    listCustomerNotes(apiId)
      .then((rows) => {
        if (live) setServerNotes({ for: apiId, rows })
      })
      .catch((error) => {
        if (live) notify(error instanceof Error ? error.message : 'Notes couldn’t be loaded', 'error')
      })
    return () => {
      live = false
    }
  }, [apiId, notify])

  if (!customer) {
    return (
      <div className="glass mx-auto max-w-lg rounded-[22px] px-6 py-12 text-center">
        <p className="text-[17px] font-semibold tracking-[-0.02em]">This customer is no longer on file</p>
        <Button className="mt-4" onClick={() => go('customers')}>All customers</Button>
      </div>
    )
  }

  const c = customer
  const agent = session?.name || 'Demo Admin'
  const account = c.accountId ? data.accounts.find((a) => a.id === c.accountId) : undefined
  const brand = brandOf[c.brand]
  const priority = (CUSTOMER_PRIORITIES as readonly string[]).includes(String(c.priority)) ? String(c.priority) : 'Normal'
  const flag = (CUSTOMER_FLAGS as readonly string[]).includes(String(c.flag)) ? String(c.flag) : ''
  const blocked = flag === 'Do not contact'

  const live = trips.filter((b) => b.status !== 'Cancelled')
  const spend = live.reduce((t, b) => t + b.fare, 0)
  const lastTrip = live.find((b) => b.status === 'Completed')
  const nextTrip = [...live].reverse().find((b) => b.status !== 'Completed' && b.pickupAt >= now)
  const proposals = (data.records.quotations ?? []).filter((q) => samePerson(c, q)).sort((a, b) => String(b.createdAt || b.ref).localeCompare(String(a.createdAt || a.ref)))
  const openProposals = proposals.filter((q) => q.status === 'Draft' || q.status === 'Sent')
  const leads = (data.records.leads ?? []).filter((l) => samePerson(c, l))
  const records = (data.records[COLL] ?? []).filter((r) => r.customerId === c.id)
  const of = (kind: string) => records.filter((r) => r.kind === kind).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  const authorName = (authorId: string) => staff.find((s) => s.id === authorId)?.name ?? (authorId === session?.apiId ? agent : 'Staff')
  const remoteNotes: Rec[] = (serverNotes && serverNotes.for === apiId ? serverNotes.rows : []).map((n, i) => ({ id: -(i + 1), rowKey: `api-${n.id}`, kind: 'note', body: n.body, createdAt: n.createdAt, by: authorName(n.authorId), server: true }))
  const notes = [...remoteNotes, ...of('note')].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  const touches = of('contact')
  const offers = of('offer')
  const liveOffers = offers.filter((o) => o.status === 'Sent' && (!o.validUntil || String(o.validUntil) >= today))
  const segment = customerSegment(c, data.bookings, segmentRules(data.forms))
  const payments = data.payments.filter((payment) => payment.customerId === c.id)

  const history = [
    { at: c.createdAt, title: 'Became a customer', detail: brand?.name ?? '', color: 'var(--sys-green)' },
    ...trips.map((b) => ({ at: b.createdAt, title: `Booking ${b.ref}`, detail: `${b.pickup} → ${b.dropoff} · ${b.status}`, color: bookingColor[b.status] })),
    ...proposals.map((q) => ({ at: String(q.createdAt || q.pickupAt || ''), title: `Proposal ${q.ref}`, detail: `${String(q.status || 'Draft')} · ${money(Number(q.price) || 0)}`, color: quoteStatusColor[String(q.status)] ?? 'var(--sys-gray)' })),
    ...leads.map((l) => ({ at: String(l.createdAt ?? ''), title: `Lead ${l.ref}`, detail: String(l.stage || 'New'), color: leadStageColor[String(l.stage) as keyof typeof leadStageColor] ?? 'var(--sys-gray)' })),
    ...records.map((r) => ({ at: String(r.createdAt ?? ''), title: kindLabel(String(r.kind), String(r.channel ?? '')), detail: String(r.title || r.body || ''), color: 'var(--sys-indigo)' })),
  ]
    .filter((h) => h.at)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))

  function save(next: Partial<Customer>, msg: string) {
    actions.saveCustomer({ ...c, ...next }, msg)
  }

  async function saveNote() {
    const body = note.trim()
    if (!body) return
    if (!apiId) {
      addRecord('note', { body }, 'Note added')
      setNote('')
      return
    }
    setSavingNote(true)
    try {
      const saved = await addCustomerNote(apiId, body)
      setServerNotes((cur) => ({ for: apiId, rows: [saved, ...(cur && cur.for === apiId ? cur.rows : [])] }))
      setNote('')
      notify('Note added')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Couldn’t save that note', 'error')
    } finally {
      setSavingNote(false)
    }
  }

  function addRecord(kind: string, extra: Partial<Rec>, msg: string) {
    actions.saveRecord(COLL, { id: 0, customerId: c.id, kind, title: '', body: '', channel: '', status: '', by: agent, createdAt: leadNow(), ...extra } as Rec, msg)
  }

  function openContact(next: Channel) {
    if (blocked) return notify(`${c.name} is marked Do not contact.`, 'error')
    if (next === 'Email' && !c.email) return notify('Add an email address first.', 'error')
    if (next !== 'Email' && !c.phone) return notify('Add a phone number first.', 'error')
    setChannel(next)
    setSubject('Your journeys with Premium Transfers')
    setMessage(contactText(next, c.name, agent))
    setOutcome('Connected')
  }

  function sendContact(e: FormEvent) {
    e.preventDefault()
    if (!channel) return
    const phone = c.phone.replace(/[^\d+]/g, '')
    if (channel === 'Call') {
      openLink(`tel:${phone}`, false)
      addRecord('contact', { channel, title: outcome, body: message.trim() }, 'Call logged')
    } else if (channel === 'WhatsApp') {
      openLink(`https://wa.me/${phone.replace(/^\+/, '')}?text=${encodeURIComponent(message)}`, true)
      addRecord('contact', { channel, title: 'Message sent', body: message.trim() }, 'WhatsApp opened and logged')
    } else {
      openLink(`mailto:${c.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`, false)
      addRecord('contact', { channel, title: subject.trim(), body: message.trim() }, 'Email opened and logged')
    }
    setChannel(null)
    setTab('contact')
  }

  function newProposal() {
    openQuoteWizard({
      brand: c.brand,
      name: c.name,
      email: c.email,
      phone: c.phone,
      company: account?.company ?? '',
      pickupText: lastTrip?.pickup ?? '',
      dropoffText: lastTrip?.dropoff ?? '',
      pickupAt: '',
      vehicle: lastTrip?.classId ?? 'saloon',
      passengers: lastTrip?.passengers ?? 1,
    })
  }

  function openOffer() {
    if (blocked) return notify(`${c.name} is marked Do not contact.`, 'error')
    setOfferTitle(flag === 'VIP' ? 'A thank-you for being a VIP customer' : live.length > 1 ? 'A thank-you for travelling with us again' : 'A welcome offer')
    setOfferDiscount('10')
    setOfferUntil(inDays(14))
    setOfferVia(c.phone ? 'WhatsApp' : 'Email')
    setOffering(true)
  }

  function sendOffer(e: FormEvent) {
    e.preventDefault()
    const discount = Math.max(0, Math.min(100, Number(offerDiscount) || 0))
    if (!offerTitle.trim()) return notify('Give the offer a title.', 'error')
    if (offerVia === 'Email' && !c.email) return notify('Add an email address first.', 'error')
    if (offerVia === 'WhatsApp' && !c.phone) return notify('Add a phone number first.', 'error')
    const text = offerText(c.name, offerTitle.trim(), discount, offerUntil, agent)
    if (offerVia === 'WhatsApp') openLink(`https://wa.me/${c.phone.replace(/[^\d]/g, '')}?text=${encodeURIComponent(text)}`, true)
    else openLink(`mailto:${c.email}?subject=${encodeURIComponent(offerTitle.trim())}&body=${encodeURIComponent(text)}`, false)
    addRecord('offer', { title: offerTitle.trim(), body: text, channel: offerVia, discount, validUntil: offerUntil, status: 'Sent' }, 'Offer sent')
    setOffering(false)
    setTab('offers')
  }

  function removeRecord(row: Rec) {
    setAsk({ title: 'Remove this from the customer?', body: 'It is taken off this customer’s record.', confirm: 'Remove', danger: true, run: () => actions.deleteRecord(COLL, row.id) })
  }

  const draft = editing
  const errors: Record<string, string> = {}
  if (draft) {
    if (!draft.name.trim()) errors.name = 'Enter a name'
    if (!draft.phone.trim() && !draft.email.trim()) errors.email = 'Add a phone number or an email'
    else if (draft.email.trim() && !/^\S+@\S+\.\S+$/.test(draft.email.trim())) errors.email = 'That email doesn’t look right'
    else if (draft.email.trim() && data.customers.some((o) => o.id !== draft.id && o.email.toLowerCase() === draft.email.trim().toLowerCase())) errors.email = 'A customer with this email already exists'
  }
  const err = (k: string) => (tried ? errors[k] : undefined)
  const setD = <K extends keyof Customer>(k: K, v: Customer[K]) => setEditing((x) => (x ? { ...x, [k]: v } : x))

  return (
    <div className="flex flex-col gap-5">
      <button type="button" onClick={() => go('customers')} className="flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--sys-blue)]">
        <ArrowLeft size={15} /> All customers
      </button>

      <section className="glass rounded-[22px] p-4 sm:p-5">
        <div className="flex flex-wrap items-start gap-4">
          <Initials name={c.name} size={52} color={flag ? flagColor[flag] : 'var(--sys-blue)'} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[22px] font-semibold tracking-[-0.03em]">{c.name}</h2>
              {brand && <Chip color={brand.color}>{brand.name}</Chip>}
              <Chip color={account ? 'var(--sys-orange)' : 'var(--sys-gray)'}>{account ? account.company : 'Individual'}</Chip>
              {priority !== 'Normal' && <Chip color={priorityColor[priority]}>{priority}</Chip>}
              {flag && <Chip color={flagColor[flag]}>{flag}</Chip>}
              <Chip color="var(--sys-indigo)">{segment}</Chip>
            </div>
            <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted">
              {c.phone ? <a className="font-medium text-ink" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}>{c.phone}</a> : <span>No phone</span>}
              {c.email ? <a className="font-medium text-ink" href={`mailto:${c.email}`}>{c.email}</a> : <span>No email</span>}
              <span>Customer since {fmtDate(c.createdAt)}</span>
            </p>
          </div>
        </div>

        {blocked && (
          <p className="mt-4 rounded-[14px] bg-[color-mix(in_srgb,var(--sys-red)_10%,transparent)] px-3 py-2 text-[13px] font-medium text-[var(--sys-red)]">
            Marked Do not contact. Calls, messages and offers are turned off until the mark is cleared.
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="plain" disabled={blocked} onClick={() => openContact('Call')}><Phone size={14} /> Call</Button>
          <Button variant="plain" disabled={blocked} onClick={() => openContact('WhatsApp')}><MessageCircle size={14} /> WhatsApp</Button>
          <Button variant="plain" disabled={blocked} onClick={() => openContact('Email')}><Mail size={14} /> Email</Button>
          <Button onClick={newProposal}><FileText size={14} /> New proposal</Button>
          <Button variant="plain" disabled={blocked} onClick={openOffer}><Gift size={14} /> Send offer</Button>
          <Button variant="plain" onClick={() => { setEditing({ ...c, priority, flag }); setTried(false) }}><UserRound size={14} /> Edit</Button>
          <Button
            variant="danger"
            onClick={() =>
              setAsk({
                title: `Delete ${c.name}?`,
                body: deleteWarning(c),
                confirm: 'Delete customer',
                danger: true,
                run: () => void actions.deleteCustomer(c.id).then((ok) => ok && go('customers')),
              })
            }
          >
            <Trash2 size={14} /> Delete
          </Button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Trips" value={String(live.length)} hint={trips.length > live.length ? `${trips.length - live.length} cancelled` : 'Cancelled trips excluded'} />
          <Metric label="Spend" value={money(spend)} hint={live.length ? `${money(Math.round(spend / live.length))} a trip` : 'No trips yet'} />
          <Metric label="Open proposals" value={String(openProposals.length)} hint={`${proposals.length} in total`} tone={openProposals.length ? 'var(--sys-blue)' : undefined} />
          <Metric label="Next trip" value={nextTrip ? fmtDay(nextTrip.pickupAt) : 'None booked'} hint={lastTrip ? `Last trip ${fmtDate(lastTrip.pickupAt)}` : 'No completed trips'} />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Priority">
            <SelectInput value={priority} onChange={(e) => save({ priority: e.target.value }, '')} aria-label="Priority">
              {CUSTOMER_PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </SelectInput>
          </Field>
          <Field label="Flag">
            <SelectInput value={flag} onChange={(e) => save({ flag: e.target.value }, '')} aria-label="Flag">
              <option value="">No flag</option>
              {CUSTOMER_FLAGS.map((f) => <option key={f}>{f}</option>)}
            </SelectInput>
          </Field>
        </div>

        {!!c.notes.trim() && (
          <p className="mt-4 whitespace-pre-wrap rounded-[16px] bg-[var(--tint-1)] px-3 py-2.5 text-[13px] shadow-[inset_0_0_0_1px_var(--hair)]">{c.notes}</p>
        )}
      </section>

      <section className="glass rounded-[22px] p-4 sm:p-5">
        <Tabs
          id="customer-desk"
          label="Customer record"
          primary
          value={tab}
          onChange={setTab}
          options={[
            { value: 'proposals', label: `Proposals (${proposals.length})`, icon: <FileText size={13} /> },
            { value: 'bookings', label: `Trips (${trips.length})`, icon: <Car size={13} /> },
            { value: 'offers', label: `Offers (${liveOffers.length})`, icon: <Gift size={13} /> },
            { value: 'contact', label: `Contact (${touches.length})`, icon: <Phone size={13} /> },
            { value: 'notes', label: `Notes (${notes.length})`, icon: <StickyNote size={13} /> },
            { value: 'leads', label: `Leads (${leads.length})`, icon: <Users size={13} /> },
            { value: 'history', label: 'History', icon: <History size={13} /> },
          ]}
        />
        <div className="mt-4">
          {tab === 'proposals' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-muted">Quotations sent to this email or phone number.</p>
                <Button onClick={newProposal}><FileText size={14} /> New proposal</Button>
              </div>
              {!proposals.length && <p className="text-[13px] text-muted">No proposals yet.</p>}
              {proposals.map((q) => (
                <article key={q.id} className="flex flex-wrap items-center gap-3 rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)]">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold">
                      {String(q.ref)} <span className="font-medium text-muted">v{Number(q.version) || 1}</span>
                      <Chip color={quoteStatusColor[String(q.status)] ?? 'var(--sys-gray)'}>{String(q.status || 'Draft')}</Chip>
                    </p>
                    <p className="mt-0.5 truncate text-[12.5px] text-muted">{[q.pickup, q.dropoff].filter(Boolean).join(' → ') || 'Journey to be confirmed'}</p>
                    <p className="text-[12px] text-muted">{[q.pickupAt ? when(String(q.pickupAt)) : '', classNames[String(q.vehicle)] ?? q.vehicle, q.validUntil ? `Valid until ${fmtDate(String(q.validUntil))}` : ''].filter(Boolean).join(' · ')}</p>
                  </div>
                  <p className="text-[15px] font-semibold tabular-nums">{money(Number(q.price) || 0)}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Button variant="plain" className="h-8 px-3 text-[12px]" disabled={blocked} onClick={() => setSendQuote(q)}><Send size={13} /> Send</Button>
                    <Button variant="plain" className="h-8 px-3 text-[12px]" onClick={() => setTimeline(q)}><History size={13} /> Timeline</Button>
                    <Button variant="plain" className="h-8 px-3 text-[12px]" onClick={() => openQuoteWizard(quotationDraft(q))}>Edit</Button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {tab === 'bookings' && (
            <div className="flex flex-col gap-2">
              {!trips.length && <p className="text-[13px] text-muted">No trips yet.</p>}
              {trips.map((b) => (
                <article key={b.id} className="flex items-center gap-3 rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)]">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold">{b.ref} · {fmtDay(b.pickupAt)} {fmtTime(b.pickupAt)}</p>
                    <p className="truncate text-[12.5px] text-muted">{b.pickup} → {b.dropoff}</p>
                    <p className="text-[12px] text-muted">{[b.service, classNames[b.classId] ?? b.classId, `${b.passengers} pax`, b.payment].join(' · ')}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[14px] font-semibold tabular-nums">{money(b.fare)}</p>
                    <p className="text-[11.5px] font-medium" style={{ color: bookingColor[b.status] }}>{b.status}</p>
                  </div>
                </article>
              ))}
              {trips.length > 0 && (
                <Button variant="plain" className="mt-1 w-fit" onClick={() => go(c.accountId ? 'company-booking/upcoming' : 'booking/upcoming')}>Open bookings</Button>
              )}
              <p className="mt-3 text-[12.5px] font-semibold">Payments</p>
              {!payments.length && <p className="text-[13px] text-muted">No payments recorded.</p>}
              {payments.map((payment) => (
                <article key={payment.id} className="flex items-center justify-between rounded-[16px] bg-[var(--tint-1)] px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--hair)]">
                  <span className="text-[13px] font-medium">{payment.ref} · {payment.method}</span>
                  <span className="text-[13px] tabular-nums">{money(payment.amount)} · {payment.status}</span>
                </article>
              ))}
            </div>
          )}

          {tab === 'offers' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-muted">Discounts and thank-you offers sent to this customer.</p>
                <Button disabled={blocked} onClick={openOffer}><Gift size={14} /> Send offer</Button>
              </div>
              <Log
                empty="No offers sent yet."
                rows={offers}
                onRemove={removeRecord}
                render={(row) => {
                  const expired = row.status === 'Sent' && !!row.validUntil && String(row.validUntil) < today
                  const status = expired ? 'Expired' : String(row.status || 'Sent')
                  return (
                    <div className="flex flex-col gap-1.5">
                      <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold">
                        {String(row.title)}
                        {Number(row.discount) > 0 && <Chip color="var(--sys-purple)">{Number(row.discount)}% off</Chip>}
                        <Chip color={offerColor[status]}>{status}</Chip>
                      </p>
                      <p className="text-[12px] text-muted">{[row.channel, row.validUntil ? `Valid until ${fmtDate(String(row.validUntil))}` : ''].filter(Boolean).join(' · ')}</p>
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Offer status">
                        {OFFER_STATUSES.map((s) => (
                          <button
                            key={s}
                            type="button"
                            aria-pressed={row.status === s}
                            onClick={() => actions.saveRecord(COLL, { ...row, status: s }, `Offer marked ${s.toLowerCase()}`)}
                            className={cn('h-7 rounded-full px-2.5 text-[11.5px] font-semibold ring-1 transition-colors', row.status === s ? 'text-white ring-transparent' : 'bg-[var(--raised)] text-ink ring-[var(--hair)] hover:bg-[var(--tint-2)]')}
                            style={row.status === s ? { background: offerColor[s] } : undefined}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                }}
              />
            </div>
          )}

          {tab === 'contact' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                <Button variant="plain" disabled={blocked} onClick={() => openContact('Call')}><Phone size={14} /> Call</Button>
                <Button variant="plain" disabled={blocked} onClick={() => openContact('WhatsApp')}><MessageCircle size={14} /> WhatsApp</Button>
                <Button variant="plain" disabled={blocked} onClick={() => openContact('Email')}><Mail size={14} /> Email</Button>
              </div>
              <Log
                empty="No calls, messages or emails logged."
                rows={touches}
                onRemove={removeRecord}
                render={(row) => (
                  <p className="text-[13.5px]">
                    <span className="font-semibold">{String(row.channel)} · {String(row.title)}</span>
                    {row.body ? <span className="mt-1 block whitespace-pre-wrap text-muted">{String(row.body)}</span> : null}
                  </p>
                )}
              />
            </div>
          )}

          {tab === 'notes' && (
            <div className="flex flex-col gap-3">
              <TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note — preferences, special requests, how they like to be contacted" rows={4} />
              <div className="flex flex-wrap items-center justify-end gap-3">
                <p className="text-[12px] text-muted">{apiId ? 'Saved to the Premium server. Server notes can’t be removed.' : 'Saved on this device. Add an email to keep this customer on the server.'}</p>
                <Button disabled={!note.trim() || savingNote} onClick={() => void saveNote()}>{savingNote ? 'Saving…' : 'Add note'}</Button>
              </div>
              <Log empty="No notes yet." rows={notes} onRemove={removeRecord} canRemove={(row) => !row.server} render={(row) => <p className="whitespace-pre-wrap text-[13.5px] leading-5">{String(row.body)}</p>} />
            </div>
          )}

          {tab === 'leads' && (
            <div className="flex flex-col gap-2">
              {!leads.length && <p className="text-[13px] text-muted">No leads share this email or phone number.</p>}
              {leads.map((l) => (
                <article key={l.id} className="flex flex-wrap items-center gap-3 rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)]">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold">
                      {String(l.name)} <span className="font-mono text-[12px] font-medium text-muted">{String(l.ref)}</span>
                      <Chip color={leadStageColor[String(l.stage) as keyof typeof leadStageColor] ?? 'var(--sys-gray)'}>{String(l.stage || 'New')}</Chip>
                    </p>
                    <p className="text-[12px] text-muted">{[l.source, l.owner, l.createdAt ? when(String(l.createdAt)) : ''].filter(Boolean).join(' · ')}</p>
                  </div>
                  <Button variant="plain" className="h-8 px-3 text-[12px]" onClick={() => openLead(l.id)}>Open lead</Button>
                </article>
              ))}
            </div>
          )}

          {tab === 'history' && (
            history.length ? (
              <ol className="flex flex-col gap-2">
                {history.map((h, i) => (
                  <li key={`${h.at}-${i}`} className="flex items-start gap-3 rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)]">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: h.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold">{h.title}</p>
                      {h.detail && <p className="truncate text-[12.5px] text-muted">{h.detail}</p>}
                    </div>
                    <Stamp at={h.at} />
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-[13px] text-muted">No history yet.</p>
            )
          )}
        </div>
      </section>

      <Sheet
        open={!!channel}
        onClose={() => setChannel(null)}
        title={channel === 'Call' ? `Call ${firstName(c.name)}` : channel === 'WhatsApp' ? 'WhatsApp message' : 'Email'}
        sub={channel === 'Email' ? c.email : c.phone}
        onSubmit={sendContact}
        footer={<><Button variant="plain" className="ml-auto" onClick={() => setChannel(null)}>Cancel</Button><Button type="submit">{channel === 'Call' ? 'Call and log' : 'Open and log'}</Button></>}
      >
        <div className="flex flex-col gap-3">
          {channel === 'Call' && (
            <Field label="Outcome">
              <SelectInput value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-label="Call outcome">
                {['Connected', 'No answer', 'Voicemail', 'Follow-up'].map((o) => <option key={o}>{o}</option>)}
              </SelectInput>
            </Field>
          )}
          {channel === 'Email' && (
            <Field label="Subject">
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" />
            </Field>
          )}
          <Field label={channel === 'Call' ? 'Call notes' : 'Message'}>
            <TextArea value={message} onChange={(e) => setMessage(e.target.value)} rows={channel === 'Email' ? 9 : 5} placeholder={channel === 'Call' ? 'What was said' : ''} />
          </Field>
          <p className="text-[12px] text-muted">{channel === 'Call' ? 'Your phone app opens and the call is kept on this customer.' : `${channel} opens with this text, and a copy is kept on this customer.`}</p>
        </div>
      </Sheet>

      <Sheet
        open={offering}
        onClose={() => setOffering(false)}
        title="Send an offer"
        sub={c.name}
        onSubmit={sendOffer}
        footer={<><Button variant="plain" className="ml-auto" onClick={() => setOffering(false)}>Cancel</Button><Button type="submit"><Gift size={14} /> Send offer</Button></>}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Offer" className="col-span-2">
            <Input value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} aria-label="Offer" />
          </Field>
          <Field label="Discount (%)">
            <Input type="number" min={0} max={100} value={offerDiscount} onChange={(e) => setOfferDiscount(e.target.value)} aria-label="Discount" />
          </Field>
          <Field label="Valid until">
            <Input type="date" value={offerUntil} onChange={(e) => setOfferUntil(e.target.value)} aria-label="Valid until" />
          </Field>
          <Field label="Send by" className="col-span-2">
            <SelectInput value={offerVia} onChange={(e) => setOfferVia(e.target.value as 'WhatsApp' | 'Email')} aria-label="Send by">
              <option disabled={!c.phone}>WhatsApp</option>
              <option disabled={!c.email}>Email</option>
            </SelectInput>
          </Field>
          <div className="col-span-2 rounded-[16px] bg-[var(--tint-1)] px-3 py-2.5 text-[13px] shadow-[inset_0_0_0_1px_var(--hair)]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Preview</p>
            <p className="mt-1 whitespace-pre-wrap">{offerText(c.name, offerTitle.trim() || 'An offer', Math.max(0, Math.min(100, Number(offerDiscount) || 0)), offerUntil, agent)}</p>
          </div>
        </div>
      </Sheet>

      <Sheet
        open={!!draft}
        onClose={() => setEditing(null)}
        title="Edit customer"
        sub={c.name}
        onSubmit={(e) => {
          e.preventDefault()
          setTried(true)
          if (!draft || Object.keys(errors).length) return
          actions.saveCustomer({ ...draft, name: draft.name.trim(), email: draft.email.trim(), phone: draft.phone.trim(), notes: draft.notes.trim() })
          setEditing(null)
        }}
        footer={<><Button variant="plain" className="ml-auto" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit">Save changes</Button></>}
      >
        {draft && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Full name" error={err('name')} className="col-span-2">
              <Input value={draft.name} onChange={(e) => setD('name', e.target.value)} invalid={!!err('name')} />
            </Field>
            <Field label="Phone">
              <Input value={draft.phone} onChange={(e) => setD('phone', e.target.value)} inputMode="tel" />
            </Field>
            <Field label="Email" error={err('email')}>
              <Input value={draft.email} onChange={(e) => setD('email', e.target.value)} inputMode="email" invalid={!!err('email')} />
            </Field>
            <Field label="Brand">
              <SelectInput value={draft.brand} onChange={(e) => setD('brand', e.target.value as Brand)}>
                {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </SelectInput>
            </Field>
            <Field label="Company account">
              <SelectInput value={draft.accountId ?? ''} onChange={(e) => setD('accountId', e.target.value ? Number(e.target.value) : null)}>
                <option value="">None (pays personally)</option>
                {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.company}</option>)}
              </SelectInput>
            </Field>
            <Field label="Priority">
              <SelectInput value={draft.priority || 'Normal'} onChange={(e) => setD('priority', e.target.value)}>
                {CUSTOMER_PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </SelectInput>
            </Field>
            <Field label="Flag">
              <SelectInput value={draft.flag || ''} onChange={(e) => setD('flag', e.target.value)}>
                <option value="">No flag</option>
                {CUSTOMER_FLAGS.map((f) => <option key={f}>{f}</option>)}
              </SelectInput>
            </Field>
            <Field label="Notes" className="col-span-2">
              <TextArea value={draft.notes} onChange={(e) => setD('notes', e.target.value)} placeholder="Preferences, VIP notes…" />
            </Field>
          </div>
        )}
      </Sheet>

      <QuoteConnectSheet quote={sendQuote} onClose={() => setSendQuote(null)} />
      <QuoteTimelineSheet quote={timeline} onClose={() => setTimeline(null)} />
      <Confirm open={!!ask} title={ask?.title ?? ''} body={ask?.body} confirmLabel={ask?.confirm ?? 'Confirm'} danger={ask?.danger} onClose={() => setAsk(null)} onConfirm={() => { ask?.run(); setAsk(null) }} />
    </div>
  )
}

function kindLabel(kind: string, channel: string) {
  if (kind === 'contact') return channel || 'Contact'
  return { note: 'Note', offer: 'Offer sent' }[kind] ?? 'Update'
}

function Metric({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{label}</p>
      <p className="mt-1 text-[18px] font-semibold tracking-[-0.03em]" style={tone ? { color: tone } : undefined}>{value}</p>
      {hint && <p className="mt-0.5 truncate text-[12px] text-muted">{hint}</p>}
    </div>
  )
}

function Stamp({ at, by }: { at: string; by?: string }) {
  const d = new Date(at)
  if (!at || Number.isNaN(d.getTime())) return null
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const today = new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const label = day === start ? 'Today' : day === start - 86_400_000 ? 'Yesterday' : fmtDate(at)
  return (
    <time dateTime={at} className="flex shrink-0 flex-col items-end gap-0.5 text-right">
      <span className="text-[12px] font-semibold tabular-nums tracking-[-0.01em] text-ink">{label}</span>
      <span className="inline-flex items-center gap-1 text-[11.5px] font-medium tabular-nums text-muted"><Clock size={11} />{fmtTime(at)}</span>
      {by ? <span className="max-w-36 truncate text-[11px] text-muted">{by}</span> : null}
    </time>
  )
}

function Log({ rows, empty, render, onRemove, canRemove }: { rows: Rec[]; empty: string; render: (row: Rec) => ReactNode; onRemove?: (row: Rec) => void; canRemove?: (row: Rec) => boolean }) {
  if (!rows.length) return <p className="text-[13px] text-muted">{empty}</p>
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) => (
        <li key={String(row.rowKey ?? row.id)} className="flex items-start gap-3 rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)]">
          <div className="min-w-0 flex-1">{render(row)}</div>
          <Stamp at={String(row.createdAt ?? '')} by={String(row.by ?? '') || undefined} />
          {onRemove && (canRemove?.(row) ?? true) && (
            <button type="button" aria-label="Remove" onClick={() => onRemove(row)} className="grid size-7 shrink-0 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
              <Trash2 size={14} />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
