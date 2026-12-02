import { AlertTriangle, ArrowRightLeft, BellRing, CarFront, Flower2, CheckCircle2, Clock, FileText, Inbox, Link2, MapPinned, Menu, Newspaper, PanelBottom, Plus, PoundSterling, ShoppingCart, Smartphone, Tag, TicketPercent, TrendingUp, Users, Share2, Handshake, Globe } from 'lucide-react'
import type { Rec } from './types'
import type { Api, FieldDef, Resource } from './engine/ResourcePage'
import type { FormDef } from './engine/FormPage'
import { ACTIVITY_OUTCOMES, ACTIVITY_TYPES, LEAD_CHANNELS, LEAD_STAGES, OPPORTUNITY_STAGES, assigneeForNewLead, connectorLabel, duplicateLead, leadJourneyErrors, leadNow, leadSettings, leadSourceNames, leadStageColor, lostIssue, nextLeadRef, normalizeLeadJourney, openLead, qualificationIssue, staffNames } from './leads'
import { LeadForm } from './pages/LeadForm'
import { brandError } from './brandChoice'
import { Button, Chip, fmtDate, money } from './ui'
import { openQuoteWizard, quotationDraft } from './pages/QuoteWizardPage'
import { QUOTE_STATUSES, isOpenQuote, nextQuoteRef, quoteStatusColor } from './quotes'
import { acceptQuote } from './quoteApi'
import { contentStatusColor } from './cmsApi'
import { openPageBuilder } from './cms/builder/open'
import { OperatorDocumentsPanel } from './operators/OperatorDocuments'
import { createAccount, createAffiliate, updateAffiliate } from './commercialApi'
import { OPERATORS } from './operators'

// Page configs for the list-style admin screens. Each one is a working list with search,
// status tabs, add/edit/delete and CSV export; row actions cover the page-specific steps.

const blue = 'var(--sys-blue)'
const green = 'var(--sys-green)'
const orange = 'var(--sys-orange)'
const red = 'var(--sys-red)'
const gray = 'var(--sys-gray)'
const purple = 'var(--sys-purple)'

const teal = 'var(--sys-teal)'
const mono = (v: unknown) => <span className="font-mono text-[11.5px]">{String(v ?? '')}</span>
const tierLabel = (v: string) => ({ ANY_CAR: 'Any Car', TRANSFER: 'Transfer', CHAUFFEUR: 'Chauffeur' }[v] ?? (v || '—'))
const dot = ' · '

const nowIso = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
const person: FieldDef[] = [
  { key: 'name', label: 'Name', required: true },
  { key: 'email', label: 'Email', type: 'email', required: true },
  { key: 'phone', label: 'Phone', type: 'tel' },
]
const trip: FieldDef[] = [
  { key: 'pickup', label: 'Pickup', required: true, full: true },
  { key: 'dropoff', label: 'Drop-off', required: true, full: true },
  { key: 'pickupAt', label: 'Pickup date & time', type: 'datetime', required: true },
  { key: 'vehicle', label: 'Vehicle', type: 'class' },
]
const set = (api: Api, r: Rec, patch: Partial<Rec>, msg: string) => api.save({ ...r, ...patch } as Rec, msg)
/** Append one line to a quotation's timeline. An empty message keeps the toast to the action that caused it. */
const logQuote = (api: Api, quote: Rec, title: string, status: unknown, detail = '') => {
  api.actions.saveRecord('quotationEvents', { id: 0, quoteRef: quote.ref, at: nowIso(), title, detail, status: String(status ?? quote.status ?? '') }, '')
}
/** Append one line to a lead's timeline. */
const logLead = (api: Api, leadRef: unknown, title: string, stage: string, detail = '') => {
  if (!leadRef) return
  api.actions.saveRecord('leadEvents', { id: 0, leadRef: String(leadRef), at: leadNow(), title, detail, stage }, '')
}
const toBooking = (api: Api, r: Rec, price: number) =>
  api.actions.convertToBooking({ name: String(r.name), email: String(r.email), phone: String(r.phone ?? ''), pickup: String(r.pickup), dropoff: String(r.dropoff), pickupAt: String(r.pickupAt), classId: String(r.vehicle || 'saloon'), fare: price, passengers: Number(r.passengers) || 1, notes: String(r.notes ?? '') })

export const leadFields: FieldDef[] = [
  { key: 'name', label: 'Name', required: true },
  { key: 'email', label: 'Email', type: 'email', required: true },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'company', label: 'Company' },
  { key: 'source', label: 'Source', type: 'select', sources: true, required: true },
  { key: 'owner', label: 'Owner', type: 'select', staff: true },
  { key: 'stage', label: 'Stage', type: 'select', options: [...LEAD_STAGES] },
  { key: 'value', label: 'Estimated value (£)', type: 'money' },
  { key: 'pickup', label: 'Pickup', full: true },
  { key: 'dropoff', label: 'Drop-off', full: true },
  { key: 'pickupAt', label: 'Pickup date & time', type: 'datetime' },
  { key: 'vehicle', label: 'Vehicle', type: 'class' },
  { key: 'notes', label: 'Notes', type: 'textarea', full: true },
]

const counter = (label: string, value: number, color: string, icon: React.ReactNode, note?: string) => ({ label, value, color, icon, note })
const enquiryStats = (newKey: string, doneKey: string) => (rows: Rec[]) => [
  counter('Total', rows.length, blue, <Inbox size={13} />, 'All time'),
  counter('New', rows.filter((r) => r.status === newKey).length, orange, <BellRing size={13} />, 'Waiting for a reply'),
  counter(doneKey, rows.filter((r) => r.status === doneKey).length, green, <CheckCircle2 size={13} />),
  counter('Last 24 hours', rows.filter((r) => Date.now() - new Date(String(r.receivedAt ?? r.abandonedAt)).getTime() < 86_400_000).length, purple, <Clock size={13} />),
]

export const resources: Record<string, Resource> = {
  'enquiry/checkout': {
    coll: 'checkout',
    title: 'Checkout enquiries',
    singular: 'Checkout enquiry',
    caption: 'Customers who reached checkout but the booking didn’t complete',
    search: ['ref', 'name', 'email', 'phone', 'pickup', 'dropoff'],
    sortKey: 'receivedAt',
    add: false,
    ref: { key: 'ref', prefix: 'CHK-', start: 4810 },
    status: { key: 'status', colors: { New: orange, Contacted: blue, Converted: green, Lost: gray } },
    stats: enquiryStats('New', 'Converted'),
    columns: [
      { key: 'ref', label: 'Ref', kind: 'strong' },
      { key: 'name', label: 'Customer', sub: 'email' },
      { key: 'pickup', label: 'Journey', kind: 'journey' },
      { key: 'pickupAt', label: 'Pickup', kind: 'datetime' },
      { key: 'vehicle', label: 'Vehicle', kind: 'class' },
      { key: 'amount', label: 'Amount', kind: 'money' },
      { key: 'step', label: 'Reason' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [...person, ...trip, { key: 'amount', label: 'Amount', type: 'money' }, { key: 'step', label: 'Reason', type: 'select', options: ['Payment failed', 'Card declined', '3-D Secure abandoned', 'Awaiting call-back'] }, { key: 'status', label: 'Status', type: 'select', options: ['New', 'Contacted', 'Converted', 'Lost'] }, { key: 'notes', label: 'Notes', type: 'textarea' }],
    actions: [
      { label: 'Mark contacted', when: (r) => r.status === 'New', run: (r, api) => set(api, r, { status: 'Contacted' }, 'Marked contacted') },
      { label: 'Create booking', when: (r) => r.status !== 'Converted', run: (r, api) => { const ref = toBooking(api, r, Number(r.amount)); set(api, r, { status: 'Converted', notes: `Booked as ${ref}` }, '') } },
    ],
  },
  'enquiry/quote': {
    coll: 'quote',
    title: 'Quote enquiries',
    singular: 'Quote enquiry',
    caption: 'Price requests from the website quote form',
    search: ['ref', 'name', 'email', 'pickup', 'dropoff', 'service'],
    sortKey: 'receivedAt',
    ref: { key: 'ref', prefix: 'QE-', start: 3320 },
    defaults: () => ({ status: 'New', receivedAt: nowIso(), service: 'Airport transfer', passengers: 1, luggage: 1 }),
    status: { key: 'status', colors: { New: orange, Quoted: blue, Converted: green, Closed: gray } },
    stats: enquiryStats('New', 'Converted'),
    columns: [
      { key: 'ref', label: 'Ref', kind: 'strong' },
      { key: 'name', label: 'Customer', sub: 'email' },
      { key: 'service', label: 'Service' },
      { key: 'pickup', label: 'Journey', kind: 'journey' },
      { key: 'pickupAt', label: 'Date', kind: 'datetime' },
      { key: 'passengers', label: 'Pax' },
      { key: 'receivedAt', label: 'Received', kind: 'datetime' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [...person, { key: 'service', label: 'Service', type: 'select', options: ['Airport transfer', 'Point to point', 'Hourly', 'Wedding', 'Corporate event'] }, ...trip, { key: 'passengers', label: 'Passengers', type: 'number' }, { key: 'luggage', label: 'Luggage', type: 'number' }, { key: 'status', label: 'Status', type: 'select', options: ['New', 'Quoted', 'Converted', 'Closed'] }, { key: 'notes', label: 'Notes', type: 'textarea' }],
    actions: [
      {
        label: 'Send quotation',
        when: (r) => r.status === 'New',
        run: (r, api) => {
          const list = api.data.records.quotations ?? []
          api.actions.saveRecord('quotations', { id: 0, ref: nextQuoteRef(list), name: r.name, email: r.email, phone: r.phone, pickup: r.pickup, dropoff: r.dropoff, pickupAt: r.pickupAt, vehicle: r.vehicle || 'saloon', passengers: r.passengers, price: 0, validUntil: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10), status: 'Draft', paymentStatus: 'Unpaid', operator: 'Unassigned', createdAt: nowIso(), notes: `From ${r.ref}` }, '')
          set(api, r, { status: 'Quoted' }, 'Draft quotation created — set the price under All Quotations')
        },
      },
      { label: 'Close', when: (r) => r.status !== 'Closed' && r.status !== 'Converted', run: (r, api) => set(api, r, { status: 'Closed' }, 'Enquiry closed') },
    ],
  },
  'enquiry/contact': {
    coll: 'contact',
    title: 'Contact enquiries',
    singular: 'Contact enquiry',
    caption: 'Messages from the Contact Us page',
    search: ['name', 'email', 'subject', 'message'],
    sortKey: 'receivedAt',
    add: false,
    status: { key: 'status', colors: { New: orange, Replied: blue, Closed: gray } },
    stats: enquiryStats('New', 'Replied'),
    columns: [
      { key: 'name', label: 'From', sub: 'email' },
      { key: 'subject', label: 'Subject', kind: 'strong', sub: 'message' },
      { key: 'phone', label: 'Phone' },
      { key: 'receivedAt', label: 'Received', kind: 'datetime' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [...person, { key: 'subject', label: 'Subject' }, { key: 'message', label: 'Message', type: 'textarea' }, { key: 'reply', label: 'Reply', type: 'textarea', hint: 'Saved with the enquiry and marked as replied' }, { key: 'status', label: 'Status', type: 'select', options: ['New', 'Replied', 'Closed'] }],
    actions: [
      { label: 'Mark replied', when: (r) => r.status === 'New', run: (r, api) => set(api, r, { status: 'Replied' }, 'Marked replied') },
      { label: 'Close', when: (r) => r.status !== 'Closed', run: (r, api) => set(api, r, { status: 'Closed' }, 'Enquiry closed') },
    ],
  },
  'enquiry/carrier': {
    coll: 'carrier',
    title: 'Become a carrier enquiries',
    singular: 'Carrier enquiry',
    caption: 'Operators and drivers applying to work with us',
    search: ['name', 'company', 'email', 'city'],
    sortKey: 'receivedAt',
    add: false,
    status: { key: 'status', colors: { New: orange, 'Under review': blue, Approved: green, Rejected: red } },
    stats: enquiryStats('New', 'Approved'),
    columns: [
      { key: 'company', label: 'Company', kind: 'strong', sub: 'name' },
      { key: 'email', label: 'Email', sub: 'phone' },
      { key: 'city', label: 'City' },
      { key: 'fleetSize', label: 'Fleet' },
      { key: 'vehicles', label: 'Vehicles' },
      { key: 'operatorLicence', label: 'Operator licence' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [{ key: 'company', label: 'Company', required: true }, ...person, { key: 'city', label: 'City' }, { key: 'fleetSize', label: 'Fleet size', type: 'number' }, { key: 'vehicles', label: 'Vehicles', full: true }, { key: 'operatorLicence', label: 'Operator licence' }, { key: 'status', label: 'Status', type: 'select', options: ['New', 'Under review', 'Approved', 'Rejected'] }],
    actions: [
      { label: 'Review', when: (r) => r.status === 'New', run: (r, api) => set(api, r, { status: 'Under review' }, 'Moved to review') },
      { label: 'Approve', when: (r) => r.status === 'Under review', run: (r, api) => set(api, r, { status: 'Approved' }, 'Carrier approved') },
      { label: 'Reject', danger: true, when: (r) => r.status === 'New' || r.status === 'Under review', run: (r, api) => set(api, r, { status: 'Rejected' }, 'Carrier rejected') },
    ],
  },
  'enquiry/business': {
    coll: 'business',
    title: 'Business enquiries',
    singular: 'Business enquiry',
    caption: 'Companies asking about corporate accounts',
    search: ['company', 'contact', 'email', 'industry'],
    sortKey: 'receivedAt',
    add: false,
    status: { key: 'status', colors: { New: orange, Contacted: blue, 'Account opened': green, Closed: gray } },
    stats: enquiryStats('New', 'Account opened'),
    columns: [
      { key: 'company', label: 'Company', kind: 'strong', sub: 'industry' },
      { key: 'contact', label: 'Contact', sub: 'email' },
      { key: 'monthlyTrips', label: 'Trips / month' },
      { key: 'message', label: 'Message' },
      { key: 'receivedAt', label: 'Received', kind: 'datetime' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [{ key: 'company', label: 'Company', required: true }, { key: 'contact', label: 'Contact', required: true }, { key: 'email', label: 'Email', type: 'email', required: true }, { key: 'phone', label: 'Phone', type: 'tel' }, { key: 'industry', label: 'Industry' }, { key: 'monthlyTrips', label: 'Trips per month', type: 'number' }, { key: 'message', label: 'Message', type: 'textarea' }, { key: 'status', label: 'Status', type: 'select', options: ['New', 'Contacted', 'Account opened', 'Closed'] }],
    actions: [
      {
        label: 'Open account',
        when: (r) => r.status !== 'Account opened' && r.status !== 'Closed',
        run: (r, api) => {
          api.actions.saveAccount({ id: 0, company: String(r.company), contact: String(r.contact), email: String(r.email), phone: String(r.phone ?? ''), creditLimit: 5000, terms: 30, status: 'Active' })
          set(api, r, { status: 'Account opened' }, '')
        },
      },
      { label: 'Mark contacted', when: (r) => r.status === 'New', run: (r, api) => set(api, r, { status: 'Contacted' }, 'Marked contacted') },
    ],
  },
  'enquiry/chat-ai': {
    coll: 'chatAi',
    title: 'Booking chat AI enquiries',
    singular: 'Chat enquiry',
    caption: 'Conversations captured by the booking assistant on the website',
    search: ['name', 'email', 'summary', 'pickup', 'dropoff', 'intent'],
    sortKey: 'receivedAt',
    add: false,
    status: { key: 'status', colors: { New: orange, 'Followed up': blue, Converted: green, Closed: gray } },
    stats: enquiryStats('New', 'Converted'),
    columns: [
      { key: 'name', label: 'Visitor', sub: 'email' },
      { key: 'intent', label: 'Intent', kind: 'strong', sub: 'summary' },
      { key: 'pickup', label: 'Journey', kind: 'journey' },
      { key: 'quotedPrice', label: 'AI quote', kind: 'money' },
      { key: 'receivedAt', label: 'Chat time', kind: 'datetime' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [...person, { key: 'intent', label: 'Intent' }, { key: 'summary', label: 'Conversation summary', type: 'textarea' }, { key: 'pickup', label: 'Pickup', full: true }, { key: 'dropoff', label: 'Drop-off', full: true }, { key: 'pickupAt', label: 'Pickup date & time', type: 'datetime' }, { key: 'passengers', label: 'Passengers', type: 'number' }, { key: 'quotedPrice', label: 'Quoted price', type: 'money' }, { key: 'status', label: 'Status', type: 'select', options: ['New', 'Followed up', 'Converted', 'Closed'] }],
    actions: [
      { label: 'Follow up', when: (r) => r.status === 'New', run: (r, api) => set(api, r, { status: 'Followed up' }, 'Marked followed up') },
      { label: 'Create booking', when: (r) => r.status !== 'Converted' && r.status !== 'Closed', run: (r, api) => { toBooking(api, r, Number(r.quotedPrice)); set(api, r, { status: 'Converted' }, '') } },
    ],
  },
  'enquiry/abandon-cart': {
    coll: 'abandon',
    title: 'Abandoned carts',
    singular: 'Abandoned cart',
    caption: 'Bookings started online and left before payment',
    search: ['name', 'email', 'pickup', 'dropoff'],
    sortKey: 'abandonedAt',
    add: false,
    status: { key: 'status', colors: { 'Not contacted': orange, 'Email sent': blue, Recovered: green, Lost: gray } },
    stats: (rows) => [
      counter('Abandoned', rows.length, blue, <ShoppingCart size={13} />, 'All carts'),
      counter('Not contacted', rows.filter((r) => r.status === 'Not contacted').length, orange, <BellRing size={13} />),
      counter('Recovered', rows.filter((r) => r.status === 'Recovered').length, green, <CheckCircle2 size={13} />),
      { ...counter('Value left', rows.filter((r) => r.status !== 'Recovered').reduce((t, r) => t + Number(r.amount), 0), red, <PoundSterling size={13} />, 'Not yet recovered'), format: (n: number) => `£${Math.round(n).toLocaleString('en-GB')}` },
    ],
    columns: [
      { key: 'name', label: 'Customer', sub: 'email' },
      { key: 'pickup', label: 'Journey', kind: 'journey' },
      { key: 'pickupAt', label: 'Pickup', kind: 'datetime' },
      { key: 'vehicle', label: 'Vehicle', kind: 'class' },
      { key: 'amount', label: 'Cart value', kind: 'money' },
      { key: 'step', label: 'Left at' },
      { key: 'abandonedAt', label: 'Abandoned', kind: 'datetime' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [...person, ...trip, { key: 'amount', label: 'Cart value', type: 'money' }, { key: 'step', label: 'Left at', type: 'select', options: ['Vehicle selection', 'Passenger details', 'Payment'] }, { key: 'status', label: 'Status', type: 'select', options: ['Not contacted', 'Email sent', 'Recovered', 'Lost'] }],
    actions: [
      { label: 'Send recovery email', when: (r) => r.status === 'Not contacted', run: (r, api) => set(api, r, { status: 'Email sent' }, `Recovery email sent to ${r.email}`) },
      { label: 'Recover booking', when: (r) => r.status === 'Email sent' || r.status === 'Not contacted', run: (r, api) => { toBooking(api, r, Number(r.amount)); set(api, r, { status: 'Recovered' }, '') } },
    ],
  },

  'quotations/all': {
    coll: 'quotations',
    title: 'All quotations',
    singular: 'Quotation',
    caption: 'All, draft, sent, negotiating, accepted, declined, expired and converted',
    search: ['ref', 'name', 'email', 'pickup', 'dropoff'],
    sortKey: 'createdAt',
    quoteFilters: true,
    actionsMenu: true,
    add: false,
    editWith: (r) => openQuoteWizard(quotationDraft(r)),
    header: () => (
      <Button onClick={() => openQuoteWizard(null)}>
        <Plus size={15} /> <span className="hidden sm:inline">New quotation</span>
      </Button>
    ),
    ref: { key: 'ref', prefix: 'QT-2026', start: 40 },
    defaults: () => ({ status: 'Draft', createdAt: nowIso(), vehicle: 'saloon', passengers: 1, validUntil: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10) }),
    status: { key: 'status', colors: quoteStatusColor },
    stats: (rows) => [
      counter('Quotations', rows.length, blue, <FileText size={13} />),
      counter('Awaiting reply', rows.filter((r) => r.status === 'Sent').length, orange, <Clock size={13} />),
      counter('Negotiating', rows.filter((r) => r.status === 'Negotiating').length, purple, <Handshake size={13} />, rows.some((r) => r.approval === 'Pending') ? `${rows.filter((r) => r.approval === 'Pending').length} waiting for approval` : undefined),
      counter('Accepted', rows.filter((r) => r.status === 'Accepted' || r.status === 'Converted').length, green, <CheckCircle2 size={13} />),
      { ...counter('Open value', rows.filter((r) => isOpenQuote(r)).reduce((t, r) => t + Number(r.price), 0), purple, <PoundSterling size={13} />, 'Sent and negotiating'), format: (n: number) => `£${Math.round(n).toLocaleString('en-GB')}` },
    ],
    columns: [
      { key: 'ref', label: 'Quote', kind: 'strong' },
      { key: 'version', label: 'Version', render: (r) => `v${Number(r.version) || 1}` },
      { key: 'name', label: 'Customer', sub: 'email' },
      { key: 'pickup', label: 'Journey', kind: 'journey' },
      { key: 'pickupAt', label: 'Travel date', kind: 'datetime' },
      { key: 'vehicle', label: 'Vehicle', kind: 'class' },
      { key: 'price', label: 'Price', kind: 'money' },
      { key: 'validUntil', label: 'Valid until', kind: 'date' },
      { key: 'status', label: 'Status', kind: 'status' },
      { key: 'handover', label: 'Handover', render: (r) => (r.handover ? <Chip color={r.handover === 'Operationally ready' ? 'var(--sys-green)' : 'var(--sys-orange)'}>{String(r.handover)}</Chip> : <span className="text-muted">—</span>) },
    ],
    fields: [...person, ...trip, { key: 'passengers', label: 'Passengers', type: 'number' }, { key: 'price', label: 'Price (£)', type: 'money', required: true }, { key: 'validUntil', label: 'Valid until', type: 'date' }, { key: 'status', label: 'Status', type: 'select', options: [...QUOTE_STATUSES], hint: 'Negotiate, accept and decline from the Actions menu' }, { key: 'paymentStatus', label: 'Payment status', type: 'select', options: ['Unpaid', 'Paid', 'Refunded'] }, { key: 'operator', label: 'Assigned operator', type: 'select', options: ['Unassigned', ...OPERATORS.map((o) => o.name)] }, { key: 'notes', label: 'Notes', type: 'textarea' }],
    timeline: true,
    timelineKind: 'quote',
    onSave: (rec, api, isNew) => {
      const prev = isNew ? undefined : (api.data.records.quotations ?? []).find((r) => r.id === rec.id)
      api.save({ ...rec, version: Number(rec.version) || Number(prev?.version) || 1 }, isNew ? 'Quotation added' : 'Quotation updated')
      if (prev && String(prev.status) !== String(rec.status)) logQuote(api, rec, `Status set to ${rec.status}`, rec.status, `Was ${prev.status}`)
    },
    actions: [
      { label: 'Contact', when: (r) => r.status !== 'Converted', intent: 'connect' },
      {
        label: 'Edit',
        when: (r) => r.status !== 'Converted',
        run: (r) => openQuoteWizard(quotationDraft(r)),
      },
      { label: 'Send to customer', when: (r) => r.status === 'Draft' && Number(r.price) > 0, run: (r, api) => { set(api, r, { status: 'Sent' }, `Quotation emailed to ${r.email}`); logQuote(api, r, 'Proposal sent', 'Sent', String(r.email ?? '')) } },
      { label: 'Negotiate', when: (r) => r.status !== 'Draft' && r.status !== 'Converted', intent: 'negotiate' },
      {
        label: 'Mark accepted',
        when: (r) => isOpenQuote(r) && r.approval !== 'Pending',
        run: (r, api) => {
          void acceptQuote(Number(r.id))
            .then(() => api.actions.reloadQuotes())
            .then(() => api.notify(`${String(r.ref)} accepted at ${money(Number(r.price) || 0)}`))
            .catch((e: unknown) => api.notify(e instanceof Error ? e.message : 'Couldn’t mark it accepted', 'error'))
        },
      },
      { label: 'Convert to booking', when: (r) => r.status === 'Accepted', run: (r, api) => {
        const fare = Number(r.agreedPrice) || Number(r.price)
        void api.actions.convertAcceptedQuote(Number(r.id), { name: String(r.name), email: String(r.email), phone: String(r.phone ?? ''), pickup: String(r.pickup), dropoff: String(r.dropoff), pickupAt: String(r.pickupAt), classId: String(r.vehicle || 'saloon'), fare, passengers: Number(r.passengers) || 1, notes: String(r.notes ?? '') })
          .then((ref) => logQuote(api, r, 'Commercially confirmed', 'Converted', `${ref} · ${money(fare)}`))
          .catch((error: unknown) => api.notify(error instanceof Error ? error.message : 'Couldn’t create the booking', 'error'))
      } },
      { label: 'Mark declined', danger: true, when: (r) => isOpenQuote(r), intent: 'negotiate' },
      { label: 'Delete', danger: true, intent: 'delete' },
    ],
  },

  'jobs/list': {
    coll: 'jobs',
    title: 'Jobs',
    singular: 'Job',
    caption: 'Vacancies shown on the careers page',
    search: ['title', 'department', 'location'],
    sortKey: 'posted',
    addLabel: 'Post a job',
    defaults: () => ({ status: 'Draft', posted: new Date().toISOString().slice(0, 10), type: 'Full-time' }),
    status: { key: 'status', colors: { Open: green, Draft: gray, Closed: red } },
    columns: [
      { key: 'title', label: 'Job title', kind: 'strong', sub: 'department' },
      { key: 'location', label: 'Location' },
      { key: 'type', label: 'Type' },
      { key: 'salary', label: 'Pay' },
      { key: 'posted', label: 'Posted', kind: 'date' },
      { key: 'closing', label: 'Closes', kind: 'date' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [{ key: 'title', label: 'Job title', required: true, full: true }, { key: 'department', label: 'Department', type: 'select', options: ['Chauffeurs', 'Operations', 'Customer service', 'Fleet', 'Sales', 'Finance'] }, { key: 'location', label: 'Location' }, { key: 'type', label: 'Type', type: 'select', options: ['Full-time', 'Part-time', 'Self-employed', 'Contract'] }, { key: 'salary', label: 'Pay' }, { key: 'posted', label: 'Posted', type: 'date' }, { key: 'closing', label: 'Closing date', type: 'date' }, { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Draft', 'Closed'] }, { key: 'description', label: 'Description', type: 'textarea' }],
    actions: [
      { label: 'Publish', when: (r) => r.status === 'Draft', run: (r, api) => set(api, r, { status: 'Open' }, 'Job published') },
      { label: 'Close', when: (r) => r.status === 'Open', run: (r, api) => set(api, r, { status: 'Closed' }, 'Job closed') },
    ],
  },
  'jobs/applications': {
    coll: 'applications',
    title: 'Job applications',
    singular: 'Application',
    search: ['name', 'email', 'job'],
    sortKey: 'appliedAt',
    defaults: () => ({ status: 'New', appliedAt: nowIso(), pcoLicence: false }),
    status: { key: 'status', colors: { New: orange, Shortlisted: blue, Interview: purple, Hired: green, Rejected: red } },
    columns: [
      { key: 'name', label: 'Applicant', kind: 'strong', sub: 'email' },
      { key: 'job', label: 'Applied for' },
      { key: 'experience', label: 'Experience', render: (r) => `${r.experience} yrs` },
      { key: 'pcoLicence', label: 'PCO licence', kind: 'bool' },
      { key: 'appliedAt', label: 'Applied', kind: 'datetime' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [...person, { key: 'job', label: 'Job', required: true }, { key: 'experience', label: 'Years of experience', type: 'number' }, { key: 'status', label: 'Status', type: 'select', options: ['New', 'Shortlisted', 'Interview', 'Hired', 'Rejected'] }, { key: 'pcoLicence', label: 'Holds a PCO licence', type: 'boolean' }, { key: 'notes', label: 'Notes', type: 'textarea' }],
    actions: [
      { label: 'Shortlist', when: (r) => r.status === 'New', run: (r, api) => set(api, r, { status: 'Shortlisted' }, 'Shortlisted') },
      { label: 'Invite to interview', when: (r) => r.status === 'Shortlisted', run: (r, api) => set(api, r, { status: 'Interview' }, `Interview invite sent to ${r.email}`) },
      { label: 'Hire', when: (r) => r.status === 'Interview', run: (r, api) => set(api, r, { status: 'Hired' }, 'Marked hired') },
      { label: 'Reject', danger: true, when: (r) => !['Hired', 'Rejected'].includes(String(r.status)), run: (r, api) => set(api, r, { status: 'Rejected' }, 'Application rejected') },
    ],
  },

  'operators/all': {
    coll: 'operators',
    title: 'All operators',
    singular: 'Operator',
    caption: 'Companies that supply vehicles for a quotation or a job',
    search: ['name', 'contact', 'email', 'city', 'coverage'],
    sortKey: 'name',
    add: false,
    header: () => (
      <Button onClick={() => { window.location.hash = '/operators/onboard' }}>
        <Plus size={15} /> Onboard
      </Button>
    ),
    defaults: () => ({ status: 'Active', kind: 'Partner', factor: 100, city: 'London' }),
    status: { key: 'status', colors: { Active: green, Paused: orange, Pending: blue } },
    stats: (rows) => [
      counter('Operators', rows.length, orange, <Handshake size={13} />, `${rows.filter((r) => r.kind === 'Partner').length} partners`),
      counter('Active', rows.filter((r) => r.status === 'Active').length, green, <CheckCircle2 size={13} />),
      counter('Own fleet', rows.filter((r) => r.kind === 'Own fleet').length, blue, <CarFront size={13} />),
    ],
    columns: [
      { key: 'name', label: 'Operator', kind: 'strong', sub: 'kind' },
      { key: 'contact', label: 'Contact', sub: 'email' },
      { key: 'city', label: 'Base' },
      { key: 'coverage', label: 'Coverage' },
      { key: 'factor', label: 'Rate', render: (r) => `${Number(r.factor) || 100}% of card` },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [
      { key: 'name', label: 'Company', required: true },
      { key: 'kind', label: 'Kind', type: 'select', options: ['Partner', 'Own fleet'] },
      { key: 'contact', label: 'Contact', required: true },
      { key: 'email', label: 'Email', type: 'email', required: true },
      { key: 'phone', label: 'Phone', type: 'tel' },
      { key: 'city', label: 'Base city' },
      { key: 'coverage', label: 'Coverage', full: true },
      { key: 'vehicles', label: 'Vehicles they cover', full: true },
      { key: 'factor', label: 'Rate (% of our card)', type: 'number', required: true, hint: '86 means 14% under the fleet price' },
      { key: 'licence', label: 'Operator licence' },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Paused', 'Pending'] },
    ],
    // Insurance, licence, certification and contract files, and contract signing
    preview: (d) => (typeof d.apiId === 'string' ? <OperatorDocumentsPanel operatorId={d.apiId} signer={{ name: String(d.contact ?? ''), email: String(d.email ?? '') }} /> : null),
    actions: [
      { label: 'Pause', when: (r) => r.status === 'Active', run: (r, api) => set(api, r, { status: 'Paused' }, `${r.name} paused`) },
      { label: 'Activate', when: (r) => r.status !== 'Active', run: (r, api) => set(api, r, { status: 'Active' }, `${r.name} active`) },
    ],
  },
  'operators/vehicles': {
    coll: 'operatorVehicles',
    title: 'Operator vehicles',
    singular: 'Vehicle',
    caption: 'The cars an operator can send on a job',
    search: ['operator', 'registration', 'make'],
    sortKey: 'operator',
    addLabel: 'Add vehicle',
    defaults: () => ({ status: 'Available', vehicle: 'saloon', seats: 3 }),
    status: { key: 'status', colors: { Available: green, 'On job': blue, 'Off road': red } },
    columns: [
      { key: 'registration', label: 'Registration', kind: 'strong', sub: 'make' },
      { key: 'operator', label: 'Operator' },
      { key: 'vehicle', label: 'Class', kind: 'class' },
      { key: 'seats', label: 'Seats' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [
      { key: 'operator', label: 'Operator', type: 'select', options: OPERATORS.map((o) => o.name), required: true },
      { key: 'registration', label: 'Registration', required: true },
      { key: 'make', label: 'Make and model', required: true },
      { key: 'vehicle', label: 'Class', type: 'select', options: ['saloon', 'executive', 'mpv', 'luxury', 'minibus'] },
      { key: 'seats', label: 'Seats', type: 'number' },
      { key: 'status', label: 'Status', type: 'select', options: ['Available', 'On job', 'Off road'] },
    ],
    actions: [
      { label: 'Mark available', when: (r) => r.status !== 'Available', run: (r, api) => set(api, r, { status: 'Available' }, `${r.registration} available`) },
      { label: 'Take off road', danger: true, when: (r) => r.status !== 'Off road', run: (r, api) => set(api, r, { status: 'Off road' }, `${r.registration} off road`) },
    ],
  },
  'operators/compliance': {
    coll: 'operatorCompliance',
    title: 'Operator compliance',
    singular: 'Document',
    caption: 'Operator licence and insurance, with anything due soon',
    search: ['operator', 'document', 'reference'],
    sortKey: 'expires',
    addLabel: 'Add document',
    defaults: () => ({ status: 'Valid', document: 'Operator licence' }),
    status: { key: 'status', colors: { Valid: green, Expiring: orange, Expired: red } },
    stats: (rows) => [
      counter('Documents', rows.length, blue, <FileText size={13} />),
      counter('Expiring', rows.filter((r) => r.status === 'Expiring').length, orange, <Clock size={13} />),
      counter('Expired', rows.filter((r) => r.status === 'Expired').length, red, <AlertTriangle size={13} />),
    ],
    columns: [
      { key: 'operator', label: 'Operator', kind: 'strong' },
      { key: 'document', label: 'Document' },
      { key: 'reference', label: 'Reference' },
      { key: 'expires', label: 'Expires', kind: 'date' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [
      { key: 'operator', label: 'Operator', type: 'select', options: OPERATORS.map((o) => o.name), required: true },
      { key: 'document', label: 'Document', type: 'select', options: ['Operator licence', 'Insurance', 'Public liability'] },
      { key: 'reference', label: 'Reference', required: true },
      { key: 'expires', label: 'Expires', type: 'date', required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['Valid', 'Expiring', 'Expired'] },
    ],
    actions: [{ label: 'Mark renewed', when: (r) => r.status !== 'Valid', run: (r, api) => set(api, r, { status: 'Valid' }, `${r.document} renewed`) }],
  },
  'operators/assignments': {
    coll: 'operatorJobs',
    title: 'Operator assignments',
    singular: 'Assignment',
    caption: 'Jobs offered to a partner, and whether they accepted',
    search: ['ref', 'operator', 'pickup', 'dropoff'],
    sortKey: 'pickupAt',
    addLabel: 'Offer a job',
    defaults: () => ({ status: 'Offered', vehicle: 'saloon', fare: 0, pickupAt: nowIso() }),
    status: { key: 'status', colors: { Offered: orange, Accepted: green, Declined: red, Completed: purple } },
    columns: [
      { key: 'ref', label: 'Job', kind: 'strong' },
      { key: 'operator', label: 'Operator' },
      { key: 'pickup', label: 'Journey', kind: 'journey' },
      { key: 'pickupAt', label: 'Pickup', kind: 'datetime' },
      { key: 'vehicle', label: 'Vehicle', kind: 'class' },
      { key: 'fare', label: 'Fare', kind: 'money' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [
      { key: 'ref', label: 'Job ref', required: true },
      { key: 'operator', label: 'Operator', type: 'select', options: OPERATORS.map((o) => o.name), required: true },
      { key: 'pickup', label: 'Pickup', required: true, full: true },
      { key: 'dropoff', label: 'Drop-off', required: true, full: true },
      { key: 'pickupAt', label: 'Pickup', type: 'datetime' },
      { key: 'vehicle', label: 'Vehicle', type: 'select', options: ['saloon', 'executive', 'mpv', 'luxury', 'minibus'] },
      { key: 'fare', label: 'Operator fare (£)', type: 'money', required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['Offered', 'Accepted', 'Declined', 'Completed'] },
    ],
    actions: [
      { label: 'Accept', when: (r) => r.status === 'Offered', run: (r, api) => set(api, r, { status: 'Accepted' }, `${r.operator} accepted ${r.ref}`) },
      { label: 'Decline', danger: true, when: (r) => r.status === 'Offered', run: (r, api) => set(api, r, { status: 'Declined' }, `${r.operator} declined ${r.ref}`) },
      { label: 'Complete', when: (r) => r.status === 'Accepted', run: (r, api) => set(api, r, { status: 'Completed' }, `${r.ref} completed`) },
    ],
  },
  'operators/settlements': {
    coll: 'operatorSettlements',
    title: 'Settlements',
    singular: 'Settlement',
    caption: 'Money owed to operators for completed jobs',
    search: ['operator', 'period'],
    sortKey: 'period',
    addLabel: 'Add settlement',
    defaults: () => ({ status: 'Due', jobs: 0, amount: 0, period: 'November 2026' }),
    status: { key: 'status', colors: { Due: orange, Paid: green } },
    stats: (rows) => [
      { ...counter('Due', rows.filter((r) => r.status === 'Due').reduce((t, r) => t + Number(r.amount), 0), orange, <PoundSterling size={13} />, `${rows.filter((r) => r.status === 'Due').length} open`), format: (n: number) => `£${Math.round(n).toLocaleString('en-GB')}` },
      { ...counter('Paid', rows.filter((r) => r.status === 'Paid').reduce((t, r) => t + Number(r.amount), 0), green, <CheckCircle2 size={13} />), format: (n: number) => `£${Math.round(n).toLocaleString('en-GB')}` },
    ],
    columns: [
      { key: 'operator', label: 'Operator', kind: 'strong' },
      { key: 'period', label: 'Period' },
      { key: 'jobs', label: 'Jobs' },
      { key: 'amount', label: 'Amount', kind: 'money' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [
      { key: 'operator', label: 'Operator', type: 'select', options: OPERATORS.map((o) => o.name), required: true },
      { key: 'period', label: 'Period', required: true },
      { key: 'jobs', label: 'Jobs', type: 'number' },
      { key: 'amount', label: 'Amount (£)', type: 'money', required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['Due', 'Paid'] },
    ],
    actions: [{ label: 'Mark paid', when: (r) => r.status === 'Due', run: (r, api) => set(api, r, { status: 'Paid' }, `${r.operator} marked paid`) }],
  },

  'drivers/reminders': {
    coll: 'reminders',
    title: 'Reminder history',
    singular: 'Reminder',
    caption: 'Document reminders sent to drivers — send new ones from Driver Compliance',
    search: ['driver', 'document', 'channel', 'sentBy'],
    sortKey: 'sentAt',
    add: false,
    status: { key: 'status', colors: { Delivered: green, Failed: red } },
    columns: [
      { key: 'driver', label: 'Driver', kind: 'strong' },
      { key: 'document', label: 'Document' },
      { key: 'channel', label: 'Channel' },
      { key: 'sentAt', label: 'Sent', kind: 'datetime' },
      { key: 'sentBy', label: 'Sent by' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [{ key: 'driver', label: 'Driver', required: true }, { key: 'document', label: 'Document' }, { key: 'channel', label: 'Channel', type: 'select', options: ['Email', 'SMS', 'WhatsApp'] }, { key: 'sentAt', label: 'Sent', type: 'datetime' }, { key: 'sentBy', label: 'Sent by' }, { key: 'status', label: 'Status', type: 'select', options: ['Delivered', 'Failed'] }],
    actions: [{ label: 'Resend', when: (r) => r.status === 'Failed', run: (r, api) => api.save({ ...r, id: 0, sentAt: nowIso(), sentBy: api.session?.name ?? 'Admin', status: 'Delivered' } as Rec, `Reminder resent to ${r.driver}`) }],
  },

  'corporate/deferred-charges': {
    coll: 'deferred',
    title: 'Deferred charges',
    singular: 'Charge',
    caption: 'Extras added after the journey, billed on the next account invoice',
    search: ['account', 'booking', 'description'],
    sortKey: 'date',
    addLabel: 'Add charge',
    defaults: () => ({ status: 'Pending', date: new Date().toISOString().slice(0, 10) }),
    status: { key: 'status', colors: { Pending: orange, Invoiced: blue, Waived: gray } },
    stats: (rows) => [
      { ...counter('Pending', rows.filter((r) => r.status === 'Pending').reduce((t, r) => t + Number(r.amount), 0), orange, <Clock size={13} />, `${rows.filter((r) => r.status === 'Pending').length} charges`), format: (n: number) => `£${n.toFixed(2)}` },
      { ...counter('Invoiced', rows.filter((r) => r.status === 'Invoiced').reduce((t, r) => t + Number(r.amount), 0), blue, <FileText size={13} />), format: (n: number) => `£${n.toFixed(2)}` },
      counter('Waived', rows.filter((r) => r.status === 'Waived').length, gray, <AlertTriangle size={13} />),
    ],
    columns: [
      { key: 'account', label: 'Account', kind: 'strong' },
      { key: 'booking', label: 'Booking' },
      { key: 'description', label: 'Charge' },
      { key: 'date', label: 'Date', kind: 'date' },
      { key: 'amount', label: 'Amount', kind: 'money' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [{ key: 'account', label: 'Account', required: true }, { key: 'booking', label: 'Booking ref', required: true }, { key: 'description', label: 'Description', required: true, full: true }, { key: 'amount', label: 'Amount (£)', type: 'money', required: true }, { key: 'date', label: 'Date', type: 'date' }, { key: 'status', label: 'Status', type: 'select', options: ['Pending', 'Invoiced', 'Waived'] }],
    actions: [
      { label: 'Mark invoiced', when: (r) => r.status === 'Pending', run: (r, api) => set(api, r, { status: 'Invoiced' }, 'Added to next invoice') },
      { label: 'Waive', danger: true, when: (r) => r.status === 'Pending', run: (r, api) => set(api, r, { status: 'Waived' }, 'Charge waived') },
    ],
  },

  trade: {
    coll: 'trade',
    title: 'Trade partners',
    singular: 'Trade partner',
    caption: 'Travel agents are agency accounts. Affiliate commission lives under Affiliates.',
    search: ['company', 'contact', 'email', 'type'],
    defaults: () => ({ status: 'Active', commission: 10, bookingsMonth: 0, type: 'Travel agent' }),
    status: { key: 'status', colors: { Active: green, Paused: orange } },
    stats: (rows) => [
      counter('Partners', rows.length, blue, <Users size={13} />, `${rows.filter((r) => r.status === 'Active').length} active`),
      counter('Bookings this month', rows.reduce((t, r) => t + Number(r.bookingsMonth), 0), green, <CheckCircle2 size={13} />),
      { ...counter('Average commission', rows.reduce((t, r) => t + Number(r.commission), 0) / Math.max(rows.length, 1), purple, <PoundSterling size={13} />), format: (n: number) => `${n.toFixed(1)}%` },
    ],
    columns: [
      { key: 'company', label: 'Company', kind: 'strong', sub: 'type' },
      { key: 'contact', label: 'Contact', sub: 'email' },
      { key: 'phone', label: 'Phone' },
      { key: 'commission', label: 'Commission', kind: 'percent' },
      { key: 'bookingsMonth', label: 'Bookings (month)' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [{ key: 'company', label: 'Company', required: true }, { key: 'type', label: 'Type', type: 'select', options: ['Travel agent', 'Hotel', 'Concierge', 'Operator', 'Events'] }, { key: 'contact', label: 'Contact', required: true }, { key: 'email', label: 'Email', type: 'email', required: true }, { key: 'phone', label: 'Phone', type: 'tel' }, { key: 'commission', label: 'Commission %', type: 'percent' }, { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Paused'] }],
    actions: [
      { label: 'Pause', when: (r) => r.status === 'Active', run: (r, api) => set(api, r, { status: 'Paused' }, 'Partner paused') },
      { label: 'Activate', when: (r) => r.status === 'Paused', run: (r, api) => set(api, r, { status: 'Active' }, 'Partner active') },
    ],
    onSave: (rec, api) => {
      api.save(rec, rec.id ? 'Partner updated' : 'Partner added')
      if (!api.session?.apiId || rec.id) return
      void createAccount({ ...rec, name: rec.company, kind: 'Agency', status: rec.status === 'Paused' ? 'On hold' : 'Active', creditLimit: 0 }).catch((error: unknown) => api.notify(error instanceof Error ? error.message : 'Couldn’t save the agency account', 'error'))
    },
  },

  'fleets/wedding-cars': {
    list: { icon: CarFront, color: (r) => (r.active ? purple : gray), title: (r) => String(r.title), sub: (r) => <>{String(r.name ?? '')}{r.badge ? <> · {String(r.badge)}</> : null}</>, meta: (r) => `${money(Number(r.price) || 0)} · Position ${String(r.order ?? '')}`, off: (r) => !r.active && (r.packageShow ? 'Packages only' : 'Hidden') },
    coll: 'weddingCars',
    title: 'Wedding fleet',
    singular: 'Wedding car',
    caption: 'Cars in step 1 of the website’s wedding booking. Changes show on the website straight away.',
    search: ['title', 'name', 'badge'],
    sortKey: 'id',
    defaults: () => ({ active: true, order: 1, units: 1, passengers: 3, perks: 'Free cancellation up to 24h\n15 Min Free Wait Time' }),
    columns: [
      { key: 'title', label: 'Car', kind: 'strong' },
      { key: 'price', label: 'Fixed price', kind: 'money' },
      { key: 'units', label: 'Cars owned' },
      { key: 'order', label: 'Position' },
      { key: 'packageShow', label: 'In packages', kind: 'bool' },
      { key: 'active', label: 'Bookable online', kind: 'bool' },
    ],
    fields: [
      { key: 'title', label: 'Title', required: true, full: true, placeholder: 'Wedding Flagship - Rolls Royce Phantom VII' },
      { key: 'name', label: 'Short name', hint: 'In the booking summary. Empty uses the title', placeholder: 'Rolls Royce Phantom VII' },
      { key: 'badge', label: 'Badge', hint: 'On the photo, e.g. Most popular' },
      { key: 'tag', label: 'Small tag', hint: 'On the review step, e.g. International Prestige' },
      { key: 'price', label: 'Fixed price (£)', type: 'money', required: true, hint: 'Per car, for every booking' },
      { key: 'hourlyPrice', label: 'Hourly price (£)', type: 'money', hint: 'Added per hour with Hourly hire. Empty uses Wedding Settings' },
      { key: 'fullDayPrice', label: 'Full day price (£)', type: 'money', hint: 'Added with Full Day Hire. Empty or 0: nothing is added to the fixed price' },
      { key: 'passengers', label: 'Passengers', type: 'number' },
      { key: 'units', label: 'Cars owned', type: 'number', hint: 'How many can be booked at the same time' },
      { key: 'order', label: 'Position', type: 'number' },
      { key: 'images', label: 'Photos', type: 'photos', max: 8, hint: 'The first is the main photo' },
      { key: 'highlights', label: 'Wedding features', type: 'tags', full: true, placeholder: 'Champagne Toast' },
      { key: 'amenities', label: 'Amenities', type: 'tags', full: true, placeholder: 'WiFi' },
      { key: 'perks', label: 'Green notes', type: 'textarea', hint: 'One per line' },
      { key: 'packageText', label: 'Package description', full: true, placeholder: 'Classic elegance for the modern couple', hint: 'Under the name in the wedding page’s packages' },
      { key: 'packagePrices', label: 'Package prices', type: 'textarea', placeholder: '3-Hour | 245\n6-Hour | 395\n12-Hour | 660\nSingle Transfer | 120', hint: 'One per line: name | price. For show on the wedding page; bookings use the prices above' },
      { key: 'packageOrder', label: 'Package position', type: 'number', hint: 'Order in the packages. Empty uses Position' },
      { key: 'packageShow', label: 'Show in packages', type: 'boolean', hint: 'On the wedding page' },
      { key: 'active', label: 'Bookable online', type: 'boolean', hint: 'In step 1 of the wedding booking' },
    ],
    validate: (draft): Record<string, string> => ({
      ...(Number(draft.price) > 0 ? {} : { price: 'Enter a price above £0' }),
      ...(Number(draft.units) >= 0 && String(draft.units ?? '') !== '' ? {} : { units: 'Enter how many cars you have' }),
    }),
  },
  'tours/packages': {
    list: { icon: MapPinned, color: (r) => (r.active ? purple : gray), title: (r) => String(r.title), sub: (r) => <>{String(r.length ?? '')}{r.hours && r.length !== 'Multi-Day' ? <> · {String(r.hours)} hours</> : null}</>, meta: (r) => `${Number(r.price) > 0 ? `From ${money(Number(r.price))} + VAT` : 'Contact for pricing'} · Position ${String(r.order ?? '')}`, off: (r) => !r.active && 'Hidden' },
    coll: 'tours',
    title: 'Tour packages',
    singular: 'Tour package',
    caption: 'Tours of the website’s sightseeing page, each with its own page. Enquiries arrive in Leads. Changes show on the website within a minute.',
    search: ['title', 'summary', 'areas'],
    sortKey: 'id',
    defaults: () => ({ active: true, order: 1, length: 'Full Day', hours: 8, price: 0 }),
    columns: [
      { key: 'title', label: 'Tour', kind: 'strong' },
      { key: 'length', label: 'Length' },
      { key: 'hours', label: 'Hours' },
      { key: 'price', label: 'Price from', kind: 'money' },
      { key: 'order', label: 'Position' },
      { key: 'active', label: 'On the website', kind: 'bool' },
    ],
    fields: [
      { key: 'title', label: 'Title', required: true, full: true, placeholder: 'London & Windsor Castle' },
      { key: 'slug', label: 'Page address', hint: 'After /services/london-sightseeing-tours/. Empty uses the title', placeholder: 'london-windsor-full-day-tour' },
      { key: 'length', label: 'Length', type: 'select', required: true, options: ['Half Day', 'Full Day', 'Multi-Day'], hint: 'For the filter on the website' },
      { key: 'hours', label: 'Hours', type: 'number', hint: 'Filled in the booking form. Not used for Multi-Day' },
      { key: 'duration', label: 'Label on the card', hint: 'Empty shows the hours, e.g. 6 Hours' },
      { key: 'price', label: 'Price from (£, before VAT)', type: 'money', hint: 'Only words on the website: it does not change any booking price. 0 shows “Contact for pricing” and Enquire Now' },
      { key: 'order', label: 'Position', type: 'number' },
      { key: 'areas', label: 'Areas', type: 'tags', full: true, placeholder: 'Windsor', hint: 'For the filter on the website' },
      { key: 'summary', label: 'Short text', type: 'textarea', hint: 'On the card' },
      { key: 'image', label: 'Card photo', type: 'photos', max: 1 },
      { key: 'heroImage', label: 'Top photo of its page', type: 'photos', max: 1, hint: 'Empty uses the card photo' },
      { key: 'heroTitle', label: 'Page title', hint: 'Empty uses the title' },
      { key: 'heroText', label: 'Text under the page title', type: 'textarea' },
      { key: 'overviewHeading', label: 'Overview: heading', full: true },
      { key: 'overview', label: 'Overview: text', type: 'textarea' },
      { key: 'overviewImage', label: 'Overview: photo', type: 'photos', max: 1 },
      { key: 'reasonsHeading', label: 'Reasons: heading', full: true },
      { key: 'reasons', label: 'Reasons', type: 'textarea', hint: 'One per line' },
      { key: 'landmarksHeading', label: 'Landmarks: heading', full: true },
      { key: 'landmarks', label: 'Landmarks', type: 'textarea', hint: 'One per line' },
      { key: 'landmarksImage', label: 'Landmarks: photo', type: 'photos', max: 1 },
      { key: 'day', label: 'How the day unfolds', type: 'textarea', placeholder: 'Pickup From London | Begin your day with a luxury pickup…', hint: 'One step per line: title | text' },
      { key: 'itineraryImage', label: 'Example itinerary: photo', type: 'photos', max: 1 },
      { key: 'planningHeading', label: 'Planning: heading', full: true },
      { key: 'planning', label: 'Planning: text', type: 'textarea' },
      { key: 'closingHeading', label: 'Bottom banner: heading', full: true },
      { key: 'closingText', label: 'Bottom banner: text', type: 'textarea' },
      { key: 'closingImage', label: 'Bottom banner: photo', type: 'photos', max: 1 },
      { key: 'seoTitle', label: 'SEO title', full: true },
      { key: 'metaDescription', label: 'Meta description', type: 'textarea' },
      { key: 'active', label: 'Show on the website', type: 'boolean' },
    ],
    validate: (draft): Record<string, string> => (Number(draft.price) >= 0 || !String(draft.price ?? '') ? {} : { price: 'Enter a price, or 0 for “Contact for pricing”' }),
  },
  'fleets/wedding-extras': {
    list: { icon: Flower2, color: (r) => (r.active ? purple : gray), title: (r) => String(r.name), sub: (r) => String(r.text ?? ''), meta: (r) => `${money(Number(r.price) || 0)} · Position ${String(r.order ?? '')}`, off: (r) => !r.active && 'Hidden' },
    coll: 'weddingExtras',
    title: 'Wedding extras',
    singular: 'Wedding extra',
    caption: '“Enhance your wedding” in step 2 of the website’s wedding booking',
    search: ['name', 'text'],
    sortKey: 'id',
    defaults: () => ({ active: true, order: 1 }),
    columns: [
      { key: 'name', label: 'Extra', kind: 'strong' },
      { key: 'text', label: 'Description' },
      { key: 'price', label: 'Price', kind: 'money' },
      { key: 'order', label: 'Position' },
      { key: 'active', label: 'On the website', kind: 'bool' },
    ],
    fields: [
      { key: 'name', label: 'Name', required: true },
      { key: 'price', label: 'Price (£)', type: 'money', required: true, hint: 'Once per booking' },
      { key: 'text', label: 'Description', full: true },
      { key: 'image', label: 'Photo', type: 'photos', max: 1 },
      { key: 'order', label: 'Position', type: 'number' },
      { key: 'active', label: 'Show on the website', type: 'boolean' },
    ],
  },

  'fleets/make': {
    coll: 'makes',
    fleetImport: 'makes',
    title: 'Vehicle makes',
    singular: 'Make',
    caption: 'Make, country and models for each brand',
    search: ['make', 'models', 'country', 'serviceTier'],
    sortKey: 'make',
    defaults: () => ({ active: true, serviceTier: 'TRANSFER' }),
    columns: [
      { key: 'make', label: 'Make', kind: 'strong' },
      { key: 'models', label: 'Models' },
      { key: 'country', label: 'Country' },
      { key: 'serviceTier', label: 'Service tier', render: (r) => tierLabel(String(r.serviceTier ?? '')) },
      { key: 'active', label: 'For new vehicles', kind: 'bool' },
    ],
    fields: [
      { key: 'make', label: 'Make', required: true },
      { key: 'country', label: 'Country', required: true },
      { key: 'serviceTier', label: 'Brand', type: 'select', required: true, options: ['TRANSFER', 'ANY_CAR', 'CHAUFFEUR'], labels: { TRANSFER: 'Premium Transfers', ANY_CAR: 'AnyCar', CHAUFFEUR: 'PremiumChauffeur' } },
      { key: 'models', label: 'Models', type: 'tags', required: true, full: true, hint: 'Type a model, then comma or Enter', placeholder: 'E-Class' },
      { key: 'active', label: 'Available for new vehicles', type: 'boolean' },
    ],
    validate: (draft) => {
      const models = String(draft.models ?? '').split(',').map((item) => item.trim()).filter(Boolean)
      const errors: Record<string, string> = {}
      if (!models.length) errors.models = 'Enter at least one model'
      if (String(draft.country ?? '').trim().length < 2) errors.country = 'Enter the country'
      return errors
    },
  },
  'fleets/event-pricing': {
    coll: 'events',
    fleetImport: 'events',
    title: 'Event pricing',
    singular: 'Event',
    caption: 'A fixed amount for an event, its dates, radius and fleet types',
    search: ['name', 'location', 'venue', 'classes'],
    sortKey: 'start',
    addLabel: 'Add event',
    defaults: () => ({ status: 'Active', pricingType: 'FIXED_AMOUNT', pricingValue: 0, radiusMiles: 5, allFleetTypes: false }),
    status: { key: 'status', colors: { Active: green, Inactive: gray, Scheduled: blue, Live: green, Ended: gray } },
    columns: [
      { key: 'name', label: 'Event', render: (r) => (<span className="block max-w-[240px]"><span className="block truncate font-medium">{String(r.name ?? '')}</span><span className="block truncate text-[11.5px] text-muted">{String(r.location || r.venue || '')}</span></span>) },
      { key: 'start', label: 'From', kind: 'date' },
      { key: 'end', label: 'To', kind: 'date' },
      { key: 'radiusMiles', label: 'Radius', render: (r) => (r.radiusMiles === '' || r.radiusMiles == null ? '—' : `${r.radiusMiles} mi`) },
      { key: 'pricingValue', label: 'Price', render: (r) => (r.pricingValue === '' || r.pricingValue == null ? '—' : money(Number(r.pricingValue))) },
      { key: 'classes', label: 'Fleet types', render: (r) => (r.allFleetTypes ? 'All fleet types' : String(r.classes || '—')) },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [
      { key: 'name', label: 'Event name', required: true, full: true },
      { key: 'start', label: 'Start date', type: 'date', required: true },
      { key: 'end', label: 'End date', type: 'date', required: true },
      { key: 'location', label: 'Location', required: true, full: true, hint: 'Location search' },
      { key: 'latitude', label: 'Latitude', type: 'number', hint: 'Optional, from the location search' },
      { key: 'longitude', label: 'Longitude', type: 'number', hint: 'Optional, from the location search' },
      { key: 'radiusMiles', label: 'Radius (miles)', type: 'number', required: true },
      { key: 'pricingType', label: 'Pricing type', type: 'select', required: true, options: ['FIXED_AMOUNT'], labels: { FIXED_AMOUNT: 'Fixed amount' } },
      { key: 'pricingValue', label: 'Pricing value (£)', type: 'money', required: true },
      { key: 'status', label: 'Status', type: 'select', required: true, options: ['Active', 'Inactive'] },
      { key: 'serviceTier', label: 'Brand', type: 'select', required: true, options: ['TRANSFER', 'ANY_CAR', 'CHAUFFEUR'], labels: { TRANSFER: 'Premium Transfers', ANY_CAR: 'AnyCar', CHAUFFEUR: 'PremiumChauffeur' } },
      { key: 'allFleetTypes', label: 'All fleet types', type: 'boolean', hint: 'When on, the price covers every fleet type of this brand' },
      { key: 'classes', label: 'Fleet types', type: 'tags', full: true, hint: 'Fleet types of this brand. Required unless all fleet types is on. Type a name, then comma or Enter.', placeholder: 'Business Saloon' },
    ],
    validate: (draft) => {
      const errors: Record<string, string> = {}
      if (String(draft.end ?? '') && String(draft.start ?? '') && String(draft.end) < String(draft.start)) errors.end = 'End date is before the start'
      if (!(Number(draft.radiusMiles) > 0)) errors.radiusMiles = 'Enter a radius above 0'
      if (draft.pricingValue === '' || draft.pricingValue == null || Number(draft.pricingValue) < 0) errors.pricingValue = 'Enter a price of 0 or more'
      if (draft.latitude !== '' && draft.latitude != null && (Number(draft.latitude) < -90 || Number(draft.latitude) > 90)) errors.latitude = 'Use -90 to 90'
      if (draft.longitude !== '' && draft.longitude != null && (Number(draft.longitude) < -180 || Number(draft.longitude) > 180)) errors.longitude = 'Use -180 to 180'
      if (!draft.allFleetTypes && !String(draft.classes ?? '').trim()) errors.classes = 'Choose fleet types, or turn on all fleet types'
      return errors
    },
  },

  complaints: {
    coll: 'complaints',
    title: 'Complaints',
    singular: 'Complaint',
    search: ['ref', 'customer', 'booking', 'category', 'details'],
    sortKey: 'receivedAt',
    addLabel: 'Log complaint',
    ref: { key: 'ref', prefix: 'CMP-', start: 1180 },
    defaults: () => ({ status: 'Open', priority: 'Medium', receivedAt: nowIso(), category: 'Late pickup' }),
    status: { key: 'status', colors: { Open: red, Investigating: orange, Resolved: green, Closed: gray } },
    stats: (rows) => [
      counter('Open', rows.filter((r) => r.status === 'Open').length, red, <AlertTriangle size={13} />, 'Need a response'),
      counter('Investigating', rows.filter((r) => r.status === 'Investigating').length, orange, <Clock size={13} />),
      counter('High priority', rows.filter((r) => r.priority === 'High' && r.status !== 'Closed' && r.status !== 'Resolved').length, purple, <BellRing size={13} />, 'Unresolved'),
      counter('Resolved', rows.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length, green, <CheckCircle2 size={13} />),
    ],
    columns: [
      { key: 'ref', label: 'Ref', kind: 'strong' },
      { key: 'customer', label: 'Customer', sub: 'booking' },
      { key: 'category', label: 'Category', sub: 'details' },
      { key: 'priority', label: 'Priority', render: (r) => <span className="font-semibold" style={{ color: r.priority === 'High' ? red : r.priority === 'Medium' ? orange : gray }}>{String(r.priority)}</span> },
      { key: 'assignedTo', label: 'Assigned to' },
      { key: 'receivedAt', label: 'Received', kind: 'datetime' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [{ key: 'customer', label: 'Customer', required: true }, { key: 'booking', label: 'Booking ref' }, { key: 'category', label: 'Category', type: 'select', options: ['Late pickup', 'Vehicle condition', 'Driver conduct', 'Billing', 'Wrong route', 'Lost property', 'Other'] }, { key: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High'] }, { key: 'assignedTo', label: 'Assigned to' }, { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Investigating', 'Resolved', 'Closed'] }, { key: 'details', label: 'Details', type: 'textarea', required: true }, { key: 'resolution', label: 'Resolution', type: 'textarea' }],
    actions: [
      { label: 'Investigate', when: (r) => r.status === 'Open', run: (r, api) => set(api, r, { status: 'Investigating', assignedTo: api.session?.name ?? r.assignedTo }, 'Assigned to you') },
      { label: 'Resolve', when: (r) => r.status === 'Investigating', run: (r, api) => set(api, r, { status: 'Resolved' }, 'Complaint resolved') },
      { label: 'Close', when: (r) => r.status === 'Resolved', run: (r, api) => set(api, r, { status: 'Closed' }, 'Complaint closed') },
    ],
  },

  notifications: {
    coll: 'notifications',
    title: 'Notifications',
    singular: 'Notification',
    caption: 'Alerts from bookings, drivers, payments and the system',
    search: ['title', 'message', 'type'],
    sortKey: 'at',
    add: false,
    columns: [
      { key: 'title', label: 'Notification', render: (r) => <span className="flex items-start gap-2"><span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: r.read ? 'transparent' : blue }} /><span><span className={r.read ? '' : 'font-semibold'}>{String(r.title)}</span><span className="block max-w-[420px] truncate text-[11.5px] text-muted">{String(r.message)}</span></span></span> },
      { key: 'type', label: 'Type' },
      { key: 'at', label: 'Time', kind: 'datetime' },
      { key: 'read', label: 'Read', kind: 'bool' },
    ],
    fields: [{ key: 'title', label: 'Title', required: true, full: true }, { key: 'message', label: 'Message', type: 'textarea' }, { key: 'type', label: 'Type', type: 'select', options: ['Booking', 'Driver', 'Payment', 'Enquiry', 'System'] }, { key: 'read', label: 'Read', type: 'boolean' }],
    header: (rows, api) =>
      rows.some((r) => !r.read) && (
        <Button variant="plain" onClick={() => rows.filter((r) => !r.read).forEach((r, i, a) => api.save({ ...r, read: true } as Rec, i === a.length - 1 ? 'All marked read' : ''))}>
          Mark all read
        </Button>
      ),
    actions: [{ label: 'Mark read', when: (r) => !r.read, run: (r, api) => set(api, r, { read: true }, 'Marked read') }],
  },
  broadcast: {
    coll: 'broadcasts',
    title: 'Broadcast messages',
    singular: 'Broadcast',
    caption: 'One message to many drivers or customers',
    search: ['title', 'message', 'audience'],
    sortKey: 'id',
    addLabel: 'New broadcast',
    defaults: () => ({ status: 'Draft', audience: 'All drivers', channel: 'Push', recipients: 0 }),
    status: { key: 'status', colors: { Draft: gray, Scheduled: blue, Sent: green } },
    columns: [
      { key: 'title', label: 'Message', kind: 'strong', sub: 'message' },
      { key: 'audience', label: 'Audience' },
      { key: 'channel', label: 'Channel' },
      { key: 'scheduledFor', label: 'When', kind: 'datetime' },
      { key: 'recipients', label: 'Recipients' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [{ key: 'title', label: 'Title', required: true, full: true }, { key: 'message', label: 'Message', type: 'textarea', required: true }, { key: 'audience', label: 'Audience', type: 'select', options: ['All drivers', 'Drivers on duty', 'All customers', 'Corporate accounts'] }, { key: 'channel', label: 'Channel', type: 'select', options: ['Push', 'SMS', 'Email', 'WhatsApp'] }, { key: 'scheduledFor', label: 'Schedule for', type: 'datetime', hint: 'Leave empty to keep as a draft' }, { key: 'status', label: 'Status', type: 'select', options: ['Draft', 'Scheduled', 'Sent'] }],
    actions: [
      {
        label: 'Send now',
        when: (r) => r.status !== 'Sent',
        run: (r, api) => {
          const d = api.data
          const n = r.audience === 'All drivers' ? d.drivers.length : r.audience === 'Drivers on duty' ? d.drivers.filter((x) => x.status === 'Active').length : r.audience === 'Corporate accounts' ? d.accounts.length : d.customers.length
          set(api, r, { status: 'Sent', scheduledFor: nowIso(), recipients: n }, `Sent to ${n} recipients`)
        },
      },
    ],
  },

  'webcms/pages': {
    list: { icon: FileText, color: blue, title: (r) => String(r.title), sub: (r) => <>{mono(r.slug)}{dot}{String(r.template)} template</>, meta: (r) => (r.updatedAt ? `Updated ${fmtDate(String(r.updatedAt))}` : '') },
    coll: 'cmsPages',
    title: 'Pages',
    singular: 'Page',
    search: ['title', 'slug', 'seoTitle'],
    sortKey: 'updatedAt',
    addLabel: 'New page',
    defaults: () => ({ status: 'Draft', template: 'Default', updatedAt: nowIso(), slug: '/' }),
    status: { key: 'status', colors: contentStatusColor },
    columns: [
      { key: 'title', label: 'Title', kind: 'strong' },
      { key: 'slug', label: 'URL', kind: 'link' },
      { key: 'template', label: 'Template' },
      { key: 'seoTitle', label: 'SEO title' },
      { key: 'updatedAt', label: 'Updated', kind: 'datetime' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [{ key: 'title', label: 'Title', required: true }, { key: 'slug', label: 'URL slug', type: 'url', required: true, hint: 'Starts with /, lower case, no spaces' }, { key: 'template', label: 'Template', type: 'select', options: ['Home', 'Default', 'Landing', 'Airport', 'Service'] }, { key: 'h1', label: 'H1 heading', hint: 'The page title is used when left empty' }, { key: 'seoTitle', label: 'SEO title', full: true, hint: 'Up to 60 characters' }, { key: 'metaDescription', label: 'Meta description', type: 'textarea', hint: '50 to 160 characters' }, { key: 'canonical', label: 'Canonical URL', hint: 'Optional: / or https://' }, { key: 'robots', label: 'Robots', type: 'select', options: ['Index', 'Noindex'] }, { key: 'content', label: 'Content', type: 'textarea', placeholder: 'Page content (HTML or text)' }],
    header: () => (
      <Button onClick={() => openPageBuilder({ coll: 'cmsPages', id: null })}>
        <Plus size={15} /> <span className="hidden sm:inline">Build a page</span>
      </Button>
    ),
    actions: [
      { label: 'Design', run: (r) => openPageBuilder({ coll: 'cmsPages', id: r.id }) },
      { label: 'Review & publish', intent: 'workflow' },
    ],
  },
  'webcms/blogs': {
    list: { icon: Newspaper, color: purple, title: (r) => String(r.title), sub: (r) => `${String(r.category || 'No category')}${dot}by ${String(r.author || 'Unknown')}${r.featured ? `${dot}Featured` : ''}`, meta: (r) => (r.publishedAt ? fmtDate(String(r.publishedAt)) : 'Not published') },
    caption: 'Articles of the website’s blog. Save, then Review & publish. A publish date in the future waits for its day.',
    sheetWidth: 860,
    coll: 'blogs',
    title: 'Blogs',
    singular: 'Post',
    search: ['title', 'category', 'author', 'tags'],
    sortKey: 'publishedAt',
    addLabel: 'New post',
    defaults: ({ me }) => ({ status: 'Draft', category: '', author: me, featured: false }),
    status: { key: 'status', colors: contentStatusColor },
    columns: [
      { key: 'title', label: 'Title', kind: 'strong', sub: 'slug' },
      { key: 'category', label: 'Category' },
      { key: 'author', label: 'Author' },
      { key: 'publishedAt', label: 'Published', kind: 'date' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [
      { key: 'title', label: 'Title', required: true, full: true },
      { key: 'slug', label: 'Page address', hint: 'Empty uses the title: /blog/your-title', placeholder: '/blog/royal-ascot-transport' },
      { key: 'category', label: 'Category', type: 'select', from: 'categories', none: 'No category' },
      { key: 'author', label: 'Author' },
      { key: 'publishedAt', label: 'Publish date', type: 'date', hint: 'Shown on the post. Empty uses the day it is published' },
      { key: 'image', label: 'Photo', type: 'photos', max: 1, hint: 'On the card and at the top of the post' },
      { key: 'imageAlt', label: 'Photo description (ALT)', hint: 'Empty uses the title' },
      { key: 'excerpt', label: 'Excerpt', type: 'textarea', hint: 'On the card. Empty uses the start of the article' },
      { key: 'content', label: 'Article', type: 'richtext', hint: 'Headings make the contents list. Questions under a “Frequently asked questions” heading also go to search engines' },
      { key: 'tags', label: 'Tags', type: 'tags', full: true, placeholder: 'Royal Ascot' },
      { key: 'seoTitle', label: 'SEO title', hint: 'Empty uses the title. Up to 60 characters' },
      { key: 'robots', label: 'Search engines', type: 'select', options: ['Index', 'Noindex'] },
      { key: 'metaDescription', label: 'Meta description', type: 'textarea', hint: '50 to 160 characters. Empty uses the excerpt' },
      { key: 'featured', label: 'Featured on the blog page', type: 'boolean', hint: 'The newest featured post is shown large under the list' },
    ],
    validate: (draft, rows) => {
      const slug = String(draft.slug ?? '').trim()
      const errors: Record<string, string> = {}
      if (slug && !/^\/?[a-z0-9]+(?:[-/][a-z0-9]+)*$/.test(slug)) errors.slug = 'Lower case letters, numbers and hyphens, e.g. /blog/royal-ascot'
      else if (slug && rows.some((r) => r.id !== draft.id && String(r.brand ?? '') === String(draft.brand ?? r.brand ?? '') && r.status !== 'Archived' && String(r.slug) === slug)) errors.slug = 'Another post already uses this address'
      return errors
    },
    header: () => (
      <Button onClick={() => openPageBuilder({ coll: 'blogs', id: null })}>
        <Plus size={15} /> <span className="hidden sm:inline">Design a post</span>
      </Button>
    ),
    actions: [
      { label: 'Design', run: (r) => openPageBuilder({ coll: 'blogs', id: r.id }) },
      { label: 'Review & publish', intent: 'workflow' },
    ],
  },
  'webcms/categories': {
    list: { icon: Tag, color: orange, title: (r) => String(r.name), sub: (r) => String(r.description || ''), meta: (r) => mono(r.slug), off: (r) => !r.active && 'Hidden' },
    coll: 'categories',
    title: 'Categories',
    singular: 'Category',
    caption: 'Blog categories. One with posts gets a page on the website: /blog/category/slug. A hidden category isn’t offered to visitors.',
    search: ['name', 'slug', 'description'],
    sortKey: 'name',
    defaults: () => ({ active: true }),
    columns: [
      { key: 'name', label: 'Name', kind: 'strong' },
      { key: 'slug', label: 'Slug', kind: 'link' },
      { key: 'description', label: 'Description' },
      { key: 'active', label: 'Active', kind: 'bool' },
    ],
    fields: [{ key: 'name', label: 'Name', required: true }, { key: 'slug', label: 'Slug', required: true }, { key: 'description', label: 'Description', type: 'textarea', hint: 'Under the title of the category’s page' }, { key: 'active', label: 'Active', type: 'boolean' }],
  },
  'webcms/menus': {
    list: { icon: Menu, iconOf: (r) => (r.location === 'Header' ? Menu : PanelBottom), color: (r) => (r.location === 'Header' ? blue : r.location === 'Footer' ? purple : gray), title: (r) => String(r.label), sub: (r) => <>{mono(r.url)}{r.newTab ? `${dot}opens in a new tab` : ''}</>, meta: (r) => `Position ${String(r.order)}`, off: (r) => !r.active && 'Hidden' },
    coll: 'menus',
    title: 'Menus',
    singular: 'Menu item',
    caption: 'Website header and footer navigation',
    search: ['label', 'url', 'location'],
    sortKey: 'id',
    defaults: () => ({ location: 'Header', order: 1, active: true, newTab: false, parentId: '' }),
    tree: { parentKey: 'parentId', groupKey: 'location', orderKey: 'order', parentLabel: 'Main menu or submenu', childLabel: 'submenu item', topLabel: 'Main menu item (top level)', underPrefix: 'Submenu of ' },
    pageLink: { labelKey: 'label', urlKey: 'url' },
    status: { key: 'location', colors: { Header: blue, Footer: purple, 'Footer legal': gray } },
    columns: [
      { key: 'label', label: 'Label', kind: 'strong' },
      { key: 'url', label: 'Link', kind: 'link' },
      { key: 'location', label: 'Location', kind: 'status' },
      { key: 'order', label: 'Order' },
      { key: 'active', label: 'Visible', kind: 'bool' },
    ],
    fields: [{ key: 'label', label: 'Label', required: true }, { key: 'url', label: 'Link', type: 'url', hint: 'Leave empty for a footer column heading' }, { key: 'location', label: 'Location', type: 'select', options: ['Header', 'Footer', 'Footer legal'], hint: 'Footer: top-level items are column headings, their submenu items the links' }, { key: 'order', label: 'Order', type: 'number' }, { key: 'newTab', label: 'Open in a new tab', type: 'boolean' }, { key: 'active', label: 'Visible', type: 'boolean' }],
    validate: (draft): Record<string, string> => (!String(draft.url ?? '').trim() && draft.location !== 'Footer' ? { url: 'Required, except for a footer column heading' } : {}),
  },
  'webcms/redirects': {
    list: { icon: ArrowRightLeft, color: teal, title: (r) => <span className="font-mono text-[13px] font-medium">{String(r.from)}</span>, sub: (r) => <>→ {mono(r.to)}</>, meta: (r) => <><span className="mr-2 rounded-md bg-[var(--tint-2)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink">{String(r.type)}</span>{Number(r.hits).toLocaleString('en-GB')} hits</>, off: (r) => !r.active && 'Off' },
    coll: 'redirects',
    title: 'Redirects',
    singular: 'Redirect',
    caption: 'Old URLs sent to their new pages',
    search: ['from', 'to'],
    sortKey: 'hits',
    defaults: () => ({ type: '301', hits: 0, active: true }),
    columns: [
      { key: 'from', label: 'From', kind: 'link' },
      { key: 'to', label: 'To', kind: 'link' },
      { key: 'type', label: 'Type', kind: 'code' },
      { key: 'hits', label: 'Hits' },
      { key: 'active', label: 'Active', kind: 'bool' },
    ],
    fields: [{ key: 'from', label: 'From path', type: 'url', required: true, full: true }, { key: 'to', label: 'To path or URL', type: 'url', required: true, full: true }, { key: 'type', label: 'Type', type: 'select', options: ['301', '302'], hint: '301 permanent · 302 temporary' }, { key: 'active', label: 'Active', type: 'boolean' }],
  },
  links: {
    list: { icon: Link2, iconOf: (r) => ({ 'Booking widget': Globe, App: Smartphone, Social: Share2, Partner: Handshake })[String(r.group)] ?? Link2, color: (r) => ({ 'Booking widget': blue, App: 'var(--sys-indigo)', Social: 'var(--sys-pink)', Partner: orange })[String(r.group)] ?? teal, title: (r) => String(r.title), sub: (r) => <>{String(r.group)}{dot}{mono(r.url)}</>, meta: (r) => `${Number(r.clicks).toLocaleString('en-GB')} clicks`, off: (r) => !r.active && 'Off' },
    coll: 'links',
    title: 'Links',
    singular: 'Link',
    caption: 'Booking widgets, apps, social and partner links',
    search: ['title', 'url', 'group'],
    sortKey: 'clicks',
    defaults: () => ({ group: 'Internal', clicks: 0, active: true }),
    columns: [
      { key: 'title', label: 'Title', kind: 'strong' },
      { key: 'url', label: 'URL', render: (r) => <a href={String(r.url)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="font-mono text-[12px] text-[var(--sys-blue-ink)] hover:underline">{String(r.url)}</a> },
      { key: 'group', label: 'Group' },
      { key: 'clicks', label: 'Clicks' },
      { key: 'active', label: 'Active', kind: 'bool' },
    ],
    fields: [{ key: 'title', label: 'Title', required: true }, { key: 'group', label: 'Group', type: 'select', options: ['Booking widget', 'App', 'Social', 'Partner', 'Internal'] }, { key: 'url', label: 'URL', type: 'url', required: true, full: true }, { key: 'active', label: 'Active', type: 'boolean' }],
  },

  'master/markups': {
    list: { icon: TrendingUp, color: orange, title: (r) => String(r.name), sub: (r) => `${String(r.appliesTo)}${r.target && r.target !== 'All' ? `${dot}${String(r.target)}` : ''}${r.start ? `${dot}${fmtDate(String(r.start))}${r.end ? ` – ${fmtDate(String(r.end))}` : ''}` : ''}`, meta: (r) => <span className="font-semibold text-ink">{r.kind === 'Percent' ? `+${String(r.value)}%` : `+£${Number(r.value).toFixed(2)}`}</span>, off: (r) => !r.active && 'Off' },
    coll: 'markups',
    title: 'Mark-ups',
    singular: 'Mark-up',
    caption: 'Rules added on top of the fleet price',
    search: ['name', 'appliesTo', 'target'],
    defaults: () => ({ appliesTo: 'All journeys', target: 'All', kind: 'Percent', value: 5, active: true }),
    columns: [
      { key: 'name', label: 'Name', kind: 'strong' },
      { key: 'appliesTo', label: 'Applies to', sub: 'target' },
      { key: 'value', label: 'Mark-up', render: (r) => <span className="font-semibold tabular-nums">{r.kind === 'Percent' ? `+${String(r.value)}%` : `+£${Number(r.value).toFixed(2)}`}</span> },
      { key: 'start', label: 'From', kind: 'date' },
      { key: 'end', label: 'To', kind: 'date' },
      { key: 'active', label: 'Active', kind: 'bool' },
    ],
    fields: [{ key: 'name', label: 'Name', required: true, full: true }, { key: 'appliesTo', label: 'Applies to', type: 'select', options: ['All journeys', 'Vehicle class', 'Airport', 'Day of week', 'Time band', 'Date range'] }, { key: 'target', label: 'Target', hint: 'e.g. LHR, Luxury, Saturday' }, { key: 'kind', label: 'Type', type: 'select', options: ['Percent', 'Fixed'] }, { key: 'value', label: 'Value', type: 'money', required: true }, { key: 'start', label: 'From', type: 'date' }, { key: 'end', label: 'To', type: 'date' }, { key: 'active', label: 'Active', type: 'boolean' }],
    actions: [{ label: 'Turn off', when: (r) => !!r.active, run: (r, api) => set(api, r, { active: false }, 'Mark-up off') }, { label: 'Turn on', when: (r) => !r.active, run: (r, api) => set(api, r, { active: true }, 'Mark-up on') }],
  },
  'master/discount': {
    list: { icon: TicketPercent, color: green, title: (r) => <span className="font-mono tracking-[0.02em]">{String(r.code)}</span>, sub: (r) => `${String(r.description || '')}${Number(r.minSpend) ? `${dot}min £${String(r.minSpend)}` : ''}${r.expires ? `${dot}expires ${fmtDate(String(r.expires))}` : ''}`, meta: (r) => <><span className="font-semibold text-[var(--sys-green)]">{r.kind === 'Percent' ? `${String(r.value)}% off` : `£${String(r.value)} off`}</span><span className="block text-[11.5px]">{String(r.used)}{Number(r.maxUses) ? ` / ${String(r.maxUses)}` : ''} used</span></>, off: (r) => !r.active && 'Off' },
    coll: 'discounts',
    title: 'Discount codes',
    singular: 'Discount',
    search: ['code', 'description'],
    defaults: () => ({ kind: 'Percent', value: 10, minSpend: 0, used: 0, maxUses: 0, active: true }),
    columns: [
      { key: 'code', label: 'Code', kind: 'code' },
      { key: 'description', label: 'Description' },
      { key: 'value', label: 'Discount', render: (r) => <span className="font-semibold tabular-nums text-[var(--sys-green)]">{r.kind === 'Percent' ? `${String(r.value)}%` : `£${String(r.value)}`}</span> },
      { key: 'minSpend', label: 'Min spend', kind: 'money' },
      { key: 'used', label: 'Used', render: (r) => `${String(r.used)}${Number(r.maxUses) ? ` / ${String(r.maxUses)}` : ''}` },
      { key: 'expires', label: 'Expires', kind: 'date' },
      { key: 'active', label: 'Active', kind: 'bool' },
    ],
    fields: [{ key: 'code', label: 'Code', required: true }, { key: 'kind', label: 'Type', type: 'select', options: ['Percent', 'Fixed'] }, { key: 'description', label: 'Description', full: true }, { key: 'value', label: 'Value', type: 'money', required: true }, { key: 'minSpend', label: 'Minimum spend (£)', type: 'money' }, { key: 'maxUses', label: 'Max uses', type: 'number', hint: '0 = unlimited' }, { key: 'expires', label: 'Expires', type: 'date' }, { key: 'active', label: 'Active', type: 'boolean' }],
    actions: [{ label: 'Disable', danger: true, when: (r) => !!r.active, run: (r, api) => set(api, r, { active: false }, 'Code disabled') }, { label: 'Enable', when: (r) => !r.active, run: (r, api) => set(api, r, { active: true }, 'Code enabled') }],
  },

  'leads/all': {
    coll: 'leads',
    editWith: (r) => openLead(r.id),
    title: 'All leads',
    singular: 'Lead',
    caption: 'Everyone who might book, wherever they came from',
    search: ['ref', 'name', 'email', 'phone', 'company', 'source', 'owner'],
    sortKey: 'createdAt',
    addLabel: 'Add lead',
    importable: true,
    leadFilters: true,
    sheetWidth: 640,
    editor: ({ draft, setDraft, errors }) => <LeadForm draft={draft} setDraft={setDraft} errors={errors} />,
    ref: { key: 'ref', prefix: 'LD-', start: 2400 },
    defaults: (ctx) => {
      const rules = leadSettings(ctx.forms)
      const sources = leadSourceNames(ctx.records.leadSources)
      const source = sources.includes(rules.defaultSource) ? rules.defaultSource : (sources[0] ?? '')
      return { stage: 'New', owner: 'Unassigned', source, vehicle: 'saloon', value: 0, priority: 'Normal', tripType: '', stops: '', hours: 3, endsAt: '', createdAt: nowIso(), lostReason: '' }
    },
    validate: (draft, others, ctx) => {
      const rules = leadSettings(ctx.forms)
      const missing = brandError(draft.brand)
      const journey = { ...leadJourneyErrors(draft), ...(missing ? { brand: missing } : {}) }
      if (String(draft.stage) === 'Lost') {
        const issue = lostIssue(draft, rules)
        if (issue) return { ...journey, lostReason: issue }
      }
      if (rules.duplicateAction !== 'Block') return journey
      const hit = duplicateLead(others, draft, rules)
      if (!hit) return journey
      const key = rules.duplicateMatch === 'Phone' ? 'phone' : 'email'
      return { ...journey, [key]: `Already a lead (${hit.ref}, ${hit.name}).` }
    },
    status: { key: 'stage', colors: leadStageColor },
    stats: (rows) => [
      counter('Leads', rows.length, blue, <Users size={13} />),
      counter('New', rows.filter((r) => r.stage === 'New').length, orange, <BellRing size={13} />, 'Not contacted yet'),
      counter('In progress', rows.filter((r) => ['Contacted', 'Qualified', 'Requirement', 'Quote', 'Negotiation', 'Verbal confirmation'].includes(String(r.stage))).length, teal, <Clock size={13} />),
      counter('Won', rows.filter((r) => r.stage === 'Won').length, green, <CheckCircle2 size={13} />),
    ],
    columns: [
      { key: 'ref', label: 'Ref', kind: 'strong' },
      { key: 'name', label: 'Lead', sub: 'email' },
      { key: 'company', label: 'Company' },
      { key: 'source', label: 'Source' },
      { key: 'owner', label: 'Owner' },
      { key: 'value', label: 'Value', kind: 'money' },
      { key: 'createdAt', label: 'Created', kind: 'datetime' },
      { key: 'stage', label: 'Stage', kind: 'status' },
    ],
    fields: leadFields,
    timeline: true,
    onSave: (rec, api, isNew) => {
      const rows = api.data.records.leads ?? []
      const rules = leadSettings(api.data.forms)
      const duplicate = isNew ? duplicateLead(rows, rec, rules) : undefined
      const picked = String(rec.owner || 'Unassigned')
      const owner = isNew && picked === 'Unassigned' && !api.session?.apiId ? assigneeForNewLead(rules, rows, staffNames(api.data.admins)) : picked
      const stage = String(rec.stage || 'New')
      const who = api.session?.name || 'Unassigned'
      const prev = isNew ? undefined : rows.find((r) => r.id === rec.id)
      const ownerChanged = !!prev && String(prev.owner || 'Unassigned') !== owner
      api.save(
        {
          ...rec,
          ...normalizeLeadJourney(rec),
          ref: isNew ? nextLeadRef(rows) : rec.ref,
          owner,
          stage,
          createdAt: rec.createdAt || leadNow(),
          assignedAt: owner === 'Unassigned' ? '' : ownerChanged || !rec.assignedAt ? leadNow() : rec.assignedAt ?? '',
          assignedBy: owner === 'Unassigned' ? '' : ownerChanged || !rec.assignedBy ? who : rec.assignedBy ?? '',
          convertedRef: rec.convertedRef ?? '',
        },
        isNew ? (duplicate && rules.duplicateAction !== 'Block' ? `Lead added. Possible duplicate of ${duplicate.ref}` : 'Lead added') : 'Lead updated',
      )
      if (!isNew && prev && String(prev.stage) !== stage) logLead(api, rec.ref, `Moved to ${stage}`, stage)
      if (!isNew && ownerChanged) logLead(api, rec.ref, owner === 'Unassigned' ? 'Unassigned' : `Assigned to ${owner}`, '', owner === 'Unassigned' ? `Was ${String(prev?.owner ?? '')}` : `By ${who}`)
    },
    actions: [
      { label: 'Contacted', when: (r) => r.stage !== 'Won' && r.stage !== 'Lost', intent: 'connect' },
      { label: 'Qualify', when: (r) => r.stage === 'Contacted', run: (r, api) => {
        const issue = qualificationIssue(r, leadSettings(api.data.forms))
        if (issue) return api.notify(issue)
        set(api, r, { stage: 'Qualified' }, 'Lead qualified')
        logLead(api, r.ref, 'Lead qualified', 'Qualified')
      } },
      { label: 'Mark lost', danger: true, when: (r) => r.stage !== 'Won' && r.stage !== 'Lost', intent: 'lost' },
      {
        label: 'Create Quotations',
        when: (r) => r.stage === 'Qualified',
        run: (r) =>
          openQuoteWizard({
            leadId: r.id,
            leadRef: String(r.ref ?? ''),
            brand: String(r.brand ?? '') || undefined,
            name: String(r.name ?? ''),
            email: String(r.email ?? ''),
            phone: String(r.phone ?? ''),
            company: String(r.company ?? ''),
            pickupText: String(r.pickup ?? ''),
            dropoffText: String(r.dropoff ?? ''),
            pickupAt: String(r.pickupAt ?? ''),
            vehicle: String(r.vehicle ?? 'saloon'),
            passengers: 1,
          }),
      },
    ],
  },
  'leads/sources': {
    coll: 'leadSources',
    title: 'Lead sources',
    singular: 'Source',
    caption: 'Where new leads come from, and how each source connects',
    search: ['name', 'channel', 'notes', 'connector', 'connectorAccount', 'connectorLink'],
    addLabel: 'Add source',
    inlineActions: true,
    defaults: () => ({ channel: 'Organic', budget: 0, active: true }),
    columns: [
      { key: 'name', label: 'Source', kind: 'strong' },
      { key: 'channel', label: 'Channel' },
      { key: 'budget', label: 'Monthly budget', kind: 'money' },
      {
        key: 'connector',
        label: 'Connector',
        render: (r) => {
          const name = connectorLabel(String(r.connector ?? ''))
          if (!name) return <span className="text-muted">Not connected</span>
          return <Chip color={r.connectorOn ? 'var(--sys-green)' : 'var(--sys-gray)'}>{r.connectorOn ? name : `${name} off`}</Chip>
        },
      },
      { key: 'active', label: 'Active', kind: 'bool' },
      { key: 'notes', label: 'Notes' },
    ],
    fields: [
      { key: 'name', label: 'Name', required: true },
      { key: 'channel', label: 'Channel', type: 'select', options: [...LEAD_CHANNELS] },
      { key: 'budget', label: 'Monthly budget (£)', type: 'money' },
      { key: 'notes', label: 'Notes', type: 'textarea', full: true },
      { key: 'active', label: 'Active', type: 'boolean' },
    ],
    actions: [
      { label: 'Connect', when: (r) => !String(r.connector ?? ''), intent: 'connector' },
      { label: 'Connector', when: (r) => !!String(r.connector ?? ''), intent: 'connector' },
      { label: 'Turn off', when: (r) => !!r.active, run: (r, api) => set(api, r, { active: false }, 'Source turned off') },
      { label: 'Turn on', when: (r) => !r.active, run: (r, api) => set(api, r, { active: true }, 'Source turned on') },
    ],
  },
  'leads/activities': {
    coll: 'leadActivities',
    title: 'Lead activities',
    singular: 'Activity',
    caption: 'Calls, emails, meetings and notes against a lead',
    search: ['lead', 'leadRef', 'summary', 'by', 'type'],
    sortKey: 'at',
    addLabel: 'Log activity',
    defaults: (ctx) => ({ type: 'Call', outcome: 'Done', by: ctx?.me || ctx?.staff?.[0] || '', at: nowIso() }),
    status: { key: 'outcome', colors: { Planned: orange, Done: green, 'No answer': gray, 'Follow-up': blue } },
    columns: [
      { key: 'at', label: 'When', kind: 'datetime' },
      { key: 'lead', label: 'Lead', kind: 'strong', sub: 'leadRef' },
      { key: 'type', label: 'Type' },
      { key: 'summary', label: 'Summary' },
      { key: 'by', label: 'By' },
      { key: 'outcome', label: 'Outcome', kind: 'status' },
    ],
    fields: [
      { key: 'lead', label: 'Lead name', required: true },
      { key: 'leadRef', label: 'Lead ref', placeholder: 'LD-2401' },
      { key: 'type', label: 'Type', type: 'select', options: [...ACTIVITY_TYPES] },
      { key: 'outcome', label: 'Outcome', type: 'select', options: [...ACTIVITY_OUTCOMES] },
      { key: 'by', label: 'Logged by', type: 'select', staff: true, unassigned: false },
      { key: 'at', label: 'When', type: 'datetime', required: true },
      { key: 'summary', label: 'Summary', type: 'textarea', required: true, full: true },
    ],
  },
  'opportunities/all': {
    coll: 'opportunities',
    title: 'All opportunities',
    singular: 'Opportunity',
    caption: 'A qualified requirement, with a value, a probability and the next action',
    search: ['ref', 'leadRef', 'owner', 'service', 'requirement', 'nextAction', 'competitor'],
    add: false,
    status: { key: 'stage', colors: leadStageColor },
    columns: [
      { key: 'ref', label: 'Opportunity', kind: 'strong' },
      { key: 'leadRef', label: 'Lead' },
      { key: 'owner', label: 'Owner' },
      { key: 'stage', label: 'Stage', kind: 'status' },
      { key: 'estimatedValue', label: 'Value', kind: 'money' },
      { key: 'probability', label: 'Probability', render: (r) => `${Number(r.probability) || 0}%` },
      { key: 'weightedValue', label: 'Weighted', kind: 'money' },
      { key: 'nextAction', label: 'Next action', sub: 'nextActionDue' },
      { key: 'closeDate', label: 'Close', kind: 'date' },
    ],
    fields: [
      { key: 'owner', label: 'Owner', type: 'select', staff: true },
      { key: 'stage', label: 'Stage', type: 'select', options: [...OPPORTUNITY_STAGES] },
      { key: 'forecast', label: 'Forecast', type: 'select', options: ['Pipeline', 'Best case', 'Commit', 'Won'] },
      { key: 'service', label: 'Service' },
      { key: 'estimatedValue', label: 'Estimated value (£)', type: 'money' },
      { key: 'expectedMargin', label: 'Expected margin (£)', type: 'money' },
      { key: 'probability', label: 'Probability (%)', type: 'number' },
      { key: 'closeDate', label: 'Expected close', type: 'date' },
      { key: 'competitor', label: 'Competitor' },
      { key: 'nextAction', label: 'Next action' },
      { key: 'nextActionDue', label: 'Next action due', type: 'datetime' },
      { key: 'lostReason', label: 'Lost reason' },
      { key: 'requirement', label: 'Requirement', type: 'textarea', full: true },
      { key: 'notes', label: 'Notes', type: 'textarea', full: true },
    ],
    onSave: (rec, api) => {
      const rules = leadSettings(api.data.forms)
      if (String(rec.stage) === 'Lost') {
        const issue = lostIssue(rec, rules)
        if (issue) return api.notify(issue)
      }
      api.save(rec, 'Opportunity updated')
    },
  },
  'affiliates/all': {
    coll: 'affiliates',
    title: 'Affiliates',
    singular: 'Affiliate',
    caption: 'Partners with a tracking code, an approved commission and a dispute window',
    search: ['ref', 'company', 'contact', 'email', 'trackingCode', 'market'],
    defaults: () => ({ status: 'Active', commissionType: 'Percent', commissionValue: 10, disputeDays: 14, brand: 'pt' }),
    status: { key: 'status', colors: { Active: green, Paused: orange, Review: red } },
    columns: [
      { key: 'company', label: 'Partner', kind: 'strong', sub: 'trackingCode' },
      { key: 'contact', label: 'Contact', sub: 'email' },
      { key: 'market', label: 'Market' },
      { key: 'commissionValue', label: 'Commission', render: (r) => (r.commissionType === 'Fixed' ? money(Number(r.commissionValue)) : `${Number(r.commissionValue) || 0}%`) },
      { key: 'disputeDays', label: 'Dispute days' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    fields: [
      { key: 'company', label: 'Company', required: true },
      { key: 'contact', label: 'Contact' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'phone', label: 'Phone', type: 'tel' },
      { key: 'website', label: 'Website' },
      { key: 'market', label: 'Market' },
      { key: 'trackingCode', label: 'Tracking code' },
      { key: 'commissionType', label: 'Commission', type: 'select', options: ['Percent', 'Fixed'] },
      { key: 'commissionValue', label: 'Commission value', type: 'number' },
      { key: 'disputeDays', label: 'Dispute window (days)', type: 'number' },
      { key: 'payee', label: 'Payee' },
      { key: 'contractUntil', label: 'Contract until', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Paused', 'Review'] },
      { key: 'notes', label: 'Notes', type: 'textarea', full: true },
    ],
    onSave: (rec, api) => {
      void (async () => {
        try {
          const saved = api.session?.apiId ? (rec.id ? await updateAffiliate(Number(rec.id), rec) : await createAffiliate(rec)) : rec
          api.save({ ...rec, ...saved, id: Number(saved.id) || rec.id }, rec.id ? 'Affiliate updated' : 'Affiliate added')
        } catch (error) {
          api.notify(error instanceof Error ? error.message : 'Couldn’t save that affiliate', 'error')
        }
      })()
    },
  },
}

export const forms: Record<string, FormDef> = {
  'fleets/wedding-settings': {
    key: 'weddingRules',
    saved: 'Wedding settings saved',
    sections: [
      {
        title: 'Hourly hire',
        caption: 'Added to each car’s fixed price. A car can have its own hourly price in Wedding Fleet.',
        fields: [
          { key: 'hourlyRate', label: 'Price per hour (£)', type: 'money', placeholder: '75' },
          { key: 'minHours', label: 'Minimum hours', type: 'number', placeholder: '2' },
          { key: 'maxHours', label: 'Maximum hours', type: 'number', placeholder: '12' },
          { key: 'recommendedHours', label: 'Recommended hours', type: 'number', placeholder: '4' },
          { key: 'hourlyIncludes', label: 'Hourly hire includes', type: 'textarea', hint: 'One per line' },
        ],
      },
      {
        title: 'Full day hire',
        caption: 'The price added for a full day is set on each car in Wedding Fleet.',
        fields: [
          { key: 'dayStart', label: 'Earliest chauffeur arrival', placeholder: '08:00', hint: '24-hour time, e.g. 08:00' },
          { key: 'dayEnd', label: 'Latest end of service', placeholder: '23:00', hint: '24-hour time, e.g. 23:00' },
          { key: 'mileageNote', label: 'Mileage note', type: 'textarea' },
          { key: 'fullDayIncludes', label: 'Full day hire includes', type: 'textarea', hint: 'One per line' },
        ],
      },
      {
        title: 'Booking',
        fields: [
          { key: 'intro', label: 'Text under “Select Your Wedding Car”', type: 'textarea' },
          { key: 'totalNote', label: 'Note under the total' },
          { key: 'assurance', label: 'Line under the summary' },
          { key: 'minNoticeHours', label: 'Shortest notice (hours)', type: 'number', placeholder: '24', hint: 'Sooner weddings are asked to call' },
          { key: 'vatPercent', label: 'VAT added to prices (%)', type: 'number', placeholder: '20', hint: 'Added on the review step. 0: no VAT is added' },
          { key: 'cancellationPolicy', label: 'Cancellation & amendments policy', type: 'textarea' },
        ],
      },
    ],
  },
  'booking/rules': {
    key: 'bookingRules',
    saved: 'Booking rules saved',
    sections: [
      {
        title: 'Website bookings',
        caption: 'Bookings the office makes are not held to the notice. A multi-day booking is confirmed at once only when every trip has a free car.',
        fields: [
          { key: 'minNoticeHours', label: 'Shortest notice (hours)', type: 'number', placeholder: '0', limit: 720, hint: '0: no limit' },
          { key: 'maxAdvanceDays', label: 'Furthest ahead (days)', type: 'number', placeholder: '0', limit: 1095, hint: '0: no limit' },
          { key: 'autoConfirm', label: 'Confirm at once when a car is free', type: 'boolean' },
        ],
      },
      {
        title: 'Cancelling',
        caption: 'A booking keeps the rules it was made with. Cancelled by operations, a supplier or a driver, it is always free for the customer.',
        fields: [
          { key: 'freeCancelHours', label: 'Free until (hours before pickup)', type: 'number', placeholder: '24', limit: 720 },
          { key: 'lateCancelPercent', label: 'Charge after that (% of the price)', type: 'number', placeholder: '100', limit: 100 },
          { key: 'cancelCutoffHours', label: 'Customers can cancel online until (hours before)', type: 'number', placeholder: '1', limit: 720 },
        ],
      },
      {
        title: 'Changes',
        fields: [
          { key: 'amendCutoffHours', label: 'Customers can ask until (hours before)', type: 'number', placeholder: '24', limit: 720 },
          { key: 'rescheduleApproval', label: 'Rescheduling always needs the office’s approval', type: 'boolean', hint: 'Off: it is done at once when a car is free and no driver is assigned' },
          { key: 'maxReschedules', label: 'Reschedules online per booking', type: 'number', placeholder: '0', limit: 50, hint: '0: no limit' },
          { key: 'amendFee', label: 'Change fee (£)', type: 'money', placeholder: '0', limit: 10000 },
          { key: 'approval', label: 'Approval from (£)', type: 'money', placeholder: '50', limit: 1000000, hint: 'A change of price from this amount needs someone else’s approval. Refunds always do' },
        ],
      },
      {
        title: 'No-shows',
        fields: [
          { key: 'waitMinutes', label: 'Waiting (minutes)', type: 'number', placeholder: '15', limit: 240 },
          { key: 'airportWaitMinutes', label: 'Waiting at airports (minutes)', type: 'number', placeholder: '60', limit: 240 },
          { key: 'noShowPercent', label: 'Charge (% of the price)', type: 'number', placeholder: '100', limit: 100 },
        ],
      },
      {
        title: 'Exceptions: hours to resolve',
        fields: [
          { key: 'slaP0', label: 'P0 Critical', type: 'number', placeholder: '1', limit: 720 },
          { key: 'slaP1', label: 'P1 High', type: 'number', placeholder: '4', limit: 720 },
          { key: 'slaP2', label: 'P2 Medium', type: 'number', placeholder: '24', limit: 720 },
          { key: 'slaP3', label: 'P3 Low', type: 'number', placeholder: '72', limit: 720 },
          { key: 'slaP4', label: 'P4 Information', type: 'number', placeholder: '168', limit: 720 },
        ],
      },
    ],
  },
  'fleets/hire-rules': {
    key: 'hireRules',
    saved: 'Hire rules saved',
    sections: [
      {
        title: 'All bookings',
        caption: 'Prices on the website include VAT. A markup raises every fare, for all dates or only between the dates set.',
        fields: [
          { key: 'vatPercent', label: 'VAT included (%)', type: 'number', placeholder: '20' },
          { key: 'markupPercent', label: 'Markup (%)', type: 'number', placeholder: '0', hint: '0 means no markup' },
          { key: 'markupFrom', label: 'Markup from', type: 'date', hint: 'Empty: from today' },
          { key: 'markupTo', label: 'Markup until', type: 'date', hint: 'Empty: no end' },
          { key: 'freeWaitingMin', label: 'Free waiting (minutes)', type: 'number', placeholder: '15' },
          { key: 'airportFreeWaitingMin', label: 'Free waiting at airports (minutes)', type: 'number', placeholder: '60', hint: 'After the flight lands' },
        ],
      },
      {
        title: 'Hourly hire',
        caption: 'Charged at the fleet type’s hourly price. Hours that start in its night window are charged with the night surcharge.',
        fields: [
          { key: 'minHours', label: 'Minimum hours', type: 'number', placeholder: '2' },
          { key: 'maxHours', label: 'Maximum hours', type: 'number', placeholder: '12' },
        ],
      },
      {
        title: 'Multi-day hire',
        caption: 'Each day costs the hourly price × hours per day, plus parking per day and the driver’s overnight stay per night. Longer hires get the discount; a deposit is due when booking and the balance before the hire starts.',
        fields: [
          { key: 'mdMinHours', label: 'Minimum hours per day', type: 'number', placeholder: '4' },
          { key: 'mdMaxHours', label: 'Maximum hours per day', type: 'number', placeholder: '12' },
          { key: 'mdDefaultHours', label: 'Default hours per day', type: 'number', placeholder: '8' },
          { key: 'mdMaxDays', label: 'Maximum days', type: 'number', placeholder: '30' },
          { key: 'mdParkingPerDay', label: 'Parking per day (£)', type: 'money', placeholder: '15' },
          { key: 'mdOvernightPerNight', label: 'Driver overnight per night (£)', type: 'money', placeholder: '60' },
          { key: 'mdDiscountMinDays', label: 'Discount from (days)', type: 'number', placeholder: '3' },
          { key: 'mdDiscountPercent', label: 'Discount (%)', type: 'number', placeholder: '10' },
          { key: 'mdDepositPercent', label: 'Deposit (%)', type: 'number', placeholder: '30' },
          { key: 'mdBalanceDaysBefore', label: 'Balance due (days before)', type: 'number', placeholder: '2' },
          { key: 'mdIncludedMiles', label: 'Miles included', type: 'number', placeholder: '175' },
          { key: 'mdExtraMile', label: 'Each extra mile (£)', type: 'money', placeholder: '2.50' },
        ],
      },
      {
        title: 'Intercity transfers',
        caption: 'Added to each Intercity journey in a multi-day plan (website: Build Your Own Itinerary). The deposit and balance above apply to every trip of the plan. 0 = not charged.',
        fields: [
          { key: 'icFuelTolls', label: 'Fuel & motorway tolls (£)', type: 'money', placeholder: '35' },
          { key: 'icDriverLodging', label: 'Driver food & lodging (£)', type: 'money', placeholder: '45' },
        ],
      },
      {
        title: 'Extras',
        caption: 'Offered on the passenger step. One per line: name | price £ | most per booking. Start a line with # to switch it off. Empty: child seat £10, booster seat £15, airport meet & assist £25.',
        fields: [
          { key: 'extras', label: 'Extras', type: 'textarea', full: true, placeholder: 'Child seat | 10 | 3\nBooster seat | 15 | 3\nAirport meet & assist | 25 | 1' },
        ],
      },
    ],
  },
  'leads/settings': {
    key: 'leads',
    saved: 'Lead settings saved',
    sections: [
      {
        title: 'New leads',
        caption: 'Applied when someone adds a lead. Round robin uses active staff with the fewest open leads.',
        fields: [
          { key: 'defaultSource', label: 'Default source', type: 'select', sources: true },
          { key: 'defaultOwner', label: 'Default owner', type: 'select', staff: true },
          { key: 'autoAssign', label: 'Assignment', type: 'select', options: ['Leave unassigned', 'Default owner', 'Round robin'] },
        ],
      },
      {
        title: 'Duplicates',
        caption: 'Stops the same person being entered twice. Block refuses the save. Warn still saves and names the other lead.',
        fields: [
          { key: 'duplicateCheck', label: 'Check for duplicates', type: 'boolean' },
          { key: 'duplicateMatch', label: 'Match on', type: 'select', options: ['Email', 'Phone', 'Email or phone'] },
          { key: 'duplicateAction', label: 'When one is found', type: 'select', options: ['Warn and allow', 'Block'] },
        ],
      },
      {
        title: 'First response',
        caption: 'How quickly a new lead should be contacted, and who is told when that slips.',
        fields: [
          { key: 'responseHours', label: 'Contact within (hours)', type: 'number', required: true },
          { key: 'responseRemind', label: 'Remind the owner', type: 'boolean', hint: 'A reminder while the lead is still New' },
          { key: 'escalateAfterHours', label: 'Escalate after (hours)', type: 'number', required: true },
          { key: 'escalateTo', label: 'Escalate to', type: 'select', options: ['Dispatch desk', 'Sales manager', 'Lead owner'] },
        ],
      },
      {
        title: 'Follow-up',
        caption: 'A lead with no new activity is chased, then treated as stale.',
        fields: [
          { key: 'followUp', label: 'Follow-up reminder', type: 'boolean' },
          { key: 'followUpDays', label: 'Remind after (days)', type: 'number', required: true },
          { key: 'followUpChannel', label: 'Remind by', type: 'select', options: ['Task', 'Email', 'SMS', 'WhatsApp'] },
          { key: 'staleDays', label: 'Stale after (days)', type: 'number', required: true, hint: 'No activity for this long' },
          { key: 'staleAction', label: 'When stale', type: 'select', options: ['Notify owner', 'Mark lost'] },
        ],
      },
      {
        title: 'Qualification',
        caption: 'Checked when Qualify is used. Leave a rule off if that detail is not required yet.',
        fields: [
          { key: 'qualifyPhone', label: 'Require a phone number', type: 'boolean' },
          { key: 'qualifyJourney', label: 'Require pickup and drop-off', type: 'boolean' },
          { key: 'qualifyDate', label: 'Require a travel date', type: 'boolean' },
          { key: 'qualifyMinValue', label: 'Minimum value (£)', type: 'number', hint: '0 means no minimum' },
        ],
      },
      {
        title: 'Conversion and lost leads',
        caption: 'Convert asks for a quotation when that rule is on. Mark lost asks for one of the reasons below.',
        fields: [
          { key: 'convertNeedsQuote', label: 'Require a quotation first', type: 'boolean', hint: 'The lead needs a quotation with the same email' },
          { key: 'lostReason', label: 'Require a lost reason', type: 'boolean' },
          { key: 'lostReasons', label: 'Lost reasons', type: 'textarea', full: true, hint: 'One reason on each line. Mark lost asks the salesperson to choose one.' },
        ],
      },
    ],
  },
  'operators/settings': {
    key: 'operators',
    saved: 'Operator settings saved',
    sections: [
      {
        title: 'Job offers',
        caption: 'How a job is offered to a partner operator',
        fields: [
          { key: 'offerCheapest', label: 'Offer the cheapest first', type: 'boolean', hint: 'The quotation wizard already marks the cheapest price' },
          { key: 'offerWindowMinutes', label: 'Minutes to accept', type: 'number', required: true },
          { key: 'commission', label: 'Partner commission %', type: 'number', required: true, hint: 'Kept back when the settlement is paid' },
        ],
      },
      {
        title: 'Compliance',
        caption: 'An operator with an expired licence can be kept off new jobs',
        fields: [
          { key: 'requireLicence', label: 'Require a valid operator licence', type: 'boolean' },
          { key: 'complianceWarnDays', label: 'Warn this many days before expiry', type: 'number', required: true },
        ],
      },
      {
        title: 'Payouts',
        caption: 'When completed jobs are gathered into a settlement',
        fields: [
          { key: 'payoutCycle', label: 'Payout cycle', type: 'select', options: ['Weekly', 'Fortnightly', 'Monthly'] },
          { key: 'payoutDay', label: 'Pay on day', type: 'number', required: true, hint: 'Day of the week or month, 1 to 28' },
          { key: 'autoSettle', label: 'Create the settlement automatically', type: 'boolean' },
        ],
      },
    ],
  },
  'quotations/settings': {
    key: 'quotations',
    saved: 'Quotation settings saved',
    sections: [
      {
        title: '1 hour reminder',
        caption: 'Sent to the customer one hour after a quotation is emailed',
        fields: [
          { key: 'hour1Enabled', label: '1 hour reminder', type: 'boolean', hint: 'On for every quotation marked Sent' },
          { key: 'hour1Channel', label: 'Send by', type: 'select', options: ['Email', 'SMS', 'WhatsApp'] },
          { key: 'hour1Message', label: 'Message', type: 'textarea', full: true },
        ],
      },
      {
        title: '24 hour reminder',
        caption: 'A second reminder the next day, if the quotation is still unanswered',
        fields: [
          { key: 'hour24Enabled', label: '24 hour reminder', type: 'boolean', hint: 'Only when the status is still Sent' },
          { key: 'hour24Channel', label: 'Send by', type: 'select', options: ['Email', 'SMS', 'WhatsApp'] },
          { key: 'hour24Message', label: 'Message', type: 'textarea', full: true },
        ],
      },
      {
        title: 'WhatsApp follow-up',
        caption: 'A WhatsApp message after the quotation email, on its own timer',
        fields: [
          { key: 'waEnabled', label: 'WhatsApp follow-up', type: 'boolean' },
          { key: 'waAfterHours', label: 'Send after (hours)', type: 'number', required: true },
          { key: 'waMessage', label: 'Message', type: 'textarea', full: true },
        ],
      },
      {
        title: 'Discount offer trigger',
        caption: 'Optional. Offer a discount when a sent quotation has had no reply',
        fields: [
          { key: 'discountEnabled', label: 'Discount offer', type: 'boolean', hint: 'Leave off if you never want an automatic discount' },
          { key: 'discountAfterHours', label: 'Offer after (hours)', type: 'number', required: true },
          { key: 'discountKind', label: 'Type', type: 'select', options: ['Percent', 'Fixed'] },
          { key: 'discountValue', label: 'Amount', type: 'number', hint: '10 is 10%, or £10 when the type is Fixed' },
          { key: 'discountCode', label: 'Code' },
          { key: 'discountMessage', label: 'Message', type: 'textarea', full: true },
        ],
      },
      {
        title: 'Operator call reminder',
        caption: 'Reminds the desk to phone the customer about an open quotation',
        fields: [
          { key: 'callEnabled', label: 'Operator call reminder', type: 'boolean' },
          { key: 'callAfterHours', label: 'Remind after (hours)', type: 'number', required: true },
          { key: 'callWho', label: 'Remind', type: 'select', options: ['Dispatch desk', 'Quotation owner', 'Accounts'] },
          { key: 'callScript', label: 'Call note', type: 'textarea', full: true },
        ],
      },
      {
        title: 'Negotiation rules',
        caption: 'A price offered outside these limits waits for a manager before the customer sees it',
        fields: [
          { key: 'negMaxDiscount', label: 'Largest discount without approval (%)', type: 'number', hint: 'Counted from the price first sent. 10 means up to 10% off' },
          { key: 'negFloorPercent', label: 'Lowest price (% of calculated fare)', type: 'number', hint: '85 means never below 85% of the price engine fare. 0 turns it off' },
          { key: 'negMaxRounds', label: 'Rounds before approval', type: 'number', hint: 'Offers from either side. Later offers need a manager' },
          { key: 'negExpire', label: 'Expire open quotations', type: 'boolean', hint: 'Sent or negotiating quotations close as Expired after their valid-until date' },
        ],
      },
    ],
  },
  'drivers/compliance-settings': {
    key: 'compliance',
    saved: 'Compliance settings saved',
    sections: [
      {
        title: 'Warning windows',
        caption: 'How many days before expiry a document shows as due',
        fields: [
          { key: 'pcoWarnDays', label: 'PCO licence (days)', type: 'number', required: true },
          { key: 'licenceWarnDays', label: 'Driving licence (days)', type: 'number', required: true },
          { key: 'motWarnDays', label: 'Vehicle MOT (days)', type: 'number', required: true },
          { key: 'insuranceWarnDays', label: 'Vehicle insurance (days)', type: 'number', required: true },
        ],
      },
      {
        title: 'Reminders',
        fields: [
          { key: 'reminderChannel', label: 'Send reminders by', type: 'select', options: ['Email', 'SMS', 'WhatsApp'] },
          { key: 'repeatEveryDays', label: 'Repeat every (days)', type: 'number' },
          { key: 'autoReminders', label: 'Send reminders automatically', type: 'boolean', hint: 'Daily at 09:00 for anything inside the warning window' },
          { key: 'notifyAdmins', label: 'Copy admins on reminders', type: 'boolean' },
          { key: 'blockExpired', label: 'Block jobs for drivers with expired documents', type: 'boolean', hint: 'They won’t appear when assigning a driver' },
        ],
      },
    ],
  },
  'webcms/header-footer': {
    key: 'headerFooter',
    saved: 'Header & footer saved',
    sections: [
      {
        title: 'Header',
        fields: [
          { key: 'phone', label: 'Phone', type: 'tel' },
          { key: 'email', label: 'Email', type: 'email' },
          { key: 'whatsapp', label: 'WhatsApp number', type: 'tel' },
          { key: 'headerCta', label: 'Button text' },
          { key: 'topBar', label: 'Top bar message', full: true },
        ],
      },
      {
        title: 'Footer',
        fields: [
          { key: 'footerAbout', label: 'About text', type: 'textarea' },
          { key: 'address', label: 'Address', full: true },
          { key: 'copyright', label: 'Copyright line', full: true },
          { key: 'showTrustpilot', label: 'Show Trustpilot badge', type: 'boolean' },
        ],
      },
      {
        title: 'Social networks',
        fields: [{ key: 'socials', label: 'Social networks', type: 'socials' }],
      },
      {
        title: 'Newsletter',
        caption: 'The “Stay connected” strip above the footer on every page.',
        fields: [
          { key: 'newsletterShow', label: 'Show the newsletter strip', type: 'boolean' },
          { key: 'newsletterEyebrow', label: 'Small line above', placeholder: 'Stay Connected' },
          { key: 'newsletterHeading', label: 'Heading', type: 'textarea', placeholder: 'Get Exclusive Offers & Travel Insights', hint: 'A new line starts a new line on wide screens' },
          { key: 'newsletterText', label: 'Text', type: 'textarea' },
          { key: 'newsletterPlaceholder', label: 'Email box hint', placeholder: 'Enter your email address' },
          { key: 'newsletterNote', label: 'Note under the box', placeholder: 'We respect your privacy. Unsubscribe at any time.' },
        ],
      },
      {
        title: 'Footer apps',
        fields: [
          { key: 'appUsersAndroid', label: 'Customer app · Google Play', type: 'url', full: true },
          { key: 'appUsersIos', label: 'Customer app · App Store', type: 'url', full: true },
          { key: 'appDriversAndroid', label: 'Driver app · Google Play', type: 'url', full: true },
          { key: 'appDriversIos', label: 'Driver app · App Store', type: 'url', full: true },
        ],
      },
    ],
  },
  'master/settings': {
    key: 'master',
    saved: 'Master settings saved',
    sections: [
      {
        title: 'Regional',
        fields: [
          { key: 'currency', label: 'Currency', type: 'select', options: ['GBP', 'EUR', 'USD'] },
          { key: 'timezone', label: 'Time zone', type: 'select', options: ['Europe/London', 'Europe/Paris', 'UTC'] },
          { key: 'dateFormat', label: 'Date format', type: 'select', options: ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'] },
          { key: 'distanceUnit', label: 'Distance', type: 'select', options: ['Miles', 'Kilometres'] },
        ],
      },
      {
        title: 'Booking rules',
        fields: [
          { key: 'minNoticeHours', label: 'Minimum notice (hours)', type: 'number' },
          { key: 'maxAdvanceDays', label: 'Book up to (days ahead)', type: 'number' },
          { key: 'cancelFreeHours', label: 'Free cancellation (hours before)', type: 'number' },
          { key: 'cancelFeePercent', label: 'Late cancellation fee %', type: 'percent' },
          { key: 'childSeatFee', label: 'Child seat (£)', type: 'money' },
          { key: 'extraStopFee', label: 'Extra stop (£)', type: 'money' },
          { key: 'bookingEmail', label: 'Booking notifications to', type: 'email', full: true },
          { key: 'allowGuestCheckout', label: 'Allow guest checkout', type: 'boolean' },
          { key: 'requireFlightNumber', label: 'Require a flight number for airport pickups', type: 'boolean' },
        ],
      },
    ],
  },
}
