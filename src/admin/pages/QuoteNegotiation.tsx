import { useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, BellRing, CheckCircle2, Clock, ShieldAlert } from 'lucide-react'
import { useAdmin } from '../store'
import type { Rec } from '../types'
import {
  DECLINE_REASONS,
  FOLLOW_UP_CHANNELS,
  OFFER_CHANNELS,
  acceptQuote,
  addFollowUp,
  declineQuote,
  decideOffer,
  makeOffer,
  reopenQuote,
  updateFollowUp,
  withdrawOffer,
} from '../quoteApi'
import { firstPrice, followUpColor, isOpenQuote, negotiatedOff, negotiationRules, offerBreaches, offerStatusColor, quoteStatusColor } from '../quotes'
import { Button, Chip, Field, Input, SelectInput, Sheet, Tabs, TextArea, fmtDate, fmtTime, money } from '../ui'

const APPROVE = 'quotation:approve'

/** Local `YYYY-MM-DDTHH:mm` for a datetime input, `hours` from now. */
function localIn(hours: number) {
  const d = new Date(Date.now() + hours * 3_600_000)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

const when = (s: unknown) => (s ? `${fmtDate(String(s))}, ${fmtTime(String(s))}` : '')

/**
 * The negotiation on one quotation: offers back and forth, manager approval for prices outside the
 * limits, the customer's answer, and the follow-ups that keep it moving.
 */
export function QuoteNegotiationSheet({ quote: picked, onClose }: { quote: Rec | null; onClose: () => void }) {
  const { data, session, actions, notify } = useAdmin()
  const ref = String(picked?.ref ?? '')
  // Always show the freshest copy: every step reloads the quotations
  const quote = useMemo(() => (picked ? ((data.records.quotations ?? []).find((q) => q.ref === ref) ?? picked) : null), [data.records.quotations, picked, ref])
  const offers = useMemo(() => (data.records.quotationOffers ?? []).filter((o) => o.quoteRef === ref).sort((a, b) => Number(b.id) - Number(a.id)), [data.records.quotationOffers, ref])
  const followUps = useMemo(() => (data.records.quotationFollowUps ?? []).filter((f) => f.quoteRef === ref).sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt))), [data.records.quotationFollowUps, ref])
  const rules = negotiationRules(data.forms.quotations)
  const canApprove = !!session?.permissions?.includes(APPROVE) || session?.role === 'Super admin'
  const live = !!session?.apiId

  const [tab, setTab] = useState<'offer' | 'outcome' | 'follow'>('offer')
  const [party, setParty] = useState<'Customer' | 'Company'>('Customer')
  const [amount, setAmount] = useState('')
  const [channel, setChannel] = useState<string>('Phone')
  const [note, setNote] = useState('')
  const [reason, setReason] = useState<string>(DECLINE_REASONS[0])
  const [until, setUntil] = useState(localIn(24 * 7).slice(0, 10))
  const [fuTitle, setFuTitle] = useState('Call the customer')
  const [fuChannel, setFuChannel] = useState<string>('Phone')
  const [fuDue, setFuDue] = useState(localIn(2))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now] = useState(() => Date.now())

  if (!quote) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>

  const id = Number(quote.id)
  const status = String(quote.status || 'Draft')
  const open = isOpenQuote(quote)
  const pending = quote.approval === 'Pending'
  const price = Number(quote.price) || 0
  const first = firstPrice(quote)
  const calculated = Number(quote.calculated) || 0
  const given = negotiatedOff(quote)
  const counter = offers.find((o) => o.party === 'Customer' && o.status === 'Open')
  const value = Number(amount)
  const valid = Number.isFinite(value) && value >= 1
  const nextRound = (Number(quote.rounds) || 0) + 1
  const breaches = party === 'Company' && valid ? offerBreaches(quote, value, nextRound, rules) : []

  async function run(label: string, task: () => Promise<unknown>, after?: () => void) {
    if (busy) return
    if (!live) {
      setError('Sign in with your staff account to negotiate. Demo data has no server to record it.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await task()
      await actions.reloadQuotes()
      notify(label)
      after?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work')
    } finally {
      setBusy(false)
    }
  }

  const submitOffer = () =>
    run(
      party === 'Customer' ? `Counter offer of ${money(value)} recorded` : breaches.length && !canApprove ? `Offer of ${money(value)} sent for approval` : `Offer of ${money(value)} recorded`,
      () => makeOffer(id, { party, amount: value, channel, ...(note.trim() ? { note: note.trim() } : {}) }),
      () => {
        setAmount('')
        setNote('')
      },
    )

  return (
    <Sheet
      open
      onClose={onClose}
      title="Negotiation"
      sub={`${String(quote.name)} · ${ref}`}
      width={560}
      footer={
        <Button variant="plain" className="ml-auto" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Where the price stands */}
        <div className="flex flex-wrap items-center gap-2">
          <Chip color={quoteStatusColor[status] ?? 'var(--sys-gray)'}>{status}</Chip>
          {pending && <Chip color="var(--sys-orange)">Waiting for approval</Chip>}
          <span className="text-[12.5px] text-muted">Round {Number(quote.rounds) || 0} · version {Number(quote.version) || 1}</span>
          {quote.validUntil ? <span className="text-[12.5px] text-muted">· valid until {fmtDate(String(quote.validUntil))}</span> : null}
        </div>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ['First sent', money(first)],
            [status === 'Accepted' || status === 'Converted' ? 'Agreed' : 'Current price', money(Number(quote.agreedPrice) || price)],
            ['Calculated fare', calculated ? money(calculated) : '—'],
            ['Discount given', given.off ? `${money(given.off)} (${given.percent.toFixed(1)}%)` : '—'],
          ].map(([label, v]) => (
            <div key={label} className="rounded-[14px] bg-[var(--fill)] px-3 py-2.5">
              <dt className="text-[11px] font-medium uppercase tracking-[0.05em] text-muted">{label}</dt>
              <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[12px] leading-snug text-muted">
          Limits: up to {rules.maxDiscount}% off without approval{rules.floorPercent > 0 ? `, never below ${rules.floorPercent}% of the calculated fare` : ''}, {rules.maxRounds} rounds. {canApprove ? 'You can approve offers outside them.' : 'Offers outside them go to a manager.'}
        </p>
        {status === 'Draft' && <p className="rounded-[12px] bg-[var(--fill)] px-3 py-2.5 text-[13px]">Send the quotation to the customer first. Negotiation starts once they have it.</p>}
        {error && (
          <p role="alert" className="rounded-[12px] bg-[color-mix(in_srgb,var(--sys-red)_12%,transparent)] px-3 py-2.5 text-[13px] text-[var(--sys-red)]">
            {error}
          </p>
        )}

        <Tabs
          id="neg-tab"
          label="Negotiation"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'offer', label: 'Offers' },
            { value: 'outcome', label: 'Outcome' },
            { value: 'follow', label: `Follow-ups${followUps.filter((f) => f.status === 'Due').length ? ` (${followUps.filter((f) => f.status === 'Due').length})` : ''}` },
          ]}
        />

        {tab === 'offer' && (
          <div className="flex flex-col gap-4">
            {open && !pending && (
              <div className="rounded-[16px] border border-[var(--hair)] p-3.5">
                <div className="mb-3 flex gap-1.5">
                  {(['Customer', 'Company'] as const).map((p) => (
                    <Button key={p} variant={party === p ? 'primary' : 'plain'} className="h-8 px-3 text-[12.5px]" onClick={() => setParty(p)}>
                      {p === 'Customer' ? 'Customer’s counter offer' : 'Our new price'}
                    </Button>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Amount (£)" error={amount && !valid ? 'Enter an amount of £1 or more' : undefined}>
                    <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={price ? String(price) : ''} />
                  </Field>
                  <Field label={party === 'Customer' ? 'They told us by' : 'We tell them by'}>
                    <SelectInput value={channel} onChange={(e) => setChannel(e.target.value)}>
                      {OFFER_CHANNELS.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </SelectInput>
                  </Field>
                  <Field label="Note" className="sm:col-span-2" hint={party === 'Customer' ? 'What they said, e.g. “has a quote for £220 elsewhere”' : 'Why this price, for the record'}>
                    <TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                  </Field>
                </div>
                {party === 'Company' && valid && (
                  <p className={`mt-2 flex items-start gap-1.5 text-[12.5px] ${breaches.length ? 'text-[var(--sys-orange)]' : 'text-muted'}`}>
                    {breaches.length ? <ShieldAlert size={14} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[var(--sys-green)]" />}
                    {breaches.length ? `${canApprove ? 'Outside the limits, approved by you as you send it' : 'Needs a manager'}: ${breaches.join('; ')}.` : `Within the limits. The quotation moves to ${money(value)} as version ${(Number(quote.version) || 1) + 1}.`}
                  </p>
                )}
                {party === 'Customer' && valid && price > 0 && <p className="mt-2 text-[12.5px] text-muted">Gap to our price: {money(Math.round((price - value) * 100) / 100)}.</p>}
                <div className="mt-3 flex justify-end">
                  <Button disabled={!valid || busy} onClick={() => void submitOffer()}>
                    {party === 'Customer' ? 'Record counter offer' : breaches.length && !canApprove ? 'Send for approval' : 'Offer this price'}
                  </Button>
                </div>
              </div>
            )}
            {pending && <p className="rounded-[12px] bg-[color-mix(in_srgb,var(--sys-orange)_12%,transparent)] px-3 py-2.5 text-[13px]">A price below the limits is waiting for a manager. The customer still sees {money(price)} until it is approved.</p>}

            <ol className="ml-1.5 border-l border-[var(--hair)]">
              {offers.map((o) => {
                const mine = o.party === 'Company'
                const waiting = o.status === 'Pending approval'
                return (
                  <li key={String(o.id)} className="relative pb-4 pl-5 last:pb-0">
                    <span aria-hidden className="absolute -left-[5px] top-[7px] size-[9px] rounded-full ring-2 ring-[var(--raised)]" style={{ background: offerStatusColor[String(o.status)] ?? 'var(--sys-gray)' }} />
                    <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold">
                      {mine ? <ArrowDownRight size={14} className="text-[var(--sys-indigo)]" /> : <ArrowUpRight size={14} className="text-[var(--sys-teal)]" />}
                      {mine ? 'We offered' : 'Customer offered'} {money(Number(o.amount) || 0)}
                      <Chip color={offerStatusColor[String(o.status)] ?? 'var(--sys-gray)'}>{String(o.status)}</Chip>
                    </p>
                    <p className="mt-0.5 text-[12.5px] leading-snug text-muted">
                      {[`Round ${String(o.round)}`, `our price was ${money(Number(o.previous) || 0)}`, o.channel ? `by ${String(o.channel)}` : '', o.by ? `logged by ${String(o.by)}` : ''].filter(Boolean).join(' · ')}
                    </p>
                    {o.note ? <p className="mt-1 text-[12.5px]">{String(o.note)}</p> : null}
                    {o.approvalWhy ? <p className="mt-1 text-[12px] text-[var(--sys-orange)]">Outside the limits: {String(o.approvalWhy)}</p> : null}
                    {o.decidedBy && !waiting ? (
                      <p className="mt-1 text-[12px] text-muted">
                        {o.status === 'Refused' ? 'Refused' : o.status === 'Withdrawn' ? 'Withdrawn' : 'Decided'} by {String(o.decidedBy)}
                        {o.decisionNote ? `: ${String(o.decisionNote)}` : ''}
                      </p>
                    ) : null}
                    <p className="mt-1 text-[11.5px] tabular-nums text-muted">{when(o.at)}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {waiting && canApprove && o.by !== session?.name && (
                        <>
                          <Button className="h-8 px-3 text-[12px]" disabled={busy} onClick={() => void run('Offer approved', () => decideOffer(Number(o.id), 'Approve', note.trim() || undefined))}>
                            Approve
                          </Button>
                          <Button variant="danger" className="h-8 px-3 text-[12px]" disabled={busy} onClick={() => void run('Offer refused', () => decideOffer(Number(o.id), 'Refuse', note.trim() || undefined))}>
                            Refuse
                          </Button>
                        </>
                      )}
                      {waiting && (o.by === session?.name || !canApprove) && (
                        <Button variant="plain" className="h-8 px-3 text-[12px]" disabled={busy} onClick={() => void run('Offer withdrawn', () => withdrawOffer(Number(o.id)))}>
                          Withdraw
                        </Button>
                      )}
                      {open && !pending && o === counter && (
                        <>
                          <Button className="h-8 px-3 text-[12px]" disabled={busy} onClick={() => void run(`Accepted at ${money(Number(o.amount))}`, () => acceptQuote(id, { offerId: Number(o.id) }))}>
                            Accept their price
                          </Button>
                          <Button
                            variant="plain"
                            className="h-8 px-3 text-[12px]"
                            onClick={() => {
                              setParty('Company')
                              setAmount(String(Math.round(((Number(o.amount) + price) / 2) * 100) / 100))
                            }}
                          >
                            Meet in the middle
                          </Button>
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
              {!offers.length && <li className="pl-5 text-[13px] text-muted">No offers yet. Record the customer’s counter offer, or offer a new price.</li>}
            </ol>
          </div>
        )}

        {tab === 'outcome' && (
          <div className="flex flex-col gap-4">
            {open ? (
              <>
                <div className="rounded-[16px] border border-[var(--hair)] p-3.5">
                  <p className="text-[13.5px] font-semibold">Customer accepts {money(price)}</p>
                  <p className="mt-0.5 text-[12.5px] text-muted">Stops the reminders and readies the quotation to convert into a booking at this price.</p>
                  <div className="mt-3 flex justify-end">
                    <Button disabled={busy || pending} onClick={() => void run(`Accepted at ${money(price)}`, () => acceptQuote(id))}>
                      Mark accepted
                    </Button>
                  </div>
                </div>
                <div className="rounded-[16px] border border-[var(--hair)] p-3.5">
                  <p className="text-[13.5px] font-semibold">Customer declines</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Field label="Reason">
                      <SelectInput value={reason} onChange={(e) => setReason(e.target.value)}>
                        {DECLINE_REASONS.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </SelectInput>
                    </Field>
                    <Field label="Note" hint="Optional">
                      <Input value={note} onChange={(e) => setNote(e.target.value)} />
                    </Field>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <Button variant="danger" disabled={busy} onClick={() => void run('Marked declined', () => declineQuote(id, reason, note.trim() || undefined), () => setNote(''))}>
                      Mark declined
                    </Button>
                  </div>
                </div>
              </>
            ) : status === 'Declined' || status === 'Expired' ? (
              <div className="rounded-[16px] border border-[var(--hair)] p-3.5">
                <p className="text-[13.5px] font-semibold">
                  {status}
                  {quote.declineReason && quote.declineReason !== status ? `: ${String(quote.declineReason)}` : ''}
                </p>
                <p className="mt-0.5 text-[12.5px] text-muted">If the customer comes back, reopen it with a new valid-until date. Reminders start again.</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Valid until">
                    <Input type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
                  </Field>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button disabled={busy || !until} onClick={() => void run('Reopened for negotiation', () => reopenQuote(id, until))}>
                    Reopen
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-[13px] text-muted">
                {status === 'Accepted' ? `Accepted at ${money(Number(quote.agreedPrice) || price)}. Use Convert to booking on the quotation.` : status === 'Converted' ? 'Converted to a booking.' : 'Send the quotation first.'}
              </p>
            )}
          </div>
        )}

        {tab === 'follow' && (
          <div className="flex flex-col gap-4">
            <ol className="flex flex-col gap-2">
              {followUps.map((f) => {
                const active = f.status === 'Scheduled' || f.status === 'Due'
                const late = active && Date.parse(String(f.dueAt)) < now
                return (
                  <li key={String(f.id)} className="rounded-[14px] border border-[var(--hair)] px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <BellRing size={14} className="text-muted" />
                      <span className="text-[13.5px] font-semibold">{String(f.title)}</span>
                      <Chip color={late ? 'var(--sys-orange)' : (followUpColor[String(f.status)] ?? 'var(--sys-gray)')}>{late && f.status === 'Scheduled' ? 'Due' : String(f.status)}</Chip>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-muted">
                      <Clock size={12} /> {when(f.dueAt)} · {String(f.channel)}
                      {f.assignee ? ` · ${String(f.assignee)}` : ''}
                    </p>
                    {f.message ? <p className="mt-1 text-[12.5px]">{String(f.message)}</p> : null}
                    {f.note || f.doneBy ? <p className="mt-1 text-[12px] text-muted">{[f.doneBy ? `by ${String(f.doneBy)}` : '', String(f.note ?? '')].filter(Boolean).join(' · ')}</p> : null}
                    {active && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Button className="h-8 px-3 text-[12px]" disabled={busy} onClick={() => void run('Follow-up done', () => updateFollowUp(Number(f.id), { status: 'Done' }))}>
                          Done
                        </Button>
                        <Button variant="plain" className="h-8 px-3 text-[12px]" disabled={busy} onClick={() => void run('Follow-up skipped', () => updateFollowUp(Number(f.id), { status: 'Skipped' }))}>
                          Skip
                        </Button>
                        <Button variant="plain" className="h-8 px-3 text-[12px]" disabled={busy} onClick={() => void run('Moved to tomorrow', () => updateFollowUp(Number(f.id), { dueAt: new Date(Date.now() + 86_400_000).toISOString() }))}>
                          Tomorrow
                        </Button>
                      </div>
                    )}
                  </li>
                )
              })}
              {!followUps.length && <li className="text-[13px] text-muted">No follow-ups. They are planned from the quotation settings when the quotation is sent.</li>}
            </ol>
            {open && (
              <div className="rounded-[16px] border border-[var(--hair)] p-3.5">
                <p className="mb-3 text-[13.5px] font-semibold">Add a follow-up</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="What" className="sm:col-span-2">
                    <Input value={fuTitle} onChange={(e) => setFuTitle(e.target.value)} />
                  </Field>
                  <Field label="By">
                    <SelectInput value={fuChannel} onChange={(e) => setFuChannel(e.target.value)}>
                      {FOLLOW_UP_CHANNELS.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </SelectInput>
                  </Field>
                  <Field label="When">
                    <Input type="datetime-local" value={fuDue} onChange={(e) => setFuDue(e.target.value)} />
                  </Field>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button disabled={busy || !fuTitle.trim() || !fuDue} onClick={() => void run('Follow-up added', () => addFollowUp({ quoteRef: ref, title: fuTitle.trim(), channel: fuChannel, dueAt: new Date(fuDue).toISOString() }))}>
                    Add follow-up
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Sheet>
  )
}
