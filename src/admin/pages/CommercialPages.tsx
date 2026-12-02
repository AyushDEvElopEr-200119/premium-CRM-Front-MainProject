import { useEffect, useState } from 'react'
import { useAdmin } from '../store'
import { customerSegment, segmentRules } from '../customers/segment'
import { LEAD_STAGES } from '../leads'
import { accountHealth, calculatedIncentives, lifecycleRules, listAttributions, listIncentives, listMessages, listTasks, payoutAttribution, postInbound, revenueForecast, revenueFunnel, reviewAttribution, saveIncentive, saveLifecycleRules, saveTarget, listTargets, type ForecastRow, type FunnelRow, type HealthRow, type IncentiveResult } from '../commercialApi'
import type { Rec } from '../types'
import { Button, Field, Input, SelectInput, TextArea, money } from '../ui'

function useSigned<T>(load: () => Promise<T>, fallback: T) {
  const { session } = useAdmin()
  const [value, setValue] = useState(fallback)
  useEffect(() => {
    if (!session?.apiId) return
    let live = true
    load().then((rows) => { if (live) setValue(rows) }).catch(() => { if (live) setValue(fallback) })
    return () => { live = false }
  }, [session?.apiId])
  return value
}

export function CustomerDuplicatesPage() {
  const { data, actions, notify, session } = useAdmin()
  const rules = segmentRules(data.forms)
  const [tasks, setTasks] = useState<Rec[]>([])
  const [staleDays, setStaleDays] = useState(String(rules.staleDays))
  const [atRiskDays, setAtRiskDays] = useState(String(rules.atRiskDays))
  const [vipSpend, setVipSpend] = useState(String(rules.vipSpend))
  const [segments, setSegments] = useState(rules.segments.join('\n'))
  useEffect(() => {
    if (!session?.apiId) return
    void lifecycleRules().then((saved) => {
      setStaleDays(String(saved.staleDays))
      setAtRiskDays(String(saved.atRiskDays))
      setVipSpend(String(saved.vipSpend))
      setSegments(saved.segments.join('\n'))
    }).catch(() => undefined)
    void listTasks().then((rows) => setTasks(rows.filter((row) => row.status === 'Open'))).catch(() => setTasks([]))
  }, [session?.apiId])
  const groups = new Map<string, typeof data.customers>()
  for (const customer of data.customers) {
    const email = customer.email.trim().toLowerCase()
    if (!email) continue
    groups.set(email, [...(groups.get(email) ?? []), customer])
  }
  const dupes = [...groups.entries()].filter(([, people]) => people.length > 1)
  return (
    <div className="flex flex-col gap-3">
      <form
        className="glass grid gap-3 rounded-[18px] p-4 sm:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault()
          const next = { staleDays: Number(staleDays) || 90, atRiskDays: Number(atRiskDays) || 45, vipSpend: Number(vipSpend) || 0, segments }
          actions.saveForm('customerLifecycle', next)
          if (!session?.apiId) {
            notify('Segment settings saved on this desk')
            return
          }
          void saveLifecycleRules(next).then(() => notify('Segment settings saved')).catch((error: unknown) => notify(error instanceof Error ? error.message : 'Couldn’t save segments', 'error'))
        }}
      >
        <Field label="Inactive after (days)"><Input value={staleDays} onChange={(event) => setStaleDays(event.target.value)} /></Field>
        <Field label="At-risk after (days)"><Input value={atRiskDays} onChange={(event) => setAtRiskDays(event.target.value)} /></Field>
        <Field label="VIP from spend (£)"><Input value={vipSpend} onChange={(event) => setVipSpend(event.target.value)} /></Field>
        <Field label="Segments" className="sm:col-span-4"><TextArea rows={3} value={segments} onChange={(event) => setSegments(event.target.value)} /></Field>
        <Button type="submit" className="w-fit">Save segments</Button>
      </form>
      {!!tasks.length && (
        <section className="glass rounded-[18px] p-4">
          <h2 className="text-[15px] font-semibold">Open tasks</h2>
          <p className="mt-1 text-[12.5px] text-muted">Reactivation and contract alerts. Nothing here sends a message.</p>
          {tasks.map((task) => <p key={String(task.id)} className="mt-2 text-[13px]">{task.title} · {task.body}</p>)}
        </section>
      )}
      {!dupes.length && <p className="text-[13.5px] text-muted">No customers share an email.</p>}
      {dupes.map(([email, people]) => (
        <section key={email} className="glass rounded-[18px] p-4">
          <p className="text-[13px] font-semibold">{email}</p>
          <ul className="mt-2 flex flex-col gap-2">
            {people.map((person) => (
              <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <span>{person.name} · {customerSegment(person, data.bookings, rules)} · since {person.createdAt.slice(0, 10)}</span>
                <span className="flex gap-2">
                  {people.filter((other) => other.id !== person.id).map((other) => (
                    <Button key={other.id} variant="plain" className="h-8 px-3 text-[12px]" onClick={() => void actions.mergeOfficeCustomers(person.id, other.id).catch((error: unknown) => notify(error instanceof Error ? error.message : 'Couldn’t merge', 'error'))}>
                      Keep, merge {other.name}
                    </Button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export function AffiliateDeskPage() {
  const { notify } = useAdmin()
  const [rows, setRows] = useState<Rec[]>([])
  const [error, setError] = useState('')
  const load = () => listAttributions().then(setRows).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Attributions need a signed-in session'))
  useEffect(() => { void load() }, [])
  const review = rows.filter((row) => row.status === 'Review')
  const payable = rows.filter((row) => row.status === 'Approved')
  const act = (id: number, run: () => Promise<unknown>) => void run().then(load).catch((err: unknown) => notify(err instanceof Error ? err.message : 'Couldn’t update that commission', 'error'))
  return (
    <div className="flex flex-col gap-4">
      {error && <p className="text-[13px] text-[var(--sys-red)]">{error}</p>}
      <section className="glass rounded-[18px] p-4">
        <h2 className="text-[15px] font-semibold">Fraud review</h2>
        <p className="mt-1 text-[12.5px] text-muted">Suspicious attribution waits here. Releasing it starts the dispute window. Nothing is paid from review.</p>
        {!review.length && <p className="mt-3 text-[13px] text-muted">Nothing is waiting.</p>}
        {review.map((row) => (
          <article key={String(row.id)} className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[var(--tint-1)] px-3 py-2">
            <span className="text-[13px]">{row.affiliateRef} · {row.reason || 'Review'} · {row.customerEmail}</span>
            <span className="flex gap-2">
              <Button className="h-8 px-3 text-[12px]" onClick={() => act(Number(row.id), () => reviewAttribution(Number(row.id), 'release'))}>Release</Button>
              <Button variant="plain" className="h-8 px-3 text-[12px]" onClick={() => act(Number(row.id), () => reviewAttribution(Number(row.id), 'void'))}>Void</Button>
            </span>
          </article>
        ))}
      </section>
      <section className="glass rounded-[18px] p-4">
        <h2 className="text-[15px] font-semibold">Payouts</h2>
        <p className="mt-1 text-[12.5px] text-muted">Only commissions the dispute window has already approved.</p>
        {!payable.length && <p className="mt-3 text-[13px] text-muted">Nothing is ready to pay.</p>}
        {payable.map((row) => (
          <article key={String(row.id)} className="mt-3 flex items-center justify-between gap-2 text-[13px]">
            <span>{row.bookingRef || row.leadRef} · {money(Number(row.commission))}</span>
            <Button className="h-8 px-3 text-[12px]" onClick={() => act(Number(row.id), () => payoutAttribution(Number(row.id)))}>Pay</Button>
          </article>
        ))}
      </section>
    </div>
  )
}

export function SalesNumbersPage() {
  const { data } = useAdmin()
  const liveFunnel = useSigned(revenueFunnel, [] as FunnelRow[])
  const liveForecast = useSigned(revenueForecast, [] as ForecastRow[])
  const health = useSigned(accountHealth, [] as HealthRow[])
  const incentives = useSigned(calculatedIncentives, [] as IncentiveResult[])
  const localFunnel = LEAD_STAGES.filter((stage) => stage !== 'Proposal').map((stage) => ({ stage, count: (data.records.leads ?? []).filter((lead) => lead.stage === stage && !lead.spam && !lead.archived).length }))
  const funnel = liveFunnel.length ? liveFunnel : localFunnel
  const buckets = ['Pipeline', 'Best case', 'Commit', 'Won']
  const localForecast = buckets.map((bucket) => {
    const rows = (data.records.opportunities ?? []).filter((row) => row.stage !== 'Lost' && (row.stage === 'Won' ? bucket === 'Won' : (row.forecast || 'Pipeline') === bucket))
    const value = rows.reduce((sum, row) => sum + (Number(row.estimatedValue) || 0), 0)
    const weighted = rows.reduce((sum, row) => sum + ((Number(row.estimatedValue) || 0) * (Number(row.probability) || 0)) / 100, 0)
    return { bucket, count: rows.length, value, weighted }
  })
  const forecast = liveForecast.length ? liveForecast : localForecast
  return (
    <div className="flex flex-col gap-4">
      <section className="glass rounded-[18px] p-4">
        <h2 className="text-[15px] font-semibold">Funnel</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {funnel.map((row) => (
            <div key={row.stage} className="rounded-[14px] bg-[var(--tint-1)] px-3 py-2">
              <p className="text-[12px] text-muted">{row.stage}</p>
              <p className="text-[18px] font-semibold tabular-nums">{row.count}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="glass rounded-[18px] p-4">
        <h2 className="text-[15px] font-semibold">Forecast</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {forecast.map((row) => (
            <div key={row.bucket} className="rounded-[14px] bg-[var(--tint-1)] px-3 py-2">
              <p className="text-[12px] text-muted">{row.bucket}</p>
              <p className="text-[16px] font-semibold tabular-nums">{money(row.weighted)}</p>
              <p className="text-[12px] text-muted">{row.count} · {money(row.value)} unweighted</p>
            </div>
          ))}
        </div>
      </section>
      <section className="glass rounded-[18px] p-4">
        <h2 className="text-[15px] font-semibold">Account health</h2>
        {!health.length && <p className="mt-2 text-[13px] text-muted">Health is calculated from accounts on the server.</p>}
        {health.map((row) => (
          <p key={row.ref} className="mt-2 text-[13px]">{row.name} · {row.score} · {row.reasons.join('. ')}</p>
        ))}
      </section>
      <TargetsAndRules />
      <section className="glass rounded-[18px] p-4">
        <h2 className="text-[15px] font-semibold">Incentives</h2>
        <p className="mt-1 text-[12.5px] text-muted">Approved rules only. This is a figure to review, not a payment.</p>
        {!incentives.length && <p className="mt-2 text-[13px] text-muted">No approved incentive for this period.</p>}
        {incentives.map((row) => (
          <p key={row.id} className="mt-2 text-[13px]">{row.name} · actual {money(row.actual)} · payable {money(row.payable)}</p>
        ))}
      </section>
    </div>
  )
}

function TargetsAndRules() {
  const { session, notify } = useAdmin()
  const [targets, setTargets] = useState<Rec[]>([])
  const [rules, setRules] = useState<Rec[]>([])
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7))
  const [scope, setScope] = useState('person')
  const [name, setName] = useState('')
  const [metric, setMetric] = useState('Revenue')
  const [amount, setAmount] = useState('0')
  const [ruleName, setRuleName] = useState('')
  const [threshold, setThreshold] = useState('0')
  const [rate, setRate] = useState('5')
  const load = () => {
    if (!session?.apiId) return
    void listTargets().then(setTargets).catch(() => setTargets([]))
    void listIncentives().then(setRules).catch(() => setRules([]))
  }
  useEffect(load, [session?.apiId])
  if (!session?.apiId) return null
  return (
    <section className="glass grid gap-4 rounded-[18px] p-4 lg:grid-cols-2">
      <form className="flex flex-col gap-2" onSubmit={(event) => { event.preventDefault(); void saveTarget({ scope, name, period, metric, amount }).then(() => { notify('Target saved'); load() }).catch((error: unknown) => notify(error instanceof Error ? error.message : 'Couldn’t save that target', 'error')) }}>
        <h2 className="text-[15px] font-semibold">Targets</h2>
        <Field label="Who"><SelectInput value={scope} onChange={(event) => setScope(event.target.value)}><option value="person">Person</option><option value="team">Team</option><option value="brand">Brand</option></SelectInput></Field>
        <Field label="Name"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Owner or team" /></Field>
        <Field label="Month"><Input value={period} onChange={(event) => setPeriod(event.target.value)} placeholder="2026-11" /></Field>
        <Field label="Metric"><SelectInput value={metric} onChange={(event) => setMetric(event.target.value)}><option>Revenue</option><option>Leads</option><option>Quotes</option><option>Bookings</option><option>Margin</option></SelectInput></Field>
        <Field label="Amount"><Input value={amount} onChange={(event) => setAmount(event.target.value)} /></Field>
        <Button type="submit" className="w-fit">Add target</Button>
        {targets.map((row) => <p key={String(row.id)} className="text-[13px]">{row.period} · {row.scope} · {row.name || 'Brand'} · {row.metric} {money(Number(row.amount))}</p>)}
      </form>
      <form className="flex flex-col gap-2" onSubmit={(event) => { event.preventDefault(); void saveIncentive({ name: ruleName, metric, threshold, ratePercent: rate, status: 'Approved', period }).then(() => { notify('Incentive approved'); load() }).catch((error: unknown) => notify(error instanceof Error ? error.message : 'Couldn’t save that rule', 'error')) }}>
        <h2 className="text-[15px] font-semibold">Incentive rule</h2>
        <p className="text-[12.5px] text-muted">Saving approves the rule. The payable figure is still not a payment.</p>
        <Field label="Name"><Input value={ruleName} onChange={(event) => setRuleName(event.target.value)} /></Field>
        <Field label="Threshold"><Input value={threshold} onChange={(event) => setThreshold(event.target.value)} /></Field>
        <Field label="Rate % above threshold"><Input value={rate} onChange={(event) => setRate(event.target.value)} /></Field>
        <Button type="submit" className="w-fit">Approve rule</Button>
        {rules.map((row) => <p key={String(row.id)} className="text-[13px]">{row.name} · {row.status} · {row.metric}</p>)}
      </form>
    </section>
  )
}

export function ChannelInboxPage() {
  const { session, notify } = useAdmin()
  const [messages, setMessages] = useState<Rec[]>([])
  const [channel, setChannel] = useState<'Email' | 'WhatsApp'>('Email')
  const [from, setFrom] = useState('')
  const [body, setBody] = useState('')
  const [name, setName] = useState('')
  useEffect(() => {
    if (!session?.apiId) return
    void listMessages().then(setMessages).catch(() => setMessages([]))
  }, [session?.apiId])
  return (
    <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <form
        className="glass flex flex-col gap-3 rounded-[18px] p-4"
        onSubmit={(event) => {
          event.preventDefault()
          void postInbound({ channel, from, body, name })
            .then((saved) => { setMessages((rows) => [saved, ...rows]); setBody(''); notify('Message tied to a lead') })
            .catch((error: unknown) => notify(error instanceof Error ? error.message : 'That channel is not connected', 'error'))
        }}
      >
        <Field label="Channel">
          <SelectInput value={channel} onChange={(event) => setChannel(event.target.value as 'Email' | 'WhatsApp')}>
            <option>Email</option>
            <option>WhatsApp</option>
          </SelectInput>
        </Field>
        <Field label="From">
          <Input value={from} onChange={(event) => setFrom(event.target.value)} placeholder="name@company.com" />
        </Field>
        <Field label="Name">
          <Input value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="Message">
          <TextArea rows={4} value={body} onChange={(event) => setBody(event.target.value)} />
        </Field>
        <Button type="submit">Attach to a lead</Button>
        <p className="text-[12px] text-muted">This is stored only when the Email or WhatsApp connector is switched on in Lead sources.</p>
      </form>
      <section className="glass rounded-[18px] p-4">
        {!messages.length && <p className="text-[13px] text-muted">No inbound messages yet.</p>}
        {messages.map((row) => (
          <article key={String(row.id)} className="border-b border-[var(--hair)] py-3 last:border-0">
            <p className="text-[13px] font-semibold">{row.channel} · {row.from}</p>
            <p className="text-[12.5px] text-muted">{row.leadRef}</p>
            <p className="mt-1 text-[13px]">{row.body}</p>
          </article>
        ))}
      </section>
    </div>
  )
}
