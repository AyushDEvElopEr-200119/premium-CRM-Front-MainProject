import { useState } from 'react'
import { AlertTriangle, BarChart3, CircleAlert, FileClock, FileText, Globe, PlugZap, Search, TrendingDown, TrendingUp } from 'lucide-react'
import { Reveal } from '../../../components/motion'
import { Sparkline } from '../../../components/charts'
import { Group, Row, RowIcon, StatTiles, fmtDate, fmtTime } from '../../ui'
import { cn } from '../../../components/ui'
import { statusColor } from '../data'
import { Meter, ORGANIC_SOURCES, Ring, ScopeBar, inScope, seoScore, useSeo, useTraffic, type Scope } from '../kit'

const blue = 'var(--sys-blue)'
const green = 'var(--sys-green)'
const orange = 'var(--sys-orange)'
const red = 'var(--sys-red)'
const purple = 'var(--sys-purple)'


function Panel({ title, right, footer, children, className }: { title: string; right?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Group title={title} right={right} footer={footer} className={className}>
      <div className="p-4">{children}</div>
    </Group>
  )
}

function Trend({ label, value, data, color, delta }: { label: string; value: string; data: number[]; color: string; delta: number }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-[12px] text-muted">{label}</span>
      <span className="flex items-baseline gap-2">
        <span className="text-[22px] font-semibold tracking-[-0.02em] tabular-nums">{value}</span>
        <span className={cn('flex items-center gap-0.5 text-[11.5px] font-semibold', delta >= 0 ? 'text-[var(--sys-green)]' : 'text-[var(--sys-red)]')}>
          {delta >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
          {Math.abs(delta)}%
        </span>
      </span>
      <Sparkline data={data} color={color} height={40} />
    </div>
  )
}

export function OverviewPage({ go }: { go: (id: string) => void }) {
  const seo = useSeo()
  const [scope, setScope] = useState<Scope>({ domain: 0, channel: 'all' })
  const pages = seo.pages.filter((p) => inScope(scope, p))
  const issues = seo.list('seoIssues').filter((i) => i.status === 'Open' && (!scope.domain || Number(i.domainId) === scope.domain))
  const domains = seo.domains.filter((d) => d.seoStatus !== 'Archived' && (!scope.domain || d.id === scope.domain) && (scope.channel === 'all' || d.channel === scope.channel))
  const pending = pages.filter((p) => p.status === 'Pending review')
  // Health: the pages' SEO essentials (Page Studio score), averaged
  const avg = (rows: typeof pages) => (rows.length ? Math.round(rows.reduce((t, p) => t + seoScore(p), 0) / rows.length) : 0)
  const health = avg(pages)
  const domainHealth = (id: unknown) => avg(pages.filter((p) => Number(p.domainId) === Number(id)))
  const verified = domains.filter((d) => d.verification === 'Verified').length
  const { live, loading, report } = useTraffic(30)
  const views = report?.days.map((d) => d.views) ?? []
  const visits = report?.days.map((d) => d.entrances) ?? []
  const organic = report?.days.map((d) => d.organic) ?? []
  const share = report && report.totals.entrances ? Math.round((report.totals.organic / report.totals.entrances) * 100) : 0
  const missingMeta = pages.filter((p) => !p.metaDescription || !p.metaTitle).length
  const opps = seo.list('seoOpportunities').filter((o) => o.status === 'New' && inScope(scope, o))
  const activity = [...seo.list('seoActivity')].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 6)
  const statuses = ['Published', 'Approved', 'Pending review', 'Changes requested', 'Draft']

  return (
    <div className="flex flex-col gap-6">
      <ScopeBar scope={scope} onChange={setScope} />
      <StatTiles
        items={[
          { label: 'Active domains', value: domains.length, color: 'var(--sys-indigo)', icon: <Globe size={15} />, note: verified ? `${verified} verified` : 'None verified yet' },
          { label: 'SEO pages', value: pages.length, color: blue, icon: <FileText size={15} />, note: `${pages.filter((p) => p.status === 'Published').length} published` },
          { label: 'Open issues', value: issues.length, color: red, icon: <CircleAlert size={15} />, note: `${issues.filter((i) => i.severity === 'Critical').length} critical` },
          { label: 'Awaiting review', value: pending.length, color: orange, icon: <FileClock size={15} /> },
        ]}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Reveal>
            <Panel
              title="Website traffic, last 30 days"
              right={<button type="button" onClick={() => go('seo/analytics')} className="text-[12px] font-medium text-[var(--sys-blue)] hover:underline">Analytics</button>}
              footer={!live ? 'Sign in to see traffic.' : 'From the website’s own page views (no cookies). Organic visits came from a search engine; the % compares the last 7 days with the 7 before.'}
            >
              {loading ? (
                <p className="text-[13px] text-muted">Loading traffic…</p>
              ) : !report || report.totals.views === 0 ? (
                <p className="text-[13px] text-muted">{live ? 'No visits counted yet. Figures appear as soon as the website’s pages are visited.' : 'Traffic shows here once you’re signed in.'}</p>
              ) : (
                <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
                  <Trend label="Page views" value={report.totals.views.toLocaleString('en-GB')} data={views} color={blue} delta={change(views)} />
                  <Trend label="Visits" value={report.totals.entrances.toLocaleString('en-GB')} data={visits} color={purple} delta={change(visits)} />
                  <Trend label="Organic visits" value={report.totals.organic.toLocaleString('en-GB')} data={organic} color={green} delta={change(organic)} />
                  <Trend label="Organic share" value={`${share}%`} data={report.days.map((d) => (d.entrances ? Math.round((d.organic / d.entrances) * 100) : 0))} color={orange} delta={0} />
                </div>
              )}
            </Panel>
          </Reveal>
          <Reveal delay={0.04}>
            <Panel title="Pages by status">
              <div className="flex h-3 overflow-hidden rounded-full bg-[var(--tint-2)]">
                {statuses.map((s) => {
                  const n = pages.filter((p) => p.status === s).length
                  return n ? <span key={s} title={`${s}: ${n}`} style={{ width: `${(n / Math.max(pages.length, 1)) * 100}%`, background: statusColor[s] }} /> : null
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px]">
                {statuses.map((s) => (
                  <span key={s} className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full" style={{ background: statusColor[s] }} />
                    {s} <span className="font-semibold tabular-nums">{pages.filter((p) => p.status === s).length}</span>
                  </span>
                ))}
              </div>
            </Panel>
          </Reveal>
          <Reveal delay={0.08}>
            <Group title="Domain health" footer="The average SEO score of each domain’s pages (meta title, description, H1, keyword, indexable, social image) — not a ranking signal.">
              {domains.map((d) => (
                <Row key={d.id} icon={<RowIcon icon={Globe} color={d.channel === 'B2B' ? purple : blue} />} label={String(d.domainName)} hint={`${String(d.channel)} · ${String(d.domainType)} · ${String(d.verification)}`} onClick={() => go('seo/domains')} value={<span className="flex items-center gap-2"><Meter value={domainHealth(d.id)} /><span className="w-6 tabular-nums text-ink">{domainHealth(d.id)}</span></span>} />
              ))}
            </Group>
          </Reveal>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Reveal>
            <Panel title="Health score">
              <div className="flex items-center gap-4">
                <Ring value={health} size={84} stroke={9} label="avg" />
                <div className="flex flex-col gap-1 text-[12.5px]">
                  <span><b className="tabular-nums">{missingMeta}</b> pages missing metadata</span>
                  <span><b className="tabular-nums">{pages.filter((p) => p.robots === 'Noindex' && p.status === 'Published').length}</b> published but noindex</span>
                  <span><b className="tabular-nums">{opps.length}</b> new opportunities</span>
                </div>
              </div>
            </Panel>
          </Reveal>
          <Reveal delay={0.04}>
            <Group title="Alerts">
              {issues.filter((i) => i.severity === 'Critical' || i.severity === 'High').slice(0, 3).map((i) => (
                <Row key={i.id} icon={<RowIcon icon={AlertTriangle} color={red} />} label={String(i.description)} hint={String(i.pageUrl)} onClick={() => go('seo/technical')} />
              ))}
              {pending.slice(0, 3).map((p) => (
                <Row key={p.id} icon={<RowIcon icon={FileClock} color={orange} />} label={`${String(p.title)} needs review`} hint={`v${String(p.version)} · ${String(p.reviewer || 'No reviewer')}`} onClick={() => go('seo/approvals')} />
              ))}
              {missingMeta > 0 && <Row icon={<RowIcon icon={FileText} color={orange} />} label={`${missingMeta} page(s) missing a meta title or description`} hint="Open SEO Page Studio" onClick={() => go('seo/pages')} />}
              {!issues.some((i) => i.severity === 'Critical' || i.severity === 'High') && !pending.length && !missingMeta && <Row label="Nothing needs attention" hint="No serious issues, pending reviews or missing metadata" />}
            </Group>
          </Reveal>
          <Reveal delay={0.08}>
            <Group title="Recent activity">
              {activity.map((a) => (
                <Row key={a.id} label={<span className="font-normal"><b className="font-semibold">{String(a.who)}</b> {String(a.what)}</span>} hint={`${fmtDate(String(a.at))}, ${fmtTime(String(a.at))}`} />
              ))}
            </Group>
          </Reveal>
        </div>
      </div>
    </div>
  )
}

/** % change of the last `n` days against the `n` before them; 0 without a baseline. */
const change = (values: number[], n = 7) => {
  const now = values.slice(-n).reduce((a, b) => a + b, 0)
  const before = values.slice(-2 * n, -n).reduce((a, b) => a + b, 0)
  return before ? Math.round(((now - before) / before) * 100) : 0
}
const nf = (n: number) => n.toLocaleString('en-GB')
const SOURCE_LABEL: Record<string, string> = { google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo', yahoo: 'Yahoo', ecosia: 'Ecosia', yandex: 'Yandex', baidu: 'Baidu', direct: 'Direct', referral: 'Other websites', social: 'Social media', paid: 'Paid ads', email: 'Email' }
const RANGES = [7, 30, 90] as const

function RangePicker({ days, onChange }: { days: number; onChange: (d: number) => void }) {
  return (
    <div className="flex rounded-full bg-[var(--tint-2)] p-0.5 text-[12.5px] font-medium">
      {RANGES.map((d) => (
        <button key={d} type="button" onClick={() => onChange(d)} className={cn('rounded-full px-3.5 py-1.5 transition-colors', days === d ? 'bg-[var(--thumb)] text-ink shadow-[var(--thumb-shadow)]' : 'text-muted')}>
          {d} days
        </button>
      ))}
    </div>
  )
}

/** What the screen shows while signed out, loading, failing or before any visit is counted. */
function TrafficState({ live, loading, error, empty }: { live: boolean; loading: boolean; error: string; empty: boolean }) {
  if (!live) return <Group title="Website traffic"><Row icon={<RowIcon icon={PlugZap} color={orange} />} label="Sign in to see website traffic" hint="Traffic is counted by the website and read from the API." /></Group>
  if (loading) return <Group title="Website traffic"><Row label="Loading traffic…" /></Group>
  if (error) return <Group title="Website traffic"><Row icon={<RowIcon icon={CircleAlert} color={red} />} label="Traffic couldn’t be loaded" hint={error} /></Group>
  if (empty) return <Group title="Website traffic" footer="The website counts every page view (no cookies, nothing personal). Figures appear here as soon as pages are visited."><Row icon={<RowIcon icon={BarChart3} color={blue} />} label="No visits counted yet in this period" /></Group>
  return null
}

export function AnalyticsPage({ go }: { go: (id: string) => void }) {
  const seo = useSeo()
  const [days, setDays] = useState<number>(30)
  const { live, loading, report, error } = useTraffic(days)
  const prov = seo.forms.seoProviders ?? {}
  const providers = [
    { key: 'searchConsole', name: 'Google Search Console', hint: 'Search queries, impressions and positions', icon: Search, color: blue },
    { key: 'ga4', name: 'Google Analytics 4', hint: 'Sessions and conversions from GA4', icon: BarChart3, color: orange },
    { key: 'bing', name: 'Bing Webmaster Tools', hint: 'Bing search queries', icon: Search, color: 'var(--sys-teal)' },
  ]
  const r = report
  const views = r?.days.map((d) => d.views) ?? []
  const visits = r?.days.map((d) => d.entrances) ?? []
  const organic = r?.days.map((d) => d.organic) ?? []
  const share = r && r.totals.entrances ? Math.round((r.totals.organic / r.totals.entrances) * 100) : 0
  const sources = Object.entries(r?.sources ?? {}).sort((a, b) => b[1] - a[1])
  const devices = Object.entries(r?.devices ?? {}).sort((a, b) => b[1] - a[1])
  const landing = [...(r?.pages ?? [])].filter((p) => p.organic > 0).sort((a, b) => b.organic - a.organic).slice(0, 10)
  const top = (r?.pages ?? []).slice(0, 10)
  const title = (path: string) => String(seo.pages.find((p) => String(p.slug).toLowerCase() === path)?.title ?? '')
  const maxOf = (rows: [string, number][]) => Math.max(1, ...rows.map((x) => x[1]))

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <RangePicker days={days} onChange={setDays} />
        <span className="ml-auto text-[12px] text-muted">From the website’s own page views: no cookies, nothing personal</span>
      </div>
      <TrafficState live={live} loading={loading} error={error} empty={!!r && r.totals.views === 0} />
      {r && r.totals.views > 0 && (
        <>
          <Reveal>
            <Panel title="Traffic trend" footer="Visits are arrivals from outside the site; organic visits came from a search engine. The % compares the last 7 days with the 7 before.">
              <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
                <Trend label="Page views" value={nf(r.totals.views)} data={views} color={blue} delta={change(views)} />
                <Trend label="Visits" value={nf(r.totals.entrances)} data={visits} color={purple} delta={change(visits)} />
                <Trend label="Organic visits" value={nf(r.totals.organic)} data={organic} color={green} delta={change(organic)} />
                <Trend label="Organic share of visits" value={`${share}%`} data={r.days.map((d) => (d.entrances ? Math.round((d.organic / d.entrances) * 100) : 0))} color={orange} delta={0} />
              </div>
            </Panel>
          </Reveal>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-2">
            <Reveal delay={0.03}>
              <Group title="Where visits came from">
                {sources.map(([s, n]) => (
                  <Row key={s} icon={<RowIcon icon={ORGANIC_SOURCES.includes(s) ? Search : Globe} color={ORGANIC_SOURCES.includes(s) ? green : blue} />} label={SOURCE_LABEL[s] ?? s} hint={ORGANIC_SOURCES.includes(s) ? 'Organic search' : undefined} value={<span className="flex items-center gap-2"><Meter value={(n / maxOf(sources)) * 100} color={ORGANIC_SOURCES.includes(s) ? green : blue} /><span className="w-12 text-right tabular-nums text-ink">{nf(n)}</span></span>} />
                ))}
                {!sources.length && <Row label="No visits from outside the site yet" />}
              </Group>
            </Reveal>
            <Reveal delay={0.05}>
              <Group title="Devices" footer="By page views.">
                {devices.map(([d, n]) => (
                  <Row key={d} label={d[0].toUpperCase() + d.slice(1)} value={<span className="flex items-center gap-2"><Meter value={(n / maxOf(devices)) * 100} color={purple} /><span className="w-12 text-right tabular-nums text-ink">{nf(n)}</span></span>} />
                ))}
              </Group>
            </Reveal>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-2">
            <Reveal delay={0.06}>
              <Group title="Top pages" footer="By page views in this period.">
                {top.map((p) => (
                  <Row key={p.path} icon={<RowIcon icon={FileText} color={blue} />} label={title(p.path) || p.path} hint={<span className="font-mono text-[11.5px]">{p.path}</span>} value={<span className="block text-right"><span className="block font-semibold tabular-nums text-ink">{nf(p.views)} views</span><span className="block text-[11.5px] tabular-nums">{nf(p.organic)} from search</span></span>} />
                ))}
              </Group>
            </Reveal>
            <Reveal delay={0.08}>
              <Group title="Top organic landing pages" footer="Pages people arrived on from a search engine.">
                {landing.map((p) => (
                  <Row key={p.path} icon={<RowIcon icon={Search} color={green} />} label={title(p.path) || p.path} hint={<span className="font-mono text-[11.5px]">{p.path}</span>} value={<span className="font-semibold tabular-nums text-ink">{nf(p.organic)}</span>} />
                ))}
                {!landing.length && <Row label="No arrivals from search engines yet" />}
              </Group>
            </Reveal>
          </div>
        </>
      )}
      <Group title="More data sources" footer="Search Console and GA4 need a Google Cloud OAuth client on the server. Their figures (queries, impressions, positions) will appear here once connected.">
        {providers.map((p) => (
          <Row key={p.key} icon={<RowIcon icon={p.icon} color={p.color} />} label={p.name} hint={p.hint} value={<span className={prov[p.key] ? 'text-[var(--sys-green)]' : 'text-muted'}>{prov[p.key] ? 'Connected' : 'Not connected'}</span>} onClick={() => go('seo/settings')} />
        ))}
      </Group>
    </div>
  )
}

/** Lead stages at or after a quote was given. */
const QUOTED = ['Quote', 'Negotiation', 'Verbal confirmation', 'Won']

export function BiPage() {
  const seo = useSeo()
  const [channel, setChannel] = useState<'B2C' | 'B2B'>('B2C')
  const [days, setDays] = useState<number>(30)
  const { live, loading, report, error } = useTraffic(days)
  const [now] = useState(() => Date.now())
  const since = now - days * 86_400_000
  // Lead sources set to the Organic channel (Leads → Sources), e.g. the website's forms
  const organicSources = new Set(seo.list('leadSources').filter((s) => s.channel === 'Organic').map((s) => String(s.name).toLowerCase()))
  const leads = seo.list('leads').filter((l) => {
    const at = Date.parse(String(l.createdAt ?? ''))
    const b2b = !!String(l.company ?? '').trim()
    return organicSources.has(String(l.source ?? '').toLowerCase()) && (Number.isNaN(at) || at >= since) && (channel === 'B2B' ? b2b : !b2b)
  })
  const b2bPaths = new Set(seo.pages.filter((p) => p.channel === 'B2B').map((p) => String(p.slug).toLowerCase()))
  const visits = !report ? 0 : channel === 'B2C' ? report.totals.organic - report.pages.filter((p) => b2bPaths.has(p.path)).reduce((a, p) => a + p.organic, 0) : report.pages.filter((p) => b2bPaths.has(p.path)).reduce((a, p) => a + p.organic, 0)
  const funnel: [string, number][] = [
    ['Organic visits', Math.max(0, visits)],
    ['Enquiries', leads.length],
    ['Quoted', leads.filter((l) => QUOTED.includes(String(l.stage))).length],
    ['Booked', leads.filter((l) => l.stage === 'Won').length],
  ]
  const max = Math.max(1, ...funnel.map((f) => f[1]))
  const value = leads.filter((l) => l.stage === 'Won').reduce((a, l) => a + (Number(l.value) || 0), 0)
  const byType = Object.entries(
    seo.pages.filter((p) => p.channel === channel).reduce<Record<string, number>>((m, p) => ((m[String(p.pageType)] = (m[String(p.pageType)] ?? 0) + 1), m), {}),
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full bg-[var(--tint-2)] p-0.5 text-[12.5px] font-medium">
          {(['B2C', 'B2B'] as const).map((c) => (
            <button key={c} type="button" onClick={() => setChannel(c)} className={cn('rounded-full px-3.5 py-1.5 transition-colors', channel === c ? 'bg-[var(--thumb)] text-ink shadow-[var(--thumb-shadow)]' : 'text-muted')}>
              {c}
            </button>
          ))}
        </div>
        <RangePicker days={days} onChange={setDays} />
      </div>
      <TrafficState live={live} loading={loading} error={error} empty={false} />
      <Reveal>
        <Panel
          title={`${channel} funnel, last ${days} days`}
          footer={`Organic visits from the website’s page views (${channel === 'B2B' ? 'pages set to B2B in Page Studio' : 'all other pages'}). Enquiries are leads from lead sources on the Organic channel${channel === 'B2B' ? ' with a company' : ' without a company'}; quoted means the lead reached the Quote stage or later; booked means Won.`}
        >
          <div className="flex flex-col gap-3">
            {funnel.map(([label, n], i) => (
              <div key={label} className="grid grid-cols-[minmax(0,140px)_1fr_auto] items-center gap-3 text-[12.5px]">
                <span className="truncate text-muted">{label}</span>
                <span className="h-7 overflow-hidden rounded-[9px] bg-[var(--tint-1)]">
                  <span className="flex h-full items-center rounded-[9px] px-2 text-[11px] font-semibold text-white transition-[width] duration-700" style={{ width: `${Math.max(n ? 6 : 0, (n / max) * 100)}%`, background: channel === 'B2C' ? blue : purple, opacity: 1 - i * 0.15 }} />
                </span>
                <span className="w-24 text-right">
                  <b className="tabular-nums">{nf(n)}</b>
                  {i > 0 && funnel[i - 1][1] > 0 && <span className="ml-1 text-[11px] text-muted">{Math.round((n / funnel[i - 1][1]) * 100)}%</span>}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </Reveal>
      <StatTiles
        items={[
          { label: 'Enquiries from organic search', value: leads.length, color: blue, icon: <Search size={15} /> },
          { label: 'Booked', value: funnel[3][1], color: green, icon: <TrendingUp size={15} /> },
          { label: 'Value of won leads', value, color: orange, icon: <BarChart3 size={15} />, format: (n) => `£${n.toLocaleString('en-GB')}` },
        ]}
      />
      <Reveal delay={0.04}>
        <Group title={`${channel} pages by type`} footer="From SEO Page Studio.">
          {byType.map(([type, n]) => (
            <Row key={type} label={type} value={<span className="flex items-center gap-2"><Meter value={(n / Math.max(...byType.map((b) => b[1]))) * 100} color={channel === 'B2C' ? blue : purple} /><span className="w-5 tabular-nums text-ink">{n}</span></span>} />
          ))}
          {!byType.length && <Row label={`No ${channel} pages yet`} hint="Set a page’s channel in Page Studio" />}
        </Group>
      </Reveal>
    </div>
  )
}
