import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  ImagePlus,
  Layers,
  Monitor,
  Paintbrush,
  Plus,
  Redo2,
  Save,
  Search,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  XCircle,
} from 'lucide-react'
import { cn } from '../../../components/ui'
import { useAdmin } from '../../store'
import type { Rec, Val } from '../../types'
import { BRAND_LABEL, contentStatusColor, isBrand, listMedia, mediaUrl, saveBrandForm, type MediaFile } from '../../cmsApi'
import { BrandPicker } from '../../BrandPicker'
import { useFixedBrand } from '../../brandChoice'
import { Button, Chip, Field, Input, SelectInput, Sheet, Switch, TextArea } from '../../ui'
import { ContentWorkflowSheet } from '../ContentWorkflowSheet'
import { BLOCKS, BLOCK_BY_TYPE, FONTS, STARTERS, THEME_DEFAULTS, cloneBlock, makeBlock, readBlocks, type Block, type BlockStyle, type Field as BlockField, type SiteTheme } from './blocks'
import { SitePage, blocksToHtml, faqSchema, fontsHref, fullPreviewHtml, siteCss, type SiteFrame } from './Render'
import { builderTarget } from './open'
import { siteUrlFor } from '../siteUrl'
import { BuilderBrand, PlaceField } from './PlaceField'
import { FormPicker } from './FormPicker'
import { PhotosField } from '../../engine/PhotosField'
import { BuilderForms, useBrandForms } from './builderForms'
import { pageTypes } from '../../seo/data'

const DEVICES = { desktop: { w: 1280, icon: Monitor, label: 'Desktop' }, tablet: { w: 820, icon: Tablet, label: 'Tablet' }, mobile: { w: 390, icon: Smartphone, label: 'Phone' } } as const
type Device = keyof typeof DEVICES
const s = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))
const slugify = (v: string) => `/${v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`

/**
 * Full-screen visual page builder (WebCMS): sections on the left, the page exactly as the website
 * will show it in the middle (desktop, tablet, phone), settings on the right. Saves into the page row
 * as `blocks` plus generated `content` HTML, then goes through Review & publish like any page.
 */
export default function PageBuilder({ go }: { go: (id: string) => void }) {
  const { data, actions, session, notify } = useAdmin()
  const [target, setTarget] = useState(builderTarget)
  const coll = target.coll
  const stored = target.id ? (data.records[coll] ?? []).find((r) => r.id === target.id) : undefined
  const fixed = useFixedBrand()
  const [brand, setBrand] = useState<unknown>(stored?.brand ?? fixed ?? undefined)
  const b = isBrand(brand) ? brand : isBrand(stored?.brand) ? stored.brand : 'pt'

  // Page fields
  const [page, setPage] = useState<Record<string, Val>>(() => ({
    title: s(stored?.title) || '',
    slug: s(stored?.slug) || '',
    template: s(stored?.template) || 'Default',
    seoTitle: s(stored?.seoTitle) || s(stored?.metaTitle),
    metaDescription: s(stored?.metaDescription) || (coll === 'blogs' ? s(stored?.excerpt) : ''),
    canonical: s(stored?.canonical),
    robots: s(stored?.robots) || 'Index',
    ogImage: s(stored?.ogImage),
    category: s(stored?.category),
    image: s(stored?.image),
    tags: s(stored?.tags),
    featured: stored?.featured === true,
    author: s(stored?.author) || session?.name || '',
    excerpt: s(stored?.excerpt),
    pageType: s(stored?.pageType) || 'City chauffeur',
    primaryKeyword: s(stored?.primaryKeyword),
  }))
  const setP = (patch: Record<string, Val>) => {
    setPage((p) => ({ ...p, ...patch }))
    setDirty(true)
  }

  // Blocks with undo and redo
  const [blocks, setBlocksRaw] = useState<Block[]>(() => initialBlocks(stored))
  const [past, setPast] = useState<Block[][]>([])
  const [future, setFuture] = useState<Block[][]>([])
  const [dirty, setDirty] = useState(false)
  function setBlocks(next: Block[] | ((prev: Block[]) => Block[])) {
    setBlocksRaw((prev) => {
      const value = typeof next === 'function' ? next(prev) : next
      setPast((p) => [...p.slice(-99), prev])
      setFuture([])
      return value
    })
    setDirty(true)
  }
  const undo = () => {
    if (!past.length) return
    setFuture((f) => [blocks, ...f])
    setBlocksRaw(past[past.length - 1])
    setPast((p) => p.slice(0, -1))
    setDirty(true)
  }
  const redo = () => {
    if (!future.length) return
    setPast((p) => [...p, blocks])
    setBlocksRaw(future[0])
    setFuture((f) => f.slice(1))
    setDirty(true)
  }

  const [selected, setSelected] = useState<string | null>(null)
  const [device, setDevice] = useState<Device>('desktop')
  const [left, setLeft] = useState<'add' | 'layers'>(blocks.length ? 'layers' : 'add')
  const [right, setRight] = useState<'block' | 'page' | 'seo' | 'theme'>('page')
  const [starter, setStarter] = useState(!stored && !blocks.length)
  const [review, setReview] = useState(false)
  const [picker, setPicker] = useState<((url: string) => void) | null>(null)
  const [saving, setSaving] = useState(false)

  // The brand's site: theme, header menu, footer, fleet
  // The saved look of the brand, or the one being edited here (until saved, only for that brand)
  const [themeEdit, setThemeEdit] = useState<{ brand: string; theme: SiteTheme } | null>(null)
  const savedTheme = useMemo(() => ({ ...THEME_DEFAULTS[b], ...((data.forms[`siteTheme@${b}`] ?? {}) as Partial<SiteTheme>) }), [b, data.forms])
  const theme = themeEdit?.brand === b ? themeEdit.theme : savedTheme
  const themeDirty = themeEdit?.brand === b
  const setTheme = (t: SiteTheme) => setThemeEdit({ brand: b, theme: t })
  // The brand's forms, for Form sections (picker and preview)
  const forms = useBrandForms(b, !!session?.apiId)
  const frame: SiteFrame = useMemo(() => {
    const menu = (data.records.menus ?? [])
      // Top-level links only: submenu items sit under their parent on the website
      .filter((m) => m.brand === b && s(m.location) === 'Header' && m.active !== false && !Number(m.parentId))
      .sort((x, y) => Number(x.order) - Number(y.order))
      .map((m) => ({ label: s(m.label), url: s(m.url) }))
    return {
      theme,
      menu: menu.length ? menu : [{ label: 'Airport transfers', url: '/airport-transfers' }, { label: 'Fleet', url: '/fleet' }, { label: 'Corporate', url: '/corporate' }, { label: 'Contact', url: '/contact' }],
      footer: (data.forms[`headerFooter@${b}`] ?? data.forms.headerFooter ?? {}) as Record<string, unknown>,
      vehicles: (data.classes ?? []).map((c) => ({ name: c.name, example: c.example, passengers: c.passengers, luggage: c.luggage, from: c.minFare || c.baseFare })),
      forms: forms ?? [],
    }
  }, [theme, data.records.menus, data.forms, data.classes, b, forms])

  const sel = blocks.find((x) => x.id === selected) ?? null
  const live = stored ? ((data.records[coll] ?? []).find((r) => r.id === stored.id) ?? stored) : null
  const status = s(live?.status) || 'Draft'

  // Keep the page title and H1 in step for a new page
  const h1 = s(blocks.find((x) => x.type === 'hero' && !x.hidden)?.data.heading)

  function update(id: string, patch: Partial<Block>) {
    setBlocks((all) => all.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  }
  function add(type: string) {
    const blk = makeBlock(type)
    setBlocks((all) => {
      const at = selected ? all.findIndex((x) => x.id === selected) + 1 : all.length
      return [...all.slice(0, at), blk, ...all.slice(at)]
    })
    setSelected(blk.id)
    setRight('block')
    setLeft('layers')
  }
  function move(id: string, by: number) {
    setBlocks((all) => {
      const i = all.findIndex((x) => x.id === id)
      const j = i + by
      if (i < 0 || j < 0 || j >= all.length) return all
      const next = [...all]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  }
  function moveTo(id: string, to: number) {
    setBlocks((all) => {
      const from = all.findIndex((x) => x.id === id)
      if (from < 0 || from === to) return all
      const next = [...all]
      const [it] = next.splice(from, 1)
      next.splice(to > from ? to - 1 : to, 0, it)
      return next
    })
  }
  function duplicate(id: string) {
    setBlocks((all) => {
      const i = all.findIndex((x) => x.id === id)
      return i < 0 ? all : [...all.slice(0, i + 1), cloneBlock(all[i]), ...all.slice(i + 1)]
    })
  }
  function remove(id: string) {
    setBlocks((all) => all.filter((x) => x.id !== id))
    if (selected === id) setSelected(null)
  }

  const missingBrand = !isBrand(brand) && !isBrand(stored?.brand)
  async function save() {
    if (!page.title || !s(page.title).trim()) {
      setRight('page')
      return notify('Give the page a title first', 'error')
    }
    if (missingBrand) {
      setRight('page')
      return notify('Choose the brand this page is for', 'error')
    }
    setSaving(true)
    try {
      const slug = s(page.slug).trim() || slugify(s(page.title))
      const html = blocksToHtml(blocks, frame)
      const schema = faqSchema(blocks)
      const common: Rec = {
        ...(live ?? {}),
        id: live?.id ?? 0,
        brand: b,
        title: s(page.title).trim(),
        slug,
        seoTitle: s(page.seoTitle),
        metaDescription: s(page.metaDescription),
        canonical: s(page.canonical),
        robots: s(page.robots) || 'Index',
        ogImage: s(page.ogImage) || s(blocks.find((x) => x.type === 'hero')?.data.image),
        blocks: blocks as unknown as Val,
        content: html,
        schema: (schema ?? null) as unknown as Val,
        h1: h1 || s(page.title),
        updatedAt: new Date().toISOString(),
      }
      const rec: Rec =
        coll === 'blogs'
          ? { ...common, category: s(page.category), author: s(page.author), image: s(page.image), tags: s(page.tags), featured: page.featured === true, excerpt: s(page.excerpt) || s(page.metaDescription) }
          : coll === 'seoPages'
            ? {
                ...common,
                // SEO Page Studio names the title field metaTitle and ties each page to a domain
                metaTitle: s(page.seoTitle),
                domainId: Number(live?.domainId) || domainIdOf(data.records.seoDomains, b),
                channel: s(live?.channel) || 'B2C',
                pageType: s(page.pageType) || 'City chauffeur',
                primaryKeyword: s(page.primaryKeyword),
                version: Number(live?.version ?? 0) + 1,
              }
            : { ...common, template: s(page.template) || 'Default' }
      const id = actions.saveRecord(coll, rec, live ? 'Page saved: a new version is kept' : 'Page created as a draft')
      if (!live) setTarget({ coll, id })
      setPage((p) => ({ ...p, slug }))
      setDirty(false)
      if (themeDirty) {
        await saveBrandForm(b, 'siteTheme', theme as unknown as Record<string, Val>)
        notify(`${BRAND_LABEL[b]} theme saved`)
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Couldn’t save', 'error')
    } finally {
      setSaving(false)
    }
  }

  function openPreview() {
    // On the brand's website when it is set: the page opens there and is sent these sections once ready
    const site = siteUrlFor(b)
    if (site) {
      const w = window.open(`${site}/cms-preview`, '_blank')
      if (!w) return notify('Allow pop-ups to open the full preview', 'error')
      const origin = new URL(site).origin
      const content = blocks
      const onReady = (e: MessageEvent) => {
        if (e.source !== w || e.origin !== origin || (e.data as { type?: string } | null)?.type !== 'cms-preview:ready') return
        w.postMessage({ type: 'cms-preview:render', blocks: content, selected: null, page: { slug: s(page.slug), title: s(page.h1) || s(page.title) } }, origin)
      }
      window.addEventListener('message', onReady)
      setTimeout(() => window.removeEventListener('message', onReady), 120_000)
      return
    }
    const w = window.open('', '_blank')
    if (!w) return notify('Allow pop-ups to open the full preview', 'error')
    w.document.open()
    w.document.write(fullPreviewHtml(s(page.seoTitle) || s(page.title) || 'Preview', s(page.metaDescription), blocks, frame))
    w.document.close()
  }

  function leave() {
    if (dirty && !window.confirm('Leave without saving your changes?')) return
    go(coll === 'blogs' ? 'webcms/blogs' : coll === 'seoPages' ? 'seo/pages' : 'webcms/pages')
  }

  // Keyboard: Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y, Ctrl+S
  const keys = useRef({ undo, redo, save })
  useEffect(() => {
    keys.current = { undo, redo, save }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? '')
      if (e.key.toLowerCase() === 's') {
        e.preventDefault()
        void keys.current.save()
      } else if (!typing && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) keys.current.redo()
        else keys.current.undo()
      } else if (!typing && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        keys.current.redo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  return createPortal(
    <div className="fixed inset-0 z-[35] flex flex-col bg-[var(--canvas,#eef0f4)] text-ink" style={{ background: 'var(--bg, #eef0f4)' }}>
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-[var(--hair)] bg-[var(--raised)] px-3">
        <Button variant="plain" className="h-9 px-3" onClick={leave}>
          <ArrowLeft size={15} /> Back
        </Button>
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold">{s(page.title) || 'Untitled page'}</p>
          <p className="truncate text-[11.5px] text-muted">
            {coll === 'blogs' ? 'Blog post' : coll === 'seoPages' ? 'SEO page' : 'Page'} · {BRAND_LABEL[b]} · {s(page.slug) || slugify(s(page.title) || 'new-page')}
          </p>
        </div>
        {live && <Chip color={contentStatusColor[status] ?? 'var(--sys-gray)'}>{status}</Chip>}
        {dirty && <span className="text-[12px] text-[var(--sys-orange)]">Unsaved changes</span>}
        <div className="mx-auto flex items-center gap-1 rounded-full bg-[var(--tint-2)] p-1">
          {(Object.keys(DEVICES) as Device[]).map((d) => {
            const Icon = DEVICES[d].icon
            return (
              <button key={d} type="button" aria-label={DEVICES[d].label} aria-pressed={device === d} onClick={() => setDevice(d)} className={cn('grid size-8 place-items-center rounded-full', device === d && 'bg-[var(--raised)] shadow-sm')}>
                <Icon size={15} />
              </button>
            )
          })}
        </div>
        <Button variant="plain" className="h-9 px-2.5" aria-label="Undo" disabled={!past.length} onClick={undo}>
          <Undo2 size={15} />
        </Button>
        <Button variant="plain" className="h-9 px-2.5" aria-label="Redo" disabled={!future.length} onClick={redo}>
          <Redo2 size={15} />
        </Button>
        <Button variant="plain" className="h-9 px-3" onClick={openPreview}>
          <ExternalLink size={14} /> Preview
        </Button>
        <Button variant="plain" className="h-9 px-3" disabled={!live || dirty} title={dirty ? 'Save first' : undefined} onClick={() => setReview(true)}>
          <ShieldCheck size={14} /> Review & publish
        </Button>
        <Button className="h-9 px-3.5" disabled={saving} onClick={() => void save()}>
          <Save size={14} /> {saving ? 'Saving…' : 'Save'}
        </Button>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Left: add sections and layers */}
        <aside className="flex w-[268px] shrink-0 flex-col border-r border-[var(--hair)] bg-[var(--raised)]">
          <div className="flex gap-1 p-2">
            <PanelTab on={left === 'add'} onClick={() => setLeft('add')} icon={<Plus size={14} />} label="Add" />
            <PanelTab on={left === 'layers'} onClick={() => setLeft('layers')} icon={<Layers size={14} />} label={`Layers (${blocks.length})`} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {left === 'add' ? (
              <>
                <Button variant="plain" className="mb-2 h-8 w-full text-[12px]" onClick={() => setStarter(true)}>
                  Start from a template
                </Button>
                {(['Home page', 'Hero & booking', 'Content', 'Services', 'Blog', 'Trust', 'Media', 'Layout'] as const).map((g) => (
                  <div key={g} className="mb-3">
                    <p className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{g}</p>
                    <div className="grid gap-1.5">
                      {BLOCKS.filter((x) => x.group === g).map((x) => (
                        <button key={x.type} type="button" onClick={() => add(x.type)} className="rounded-[12px] bg-[var(--tint-1)] px-3 py-2 text-left ring-1 ring-[var(--hair)] transition hover:bg-[var(--tint-2)]">
                          <span className="block text-[13px] font-semibold">{x.label}</span>
                          <span className="block text-[11.5px] leading-snug text-muted">{x.description}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <Layers_ blocks={blocks} selected={selected} onSelect={(id) => { setSelected(id); setRight('block') }} onMove={move} onMoveTo={moveTo} onDuplicate={duplicate} onRemove={remove} onToggle={(id, hidden) => update(id, { hidden })} />
            )}
          </div>
        </aside>

        {/* Middle: the page as the website shows it */}
        <Canvas key={b} siteUrl={siteUrlFor(b)} page={{ slug: s(page.slug), title: s(page.h1) || s(page.title) }} device={device} theme={theme} frame={frame} blocks={blocks} selected={selected} onSelect={(id) => { setSelected(id); setRight('block'); setLeft('layers') }} />

        {/* Right: settings */}
        <aside className="flex w-[340px] shrink-0 flex-col border-l border-[var(--hair)] bg-[var(--raised)]">
          <div className="flex gap-1 p-2">
            <PanelTab on={right === 'block'} onClick={() => setRight('block')} label="Section" />
            <PanelTab on={right === 'page'} onClick={() => setRight('page')} label="Page" />
            <PanelTab on={right === 'seo'} onClick={() => setRight('seo')} icon={<Search size={13} />} label="SEO" />
            <PanelTab on={right === 'theme'} onClick={() => setRight('theme')} icon={<Paintbrush size={13} />} label="Theme" />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
            {right === 'block' &&
              (sel ? (
                <BuilderBrand.Provider value={b}>
                  <BuilderForms.Provider value={forms}>
                    <BlockEditor key={sel.id} block={sel} onChange={(patch) => update(sel.id, patch)} onPick={(set) => setPicker(() => set)} />
                  </BuilderForms.Provider>
                </BuilderBrand.Provider>
              ) : (
                <p className="px-1 pt-2 text-[13px] text-muted">Click a section in the page, or in Layers, to change it.</p>
              ))}
            {right === 'page' && (
              <div className="grid gap-3 pt-1">
                {!stored && <BrandPicker id="builder-brand" value={brand} onChange={setBrand} />}
                <Field label="Title">
                  <Input value={s(page.title)} onChange={(e) => setP({ title: e.target.value, ...(!stored && !s(page.slugTouched) ? { slug: slugify(e.target.value) } : {}) })} />
                </Field>
                <Field label="Address (URL)" hint="Starts with /, lower case, no spaces">
                  <Input value={s(page.slug)} onChange={(e) => setP({ slug: e.target.value, slugTouched: 'yes' })} />
                </Field>
                {coll === 'blogs' ? (
                  <>
                    <Field label="Category">
                      <SelectInput value={s(page.category)} onChange={(e) => setP({ category: e.target.value })}>
                        <option value="">No category</option>
                        {[...new Set([...(data.records.categories ?? []).filter((c) => c.active !== false && (!c.brand || c.brand === b)).map((c) => s(c.name)), s(page.category)])].filter(Boolean).map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </SelectInput>
                    </Field>
                    <Field label="Author">
                      <Input value={s(page.author)} onChange={(e) => setP({ author: e.target.value })} />
                    </Field>
                    <Field label="Excerpt" hint="Shown in blog lists">
                      <TextArea rows={3} value={s(page.excerpt)} onChange={(e) => setP({ excerpt: e.target.value })} />
                    </Field>
                    <Field label="Photo" group hint="On the card in blog lists">
                      <PhotosField label="Photo" max={1} brand={b} value={s(page.image)} onChange={(v) => setP({ image: v })} />
                    </Field>
                    <Field label="Tags" hint="Separated by commas">
                      <Input value={s(page.tags)} onChange={(e) => setP({ tags: e.target.value })} />
                    </Field>
                    <Switch checked={page.featured === true} onChange={(v) => setP({ featured: v })} label="Featured on the blog page" />
                  </>
                ) : coll === 'seoPages' ? (
                  <>
                    <Field label="Page type">
                      <SelectInput value={s(page.pageType)} onChange={(e) => setP({ pageType: e.target.value })}>
                        {pageTypes.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </SelectInput>
                    </Field>
                    <Field label="Primary keyword" hint="The search phrase this page should rank for">
                      <Input value={s(page.primaryKeyword)} onChange={(e) => setP({ primaryKeyword: e.target.value })} />
                    </Field>
                  </>
                ) : (
                  <Field label="Template">
                    <SelectInput value={s(page.template)} onChange={(e) => setP({ template: e.target.value })}>
                      {['Home', 'Default', 'Landing', 'Airport', 'Service'].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </SelectInput>
                  </Field>
                )}
                <p className="text-[12px] text-muted">
                  Saving keeps a new version. The website changes only after the page is reviewed and published; a published page keeps showing until the change is published.
                </p>
              </div>
            )}
            {right === 'seo' && <SeoPanel page={page} setP={setP} blocks={blocks} host={hostOf(data.records.seoDomains, b)} />}
            {right === 'theme' && (
              <ThemePanel
                brand={b}
                theme={theme}
                onChange={(t) => {
                  setTheme(t)
                  setDirty(true)
                }}
                onPick={(set) => setPicker(() => set)}
              />
            )}
          </div>
        </aside>
      </div>

      {starter && (
        <StarterSheet
          onClose={() => setStarter(false)}
          onPick={(id) => {
            const st = STARTERS.find((x) => x.id === id)
            if (st) {
              setBlocks(st.blocks())
              setLeft('layers')
              setSelected(null)
            }
            setStarter(false)
          }}
        />
      )}
      {picker && <MediaPicker brand={b} onClose={() => setPicker(null)} onPick={(url) => { picker(url); setPicker(null) }} />}
      {review && live && <ContentWorkflowSheet coll={coll} row={live} onClose={() => setReview(false)} />}
    </div>,
    document.body,
  )
}

/** The brand's main SEO domain, for a new SEO page made in the builder. */
function domainIdOf(domains: Rec[] | undefined, brand: string) {
  const own = (domains ?? []).filter((x) => x.brand === brand)
  const d = own.find((x) => s(x.domainType) === 'Primary') ?? own[0]
  return Number(d?.id) || 1
}

/** Saved sections, or, for a page written before the builder, its text as one section. */
function initialBlocks(stored: Rec | undefined): Block[] {
  const saved = readBlocks(stored?.blocks)
  if (saved.length || !stored) return saved
  const text = s(stored.content).trim()
  if (!text) return []
  const blk = makeBlock('text')
  blk.data = { heading: '', body: /<[a-z][\s\S]*>/i.test(text) ? text : text.split(/\n{2,}/).map((p) => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join('') }
  return [blk]
}

function hostOf(domains: Rec[] | undefined, brand: string) {
  const d = (domains ?? []).find((x) => x.brand === brand && (s(x.canonicalHost) || s(x.domainName)))
  const name = s(d?.canonicalHost) || s(d?.domainName)
  return name ? name.replace(/^https?:\/\//, '').replace(/\/$/, '') : brand === 'ac' ? 'www.anycar.com' : brand === 'pc' ? 'www.premiumchauffeur.com' : 'www.premiumtransfers.co.uk'
}

function PanelTab({ on, onClick, icon, label }: { on: boolean; onClick: () => void; icon?: ReactNode; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn('flex h-8 flex-1 items-center justify-center gap-1 rounded-full text-[12px] font-semibold', on ? 'bg-[var(--sys-blue)] text-white' : 'bg-[var(--tint-2)] text-ink')}>
      {icon}
      {label}
    </button>
  )
}

/** The page drawn in an isolated frame at the chosen device width, scaled to fit. */
/**
 * The page as it will look. With the brand's website set (siteUrlFor), the canvas is the real site:
 * its /cms-preview page renders these sections with the site's own header, styles and footer, and a
 * click there selects the section here. Without it, or if the site doesn't answer, the builder draws
 * its own simplified version of the site.
 */
function Canvas({ device, theme, frame, blocks, selected, onSelect, siteUrl, page }: { device: Device; theme: SiteTheme; frame: SiteFrame; blocks: Block[]; selected: string | null; onSelect: (id: string) => void; siteUrl: string; page: { slug: string; title: string } }) {
  const box = useRef<HTMLDivElement>(null)
  const iframe = useRef<HTMLIFrameElement>(null)
  const root = useRef<Root | null>(null)
  const [ready, setReady] = useState(false)

  // ── the real website ──
  const [live, setLive] = useState<'wait' | 'on' | 'off'>(siteUrl ? 'wait' : 'off')
  const site = live === 'off' ? '' : siteUrl
  const latest = useRef({ blocks, selected, onSelect, page })
  latest.current = { blocks, selected, onSelect, page }
  const send = () => {
    if (site) iframe.current?.contentWindow?.postMessage({ type: 'cms-preview:render', blocks: latest.current.blocks, selected: latest.current.selected, page: latest.current.page }, new URL(site).origin)
  }
  useEffect(() => {
    if (!site) return
    const origin = new URL(site).origin
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== iframe.current?.contentWindow) return
      const msg = e.data as { type?: string; id?: unknown } | null
      // Ready again after the site reloads, so the content is sent each time
      if (msg?.type === 'cms-preview:ready') {
        setLive('on')
        send()
      }
      if (msg?.type === 'cms-preview:select' && typeof msg.id === 'string') latest.current.onSelect(msg.id)
    }
    window.addEventListener('message', onMessage)
    const giveUp = setTimeout(() => setLive((v) => (v === 'wait' ? 'off' : v)), 10_000)
    return () => {
      window.removeEventListener('message', onMessage)
      clearTimeout(giveUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send reads the latest content from a ref
  }, [site])
  useEffect(() => {
    if (live === 'on') send()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send reads the latest content from a ref
  }, [live, blocks, selected, page.slug, page.title])
  const [boxW, setBoxW] = useState(900)
  const [boxH, setBoxH] = useState(700)
  const width = DEVICES[device].w
  const scale = Math.min(1, (boxW - 48) / width)
  const viewH = Math.max(300, boxH - 48)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      setBoxW(el.clientWidth)
      setBoxH(el.clientHeight)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const onLoad = () => {
    const doc = iframe.current?.contentDocument
    const mount = doc?.getElementById('root')
    if (!doc || !mount) return
    root.current?.unmount()
    root.current = createRoot(mount)
    setReady(true)
  }
  useEffect(
    () => () => {
      // The frame's root is unmounted after the builder's own render finishes, as React requires
      const r = root.current
      root.current = null
      if (r) setTimeout(() => r.unmount(), 0)
    },
    [],
  )

  // Theme: stylesheet and fonts inside the frame
  useEffect(() => {
    const doc = iframe.current?.contentDocument
    if (!ready || !doc) return
    const css = doc.getElementById('site-css')
    if (css) css.textContent = siteCss(theme)
    const fonts = doc.getElementById('site-fonts') as HTMLLinkElement | null
    if (fonts) fonts.href = fontsHref(theme)
  }, [ready, theme])

  useEffect(() => {
    if (!ready || !root.current) return
    root.current.render(<SitePage blocks={blocks} frame={frame} edit selected={selected} onSelect={onSelect} />)
  }, [ready, blocks, frame, selected, onSelect])

  // Scroll the chosen section into view
  useEffect(() => {
    if (!selected) return
    const doc = iframe.current?.contentDocument
    const i = blocks.findIndex((x) => x.id === selected)
    const el = doc?.querySelectorAll('main > section')[i]
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [selected]) // eslint-disable-line react-hooks/exhaustive-deps

  const srcDoc = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link id="site-fonts" rel="stylesheet"><style id="site-css"></style></head><body><div id="root"></div></body></html>'
  return (
    <div ref={box} className="relative min-w-0 flex-1 overflow-hidden">
      <div className="absolute inset-0 overflow-auto p-6">
        <div className="mx-auto" style={{ width: width * scale, height: viewH }}>
          <div className="relative overflow-hidden rounded-[14px] bg-white shadow-[0_10px_40px_rgba(0,0,0,.18)] ring-1 ring-black/10" style={{ width, height: viewH / scale, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            {site ? (
              <iframe key="site" ref={iframe} title="Page preview on the website" src={`${site}/cms-preview`} className="block size-full border-0" />
            ) : (
              <iframe key="doc" ref={iframe} title="Page preview" srcDoc={srcDoc} onLoad={onLoad} className="block size-full border-0" />
            )}
            {live === 'wait' && <div className="absolute inset-0 grid place-items-center bg-white text-[14px] text-muted">Loading the website…</div>}
          </div>
        </div>
      </div>
      {siteUrl && live === 'off' && (
        <p className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-[var(--raised,#fff)] px-3 py-1.5 text-[12px] text-muted shadow ring-1 ring-black/5">
          The website at {siteUrl} didn’t answer, so this is a simplified preview.
        </p>
      )}
    </div>
  )
}

/** Layers: every section in order. Drag to reorder, or use the arrows. */
function Layers_({ blocks, selected, onSelect, onMove, onMoveTo, onDuplicate, onRemove, onToggle }: { blocks: Block[]; selected: string | null; onSelect: (id: string) => void; onMove: (id: string, by: number) => void; onMoveTo: (id: string, to: number) => void; onDuplicate: (id: string) => void; onRemove: (id: string) => void; onToggle: (id: string, hidden: boolean) => void }) {
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<number | null>(null)
  if (!blocks.length) return <p className="px-1 pt-2 text-[13px] text-muted">No sections yet. Add one from the Add tab.</p>
  return (
    <ol className="grid gap-1">
      {blocks.map((x, i) => {
        const def = BLOCK_BY_TYPE[x.type]
        const name = s(x.data.heading) || s(x.data.title) || s(x.data.caption) || def?.label
        return (
          <li
            key={x.id}
            draggable
            onDragStart={(e) => {
              setDrag(x.id)
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(i)
            }}
            onDragEnd={() => {
              setDrag(null)
              setOver(null)
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (drag) onMoveTo(drag, i)
              setDrag(null)
              setOver(null)
            }}
            className={cn('group rounded-[12px] px-2 py-1.5 ring-1', selected === x.id ? 'bg-[color-mix(in_srgb,var(--sys-blue)_10%,transparent)] ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] ring-[var(--hair)]', over === i && drag !== x.id && 'border-t-2 border-[var(--sys-blue)]', x.hidden && 'opacity-55')}
          >
            <div className="flex items-center gap-1.5">
              <GripVertical size={14} className="shrink-0 cursor-grab text-muted" />
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onSelect(x.id)}>
                <span className="block truncate text-[12.5px] font-semibold">{name}</span>
                <span className="block text-[11px] text-muted">{def?.label}{x.hidden ? ' · hidden' : ''}</span>
              </button>
            </div>
            <div className="mt-1 flex gap-0.5 pl-5 opacity-70 group-hover:opacity-100">
              <IconBtn label="Move up" disabled={i === 0} onClick={() => onMove(x.id, -1)} icon={<ArrowUp size={13} />} />
              <IconBtn label="Move down" disabled={i === blocks.length - 1} onClick={() => onMove(x.id, 1)} icon={<ArrowDown size={13} />} />
              <IconBtn label="Duplicate" onClick={() => onDuplicate(x.id)} icon={<Copy size={13} />} />
              <IconBtn label={x.hidden ? 'Show' : 'Hide'} onClick={() => onToggle(x.id, !x.hidden)} icon={x.hidden ? <Eye size={13} /> : <EyeOff size={13} />} />
              <IconBtn label="Delete" danger onClick={() => onRemove(x.id)} icon={<Trash2 size={13} />} />
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function IconBtn({ label, onClick, icon, disabled, danger }: { label: string; onClick: () => void; icon: ReactNode; disabled?: boolean; danger?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className={cn('grid size-7 place-items-center rounded-full hover:bg-[var(--tint-2)] disabled:opacity-30', danger && 'hover:text-[var(--sys-red)]')}>
      {icon}
    </button>
  )
}

/** Settings of one section: its content, then how it looks. */
function BlockEditor({ block, onChange, onPick }: { block: Block; onChange: (patch: Partial<Block>) => void; onPick: (set: (url: string) => void) => void }) {
  const def = BLOCK_BY_TYPE[block.type]
  const [tab, setTab] = useState<'content' | 'style'>('content')
  const setData = (patch: Record<string, unknown>) => onChange({ data: { ...block.data, ...patch } })
  const setStyle = (patch: Partial<BlockStyle>) => onChange({ style: { ...block.style, ...patch } })
  return (
    <div className="grid gap-3 pt-1">
      <div>
        <p className="text-[14px] font-semibold">{def?.label}</p>
        <p className="text-[12px] text-muted">{def?.description}</p>
      </div>
      <div className="flex gap-1">
        <PanelTab on={tab === 'content'} onClick={() => setTab('content')} label="Content" />
        <PanelTab on={tab === 'style'} onClick={() => setTab('style')} label="Look" />
      </div>
      {tab === 'content' ? (
        (def?.fields ?? []).map((f) => <FieldEditor key={f.key} field={f} value={block.data[f.key]} onChange={(v) => setData({ [f.key]: v })} onPick={onPick} />)
      ) : (
        <>
          <Field label="Background">
            <SelectInput value={block.style.background} onChange={(e) => setStyle({ background: e.target.value as BlockStyle['background'] })}>
              <option value="none">White</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="brand">Brand colour</option>
              <option value="image">Photo</option>
            </SelectInput>
          </Field>
          {block.style.background === 'image' && (
            <ImageField label="Background photo" value={block.style.backgroundImage ?? ''} onChange={(v) => setStyle({ backgroundImage: v })} onPick={onPick} />
          )}
          <Field label="Space above and below">
            <SelectInput value={block.style.padding} onChange={(e) => setStyle({ padding: e.target.value as BlockStyle['padding'] })}>
              <option value="none">None</option>
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </SelectInput>
          </Field>
          <Field label="Width">
            <SelectInput value={block.style.width} onChange={(e) => setStyle({ width: e.target.value as BlockStyle['width'] })}>
              <option value="narrow">Narrow (reading)</option>
              <option value="normal">Normal</option>
              <option value="wide">Wide</option>
              <option value="full">Full width</option>
            </SelectInput>
          </Field>
          <Field label="Alignment">
            <SelectInput value={block.style.align} onChange={(e) => setStyle({ align: e.target.value as BlockStyle['align'] })}>
              <option value="left">Left</option>
              <option value="center">Centred</option>
            </SelectInput>
          </Field>
          <Switch checked={!!block.style.hideOnMobile} onChange={(v) => setStyle({ hideOnMobile: v })} label="Hide on phones" />
          <Switch checked={!!block.style.hideOnDesktop} onChange={(v) => setStyle({ hideOnDesktop: v })} label="Hide on tablets and computers" />
          <Field label="Anchor" hint="For links like /page#prices">
            <Input value={block.style.anchor ?? ''} onChange={(e) => setStyle({ anchor: e.target.value.replace(/[^a-z0-9-]/gi, '').toLowerCase() })} />
          </Field>
        </>
      )}
    </div>
  )
}

function FieldEditor({ field: f, value, onChange, onPick }: { field: BlockField; value: unknown; onChange: (v: unknown) => void; onPick: (set: (url: string) => void) => void }) {
  if (f.kind === 'image') return <ImageField label={f.label} value={s(value)} onChange={onChange} onPick={onPick} hint={f.hint} />
  if (f.kind === 'toggle') return <Switch checked={!!value} onChange={onChange} label={f.label} hint={f.hint} />
  if (f.kind === 'form') return <FormPicker label={f.label} hint={f.hint} value={s(value)} onChange={onChange} />
  if (f.kind === 'list') return <ListField field={f} value={Array.isArray(value) ? (value as Record<string, unknown>[]) : []} onChange={onChange} onPick={onPick} />
  return (
    <Field label={f.label} hint={f.hint}>
      {f.kind === 'textarea' || f.kind === 'html' ? (
        <TextArea rows={f.kind === 'html' ? 6 : 3} value={s(value)} onChange={(e) => onChange(e.target.value)} className={f.kind === 'html' ? 'font-mono text-[12px]' : undefined} />
      ) : f.kind === 'select' ? (
        <SelectInput value={s(value)} onChange={(e) => onChange(e.target.value)}>
          {(f.options ?? []).map((o) => (
            <option key={o}>{o}</option>
          ))}
        </SelectInput>
      ) : f.kind === 'number' ? (
        <Input inputMode="numeric" value={s(value)} onChange={(e) => onChange(Number(e.target.value) || 0)} />
      ) : f.kind === 'color' ? (
        <input type="color" aria-label={f.label} value={s(value) || '#000000'} onChange={(e) => onChange(e.target.value)} className="h-10 w-full rounded-[10px]" />
      ) : (
        <Input value={s(value)} onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  )
}

function ImageField({ label, value, onChange, onPick, hint }: { label: string; value: string; onChange: (v: string) => void; onPick: (set: (url: string) => void) => void; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <div className="flex gap-2">
        {value ? <img src={value} alt="" className="size-10 shrink-0 rounded-[8px] object-cover ring-1 ring-[var(--hair)]" /> : null}
        <Input value={value} placeholder="Choose or paste a link" onChange={(e) => onChange(e.target.value)} />
        <Button variant="plain" className="h-10 shrink-0 px-2.5" aria-label="Choose from the media library" onClick={() => onPick(onChange)}>
          <ImagePlus size={15} />
        </Button>
      </div>
    </Field>
  )
}

function ListField({ field, value, onChange, onPick }: { field: BlockField; value: Record<string, unknown>[]; onChange: (v: unknown) => void; onPick: (set: (url: string) => void) => void }) {
  const [open, setOpen] = useState<number | null>(0)
  const set = (i: number, patch: Record<string, unknown>) => onChange(value.map((it, j) => (j === i ? { ...it, ...patch } : it)))
  const swap = (i: number, j: number) => {
    if (j < 0 || j >= value.length) return
    const next = [...value]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
    setOpen(j)
  }
  return (
    <div>
      <p className="mb-1.5 text-[12.5px] font-medium">{field.label}</p>
      <div className="grid gap-1.5">
        {value.map((it, i) => {
          const first = field.item?.[0]
          const name = s(it.title ?? it.heading ?? it.q ?? it.label ?? it.name ?? it.value ?? it.from ?? (first ? it[first.key] : '')) || `Item ${i + 1}`
          return (
            <div key={i} className="rounded-[12px] ring-1 ring-[var(--hair)]">
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button type="button" className="min-w-0 flex-1 truncate text-left text-[12.5px] font-semibold" onClick={() => setOpen(open === i ? null : i)}>
                  {name}
                </button>
                <IconBtn label="Move up" disabled={i === 0} onClick={() => swap(i, i - 1)} icon={<ArrowUp size={12} />} />
                <IconBtn label="Move down" disabled={i === value.length - 1} onClick={() => swap(i, i + 1)} icon={<ArrowDown size={12} />} />
                <IconBtn label="Remove" danger onClick={() => onChange(value.filter((_, j) => j !== i))} icon={<Trash2 size={12} />} />
              </div>
              {open === i && (
                <div className="grid gap-2 border-t border-[var(--hair)] p-2">
                  {(field.item ?? []).map((f) => (
                    f.kind === 'place' ? (
                      <PlaceField key={f.key} field={f} item={it} onPatch={(patch) => set(i, patch)} />
                    ) : (
                      <FieldEditor key={f.key} field={f} value={it[f.key]} onChange={(v) => set(i, { [f.key]: v })} onPick={onPick} />
                    )
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <Button
        variant="plain"
        className="mt-1.5 h-8 px-3 text-[12px]"
        onClick={() => {
          onChange([...value, { ...(field.blank ?? {}) }])
          setOpen(value.length)
        }}
      >
        <Plus size={13} /> Add
      </Button>
    </div>
  )
}

/** SEO: Google result and social card previews, and checks as you write. */
function SeoPanel({ page, setP, blocks, host }: { page: Record<string, Val>; setP: (p: Record<string, Val>) => void; blocks: Block[]; host: string }) {
  const title = s(page.seoTitle) || s(page.title)
  const desc = s(page.metaDescription)
  const slug = s(page.slug) || '/'
  const heroes = blocks.filter((x) => x.type === 'hero' && !x.hidden)
  const images = blocks.flatMap((x) => {
    const out: { alt: string }[] = []
    if ((x.type === 'hero' || x.type === 'imageText') && s(x.data.image)) out.push({ alt: s(x.data.imageAlt) })
    if (x.type === 'image' && s(x.data.image)) out.push({ alt: s(x.data.alt) })
    if (x.type === 'gallery') for (const it of (x.data.items as Record<string, unknown>[]) ?? []) if (s(it.image)) out.push({ alt: s(it.alt) })
    return out
  })
  const words = blocks
    .filter((x) => !x.hidden)
    .map((x) => JSON.stringify(x.data))
    .join(' ')
    .replace(/<[^>]+>|[{}"[\]:,]/g, ' ')
    .split(/\s+/)
    .filter((w) => /[a-z]/i.test(w)).length
  const checks: { ok: boolean; text: string }[] = [
    { ok: title.length >= 30 && title.length <= 60, text: `Title is ${title.length} characters (aim for 30 to 60)` },
    { ok: desc.length >= 50 && desc.length <= 160, text: `Description is ${desc.length} characters (aim for 50 to 160)` },
    { ok: heroes.length === 1 || (!heroes.length && !!title), text: heroes.length > 1 ? `${heroes.length} hero banners: keep one H1 per page` : heroes.length ? 'One H1 from the hero banner' : 'No hero banner: the title is used as the H1' },
    { ok: /^\/[a-z0-9/-]*$/.test(slug), text: 'Address uses lower case letters, numbers and dashes' },
    { ok: images.every((i) => i.alt.trim()), text: images.some((i) => !i.alt.trim()) ? `${images.filter((i) => !i.alt.trim()).length} photo(s) without a description (ALT)` : 'Every photo has a description (ALT)' },
    { ok: words >= 300, text: `About ${words} words (300 or more ranks better)` },
    { ok: blocks.some((x) => x.type === 'faq' && !x.hidden), text: blocks.some((x) => x.type === 'faq') ? 'FAQs added to search results as rich results' : 'Add FAQs to appear as rich results' },
    { ok: s(page.robots) !== 'Noindex', text: s(page.robots) === 'Noindex' ? 'Hidden from search engines (noindex)' : 'Visible to search engines' },
  ]
  const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100)
  const img = s(page.ogImage) || s(heroes[0]?.data.image)
  return (
    <div className="grid gap-3 pt-1">
      <div className="flex items-center gap-2">
        <span className="grid size-11 place-items-center rounded-full text-[14px] font-bold text-white" style={{ background: score >= 80 ? 'var(--sys-green)' : score >= 55 ? 'var(--sys-orange)' : 'var(--sys-red)' }}>
          {score}
        </span>
        <p className="text-[12.5px] text-muted">SEO score while you write. The full check runs again on Review & publish.</p>
      </div>
      <Field label="Search title" hint={`${title.length}/60 · the page title is used when empty`}>
        <Input value={s(page.seoTitle)} placeholder={s(page.title)} onChange={(e) => setP({ seoTitle: e.target.value })} />
      </Field>
      <Field label="Meta description" hint={`${desc.length}/160`}>
        <TextArea rows={3} value={desc} onChange={(e) => setP({ metaDescription: e.target.value })} />
      </Field>
      <div className="rounded-[14px] bg-white p-3 text-[#202124] ring-1 ring-[var(--hair)]">
        <p className="text-[11px] text-[#4d5156]">Google</p>
        <p className="truncate text-[12px] text-[#202124]">{host} › {slug.replace(/^\//, '').replace(/\//g, ' › ') || ''}</p>
        <p className="truncate text-[17px] leading-snug text-[#1a0dab]">{title.length > 60 ? `${title.slice(0, 58)}…` : title || 'Page title'}</p>
        <p className="line-clamp-2 text-[12.5px] text-[#4d5156]">{desc || 'Add a meta description so search engines show your own summary.'}</p>
      </div>
      <div className="overflow-hidden rounded-[14px] bg-white text-[#1c1e21] ring-1 ring-[var(--hair)]">
        {img ? <img src={img} alt="" className="aspect-[1.91/1] w-full object-cover" /> : <div className="grid aspect-[1.91/1] place-items-center bg-[#e4e6eb] text-[12px] text-[#65676b]">Social image: the hero photo is used</div>}
        <div className="bg-[#f0f2f5] px-3 py-2">
          <p className="text-[11px] uppercase text-[#65676b]">{host}</p>
          <p className="truncate text-[13.5px] font-semibold">{title || 'Page title'}</p>
          <p className="truncate text-[12px] text-[#65676b]">{desc}</p>
        </div>
      </div>
      <Field label="Canonical URL" hint="Only if another address is the main one">
        <Input value={s(page.canonical)} onChange={(e) => setP({ canonical: e.target.value })} />
      </Field>
      <Field label="Search engines">
        <SelectInput value={s(page.robots) || 'Index'} onChange={(e) => setP({ robots: e.target.value })}>
          <option value="Index">Show in search results</option>
          <option value="Noindex">Hide from search results</option>
        </SelectInput>
      </Field>
      <ul className="grid gap-1.5">
        {checks.map((c) => (
          <li key={c.text} className="flex items-start gap-1.5 text-[12.5px]">
            {c.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[var(--sys-green)]" /> : <XCircle size={14} className="mt-0.5 shrink-0 text-[var(--sys-orange)]" />}
            {c.text}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The brand's website look, shared by every page of that brand. */
function ThemePanel({ brand, theme, onChange, onPick }: { brand: string; theme: SiteTheme; onChange: (t: SiteTheme) => void; onPick: (set: (url: string) => void) => void }) {
  const set = (patch: Partial<SiteTheme>) => onChange({ ...theme, ...patch })
  const colour = (key: keyof SiteTheme, label: string) => (
    <label className="flex items-center gap-2 text-[12.5px]">
      <input type="color" aria-label={label} value={String(theme[key])} onChange={(e) => set({ [key]: e.target.value })} className="h-8 w-10 rounded-[8px]" />
      {label}
    </label>
  )
  return (
    <div className="grid gap-3 pt-1">
      <p className="text-[12.5px] text-muted">The look of every {isBrand(brand) ? BRAND_LABEL[brand] : brand} page. Saved with the page.</p>
      <Field label="Site name">
        <Input value={theme.siteName} onChange={(e) => set({ siteName: e.target.value })} />
      </Field>
      <ImageField label="Logo" value={theme.logo} onChange={(v) => set({ logo: v })} onPick={onPick} />
      <div className="grid grid-cols-2 gap-2">
        {colour('primary', 'Brand colour')}
        {colour('accent', 'Buttons')}
        {colour('dark', 'Dark sections')}
        {colour('light', 'Light sections')}
        {colour('text', 'Text')}
      </div>
      <Field label="Heading font">
        <SelectInput value={theme.headingFont} onChange={(e) => set({ headingFont: e.target.value })}>
          {FONTS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </SelectInput>
      </Field>
      <Field label="Text font">
        <SelectInput value={theme.bodyFont} onChange={(e) => set({ bodyFont: e.target.value })}>
          {FONTS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </SelectInput>
      </Field>
      <Field label={`Corner rounding: ${theme.radius}px`}>
        <input type="range" min={0} max={28} value={theme.radius} aria-label="Corner rounding" onChange={(e) => set({ radius: Number(e.target.value) })} />
      </Field>
      <Button variant="plain" className="h-8 w-fit px-3 text-[12px]" onClick={() => onChange({ ...THEME_DEFAULTS[brand] })}>
        Back to the default look
      </Button>
    </div>
  )
}

function StarterSheet({ onClose, onPick }: { onClose: () => void; onPick: (id: string) => void }) {
  return (
    <Sheet open onClose={onClose} title="Start from a template" sub="You can change every section afterwards" width={520} footer={<Button variant="plain" className="ml-auto" onClick={onClose}>Close</Button>}>
      <div className="grid gap-2">
        {STARTERS.map((st) => (
          <button key={st.id} type="button" onClick={() => onPick(st.id)} className="rounded-[16px] bg-[var(--tint-1)] p-3.5 text-left ring-1 ring-[var(--hair)] hover:bg-[var(--tint-2)]">
            <span className="block text-[14px] font-semibold">{st.name}</span>
            <span className="block text-[12.5px] text-muted">{st.description}</span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}

/** Choose a photo from the brand's media library. */
function MediaPicker({ brand, onClose, onPick }: { brand: string; onClose: () => void; onPick: (url: string) => void }) {
  const [files, setFiles] = useState<MediaFile[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!isBrand(brand)) return
    listMedia(brand)
      .then(setFiles)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'The media library couldn’t be loaded'))
  }, [brand])
  const images = (files ?? []).filter((f) => f.mime.startsWith('image/'))
  return (
    <Sheet open onClose={onClose} title="Choose a photo" sub={isBrand(brand) ? `${BRAND_LABEL[brand]} media library` : undefined} width={640} footer={<Button variant="plain" className="ml-auto" onClick={onClose}>Close</Button>}>
      {error && <p className="text-[13px] text-[var(--sys-red)]">{error}</p>}
      {!files && !error && <p className="text-[13px] text-muted">Loading…</p>}
      {files && !images.length && <p className="text-[13px] text-muted">No photos yet. Upload them under WebCMS → Media Library.</p>}
      <div className="grid grid-cols-3 gap-2">
        {images.map((f) => (
          <button key={f.id} type="button" onClick={() => isBrand(brand) && onPick(`${window.location.origin}${mediaUrl(brand, f.id)}`)} className="overflow-hidden rounded-[12px] ring-1 ring-[var(--hair)] hover:ring-2 hover:ring-[var(--sys-blue)]">
            <img src={isBrand(brand) ? mediaUrl(brand, f.id) : ''} alt={f.alt || f.name} className="aspect-square w-full object-cover" />
            <span className="block truncate px-2 py-1 text-[11px]">{f.name}</span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
