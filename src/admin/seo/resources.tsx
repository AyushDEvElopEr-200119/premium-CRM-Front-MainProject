import { useMemo, useState } from 'react'
import { AlertTriangle, Anchor, Building2, CircleAlert, FileCheck2, FileText, FlaskConical, Globe, Hotel, Info, Landmark, Lightbulb, MapPin, Plane, Swords, TextSearch, TrainFront, Upload, Waypoints, Workflow } from 'lucide-react'
import ResourcePage, { type Api, type FieldDef, type Resource } from '../engine/ResourcePage'
import type { Rec, Val } from '../types'
import { Button, Field, Sheet, TextArea, fmtDate, fmtTime } from '../ui'
import { cn } from '../../components/ui'
import { channelColor, pageTypes, slugify, statusColor } from './data'
import { Meter, SampleBadge, seoScore, useSeo, useTraffic } from './kit'
import { DomainDns } from './DomainDns'
import { brandFormKey, checkDomainDns, isBrand } from '../cmsApi'
import { LANGUAGE_FORM, readLanguages } from '../settings/brandConfig'
import { openPageBuilder } from '../cms/builder/open'
import { runRule } from './automation'

type Seo = ReturnType<typeof useSeo>

const str = (v: Val | undefined) => (v === null || v === undefined ? '' : String(v))
const mono = (v: unknown) => <span className="font-mono text-[11.5px]">{String(v ?? '')}</span>
const dot = ' · '
const green = 'var(--sys-green)'
const orange = 'var(--sys-orange)'
const red = 'var(--sys-red)'
const gray = 'var(--sys-gray)'
const blue = 'var(--sys-blue)'
const PRIVATE = /^\/(account|booking|checkout|dashboard|wallet|agents?|admin|partner-portal)(\/|$)/

/**
 * An experiment's measured result: views and organic visits on its target pages from the start date to
 * the end (or today), against the same number of days just before the start. From the website's traffic.
 */
function ExperimentResult({ draft }: { draft: Record<string, Val> }) {
  const paths = str(draft.pages).split(/[\s,]+/).map((p) => p.trim()).filter((p) => p.startsWith('/'))
  const start = Date.parse(str(draft.start))
  const [today] = useState(() => Date.now())
  const end = Math.min(Date.parse(str(draft.end)) || today, today)
  const ready = paths.length > 0 && !Number.isNaN(start) && start <= today
  const span = ready ? Math.max(1, Math.round((end - start) / 86_400_000) + 1) : 1
  const back = ready ? Math.min(400, Math.round((today - start) / 86_400_000) + 1 + span) : 1
  const { live, loading, report, error } = useTraffic(back, ready ? paths : [])
  const box = (body: React.ReactNode) => <div className="rounded-[16px] bg-[var(--tint-1)] p-3 text-[12.5px] shadow-[inset_0_0_0_1px_var(--hair)]">{body}</div>
  if (!ready) return box(<span className="text-muted">Add target pages (e.g. /fleet/suv) and a start date to measure the result from the website’s traffic.</span>)
  if (!live) return box(<span className="text-muted">Sign in to measure the result.</span>)
  if (loading) return box(<span className="text-muted">Measuring…</span>)
  if (error || !report?.series) return box(<span className="text-[var(--sys-red)]">{error || 'No traffic data'}</span>)
  const day = (iso: string) => Date.parse(iso)
  const startDay = new Date(start).toISOString().slice(0, 10)
  const endDay = new Date(end).toISOString().slice(0, 10)
  const beforeFrom = new Date(start - span * 86_400_000).toISOString().slice(0, 10)
  const sum = (from: string, to: string, key: 'views' | 'organic') =>
    Object.values(report.series ?? {}).reduce((a, s) => a + s.filter((d) => d.date >= from && d.date <= to).reduce((b, d) => b + d[key], 0), 0)
  const dayBefore = new Date(day(startDay) - 86_400_000).toISOString().slice(0, 10)
  const rows = (['views', 'organic'] as const).map((k) => {
    const before = sum(beforeFrom, dayBefore, k)
    const after = sum(startDay, endDay, k)
    return { k, before, after, pct: before ? Math.round(((after - before) / before) * 100) : null }
  })
  return box(
    <div className="grid gap-2">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Measured on {paths.length} page(s): {span} day(s) from the start vs the {span} day(s) before</span>
      {rows.map((r) => (
        <div key={r.k} className="flex items-center justify-between gap-3">
          <span>{r.k === 'views' ? 'Page views' : 'Organic visits'}</span>
          <span className="tabular-nums">
            {r.before.toLocaleString('en-GB')} → <b>{r.after.toLocaleString('en-GB')}</b>
            {r.pct != null && <span className={r.pct >= 0 ? 'ml-2 text-[var(--sys-green)]' : 'ml-2 text-[var(--sys-red)]'}>{r.pct >= 0 ? '+' : ''}{r.pct}%</span>}
          </span>
        </div>
      ))}
      <span className="text-[11.5px] text-muted">Before/after, not a controlled test: seasons and other changes also move these numbers.</span>
    </div>,
  )
}

const HOST = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/
/** A development address for testing the website locally: localhost, 127.0.0.1, *.localhost or *.test, with an optional port. */
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|[a-z0-9-]+\.(localhost|test))(:\d{2,5})?$/

const set = (api: Api, r: Rec, patch: Record<string, Val>, msg: string) => api.save({ ...r, ...patch }, msg)

function domainField(seo: Seo, required = true): FieldDef {
  return { key: 'domainId', label: 'Domain', type: 'select', required, options: seo.domains.map((d) => String(d.id)), labels: Object.fromEntries(seo.domains.map((d) => [String(d.id), String(d.domainName)])) }
}
const channelField: FieldDef = { key: 'channel', label: 'Channel', type: 'select', options: ['B2C', 'B2B'], required: true }

/** Google-style result, social card and the on-page checks for the page being edited. */
function PagePreview({ draft, rows, seo }: { draft: Record<string, Val>; rows: Rec[]; seo: Seo }) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const host = str(seo.domain(draft.domainId)?.canonicalHost).replace(/^https?:\/\//, '') || 'example.com'
  const title = str(draft.seoTitle) || str(draft.metaTitle) || str(draft.title)
  const desc = str(draft.metaDescription)
  const kw = str(draft.primaryKeyword).toLowerCase()
  const t = title.length
  const dl = desc.length
  const dupTitle = !!title && rows.some((r) => (str(r.seoTitle) || str(r.metaTitle)).toLowerCase() === title.toLowerCase())
  const dupDesc = !!desc && rows.some((r) => str(r.metaDescription).toLowerCase() === desc.toLowerCase())
  const checks: [boolean, string, 'ok' | 'warn' | 'bad'][] = [
    [t >= 30 && t <= 60, `Title ${t} characters (30–60)`, t > 70 || t === 0 ? 'bad' : 'warn'],
    [dl >= 70 && dl <= 155, `Description ${dl} characters (70–155)`, dl === 0 ? 'bad' : 'warn'],
    [!kw || title.toLowerCase().includes(kw), 'Primary keyword in title', 'warn'],
    [!kw || desc.toLowerCase().includes(kw), 'Primary keyword in description', 'warn'],
    [!!str(draft.h1), 'Has an H1', 'bad'],
    [!dupTitle, dupTitle ? 'Duplicate title on another page' : 'Unique title', 'bad'],
    [!dupDesc, dupDesc ? 'Duplicate description on another page' : 'Unique description', 'warn'],
    [!(PRIVATE.test(str(draft.slug)) && draft.robots === 'Index'), PRIVATE.test(str(draft.slug)) ? 'Private area must be noindex' : 'Public URL', 'bad'],
  ]
  const passed = checks.filter((c) => c[0]).length
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted">Search preview</span>
        <div className="ml-auto flex rounded-full bg-[var(--tint-2)] p-0.5 text-[11.5px] font-medium">
          {(['desktop', 'mobile'] as const).map((d) => (
            <button key={d} type="button" onClick={() => setDevice(d)} className={cn('rounded-full px-2.5 py-1 capitalize transition-colors', device === d ? 'bg-[var(--thumb)] text-ink shadow-[var(--thumb-shadow)]' : 'text-muted')}>
              {d}
            </button>
          ))}
        </div>
      </div>
      <div className={cn('rounded-[16px] bg-white p-4 text-left shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)] transition-[max-width] duration-300', device === 'mobile' ? 'max-w-[340px]' : 'max-w-none')} style={{ fontFamily: 'arial, sans-serif' }}>
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-full bg-[#f1f3f4] text-[11px] font-bold text-[#1a73e8]">{host[0]?.toUpperCase()}</span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[13px] text-[#202124]">{seo.brand(draft.domainId)}</span>
            <span className="block truncate text-[11.5px] text-[#4d5156]">
              {host}
              {str(draft.slug).split('/').filter(Boolean).map((p) => ` › ${p}`)}
            </span>
          </span>
        </div>
        <p className={cn('mt-1.5 text-[#1a0dab]', device === 'mobile' ? 'text-[16px] leading-[22px]' : 'text-[19px] leading-[26px]')}>{cut(title || 'Page title', device === 'mobile' ? 70 : 60)}</p>
        <p className="mt-0.5 text-[13px] leading-[20px] text-[#4d5156]">{cut(desc || 'Add a meta description to control this snippet.', device === 'mobile' ? 120 : 158)}</p>
      </div>
      <div className="overflow-hidden rounded-[16px] bg-[var(--tint-1)] shadow-[inset_0_0_0_1px_var(--hair)]">
        <div className="grid h-24 place-items-center bg-[linear-gradient(135deg,color-mix(in_srgb,var(--sys-blue)_30%,transparent),color-mix(in_srgb,var(--sys-purple)_30%,transparent))] text-[11px] font-medium text-muted">{str(draft.ogImage) ? 'Social image set' : 'No social image — the default is used'}</div>
        <div className="px-3 py-2">
          <p className="text-[10.5px] uppercase text-muted">{host}</p>
          <p className="truncate text-[13px] font-semibold">{str(draft.ogTitle) || title || 'Page title'}</p>
        </div>
      </div>
      <div className="rounded-[16px] bg-[var(--tint-1)] p-3 shadow-[inset_0_0_0_1px_var(--hair)]">
        <p className="mb-2 flex items-center gap-2 text-[12px] font-semibold">
          On-page checks <span className="text-muted">{passed}/{checks.length} passed</span>
          <Meter value={(passed / checks.length) * 100} className="ml-auto w-24" />
        </p>
        <ul className="grid gap-1 text-[12px] sm:grid-cols-2">
          {checks.map(([ok, label, sev]) => (
            <li key={label} className="flex items-center gap-1.5">
              <span className="size-1.5 shrink-0 rounded-full" style={{ background: ok ? green : sev === 'bad' ? red : orange }} />
              <span className={ok ? 'text-muted' : ''}>{label}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-muted">Checks are guidance, not a ranking guarantee.</p>
      </div>
    </div>
  )
}

function CsvImport({ api }: { api: Api }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('from,to,type\n/old-heathrow,/heathrow-airport-transfers,301')
  const rows = text
    .split('\n')
    .slice(1)
    .map((l) => l.split(',').map((x) => x.trim()))
    .filter((c) => c[0])
  const bad = rows.filter(([from, to, type]) => !from.startsWith('/') || !['301', '302', '307', '308', '410'].includes(type ?? '') || (type !== '410' && !to))
  return (
    <>
      <Button variant="plain" onClick={() => setOpen(true)} className="px-3">
        <Upload size={15} /> <span className="hidden sm:inline">Import CSV</span>
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Import redirects"
        sub="Columns: from, to, type (301, 302, 307, 308 or 410)"
        onSubmit={() => {
          if (bad.length || !rows.length) return
          rows.forEach(([from, to, type]) => api.save({ id: 0, from, to: type === '410' ? '' : to, type, hits: 0, active: true }, ''))
          api.notify(`${rows.length} redirects imported`)
          setOpen(false)
        }}
        footer={
          <>
            <Button variant="plain" className="ml-auto" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!!bad.length || !rows.length}>
              Import {rows.length}
            </Button>
          </>
        }
      >
        <Field label="CSV">
          <TextArea rows={8} value={text} onChange={(e) => setText(e.target.value)} className="font-mono text-[12px]" />
        </Field>
        <p className={cn('mt-2 text-[12px]', bad.length ? 'text-[var(--sys-red)]' : 'text-muted')}>{bad.length ? `${bad.length} row(s) invalid — paths must start with / and type must be 301, 302, 307, 308 or 410.` : `${rows.length} row(s) ready.`}</p>
      </Sheet>
    </>
  )
}

function build(id: string, seo: Seo): Resource | null {
  const pages = seo.pages
  const domainName = (r: Rec) => seo.domainName(r.domainId)
  const chan = (r: Rec) => <span style={{ color: channelColor[r.channel as 'B2C'] }} className="font-semibold">{str(r.channel)}</span>

  switch (id) {
    case 'seo/domains':
      return {
        coll: 'seoDomains',
        title: 'Domains',
        singular: 'Domain',
        caption: 'Primary, secondary, subdomain, country and white-label domains',
        search: ['domainName', 'tenant', 'country'],
        addLabel: 'Add domain',
        defaults: () => ({ domainType: 'Secondary', channel: 'B2C', country: 'United Kingdom', defaultLanguage: 'en-GB', supportedLanguages: 'en-GB', verification: 'Not verified', seoStatus: 'Setup', health: 0 }),
        status: { key: 'seoStatus', colors: { Active: green, Setup: orange, Archived: gray } },
        fields: [
          { key: 'domainName', label: 'Domain name', required: true, placeholder: 'www.example.co.uk', full: true, hint: 'For local testing: localhost:3001' },
          { key: 'domainType', label: 'Type', type: 'select', options: ['Primary', 'Secondary', 'Subdomain', 'Country', 'White-label'] },
          channelField,
          { key: 'tenant', label: 'Tenant / partner', required: true },
          { key: 'country', label: 'Country' },
          { key: 'defaultLanguage', label: 'Default language', placeholder: 'en-GB' },
          { key: 'supportedLanguages', label: 'Supported languages', placeholder: 'en-GB, fr-FR' },
          { key: 'canonicalHost', label: 'Canonical host', type: 'url', required: true, full: true, placeholder: 'https://www.example.co.uk', hint: 'For local testing: http://localhost:3001' },
          { key: 'seoStatus', label: 'SEO status', type: 'select', options: ['Active', 'Setup', 'Archived'] },
        ],
        validate: (d, rows) => {
          const e: Record<string, string> = {}
          const name = str(d.domainName).trim().toLowerCase()
          const local = LOCAL_HOST.test(name)
          if (name && !HOST.test(name) && !local) e.domainName = 'Enter a host like www.example.co.uk (or localhost:3001 for local testing) — no https:// or paths'
          else if (rows.some((r) => r.id !== d.id && str(r.domainName).toLowerCase() === name)) e.domainName = 'This domain is already set up'
          const ch = str(d.canonicalHost)
          // A local test domain may use http://; a real one must use https://
          const scheme = local ? /^https?:\/\// : /^https:\/\//
          if (ch && !scheme.test(ch)) e.canonicalHost = local ? 'Start with http:// or https://' : 'Use https://'
          else if (ch && name && !ch.replace(/^https?:\/\//, '').replace(/\/$/, '').endsWith(name.replace(/^www\./, ''))) e.canonicalHost = 'Canonical host must be on this domain'
          if (str(d.defaultLanguage) && !/^[a-z]{2}(-[A-Z]{2})?$/.test(str(d.defaultLanguage))) e.defaultLanguage = 'Use a code like en-GB'
          return e
        },
        preview: (d) => {
          const host = str(d.canonicalHost).replace(/\/$/, '') || `https://${str(d.domainName) || 'example.com'}`
          return (
            <>
            <DomainDns draft={d} />
            <div className="mt-3 rounded-[16px] bg-[var(--tint-1)] p-3 text-[12px] shadow-[inset_0_0_0_1px_var(--hair)]">
              <p className="mb-1.5 font-semibold">Configuration preview</p>
              {[
                ['Sitemap', `${host}/sitemap.xml`],
                ['Robots', `${host}/robots.txt`],
                ['Canonical', `${host}/…`],
                ['x-default', str(d.defaultLanguage) || 'en-GB'],
              ].map(([k, v]) => (
                <p key={k} className="flex gap-2 py-0.5">
                  <span className="w-20 shrink-0 text-muted">{k}</span>
                  <span className="truncate font-mono text-[11.5px]">{v}</span>
                </p>
              ))}
            </div>
            </>
          )
        },
        onSave: (rec, api, isNew) => {
          api.save({ ...rec, domainName: str(rec.domainName).trim().toLowerCase() }, isNew ? 'Domain added' : 'Domain updated')
          seo.log(`${isNew ? 'added' : 'updated'} ${str(rec.domainName)}`)
        },
        actions: [
          {
            label: 'Run check',
            when: (r) => r.seoStatus !== 'Archived',
            run: (r, api) => {
              if (!api.session?.apiId || !isBrand(r.brand)) return api.notify('Sign in with your staff account to run a real DNS check', 'error')
              api.notify(`Checking ${str(r.domainName)}…`)
              void checkDomainDns(r.brand, Number(r.id))
                .then((row) => {
                  api.actions.applyContentRow('seoDomains', { ...row, brand: r.brand as Val })
                  api.notify(`${str(r.domainName)}: ${str(row.verification)} (health ${str(row.health)}). Open the domain to see what to fix.`)
                  seo.log(`checked DNS of ${str(r.domainName)}: ${str(row.verification)}`)
                })
                .catch((e: unknown) => api.notify(e instanceof Error ? e.message : 'The check failed', 'error'))
            },
          },
          { label: 'Archive', when: (r) => r.seoStatus !== 'Archived', danger: true, run: (r, api) => set(api, r, { seoStatus: 'Archived' }, 'Domain archived') },
          { label: 'Restore', when: (r) => r.seoStatus === 'Archived', run: (r, api) => set(api, r, { seoStatus: 'Setup' }, 'Domain restored') },
        ],
        list: {
          icon: Globe,
          color: (r) => channelColor[r.channel as 'B2C'],
          title: (r) => str(r.domainName),
          sub: (r) => <>{chan(r)}{dot}{str(r.domainType)}{dot}{str(r.tenant)}{dot}{str(r.defaultLanguage)}{dot}<span className={r.verification === 'Not verified' ? 'text-[var(--sys-orange)]' : ''}>{str(r.verification)}</span></>,
          meta: (r) => (
            <span className="flex items-center gap-2">
              <Meter value={Number(r.health)} />
              <span className="w-6 tabular-nums">{Number(r.health)}</span>
            </span>
          ),
        },
        columns: [],
      }

    case 'seo/pages': {
      // The pages made in WebCMS → Pages. They are created and designed there; here they get their SEO.
      const score = (r: Rec) => seoScore(r)
      // Languages from Settings → Languages of the brand(s) in view; empty means the brand's default
      const books = (seo.selectedBrand === 'all' ? seo.brands : isBrand(seo.selectedBrand) ? [seo.selectedBrand] : []).map((b) => readLanguages(seo.data.forms[brandFormKey(LANGUAGE_FORM, b)] as Record<string, Val> | undefined))
      const langs = new Map<string, string>()
      for (const book of books) for (const l of book.list) if (l.enabled && !langs.has(l.code)) langs.set(l.code, l.name || l.code)
      const defaults = [...new Set(books.map((b) => b.defaultLanguage).filter(Boolean))]
      const defaultLabel = defaults.length === 1 ? `${langs.get(defaults[0]) ?? defaults[0]} (${defaults[0]})` : 'the brand’s default'
      return {
        coll: 'cmsPages',
        title: 'SEO pages',
        singular: 'Page',
        caption: 'Every page from WebCMS → Pages. Create and design pages there; set their SEO here. Changes go live through Review & publish.',
        search: ['title', 'slug', 'primaryKeyword', 'seoTitle'],
        sortKey: 'updatedAt',
        add: false,
        sheetWidth: 720,
        status: { key: 'status', colors: statusColor },
        fields: [
          { key: 'seoTitle', label: 'Meta title', full: true, hint: 'Up to 60 characters. The page title is used when empty.' },
          { key: 'metaDescription', label: 'Meta description', type: 'textarea', hint: '50 to 160 characters' },
          { key: 'h1', label: 'H1', full: true, hint: 'The page title is used when empty' },
          { key: 'primaryKeyword', label: 'Primary keyword' },
          { key: 'secondaryKeywords', label: 'Secondary keywords', placeholder: 'comma separated' },
          { key: 'intent', label: 'Search intent', type: 'select', options: ['Transactional', 'Commercial', 'Informational', 'Navigational'] },
          { key: 'pageType', label: 'Page type', type: 'select', options: pageTypes },
          { key: 'robots', label: 'Robots', type: 'select', options: ['Index', 'Noindex'] },
          { key: 'canonical', label: 'Canonical URL', type: 'url', full: true, placeholder: 'Leave blank for self-referencing' },
          { key: 'ogTitle', label: 'Open Graph title' },
          { key: 'ogImage', label: 'Social image URL', type: 'url' },
          { key: 'imageAlt', label: 'Image alt text', full: true },
          {
            key: 'language',
            label: 'Language',
            type: 'select',
            options: [...langs.keys()],
            labels: Object.fromEntries([...langs].map(([code, name]) => [code, `${name} (${code})`])),
            none: `Default: ${defaultLabel}`,
            hint: 'From Settings → Languages',
          },
          { key: 'country', label: 'Country' },
        ],
        validate: (d, rows) => {
          const e: Record<string, string> = {}
          const title = str(d.seoTitle)
          if (PRIVATE.test(str(d.slug)) && d.robots === 'Index') e.robots = 'Private areas must stay noindex'
          if (title.length > 70) e.seoTitle = 'Over 70 characters — it will be cut off'
          else if (title && rows.some((r) => str(r.seoTitle).toLowerCase() === title.toLowerCase())) e.seoTitle = 'Another page has this meta title'
          return e
        },
        preview: (d, rows) => <PagePreview draft={d} rows={rows} seo={seo} />,
        actions: [
          { label: 'Review & publish', intent: 'workflow' },
          { label: 'Design', run: (r) => openPageBuilder({ coll: 'cmsPages', id: r.id }) },
        ],
        list: {
          icon: FileText,
          color: 'var(--sys-blue)',
          title: (r) => str(r.title),
          sub: (r) => <>{mono(str(r.slug))}{r.pageType ? `${dot}${str(r.pageType)}` : ''}{r.primaryKeyword ? `${dot}“${str(r.primaryKeyword)}”` : ''}{dot}<span className={r.robots === 'Noindex' ? 'text-[var(--sys-orange)]' : ''}>{r.robots === 'Noindex' ? 'noindex' : 'indexable'}</span></>,
          meta: (r) => (
            <span className="flex items-center gap-2">
              <Meter value={score(r)} />
              <span className="w-12 text-right">{fmtDate(str(r.updatedAt))}</span>
            </span>
          ),
        },
        columns: [],
      }
    }

    case 'seo/keywords': {
      const all = seo.list('seoKeywords')
      const counts = all.reduce<Record<string, Set<string>>>((m, k) => ((m[`${str(k.keyword)}|${k.domainId}`] ??= new Set()).add(str(k.targetPage)), m), {})
      const cannibal = (r: Rec) => (counts[`${str(r.keyword)}|${r.domainId}`]?.size ?? 0) > 1
      return {
        coll: 'seoKeywords',
        title: 'Keywords',
        singular: 'Keyword',
        caption: 'Volumes, difficulty and positions are sample data until a provider is connected',
        search: ['keyword', 'cluster', 'targetPage'],
        sortKey: 'volume',
        addLabel: 'Add keyword',
        defaults: () => ({ intent: 'Transactional', domainId: '1', channel: 'B2C', country: 'United Kingdom', language: 'en-GB', priority: 'Medium', source: 'Manual' }),
        status: { key: 'priority', colors: { High: red, Medium: orange, Low: gray } },
        header: () => <SampleBadge />,
        stats: (rows) => [
          { label: 'Tracked keywords', value: rows.length, color: blue, icon: <TextSearch size={15} /> },
          { label: 'Mapped to a page', value: rows.filter((r) => r.targetPage).length, color: green, icon: <FileCheck2 size={15} /> },
          { label: 'Keyword gaps', value: rows.filter((r) => !r.targetPage).length, color: orange, icon: <Lightbulb size={15} />, note: 'No target page yet' },
          { label: 'Cannibalisation', value: rows.filter(cannibal).length, color: red, icon: <AlertTriangle size={15} />, note: 'Same keyword, different pages' },
        ],
        fields: [
          { key: 'keyword', label: 'Keyword', required: true, full: true },
          { key: 'cluster', label: 'Cluster / group' },
          { key: 'intent', label: 'Intent', type: 'select', options: ['Transactional', 'Commercial', 'Informational', 'Navigational'] },
          { key: 'targetPage', label: 'Target page', type: 'select', options: ['', ...new Set(pages.map((p) => str(p.slug)))] },
          domainField(seo),
          channelField,
          { key: 'country', label: 'Country' },
          { key: 'language', label: 'Language' },
          { key: 'priority', label: 'Priority', type: 'select', options: ['High', 'Medium', 'Low'] },
          { key: 'volume', label: 'Search volume (manual)', type: 'number' },
          { key: 'difficulty', label: 'Difficulty 0–100 (manual)', type: 'number' },
          { key: 'position', label: 'Position (manual)', type: 'number' },
        ],
        validate: (d, rows): Record<string, string> => (rows.some((r) => str(r.keyword).toLowerCase() === str(d.keyword).trim().toLowerCase() && Number(r.domainId) === Number(d.domainId) && str(r.targetPage) === str(d.targetPage)) ? { keyword: 'Already tracked for this page' } : {}),
        list: {
          icon: TextSearch,
          color: (r) => (cannibal(r) ? red : channelColor[r.channel as 'B2C']),
          title: (r) => str(r.keyword),
          sub: (r) => (
            <>
              {str(r.cluster) || 'No cluster'}
              {dot}
              {str(r.intent)}
              {dot}
              {r.targetPage ? mono(r.targetPage) : <span className="text-[var(--sys-orange)]">No target page</span>}
              {cannibal(r) && <span className="text-[var(--sys-red)]">{dot}competes with another page</span>}
            </>
          ),
          meta: (r) => (
            <span className="block text-right">
              <span className="block font-semibold text-ink">{Number(r.volume).toLocaleString('en-GB')}/mo</span>
              <span className="block text-[11.5px]">KD {str(r.difficulty)}{dot}{r.position ? `#${str(r.position)}` : 'Not ranking'}</span>
            </span>
          ),
        },
        columns: [],
      }
    }

    case 'seo/competitors':
      return {
        coll: 'seoCompetitors',
        title: 'Competitors',
        singular: 'Competitor',
        caption: 'Overlap and gaps are sample data — no traffic or backlink figures are shown',
        search: ['domain', 'market', 'focus'],
        addLabel: 'Add competitor',
        defaults: () => ({ channel: 'B2C', market: 'United Kingdom', overlap: 0, source: 'Manual' }),
        status: { key: 'channel', colors: { B2C: blue, B2B: 'var(--sys-purple)' } },
        header: () => <SampleBadge />,
        fields: [
          { key: 'domain', label: 'Competitor domain', required: true },
          channelField,
          { key: 'market', label: 'Market' },
          { key: 'focus', label: 'Focus' },
          { key: 'overlap', label: 'Keyword overlap % (sample/manual)', type: 'percent' },
          { key: 'urlPattern', label: 'URL pattern', placeholder: '/cities/{city}' },
          { key: 'contentGap', label: 'Content gap', type: 'textarea' },
        ],
        validate: (d): Record<string, string> => (str(d.domain) && !HOST.test(str(d.domain).toLowerCase()) ? { domain: 'Enter a host like example.com' } : {}),
        actions: [{ label: 'Snapshot', run: (r, api) => set(api, r, { snapshotAt: seo.now() }, 'Snapshot simulated — no pages were fetched') }],
        list: {
          icon: Swords,
          color: red,
          title: (r) => str(r.domain),
          sub: (r) => <>{str(r.focus)}{dot}{str(r.market)}{dot}gap: {str(r.contentGap) || '—'}{dot}{mono(r.urlPattern)}</>,
          meta: (r) => (
            <span className="block text-right">
              <span className="flex items-center justify-end gap-2"><Meter value={Number(r.overlap)} color={orange} /> {str(r.overlap)}%</span>
              <span className="block text-[11.5px]">snapshot {r.snapshotAt ? fmtDate(str(r.snapshotAt)) : 'never'}</span>
            </span>
          ),
        },
        columns: [],
      }

    case 'seo/opportunities':
      return {
        coll: 'seoOpportunities',
        title: 'Opportunities',
        singular: 'Opportunity',
        caption: 'Found from your own data — airports, routes, fleet and bookings. No demand figures are invented.',
        search: ['suggestedPage', 'rationale', 'pageType'],
        sortKey: 'score',
        add: false,
        status: { key: 'status', colors: { New: blue, 'Draft created': green, Dismissed: gray } },
        fields: [
          { key: 'suggestedPage', label: 'Suggested page', required: true, full: true },
          { key: 'pageType', label: 'Page type', type: 'select', options: pageTypes },
          domainField(seo),
          channelField,
          { key: 'priority', label: 'Priority', type: 'select', options: ['High', 'Medium', 'Low'] },
          { key: 'rationale', label: 'Rationale', type: 'textarea' },
        ],
        actions: [
          {
            label: 'Create draft',
            when: (r) => r.status === 'New' && Number(r.score) >= 40,
            run: (r, api) => {
              seo.savePage({ id: 0, title: str(r.suggestedPage), slug: `/${slugify(str(r.suggestedPage))}`, domainId: Number(r.domainId), channel: str(r.channel), pageType: str(r.pageType), primaryKeyword: str(r.suggestedPage).toLowerCase(), intent: str(r.intent), robots: 'Noindex', status: 'Draft', score: 35, metaTitle: '', metaDescription: '', h1: str(r.suggestedPage), language: 'en-GB', country: 'United Kingdom' }, 'Draft page created in Page Studio')
              set(api, r, { status: 'Draft created' }, '')
              seo.log(`created a draft from opportunity “${str(r.suggestedPage)}”`)
            },
          },
          { label: 'Dismiss', when: (r) => r.status === 'New', run: (r, api) => set(api, r, { status: 'Dismissed' }, 'Opportunity dismissed') },
        ],
        list: {
          icon: Lightbulb,
          color: (r) => (Number(r.score) >= 70 ? 'var(--sys-yellow)' : Number(r.score) >= 40 ? orange : gray),
          title: (r) => str(r.suggestedPage),
          sub: (r) => <>{chan(r)}{dot}{domainName(r)}{dot}{str(r.rationale)}{Number(r.score) < 40 && <span className="text-[var(--sys-red)]">{dot}needs verified coverage</span>}</>,
          meta: (r) => (
            <span className="block text-right">
              <span className="flex items-center justify-end gap-2"><Meter value={Number(r.score)} /> {str(r.score)}</span>
              <span className="block text-[11.5px]">needs: {str(r.requires)}</span>
            </span>
          ),
        },
        columns: [],
      }

    case 'seo/local':
      return {
        coll: 'seoLocations',
        title: 'Locations',
        singular: 'Location',
        caption: 'Only verified service coverage can get a local page',
        search: ['name', 'region', 'country'],
        sortKey: 'completeness',
        addLabel: 'Add location',
        defaults: () => ({ type: 'City', country: 'United Kingdom', verified: false, pages: 0, completeness: 0 }),
        status: { key: 'type', colors: { City: blue, Airport: 'var(--sys-indigo)', Station: 'var(--sys-teal)', 'Business district': 'var(--sys-purple)', Hotel: 'var(--sys-pink)', 'Convention centre': orange } },
        stats: (rows) => [
          { label: 'Locations', value: rows.length, color: blue, icon: <MapPin size={15} /> },
          { label: 'With a page', value: rows.filter((r) => Number(r.pages) > 0).length, color: green, icon: <FileCheck2 size={15} /> },
          { label: 'Verified, no page', value: rows.filter((r) => r.verified && !Number(r.pages)).length, color: orange, icon: <Lightbulb size={15} /> },
          { label: 'Avg. completeness', value: Math.round(rows.reduce((t, r) => t + Number(r.completeness), 0) / Math.max(rows.length, 1)), color: 'var(--sys-teal)', icon: <Info size={15} />, format: (n) => `${n}%` },
        ],
        fields: [
          { key: 'name', label: 'Name', required: true },
          { key: 'type', label: 'Type', type: 'select', options: ['City', 'Airport', 'Station', 'Business district', 'Hotel', 'Convention centre', 'Region'] },
          { key: 'region', label: 'Region' },
          { key: 'country', label: 'Country' },
          { key: 'completeness', label: 'Content completeness %', type: 'percent' },
          { key: 'verified', label: 'Verified service coverage', type: 'boolean', hint: 'Drivers actually serve this location' },
        ],
        actions: [
          {
            label: 'Create page',
            when: (r) => !!r.verified && !Number(r.pages),
            run: (r, api) => {
              const type = r.type === 'Airport' ? 'Airport transfer' : 'City chauffeur'
              const title = r.type === 'Airport' ? `${str(r.name)} Airport Transfers` : `Chauffeur Service ${str(r.name)}`
              seo.savePage({ id: 0, title, slug: `/${slugify(title)}`, domainId: r.country === 'France' ? 4 : 1, channel: 'B2C', pageType: type, primaryKeyword: title.toLowerCase(), robots: 'Noindex', status: 'Draft', score: 30, h1: title, metaTitle: '', metaDescription: '', language: r.country === 'France' ? 'fr-FR' : 'en-GB', country: str(r.country) }, 'Local page draft created')
              set(api, r, { pages: 1 }, '')
            },
          },
        ],
        list: {
          icon: MapPin,
          iconOf: (r) => ({ Airport: Plane, Station: TrainFront, 'Business district': Building2, Hotel, 'Convention centre': Landmark })[str(r.type)] ?? MapPin,
          color: (r) => (r.verified ? 'var(--sys-red)' : gray),
          title: (r) => str(r.name),
          sub: (r) => <>{str(r.region)}{dot}{str(r.country)}{dot}{r.verified ? 'Verified coverage' : <span className="text-[var(--sys-orange)]">Coverage not verified</span>}{dot}{str(r.pages)} page(s)</>,
          meta: (r) => (
            <span className="flex items-center gap-2">
              <Meter value={Number(r.completeness)} />
              <span className="w-8 tabular-nums">{str(r.completeness)}%</span>
            </span>
          ),
        },
        columns: [],
      }

    case 'seo/technical':
      return {
        coll: 'seoIssues',
        title: 'Audit issues',
        singular: 'Issue',
        caption: 'From the last simulated crawl — no live crawler is connected',
        search: ['pageUrl', 'description', 'category'],
        sortKey: 'detectedAt',
        add: false,
        status: { key: 'severity', colors: { Critical: red, Warning: orange, Notice: blue } },
        header: (_rows, api) => (
          <Button
            variant="plain"
            onClick={() => {
              api.save({ id: 0, pageUrl: '/heathrow-airport-transfers', domainId: 1, category: 'Metadata', severity: 'Notice', description: 'Open Graph image missing', recommendation: 'Add a 1200×630 social image', status: 'Open', detectedAt: seo.now() }, 'Audit simulated — 1 new notice')
              seo.log('ran a simulated technical audit')
            }}
          >
            Run audit
          </Button>
        ),
        stats: (rows) => {
          const open = rows.filter((r) => r.status === 'Open')
          return [
            { label: 'Critical', value: open.filter((r) => r.severity === 'Critical').length, color: red, icon: <CircleAlert size={15} /> },
            { label: 'Warnings', value: open.filter((r) => r.severity === 'Warning').length, color: orange, icon: <AlertTriangle size={15} /> },
            { label: 'Notices', value: open.filter((r) => r.severity === 'Notice').length, color: blue, icon: <Info size={15} /> },
            { label: 'Fixed', value: rows.filter((r) => r.status === 'Fixed').length, color: green, icon: <FileCheck2 size={15} /> },
          ]
        },
        fields: [
          { key: 'pageUrl', label: 'URL', required: true },
          { key: 'category', label: 'Category' },
          { key: 'severity', label: 'Severity', type: 'select', options: ['Critical', 'Warning', 'Notice'] },
          { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Fixed', 'Ignored'] },
          { key: 'description', label: 'Problem', type: 'textarea' },
          { key: 'recommendation', label: 'Recommendation', type: 'textarea' },
        ],
        actions: [
          { label: 'Mark fixed', when: (r) => r.status === 'Open', run: (r, api) => set(api, r, { status: 'Fixed' }, 'Marked fixed') },
          { label: 'Reopen', when: (r) => r.status !== 'Open', run: (r, api) => set(api, r, { status: 'Open' }, 'Reopened') },
        ],
        list: {
          icon: AlertTriangle,
          iconOf: (r) => (r.severity === 'Critical' ? CircleAlert : r.severity === 'Warning' ? AlertTriangle : Info),
          color: (r) => (r.severity === 'Critical' ? red : r.severity === 'Warning' ? orange : blue),
          title: (r) => str(r.description),
          sub: (r) => <>{mono(`${domainName(r)}${str(r.pageUrl)}`)}{dot}{str(r.category)}{dot}{str(r.recommendation)}</>,
          meta: (r) => fmtDate(str(r.detectedAt)),
          off: (r) => r.status !== 'Open' && str(r.status),
        },
        columns: [],
      }

    case 'seo/canonicals': {
      const redirects = seo.list('redirects')
      const conflict = (r: Rec) => {
        const c = str(r.canonical)
        const host = str(seo.domain(r.domainId)?.canonicalHost)
        if (/^https?:\/\//.test(c) && host && !c.startsWith(host)) return 'Points to another host'
        if (redirects.some((x) => x.from === c && x.active)) return 'Points to a redirect'
        if (pages.some((p) => p.slug === c && Number(p.domainId) === Number(r.domainId) && p.robots === 'Noindex')) return 'Points to a noindex page'
        if (c === str(r.source)) return ''
        return ''
      }
      return {
        coll: 'seoCanonicals',
        title: 'Canonical rules',
        singular: 'Canonical',
        caption: 'Tell search engines which URL is the main version',
        search: ['source', 'canonical'],
        addLabel: 'Add canonical',
        defaults: () => ({ domainId: '1' }),
        stats: (rows) => [
          { label: 'Rules', value: rows.length, color: 'var(--sys-teal)', icon: <Anchor size={15} /> },
          { label: 'Conflicts', value: rows.filter((r) => conflict(r)).length, color: red, icon: <AlertTriangle size={15} /> },
        ],
        fields: [
          domainField(seo),
          { key: 'source', label: 'Source URL', required: true, full: true, placeholder: '/page?utm_source=…' },
          { key: 'canonical', label: 'Canonical URL', required: true, full: true },
          { key: 'note', label: 'Note', full: true },
        ],
        validate: (d, rows) => {
          const e: Record<string, string> = {}
          if (str(d.source) && !str(d.source).startsWith('/')) e.source = 'Start with /'
          if (str(d.canonical) && !/^(\/|https:\/\/)/.test(str(d.canonical))) e.canonical = 'Start with / or https://'
          if (rows.some((r) => r.source === d.source && Number(r.domainId) === Number(d.domainId))) e.source = 'This URL already has a canonical rule'
          if (rows.some((r) => r.source === d.canonical && r.canonical === d.source)) e.canonical = 'Creates a canonical loop'
          return e
        },
        list: {
          icon: Anchor,
          color: (r) => (conflict(r) ? red : 'var(--sys-teal)'),
          title: (r) => <span className="font-mono text-[13px] font-medium">{str(r.source)}</span>,
          sub: (r) => <>→ {mono(r.canonical)}{dot}{domainName(r)}</>,
          meta: (r) => (conflict(r) ? <span className="font-medium text-[var(--sys-red)]">{conflict(r)}</span> : <span className="text-[var(--sys-green)]">No conflicts</span>),
        },
        columns: [],
      }
    }

    case 'seo/redirects': {
      const all = seo.list('redirects')
      const chainOf = (r: Rec) => all.find((x) => x.id !== r.id && x.active && x.from === r.to)
      return {
        coll: 'redirects',
        title: 'Redirects',
        singular: 'Redirect',
        caption: 'Shared with WebCMS → Redirects. Chains and loops are flagged.',
        search: ['from', 'to'],
        sortKey: 'hits',
        addLabel: 'Add redirect',
        defaults: () => ({ type: '301', hits: 0, active: true, domainId: '1' }),
        status: { key: 'type', colors: { '301': green, '302': blue, '307': 'var(--sys-indigo)', '308': 'var(--sys-teal)', '410': red } },
        header: (_r, api) => <CsvImport api={api} />,
        stats: (rows) => [
          { label: 'Redirects', value: rows.length, color: orange, icon: <Waypoints size={15} /> },
          { label: 'Chains', value: rows.filter((r) => chainOf(r)).length, color: red, icon: <AlertTriangle size={15} />, note: 'Redirect to another redirect' },
          { label: 'Gone (410)', value: rows.filter((r) => r.type === '410').length, color: gray, icon: <CircleAlert size={15} /> },
        ],
        fields: [
          { key: 'from', label: 'From path', required: true, full: true },
          { key: 'to', label: 'To path or URL', full: true, hint: 'Leave blank for 410 Gone' },
          { key: 'type', label: 'Type', type: 'select', options: ['301', '302', '307', '308', '410'], hint: '301/308 permanent · 302/307 temporary · 410 gone' },
          { ...domainField(seo, false) },
          { key: 'active', label: 'Active', type: 'boolean' },
        ],
        validate: (d, rows) => {
          const e: Record<string, string> = {}
          const from = str(d.from)
          const to = str(d.to)
          if (from && !from.startsWith('/')) e.from = 'Start with /'
          else if (rows.some((r) => r.from === from)) e.from = 'This path already redirects'
          if (d.type !== '410' && !to) e.to = 'Required unless the type is 410'
          else if (to && !/^(\/|https:\/\/)/.test(to)) e.to = 'Start with / or https://'
          else if (to === from) e.to = 'A URL can’t redirect to itself'
          else if (to && rows.some((r) => r.from === to && r.to === from)) e.to = `Creates a loop with ${to} → ${from}`
          return e
        },
        list: {
          icon: Waypoints,
          color: (r) => (chainOf(r) ? red : orange),
          title: (r) => <span className="font-mono text-[13px] font-medium">{str(r.from)}</span>,
          sub: (r) => (
            <>
              {r.type === '410' ? 'Gone — removed permanently' : <>→ {mono(r.to)}</>}
              {chainOf(r) && <span className="text-[var(--sys-red)]">{dot}chain: → {str(chainOf(r)!.to)}</span>}
              {r.domainId ? `${dot}${domainName(r)}` : ''}
            </>
          ),
          meta: (r) => `${Number(r.hits).toLocaleString('en-GB')} hits`,
          off: (r) => !r.active && 'Off',
        },
        columns: [],
      }
    }

    case 'seo/experiments':
      return {
        coll: 'seoExperiments',
        title: 'Experiments',
        singular: 'Experiment',
        caption: 'Before/after observations — not controlled A/B tests, so results aren’t proof of cause',
        search: ['name', 'hypothesis', 'pages'],
        addLabel: 'New experiment',
        defaults: () => ({ status: 'Planned' }),
        status: { key: 'status', colors: { Planned: gray, Running: blue, Completed: green } },
        fields: [
          { key: 'name', label: 'Name', required: true, full: true },
          { key: 'hypothesis', label: 'Hypothesis', type: 'textarea' },
          { key: 'pages', label: 'Target pages', full: true, hint: 'Addresses separated by commas, e.g. /fleet/suv, /pricing', placeholder: '/fleet/suv' },
          { key: 'baseline', label: 'Baseline' },
          { key: 'success', label: 'Success criteria' },
          { key: 'change', label: 'Change made', type: 'textarea' },
          { key: 'start', label: 'Start', type: 'date' },
          { key: 'end', label: 'End', type: 'date' },
          { key: 'status', label: 'Status', type: 'select', options: ['Planned', 'Running', 'Completed'] },
          { key: 'conclusion', label: 'Conclusion', type: 'textarea' },
        ],
        validate: (d): Record<string, string> => (str(d.start) && str(d.end) && str(d.end) < str(d.start) ? { end: 'End must be after the start' } : d.status === 'Completed' && !str(d.conclusion) ? { conclusion: 'Record a conclusion before completing' } : {}),
        preview: (d) => <ExperimentResult draft={d} />,
        actions: [
          { label: 'Start', when: (r) => r.status === 'Planned', run: (r, api) => set(api, r, { status: 'Running' }, 'Experiment started') },
          { label: 'Complete', when: (r) => r.status === 'Running', run: (r, api) => (str(r.conclusion) ? set(api, r, { status: 'Completed' }, 'Experiment completed') : api.notify('Open it and record a conclusion first')) },
        ],
        list: {
          icon: FlaskConical,
          color: 'var(--sys-mint)',
          title: (r) => str(r.name),
          sub: (r) => <>{str(r.hypothesis)}{dot}{mono(r.pages)}</>,
          meta: (r) => <span className="block text-right"><span className="block">{r.start ? fmtDate(str(r.start)) : '—'} – {r.end ? fmtDate(str(r.end)) : '—'}</span><span className="block text-[11.5px]">{str(r.success)}</span></span>,
        },
        columns: [],
      }

    case 'seo/automation':
      return {
        coll: 'seoRules',
        title: 'Rules',
        singular: 'Rule',
        caption: 'When this happens → if this is true → do this. Run now applies a rule to the pages it matches; New page and Page updated rules run when a page is saved in the SEO tools.',
        search: ['name', 'trigger', 'action'],
        addLabel: 'New rule',
        defaults: () => ({ trigger: 'New page', condition: 'Missing metadata', action: 'Create metadata draft', schedule: 'On event', enabled: false }),
        fields: [
          { key: 'name', label: 'Name', required: true, full: true },
          { key: 'trigger', label: 'When', type: 'select', options: ['New page', 'Page updated', 'Audit completed', 'Sitemap changed', 'Performance decline', 'Schedule'] },
          { key: 'condition', label: 'If', type: 'select', options: ['Missing metadata', 'Low content quality', 'Not eligible for indexing', 'Status is Published', 'Awaiting approval', 'Generated by landing factory', 'All B2C domains', 'All B2B domains', 'Clicks down 30% week on week'] },
          { key: 'action', label: 'Then', type: 'select', options: ['Create metadata draft', 'Run audit', 'Suggest internal links', 'Create approval task', 'Queue sitemap update', 'Notify user'] },
          { key: 'schedule', label: 'Schedule' },
          { key: 'enabled', label: 'Enabled', type: 'boolean' },
        ],
        preview: (d) => (
          <div className="flex flex-wrap items-center gap-2 rounded-[16px] bg-[var(--tint-1)] p-3 text-[12.5px] shadow-[inset_0_0_0_1px_var(--hair)]">
            {[
              ['When', d.trigger, blue],
              ['If', d.condition, orange],
              ['Then', d.action, green],
            ].map(([k, v, c], i) => (
              <span key={String(k)} className="flex items-center gap-2">
                {i > 0 && <span className="text-muted">→</span>}
                <span className="rounded-[10px] px-2.5 py-1.5" style={{ background: `color-mix(in srgb, ${c} 14%, transparent)` }}>
                  <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-muted">{String(k)}</span>
                  <span className="font-medium">{str(v as Val)}</span>
                </span>
              </span>
            ))}
          </div>
        ),
        actions: [
          {
            label: 'Run now',
            run: (r) => {
              void runRule(seo, r, { event: 'Run now' }).then((o) => seo.notify(o.result === 'Failed' ? `${str(r.name)}: failed — see the log` : `${str(r.name)}: ${o.detail}`, o.result === 'Failed' ? 'error' : undefined))
            },
          },
          { label: 'Disable', when: (r) => !!r.enabled, run: (r, api) => set(api, r, { enabled: false }, 'Rule disabled') },
          { label: 'Enable', when: (r) => !r.enabled, run: (r, api) => set(api, r, { enabled: true }, 'Rule enabled') },
        ],
        list: {
          icon: Workflow,
          color: orange,
          title: (r) => str(r.name),
          sub: (r) => <>When {str(r.trigger).toLowerCase()} → if {str(r.condition).toLowerCase()} → {str(r.action).toLowerCase()}</>,
          meta: (r) => <span className="block text-right"><span className="block">{str(r.schedule)}</span><span className="block text-[11.5px]">{r.lastRun ? `last ${fmtDate(str(r.lastRun))} ${fmtTime(str(r.lastRun))}` : 'never run'}</span></span>,
          off: (r) => !r.enabled && 'Disabled',
        },
        columns: [],
      }
  }
  return null
}

/** A list-style SEO page, built from the current domains and pages. */
export function SeoList({ id }: { id: string }) {
  const seo = useSeo()
  const res = useMemo(() => build(id, seo), [id, seo])
  if (!res) return null
  return <ResourcePage key={id} res={res} />
}

