import { useRef, useState } from 'react'
import { ArrowDown, Check, CircleAlert, Copy, Factory, Sparkles, X } from 'lucide-react'
import { Reveal } from '../../../components/motion'
import FormPage from '../../engine/FormPage'
import type { Rec, Val } from '../../types'
import { Button, Chip, Group, Row, RowIcon, RowSelect, Tabs, fmtDate, fmtTime, rowInputCls } from '../../ui'
import { cn } from '../../../components/ui'
import { channelColor, fill, slugify, sources, variables, type Variable } from '../data'
import { Meter, SampleBadge, useSeo } from '../kit'

const str = (v: Val | undefined) => (v === null || v === undefined ? '' : String(v))

/* ───────────────────────── Channels ───────────────────────── */

const channelSections = (ch: 'B2C' | 'B2B') => [
  {
    title: `${ch} defaults`,
    caption: ch === 'B2B' ? 'Used by partner, agent and white-label domains. Partner dashboards and wallets are always noindex.' : 'Used by passenger-facing domains.',
    fields: [
      { key: 'titleSuffix', label: 'Title suffix', hint: '{brand} is replaced per domain' },
      { key: 'titleMax', label: 'Title length limit', type: 'number' as const },
      { key: 'descMax', label: 'Description length limit', type: 'number' as const },
      { key: 'robotsDefault', label: 'Default robots', type: 'select' as const, options: ['index, follow', 'noindex, follow', 'noindex, nofollow'] },
      { key: 'defaultSchema', label: 'Default schema', type: 'select' as const, options: ['Service', 'Organization', 'LocalBusiness', 'WebPage'] },
      { key: 'ogImage', label: 'Default social image', type: 'url' as const },
    ],
  },
  {
    title: 'Indexing',
    caption: 'Generated pages stay noindex until someone approves and publishes them.',
    fields: [
      { key: 'sitemapInclude', label: 'Include in sitemaps', type: 'boolean' as const },
      { key: 'schemaOrg', label: 'Output structured data', type: 'boolean' as const },
      { key: 'indexGenerated', label: 'Index generated pages on publish', type: 'boolean' as const },
    ],
  },
]

export function ChannelsPage() {
  const seo = useSeo()
  const [ch, setCh] = useState<'B2C' | 'B2B'>('B2C')
  const count = (c: string) => seo.domains.filter((d) => d.channel === c && d.seoStatus !== 'Archived').length
  const levels = [
    ['Page', 'Set in SEO Page Studio'],
    ['Domain', 'Canonical host, language, robots.txt'],
    ['Channel', `${ch} defaults below`],
    ['Global', 'Settings & Permissions'],
  ]
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs id="seo-ch" label="Channel" value={ch} onChange={setCh} options={[{ value: 'B2C', label: `B2C · ${count('B2C')} domains` }, { value: 'B2B', label: `B2B · ${count('B2B')} domains` }]} />
      </div>
      <Reveal>
        <Group title="Which setting wins" footer="The most specific value is used. An empty page field falls back to its domain, then channel, then global.">
          <div className="flex flex-wrap items-center gap-2 p-4">
            {levels.map(([k, v], i) => (
              <span key={k} className="flex items-center gap-2">
                {i > 0 && <span className="text-muted">›</span>}
                <span className="rounded-[12px] px-3 py-2" style={{ background: `color-mix(in srgb, ${channelColor[ch]} ${22 - i * 5}%, transparent)` }}>
                  <span className="block text-[13px] font-semibold">{k}</span>
                  <span className="block text-[11.5px] text-muted">{v}</span>
                </span>
              </span>
            ))}
          </div>
        </Group>
      </Reveal>
      <FormPage key={ch} form={{ key: ch === 'B2C' ? 'seoB2C' : 'seoB2B', saved: `${ch} SEO defaults saved`, sections: channelSections(ch) }} />
    </div>
  )
}

/* ───────────────────────── Dynamic SEO engine ───────────────────────── */

const templateFields = [
  ['slugTemplate', 'Slug'],
  ['titleTemplate', 'Meta title'],
  ['descriptionTemplate', 'Meta description'],
  ['h1Template', 'H1'],
] as const
type TKey = (typeof templateFields)[number][0]

const sampleDefaults: Record<Variable, string> = { city: 'London', airport: 'Heathrow', country: 'United Kingdom', origin: 'Heathrow', destination: 'Oxford', service_type: 'Airport transfer', vehicle_type: 'Executive Saloon', language: 'en-GB', brand: '' }

function Result({ label, tpl, values, slug, limit }: { label: string; tpl: string; values: Partial<Record<Variable, string>>; slug?: boolean; limit?: [number, number] }) {
  const r = fill(tpl, values)
  const text = slug ? `/${slugify(r.text)}` : r.text
  const bad = r.missing.length > 0 || r.unknown.length > 0
  return (
    <div className="pt-row flex flex-col gap-1 px-4 py-3">
      <span className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted">
        {label}
        {limit && !bad && <Meter value={(text.length / limit[1]) * 100} color={text.length >= limit[0] && text.length <= limit[1] ? 'var(--sys-green)' : 'var(--sys-orange)'} className="ml-auto w-14" />}
        {limit && !bad && <span className="tabular-nums normal-case tracking-normal">{text.length}/{limit[1]}</span>}
      </span>
      <span className={cn('break-words text-[13.5px]', slug && 'font-mono text-[12.5px]', bad && 'text-muted')}>{text || '—'}</span>
      {r.missing.length > 0 && <span className="text-[12px] text-[var(--sys-red)]">Missing value for {r.missing.map((m) => `{${m}}`).join(', ')}</span>}
      {r.unknown.length > 0 && <span className="text-[12px] text-[var(--sys-red)]">Unknown variable {r.unknown.map((m) => `{${m}}`).join(', ')}</span>}
    </div>
  )
}

export function DynamicPage() {
  const seo = useSeo()
  const templates = seo.list('seoTemplates')
  const [sel, setSel] = useState(Number(templates[0]?.id ?? 0))
  const tpl = templates.find((t) => t.id === sel)
  const [draft, setDraft] = useState<Record<string, Val>>(tpl ?? {})
  const [vals, setVals] = useState<Record<Variable, string>>(sampleDefaults)
  const focus = useRef<TKey>('titleTemplate')
  const refs = useRef<Partial<Record<TKey, HTMLTextAreaElement | null>>>({})
  const values = { ...vals, brand: vals.brand || seo.brand(draft.domainId) }
  const dirty = tpl && templateFields.some(([k]) => draft[k] !== tpl[k])
  const anyBad = templateFields.some(([k]) => fill(str(draft[k]), values).unknown.length)

  const pick = (id: number) => {
    setSel(id)
    setDraft(templates.find((t) => t.id === id) ?? {})
  }
  const insert = (v: string) => {
    const k = focus.current
    const el = refs.current[k]
    const cur = str(draft[k])
    const at = el?.selectionStart ?? cur.length
    const next = `${cur.slice(0, at)}{${v}}${cur.slice(el?.selectionEnd ?? at)}`
    setDraft({ ...draft, [k]: next })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(at + v.length + 2, at + v.length + 2)
    })
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[260px_minmax(0,1fr)_minmax(0,1fr)]">
      <Reveal>
        <Group title="Templates" footer="Lower priority numbers win when two templates match a page.">
          {templates.map((t) => (
            <button key={t.id} type="button" onClick={() => pick(Number(t.id))} className={cn('pt-row flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--tint-1)]', sel === t.id && 'bg-[color-mix(in_srgb,var(--sys-blue)_12%,transparent)]')}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-medium">{str(t.name)}</span>
                <span className="block truncate text-[12px] text-muted">{str(t.channel)} · {seo.domainName(t.domainId)}</span>
              </span>
              {!t.enabled && <span className="text-[11px] text-muted">Off</span>}
              <span className="text-[11px] tabular-nums text-muted">#{str(t.priority)}</span>
            </button>
          ))}
        </Group>
      </Reveal>
      <Reveal delay={0.04} className="flex min-w-0 flex-col gap-6">
        <Group title="Template" right={<span className="text-[11.5px] text-muted">Tap a variable to insert it</span>}>
          <div className="flex flex-wrap gap-1.5 px-4 py-3">
            {variables.map((v) => (
              <button key={v} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(v)} className="rounded-full bg-[color-mix(in_srgb,var(--sys-orange)_14%,transparent)] px-2.5 py-1 font-mono text-[11.5px] font-medium text-[color-mix(in_srgb,var(--sys-orange)_70%,var(--ink))] transition active:scale-95 hover:bg-[color-mix(in_srgb,var(--sys-orange)_22%,transparent)]">
                {`{${v}}`}
              </button>
            ))}
          </div>
          {templateFields.map(([k, label]) => (
            <div key={k} className="pt-row flex flex-col gap-1 px-4 py-2.5">
              <label htmlFor={`tpl-${k}`} className="text-[12px] font-medium text-muted">{label}</label>
              <textarea
                id={`tpl-${k}`}
                ref={(el) => {
                  refs.current[k] = el
                }}
                rows={k === 'descriptionTemplate' ? 3 : 1}
                value={str(draft[k])}
                onFocus={() => (focus.current = k)}
                onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                className="w-full resize-none rounded-[10px] bg-[var(--tint-1)] px-3 py-2 font-mono text-[12.5px] outline-none ring-inset focus:ring-2 focus:ring-[var(--sys-blue)]"
              />
            </div>
          ))}
          <div className="flex items-center gap-2 px-4 py-3">
            {anyBad && <span className="flex items-center gap-1 text-[12px] text-[var(--sys-red)]"><CircleAlert size={13} /> Fix unknown variables to save</span>}
            <Button variant="plain" className="ml-auto" disabled={!dirty} onClick={() => setDraft(tpl ?? {})}>Discard</Button>
            <Button disabled={!dirty || anyBad} onClick={() => tpl && seo.save('seoTemplates', { ...tpl, ...draft }, 'Template saved')}>Save template</Button>
          </div>
        </Group>
      </Reveal>
      <Reveal delay={0.08} className="flex min-w-0 flex-col gap-6">
        <Group title="Sample record" footer="Clear a value to see how a missing variable is reported.">
          {variables.map((v) => (
            <Row key={v} label={<span className="font-mono text-[12.5px]">{`{${v}}`}</span>} htmlFor={`var-${v}`}>
              <input id={`var-${v}`} value={v === 'brand' ? values.brand : vals[v]} onChange={(e) => setVals({ ...vals, [v]: e.target.value })} className={rowInputCls} placeholder="(empty)" />
            </Row>
          ))}
        </Group>
        <Group title="Output">
          <Result label="Slug" tpl={str(draft.slugTemplate)} values={values} slug />
          <Result label="Meta title" tpl={str(draft.titleTemplate)} values={values} limit={[30, 60]} />
          <Result label="Meta description" tpl={str(draft.descriptionTemplate)} values={values} limit={[70, 155]} />
          <Result label="H1" tpl={str(draft.h1Template)} values={values} />
        </Group>
      </Reveal>
    </div>
  )
}

/* ───────────────────────── Landing page generator ───────────────────────── */

const families = {
  airport: { label: 'Airport transfers', source: sources.airport, type: 'Airport transfer' },
  city: { label: 'City chauffeur', source: sources.city, type: 'City chauffeur' },
  route: { label: 'Routes', source: sources.route, type: 'Route transfer' },
  vehicle: { label: 'Vehicle categories', source: sources.vehicle, type: 'Vehicle category' },
} as const
type Family = keyof typeof families
const airportCity: Record<string, string> = { Heathrow: 'London', Gatwick: 'London', Stansted: 'London', Luton: 'London', 'London City': 'London', 'Manchester Airport': 'Manchester', 'Charles de Gaulle': 'Paris' }

export function GeneratorPage({ go }: { go: (id: string) => void }) {
  const seo = useSeo()
  const limit = Number(seo.forms.seoSettings?.maxBulkDrafts ?? 25)
  const [family, setFamily] = useState<Family>('airport')
  const [picked, setPicked] = useState<string[]>(['Heathrow', 'Gatwick', 'Luton'])
  const templates = seo.list('seoTemplates').filter((t) => t.pageType === families[family].type)
  const [tplId, setTplId] = useState(0)
  const tpl = templates.find((t) => t.id === tplId) ?? templates[0]
  const [domainId, setDomainId] = useState(1)
  const [vehicle, setVehicle] = useState('Executive Saloon')
  const [done, setDone] = useState<number | null>(null)

  const changeFamily = (f: Family) => {
    setFamily(f)
    setPicked([])
    setTplId(0)
    setDone(null)
  }
  const rows = picked.map((item) => {
    const [origin, destination] = item.split(' → ')
    const vals: Partial<Record<Variable, string>> = {
      brand: seo.brand(domainId),
      vehicle_type: family === 'vehicle' ? item : vehicle,
      service_type: families[family].type,
      ...(family === 'airport' && { airport: item, city: airportCity[item] }),
      ...(family === 'city' && { city: item }),
      ...(family === 'route' && { origin, destination }),
      ...(family === 'vehicle' && { city: 'London' }),
    }
    const slug = fill(str(tpl?.slugTemplate), vals)
    const title = fill(str(tpl?.titleTemplate), vals)
    const desc = fill(str(tpl?.descriptionTemplate), vals)
    const h1 = fill(str(tpl?.h1Template), vals)
    const url = `/${slugify(slug.text)}`
    const missing = [...new Set([...slug.missing, ...title.missing, ...desc.missing, ...h1.missing])]
    const dup = seo.pages.some((p) => Number(p.domainId) === domainId && p.slug === url)
    return { item, url, title: title.text, desc: desc.text, h1: h1.text, missing, dup }
  })
  const ok = rows.filter((r) => !r.missing.length && !r.dup)
  const over = ok.length > limit

  const generate = () => {
    ok.slice(0, limit).forEach((r) =>
      seo.savePage({ id: 0, title: r.h1, slug: r.url, domainId, channel: str(tpl?.channel) || 'B2C', pageType: families[family].type, primaryKeyword: r.h1.toLowerCase(), metaTitle: r.title, metaDescription: r.desc, h1: r.h1, robots: 'Noindex', status: 'Draft', score: 55, language: domainId === 4 ? 'fr-FR' : 'en-GB', country: domainId === 4 ? 'France' : 'United Kingdom', generated: true, templateId: Number(tpl?.id) }, ''),
    )
    seo.log(`generated ${Math.min(ok.length, limit)} ${families[family].label.toLowerCase()} drafts from the landing factory`)
    seo.notify(`${Math.min(ok.length, limit)} drafts created — noindex until approved`)
    setDone(Math.min(ok.length, limit))
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
      <Reveal className="flex flex-col gap-6">
        <Group title="1 · Page family">
          {(Object.keys(families) as Family[]).map((f) => (
            <Row key={f} label={families[f].label} hint={`${families[f].source.length} verified sources`} onClick={() => changeFamily(f)} chevron={false} value={family === f ? <Check size={16} className="text-[var(--sys-blue)]" /> : undefined} />
          ))}
        </Group>
        <Group title="2 · Template & domain">
          <Row label="Template" htmlFor="gen-tpl">
            <RowSelect id="gen-tpl" value={str(tpl?.id)} onChange={(e) => setTplId(Number(e.target.value))}>
              {templates.length ? templates.map((t) => <option key={t.id} value={t.id}>{str(t.name)}</option>) : <option value="">No template for this family</option>}
            </RowSelect>
          </Row>
          <Row label="Domain" htmlFor="gen-domain">
            <RowSelect id="gen-domain" value={domainId} onChange={(e) => setDomainId(Number(e.target.value))}>
              {seo.domains.filter((d) => d.seoStatus !== 'Archived').map((d) => <option key={d.id} value={d.id}>{str(d.domainName)}</option>)}
            </RowSelect>
          </Row>
          {family !== 'vehicle' && (
            <Row label="Vehicle" htmlFor="gen-vehicle">
              <RowSelect id="gen-vehicle" value={vehicle} onChange={(e) => setVehicle(e.target.value)}>
                {sources.vehicle.map((v) => <option key={v}>{v}</option>)}
              </RowSelect>
            </Row>
          )}
        </Group>
        <Group title="3 · Sources" footer="Only locations and vehicles you actually serve are listed.">
          <div className="flex flex-wrap gap-1.5 p-4">
            {families[family].source.map((s) => {
              const on = picked.includes(s)
              return (
                <button key={s} type="button" aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== s) : [...picked, s])} className={cn('rounded-full px-3 py-1.5 text-[12.5px] font-medium transition active:scale-95', on ? 'bg-[var(--sys-blue)] text-white' : 'bg-[var(--tint-2)] text-ink hover:bg-[var(--tint-3)]')}>
                  {s}
                </button>
              )
            })}
          </div>
        </Group>
      </Reveal>
      <Reveal delay={0.05} className="flex min-w-0 flex-col gap-6">
        <Group
          title={`Preview · ${rows.length} URLs`}
          right={<span className="text-[11.5px] text-muted">limit {limit} per run</span>}
          footer="Drafts are created as noindex and go through review before anything is published."
        >
          {!rows.length && <Row label="Pick at least one source" hint="Each source becomes one draft page" />}
          {rows.map((r) => (
            <div key={r.item} className="pt-row flex items-start gap-3 px-4 py-3">
              <RowIcon icon={Factory} color={r.missing.length || r.dup ? 'var(--sys-gray)' : 'var(--sys-teal)'} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-mono text-[12.5px]"><span className="text-muted">{seo.domainName(domainId)}</span>{r.url}</span>
                <span className="block truncate text-[13px] font-medium">{r.title}</span>
                <span className="line-clamp-2 text-[12px] text-muted">{r.desc}</span>
              </span>
              {r.dup ? <Chip color="var(--sys-orange)">Already exists</Chip> : r.missing.length ? <Chip color="var(--sys-red)">Missing {r.missing.join(', ')}</Chip> : <Chip color="var(--sys-green)">Ready</Chip>}
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2 px-4 py-3">
            <span className={cn('text-[12px]', over ? 'text-[var(--sys-orange)]' : 'text-muted')}>
              {ok.length} ready{rows.length - ok.length ? ` · ${rows.length - ok.length} skipped` : ''}{over ? ` · only the first ${limit} will be created` : ''}
            </span>
            {done !== null ? (
              <Button className="ml-auto" variant="plain" onClick={() => go('seo/approvals')}>
                {done} drafts created — review <ArrowDown size={14} className="-rotate-90" />
              </Button>
            ) : (
              <Button className="ml-auto" disabled={!ok.length || !tpl} onClick={generate}>
                Create {Math.min(ok.length, limit)} drafts
              </Button>
            )}
          </div>
        </Group>
      </Reveal>
    </div>
  )
}

/* ───────────────────────── AI SEO studio ───────────────────────── */

const tasks = ['Meta title', 'Meta description', 'FAQ ideas', 'Content outline'] as const
type Task = (typeof tasks)[number]

/** Stand-in for a model call: deterministic text built from the page's own fields. */
function mockGenerate(page: Rec, task: Task, tone: string, brand: string) {
  const kw = str(page.primaryKeyword) || str(page.title).toLowerCase()
  const t = str(page.title)
  const formal = tone === 'Professional'
  switch (task) {
    case 'Meta title':
      return `${t} – ${formal ? 'Fixed-Price Chauffeurs' : 'Book in 60 Seconds'} | ${brand}`.slice(0, 60)
    case 'Meta description':
      return `${formal ? 'Pre-book' : 'Grab'} ${kw} with licensed chauffeurs, flight tracking and meet & greet. Fixed prices, instant confirmation from ${brand}.`.slice(0, 155)
    case 'FAQ ideas':
      return [`How far in advance should I book ${kw}?`, `What happens if my flight is delayed?`, `Which vehicles are available for ${t.toLowerCase()}?`, 'Is the price fixed or metered?'].join('\n')
    case 'Content outline':
      return [`H2: Why choose ${brand} for ${kw}`, 'H2: Vehicles and capacity', 'H2: How booking works', 'H2: Meet & greet and waiting time', 'H2: Frequently asked questions'].join('\n')
  }
}

export function AiPage() {
  const seo = useSeo()
  const settings = seo.forms.seoSettings ?? {}
  const pages = seo.pages.filter((p) => p.status !== 'Archived')
  const [pageId, setPageId] = useState(Number(pages[0]?.id ?? 0))
  const [task, setTask] = useState<Task>('Meta description')
  const [tone, setTone] = useState(str(settings.aiTone) || 'Professional')
  const [out, setOut] = useState('')
  const page = pages.find((p) => p.id === pageId)
  const drafts = [...seo.list('seoAiDrafts')].sort((a, b) => Number(b.id) - Number(a.id))

  const apply = (d: Rec) => {
    const p = seo.pages.find((x) => x.id === d.pageId)
    if (!p) return
    const field = d.task === 'Meta title' ? 'metaTitle' : d.task === 'Meta description' ? 'metaDescription' : null
    if (field) seo.savePage({ ...p, [field]: str(d.text) }, `${str(d.task)} applied to ${str(p.title)} — new version kept`)
    seo.save('seoAiDrafts', { ...d, status: field ? 'Applied' : 'Approved', reviewedBy: seo.session?.name ?? '', reviewedAt: seo.now() }, field ? '' : 'Approved — copy it into the page content')
    seo.log(`approved an AI ${str(d.task).toLowerCase()} for ${str(p.title)}`)
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Reveal className="flex flex-col gap-6">
        <Group title="Generate" right={<SampleBadge label={str(settings.aiProvider) || 'Mock (no provider)'} />} footer="No AI provider is connected. Text is produced by a local template so the review flow can be tried safely.">
          <Row label="Page" htmlFor="ai-page">
            <RowSelect id="ai-page" value={pageId} onChange={(e) => setPageId(Number(e.target.value))}>
              {pages.map((p) => <option key={p.id} value={p.id}>{str(p.title)}</option>)}
            </RowSelect>
          </Row>
          <Row label="Task" htmlFor="ai-task">
            <RowSelect id="ai-task" value={task} onChange={(e) => setTask(e.target.value as Task)}>
              {tasks.map((t) => <option key={t}>{t}</option>)}
            </RowSelect>
          </Row>
          <Row label="Tone" htmlFor="ai-tone">
            <RowSelect id="ai-tone" value={tone} onChange={(e) => setTone(e.target.value)}>
              {['Professional', 'Friendly'].map((t) => <option key={t}>{t}</option>)}
            </RowSelect>
          </Row>
          <div className="flex justify-end px-4 py-3">
            <Button disabled={!page} onClick={() => page && setOut(mockGenerate(page, task, tone, seo.brand(page.domainId)))}>
              <Sparkles size={15} /> Generate
            </Button>
          </div>
        </Group>
        {out && page && (
          <Group title="Suggestion" footer="Nothing changes on the page until a reviewer approves this draft.">
            <div className="px-4 py-3">
              <textarea aria-label="Suggestion" value={out} onChange={(e) => setOut(e.target.value)} rows={task.endsWith('s') || task === 'Content outline' ? 5 : 3} className="w-full resize-none rounded-[12px] bg-[var(--tint-1)] px-3 py-2 text-[13.5px] outline-none focus:ring-2 focus:ring-[var(--sys-blue)]" />
              <p className="mt-1 text-[11.5px] tabular-nums text-muted">{out.length} characters</p>
            </div>
            <div className="flex gap-2 px-4 py-3">
              <Button variant="plain" onClick={() => navigator.clipboard?.writeText(out)}><Copy size={14} /> Copy</Button>
              <Button
                className="ml-auto"
                onClick={() => {
                  seo.save('seoAiDrafts', { id: 0, pageId, pageTitle: str(page.title), task, text: out, tone, status: 'Draft', createdBy: seo.session?.name ?? '', createdAt: seo.now() }, 'Saved as draft for review')
                  setOut('')
                }}
              >
                Save as draft
              </Button>
            </div>
          </Group>
        )}
      </Reveal>
      <Reveal delay={0.05}>
        <Group title={`Review queue · ${drafts.filter((d) => d.status === 'Draft').length}`} footer="Approving a title or description saves it to the page as a new version.">
          {!drafts.length && <Row label="No drafts yet" hint="Generated text waits here for a person to approve it" />}
          {drafts.map((d) => (
            <div key={d.id} className="pt-row flex flex-col gap-1.5 px-4 py-3">
              <span className="flex items-center gap-2 text-[12px] text-muted">
                <b className="font-semibold text-ink">{str(d.task)}</b> · {str(d.pageTitle)}
                <Chip className="ml-auto" color={d.status === 'Draft' ? 'var(--sys-orange)' : d.status === 'Rejected' ? 'var(--sys-gray)' : 'var(--sys-green)'}>{str(d.status)}</Chip>
              </span>
              <span className="whitespace-pre-line text-[13px]">{str(d.text)}</span>
              <span className="flex items-center gap-2 text-[11.5px] text-muted">
                {fmtDate(str(d.createdAt))}, {fmtTime(str(d.createdAt))}
                {d.status === 'Draft' && (
                  <span className="ml-auto flex gap-1.5">
                    <Button variant="plain" className="h-8 px-3 text-[12px]" onClick={() => seo.save('seoAiDrafts', { ...d, status: 'Rejected' }, 'Draft rejected')}><X size={13} /> Reject</Button>
                    <Button className="h-8 px-3 text-[12px]" onClick={() => apply(d)}><Check size={13} /> Approve</Button>
                  </span>
                )}
              </span>
            </div>
          ))}
        </Group>
      </Reveal>
    </div>
  )
}
