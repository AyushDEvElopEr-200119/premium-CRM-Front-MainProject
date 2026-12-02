import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Activity, Ban, CalendarClock, CircleCheck, CircleX, Database, FileText, PoundSterling, RefreshCw, Server, Target, Trophy, UserPlus, Users } from 'lucide-react'
import Widget from '../../../layouts/glass/Widget'
import { Donut } from '../../../components/charts'
import type { BrandId } from '../../../data/ceo'
import type { Booking, Brand, Rec, ServiceType } from '../../types'
import { BRAND_LABEL } from '../../cmsApi'
import { LEAD_STAGES, leadStageColor } from '../../leads'
import { QUOTE_STATUSES } from '../../quotes'
import { StatTiles, money } from '../../ui'

// Live analytics for the one dashboard, worked out from the bookings, leads and quotations the
// admin has loaded, and from the API's own health check. Nothing here is example data.

const DAY = 86_400_000
const BRAND_COLOR: Record<Brand, string> = { pt: 'var(--brand-pt)', ac: 'var(--brand-ac)', pc: 'var(--brand-pc)' }
const SERVICE_COLOR: Record<ServiceType, string> = { 'Airport transfer': 'var(--sys-blue)', 'Point to point': 'var(--sys-purple)', Hourly: 'var(--sys-orange)' }
const counted = (b: Booking) => b.status !== 'Cancelled'
const at = (b: Booking) => new Date(b.pickupAt).getTime()
const sum = (list: Booking[]) => list.reduce((t, b) => t + (Number(b.fare) || 0), 0)
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0)
const short = (n: number) => (n >= 10_000 ? `£${Math.round(n / 1000)}k` : money(Math.round(n)))

/** This month up to now, and the same days of last month, for fair comparisons. */
function months(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const lastStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime()
  const lastSameDay = Math.min(lastStart + (now.getTime() - start), start)
  return { start, end: now.getTime(), lastStart, lastSameDay }
}

/** "+12% on last month", or how it compares when last month had nothing. */
function versus(now: number, before: number, unit = 'on last month', none = 'None last month to compare') {
  if (!before) return none
  const change = Math.round(((now - before) / before) * 100)
  return `${change >= 0 ? '+' : ''}${change}% ${unit}`
}

function Bars({ rows, onPick }: { rows: { label: string; value: number; note: string; color: string; page?: string }[]; onPick?: (page: string) => void }) {
  const peak = Math.max(...rows.map((r) => r.value), 1)
  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((r) => {
        const body = (
          <>
            <span className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="truncate font-medium">{r.label}</span>
              <span className="shrink-0 text-[12px] tabular-nums text-muted">{r.note}</span>
            </span>
            <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-[var(--tint-2)]">
              <span className="block h-full rounded-full" style={{ width: `${Math.max((r.value / peak) * 100, r.value ? 3 : 0)}%`, background: r.color }} />
            </span>
          </>
        )
        return r.page && onPick ? (
          <button key={r.label} type="button" onClick={() => onPick(r.page!)} className="-mx-2 rounded-[10px] px-2 py-1 text-left hover:bg-[var(--tint-2)]">
            {body}
          </button>
        ) : (
          <div key={r.label}>{body}</div>
        )
      })}
    </div>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-[13px] text-muted">{children}</p>
}

/** Revenue, journeys, customers, average fare and cancellations from the 1st to now, against the same days last month. */
export function LiveKpis({ bookings }: { bookings: Booking[] }) {
  const m = months()
  const inMonth = bookings.filter((b) => at(b) >= m.start && at(b) <= m.end)
  const inLast = bookings.filter((b) => at(b) >= m.lastStart && at(b) < m.lastSameDay)
  const done = inMonth.filter(counted)
  const doneLast = inLast.filter(counted)
  const revenue = sum(done)
  const customers = new Set(bookings.filter((b) => counted(b) && at(b) >= Date.now() - 90 * DAY && at(b) <= Date.now()).map((b) => b.customerId)).size
  const average = done.length ? revenue / done.length : 0
  const averageLast = doneLast.length ? sum(doneLast) / doneLast.length : 0
  const cancelled = inMonth.length - done.length
  return (
    <StatTiles
      items={[
        { label: 'Revenue so far this month', value: revenue, format: (n) => money(Math.round(n)), color: 'var(--sys-green)', icon: <PoundSterling size={13} />, note: versus(revenue, sum(doneLast)) },
        { label: 'Journeys so far this month', value: done.length, color: 'var(--sys-blue)', icon: <CalendarClock size={13} />, note: versus(done.length, doneLast.length) },
        { label: 'Active customers', value: customers, color: 'var(--sys-cyan)', icon: <Users size={13} />, note: 'Travelled in the last 90 days' },
        { label: 'Average fare', value: average, format: (n) => money(Math.round(n)), color: 'var(--sys-purple)', icon: <Activity size={13} />, note: versus(average, averageLast) },
        { label: 'Cancelled this month', value: cancelled, color: 'var(--sys-red)', icon: <Ban size={13} />, note: `${pct(cancelled, inMonth.length)}% of this month’s bookings` },
      ]}
    />
  )
}

/** Revenue by day for the last 30 days, with the total against the 30 days before. */
export function LiveRevenue({ bookings }: { bookings: Booking[] }) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const days = Array.from({ length: 30 }, (_, i) => {
    const from = today.getTime() - (29 - i) * DAY
    const list = bookings.filter((b) => counted(b) && at(b) >= from && at(b) < from + DAY)
    return { from, revenue: sum(list), count: list.length }
  })
  const total = days.reduce((t, d) => t + d.revenue, 0)
  const before = sum(bookings.filter((b) => counted(b) && at(b) >= today.getTime() - 59 * DAY && at(b) < today.getTime() - 29 * DAY))
  const peak = Math.max(...days.map((d) => d.revenue), 1)
  return (
    <Widget title="Revenue" caption={`Last 30 days · ${versus(total, before, 'on the 30 days before', 'none in the 30 days before')}`} right={<span className="text-[22px] font-semibold tabular-nums tracking-[-0.03em]">{money(Math.round(total))}</span>}>
      <div className="flex h-[200px] items-end gap-[3px]">
        {days.map((d, i) => (
          <div key={d.from} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${new Date(d.from).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${money(Math.round(d.revenue))} · ${d.count} jobs`}>
            <div
              className="w-full rounded-[5px] transition-[filter] group-hover:brightness-110"
              style={{ height: `${Math.max((d.revenue / peak) * 180, 3)}px`, background: i === 29 ? 'var(--sys-green)' : 'color-mix(in srgb, var(--sys-green) 35%, transparent)' }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-muted">
        <span>{new Date(days[0].from).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
        <span>Today</span>
      </div>
    </Widget>
  )
}

function brandRows(bookings: Booking[], brands: Brand[]) {
  const m = months()
  return brands.map((id) => {
    const list = bookings.filter((b) => b.brand === id && counted(b) && at(b) >= m.start && at(b) <= m.end)
    return { id, label: BRAND_LABEL[id], color: BRAND_COLOR[id], revenue: sum(list), bookings: list.length, customers: new Set(list.map((b) => b.customerId)).size }
  })
}

/** How this month's revenue splits across the brands this person can see. */
export function LiveBrandShare({ bookings, brands }: { bookings: Booking[]; brands: Brand[] }) {
  const rows = brandRows(bookings, brands)
  const total = rows.reduce((t, r) => t + r.revenue, 0)
  const [active, setActive] = useState<number | null>(null)
  return (
    <Widget title="Brand share" caption="Revenue this month">
      {total ? (
        <div className="flex flex-1 flex-col items-center gap-4">
          <Donut segments={rows.map((r) => ({ label: r.label, value: r.revenue, color: r.color }))} active={active} onHover={setActive} size={168}>
            <span>
              <span className="block text-[20px] font-semibold tabular-nums">{short(active == null ? total : rows[active].revenue)}</span>
              <span className="block text-[11px] text-muted">{active == null ? 'All brands' : rows[active].label}</span>
            </span>
          </Donut>
          <ul className="flex w-full flex-col gap-1.5">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-2 text-[12.5px]">
                <span className="size-2.5 rounded-full" style={{ background: r.color }} />
                <span className="flex-1 truncate">{r.label}</span>
                <span className="tabular-nums text-muted">{pct(r.revenue, total)}%</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <Empty>No revenue booked yet this month.</Empty>
      )}
    </Widget>
  )
}

/** One card per brand with this month's figures. Opening a card switches the dashboard to that brand. */
export function LiveBrandCards({ bookings, brands, brand, onBrand }: { bookings: Booking[]; brands: Brand[]; brand: BrandId; onBrand: (b: BrandId) => void }) {
  const rows = brandRows(bookings, brands)
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {rows.map((r) => (
        <button key={r.id} type="button" onClick={() => onBrand(brand === r.id ? 'all' : r.id)} aria-pressed={brand === r.id} className={`glass hover-lift flex flex-col gap-3 rounded-[22px] p-5 text-left ${brand === r.id ? 'ring-2 ring-[var(--sys-blue)]' : ''}`}>
          <span className="flex items-center gap-2">
            <span className="size-3 rounded-full" style={{ background: r.color }} />
            <span className="flex-1 truncate text-[14px] font-semibold">{r.label}</span>
            <span className="text-[11.5px] font-medium text-muted">{brand === r.id ? 'Showing' : 'Show only'}</span>
          </span>
          <span className="text-[26px] font-semibold tabular-nums tracking-[-0.03em]">{money(Math.round(r.revenue))}</span>
          <span className="flex gap-4 text-[12px] text-muted">
            <span>{r.bookings} bookings</span>
            <span>{r.customers} customers</span>
          </span>
        </button>
      ))}
    </div>
  )
}

/** Airport, point-to-point and hourly: jobs and revenue over the last 30 days. */
export function LiveServices({ bookings }: { bookings: Booking[] }) {
  const from = Date.now() - 30 * DAY
  const list = bookings.filter((b) => counted(b) && at(b) >= from && at(b) <= Date.now())
  const rows = (Object.keys(SERVICE_COLOR) as ServiceType[]).map((s) => {
    const of = list.filter((b) => b.service === s)
    return { label: s, value: of.length, note: `${of.length} jobs · ${short(sum(of))}`, color: SERVICE_COLOR[s] }
  })
  return (
    <Widget title="Services" caption="Last 30 days">
      {list.length ? <Bars rows={rows} /> : <Empty>No journeys in the last 30 days.</Empty>}
    </Widget>
  )
}

/** Where pickups happen most: the airport, or the first part of the pickup address. */
export function LiveMarkets({ bookings }: { bookings: Booking[] }) {
  const from = Date.now() - 90 * DAY
  const tally = new Map<string, { n: number; revenue: number }>()
  for (const b of bookings) {
    if (!counted(b) || at(b) < from) continue
    const place = (b.airport || b.pickup.split(',').slice(-2, -1)[0] || b.pickup.split(',')[0] || 'Other').trim()
    const row = tally.get(place) ?? { n: 0, revenue: 0 }
    row.n++
    row.revenue += Number(b.fare) || 0
    tally.set(place, row)
  }
  const rows = [...tally].sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([label, r]) => ({ label, value: r.n, note: `${r.n} · ${short(r.revenue)}`, color: 'var(--sys-indigo)' }))
  return (
    <Widget title="Markets" caption="Top pickup places · last 90 days">
      {rows.length ? <Bars rows={rows} /> : <Empty>No pickups in the last 90 days.</Empty>}
    </Widget>
  )
}

/** The next seven days: jobs and revenue already booked, and how many still need a driver. */
export function LiveWeekAhead({ bookings, go }: { bookings: Booking[]; go: (id: string) => void }) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const days = Array.from({ length: 7 }, (_, i) => {
    const from = today.getTime() + i * DAY
    const list = bookings.filter((b) => counted(b) && b.status !== 'Completed' && at(b) >= from && at(b) < from + DAY)
    return { from, list }
  })
  const all = days.flatMap((d) => d.list)
  const unassigned = all.filter((b) => !b.driverId).length
  return (
    <Widget
      title="Next 7 days"
      caption={`${all.length} jobs · ${money(Math.round(sum(all)))} booked${unassigned ? ` · ${unassigned} without a driver` : ''}`}
      right={<button type="button" onClick={() => go('booking/upcoming')} className="text-[12.5px] font-semibold text-[var(--sys-blue-ink)] hover:underline">Upcoming</button>}
    >
      <ul className="flex flex-col">
        {days.map((d, i) => (
          <li key={d.from} className="flex items-center gap-3 border-t border-[var(--hair)] py-2 text-[13px] first:border-t-0">
            <span className="w-24 shrink-0 font-medium">{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : new Date(d.from).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}</span>
            <span className="flex-1 tabular-nums text-muted">{d.list.length} jobs</span>
            {d.list.some((b) => !b.driverId) && <span className="text-[11.5px] font-medium text-[var(--sys-orange)]">{d.list.filter((b) => !b.driverId).length} need a driver</span>}
            <span className="w-20 text-right tabular-nums">{money(Math.round(sum(d.list)))}</span>
          </li>
        ))}
      </ul>
    </Widget>
  )
}

const isOpenLead = (l: Rec) => l.stage !== 'Won' && l.stage !== 'Lost'
const createdAt = (r: Rec) => Date.parse(String(r.createdAt ?? r.receivedAt ?? '')) || 0
const updatedAt = (r: Rec) => Date.parse(String(r.updatedAt ?? r.createdAt ?? '')) || 0

/** Open leads, new this week, won this month and how many quotations were accepted. */
export function SalesKpis({ leads, quotes }: { leads: Rec[]; quotes: Rec[] }) {
  const m = months()
  const open = leads.filter(isOpenLead)
  const won = leads.filter((l) => l.stage === 'Won' && updatedAt(l) >= m.start)
  const decided = quotes.filter((q) => ['Accepted', 'Converted', 'Declined', 'Expired'].includes(String(q.status)))
  const accepted = decided.filter((q) => q.status === 'Accepted' || q.status === 'Converted')
  return (
    <StatTiles
      items={[
        { label: 'Open leads', value: open.length, color: 'var(--sys-pink)', icon: <UserPlus size={13} />, note: `${money(Math.round(open.reduce((t, l) => t + (Number(l.value) || 0), 0)))} estimated value` },
        { label: 'New this week', value: leads.filter((l) => createdAt(l) >= Date.now() - 7 * DAY).length, color: 'var(--sys-orange)', icon: <Target size={13} />, note: 'Leads added in the last 7 days' },
        { label: 'Won this month', value: won.length, color: 'var(--sys-green)', icon: <Trophy size={13} />, note: `${money(Math.round(won.reduce((t, l) => t + (Number(l.value) || 0), 0)))} value` },
        { label: 'Quote conversion', value: pct(accepted.length, decided.length), format: (n) => `${Math.round(n)}%`, color: 'var(--sys-indigo)', icon: <FileText size={13} />, note: `${accepted.length} of ${decided.length} decided quotations accepted` },
      ]}
    />
  )
}

/** Open leads at each stage, with their estimated value. */
export function SalesPipeline({ leads, go }: { leads: Rec[]; go: (id: string) => void }) {
  const rows = LEAD_STAGES.filter((s) => s !== 'Won' && s !== 'Lost').map((stage) => {
    const of = leads.filter((l) => l.stage === stage)
    return { label: stage, value: of.length, note: `${of.length} · ${short(of.reduce((t, l) => t + (Number(l.value) || 0), 0))}`, color: leadStageColor[stage], page: 'leads/pipeline' }
  })
  return (
    <Widget title="Lead pipeline" caption="Open leads by stage" right={<button type="button" onClick={() => go('leads/pipeline')} className="text-[12.5px] font-semibold text-[var(--sys-blue-ink)] hover:underline">Pipeline</button>}>
      {leads.some(isOpenLead) ? <Bars rows={rows} onPick={go} /> : <Empty>No open leads.</Empty>}
    </Widget>
  )
}

const QUOTE_COLOR: Record<string, string> = { Draft: 'var(--sys-gray)', Sent: 'var(--sys-blue)', Negotiating: 'var(--sys-orange)', Accepted: 'var(--sys-green)', Converted: 'var(--sys-teal)', Declined: 'var(--sys-red)', Expired: 'var(--sys-gray)' }

/** Quotations by status, and the value of the accepted ones. */
export function SalesQuotes({ quotes, go }: { quotes: Rec[]; go: (id: string) => void }) {
  const price = (q: Rec) => Number(q.agreedPrice) || Number(q.price) || 0
  const rows = QUOTE_STATUSES.map((status) => {
    const of = quotes.filter((q) => q.status === status)
    return { label: status, value: of.length, note: `${of.length} · ${short(of.reduce((t, q) => t + price(q), 0))}`, color: QUOTE_COLOR[status] ?? 'var(--sys-gray)', page: status === 'Negotiating' ? 'quotations/negotiation' : 'quotations/all' }
  })
  const won = quotes.filter((q) => q.status === 'Accepted' || q.status === 'Converted').reduce((t, q) => t + price(q), 0)
  return (
    <Widget title="Quotations" caption={`${quotes.length} ${quotes.length === 1 ? 'quotation' : 'quotations'} · ${money(Math.round(won))} accepted`}>
      {quotes.length ? <Bars rows={rows} onPick={go} /> : <Empty>No quotations yet.</Empty>}
    </Widget>
  )
}

/** Where the last 30 days of leads came from. */
export function SalesSources({ leads }: { leads: Rec[] }) {
  const recent = leads.filter((l) => createdAt(l) >= Date.now() - 30 * DAY)
  const tally = new Map<string, number>()
  for (const l of recent) tally.set(String(l.source || 'Not set'), (tally.get(String(l.source || 'Not set')) ?? 0) + 1)
  const rows = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([label, n]) => ({ label, value: n, note: `${n} · ${pct(n, recent.length)}%`, color: 'var(--sys-pink)' }))
  return (
    <Widget title="Lead sources" caption={`${recent.length} ${recent.length === 1 ? 'lead' : 'leads'} in the last 30 days`}>
      {rows.length ? <Bars rows={rows} /> : <Empty>No leads in the last 30 days.</Empty>}
    </Widget>
  )
}

type Check = { name: string; up: boolean }
type Health = { state: 'loading' | 'ok' | 'down' | 'unreachable'; checks: Check[]; ms: number; at: Date | null }

const CHECK_LABEL: Record<string, string> = { mariadb_core: 'Core database', postgres_fleet: 'Fleet database', redis: 'Cache (Redis)' }
const checkLabel = (key: string) => CHECK_LABEL[key] ?? key.replace(/^(mariadb|postgres)_/, (_, kind: string) => `${kind === 'mariadb' ? 'MariaDB' : 'Postgres'} · `).replace(/_/g, ' ')

/** Live system status from the API's readiness check: the API, each database and the cache. Checks again every minute. */
export function SystemStatus() {
  const [health, setHealth] = useState<Health>({ state: 'loading', checks: [], ms: 0, at: null })
  const check = useCallback(async () => {
    const started = performance.now()
    try {
      const res = await fetch('/health/ready', { cache: 'no-store' })
      const body = (await res.json()) as { status?: string; details?: Record<string, { status?: string }> }
      const checks = Object.entries(body.details ?? {}).map(([name, v]) => ({ name, up: v.status === 'up' }))
      setHealth({ state: body.status === 'ok' && res.ok ? 'ok' : 'down', checks, ms: Math.round(performance.now() - started), at: new Date() })
    } catch {
      setHealth({ state: 'unreachable', checks: [], ms: 0, at: new Date() })
    }
  }, [])
  useEffect(() => {
    void check()
    const timer = setInterval(() => void check(), 60_000)
    return () => clearInterval(timer)
  }, [check])
  const down = health.checks.filter((c) => !c.up)
  const tone = health.state === 'ok' ? 'var(--sys-green)' : health.state === 'loading' ? 'var(--sys-gray)' : 'var(--sys-red)'
  const headline = health.state === 'loading' ? 'Checking…' : health.state === 'ok' ? 'All systems working' : health.state === 'down' ? `${down.length} ${down.length === 1 ? 'service is' : 'services are'} down` : 'Can’t reach the API'
  return (
    <Widget
      title="System status"
      caption={health.at ? `Checked ${health.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}${health.ms ? ` · API answered in ${health.ms} ms` : ''}` : 'Live check'}
      right={
        <button type="button" onClick={() => void check()} aria-label="Check again" className="grid size-8 place-items-center rounded-full bg-[var(--tint-2)] hover:bg-[var(--tint-3,var(--tint-2))]">
          <RefreshCw size={14} />
        </button>
      }
    >
      <div className="flex items-center gap-3 rounded-[16px] p-3" style={{ background: `color-mix(in srgb, ${tone} 12%, transparent)` }}>
        <span className="grid size-10 place-items-center rounded-[12px] text-white" style={{ background: tone }}>
          {health.state === 'ok' ? <CircleCheck size={20} /> : health.state === 'loading' ? <Activity size={20} /> : <CircleX size={20} />}
        </span>
        <span>
          <span className="block text-[15px] font-semibold">{headline}</span>
          <span className="block text-[12px] text-muted">{health.state === 'unreachable' ? 'The health check didn’t answer. The API may be down or not reachable from here.' : `${health.checks.length + 1} checks: the API and what it depends on`}</span>
        </span>
      </div>
      {health.checks.length > 0 && (
        <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          <li className="flex items-center gap-2 rounded-[10px] bg-[var(--tint-1)] px-3 py-2 text-[12.5px]">
            <Server size={14} className="text-muted" />
            <span className="flex-1">API</span>
            <span className="font-medium text-[var(--sys-green)]">Up</span>
          </li>
          {health.checks.map((c) => (
            <li key={c.name} className="flex items-center gap-2 rounded-[10px] bg-[var(--tint-1)] px-3 py-2 text-[12.5px]">
              <Database size={14} className="text-muted" />
              <span className="flex-1 truncate">{checkLabel(c.name)}</span>
              <span className="font-medium" style={{ color: c.up ? 'var(--sys-green)' : 'var(--sys-red)' }}>{c.up ? 'Up' : 'Down'}</span>
            </li>
          ))}
        </ul>
      )}
    </Widget>
  )
}

/** Marks a widget that still shows example figures, so nobody reads them as real. */
export function Sample({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-w-0 flex-1 flex-col [&>*]:flex-1">
      {children}
      <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-[var(--sys-orange)]/15 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--sys-orange)]" title="Example figures until a data source is connected">
        Sample data
      </span>
    </div>
  )
}
