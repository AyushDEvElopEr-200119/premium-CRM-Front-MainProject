import { useEffect, useRef, useState, type ReactNode } from 'react'
import { apiSend } from '../authApi'
import { Button, Field, Input, SelectInput, Sheet, Switch, TextArea } from '../ui'
import { cancelBooking, cancelPreview, cash, errorText, previewAmendment, rebook, reportNoShow, requestAmendment, requestRefund, supplyFailure, timeline, ukInput, ukIso, words, type AmendPreview, type CancelPreview, type TimelineEvent } from '../reports/reportsApi'

/** What staff do to a booking after it is made (Part 42): change, cancel, no-show, refund, rebook, supplier failure. */

export type ActionKind = 'amend' | 'cancel' | 'noshow' | 'refund' | 'rebook' | 'failure' | 'timeline'
export type ActionBooking = { id: string; reference: string; status: string; pickupAt: string; pickupAddress: string; dropoffAddress: string | null; hours: number | null; passengers: number; luggage: number; flightNumber: string | null; totalMinor: number | string; currency: string }
type Props = { b: ActionBooking; whole?: boolean; onClose: () => void; onDone: (message: string) => void }

/** A form in a sheet: one way to send, its errors, and no double sending. */
function FormSheet({ title, sub, confirm, danger, busyText = 'Saving…', disabled, onClose, send, children }: { title: string; sub?: ReactNode; confirm: string; danger?: boolean; busyText?: string; disabled?: boolean; onClose: () => void; send: () => Promise<string | void>; children: ReactNode }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Sheet
      open
      width={560}
      onClose={() => !busy && onClose()}
      title={title}
      sub={sub}
      onSubmit={() => {
        if (busy) return
        setBusy(true)
        setError('')
        send()
          .then((problem) => problem && (setError(problem), setBusy(false)))
          .catch((e) => {
            setError(errorText(e))
            setBusy(false)
          })
      }}
      footer={
        <>
          <span role="alert" className="self-center text-[12.5px] text-[var(--sys-red)]">{error}</span>
          <Button variant="plain" className="ml-auto" disabled={busy} onClick={onClose}>Back</Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={busy || disabled}>{busy ? busyText : confirm}</Button>
        </>
      }
    >
      <div className="grid gap-4">{children}</div>
    </Sheet>
  )
}

export function BookingAction({ kind, ...p }: Props & { kind: ActionKind }) {
  if (kind === 'amend') return <Amend {...p} />
  if (kind === 'cancel') return <Cancel {...p} />
  if (kind === 'noshow') return <NoShow {...p} />
  if (kind === 'refund') return <RefundForm {...p} />
  if (kind === 'rebook') return <Rebook {...p} />
  if (kind === 'failure') return <Failure {...p} />
  return <Timeline {...p} />
}

export type Place = { address: string; lat: number; lng: number; type?: string }
type Suggestion = { id: string; name: string; detail?: string; location?: Place & { name?: string } }

/** An address from the same places as the website, so it can be priced. */
export function PlaceInput({ label, value, onPick }: { label: string; value: string; onPick: (p: Place | null) => void }) {
  const [text, setText] = useState(value)
  const [list, setList] = useState<Suggestion[]>([])
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const token = useRef(Math.random().toString(36).slice(2) + Date.now().toString(36))
  useEffect(() => {
    if (!open || text.trim().length < 2) return setList([])
    let live = true
    const t = setTimeout(() => {
      apiSend<{ suggestions: Suggestion[] }>(`/api/v1/transfers/places/autocomplete?q=${encodeURIComponent(text.trim())}&sessionToken=${token.current}`)
        .then((r) => live && (setList(r.suggestions.slice(0, 6)), setNote('')))
        .catch(() => live && setNote('Addresses could not be looked up.'))
    }, 300)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [text, open])
  async function pick(s: Suggestion) {
    setOpen(false)
    try {
      const l = s.location ?? (await apiSend<Place>(`/api/v1/transfers/places/${encodeURIComponent(s.id)}?sessionToken=${token.current}`))
      setText(l.address)
      setNote('')
      onPick({ address: l.address, lat: l.lat, lng: l.lng, ...(l.type ? { type: l.type } : {}) })
    } catch {
      setNote('That address could not be read. Choose another.')
    }
  }
  return (
    <Field label={label} hint={note || (open && text !== value ? 'Choose one from the list' : undefined)} group>
      <Input aria-label={label} value={text} autoComplete="off" onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 200)} onChange={(e) => { setText(e.target.value); setOpen(true); onPick(null) }} />
      {open && list.length > 0 && text !== value && (
        <ul className="overflow-hidden rounded-[12px] ring-1 ring-inset ring-[var(--hair)]">
          {list.map((s) => <li key={s.id}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void pick(s)} className="block w-full px-3 py-2 text-left text-[12.5px] hover:bg-[var(--tint-2)]">{s.name}{s.detail ? <span className="text-muted"> · {s.detail}</span> : null}</button></li>)}
        </ul>
      )}
    </Field>
  )
}

function Amend({ b, onClose, onDone }: Props) {
  const [when, setWhen] = useState(ukInput(b.pickupAt))
  const [pickup, setPickup] = useState<Place | null>(null)
  const [dropoff, setDropoff] = useState<Place | null>(null)
  const [hours, setHours] = useState(String(b.hours ?? ''))
  const [passengers, setPassengers] = useState(String(b.passengers))
  const [luggage, setLuggage] = useState(String(b.luggage))
  const [flight, setFlight] = useState(b.flightNumber ?? '')
  const [source, setSource] = useState('PHONE')
  const [reason, setReason] = useState('')
  const [byHand, setByHand] = useState('')
  const [fee, setFee] = useState(false)
  const [seen, setSeen] = useState<{ key: string; p: AmendPreview } | null>(null)

  const body = {
    reason: reason.trim() || 'Asked for by the customer',
    source,
    ...(when !== ukInput(b.pickupAt) ? { pickupAt: ukIso(when) } : {}),
    ...(pickup ? { pickup } : {}),
    ...(dropoff ? { dropoff } : {}),
    ...(hours && Number(hours) !== b.hours ? { hours: Number(hours) } : {}),
    ...(Number(passengers) !== b.passengers ? { passengers: Number(passengers) } : {}),
    ...(Number(luggage) !== b.luggage ? { luggage: Number(luggage) } : {}),
    ...(flight.trim().toUpperCase() !== (b.flightNumber ?? '') ? { flightNumber: flight.trim().toUpperCase() } : {}),
    ...(byHand.trim() ? { totalMinor: Math.round(Number(byHand) * 100) } : {}),
    ...(fee ? { chargeFee: true } : {}),
  }
  const key = JSON.stringify(body)
  const shown = seen?.key === key ? seen.p : null

  return (
    <FormSheet
      title={`Change ${b.reference}`}
      sub="The original stays on record. Check the price first."
      confirm={shown ? (shown.needsApproval ? 'Send for approval' : 'Apply the change') : 'Check the price'}
      busyText="Checking…"
      onClose={onClose}
      send={async () => {
        if (reason.trim().length < 3) return 'Say why it is changed'
        if (!ukIso(when)) return 'Enter the date and time'
        if (byHand.trim() && !(Number(byHand) >= 0)) return 'The price must be a number'
        if (!shown) {
          setSeen({ key, p: await previewAmendment(b.id, body) })
          return ' '
        }
        const made = await requestAmendment(b.id, { ...body, acceptTotalMinor: shown.priceAfter + shown.feeMinor })
        onDone(made.status === 'IMPLEMENTED' ? `${b.reference} changed` : `Change of ${b.reference} sent for approval`)
      }}
    >
      <Field label="Date and time (London)"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
      <PlaceInput label="Pickup" value={b.pickupAddress} onPick={setPickup} />
      {b.dropoffAddress !== null && <PlaceInput label="Destination" value={b.dropoffAddress} onPick={setDropoff} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Passengers"><Input type="number" min={1} value={passengers} onChange={(e) => setPassengers(e.target.value)} /></Field>
        <Field label="Bags"><Input type="number" min={0} value={luggage} onChange={(e) => setLuggage(e.target.value)} /></Field>
        {b.hours !== null ? <Field label="Hours"><Input type="number" min={1} value={hours} onChange={(e) => setHours(e.target.value)} /></Field> : <Field label="Flight"><Input value={flight} maxLength={8} placeholder="BA117" onChange={(e) => setFlight(e.target.value)} /></Field>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="How was it asked for?"><SelectInput value={source} onChange={(e) => setSource(e.target.value)}>{['PHONE', 'EMAIL', 'WHATSAPP', 'SALES', 'CORPORATE', 'AGENT', 'OPERATIONS', 'FLIGHT'].map((s) => <option key={s} value={s}>{words(s)}</option>)}</SelectInput></Field>
        <Field label="Agreed price (£, optional)" hint="Instead of the calculated one"><Input inputMode="decimal" value={byHand} onChange={(e) => setByHand(e.target.value)} /></Field>
      </div>
      <Field label="Reason"><Input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></Field>
      <Switch checked={fee} onChange={setFee} label="Charge the change fee" />
      {shown && (
        <div role="status" className="rounded-[14px] bg-[var(--tint-1)] px-4 py-3 text-[13px]">
          <p className="font-semibold">{shown.changes.join(', ')}</p>
          <p className="mt-1 tabular-nums">{cash(shown.priceBefore, shown.currency)} → {cash(shown.priceAfter + shown.feeMinor, shown.currency)} <span className="text-muted">{shown.differenceMinor ? `(${shown.differenceMinor > 0 ? '+' : '−'}${cash(Math.abs(shown.differenceMinor), shown.currency)})` : '(same price)'}</span></p>
          {shown.impact.map((x) => <p key={x} className="mt-1 text-[12.5px] text-muted">{x}</p>)}
          {shown.needsApproval && <p className="mt-1 text-[12.5px]">Someone else has to approve it, under Reporting → Booking Report → Amendments.</p>}
        </div>
      )}
    </FormSheet>
  )
}

function Cancel({ b, whole = false, onClose, onDone }: Props) {
  const [side, setSide] = useState('CUSTOMER')
  const [reason, setReason] = useState('')
  const [p, setP] = useState<CancelPreview | null>(null)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    let live = true
    setP(null)
    setProblem('')
    cancelPreview(b.id, side, whole).then((x) => live && setP(x)).catch((e) => live && setProblem(errorText(e)))
    return () => {
      live = false
    }
  }, [b.id, side, whole])
  return (
    <FormSheet
      title={`Cancel ${b.reference}${whole ? ' and all its days' : ''}`}
      confirm="Cancel booking"
      danger
      disabled={!p}
      onClose={onClose}
      send={async () => {
        if (reason.trim().length < 3) return 'Say why it is cancelled'
        await cancelBooking(b.id, whole, { reason: reason.trim(), initiator: side })
        onDone(`${b.reference} cancelled`)
      }}
    >
      <Field label="Whose side?" hint="The customer is charged only when it is theirs"><SelectInput value={side} onChange={(e) => setSide(e.target.value)}>{['CUSTOMER', 'OPERATIONS', 'SUPPLIER', 'DRIVER', 'SYSTEM'].map((s) => <option key={s} value={s}>{words(s)}</option>)}</SelectInput></Field>
      <Field label="Reason"><TextArea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></Field>
      {problem && <p role="alert" className="text-[12.5px] text-[var(--sys-red)]">{problem}</p>}
      {p && (
        <dl className="grid grid-cols-2 gap-y-1.5 rounded-[14px] bg-[var(--tint-1)] px-4 py-3 text-[13px]">
          <dt className="text-muted">Price{p.trips > 1 ? ` of ${p.trips} trips` : ''}</dt><dd className="text-right tabular-nums">{cash(p.bookingValue, p.currency)}</dd>
          <dt className="text-muted">Cancellation charge</dt><dd className="text-right font-semibold tabular-nums">{cash(p.chargeMinor, p.currency)}</dd>
          <dt className="text-muted">Paid so far</dt><dd className="text-right tabular-nums">{cash(p.paidMinor, p.currency)}</dd>
          <dt className="text-muted">To refund</dt><dd className="text-right tabular-nums">{cash(p.refundMinor, p.currency)}</dd>
          {p.dueMinor > 0 && <><dt className="text-muted">Still to pay</dt><dd className="text-right tabular-nums">{cash(p.dueMinor, p.currency)}</dd></>}
          <dd className="col-span-2 text-[12px] text-muted">{p.free ? 'Free of charge.' : `Less than ${p.policy.freeCancelHours} hours before pickup: ${p.policy.lateCancelPercent}% of the price.`}</dd>
        </dl>
      )}
    </FormSheet>
  )
}

function NoShow({ b, onClose, onDone }: Props) {
  const [kind, setKind] = useState('CUSTOMER')
  const [arrived, setArrived] = useState(ukInput(b.pickupAt))
  const [waited, setWaited] = useState('')
  const [contact, setContact] = useState('')
  const [evidence, setEvidence] = useState('')
  return (
    <FormSheet
      title={`No-show of ${b.reference}`}
      sub="Reported for review. The booking isn’t closed before someone confirms it."
      confirm="Report no-show"
      onClose={onClose}
      send={async () => {
        await reportNoShow(b.id, { kind, ...(kind === 'CUSTOMER' ? { arrivedAt: ukIso(arrived), waitedMinutes: Number(waited) || 0 } : {}), contactAttempts: contact.trim() ? [{ how: 'PHONE', result: contact.trim() }] : [], evidence })
        onDone(`No-show of ${b.reference} reported`)
      }}
    >
      <Field label="Who didn’t come?"><SelectInput value={kind} onChange={(e) => setKind(e.target.value)}><option value="CUSTOMER">The customer</option><option value="DRIVER">The driver</option></SelectInput></Field>
      {kind === 'CUSTOMER' && <div className="grid gap-4 sm:grid-cols-2"><Field label="Driver arrived (London)"><Input type="datetime-local" value={arrived} onChange={(e) => setArrived(e.target.value)} /></Field><Field label="Waited (minutes)"><Input type="number" min={0} value={waited} onChange={(e) => setWaited(e.target.value)} /></Field></div>}
      {kind === 'CUSTOMER' && <Field label="Phone call to the customer" hint="At least one attempt is needed to confirm"><Input value={contact} maxLength={300} placeholder="Rang twice, no answer" onChange={(e) => setContact(e.target.value)} /></Field>}
      <Field label="Evidence"><TextArea value={evidence} maxLength={2000} onChange={(e) => setEvidence(e.target.value)} /></Field>
    </FormSheet>
  )
}

function RefundForm({ b, onClose, onDone }: Props) {
  const [type, setType] = useState('SERVICE_FAILURE')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  return (
    <FormSheet
      title={`Refund for ${b.reference}`}
      sub="Someone else approves it. The money is sent in the payment provider’s dashboard."
      confirm="Ask for refund"
      onClose={onClose}
      send={async () => {
        const minor = Math.round(Number(amount) * 100)
        if (!(minor > 0)) return 'Enter the amount'
        if (reason.trim().length < 3) return 'Say why'
        await requestRefund(b.id, { type, amountMinor: minor, reason: reason.trim() })
        onDone(`Refund for ${b.reference} asked for`)
      }}
    >
      <Field label="Type"><SelectInput value={type} onChange={(e) => setType(e.target.value)}>{['SERVICE_FAILURE', 'COMPENSATION', 'DUPLICATE', 'OVERPAYMENT', 'CANCELLATION', 'AMENDMENT'].map((s) => <option key={s} value={s}>{words(s)}</option>)}</SelectInput></Field>
      <Field label={`Amount (${b.currency})`}><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      <Field label="Reason"><TextArea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></Field>
    </FormSheet>
  )
}

function Rebook({ b, onClose, onDone }: Props) {
  const [when, setWhen] = useState('')
  const [code, setCode] = useState('SUPPLIER_FAILURE')
  const [reason, setReason] = useState('')
  const [free, setFree] = useState(false)
  return (
    <FormSheet
      title={`Rebook ${b.reference}`}
      sub="A new booking for the same journey. The original stays as it is."
      confirm="Rebook"
      onClose={onClose}
      send={async () => {
        if (!ukIso(when)) return 'Enter the new date and time'
        if (reason.trim().length < 3) return 'Say why'
        const r = await rebook(b.id, { pickupAt: ukIso(when), reason: reason.trim(), reasonCode: code, complimentary: free })
        onDone(`${b.reference} replaced by ${r.replacementReference}`)
      }}
    >
      <Field label="New date and time (London)"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
      <Field label="Why?"><SelectInput value={code} onChange={(e) => setCode(e.target.value)}>{['SUPPLIER_FAILURE', 'CUSTOMER', 'CANCELLATION', 'FLIGHT', 'OPERATIONS', 'PAYMENT', 'TECHNICAL'].map((s) => <option key={s} value={s}>{words(s)}</option>)}</SelectInput></Field>
      <Field label="Details"><TextArea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></Field>
      <Switch checked={free} onChange={setFree} label="Free of charge" hint="The waived price is recorded" />
    </FormSheet>
  )
}

function Failure({ b, onClose, onDone }: Props) {
  const [kind, setKind] = useState('SUPPLIER')
  const [reason, setReason] = useState('')
  return (
    <FormSheet
      title={`Driver or operator of ${b.reference} fell away`}
      sub="The booking goes back for dispatch, with an exception to find a replacement."
      confirm="Record"
      danger
      onClose={onClose}
      send={async () => {
        if (reason.trim().length < 3) return 'Say why'
        await supplyFailure(b.id, { kind, reason: reason.trim() })
        onDone(`${b.reference} needs a new driver`)
      }}
    >
      <Field label="Who or what?"><SelectInput value={kind} onChange={(e) => setKind(e.target.value)}><option value="SUPPLIER">The operator</option><option value="DRIVER">The driver</option><option value="VEHICLE">The car</option></SelectInput></Field>
      <Field label="Reason"><TextArea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></Field>
    </FormSheet>
  )
}

const DOT: Record<string, string> = { status: 'var(--sys-blue)', amendment: 'var(--sys-purple)', cancellation: 'var(--sys-red)', refund: 'var(--sys-green)', 'no-show': 'var(--sys-orange)', payment: 'var(--sys-green)', exception: 'var(--sys-red)', supply: 'var(--sys-red)', assignment: 'var(--sys-indigo)', rebooking: 'var(--sys-teal)' }

function Timeline({ b, onClose }: Props) {
  const [rows, setRows] = useState<TimelineEvent[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    timeline(b.id).then((r) => live && setRows(r)).catch((e) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [b.id])
  return (
    <Sheet open width={560} onClose={onClose} title={`Timeline of ${b.reference}`} footer={<Button variant="plain" className="ml-auto" onClick={onClose}>Close</Button>}>
      {error && <p role="alert" className="text-[12.5px] text-[var(--sys-red)]">{error}</p>}
      {!rows && !error && <p className="text-[12.5px] text-muted">Loading…</p>}
      <ol className="grid gap-4">
        {rows?.map((e, i) => (
          <li key={i} className="grid grid-cols-[auto_1fr] gap-3 text-[13px]">
            <span aria-hidden className="mt-1.5 size-2 rounded-full" style={{ background: DOT[e.kind] ?? 'var(--sys-gray)' }} />
            <span><span className="font-medium">{e.title}</span><span className="block text-[11.5px] text-muted">{new Date(e.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' })}{e.by ? ` · ${e.by}` : ''}</span>{e.detail && <span className="block text-[12.5px] text-muted">{e.detail}</span>}</span>
          </li>
        ))}
      </ol>
    </Sheet>
  )
}
