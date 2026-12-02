import { useId, useMemo, useState, type ReactNode } from 'react'
import { ArrowRightLeft, Ban, Check, ChevronRight, Clock, CornerDownRight, Download, FileText, Handshake, Link2, ShieldCheck, MessageCircle, Pencil, Plus, Send, Trash2, Upload, UserPlus, type LucideIcon } from 'lucide-react'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { useAdmin } from '../store'
import type { Brand, Rec, ServiceTier, Val } from '../types'
import { fleetTiers, tierBrandName } from '../fleetBrand'
import { BRAND_LABEL, isBrandCollection } from '../cmsApi'
import { ActionsMenu, Button, Chip, Confirm, Empty, Field, Input, Row, RowIcon, RowSelect, SearchBox, SelectInput, Sheet, StatTiles, Switch, Table, Tabs, TagsInput, TextArea, Toggle, downloadCsv, fmtDate, fmtTime, money, rowInputCls, usePaged, type ActionItem } from '../ui'
import { LeadConnectSheet } from '../pages/LeadConnect'
import { QuoteConnectSheet } from '../pages/QuoteConnect'
import { QuoteTimelineSheet } from '../pages/QuoteTimeline'
import { QuoteNegotiationSheet } from '../pages/QuoteNegotiation'
import { ContentWorkflowSheet } from '../cms/ContentWorkflowSheet'
import { classNames } from '../records'
import { LeadTimelineSheet } from '../pages/LeadTimeline'
import { emptyQuoteFilter, quoteMatches, quoteOperator, QuoteFilterBar, type QuoteFilter } from '../QuoteFilters'
import { emptyLeadFilter, leadMatches, LeadFilterBar, type LeadFilter } from '../LeadFilters'
import { OPERATORS } from '../operators'
import { leadNow, leadSettings, leadSourceNames, ownerChoices, staffNames } from '../leads'
import { LostReasonDialog } from '../pages/LostReasonDialog'
import { LeadImport } from '../pages/LeadImport'
import { FleetImport } from '../pages/FleetImport'
import type { FleetImportKind } from '../fleetImport'
import { SourceConnector } from '../pages/SourceConnector'
import { SocialLinksRows, readSocials, socialsError } from './SocialLinks'
import { PhotosField } from './PhotosField'
import { RichTextField } from './RichTextField'
import type { StaffAccount } from '../staffApi'

// One engine for the many simple admin lists: a config describes the columns, the
// edit form, the status tabs and any row actions (send, convert, mark read…).

/** `socials`: an editable list of social networks (settings forms only; see SocialLinks). `photos`: pictures from the brand’s media library (see PhotosField). */
export type FieldType = 'text' | 'email' | 'tel' | 'url' | 'number' | 'money' | 'percent' | 'date' | 'datetime' | 'select' | 'class' | 'textarea' | 'boolean' | 'tags' | 'socials' | 'photos' | 'richtext'
export type FieldDef = { key: string; label: string; type?: FieldType; options?: string[]; labels?: Record<string, string>; required?: boolean; full?: boolean; hint?: string; placeholder?: string; staff?: boolean; unassigned?: boolean; sources?: boolean; /** `photos`: the most pictures. */ max?: number; /** A number from 0 to this. */ limit?: number; /** A select filled from a collection's active names (blog categories), besides `options`. */ from?: string; /** A select's empty choice, always listed under this name instead of "Choose…". */ none?: string }
export type ColKind = 'strong' | 'money' | 'percent' | 'date' | 'datetime' | 'status' | 'bool' | 'class' | 'journey' | 'link' | 'code'
export type ColumnDef = { key: string; label: string; kind?: ColKind; sub?: string; render?: (r: Rec) => ReactNode }

export type Api = ReturnType<typeof useAdmin> & { save: (r: Rec, message?: string) => number }
export type RowAction = { label: string; when?: (r: Rec) => boolean; run?: (r: Rec, api: Api) => void; danger?: boolean; intent?: 'connect' | 'delete' | 'connector' | 'negotiate' | 'lost' | 'workflow' | 'child' }

/** Rows that nest one level under a top-level row of the same group, like a menu and its submenu items. */
export type TreeDef = {
  /** Holds the parent row's id, or null for a top-level row. */
  parentKey: string
  /** Children stay in their parent's group (a menu's location). */
  groupKey?: string
  /** Sorts siblings. */
  orderKey?: string
  /** Form label for the parent choice. */
  parentLabel: string
  /** What one child is called: "submenu item". */
  childLabel: string
  /** The parent choice's empty option (default "None (top level)"). */
  topLabel?: string
  /** Put before each parent's name in the parent choice: "Submenu of ". */
  underPrefix?: string
}

/** A choice of the brand's pages that fills a row's link, and its label while that is empty or came from a page. */
export type PageLinkDef = { labelKey: string; urlKey: string }

/** Pages, SEO pages and blog posts of the WebCMS, offered as links. */
const PAGE_COLLS = [
  { coll: 'cmsPages', kind: 'Page' },
  { coll: 'seoPages', kind: 'SEO page' },
  { coll: 'blogs', kind: 'Blog post' },
] as const
const PAGE_KEY = '__page'

function pageLinks(records: Record<string, Rec[]>, brand: string) {
  return PAGE_COLLS.flatMap(({ coll, kind }) =>
    (records[coll] ?? [])
      .filter((p) => (!brand || !p.brand || str(p.brand) === brand) && str(p.status) !== 'Archived' && str(p.slug).trim())
      .map((p) => {
        const slug = str(p.slug).trim()
        const path = /^https?:/.test(slug) ? slug : coll === 'blogs' ? `/blog/${slug.replace(/^\/+(blog\/)?/, '')}` : `/${slug.replace(/^\/+/, '')}`
        return { value: `${coll}:${p.id}`, title: str(p.h1) || str(p.title) || path, url: path, kind, status: str(p.status) }
      }),
  ).sort((a, b) => a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title))
}

export type Resource = {
  coll: string
  title: string
  singular: string
  caption?: string
  columns: ColumnDef[]
  fields: FieldDef[]
  status?: { key: string; colors: Record<string, string> }
  search: string[]
  sortKey?: string
  add?: boolean
  addLabel?: string
  defaults?: (ctx: { forms: Record<string, Record<string, Val>>; records: Record<string, Rec[]>; staff: string[]; me: string }) => Record<string, Val>
  ref?: { key: string; prefix: string; start: number }
  actions?: RowAction[]
  /** A Timeline button on every row, opening that record's history. */
  timeline?: boolean
  /** Which timeline and contact sheet to open. Leads unless this is a quotation. */
  timelineKind?: 'lead' | 'quote'
  /** Row actions open from a three-dot menu instead of a pill on the row. */
  actionsMenu?: boolean
  /** Show every row action as its own button. Otherwise only the first one is shown. */
  inlineActions?: boolean
  /** The quotations filter bar (search, status, payment, customer, vehicle, operator, dates). */
  quoteFilters?: boolean
  /** Source, owner, priority, status, SLA and follow-up filters on All leads. */
  leadFilters?: boolean
  header?: (rows: Rec[], api: Api) => ReactNode
  stats?: (rows: Rec[]) => { label: string; value: number; color: string; icon: ReactNode; note?: string; format?: (n: number) => string }[]
  minWidth?: number
  /** Show as a grouped list of two-line rows instead of a table. */
  list?: ListDef
  /** Extra checks beyond required/email/url, given the draft, the other rows, and saved settings. */
  validate?: (draft: Record<string, Val>, rows: Rec[], ctx: { forms: Record<string, Record<string, Val>> }) => Record<string, string>
  /** Live preview at the top of the edit sheet. */
  preview?: (draft: Record<string, Val>, rows: Rec[]) => ReactNode
  /** Replace the plain save (e.g. to keep versions). */
  onSave?: (rec: Rec, api: Api, isNew: boolean) => void
  /** Row click opens this instead of the edit sheet. */
  editWith?: (r: Rec) => void
  sheetWidth?: number
  /** Replaces the generated field grid. Validation still uses `fields`. */
  editor?: (props: { draft: Record<string, Val>; setDraft: (d: Record<string, Val>) => void; errors: Record<string, string> }) => ReactNode
  /** CSV import: sample download, column mapping, then insert. */
  importable?: boolean
  /** Fleet list import: sample, column map, then upload. */
  fleetImport?: FleetImportKind
  /** Rows can sit under a parent row: the form gets a parent choice and the list shows children indented. */
  tree?: TreeDef
  /** The form starts with a choice of the brand's pages that fills the link. */
  pageLink?: PageLinkDef
}
export type ListDef = {
  icon: LucideIcon
  iconOf?: (r: Rec) => LucideIcon
  color: string | ((r: Rec) => string)
  title: (r: Rec) => ReactNode
  sub?: (r: Rec) => ReactNode
  meta?: (r: Rec) => ReactNode
  /** label shown instead of the status chip when the row is switched off */
  off?: (r: Rec) => string | false
}

const str = (v: Val | undefined) => (v === null || v === undefined ? '' : String(v))

function choices(f: FieldDef, value: string, people: readonly StaffAccount[], sources?: { [key: string]: Val | undefined }[]) {
  if (f.sources) return leadSourceNames(sources, value)
  if (f.type === 'class') return Object.keys(classNames)
  if (f.staff) return ownerChoices(people, value, f.unassigned !== false)
  return f.options ?? []
}

export function cell(r: Rec, c: ColumnDef, colors?: Record<string, string>): ReactNode {
  if (c.render) return c.render(r)
  const v = r[c.key]
  const sub = c.sub && str(r[c.sub]) ? <span className="block max-w-[260px] truncate text-[11.5px] text-muted">{str(r[c.sub])}</span> : null
  let main: ReactNode
  switch (c.kind) {
    case 'money':
      main = <span className="font-semibold tabular-nums">{money(Number(v) || 0)}</span>
      break
    case 'percent':
      main = <span className="tabular-nums">{Number(v) || 0}%</span>
      break
    case 'date':
      main = str(v) ? fmtDate(str(v)) : '—'
      break
    case 'datetime':
      main = str(v) ? (
        <>
          {fmtDate(str(v))}
          <span className="block text-[11.5px] text-muted">{fmtTime(str(v))}</span>
        </>
      ) : (
        '—'
      )
      break
    case 'status':
      main = <Chip color={colors?.[str(v)] ?? 'var(--sys-gray)'}>{str(v)}</Chip>
      break
    case 'bool':
      main = <Chip color={v ? 'var(--sys-green)' : 'var(--sys-gray)'}>{v ? 'Yes' : 'No'}</Chip>
      break
    case 'class':
      main = classNames[str(v)] ?? str(v)
      break
    case 'journey':
      main = (
        <span className="block max-w-[220px]">
          <span className="block truncate">{str(r.pickup)}</span>
          <span className="block truncate text-[11.5px] text-muted">→ {str(r.dropoff)}</span>
        </span>
      )
      return main
    case 'link':
      main = <span className="font-mono text-[12px] text-[var(--sys-blue-ink)]">{str(v)}</span>
      break
    case 'code':
      main = <span className="rounded-md bg-[var(--tint-2)] px-1.5 py-0.5 font-mono text-[12px] font-semibold">{str(v)}</span>
      break
    case 'strong':
      main = <span className="font-medium">{str(v)}</span>
      break
    default:
      main = str(v) || '—'
  }
  return (
    <>
      {main}
      {sub}
    </>
  )
}

/** Inputs for one field definition; shared by the list sheets and the single-form pages. */
export function FieldInput({ f, value, onChange, invalid, people = [], brand }: { f: FieldDef; value: Val | undefined; onChange: (v: Val) => void; invalid?: boolean; people?: readonly StaffAccount[]; brand?: Val }) {
  const records = useAdmin().data.records
  const sources = records.leadSources
  const t = f.type ?? 'text'
  if (t === 'boolean') return <Switch checked={!!value} onChange={onChange} label={f.label} hint={f.hint} />
  if (t === 'textarea') return <TextArea value={str(value)} onChange={(e) => onChange(e.target.value)} placeholder={f.placeholder} rows={4} />
  if (t === 'richtext') return <RichTextField label={f.label} value={str(value)} brand={brand} invalid={invalid} onChange={onChange} />
  if (t === 'photos') return <PhotosField label={f.label} value={str(value)} max={f.max} brand={brand} onChange={onChange} />
  if (t === 'tags') return <TagsInput label={f.label} value={str(value)} placeholder={f.placeholder} onChange={onChange} />
  if (t === 'select' || t === 'class') {
    const named = f.from ? (records[f.from] ?? []).filter((r) => r.active !== false && str(r.name) && (!str(brand) || !str(r.brand) || str(r.brand) === str(brand))).map((r) => str(r.name)).sort((a, b) => a.localeCompare(b)) : []
    const opts = f.from ? [...new Set([...named, ...(str(value) ? [str(value)] : [])])] : choices(f, str(value), people, sources)
    return (
      <SelectInput value={str(value)} onChange={(e) => onChange(e.target.value)} className={invalid ? 'ring-[var(--sys-red)]' : undefined}>
        {f.none !== undefined ? <option value="">{f.none}</option> : !str(value) && <option value="">Choose…</option>}
        {opts.map((o) => (
          <option key={o} value={o}>
            {t === 'class' ? classNames[o] : (f.labels?.[o] ?? o)}
          </option>
        ))}
      </SelectInput>
    )
  }
  const numeric = t === 'number' || t === 'money' || t === 'percent'
  return (
    <Input
      invalid={invalid}
      type={numeric ? 'number' : t === 'datetime' ? 'datetime-local' : t}
      step={t === 'money' ? '0.01' : t === 'percent' ? '0.5' : undefined}
      min={numeric ? 0 : undefined}
      value={str(value)}
      placeholder={f.placeholder}
      onChange={(e) => onChange(numeric ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)}
    />
  )
}

export function validate(fields: FieldDef[], draft: Record<string, Val>) {
  const errors: Record<string, string> = {}
  for (const f of fields) {
    const v = str(draft[f.key]).trim()
    if (f.type === 'socials') {
      const problem = socialsError(readSocials(draft, f.key))
      if (problem) errors[f.key] = problem
    } else if (f.required && !v && f.type !== 'boolean') errors[f.key] = 'Required'
    else if (v && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[f.key] = 'Enter a valid email'
    else if (v && f.limit !== undefined && !(Number(v) >= 0 && Number(v) <= f.limit)) errors[f.key] = `Enter 0 to ${f.limit}`
    else if (v && f.type === 'url' && !/^(https?:\/\/|\/)/.test(v)) errors[f.key] = 'Start with https:// or /'
  }
  return errors
}

export function FieldGrid({ fields, draft, setDraft, errors, people = [] }: { fields: FieldDef[]; draft: Record<string, Val>; setDraft: (d: Record<string, Val>) => void; errors: Record<string, string>; people?: readonly StaffAccount[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {fields.map((f) =>
        f.type === 'boolean' ? (
          <div key={f.key} className="sm:col-span-2">
            <FieldInput f={f} people={people} value={draft[f.key]} onChange={(v) => setDraft({ ...draft, [f.key]: v })} />
          </div>
        ) : (
          <Field key={f.key} label={f.label + (f.required ? '' : '')} error={errors[f.key]} hint={f.hint} group={f.type === 'tags' || f.type === 'photos' || f.type === 'richtext'} className={f.full || f.type === 'textarea' || f.type === 'tags' || f.type === 'photos' || f.type === 'richtext' ? 'sm:col-span-2' : undefined}>
            <FieldInput f={f} people={people} brand={draft.brand} value={draft[f.key]} invalid={!!errors[f.key]} onChange={(v) => setDraft({ ...draft, [f.key]: v })} />
          </Field>
        ),
      )}
    </div>
  )
}

/** The same fields as settings rows: label on the left, the value editable on the right. */
export function FieldRows({ fields, draft, setDraft, errors, icons, people = [] }: { fields: FieldDef[]; draft: Record<string, Val>; setDraft: (d: Record<string, Val>) => void; errors: Record<string, string>; icons?: [LucideIcon, string][]; people?: readonly StaffAccount[] }) {
  const uid = useId()
  const sources = useAdmin().data.records.leadSources
  return (
    <>
      {fields.map((f, i) => {
        const id = `${uid}-${f.key}`
        const tile = icons?.[i] && <RowIcon icon={icons[i][0]} color={icons[i][1]} />
        const t = f.type ?? 'text'
        const set = (v: Val) => setDraft({ ...draft, [f.key]: v })
        const common = { label: f.label, hint: f.hint, error: errors[f.key], htmlFor: id, icon: tile }
        if (t === 'socials') return <SocialLinksRows key={f.key} list={readSocials(draft, f.key)} onChange={(list) => set(JSON.stringify(list))} error={errors[f.key]} />
        if (t === 'boolean') return <Row key={f.key} {...common} fit><Toggle id={id} checked={!!draft[f.key]} onChange={set} /></Row>
        if (t === 'textarea')
          return (
            <Row key={f.key} {...common} stack>
              <TextArea id={id} value={str(draft[f.key])} onChange={(e) => set(e.target.value)} placeholder={f.placeholder} rows={3} aria-invalid={!!errors[f.key] || undefined} />
            </Row>
          )
        if (t === 'select' || t === 'class') {
          const opts = choices(f, str(draft[f.key]), people, sources)
          return (
            <Row key={f.key} {...common}>
              <RowSelect id={id} value={str(draft[f.key])} onChange={(e) => set(e.target.value)} aria-invalid={!!errors[f.key] || undefined}>
                {f.none !== undefined ? <option value="">{f.none}</option> : !str(draft[f.key]) && <option value="">Choose…</option>}
                {opts.map((o) => (
                  <option key={o} value={o}>
                    {t === 'class' ? classNames[o] : (f.labels?.[o] ?? o)}
                  </option>
                ))}
              </RowSelect>
            </Row>
          )
        }
        const numeric = t === 'number' || t === 'money' || t === 'percent'
        return (
          <Row key={f.key} {...common} wide={f.full || t === 'url'} fit={numeric}>
            <input
              id={id}
              className={numeric ? `${rowInputCls} !w-28 tabular-nums` : rowInputCls}
              aria-invalid={!!errors[f.key] || undefined}
              type={numeric ? 'number' : t === 'datetime' ? 'datetime-local' : t}
              inputMode={numeric ? 'decimal' : undefined}
              step={t === 'money' ? '0.01' : t === 'percent' ? '0.5' : undefined}
              min={numeric ? 0 : undefined}
              value={str(draft[f.key])}
              placeholder={f.placeholder ?? (f.required ? 'Required' : 'Not set')}
              onChange={(e) => set(numeric ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)}
            />
          </Row>
        )
      })}
    </>
  )
}

/**
 * Website and SEO lists with "All brands" picked: a Brand column, and a Brand choice in the form,
 * so a new row is saved to the right brand's database.
 */
function withBrand(res: Resource, brand: string, mine: Brand[]): Resource {
  // Fleet rows (vehicle makes, event prices) belong to a brand through their service tier
  if (res.fields.some((f) => f.key === 'serviceTier')) return withFleetBrand(res, fleetTiers(brand, mine))
  // Leads and quotations pick their brand in their own forms; the list only needs the column
  if (brand === 'all' && mine.length > 1 && (res.coll === 'leads' || res.coll === 'quotations' || res.coll === 'opportunities')) {
    return { ...res, columns: [...res.columns, { key: 'brand', label: 'Brand', render: (r) => BRAND_LABEL[r.brand as Brand] ?? '—' }] }
  }
  if (brand !== 'all' || !isBrandCollection(res.coll)) return res
  const pick: FieldDef = { key: 'brand', label: 'Brand', type: 'select', options: mine, labels: BRAND_LABEL, required: true }
  return {
    ...res,
    columns: [...res.columns, { key: 'brand', label: 'Brand', render: (r) => BRAND_LABEL[r.brand as Brand] ?? '—' }],
    // A row that picks a domain belongs to that domain's brand
    ...(res.fields.some((f) => f.key === 'brand' || f.key === 'domainId') ? {} : { fields: [pick, ...res.fields], defaults: (ctx: Parameters<NonNullable<Resource['defaults']>>[0]) => ({ brand: mine[0] ?? 'pt', ...res.defaults?.(ctx) }) }),
  }
}

/**
 * With one brand picked, a new row is saved for that brand and the form doesn't ask. With All Brands
 * the form asks which brand, from those this person may use, and the list shows a Brand column.
 */
function withFleetBrand(res: Resource, tiers: ServiceTier[]): Resource {
  const fixed = tiers.length === 1 ? tiers[0] : null
  const fields = res.fields.flatMap((f): FieldDef[] => {
    if (f.key !== 'serviceTier') return [f]
    if (fixed) return []
    return [{ ...f, label: 'Brand', options: tiers, labels: Object.fromEntries(tiers.map((t) => [t, tierBrandName(t)])) }]
  })
  const columns = res.columns.filter((c) => c.key !== 'serviceTier')
  return {
    ...res,
    fields,
    columns: fixed ? columns : [...columns, { key: 'serviceTier', label: 'Brand', render: (r) => tierBrandName(r.serviceTier) }],
    defaults: (ctx: Parameters<NonNullable<Resource['defaults']>>[0]) => ({ ...res.defaults?.(ctx), serviceTier: fixed ?? tiers[0] ?? 'TRANSFER' }),
  }
}

export default function ResourcePage({ res: config }: { res: Resource }) {
  const admin = useAdmin()
  const { data, actions, session, staff, brand, brands: mine } = admin
  const res = withBrand(config, brand, mine)
  const rows = useMemo(() => data.records[res.coll] ?? [], [data.records, res.coll])
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [edit, setEdit] = useState<{ rec: Rec | null; open: boolean }>({ rec: null, open: false })
  const [draft, setDraft] = useState<Record<string, Val>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [del, setDel] = useState<Rec | null>(null)
  const [timeline, setTimeline] = useState<Rec | null>(null)
  const [connect, setConnect] = useState<Rec | null>(null)
  const [negotiate, setNegotiate] = useState<Rec | null>(null)
  const [workflow, setWorkflow] = useState<Rec | null>(null)
  const [quoteForm, setQuoteForm] = useState<QuoteFilter>(emptyQuoteFilter)
  const [quoteApplied, setQuoteApplied] = useState<QuoteFilter>(emptyQuoteFilter)
  const [leadFilter, setLeadFilter] = useState<LeadFilter>(emptyLeadFilter)
  const [importer, setImporter] = useState(false)
  const [connector, setConnector] = useState<Rec | null>(null)
  const [losing, setLosing] = useState<Rec | null>(null)

  const api: Api = { ...admin, save: (r, m) => actions.saveRecord(res.coll, r, m) }
  const sortKey = res.sortKey ?? 'id'
  const q = query.trim().toLowerCase()
  const searched = rows.filter((r) => !q || res.search.some((k) => str(r[k]).toLowerCase().includes(q)))
  const narrowed = res.leadFilters
    ? searched.filter((r) => leadMatches(r, leadFilter, { records: data.records.leadRecords ?? [], settings: leadSettings(data.forms), me: session?.name || '' }))
    : searched
  const filtered = narrowed
    .filter((r) => !res.status || tab === 'all' || r[res.status.key] === tab)
    .filter((r) => !res.quoteFilters || quoteMatches(r, quoteApplied))
    .sort((a, b) => (typeof a[sortKey] === 'number' ? Number(b[sortKey]) - Number(a[sortKey]) : str(b[sortKey]).localeCompare(str(a[sortKey]))))

  // ── parent and child rows (menus and their submenu items) ──
  const tree = res.tree
  const parentOf = (r: Record<string, Val>) => (tree ? Number(r[tree.parentKey]) || 0 : 0)
  const childrenOf = (id: number) => rows.filter((r) => parentOf(r) === id)
  const byOrder = (a: Rec, b: Rec) => {
    const order = tree?.orderKey ?? 'order'
    const groups = Object.keys(res.status?.colors ?? {})
    const rank = (r: Rec) => (tree?.groupKey ? groups.indexOf(str(r[tree.groupKey])) : 0)
    return rank(a) - rank(b) || (Number(a[order]) || 0) - (Number(b[order]) || 0) || a.id - b.id
  }
  // Each top-level row followed by its children. A child whose parent is filtered out stands on its own.
  const shownIds = new Set(filtered.map((r) => r.id))
  const nested = (r: Rec) => !!parentOf(r) && shownIds.has(parentOf(r))
  const shown = tree
    ? filtered
        .filter((r) => !nested(r))
        .sort(byOrder)
        .flatMap((p) => [p, ...filtered.filter((c) => parentOf(c) === p.id).sort(byOrder)])
    : filtered
  const nestInfo = tree
    ? (r: Rec) => ({ depth: nested(r) ? 1 : 0, under: parentOf(r) && !nested(r) ? str(rows.find((p) => p.id === parentOf(r))?.[res.search[0]]) : '', kids: childrenOf(r.id).length })
    : undefined
  const counted = res.leadFilters ? narrowed : rows
  const paged = usePaged(shown, `${res.coll}|${tab}|${q}|${JSON.stringify(quoteApplied)}|${JSON.stringify(leadFilter)}`)

  const pages = res.pageLink ? pageLinks(data.records, str(draft.brand)) : []
  const pageField: FieldDef[] = res.pageLink
    ? [
        {
          key: PAGE_KEY,
          label: 'Link to a page',
          type: 'select',
          none: 'None: type the link below',
          options: pages.map((p) => p.value),
          labels: Object.fromEntries(pages.map((p) => [p.value, `${p.kind}: ${p.title} (${p.url})${p.status && p.status !== 'Published' ? ` · ${p.status}` : ''}`])),
          hint: pages.length ? 'Pick one of your pages to fill in the label and link' : 'No pages yet: create them in WebCMS → Pages',
          full: true,
        },
      ]
    : []
  const fields = [...pageField, ...(() => {
    if (!tree) return res.fields
    const self = edit.rec?.id
    const hasKids = !!self && rows.some((r) => parentOf(r) === self)
    const brandMatch = (r: Rec) => !str(draft.brand) || str(r.brand) === str(draft.brand)
    const groupMatch = (r: Rec) => !tree.groupKey || str(r[tree.groupKey]) === str(draft[tree.groupKey])
    const parents = hasKids ? [] : rows.filter((r) => r.id !== self && !parentOf(r) && brandMatch(r) && groupMatch(r)).sort(byOrder)
    const pick: FieldDef = {
      key: tree.parentKey,
      label: tree.parentLabel,
      type: 'select',
      none: tree.topLabel ?? 'None (top level)',
      options: parents.map((r) => String(r.id)),
      labels: Object.fromEntries(parents.map((r) => [String(r.id), `${tree.underPrefix ?? ''}${str(r[res.search[0]])}`])),
      hint: hasKids ? `It has ${tree.childLabel}s, so it stays at the top level` : `Pick one to show this as a ${tree.childLabel} under it`,
    }
    const at = tree.groupKey ? res.fields.findIndex((f) => f.key === tree.groupKey) + 1 : 0
    return [...res.fields.slice(0, at), pick, ...res.fields.slice(at)]
  })()]

  /** A parent from another group or brand no longer fits once those change. */
  function setFormDraft(d: Record<string, Val>) {
    // A page picked: its address becomes the link, and its title the label unless one was typed
    const link = res.pageLink
    if (link && str(d[PAGE_KEY]) !== str(draft[PAGE_KEY])) {
      const page = pages.find((p) => p.value === str(d[PAGE_KEY]))
      const before = pages.find((p) => p.value === str(draft[PAGE_KEY]))
      if (page) {
        const label = str(d[link.labelKey]).trim()
        d = { ...d, [link.urlKey]: page.url, ...(!label || label === before?.title ? { [link.labelKey]: page.title } : {}) }
      }
    } else if (link && str(d[PAGE_KEY]) && str(d[link.urlKey]) !== str(draft[link.urlKey])) {
      d = { ...d, [PAGE_KEY]: '' } // a typed link no longer follows the page
    }
    if (tree) {
      const parent = rows.find((r) => r.id === parentOf(d))
      const misfit = parent && ((tree.groupKey && str(parent[tree.groupKey]) !== str(d[tree.groupKey])) || (str(d.brand) && str(parent.brand) !== str(d.brand)))
      if (misfit) d = { ...d, [tree.parentKey]: '' }
    }
    setDraft(d)
  }

  function open(rec: Rec | null, preset?: Record<string, Val>) {
    if (rec && res.editWith) {
      res.editWith(rec)
      return
    }
    const base: Record<string, Val> = rec ? { ...rec } : { ...Object.fromEntries(res.fields.map((f) => [f.key, f.type === 'boolean' ? false : ''])), ...res.defaults?.({ forms: data.forms, records: data.records, staff: staff.filter((person) => person.active).map((person) => person.name), me: session?.name || '' }), ...preset }
    const link = res.pageLink
    if (link) base[PAGE_KEY] = pageLinks(data.records, str(base.brand)).find((p) => p.url === str(base[link.urlKey]))?.value ?? ''
    setDraft(base)
    setErrors({})
    setEdit({ rec, open: true })
  }

  /** A new row under this parent: same group and brand, placed after its last child. */
  function openChild(parent: Rec) {
    if (!tree) return
    const order = tree.orderKey ?? 'order'
    const last = Math.max(0, ...childrenOf(parent.id).map((c) => Number(c[order]) || 0))
    open(null, {
      [tree.parentKey]: String(parent.id),
      [order]: last + 1,
      ...(tree.groupKey ? { [tree.groupKey]: parent[tree.groupKey] } : {}),
      ...(res.fields.some((f) => f.key === 'brand') && parent.brand ? { brand: parent.brand } : {}),
    })
  }
  const check = (d: Record<string, Val>) => ({ ...validate(res.fields, d), ...res.validate?.(d, rows.filter((r) => r.id !== edit.rec?.id), { forms: data.forms }) })
  function submit() {
    const e = check(draft)
    setErrors(e)
    if (Object.keys(e).length) return
    const rec = { ...draft, id: edit.rec?.id ?? 0 } as Rec
    if (!edit.rec && res.ref && !str(rec[res.ref.key])) rec[res.ref.key] = `${res.ref.prefix}${res.ref.start + rows.length + 1}`
    if (tree) rec[tree.parentKey] = parentOf(rec) || null
    delete rec[PAGE_KEY]
    if (res.onSave) res.onSave(rec, api, !edit.rec)
    else api.save(rec, edit.rec ? `${res.singular} updated` : tree && parentOf(rec) ? `${tree.childLabel[0].toUpperCase()}${tree.childLabel.slice(1)} added` : `${res.singular} added`)
    // Children follow their parent to another group or brand
    if (tree && edit.rec) {
      for (const child of childrenOf(edit.rec.id)) {
        const next: Rec = { ...child }
        if (tree.groupKey) next[tree.groupKey] = rec[tree.groupKey]
        if (str(rec.brand)) next.brand = rec.brand
        if (Object.keys(next).some((k) => next[k] !== child[k])) api.save(next, '')
      }
    }
    setEdit((x) => ({ ...x, open: false }))
  }

  const csv = () =>
    downloadCsv(`${res.coll}.csv`, [res.columns.map((c) => c.label), ...shown.map((r) => res.columns.map((c) => (c.kind === 'journey' ? `${str(r.pickup)} → ${str(r.dropoff)}` : c.kind === 'class' ? (classNames[str(r[c.key])] ?? '') : str(r[c.key]))))])

  // Sheet-opening actions get a run too, so inline buttons and list rows open them like the menu does
  const treeActions: RowAction[] = tree ? [{ label: `Add ${tree.childLabel.split(' ')[0]}`, intent: 'child', when: (r) => !parentOf(r), run: (r) => openChild(r) }] : []
  const rowActions = (r: Rec) =>
    [...treeActions, ...(res.actions ?? [])]
      .filter((a) => !a.when || a.when(r))
      .map((a) => (a.intent === 'workflow' && !a.run ? { ...a, run: (row: Rec) => setWorkflow(row) } : a.intent === 'negotiate' && !a.run ? { ...a, run: (row: Rec) => setNegotiate(row) } : a))
  const useMenu = !!res.timeline || !!res.actionsMenu
  const actionIcon = (label: string): LucideIcon | undefined =>
    label === 'Contacted' || label === 'Contact' ? MessageCircle : label === 'Qualify' ? Check : label === 'Create Quotations' ? FileText : label === 'Edit' || label === 'Revise' ? Pencil : label === 'Assign to me' ? UserPlus : label === 'Convert to booking' ? ArrowRightLeft : label === 'Send to customer' ? Send : label === 'Negotiate' ? Handshake : label === 'Review & publish' ? ShieldCheck : label === 'Mark accepted' ? Check : label === 'Mark declined' || label === 'Mark lost' ? Ban : label === 'Delete' ? Trash2 : label === 'Connect' || label === 'Connector' ? Link2 : label === 'Timeline' ? Clock : undefined
  function menuItems(r: Rec, fromSheet: boolean): ActionItem[] {
    const items: ActionItem[] = rowActions(r).map((a) => ({
      label: a.label,
      danger: a.danger,
      icon: actionIcon(a.label),
      onSelect: () => {
        if (a.intent === 'connect') {
          if (fromSheet) setEdit((x) => ({ ...x, open: false }))
          setConnect(r)
          return
        }
        if (a.intent === 'connector') {
          if (fromSheet) setEdit((x) => ({ ...x, open: false }))
          setConnector(r)
          return
        }
        if (a.intent === 'negotiate') {
          if (fromSheet) setEdit((x) => ({ ...x, open: false }))
          setNegotiate(r)
          return
        }
        if (a.intent === 'workflow') {
          if (fromSheet) setEdit((x) => ({ ...x, open: false }))
          setWorkflow(r)
          return
        }
        if (a.intent === 'delete') {
          setDel(r)
          return
        }
        if (a.intent === 'lost') {
          const rules = leadSettings(data.forms)
          if (!rules.lostReason) {
            api.save({ ...r, stage: 'Lost', lostReason: '' }, 'Lead marked lost')
            api.actions.saveRecord('leadEvents', { id: 0, leadRef: String(r.ref ?? ''), at: leadNow(), title: 'Marked lost', detail: '', stage: 'Lost' }, '')
            return
          }
          setLosing(r)
          return
        }
        if (fromSheet) {
          const e = check(draft)
          setErrors(e)
          if (Object.keys(e).length || !a.run) return
          a.run(current ?? r, api)
          setEdit((x) => ({ ...x, open: false }))
          return
        }
        a.run?.(r, api)
      },
    }))
    if (res.timeline) {
      items.push({
        label: 'Timeline',
        icon: Clock,
        onSelect: () => {
          if (fromSheet) setEdit((x) => ({ ...x, open: false }))
          setTimeline(r)
        },
      })
    }
    return items
  }
  const stored = edit.rec ? (rows.find((r) => r.id === edit.rec!.id) ?? edit.rec) : null
  // actions in the sheet act on what's typed, so a reply or resolution isn't lost
  const current = stored ? ({ ...stored, ...draft, id: stored.id } as Rec) : null

  return (
    <>
      {res.stats && <StatTiles items={res.stats(rows)} />}
      <Reveal>
        <Widget
          title={res.title}
          caption={res.caption ?? `${shown.length} shown · ${rows.length} in total`}
          right={
            <>
              {res.header?.(rows, api)}
              {(res.importable || res.fleetImport) && (
                <Button variant="plain" onClick={() => setImporter(true)} aria-label="Import CSV" className="px-3">
                  <Upload size={15} />
                  <span className="hidden sm:inline">Import</span>
                </Button>
              )}
              <Button variant="plain" onClick={csv} aria-label="Export CSV" className="px-3">
                <Download size={15} />
                <span className="hidden sm:inline">Export</span>
              </Button>
              {res.add !== false && (
                <Button onClick={() => open(null)}>
                  <Plus size={15} /> <span className="hidden sm:inline">{res.addLabel ?? `Add ${res.singular.toLowerCase()}`}</span>
                </Button>
              )}
            </>
          }
        >
          {res.quoteFilters && (
            <QuoteFilterBar
              form={quoteForm}
              onChange={setQuoteForm}
              statuses={Object.keys(res.status?.colors ?? {})}
              vehicles={data.classes.map((c) => ({ id: c.id, name: c.name }))}
              operators={[...new Set([...OPERATORS.map((o) => o.name), ...rows.map(quoteOperator).filter(Boolean)])].sort((a, b) => a.localeCompare(b))}
              onApply={() => {
                setQuoteApplied(quoteForm)
                if (res.status) setTab(quoteForm.status || 'all')
              }}
              onReset={() => {
                const blank = emptyQuoteFilter()
                setQuoteForm(blank)
                setQuoteApplied(blank)
                setTab('all')
              }}
            />
          )}
          <div className="flex flex-wrap items-center gap-2">
            {res.status && (
              <Tabs
                id={`tab-${res.coll}`}
                label={`${res.title} status`}
                value={tab}
                onChange={(v) => {
                  setTab(v)
                  if (!res.quoteFilters) return
                  const status = v === 'all' ? '' : v
                  setQuoteForm((f) => ({ ...f, status }))
                  setQuoteApplied((f) => ({ ...f, status }))
                }}
                options={[{ value: 'all', label: `All (${counted.length})` }, ...Object.keys(res.status.colors).map((s) => ({ value: s, label: `${s} (${counted.filter((r) => r[res.status!.key] === s).length})` }))]}
              />
            )}
            {!res.quoteFilters && <SearchBox value={query} onChange={setQuery} placeholder={`Search ${res.title.toLowerCase()}`} className="ml-auto" />}
          </div>
          {res.leadFilters && (
            <div className="mt-3">
              <LeadFilterBar
                value={leadFilter}
                onChange={setLeadFilter}
                sources={[...new Set([...leadSourceNames(data.records.leadSources), ...rows.map((r) => str(r.source)).filter(Boolean)])]}
                owners={staffNames(staff)}
              />
            </div>
          )}
          {res.list ? (
            <div className="mt-4">
              <ListRows res={res} rows={paged.page} open={open} api={api} actions={rowActions} menu={useMenu ? (r) => menuItems(r, false) : undefined} onTimeline={res.timeline ? setTimeline : undefined} nest={nestInfo} empty={rows.length ? 'Nothing matches.' : `No ${res.title.toLowerCase()} yet.`} />
              {paged.more}
            </div>
          ) : (
          <div className="mt-3">
            <Table minWidth={res.minWidth ?? 860} head={[...res.columns.map((c) => c.label), '']} empty={!shown.length && <Empty>{rows.length ? 'Nothing matches.' : `No ${res.title.toLowerCase()} yet.`}</Empty>}>
              {paged.page.map((r) => {
                const first = rowActions(r)[0]
                return (
                  <tr key={r.id} className="cursor-pointer" onClick={() => open(r)}>
                    {res.columns.map((c, i) => (
                      <td key={c.key + i} className={i === 0 ? 'whitespace-nowrap' : c.kind === 'journey' ? '' : 'max-w-[240px] truncate whitespace-nowrap'}>
                        {cell(r, c, res.status?.colors)}
                      </td>
                    ))}
                    <td className="text-right" onClick={(e) => e.stopPropagation()}>
                      {useMenu ? (
                        <span className="inline-flex justify-end">
                          <ActionsMenu label={`Actions for ${str(r.name || r.ref)}`} items={menuItems(r, false)} />
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-end gap-1.5">
                          {(res.inlineActions ? rowActions(r) : first ? [first] : []).map((action) => (
                            <Button
                              key={action.label}
                              variant={action.danger ? 'danger' : 'plain'}
                              className="h-7 px-2.5 text-[11.5px]"
                              onClick={() => {
                                if (action.intent === 'connector') {
                                  setConnector(r)
                                  return
                                }
                                action.run?.(r, api)
                              }}
                            >
                              {action.label}
                            </Button>
                          ))}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </Table>
            {paged.more}
          </div>
          )}
        </Widget>
      </Reveal>

      <Sheet
        open={edit.open}
        onClose={() => setEdit((x) => ({ ...x, open: false }))}
        title={edit.rec ? `Edit ${res.singular.toLowerCase()}` : `New ${res.singular.toLowerCase()}`}
        sub={stored && res.ref ? str(stored[res.ref.key]) : undefined}
        width={res.sheetWidth ?? 560}
        onSubmit={submit}
        footer={
          <>
            {edit.rec && (
              <Button variant="danger" className="px-3" aria-label="Delete" onClick={() => setDel(edit.rec)}>
                <Trash2 size={15} />
              </Button>
            )}
            <Button variant="plain" className="ml-auto" onClick={() => setEdit((x) => ({ ...x, open: false }))}>
              Cancel
            </Button>
            <Button type="submit">{edit.rec ? 'Save changes' : `Add ${res.singular.toLowerCase()}`}</Button>
          </>
        }
      >
        {current && useMenu && (
          <div className="mb-4 flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-muted">Actions</span>
            <ActionsMenu label={`Actions for ${str(stored?.name || current.name)}`} items={menuItems(stored ?? current, true)} />
          </div>
        )}
        {current && !useMenu && rowActions(current).length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {rowActions(current).map((a) => (
              <Button
                key={a.label}
                variant={a.danger ? 'danger' : 'plain'}
                className="h-8 px-3 text-[12px]"
                onClick={() => {
                  if (a.intent === 'connector') {
                    setConnector(stored ?? current)
                    setEdit((x) => ({ ...x, open: false }))
                    return
                  }
                  if (a.intent === 'child') {
                    openChild(stored ?? current)
                    return
                  }
                  const e = check(draft)
                  setErrors(e)
                  if (Object.keys(e).length || !a.run) return
                  a.run(current, api)
                  setEdit((x) => ({ ...x, open: false }))
                }}
              >
                {a.label}
              </Button>
            ))}
          </div>
        )}
        {res.preview && <div className="mb-4">{res.preview(draft, rows.filter((r) => r.id !== edit.rec?.id))}</div>}
        {res.editor ? res.editor({ draft, setDraft, errors }) : <FieldGrid fields={fields} people={staff} draft={draft} setDraft={setFormDraft} errors={errors} />}
      </Sheet>

      {res.timeline && res.timelineKind !== 'quote' && <LeadTimelineSheet lead={timeline} onClose={() => setTimeline(null)} />}
      {res.timeline && res.timelineKind !== 'quote' && <LeadConnectSheet lead={connect} onClose={() => setConnect(null)} />}
      {res.timelineKind === 'quote' && <QuoteTimelineSheet quote={timeline} onClose={() => setTimeline(null)} />}
      {res.timelineKind === 'quote' && <QuoteConnectSheet quote={connect} onClose={() => setConnect(null)} />}
      {res.timelineKind === 'quote' && negotiate && <QuoteNegotiationSheet quote={negotiate} onClose={() => setNegotiate(null)} />}
      {workflow && <ContentWorkflowSheet coll={res.coll} row={workflow} onClose={() => setWorkflow(null)} />}
      <SourceConnector source={res.coll === 'leadSources' ? connector : null} onClose={() => setConnector(null)} onSave={(row, message) => api.save(row, message)} />
      <LostReasonDialog
        open={!!losing}
        settings={leadSettings(data.forms)}
        onClose={() => setLosing(null)}
        onPick={(reason) => {
          if (!losing) return
          api.save({ ...losing, stage: 'Lost', lostReason: reason }, 'Lead marked lost')
          api.actions.saveRecord('leadEvents', { id: 0, leadRef: String(losing.ref ?? ''), at: leadNow(), title: 'Marked lost', detail: reason, stage: 'Lost' }, '')
          setLosing(null)
        }}
      />
      {res.importable && (
        <LeadImport
          open={importer}
          onClose={() => setImporter(false)}
          leads={rows}
          staff={staffNames(staff)}
          settings={leadSettings(data.forms)}
          me={session?.name || 'Unassigned'}
          sources={leadSourceNames(data.records.leadSources)}
          importRows={(items) => actions.importLeads(items)}
        />
      )}
      {res.fleetImport && <FleetImport kind={res.fleetImport} open={importer} onClose={() => setImporter(false)} />}

      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        title={`Delete this ${res.singular.toLowerCase()}?`}
        body={tree && del && childrenOf(del.id).length ? `Its ${childrenOf(del.id).length} ${tree.childLabel}${childrenOf(del.id).length === 1 ? ' is' : 's are'} deleted too. This can’t be undone.` : 'This can’t be undone.'}
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          if (del) {
            for (const child of childrenOf(del.id)) actions.deleteRecord(res.coll, child.id)
            actions.deleteRecord(res.coll, del.id)
          }
          setEdit((x) => ({ ...x, open: false }))
        }}
      />
    </>
  )
}

/** Grouped two-line rows: icon, title and detail, then status and the next action. */
function ListRows({ res, rows, open, api, actions, onTimeline, menu, nest, empty }: { res: Resource; rows: Rec[]; open: (r: Rec) => void; api: Api; actions: (r: Rec) => RowAction[]; onTimeline?: (r: Rec) => void; menu?: (r: Rec) => ActionItem[]; nest?: (r: Rec) => { depth: number; under: string; kids: number }; empty: string }) {
  const l = res.list!
  if (!rows.length) return <Empty>{empty}</Empty>
  return (
    <div className="pt-group overflow-hidden rounded-[18px] bg-[var(--tint-1)] shadow-[inset_0_0_0_1px_var(--hair)]">
      {rows.map((r) => {
        const Icon = l.iconOf?.(r) ?? l.icon
        const color = typeof l.color === 'function' ? l.color(r) : l.color
        const off = l.off?.(r)
        const status = res.status ? str(r[res.status.key]) : ''
        const first = actions(r)[0]
        const n = nest?.(r)
        const child = res.tree?.childLabel ?? ''
        return (
          <div
            key={r.id}
            role="button"
            tabIndex={0}
            onClick={() => open(r)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open(r))}
            className={`pt-row pt-row-icon group relative flex min-h-[62px] cursor-pointer items-center gap-3 py-2.5 pr-4 outline-none transition-colors duration-150 hover:bg-[var(--pt-row-hover,var(--tint-1))] focus-visible:bg-[var(--tint-2)] active:bg-[var(--tint-2)] ${n?.depth ? 'pl-6 sm:pl-10' : 'pl-4'}`}
          >
            {!!n?.depth && <CornerDownRight size={15} aria-label={`${child} of the item above`} className="-mr-1 shrink-0 text-muted/70" />}
            <span className={off ? 'opacity-45 grayscale' : undefined}>
              <RowIcon icon={Icon} color={color} />
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate text-[14px] font-semibold tracking-[-0.01em] ${off ? 'text-muted' : ''}`}>{l.title(r)}</span>
              {(l.sub || n?.under) && (
                <span className="mt-0.5 block truncate text-[12px] text-muted">
                  {n?.under && <>Under {n.under}{l.sub ? ' · ' : ''}</>}
                  {l.sub?.(r)}
                </span>
              )}
            </span>
            {l.meta && (
              <span className="hidden shrink-0 text-right text-[12.5px] tabular-nums text-muted md:block">
                {l.meta(r)}
                {!!n?.kids && <span className="block text-[11.5px]">{n.kids} {child}{n.kids === 1 ? '' : 's'}</span>}
              </span>
            )}
            <span className="hidden min-w-[96px] shrink-0 justify-end whitespace-nowrap sm:flex">
              {off ? <Chip color="var(--sys-gray)">{off}</Chip> : status ? <Chip color={res.status!.colors[status] ?? 'var(--sys-gray)'}>{status}</Chip> : null}
            </span>
            <span className={`hidden shrink-0 items-center justify-end gap-1.5 lg:flex ${onTimeline ? '' : 'min-w-[92px]'}`} onClick={(e) => e.stopPropagation()}>
              {menu ? (
                <ActionsMenu label={`Actions for ${str(r.name || r.ref)}`} items={menu(r)} />
              ) : (
                <>
                  {onTimeline && (
                    <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" aria-label={`See lead timeline for ${str(r.name)}`} onClick={() => onTimeline(r)}>
                      Timeline
                    </Button>
                  )}
                  {first && (
                    <Button variant={first.danger ? 'danger' : 'plain'} className="h-7 whitespace-nowrap px-3 text-[11.5px]" onClick={() => first.run?.(r, api)}>
                      {first.label}
                    </Button>
                  )}
                </>
              )}
            </span>
            <ChevronRight size={16} className="shrink-0 text-muted/60 transition-transform duration-150 group-hover:translate-x-0.5" />
          </div>
        )
      })}
    </div>
  )
}
