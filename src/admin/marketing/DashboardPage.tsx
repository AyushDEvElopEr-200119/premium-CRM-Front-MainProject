import { useState } from 'react'
import { BadgePoundSterling, Megaphone, MousePointerClick, ShoppingBag, Target, TrendingUp, Users } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { ATTRIBUTION_MODELS, listAlerts, loadOverview, updateAlert, type Metrics } from '../marketingApi'
import { Button, Chip, Empty, Field, FilterSelect, Input, StatTiles, Table } from '../ui'
import { ErrorLine, Muted, brandLabel, gbp, num, pct, titleCase, today, useBrandScope, useLoad } from './common'

const LEVEL_COLOR = { CRITICAL: 'var(--sys-red)', WARNING: 'var(--sys-orange)', INFO: 'var(--sys-blue)' } as const

/** Marketing dashboard (Part 28.5, 28.36, 28.37): spend → leads → quotes → bookings → revenue. */
export default function MarketingDashboardPage({ go }: { go: (id: string) => void }) {
  const { brand, showBrand } = useBrandScope()
  const [from, setFrom] = useState(today(-29))
  const [to, setTo] = useState(today())
  const [model, setModel] = useState('')
  const { data, error } = useLoad(() => loadOverview({ from, to, brand, model: model || undefined }), `${from}|${to}|${brand}|${model}`)
  const alerts = useLoad(() => listAlerts('OPEN'), brand)
  const t = data?.totals
  const shownAlerts = (alerts.data ?? []).filter((a) => !brand || a.brand === brand)
  const maxFunnel = Math.max(1, ...(data?.funnel ?? []).map((f) => f.value))

  return (
    <div className="flex flex-col gap-5">
      <Reveal className="glass flex flex-wrap items-end gap-3 rounded-[22px] p-4 sm:p-5">
        <Field label="From">
          <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="To">
          <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Field label="Attribution">
          <FilterSelect value={model} onChange={(e) => setModel(e.target.value)} aria-label="Attribution model">
            <option value="">Default{data && !model ? ` (${ATTRIBUTION_MODELS.find((m) => m.value === data.model)?.label})` : ''}</option>
            {ATTRIBUTION_MODELS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </FilterSelect>
        </Field>
        <Muted>{data ? `${ATTRIBUTION_MODELS.find((m) => m.value === data.model)?.label} attribution · ${data.brands.map(brandLabel).join(', ')}` : 'Loading…'}</Muted>
      </Reveal>
      <ErrorLine text={error} />

      <StatTiles
        items={[
          { label: 'Spend', value: t?.spend ?? 0, format: (n) => gbp(n), color: 'var(--sys-red)', icon: <BadgePoundSterling size={16} /> },
          { label: 'Leads', value: t?.leads ?? 0, color: 'var(--sys-blue)', icon: <Users size={16} />, note: `${num(t?.qualified)} qualified` },
          { label: 'Bookings', value: t?.conversions ?? 0, color: 'var(--sys-green)', icon: <ShoppingBag size={16} />, note: `${num(t?.quotes)} quotes` },
          { label: 'Revenue', value: t?.revenue ?? 0, format: (n) => gbp(n), color: 'var(--sys-purple)', icon: <TrendingUp size={16} /> },
          { label: 'Cost per lead', value: t?.cpl ?? 0, format: () => gbp(t?.cpl, 2), color: 'var(--sys-orange)', icon: <Target size={16} />, note: `Per booking ${gbp(t?.cpa, 2)}` },
          { label: 'ROAS', value: t?.roas ?? 0, format: () => (t?.roas == null ? '—' : `${t.roas.toFixed(2)}×`), color: 'var(--sys-teal)', icon: <MousePointerClick size={16} />, note: `Conversion ${pct(t?.conversionRate)}` },
        ]}
      />

      {shownAlerts.length > 0 && (
        <Reveal className="glass rounded-[22px] p-4 sm:p-5">
          <h2 className="mb-3 text-[15px] font-semibold">Alerts</h2>
          <ul className="flex flex-col gap-2">
            {shownAlerts.slice(0, 8).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2 rounded-[14px] border border-[var(--hair)] px-3 py-2">
                <Chip color={LEVEL_COLOR[a.level]}>{titleCase(a.level)}</Chip>
                <span className="min-w-0 flex-1 text-[13px]">{a.message}</span>
                {showBrand && <span className="text-[12px] text-muted">{brandLabel(a.brand)}</span>}
                <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" onClick={() => void updateAlert(a.id, 'ACKNOWLEDGED').then(alerts.reload)}>
                  Acknowledge
                </Button>
              </li>
            ))}
          </ul>
          {shownAlerts.length > 8 && (
            <Button variant="plain" className="mt-2 h-8 px-3 text-[12px]" onClick={() => go('marketing/alerts')}>
              All {shownAlerts.length} alerts
            </Button>
          )}
        </Reveal>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Reveal className="glass rounded-[22px] p-4 sm:p-5">
          <h2 className="mb-3 text-[15px] font-semibold">Funnel</h2>
          <ul className="flex flex-col gap-2">
            {(data?.funnel ?? []).map((f, i, all) => (
              <li key={f.stage} className="grid grid-cols-[110px_1fr_70px] items-center gap-3 text-[13px]">
                <span>{f.stage}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-[var(--fill)]">
                  <span className="block h-full rounded-full bg-[var(--sys-blue)]" style={{ width: `${(f.value / maxFunnel) * 100}%` }} />
                </span>
                <span className="text-right tabular-nums text-muted">
                  {num(f.value)}
                  {i > 0 && all[i - 1].value > 0 ? <span className="block text-[10.5px]">{pct((f.value / all[i - 1].value) * 100)}</span> : null}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11.5px] leading-snug text-muted">{data?.note}</p>
        </Reveal>

        <Reveal className="glass rounded-[22px] p-4 sm:p-5">
          <h2 className="mb-3 text-[15px] font-semibold">Channels</h2>
          <MetricTable rows={(data?.channels ?? []).filter((c) => c.leads || c.spend || c.visits).map((c) => ({ key: c.channel, label: c.channel, m: c }))} empty="No leads, visits or spend in this period." />
        </Reveal>
      </div>

      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-[15px] font-semibold">Campaigns</h2>
          <Button variant="plain" className="ml-auto h-8 px-3 text-[12px]" onClick={() => go('marketing/campaigns')}>
            <Megaphone size={14} /> All campaigns
          </Button>
        </div>
        <MetricTable rows={(data?.campaigns ?? []).map((c) => ({ key: c.code, label: c.name, sub: `${c.code}${showBrand ? ` · ${brandLabel(c.brand)}` : ''}`, m: c }))} empty="No campaign has spend or leads in this period." />
      </Reveal>

      {showBrand && data && (
        <Reveal className="glass rounded-[22px] p-4 sm:p-5">
          <h2 className="mb-3 text-[15px] font-semibold">Brands</h2>
          <MetricTable rows={data.brandsBreakdown.map((b) => ({ key: b.brand, label: brandLabel(b.brand), m: b }))} empty="" />
        </Reveal>
      )}
    </div>
  )
}

function MetricTable({ rows, empty }: { rows: { key: string; label: string; sub?: string; m: Metrics }[]; empty: string }) {
  return (
    <Table minWidth={860} head={['', 'Spend', 'Visits', 'Leads', 'Qualified', 'Quotes', 'Bookings', 'Revenue', 'CPL', 'ROAS']} empty={!rows.length && empty ? <Empty>{empty}</Empty> : undefined}>
      {rows.map(({ key, label, sub, m }) => (
        <tr key={key}>
          <td>
            <span className="block font-medium">{label}</span>
            {sub && <span className="block text-[11.5px] text-muted">{sub}</span>}
          </td>
          <td className="tabular-nums">{gbp(m.spend)}</td>
          <td className="tabular-nums">{num(m.visits)}</td>
          <td className="tabular-nums">{num(m.leads)}</td>
          <td className="tabular-nums">{num(m.qualified)}</td>
          <td className="tabular-nums">{num(m.quotes)}</td>
          <td className="tabular-nums">{num(m.conversions)}</td>
          <td className="tabular-nums">{gbp(m.revenue)}</td>
          <td className="tabular-nums">{gbp(m.cpl, 2)}</td>
          <td className="tabular-nums">{m.roas == null ? '—' : `${m.roas.toFixed(2)}×`}</td>
        </tr>
      ))}
    </Table>
  )
}
