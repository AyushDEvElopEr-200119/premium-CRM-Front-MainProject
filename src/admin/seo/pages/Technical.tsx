import { useState } from 'react'
import { AlertTriangle, Check, CircleAlert, Copy, Download, EyeOff, FileText, Globe, Languages, Link2, ListTree, Plus, RefreshCw, RotateCcw, Trash2, Unlink, X } from 'lucide-react'
import { Reveal } from '../../../components/motion'
import type { Rec, Val } from '../../types'
import { Button, Chip, Confirm, Field, Group, Input, Row, RowIcon, RowSelect, SelectInput, Sheet, Switch, Tabs, TextArea, fmtDate, fmtTime } from '../../ui'
import { brandFormKey, isBrand } from '../../cmsApi'
import { LANGUAGE_FORM, readLanguages } from '../../settings/brandConfig'
import { cn } from '../../../components/ui'
import { useSeo } from '../kit'

const str = (v: Val | undefined) => (v === null || v === undefined ? '' : String(v))
const PRIVATE = /^\/(account|booking|checkout|dashboard|wallet|agents?|admin|partner-portal)(\/|$)/

function DomainPicker({ value, onChange, id }: { value: number; onChange: (n: number) => void; id: string }) {
  const seo = useSeo()
  return (
    <Group>
      <Row label="Domain" htmlFor={id} icon={<RowIcon icon={Globe} color="var(--sys-indigo)" />} wide>
        <RowSelect id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
          {seo.domains.filter((d) => d.seoStatus !== 'Archived').map((d) => <option key={d.id} value={d.id}>{str(d.domainName)}</option>)}
        </RowSelect>
      </Row>
    </Group>
  )
}

/* ───────────────────────── Internal links ───────────────────────── */

export function InternalLinksPage() {
  const seo = useSeo()
  const links = seo.list('seoLinks')
  const pages = seo.pages.filter((p) => p.status !== 'Archived' && Number(p.domainId) === 1)
  const approved = links.filter((l) => l.status === 'Approved')
  const inbound = (slug: Val) => approved.filter((l) => l.to === slug).length + (slug === '/' ? 3 : 0)
  const orphans = pages.filter((p) => p.slug !== '/' && !approved.some((l) => l.to === p.slug))

  // a small ring layout for the link graph
  const nodes = pages.slice(0, 12)
  const pos = (i: number) => {
    const a = (i / nodes.length) * Math.PI * 2 - Math.PI / 2
    return [200 + Math.cos(a) * 150, 175 + Math.sin(a) * 140]
  }
  const at = (slug: Val) => nodes.findIndex((n) => n.slug === slug)

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex min-w-0 flex-col gap-6">
        <Reveal>
          <Group title={`Suggestions · ${links.filter((l) => l.status === 'Suggested').length}`} footer="Approved links are added to the page body on its next publish.">
            {links.map((l) => (
              <div key={l.id} className="pt-row flex items-center gap-3 px-4 py-2.5">
                <RowIcon icon={Link2} color={l.status === 'Approved' ? 'var(--sys-green)' : l.status === 'Rejected' ? 'var(--sys-gray)' : 'var(--sys-cyan)'} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-[12.5px]">{str(l.from)} → {str(l.to)}</span>
                  <span className="block truncate text-[12px] text-muted">“{str(l.anchor)}” · {str(l.reason)}</span>
                </span>
                {l.status === 'Suggested' ? (
                  <span className="flex shrink-0 gap-1">
                    <button type="button" aria-label="Reject" onClick={() => seo.save('seoLinks', { ...l, status: 'Rejected' }, 'Suggestion rejected')} className="grid size-8 place-items-center rounded-full bg-[var(--tint-2)] text-muted transition active:scale-90 hover:text-ink"><X size={15} /></button>
                    <button type="button" aria-label="Approve" onClick={() => seo.save('seoLinks', { ...l, status: 'Approved' }, 'Link approved')} className="grid size-8 place-items-center rounded-full bg-[var(--sys-green)] text-white transition active:scale-90"><Check size={15} /></button>
                  </span>
                ) : (
                  <button type="button" onClick={() => seo.save('seoLinks', { ...l, status: 'Suggested' }, 'Moved back to suggestions')} className="flex shrink-0 items-center gap-1 text-[12px] text-muted hover:text-ink">
                    <Chip color={l.status === 'Approved' ? 'var(--sys-green)' : 'var(--sys-gray)'}>{str(l.status)}</Chip>
                    <RotateCcw size={12} />
                  </button>
                )}
              </div>
            ))}
          </Group>
        </Reveal>
        <Reveal delay={0.04}>
          <Group title={`Orphan pages · ${orphans.length}`} footer="No approved internal link points to these pages.">
            {orphans.map((p) => <Row key={p.id} icon={<RowIcon icon={Unlink} color="var(--sys-orange)" />} label={str(p.title)} hint={<span className="font-mono text-[11.5px]">{str(p.slug)}</span>} />)}
          </Group>
        </Reveal>
      </div>
      <Reveal delay={0.06}>
        <Group title="Link graph · premiumtransfer.co.uk" footer="Circle size shows inbound links. Green lines are approved, dashed are suggestions.">
          <svg viewBox="0 0 400 350" className="w-full" role="img" aria-label="Internal link graph">
            {links.filter((l) => l.status !== 'Rejected').map((l) => {
              const a = at(l.from)
              const b = at(l.to)
              if (a < 0 || b < 0) return null
              const [x1, y1] = pos(a)
              const [x2, y2] = pos(b)
              return <line key={l.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke={l.status === 'Approved' ? 'var(--sys-green)' : 'var(--sys-cyan)'} strokeWidth={1.5} strokeDasharray={l.status === 'Approved' ? undefined : '4 4'} opacity={0.8} />
            })}
            {nodes.map((n, i) => {
              const [x, y] = pos(i)
              const orphan = orphans.includes(n)
              return (
                <g key={n.id}>
                  <circle cx={x} cy={y} r={7 + inbound(n.slug) * 3} fill={orphan ? 'var(--sys-orange)' : 'var(--sys-blue)'} opacity={0.9} />
                  <text x={x} y={y + 20 + inbound(n.slug) * 3} textAnchor="middle" fontSize="9" fill="currentColor" className="text-muted">{str(n.slug).slice(0, 22)}</text>
                </g>
              )
            })}
          </svg>
        </Group>
      </Reveal>
    </div>
  )
}

/* ───────────────────────── Sitemaps ───────────────────────── */

export function SitemapsPage() {
  const seo = useSeo()
  const [domainId, setDomainId] = useState(1)
  const d = seo.domain(domainId)
  const host = str(d?.canonicalHost).replace(/\/$/, '')
  const all = seo.pages.filter((p) => Number(p.domainId) === domainId)
  const included = all.filter((p) => p.status === 'Published' && p.robots === 'Index' && !PRIVATE.test(str(p.slug)) && (!p.canonical || p.canonical === p.slug))
  const excluded = all.filter((p) => !included.includes(p))
  const why = (p: Rec) => (PRIVATE.test(str(p.slug)) ? 'Private area' : p.robots === 'Noindex' ? 'Noindex' : p.status !== 'Published' ? str(p.status) : 'Canonicalised elsewhere')
  const groups = Object.entries(included.reduce<Record<string, Rec[]>>((m, p) => ((m[str(p.pageType)] ??= []).push(p), m), {}))
  const runs = seo.list('seoSitemapRuns').filter((r) => Number(r.domainId) === domainId).sort((a, b) => str(b.at).localeCompare(str(a.at)))
  const index = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${groups.map(([g]) => `  <sitemap><loc>${host}/sitemap-${g.toLowerCase().replace(/[^a-z]+/g, '-')}.xml</loc></sitemap>`).join('\n')}\n</sitemapindex>\n`

  return (
    <div className="flex flex-col gap-6">
      <DomainPicker id="sm-domain" value={domainId} onChange={setDomainId} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <Reveal className="flex flex-col gap-6">
          <Group title="Summary" footer="Not submitted to any search engine — no Search Console connection.">
            <Row label="URLs included" icon={<RowIcon icon={ListTree} color="var(--sys-green)" />} value={<b className="tabular-nums text-ink">{included.length}</b>} />
            <Row label="Excluded" icon={<RowIcon icon={EyeOff} color="var(--sys-gray)" />} value={<span className="tabular-nums">{excluded.length}</span>} />
            <Row label="Child sitemaps" icon={<RowIcon icon={FileText} color="var(--sys-indigo)" />} value={<span className="tabular-nums">{groups.length}</span>} />
            <Row label="Last generated" value={runs[0] ? `${fmtDate(str(runs[0].at))}, ${fmtTime(str(runs[0].at))}` : 'Never'} />
          </Group>
          <Group>
            <Row
              label="Regenerate (simulated)"
              hint="Rebuild from what's published now"
              icon={<RowIcon icon={RefreshCw} color="var(--sys-green)" />}
              onClick={() => {
                seo.save('seoSitemapRuns', { id: 0, domainId, urls: included.length, at: seo.now(), by: seo.session?.name ?? '' }, 'Sitemap rebuilt locally — nothing was submitted')
                seo.log(`regenerated the sitemap for ${str(d?.domainName)} (simulated)`)
              }}
            />
            <Row
              label="Download sitemap index"
              icon={<RowIcon icon={Download} color="var(--sys-blue)" />}
              onClick={() => {
                const url = URL.createObjectURL(new Blob([index], { type: 'application/xml' }))
                const a = document.createElement('a')
                a.href = url
                a.download = 'sitemap.xml'
                a.click()
                URL.revokeObjectURL(url)
              }}
            />
          </Group>
          {runs.length > 0 && (
            <Group title="History">
              {runs.slice(0, 5).map((r) => <Row key={r.id} label={`${str(r.urls)} URLs`} hint={str(r.by)} value={`${fmtDate(str(r.at))}, ${fmtTime(str(r.at))}`} />)}
            </Group>
          )}
        </Reveal>
        <Reveal delay={0.05} className="flex min-w-0 flex-col gap-6">
          {groups.map(([g, ps]) => (
            <Group key={g} title={`${g} · ${ps.length}`}>
              {ps.map((p) => <Row key={p.id} icon={<RowIcon icon={FileText} color="var(--sys-green)" />} label={<span className="block truncate font-mono text-[12.5px]"><span className="text-muted">{host.replace('https://', '')}</span>{str(p.slug)}</span>} hint={`modified ${fmtDate(str(p.updatedAt))}`} />)}
            </Group>
          ))}
          {!groups.length && <Group><Row label="Nothing to include" hint="Publish an indexable page on this domain first" /></Group>}
          <Group title={`Excluded · ${excluded.length}`} footer="Private areas and noindex pages are never listed.">
            {excluded.map((p) => <Row key={p.id} icon={<RowIcon icon={EyeOff} color="var(--sys-gray)" />} label={<span className="font-mono text-[12.5px]">{str(p.slug)}</span>} value={why(p)} />)}
          </Group>
        </Reveal>
      </div>
    </div>
  )
}

/* ───────────────────────── Robots.txt ───────────────────────── */

const DIRECTIVE = /^(user-agent|disallow|allow|sitemap|crawl-delay|host)\s*:\s*(.*)$/i

function lint(text: string, host: string) {
  const errors: string[] = []
  const warnings: string[] = []
  let agent = false
  text.split('\n').forEach((raw, i) => {
    const line = raw.replace(/#.*/, '').trim()
    if (!line) return
    const m = DIRECTIVE.exec(line)
    if (!m) return errors.push(`Line ${i + 1}: “${line}” isn't a robots directive`)
    const [, key, val] = m
    const k = key.toLowerCase()
    if (k === 'user-agent') agent = true
    else if ((k === 'disallow' || k === 'allow') && !agent) errors.push(`Line ${i + 1}: ${key} before any User-agent`)
    if ((k === 'disallow' || k === 'allow') && val && !val.startsWith('/') && !val.startsWith('*')) errors.push(`Line ${i + 1}: paths must start with /`)
    if (k === 'sitemap' && !/^https:\/\//.test(val)) errors.push(`Line ${i + 1}: sitemap must be a full https:// URL`)
    if (k === 'sitemap' && host && !val.startsWith(host)) warnings.push(`Line ${i + 1}: sitemap is on another host`)
    if (k === 'disallow' && val === '/') warnings.push(`Line ${i + 1}: “Disallow: /” blocks the whole site`)
  })
  return { errors, warnings, high: /^disallow\s*:\s*\/\s*$/im.test(text) }
}

export function RobotsPage() {
  const seo = useSeo()
  const [domainId, setDomainId] = useState(1)
  const versions = seo.list('seoRobots').filter((r) => Number(r.domainId) === domainId).sort((a, b) => str(b.savedAt).localeCompare(str(a.savedAt)))
  const d = seo.domain(domainId)
  const host = str(d?.canonicalHost).replace(/\/$/, '')
  const current = str(versions[0]?.text) || `User-agent: *\nDisallow: /account/\n\nSitemap: ${host}/sitemap.xml`
  const [text, setText] = useState(current)
  const [confirm, setConfirm] = useState(false)
  const { errors, warnings, high } = lint(text, host)
  const dirty = text !== current
  const needConfirm = high && !!seo.forms.seoSettings?.highImpactConfirm

  const save = () => {
    seo.save('seoRobots', { id: 0, domainId, text, savedBy: seo.session?.name ?? '', savedAt: seo.now() }, 'robots.txt saved — previous version kept')
    seo.log(`updated robots.txt for ${str(d?.domainName)}`)
    setConfirm(false)
  }

  return (
    <div className="flex flex-col gap-6">
      <DomainPicker
        id="rb-domain"
        value={domainId}
        onChange={(n) => {
          setDomainId(n)
          const v = seo.list('seoRobots').filter((r) => Number(r.domainId) === n).sort((a, b) => str(b.savedAt).localeCompare(str(a.savedAt)))[0]
          const h = str(seo.domain(n)?.canonicalHost).replace(/\/$/, '')
          setText(str(v?.text) || `User-agent: *\nDisallow: /account/\n\nSitemap: ${h}/sitemap.xml`)
        }}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Reveal>
          <Group title={`${host}/robots.txt`} footer="Changes are kept here only — nothing is deployed to the live site.">
            <div className="px-4 py-3">
              <textarea aria-label="robots.txt" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} rows={12} className="w-full resize-y rounded-[12px] bg-[var(--tint-1)] px-3 py-2.5 font-mono text-[12.5px] leading-[1.6] outline-none ring-inset focus:ring-2 focus:ring-[var(--sys-blue)]" />
            </div>
            {[...errors.map((e) => ['e', e]), ...warnings.map((w) => ['w', w])].map(([k, m]) => (
              <div key={m} className={cn('pt-row flex items-center gap-2 px-4 py-2 text-[12.5px]', k === 'e' ? 'text-[var(--sys-red)]' : 'text-[var(--sys-orange)]')}>
                {k === 'e' ? <CircleAlert size={14} /> : <AlertTriangle size={14} />} {m}
              </div>
            ))}
            {!errors.length && !warnings.length && <div className="pt-row flex items-center gap-2 px-4 py-2 text-[12.5px] text-[var(--sys-green)]"><Check size={14} /> Syntax looks good</div>}
            <div className="flex gap-2 px-4 py-3">
              <Button variant="plain" className="ml-auto" disabled={!dirty} onClick={() => setText(current)}>Discard</Button>
              <Button disabled={!dirty || !!errors.length} onClick={() => (needConfirm ? setConfirm(true) : save())}>Save</Button>
            </div>
          </Group>
        </Reveal>
        <Reveal delay={0.05}>
          <Group title="Versions" footer="Restoring loads a version into the editor; save to keep it.">
            {versions.map((v, i) => (
              <Row key={v.id} label={i === 0 ? 'Current' : `Version ${versions.length - i}`} hint={`${str(v.savedBy)} · ${fmtDate(str(v.savedAt))}`} onClick={i ? () => setText(str(v.text)) : undefined} value={i ? 'Restore' : undefined} />
            ))}
            {!versions.length && <Row label="No saved versions" hint="This domain uses the default file" />}
          </Group>
        </Reveal>
      </div>
      <Confirm open={confirm} danger title="Block the whole site?" body="“Disallow: /” tells every search engine to stop crawling this domain. Pages can drop out of search results." confirmLabel="Save anyway" onConfirm={save} onClose={() => setConfirm(false)} />
    </div>
  )
}

/* ───────────────────────── Schema studio ───────────────────────── */

const BANNED = ['review', 'aggregateRating', 'ratingValue', 'reviewCount', 'offers', 'price', 'priceRange', 'lowPrice', 'highPrice']

function checkSchema(text: string) {
  try {
    const obj = JSON.parse(text)
    const found = new Set<string>()
    const walk = (o: unknown) => {
      if (Array.isArray(o)) o.forEach(walk)
      else if (o && typeof o === 'object')
        Object.entries(o).forEach(([k, v]) => {
          if (BANNED.includes(k)) found.add(k)
          walk(v)
        })
    }
    walk(obj)
    const errs: string[] = []
    if (obj['@context'] !== 'https://schema.org') errs.push('@context must be https://schema.org')
    if (!obj['@type']) errs.push('@type is required')
    if (found.size) errs.push(`Remove ${[...found].join(', ')} — reviews, ratings and prices must come from verified data, not a template`)
    return { ok: !errs.length, errs }
  } catch (e) {
    return { ok: false, errs: [`Invalid JSON: ${(e as Error).message}`] }
  }
}

/** Starting points for a new block. {variables} are filled per page on the website. */
const SCHEMA_STARTERS: Record<string, Record<string, unknown>> = {
  Organization: { '@context': 'https://schema.org', '@type': 'Organization', name: '{brand}', url: '{siteUrl}', logo: '{siteUrl}/images/logo.png', telephone: '{phone}' },
  LocalBusiness: { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: '{brand}', url: '{siteUrl}', telephone: '{phone}', email: '{email}', areaServed: 'London' },
  Service: { '@context': 'https://schema.org', '@type': 'Service', name: '{h1}', description: '{description}', url: '{url}', provider: { '@type': 'Organization', name: '{brand}', url: '{siteUrl}' } },
  WebSite: { '@context': 'https://schema.org', '@type': 'WebSite', name: '{brand}', url: '{siteUrl}' },
  Blank: { '@context': 'https://schema.org', '@type': 'Thing', name: '{title}' },
}
const SCOPES = ['All pages', 'Home page', 'Selected pages']
const VARIABLES = '{brand} {title} {h1} {description} {url} {siteUrl} {phone} {email}'

export function SchemaPage() {
  const seo = useSeo()
  const schemas = seo.list('seoSchemas')
  const [sel, setSel] = useState(Number(schemas[0]?.id ?? 0))
  const s = schemas.find((x) => x.id === sel)
  const blank = { name: '', type: '', scope: 'All pages', pages: '', active: true, json: '' }
  const fromRow = (row?: Rec) => (row ? { name: str(row.name), type: str(row.type), scope: str(row.scope) || 'All pages', pages: str(row.pages), active: row.active !== false, json: str(row.json) } : blank)
  const [draft, setDraft] = useState(() => fromRow(s))
  const [starter, setStarter] = useState('Organization')
  const [del, setDel] = useState(false)
  const { ok, errs } = checkSchema(draft.json)
  const saved = fromRow(s)
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const pick = (row: Rec) => {
    setSel(Number(row.id))
    setDraft(fromRow(row))
  }
  const create = () => {
    const json = JSON.stringify(SCHEMA_STARTERS[starter], null, 2)
    const row: Rec = { id: 0, name: starter === 'Blank' ? 'New block' : starter, type: starter === 'Blank' ? 'Thing' : starter, scope: starter === 'Service' ? 'Selected pages' : 'All pages', pages: '', active: true, json }
    const id = seo.save('seoSchemas', row, 'Schema block added')
    setSel(id)
    setDraft(fromRow({ ...row, id }))
  }
  const html = `<script type="application/ld+json">\n${draft.json}\n</script>`
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }))

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[280px_minmax(0,1fr)]">
      <Reveal>
        <Group title="Blocks" footer="Each switched-on block is added to the pages in its scope.">
          {schemas.map((x) => (
            <button key={x.id} type="button" onClick={() => pick(x)} className={cn('pt-row flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--tint-1)]', sel === x.id && 'bg-[color-mix(in_srgb,var(--sys-purple)_12%,transparent)]')}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-medium">{str(x.name) || 'Untitled'}</span>
                <span className="block text-[12px] text-muted">{str(x.type)} · {str(x.scope) || 'All pages'}</span>
              </span>
              {x.active === false && <Chip color="var(--sys-gray)">Off</Chip>}
            </button>
          ))}
          <div className="pt-row flex items-center gap-2 px-4 py-2.5">
            <RowSelect aria-label="Starter" value={starter} onChange={(e) => setStarter(e.target.value)} className="!text-left [text-align-last:left]">
              {Object.keys(SCHEMA_STARTERS).map((k) => <option key={k}>{k}</option>)}
            </RowSelect>
            <Button variant="plain" className="h-8 shrink-0 px-3 text-[12.5px]" onClick={create}><Plus size={14} /> Add</Button>
          </div>
        </Group>
      </Reveal>
      <Reveal delay={0.04}>
        {s ? (
          <Group title={draft.name || 'Schema block'} right={<Chip color={ok ? 'var(--sys-green)' : 'var(--sys-red)'}>{ok ? 'Valid' : 'Fix errors'}</Chip>} footer={`Variables filled per page: ${VARIABLES}. A block with a variable a page can't fill is left out on that page.`}>
            <div className="grid gap-3 px-4 py-3 sm:grid-cols-2">
              <Field label="Name"><Input value={draft.name} onChange={(e) => set({ name: e.target.value })} /></Field>
              <Field label="Type" hint="The @type, e.g. LocalBusiness"><Input value={draft.type} onChange={(e) => set({ type: e.target.value })} /></Field>
              <Field label="Added to">
                <SelectInput value={draft.scope} onChange={(e) => set({ scope: e.target.value })}>
                  {SCOPES.map((o) => <option key={o}>{o}</option>)}
                </SelectInput>
              </Field>
              <div className="flex items-end"><Switch checked={draft.active} onChange={(active) => set({ active })} label="Switched on" /></div>
              {draft.scope === 'Selected pages' && (
                <Field label="Pages" hint="Addresses, one per line, e.g. /services/airport-transfers" className="sm:col-span-2">
                  <TextArea rows={3} value={draft.pages} onChange={(e) => set({ pages: e.target.value })} placeholder={seo.pages.slice(0, 3).map((p) => str(p.slug)).join('\n')} />
                </Field>
              )}
            </div>
            <div className="px-4 pb-3">
              <textarea aria-label="JSON-LD" spellCheck={false} value={draft.json} onChange={(e) => set({ json: e.target.value })} rows={14} className="w-full resize-y rounded-[12px] bg-[var(--tint-1)] px-3 py-2.5 font-mono text-[12px] leading-[1.55] outline-none ring-inset focus:ring-2 focus:ring-[var(--sys-blue)]" />
            </div>
            {errs.map((e) => <div key={e} className="pt-row flex items-center gap-2 px-4 py-2 text-[12.5px] text-[var(--sys-red)]"><CircleAlert size={14} className="shrink-0" /> {e}</div>)}
            <div className="flex flex-wrap gap-2 px-4 py-3">
              <Button variant="danger" className="px-3" aria-label="Delete block" onClick={() => setDel(true)}><Trash2 size={14} /></Button>
              <Button variant="plain" onClick={() => { navigator.clipboard?.writeText(html); seo.notify('Script tag copied') }}><Copy size={14} /> Copy tag</Button>
              <Button variant="plain" className="ml-auto" disabled={!dirty} onClick={() => setDraft(saved)}>Discard</Button>
              <Button disabled={!dirty || !ok || !draft.name.trim()} onClick={() => seo.save('seoSchemas', { ...s, ...draft, name: draft.name.trim() }, 'Schema saved')}>Save</Button>
            </div>
          </Group>
        ) : (
          <Group title="Schema block"><p className="px-4 py-6 text-[13px] text-muted">Add a block from a starter on the left.</p></Group>
        )}
      </Reveal>
      <Confirm
        open={del}
        onClose={() => setDel(false)}
        title="Delete this schema block?"
        body="It stops being added to pages. This can’t be undone."
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          if (s) seo.remove('seoSchemas', Number(s.id))
          const next = schemas.find((x) => x.id !== sel)
          setSel(Number(next?.id ?? 0))
          setDraft(fromRow(next))
        }}
      />
    </div>
  )
}

/* ───────────────────────── International ───────────────────────── */

export function InternationalPage() {
  const seo = useSeo()
  const rows = seo.list('seoHreflang')
  const [cluster, setCluster] = useState('all')
  const clusters = [...new Set(rows.map((r) => str(r.cluster)).filter(Boolean))]
  const brands = seo.selectedBrand === 'all' ? seo.brands : isBrand(seo.selectedBrand) ? [seo.selectedBrand] : []
  const langs = [...new Set(brands.flatMap((b) => readLanguages(seo.data.forms[brandFormKey(LANGUAGE_FORM, b)] as Record<string, Val> | undefined).list.filter((l) => l.enabled).map((l) => l.code)))]
  const empty = { id: 0, cluster: '', lang: langs[0] ?? 'en-GB', url: '' }
  const [edit, setEdit] = useState<{ id: number; cluster: string; lang: string; url: string } | null>(null)
  const [del, setDel] = useState<Rec | null>(null)
  const problems = Object.fromEntries(
    clusters.map((c) => {
      const set = rows.filter((r) => r.cluster === c)
      const p: string[] = []
      if (!set.some((r) => r.lang === 'x-default')) p.push('No x-default (the version for every other language)')
      const seen = new Set<string>()
      for (const r of set) {
        if (seen.has(str(r.lang))) p.push(`${str(r.lang)} is listed twice`)
        seen.add(str(r.lang))
      }
      if (new Set(set.map((r) => str(r.url))).size < set.length) p.push('Two versions use the same address')
      return [c, p]
    }),
  )
  const editError = edit && (!edit.cluster.trim() ? 'Name the cluster' : !/^(https?:\/\/|\/)/.test(edit.url.trim()) ? 'The address starts with / or https://' : rows.some((r) => r.id !== edit.id && r.cluster === edit.cluster.trim() && r.lang === edit.lang) ? `${edit.lang} is already in this cluster` : '')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs id="hl-cluster" label="Cluster" value={cluster} onChange={setCluster} options={[{ value: 'all', label: 'All clusters' }, ...clusters.map((c) => ({ value: c, label: c }))]} />
        <Button className="ml-auto" onClick={() => setEdit({ ...empty, cluster: cluster === 'all' ? '' : cluster })}><Plus size={15} /> Add language version</Button>
      </div>
      {!clusters.length && <Group title="Language versions"><p className="px-4 py-6 text-[13px] text-muted">No language versions yet. A cluster is one page in its languages, e.g. “Home” with en-GB, fr-FR and x-default.</p></Group>}
      {clusters.filter((c) => cluster === 'all' || c === cluster).map((c) => {
        const set = rows.filter((r) => r.cluster === c)
        return (
          <Reveal key={c}>
            <Group title={c} right={<Chip color={problems[c].length ? 'var(--sys-red)' : 'var(--sys-green)'}>{problems[c].length ? `${problems[c].length} issues` : 'Ready'}</Chip>} footer="Each version's page lists all versions of the cluster (itself included), so the links are always reciprocal.">
              {set.map((r) => (
                <Row key={r.id} onClick={() => setEdit({ id: Number(r.id), cluster: str(r.cluster), lang: str(r.lang), url: str(r.url) })} icon={<RowIcon icon={Languages} color="var(--sys-indigo)" />} label={<span className="font-mono text-[12.5px]">{str(r.lang)}</span>} hint={<span className="block truncate font-mono text-[11.5px]">{str(r.url)}</span>} />
              ))}
              {problems[c].map((p) => <div key={p} className="pt-row flex items-center gap-2 px-4 py-2 text-[12.5px] text-[var(--sys-red)]"><AlertTriangle size={14} className="shrink-0" /> {p}</div>)}
            </Group>
          </Reveal>
        )
      })}
      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? 'Edit language version' : 'Add language version'}
        width={480}
        onSubmit={() => {
          if (!edit || editError) return
          seo.save('seoHreflang', { id: edit.id, cluster: edit.cluster.trim(), lang: edit.lang, url: edit.url.trim(), active: true }, edit.id ? 'Language version saved' : 'Language version added')
          setEdit(null)
        }}
        footer={
          <>
            {!!edit?.id && <Button variant="danger" className="px-3" aria-label="Delete" onClick={() => { setDel(rows.find((r) => r.id === edit.id) ?? null); setEdit(null) }}><Trash2 size={15} /></Button>}
            <Button variant="plain" className="ml-auto" onClick={() => setEdit(null)}>Cancel</Button>
            <Button type="submit" disabled={!!editError}>{edit?.id ? 'Save' : 'Add'}</Button>
          </>
        }
      >
        {edit && (
          <div className="grid gap-3">
            <Field label="Cluster" hint="The same page in its languages, e.g. Home or Heathrow transfers">
              <Input list="hl-clusters" value={edit.cluster} onChange={(e) => setEdit({ ...edit, cluster: e.target.value })} />
              <datalist id="hl-clusters">{clusters.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <Field label="Language" hint="From Settings → Languages; x-default is the version for every other language">
              <SelectInput value={edit.lang} onChange={(e) => setEdit({ ...edit, lang: e.target.value })}>
                {[...new Set([...langs, edit.lang, 'x-default'])].filter(Boolean).map((l) => <option key={l}>{l}</option>)}
              </SelectInput>
            </Field>
            <Field label="Address" hint="A page on this site (/fleet) or a full URL on another domain" error={editError || undefined}>
              <Input list="hl-pages" value={edit.url} onChange={(e) => setEdit({ ...edit, url: e.target.value })} placeholder="/" />
              <datalist id="hl-pages">{seo.pages.map((p) => <option key={p.id} value={str(p.slug)} />)}</datalist>
            </Field>
          </div>
        )}
      </Sheet>
      <Confirm open={!!del} onClose={() => setDel(null)} title="Delete this language version?" body="Its page stops listing the other versions." confirmLabel="Delete" danger onConfirm={() => del && seo.remove('seoHreflang', Number(del.id))} />
    </div>
  )
}
