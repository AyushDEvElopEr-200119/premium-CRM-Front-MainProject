import { useEffect, useMemo, useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { useAdmin } from '../store'
import type { Rec, Val } from '../types'
import { Tabs } from '../ui'
import { cn } from '../../components/ui'
import { brandOf, type Channel, type PageStatus } from './data'
import { isBrand, loadTraffic, type TrafficReport } from '../cmsApi'
import { runRule } from './automation'
import type { Brand } from '../types'

const nowIso = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/**
 * The SEO module's service layer. Pages read and write through this hook only. They are the
 * website's pages (WebCMS → Pages); other SEO records are per-brand collections on the API.
 */
export function useSeo() {
  const admin = useAdmin()
  const { data, actions, session } = admin
  const r = data.records
  const who = session?.name ?? 'Someone'

  return useMemo(() => {
    const list = (coll: string) => r[coll] ?? []
    const domains = list('seoDomains')
    const domain = (id: Val) => domains.find((d) => d.id === Number(id))
    const log = (what: string) => actions.saveRecord('seoActivity', { id: 0, who, what, at: nowIso() }, '')

    // Pages are the website's pages from WebCMS → Pages (cmsPages): created and designed there, given
    // their SEO here. The screens read them with SEO names: metaTitle is the page's seoTitle, and a page
    // without a domain belongs to its brand's first domain.
    const brandDomain = (brand: Val) => domains.find((d) => d.brand === brand)?.id ?? domains[0]?.id ?? 1
    const pages: Rec[] = list('cmsPages').map((p) => ({
      ...p,
      metaTitle: (p.seoTitle ?? p.metaTitle ?? '') as Val,
      domainId: (p.domainId ?? brandDomain(p.brand)) as Val,
      channel: (p.channel || 'B2C') as Val,
      pageType: (p.pageType || p.template || 'Page') as Val,
    }))
    /** A page in SEO names back to the page's own: metaTitle → seoTitle. */
    const toCms = (page: Rec): Rec => {
      const out: Rec = { ...page, seoTitle: (page.metaTitle ?? page.seoTitle ?? '') as Val }
      delete out.metaTitle
      return out
    }
    /** A new page from the SEO tools (generator, opportunities, local): a page header and a call to action to start from. */
    const starter = (page: Rec): Rec => {
      if (page.id || page.blocks) return page
      const id = () => Math.random().toString(36).slice(2, 10)
      const style = { background: 'none', padding: 'medium', align: 'left', width: 'normal' }
      const blocks = [
        { id: id(), type: 'pageHeader', hidden: false, data: { showBreadcrumb: true, crumbs: [], eyebrow: '', title: String(page.h1 || page.title || ''), subtitle: String(page.metaDescription || ''), buttons: [{ label: 'Get a price', url: '/#book', variant: 'Primary' }], align: 'left', size: 'medium', background: 'cream', image: '', imageAlt: '', overlay: 50 }, style },
        { id: id(), type: 'cta', hidden: false, data: { heading: 'Ready to book?', text: 'Get an instant fixed price in under a minute.', buttons: [{ label: 'Get a price', url: '/#book', variant: 'Primary' }] }, style: { ...style, background: 'brand', align: 'center' } },
      ]
      return { template: 'Landing', content: '', ...page, blocks: blocks as unknown as Val }
    }
    const api = {
      ...admin,
      now: nowIso,
      list,
      domains,
      domain,
      domainName: (id: Val) => String(domain(id)?.domainName ?? '—'),
      brand: (id: Val) => brandOf(Number(id)),
      /** The brand picked in the toolbar (`brand` above is a domain's brand name). */
      selectedBrand: admin.brand,
      pages,
      forms: data.forms,
      log,
      save: (coll: string, rec: Rec, message = '') => actions.saveRecord(coll, rec, message),
      remove: (coll: string, id: number) => actions.deleteRecord(coll, id),
      saveForm: (key: string, values: Record<string, Val>, message?: string) => actions.saveForm(key, values, message),
      /** Save a page and keep the previous metadata as a version. */
      savePage(page: Rec, message = 'Page saved', opts: { fromRule?: boolean } = {}) {
        const prev = pages.find((p) => p.id === page.id)
        const version = Number(prev?.version ?? 0) + 1
        const id = actions.saveRecord('cmsPages', toCms(starter({ ...page, version, updatedAt: nowIso() })), message)
        // Rules for New page / Page updated (SEO → Automation). Not for changes a rule made itself.
        if (!opts.fromRule) {
          const trigger = page.id ? 'Page updated' : 'New page'
          const saved = { ...page, id, version } as Rec
          for (const rule of list('seoRules').filter((x) => x.enabled && x.trigger === trigger)) void runRule(api, rule, { pages: [saved], event: trigger })
        }
        actions.saveRecord('seoVersions', { id: 0, pageId: id, version, metaTitle: String(page.metaTitle ?? ''), metaDescription: String(page.metaDescription ?? ''), status: String(page.status ?? ''), changedBy: who, changedAt: nowIso() }, '')
        return id
      },
      /**
       * Signed in, the move goes through the server's review workflow, which checks SEO rules and who
       * may approve or publish. Without the API (sample data) the status is simply saved.
       */
      setStatus(page: Rec, status: PageStatus, extra: Record<string, Val> = {}) {
        const step = ({ 'Pending review': 'submit', Approved: 'approve', 'Changes requested': 'requestChanges', Published: 'publish', Archived: 'archive', Draft: 'unpublish' } as const)[status as string]
        if (admin.session?.apiId && step) {
          const reason = typeof extra.comment === 'string' && extra.comment.trim() ? extra.comment.trim() : undefined
          void actions
            .contentStep('cmsPages', toCms(page), step, reason ? { reason } : {})
            .then(() => {
              admin.notify(`${String(page.title)}: ${status}`)
              log(`moved ${String(page.title)} to ${status}`)
            })
            .catch((e: unknown) => admin.notify(e instanceof Error ? e.message : 'That didn’t work', 'error'))
          return
        }
        actions.saveRecord('cmsPages', toCms({ ...page, ...extra, status, updatedAt: nowIso() }), `${String(page.title)}: ${status}`)
        log(`moved ${String(page.title)} to ${status}`)
      },
    }
    return api
  }, [admin, actions, data.forms, r, who])
}

/** Every made-up number in this module wears this label. */
export function SampleBadge({ label = 'Sample data', className }: { label?: string; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--sys-yellow)_18%,transparent)] px-2 py-0.5 text-[11px] font-semibold text-[color-mix(in_srgb,var(--sys-yellow)_60%,var(--ink))] ring-1 ring-inset ring-[color-mix(in_srgb,var(--sys-yellow)_35%,transparent)]', className)}>
      <FlaskConical size={11} /> {label}
    </span>
  )
}

export type Scope = { domain: number; channel: 'all' | Channel }

/** Domain and channel filter used across the SEO pages. */
export function ScopeBar({ scope, onChange, right }: { scope: Scope; onChange: (s: Scope) => void; right?: React.ReactNode }) {
  const { domains } = useSeo()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tabs
        id="seo-channel"
        label="Channel"
        value={scope.channel}
        onChange={(c) => onChange({ channel: c, domain: c !== 'all' && scope.domain && domains.find((d) => d.id === scope.domain)?.channel !== c ? 0 : scope.domain })}
        options={[
          { value: 'all', label: 'All channels' },
          { value: 'B2C', label: 'B2C' },
          { value: 'B2B', label: 'B2B' },
        ]}
      />
      <label className="relative">
        <span className="sr-only">Domain</span>
        <select value={scope.domain} onChange={(e) => onChange({ ...scope, domain: Number(e.target.value) })} className="h-9 cursor-pointer appearance-none rounded-full bg-[var(--tint-2)] pl-3.5 pr-8 text-[12.5px] font-medium text-ink outline-none ring-1 ring-inset ring-transparent transition hover:bg-[var(--tint-3)] focus:ring-2 focus:ring-[var(--sys-blue)]">
          <option value={0}>All domains</option>
          {domains
            .filter((d) => scope.channel === 'all' || d.channel === scope.channel)
            .map((d) => (
              <option key={d.id} value={d.id}>
                {String(d.domainName)}
              </option>
            ))}
        </select>
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-muted">▼</span>
      </label>
      {right && <div className="ml-auto flex items-center gap-2">{right}</div>}
    </div>
  )
}

export const inScope = (scope: Scope, r: Rec) => (!scope.domain || Number(r.domainId) === scope.domain) && (scope.channel === 'all' || r.channel === scope.channel)

/** Small horizontal meter for 0–100 scores. */
export function Meter({ value, color, className }: { value: number; color?: string; className?: string }) {
  const c = color ?? (value >= 80 ? 'var(--sys-green)' : value >= 55 ? 'var(--sys-orange)' : 'var(--sys-red)')
  return (
    <span className={cn('relative block h-1.5 w-16 overflow-hidden rounded-full bg-[var(--tint-2)]', className)}>
      <span className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: c }} />
    </span>
  )
}

/** Score ring, as in Activity rings: the number in the middle, the arc around it. */
export function Ring({ value, size = 64, stroke = 7, label }: { value: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const color = value >= 80 ? 'var(--sys-green)' : value >= 55 ? 'var(--sys-orange)' : 'var(--sys-red)'
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--tint-2)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} className="transition-[stroke-dashoffset] duration-700" />
      </svg>
      <span className="absolute text-center leading-none">
        <span className="block font-semibold tabular-nums" style={{ fontSize: size * 0.28 }}>
          {value}
        </span>
        {label && <span className="mt-0.5 block text-[9px] font-medium uppercase tracking-wide text-muted">{label}</span>}
      </span>
    </span>
  )
}

/** Search engines among traffic sources; arrivals from them are organic. */
export const ORGANIC_SOURCES = ['google', 'bing', 'duckduckgo', 'yahoo', 'ecosia', 'yandex', 'baidu']

/** Reports of several brands as one: day by day, sources, devices, pages and series added up. */
export function mergeTraffic(reports: TrafficReport[]): TrafficReport | null {
  if (!reports.length) return null
  const out: TrafficReport = { days: reports[0].days.map((d) => ({ ...d, views: 0, entrances: 0, organic: 0 })), totals: { views: 0, entrances: 0, organic: 0 }, sources: {}, devices: {}, pages: [] }
  const pages = new Map<string, { views: number; organic: number }>()
  for (const r of reports) {
    r.days.forEach((d, i) => {
      if (!out.days[i]) return
      out.days[i].views += d.views
      out.days[i].entrances += d.entrances
      out.days[i].organic += d.organic
    })
    out.totals.views += r.totals.views
    out.totals.entrances += r.totals.entrances
    out.totals.organic += r.totals.organic
    for (const [k, v] of Object.entries(r.sources)) out.sources[k] = (out.sources[k] ?? 0) + v
    for (const [k, v] of Object.entries(r.devices)) out.devices[k] = (out.devices[k] ?? 0) + v
    for (const p of r.pages) {
      const row = pages.get(p.path) ?? { views: 0, organic: 0 }
      row.views += p.views
      row.organic += p.organic
      pages.set(p.path, row)
    }
    for (const [path, series] of Object.entries(r.series ?? {})) {
      out.series ??= {}
      const mine = (out.series[path] ??= series.map((d) => ({ ...d, views: 0, organic: 0 })))
      series.forEach((d, i) => {
        if (!mine[i]) return
        mine[i].views += d.views
        mine[i].organic += d.organic
      })
    }
  }
  out.pages = [...pages.entries()].map(([path, v]) => ({ path, ...v })).sort((a, b) => b.views - a.views)
  return out
}

/**
 * The website's own traffic (page views reported by the site) for the brand(s) in view, over the last
 * `days` days. `live` is false when signed out (no API): then there is nothing to show.
 */
export function useTraffic(days: number, paths: string[] = []) {
  const admin = useAdmin()
  const brands: Brand[] = admin.brand === 'all' ? admin.brands : isBrand(admin.brand) ? [admin.brand] : []
  const live = !!admin.session?.apiId
  const key = `${brands.join(',')}|${days}|${paths.join(',')}|${live}`
  const [state, setState] = useState<{ key: string; report: TrafficReport | null; error: string }>({ key: '', report: null, error: '' })
  useEffect(() => {
    if (!live || !brands.length) return
    let gone = false
    Promise.allSettled(brands.map((b) => loadTraffic(b, days, paths))).then((results) => {
      if (gone) return
      const ok = results.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []))
      const failed = results.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined
      setState({ key, report: mergeTraffic(ok), error: !ok.length && failed ? (failed.reason instanceof Error ? failed.reason.message : 'Traffic couldn’t be loaded') : '' })
    })
    return () => {
      gone = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` covers brands, days, paths and sign-in
  }, [key])
  const fresh = state.key === key
  return { live, loading: live && !fresh, report: fresh ? state.report : null, error: fresh ? state.error : '' }
}

const str = (v: Val | undefined) => (v == null ? '' : String(v))

/** A page's SEO essentials as a 0–100 score, for the list (the full checks run on Review & publish). */
export function seoScore(r: Rec): number {
  const title = str(r.seoTitle) || str(r.metaTitle) || str(r.title)
  const desc = str(r.metaDescription)
  const kw = str(r.primaryKeyword).toLowerCase()
  const checks = [
    !!(str(r.seoTitle) || str(r.metaTitle)) && title.length <= 60,
    desc.length >= 50 && desc.length <= 160,
    !!(str(r.h1) || str(r.title)),
    !!kw && title.toLowerCase().includes(kw),
    !!kw && desc.toLowerCase().includes(kw),
    r.robots !== 'Noindex',
    !!str(r.ogImage),
  ]
  return Math.round((checks.filter(Boolean).length / checks.length) * 100)
}
