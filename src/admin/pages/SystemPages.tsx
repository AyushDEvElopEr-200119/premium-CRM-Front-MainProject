import { useEffect, useMemo, useRef, useState, Fragment } from 'react'
import { CheckCircle2, Clock, Copy, Download, EyeOff, FileText, Globe, ImagePlus, KeyRound, Lock, LogOut, Mail, Newspaper, Plus, RefreshCw, ShieldCheck, Trash2, Upload, UserRound, Users } from 'lucide-react'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { useAdmin } from '../store'
import type { FleetTypeStatus, ServiceTier, Val, VehicleClass } from '../types'
import { applyRole, catalogToMap } from '../officeApi'
import ReauthSheet, { type ReauthRequest } from '../ReauthSheet'
import { endMySession, mySessions, type Session } from '../governanceApi'
import { ACCESS, CAPS, accessSet, allRoles, customPermissions, formatAccess, menuTree, permissionIds, permissionTargets, roleNote, roleStyle, slug, type Cap } from '../permissions'
import { createFleetType, setFleetTypeStatus, updateFleetType } from '../fleetApi'
import { useFleetBrand } from '../brandChoice'
import { tierBrandName } from '../fleetBrand'
import { Button, Chip, Confirm, Empty, Field, Group, Initials, Input, Row, RowIcon, SaveBar, SearchBox, SelectInput, Sheet, fmtDate, fmtTime, rowInputCls } from '../ui'
import { FleetImport } from './FleetImport'
import { cn } from '../../components/ui'

// Smaller admin screens: Fleet Type, Sitemap, Media Library, Roles & Permissions, Profile.

const ORIGINAL_TYPES = new Set(['saloon', 'executive', 'mpv', 'luxury', 'minibus'])

function fleetTypeId(name: string, taken: Set<string>) {
  const base = slug(name) || 'fleet'
  let id = base
  let n = 2
  while (taken.has(id)) {
    id = `${base}-${n}`
    n += 1
  }
  return id
}

function blankFleetType(classes: VehicleClass[]): VehicleClass {
  const sample = classes.find((c) => c.id === 'saloon') ?? classes[0]
  return {
    id: '',
    name: '',
    example: '',
    passengers: 3,
    luggage: 2,
    baseFare: sample?.baseFare ?? 25,
    perMile: sample?.perMile ?? 2.6,
    hourly: sample?.hourly ?? 55,
    minFare: sample?.minFare ?? 45,
    serviceTier: 'TRANSFER',
    status: 'ACTIVE',
  }
}

/** Fleets → Fleet Type: name, service tier, example vehicles, passengers and luggage. */
export function FleetTypePage({ go }: { go: (id: string) => void }) {
  const { data, actions, session } = useAdmin()
  const fleet = useFleetBrand()
  // Fleet types of the header brand; All Brands shows every brand this person may use
  const fleetTypes = (session?.apiId ? data.classes.filter((c) => c.apiId) : data.classes).filter((c) => fleet.visible(c.serviceTier ?? 'TRANSFER'))
  const [edit, setEdit] = useState<{ c: VehicleClass; open: boolean; mode: 'add' | 'edit' } | null>(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const [remove, setRemove] = useState<VehicleClass | null>(null)
  const [importer, setImporter] = useState(false)
  const count = (c: VehicleClass) => (typeof c.vehicleCount === 'number' ? c.vehicleCount : data.vehicles.filter((v) => v.classId === c.id).length)
  const tier = (c: VehicleClass) => c.serviceTier ?? 'TRANSFER'
  const tierName = (value: string) => tierBrandName(value)
  const close = () => setEdit((e) => (e ? { ...e, open: false } : e))

  async function save() {
    if (!edit || saving) return
    const name = edit.c.name.trim()
    const example = edit.c.example.trim()
    const passengers = Number(edit.c.passengers)
    const luggage = Number(edit.c.luggage)
    if (name.length < 2 || name.length > 80) return setErr('Name needs 2 to 80 characters.')
    if (data.classes.some((c) => c.id !== edit.c.id && (c.serviceTier ?? 'TRANSFER') === (edit.c.serviceTier ?? 'TRANSFER') && c.name.trim().toLowerCase() === name.toLowerCase())) return setErr('This brand already has a fleet type with that name.')
    if (example.length < 2 || example.length > 160) return setErr('Example vehicles need 2 to 160 characters.')
    if (!Number.isInteger(passengers) || passengers < 1 || passengers > 60) return setErr('Passengers must be from 1 to 60.')
    if (!Number.isInteger(luggage) || luggage < 0 || luggage > 60) return setErr('Luggage must be from 0 to 60.')
    const next = { ...edit.c, name, example, passengers, luggage, serviceTier: edit.c.serviceTier ?? 'TRANSFER', status: edit.c.status ?? 'ACTIVE' }
    if (!session?.apiId) {
      if (edit.mode === 'add') {
        next.id = fleetTypeId(name, new Set(data.classes.map((c) => c.id)))
        actions.savePricing([...data.classes, next], data.airports)
      } else {
        actions.savePricing(data.classes.map((c) => (c.id === edit.c.id ? next : c)), data.airports)
      }
      setEdit({ ...edit, c: next, open: false })
      return
    }
    if (edit.mode === 'edit' && !edit.c.apiId) return setErr('This fleet type isn’t on the server yet.')
    const body = { name, serviceTier: next.serviceTier ?? 'TRANSFER', exampleVehicles: example, passengers, luggage }
    setSaving(true)
    try {
      const saved = edit.mode === 'add' ? await createFleetType(body) : await updateFleetType(edit.c.apiId as string, body)
      if (!saved?.id) throw new Error('The server did not return the fleet type')
      if (saved.status !== next.status) await setFleetTypeStatus(saved.id, next.status ?? 'ACTIVE')
      await actions.reloadFleet()
      setEdit({ ...edit, c: next, open: false })
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Couldn’t save that fleet type')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Reveal>
      <Widget
        title="Fleet types"
        caption={fleet.fixed ? `${tierBrandName(fleet.fixed)} fleet types: name, example vehicles, passengers and luggage` : 'Fleet types of each brand: name, example vehicles, passengers and luggage'}
        right={
          <span className="flex gap-2">
            <Button variant="plain" onClick={() => setImporter(true)} aria-label="Import CSV"><Upload size={15} /> Import</Button>
            <Button onClick={() => { setErr(''); setEdit({ c: { ...blankFleetType(fleetTypes), serviceTier: fleet.fixed ?? fleet.tiers[0] ?? 'TRANSFER' }, open: true, mode: 'add' }) }}><Plus size={15} /> Add fleet type</Button>
            <Button variant="plain" onClick={() => go('fleets/price')}>Edit prices</Button>
          </span>
        }
      >
        {fleetTypes.length === 0 && <Empty>{fleet.fixed ? `No fleet types for ${tierBrandName(fleet.fixed)} yet.` : 'No fleet types yet.'}</Empty>}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3">
          {fleetTypes.map((c) => (
            <button key={c.id} type="button" onClick={() => { setErr(''); setEdit({ c: { ...c, serviceTier: c.serviceTier ?? 'TRANSFER', status: c.status ?? 'ACTIVE' }, open: true, mode: 'edit' }) }} className="hover-lift flex flex-col rounded-[20px] bg-[var(--tint-1)] p-4 text-left hover:bg-[var(--tint-2)]">
              <span className="text-[15px] font-semibold">{c.name}</span>
              <span className="text-[12px] text-muted">{c.example}</span>
              <span className="mt-2 text-[12px] text-muted">{tierName(tier(c))} · {c.status === 'INACTIVE' ? 'Inactive' : 'Active'}</span>
              <span className="mt-4 grid grid-cols-3 gap-2 text-[12px]">
                <span><span className="block text-[18px] font-semibold tabular-nums">{c.passengers}</span><span className="text-muted">Passengers</span></span>
                <span><span className="block text-[18px] font-semibold tabular-nums">{c.luggage}</span><span className="text-muted">Bags</span></span>
                <span><span className="block text-[18px] font-semibold tabular-nums">{count(c)}</span><span className="text-muted">Vehicles</span></span>
              </span>
            </button>
          ))}
        </div>
      </Widget>
      <FleetImport kind="types" open={importer} onClose={() => setImporter(false)} />
      <Sheet
        open={!!edit?.open}
        onClose={close}
        title={edit?.mode === 'add' ? 'Add fleet type' : `Edit ${edit?.c.name ?? ''}`}
        sub={edit ? `${tierBrandName(edit.c.serviceTier ?? 'TRANSFER')} · name, example vehicles, passengers and luggage` : ''}
        onSubmit={save}
        footer={
          <>
            {edit?.mode === 'edit' && edit.c.apiId && edit.c.status !== 'INACTIVE' && (
              <Button variant="danger" onClick={() => setRemove(edit.c)}>Make inactive</Button>
            )}
            {edit?.mode === 'edit' && !edit.c.apiId && !ORIGINAL_TYPES.has(edit.c.id) && count(edit.c) === 0 && (
              <Button variant="danger" onClick={() => setRemove(edit.c)}>Delete</Button>
            )}
            <Button variant="plain" className="ml-auto" onClick={close}>Cancel</Button>
            <Button type="submit" disabled={saving}>{edit?.mode === 'add' ? 'Add fleet type' : 'Save'}</Button>
          </>
        }
      >
        {edit && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name" className="col-span-2"><Input value={edit.c.name} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, name: e.target.value } })} /></Field>
            {fleet.all && (
              <Field label="Brand" className="col-span-2">
                <SelectInput value={edit.c.serviceTier ?? 'TRANSFER'} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, serviceTier: e.target.value as ServiceTier } })}>
                  {fleet.tiers.map((t) => (
                    <option key={t} value={t}>{tierBrandName(t)}</option>
                  ))}
                </SelectInput>
              </Field>
            )}
            <Field label="Example vehicles" className="col-span-2"><Input value={edit.c.example} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, example: e.target.value } })} /></Field>
            <Field label="Passengers"><Input type="number" min={1} max={60} value={edit.c.passengers} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, passengers: Number(e.target.value) } })} /></Field>
            <Field label="Luggage"><Input type="number" min={0} max={60} value={edit.c.luggage} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, luggage: Number(e.target.value) } })} /></Field>
            <Field label="Status" className="col-span-2">
              <SelectInput value={edit.c.status ?? 'ACTIVE'} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, status: e.target.value as FleetTypeStatus } })}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </SelectInput>
            </Field>
            {err && <p className="col-span-2 text-[12px] text-[var(--sys-red)]">{err}</p>}
          </div>
        )}
      </Sheet>
      <Confirm
        open={!!remove}
        onClose={() => setRemove(null)}
        title={remove?.apiId ? `Make ${remove.name} inactive?` : `Delete ${remove?.name ?? 'this fleet type'}?`}
        body={remove?.apiId ? 'It stays in the list and can be made active again.' : 'It is removed from the fleet list. Existing journeys keep the type they already use.'}
        confirmLabel={remove?.apiId ? 'Make inactive' : 'Delete'}
        danger
        onConfirm={() => {
          if (!remove) return
          if (remove.apiId) {
            const id = remove.apiId
            void setFleetTypeStatus(id, 'INACTIVE')
              .then(() => actions.reloadFleet())
              .then(() => setEdit(null))
              .catch((error: unknown) => setErr(error instanceof Error ? error.message : 'Couldn’t update that fleet type'))
            return
          }
          actions.savePricing(data.classes.filter((c) => c.id !== remove.id), data.airports)
          setEdit(null)
        }}
      />
    </Reveal>
  )
}

/** WebCMS → Sitemap: built from published pages and blog posts. */
export function SitemapPage() {
  const { data, actions } = useAdmin()
  const base = 'https://www.premiumtransfer.co.uk'
  const pages = (data.records.cmsPages ?? []).filter((p) => p.status === 'Published').map((p) => ({ loc: String(p.slug), kind: 'Page', updated: String(p.updatedAt).slice(0, 10), priority: p.slug === '/' ? '1.0' : p.template === 'Airport' ? '0.9' : '0.7' }))
  const posts = (data.records.blogs ?? []).filter((p) => p.status === 'Published').map((p) => ({ loc: String(p.slug), kind: 'Blog', updated: String(p.publishedAt), priority: '0.5' }))
  const urls = [...pages, ...posts]
  const drafts = (data.records.cmsPages ?? []).length + (data.records.blogs ?? []).length - urls.length
  const last = String(data.forms.sitemap?.lastGenerated ?? '')
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${base}${u.loc}</loc><lastmod>${u.updated}</lastmod><priority>${u.priority}</priority></url>`).join('\n')}\n</urlset>\n`

  const download = () => {
    const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'sitemap.xml'
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
      <Reveal className="flex flex-col gap-6">
        <Group title="Overview" footer="Drafts are left out. Search engines read the file at /sitemap.xml.">
          <Row label="URLs" icon={<RowIcon icon={Globe} color="var(--sys-blue)" />} value={<span className="font-semibold tabular-nums text-ink">{urls.length}</span>} />
          <Row label="Pages" icon={<RowIcon icon={FileText} color="var(--sys-indigo)" />} value={<span className="tabular-nums">{pages.length}</span>} />
          <Row label="Blog posts" icon={<RowIcon icon={Newspaper} color="var(--sys-purple)" />} value={<span className="tabular-nums">{posts.length}</span>} />
          <Row label="Drafts skipped" icon={<RowIcon icon={EyeOff} color="var(--sys-gray)" />} value={<span className="tabular-nums">{drafts}</span>} />
          <Row label="Last generated" icon={<RowIcon icon={Clock} color="var(--sys-orange)" />} value={last ? `${fmtDate(last)}, ${fmtTime(last)}` : 'Never'} />
        </Group>
        <Group>
          <Row label="Regenerate sitemap" hint="Rebuild from what’s published now" icon={<RowIcon icon={RefreshCw} color="var(--sys-green)" />} onClick={() => actions.saveForm('sitemap', { lastGenerated: new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) }, 'Sitemap regenerated')} />
          <Row label="Download sitemap.xml" hint={`${(xml.length / 1024).toFixed(1)} KB`} icon={<RowIcon icon={Download} color="var(--sys-blue)" />} onClick={download} />
        </Group>
      </Reveal>
      <Reveal delay={0.05}>
        <Group title={`${urls.length} URLs`} footer="Priority tells search engines which pages matter most, from 0.1 to 1.0.">
          {urls.map((u) => (
            <Row
              key={u.loc}
              icon={<RowIcon icon={u.kind === 'Page' ? FileText : Newspaper} color={u.kind === 'Page' ? 'var(--sys-indigo)' : 'var(--sys-purple)'} />}
              label={<span className="block truncate font-mono text-[12.5px]"><span className="text-muted">{base.replace('https://', '')}</span>{u.loc}</span>}
              hint={`${u.kind} · ${u.updated ? `modified ${fmtDate(u.updated)}` : 'no date'}`}
              value={
                <span className="flex items-center gap-2 text-[12px] tabular-nums" title={`Priority ${u.priority}`}>
                  <span className="relative hidden h-1.5 w-12 overflow-hidden rounded-full bg-[var(--tint-2)] sm:block">
                    <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--sys-blue)]" style={{ width: `${Number(u.priority) * 100}%` }} />
                  </span>
                  {u.priority}
                </span>
              }
            />
          ))}
        </Group>
      </Reveal>
    </div>
  )
}

const MAX_BYTES = 300 * 1024

/** WebCMS → Media Library: a Photos-style grid. Files are kept in this browser, so uploads are capped at 300 KB. */
export function MediaPage() {
  const { data, actions, notify, storageFull } = useAdmin()
  const input = useRef<HTMLInputElement>(null)
  const [del, setDel] = useState<number | null>(null)
  const [over, setOver] = useState(false)
  const media = (data.records.media ?? []).slice().sort((a, b) => b.id - a.id)
  const total = media.reduce((t, m) => t + Number(m.size), 0)

  function upload(files: FileList | null) {
    for (const f of Array.from(files ?? [])) {
      if (!f.type.startsWith('image/')) {
        notify(`${f.name} isn’t an image`)
        continue
      }
      if (f.size > MAX_BYTES) {
        notify(`${f.name} is over 300 KB — compress it first`)
        continue
      }
      const reader = new FileReader()
      reader.onload = () => actions.saveRecord('media', { id: 0, name: f.name, size: f.size, type: f.type, url: String(reader.result), uploadedAt: new Date().toISOString() }, `${f.name} uploaded`)
      reader.readAsDataURL(f)
    }
  }

  return (
    <Reveal>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
      <div className="mb-3 flex items-end gap-3 px-1">
        <div>
          <p className="text-[20px] font-semibold tracking-[-0.02em]">{media.length} {media.length === 1 ? 'Item' : 'Items'}</p>
          <p className="text-[12px] text-muted">{Math.round(total / 1024)} KB used · images up to 300 KB each</p>
        </div>
        <Button className="ml-auto" onClick={() => input.current?.click()}><ImagePlus size={15} /> Upload</Button>
      </div>
      {storageFull && <p className="mb-3 rounded-[14px] bg-[color-mix(in_srgb,var(--sys-red)_12%,transparent)] p-3 text-[12.5px] text-[var(--sys-red)]">Browser storage is full — recent changes may not survive a reload. Delete some files.</p>}
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files) }}
        className={cn('glass grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-1.5 rounded-[24px] p-1.5 transition-shadow', over && 'ring-2 ring-[var(--sys-blue)]')}
      >
        {media.map((m) => (
          <figure key={m.id} className="group relative aspect-square overflow-hidden rounded-[16px] bg-[var(--tint-2)]">
            <img src={String(m.url)} alt={String(m.name)} className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2.5 pb-2 pt-8 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
              <span className="block truncate text-[12px] font-semibold">{String(m.name)}</span>
              <span className="block text-[11px] text-white/75">{Math.round(Number(m.size) / 1024)} KB</span>
            </figcaption>
            <span className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
              <button type="button" aria-label="Copy URL" onClick={() => navigator.clipboard?.writeText(String(m.url)).then(() => notify('Image URL copied'), () => notify('Copy failed'))} className="grid size-7 place-items-center rounded-full bg-black/45 text-white backdrop-blur-md transition-transform active:scale-90"><Copy size={13} /></button>
              <button type="button" aria-label="Delete" onClick={() => setDel(m.id)} className="grid size-7 place-items-center rounded-full bg-black/45 text-white backdrop-blur-md transition-transform hover:bg-[var(--sys-red)] active:scale-90"><Trash2 size={13} /></button>
            </span>
          </figure>
        ))}
        <button type="button" onClick={() => input.current?.click()} className={cn('grid place-items-center rounded-[16px] border-[1.5px] border-dashed border-[var(--tint-3)] text-[12px] font-medium text-muted transition-colors hover:border-[var(--sys-blue)] hover:text-[var(--sys-blue)]', media.length ? 'aspect-square' : 'col-span-full h-64')}>
          <span className="flex flex-col items-center gap-2 px-4 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-[var(--tint-2)]"><ImagePlus size={20} /></span>
            {media.length ? 'Drop images or click' : <><span className="text-[15px] font-semibold text-ink">No photos yet</span>Drop logos, vehicle photos or blog images here, or click to upload</>}
          </span>
        </button>
      </div>
      <Confirm open={del !== null} onClose={() => setDel(null)} title="Delete this file?" body="Pages using it will show a broken image." confirmLabel="Delete" danger onConfirm={() => del !== null && actions.deleteRecord('media', del)} />
    </Reveal>
  )
}

const levelColor: Record<string, string> = { None: 'var(--sys-gray)', View: 'var(--sys-blue)', Edit: 'var(--sys-orange)', Delete: 'var(--sys-red)', Full: 'var(--sys-green)' }
const levelNote: Record<string, string> = { None: 'Hidden from the menu', View: 'Can look', Edit: 'Can add and change', Delete: 'Can remove', Full: 'Can configure' }
const cleanName = (value: string) => value.replace(/[|\n\t]/g, ' ').replace(/\s+/g, ' ').trim()
const stable = (map: Record<string, Val>) => JSON.stringify(Object.keys(map).sort().map((key) => [key, map[key]]))

function grantsFor(map: Record<string, Val>, roleName: string) {
  const seen = new Set<string>()
  const grants: { target: string; levels: Cap[] }[] = []
  for (const target of permissionIds(map)) {
    if (seen.has(target)) continue
    seen.add(target)
    grants.push({ target, levels: accessSet(map, roleName, target) })
  }
  return grants
}

function LevelControl({ role, id, value, locked, readOnly, onChange }: { role: string; id: string; value: Cap[]; locked: boolean; readOnly?: boolean; onChange: (levels: Cap[]) => void }) {
  const selected = locked ? [...CAPS] : value
  function toggle(level: (typeof ACCESS)[number]) {
    if (readOnly || locked) return
    if (level === 'None') onChange([])
    else onChange(selected.includes(level) ? selected.filter((item) => item !== level) : [...selected, level])
  }
  return (
    <div role="group" aria-label={`${role} — ${id}`} className={cn('flex w-max items-center rounded-full bg-[var(--tint-2)] p-0.5', (readOnly || locked) && 'pointer-events-none opacity-80')}>
      {locked && <Lock size={12} className="ml-1.5 text-muted" />}
      {ACCESS.map((level) => {
        const on = level === 'None' ? selected.length === 0 : selected.includes(level)
        return (
          <button
            key={level}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(level)}
            className={cn('h-7 rounded-full px-2.5 text-[12px] font-medium transition-colors', on ? 'bg-[var(--thumb)] text-ink shadow-[var(--thumb-shadow)]' : 'text-muted hover:text-ink')}
          >
            {level}
          </button>
        )
      })}
    </div>
  )
}

/** Administration → Roles & Permissions: add roles, then set each menu and submenu. */
export function RolesPage({ go }: { go: (id: string) => void }) {
  const { office, officeReady, officeError, actions } = useAdmin()
  if (!officeReady) return <p className="px-1 text-[13px] text-muted">Loading roles…</p>
  if (!office) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-[13px] text-[var(--sys-red)]">{officeError ?? 'Roles couldn’t be loaded.'}</p>
        <Button variant="plain" onClick={() => void actions.reloadOffice()}>Try again</Button>
      </div>
    )
  }
  return <RolesEditor go={go} />
}

function RolesEditor({ go }: { go: (id: string) => void }) {
  const { data, office, actions } = useAdmin()
  const catalog = office!
  const stored = data.forms.roles ?? {}
  const [draft, setDraft] = useState<Record<string, Val>>(stored)
  const [role, setRole] = useState('Dispatcher')
  const [query, setQuery] = useState('')
  const [sheet, setSheet] = useState<'role' | 'permission' | null>(null)
  const [roleForm, setRoleForm] = useState({ name: '', note: '', copyFrom: 'Viewer' })
  const [permName, setPermName] = useState('')
  const [formError, setFormError] = useState('')
  const [pageError, setPageError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [removeRole, setRemoveRole] = useState<string | null>(null)
  const [reauth, setReauth] = useState<ReauthRequest | null>(null)
  const [removePerm, setRemovePerm] = useState<{ id: string; label: string } | null>(null)
  const roles = allRoles(draft)
  const tree = useMemo(() => menuTree(), [])
  const extras = customPermissions(draft)
  const locked = role === 'Super admin'
  const readOnly = !catalog.manage
  const people = (name: string) => catalog.roles.find((item) => item.name === name)?.people ?? 0
  const style = roleStyle(role)
  const q = query.trim().toLowerCase()
  const summary = ACCESS.map((level) => [level, permissionTargets(draft).filter((item) => { const selected = accessSet(draft, role, item.id); return level === 'None' ? selected.length === 0 : selected.includes(level) }).length] as const).filter(([, count]) => count)
  const dirty = stable(draft) !== stable(stored)
  const visible = useMemo(
    () =>
      tree
        .map((section) => ({
          ...section,
          items: section.items
            .map((item) => {
              const children = item.children?.filter((child) => !q || child.label.toLowerCase().includes(q) || item.label.toLowerCase().includes(q))
              const self = !q || item.label.toLowerCase().includes(q) || !!children?.length
              return self ? { ...item, children } : null
            })
            .filter((item): item is NonNullable<typeof item> => !!item),
        }))
        .filter((section) => section.items.length),
    [q, tree],
  )
  const shownExtras = extras.filter((item) => !q || item.label.toLowerCase().includes(q))

  function setAccess(id: string, levels: Cap[], children: string[] = []) {
    const stored = formatAccess(levels)
    setDraft((current) => {
      const next = { ...current, [`${role}|${id}`]: stored }
      for (const child of children) next[`${role}|${child}`] = stored
      return next
    })
  }

  async function addRole() {
    const name = cleanName(roleForm.name)
    if (name.length < 2) return setFormError('Enter a role name.')
    if (roles.some((item) => item.toLowerCase() === name.toLowerCase())) return setFormError('A role already uses that name.')
    const note = cleanName(roleForm.note).slice(0, 160)
    setBusy(true)
    try {
      const saved = await actions.createOfficeRole({
        name,
        description: note,
        grants: roleForm.copyFrom ? grantsFor(draft, roleForm.copyFrom) : grantsFor(draft, role).map((grant) => ({ ...grant, levels: [] })),
        permissions: extras.map((item) => ({ key: item.id, label: item.label })),
      })
      const created = saved.roles.find((item) => item.name.toLowerCase() === name.toLowerCase())
      if (created) {
        setDraft((current) => applyRole(current, created))
        setRole(created.name)
      }
      setSheet(null)
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Couldn’t add that role.')
    } finally {
      setBusy(false)
    }
  }

  function addPermission() {
    const label = cleanName(permName)
    if (label.length < 2) return setFormError('Enter a permission name.')
    if (extras.some((item) => item.label.toLowerCase() === label.toLowerCase())) return setFormError('That permission already exists.')
    let id = `x:${slug(label) || 'permission'}`
    const taken = new Set(extras.map((item) => item.id))
    let n = 2
    while (taken.has(id)) id = `x:${slug(label) || 'permission'}-${n++}`
    const lines = [...extras.map((item) => `${item.id}\t${item.label}`), `${id}\t${label}`]
    const next: Record<string, Val> = { ...draft, __permissions: lines.join('\n') }
    for (const name of roles) next[`${name}|${id}`] = formatAccess(name === role && name !== 'Super admin' ? ['View'] : [])
    setDraft(next)
    setSheet(null)
  }

  /** Deleting a role is privileged: password re-confirmation and a reason (Part 38.14). */
  function deleteRole(name: string) {
    if (name === 'Super admin') return
    const id = catalog.roles.find((item) => item.name === name)?.id
    setRemoveRole(null)
    if (!id || people(name) > 0) return
    setReauth({
      title: `Delete role: ${name}`,
      impact: ['The role and its menu access are removed.', 'Nobody holds this role, so no one loses access.'],
      context: [{ label: 'Role', value: name }],
      confirmLabel: 'Delete role',
      danger: true,
      run: async (reason, token) => {
        setBusy(true)
        try {
          const next = await actions.deleteOfficeRole(id, { token, reason })
          setDraft(catalogToMap(next))
          const names = next.roles.map((item) => item.name)
          setRole((current) => current === name ? (names.find((item) => item !== 'Super admin') ?? 'Super admin') : current)
        } finally {
          setBusy(false)
        }
      },
    })
  }

  /** Changing what roles may do is privileged: password re-confirmation and a reason (Part 38.14, 38.17). */
  function save() {
    setPageError('')
    const changed = catalog.roles.filter((item) => item.id && !item.locked && JSON.stringify(grantsFor(draft, item.name)) !== JSON.stringify(grantsFor(stored, item.name))).map((item) => item.name)
    setReauth({
      title: 'Save role permissions',
      impact: [
        changed.length ? `Menu and API access changes for: ${changed.join(', ')}.` : 'Role descriptions or custom permissions change.',
        'People with these roles get the new access on their next request.',
        'Before and after are kept in the audit log.',
      ],
      confirmLabel: 'Save permissions',
      run: async (reason, token) => {
        setSaving(true)
        try {
          const map = await actions.saveOfficeAccess(
            {
              permissions: extras.map((item) => ({ key: item.id, label: item.label })),
              roles: catalog.roles.filter((item) => item.id && !item.locked).map((item) => ({
                id: item.id,
                description: cleanName(String(draft[`__note:${item.name}`] ?? item.description ?? '')).slice(0, 160),
                grants: grantsFor(draft, item.name),
              })),
            },
            { token, reason },
          )
          setDraft(map)
        } finally {
          setSaving(false)
        }
      },
    })
  }

  function deletePermission(id: string) {
    setDraft((current) => {
      const next: Record<string, Val> = {}
      for (const [key, value] of Object.entries(current)) {
        if (key.endsWith(`|${id}`)) continue
        next[key] = value
      }
      next.__permissions = customPermissions(current)
        .filter((item) => item.id !== id)
        .map((item) => `${item.id}\t${item.label}`)
        .join('\n')
      return next
    })
    setRemovePerm(null)
  }

  return (
    <div className="flex flex-col gap-6">
      {pageError && <p className="text-[13px] text-[var(--sys-red)]">{pageError}</p>}
      <Reveal>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="radiogroup" aria-label="Role">
          {roles.map((name) => {
            const item = roleStyle(name)
            const on = name === role
            const protectedRole = name === 'Super admin'
            return (
              <div key={name} className="relative">
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setRole(name)}
                  className={cn('glass flex w-full flex-col items-start gap-3 rounded-[22px] p-4 text-left transition-[transform,box-shadow] duration-200 active:scale-[0.98]', on && 'ring-2 ring-[var(--sys-blue)]')}
                >
                  <RowIcon icon={item.icon} color={item.color} size={36} />
                  <span>
                    <span className="block text-[15px] font-semibold tracking-[-0.015em]">{name}</span>
                    <span className="block text-[12px] text-muted">{people(name)} {people(name) === 1 ? 'person' : 'people'}</span>
                  </span>
                  {on && <CheckCircle2 size={18} className="absolute right-3.5 top-3.5 text-[var(--sys-blue)]" />}
                </button>
                {!protectedRole && !readOnly && (
                  <button type="button" aria-label={`Delete ${name}`} onClick={() => setRemoveRole(name)} className="absolute bottom-3 right-3 grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            )
          })}
          {!readOnly && <button type="button" onClick={() => { setRoleForm({ name: '', note: '', copyFrom: 'Viewer' }); setFormError(''); setSheet('role') }} className="glass flex flex-col items-start gap-3 rounded-[22px] p-4 text-left transition-transform duration-200 active:scale-[0.98]">
            <span className="grid size-9 place-items-center rounded-[12px] bg-[color-mix(in_srgb,var(--sys-blue)_12%,transparent)] text-[var(--sys-blue)]"><Plus size={18} /></span>
            <span>
              <span className="block text-[15px] font-semibold tracking-[-0.015em]">Add role</span>
              <span className="block text-[12px] text-muted">New set of permissions</span>
            </span>
          </button>}
        </div>
      </Reveal>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <Reveal className="flex flex-col gap-6">
          <Group>
            <div className="flex flex-col items-center px-5 pb-5 pt-6 text-center">
              <RowIcon icon={style.icon} color={style.color} size={64} />
              <p className="mt-3 text-[20px] font-semibold tracking-[-0.02em]">{role}</p>
              <p className="mt-0.5 text-[12.5px] text-muted">{roleNote(draft, role)}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {summary.map(([level, count]) => (
                  <Chip key={level} color={levelColor[level]}>{count} {level}</Chip>
                ))}
              </div>
            </div>
            <Row label="Description" htmlFor="role-note">
              <input id="role-note" className={rowInputCls} value={String(draft[`__note:${role}`] ?? roleNote(draft, role))} onChange={(e) => setDraft({ ...draft, [`__note:${role}`]: e.target.value.replace(/[|\n\t]/g, '') })} disabled={locked || readOnly} />
            </Row>
            <Row label="Manage people" hint={`${people(role)} with this role`} icon={<RowIcon icon={Users} color="var(--sys-purple)" />} onClick={() => go('admin-users')} />
            {locked ? (
              <Row label="Delete role" hint="Super admin can’t be deleted" icon={<RowIcon icon={Lock} color="var(--sys-gray)" />} chevron={false} />
            ) : !readOnly ? (
              <Row label="Delete role" danger icon={<RowIcon icon={Trash2} color="var(--sys-red)" />} onClick={() => setRemoveRole(role)} />
            ) : null}
          </Group>
          <Group title="Access levels">
            {ACCESS.map((level) => (
              <Row key={level} label={level} hint={levelNote[level]} icon={<span className="grid size-[30px] place-items-center"><span className="size-2.5 rounded-full" style={{ background: levelColor[level] }} /></span>} />
            ))}
          </Group>
        </Reveal>

        <Reveal delay={0.05} className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox value={query} onChange={setQuery} placeholder="Search menus and permissions" className="min-w-[220px] flex-1" />
            {!readOnly && <Button variant="plain" onClick={() => { setPermName(''); setFormError(''); setSheet('permission') }}><Plus size={15} /> Add permission</Button>}
          </div>

          <Group title="Extra permissions" footer="For access that is not a menu, such as refunds or exports.">
            {shownExtras.length ? shownExtras.map((item) => (
              <Row key={item.id} label={item.label} hint="Custom permission" wide wrap>
                <span className="flex items-center gap-2">
                  <LevelControl role={role} id={item.id} value={accessSet(draft, role, item.id)} locked={locked} readOnly={readOnly} onChange={(levels) => setAccess(item.id, levels)} />
                  {!readOnly && <button type="button" aria-label={`Delete ${item.label}`} onClick={() => setRemovePerm(item)} className="grid size-7 shrink-0 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]"><Trash2 size={14} /></button>}
                </span>
              </Row>
            )) : <p className="px-4 py-5 text-[13px] text-muted">{q ? 'Nothing matches.' : 'No extra permissions yet.'}</p>}
          </Group>

          {visible.map((section) => (
            <Group key={section.section} title={section.section} footer={section.section === visible[visible.length - 1]?.section ? (locked ? 'Super admin always has every option and can’t be limited.' : 'Choose any combination. None clears the others and hides that menu. Changing a menu sets every submenu.') : undefined}>
              {section.items.map((item) => {
                const children = item.children ?? []
                const childLevels = children.map((child) => formatAccess(accessSet(draft, role, child.id)))
                const mixed = new Set(childLevels).size > 1
                return (
                  <Fragment key={item.id}>
                    <Row label={item.label} hint={children.length ? (mixed ? 'Submenus differ. Changing this sets them all.' : `Sets all ${children.length} submenus`) : undefined} wide wrap>
                      <LevelControl role={role} id={item.id} value={accessSet(draft, role, item.id)} locked={locked} readOnly={readOnly} onChange={(levels) => setAccess(item.id, levels, children.map((child) => child.id))} />
                    </Row>
                    {children.map((child) => (
                      <Row key={child.id} label={<span className="pl-4 text-[13px]">↳ {child.label}</span>} hint="Submenu" wide wrap>
                        <LevelControl role={role} id={child.id} value={accessSet(draft, role, child.id)} locked={locked} readOnly={readOnly} onChange={(levels) => setAccess(child.id, levels)} />
                      </Row>
                    ))}
                  </Fragment>
                )
              })}
            </Group>
          ))}
          {!visible.length && !shownExtras.length && <p className="px-4 text-[13px] text-muted">Nothing matches “{query}”.</p>}
        </Reveal>
      </div>

      <Sheet
        open={sheet === 'role'}
        onClose={() => setSheet(null)}
        title="Add role"
        sub="Starts with no access, or a copy of an existing role. Change any menu after that."
        onSubmit={(e) => { e.preventDefault(); void addRole() }}
        footer={<><Button variant="plain" className="ml-auto" onClick={() => setSheet(null)} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add role'}</Button></>}
      >
        <div className="grid gap-3 pt-2">
          <Field label="Role name" error={formError}>
            <Input value={roleForm.name} onChange={(e) => { setRoleForm({ ...roleForm, name: e.target.value }); setFormError('') }} placeholder="Night desk" invalid={!!formError} />
          </Field>
          <Field label="Description" hint="Shown on the role card">
            <Input value={roleForm.note} onChange={(e) => setRoleForm({ ...roleForm, note: e.target.value })} placeholder="Overnight bookings and drivers" />
          </Field>
          <Field label="Copy access from">
            <SelectInput value={roleForm.copyFrom} onChange={(e) => setRoleForm({ ...roleForm, copyFrom: e.target.value })}>
              <option value="">None</option>
              {roles.map((name) => <option key={name}>{name}</option>)}
            </SelectInput>
          </Field>
        </div>
      </Sheet>

      <Sheet
        open={sheet === 'permission'}
        onClose={() => setSheet(null)}
        title="Add permission"
        sub="A permission that is not one of the menus. Set it for each role."
        onSubmit={(e) => { e.preventDefault(); addPermission() }}
        footer={<><Button variant="plain" className="ml-auto" onClick={() => setSheet(null)}>Cancel</Button><Button type="submit">Add permission</Button></>}
      >
        <div className="grid gap-3 pt-2">
          <Field label="Permission name" error={formError}>
            <Input value={permName} onChange={(e) => { setPermName(e.target.value); setFormError('') }} placeholder="Refund a payment" invalid={!!formError} />
          </Field>
        </div>
      </Sheet>

      <Confirm
        open={!!removeRole}
        onClose={() => setRemoveRole(null)}
        title={`Delete ${removeRole ?? 'this role'}?`}
        body={removeRole && people(removeRole) > 0 ? `${people(removeRole)} ${people(removeRole) === 1 ? 'person has' : 'people have'} this role. Move them to another role under Admin Users first.` : 'Its permissions are removed. People keep the roles they already have.'}
        confirmLabel={removeRole && people(removeRole) > 0 ? 'Close' : 'Delete role'}
        danger={!removeRole || people(removeRole) === 0}
        onConfirm={() => {
          if (removeRole && people(removeRole) === 0) deleteRole(removeRole)
          else setRemoveRole(null)
        }}
      />
      <Confirm
        open={!!removePerm}
        onClose={() => setRemovePerm(null)}
        title={`Delete ${removePerm?.label ?? 'this permission'}?`}
        body="It is removed from every role."
        confirmLabel="Delete permission"
        danger
        onConfirm={() => removePerm && deletePermission(removePerm.id)}
      />
      {!readOnly && <SaveBar dirty={dirty} saveDisabled={saving} onDiscard={() => { setDraft(stored); setPageError(''); if (!allRoles(stored).includes(role)) setRole('Dispatcher') }} onSave={save} saveLabel={saving ? 'Saving…' : 'Save permissions'} />}
      <ReauthSheet request={reauth} onClose={() => setReauth(null)} />
    </div>
  )
}

/** Administration → Profile: the signed-in admin's details and password, Apple Account style. */
export function ProfilePage() {
  const { session, actions, data } = useAdmin()
  const [form, setForm] = useState({ name: session?.name ?? '', email: session?.email ?? '' })
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwOpen, setPwOpen] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})
  if (!session) return null
  const dirty = form.name !== session.name || form.email !== session.email
  const { icon: RI, color: rc } = roleStyle(session.role)

  const saveDetails = () => {
    const e: Record<string, string> = {}
    if (!form.name.trim()) e.name = 'Required'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Enter a valid email'
    else if (data.admins.some((a) => a.id !== session.id && a.email.toLowerCase() === form.email.toLowerCase())) e.email = 'Another admin uses this email'
    setErr(e)
    if (!Object.keys(e).length) actions.updateProfile({ ...session, name: form.name.trim(), email: form.email.trim() })
  }
  const savePassword = () => {
    const e: Record<string, string> = {}
    if (pw.current !== session.password) e.current = 'Current password is incorrect'
    if (pw.next.length < 8) e.next = 'Use at least 8 characters'
    else if (pw.next !== pw.confirm) e.confirm = 'Passwords don’t match'
    setErr(e)
    if (Object.keys(e).length) return
    actions.updateProfile({ ...session, password: pw.next })
    setPw({ current: '', next: '', confirm: '' })
    setPwOpen(false)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <Reveal>
          <Group>
            <div className="relative flex flex-col items-center overflow-hidden px-5 pb-6 pt-8 text-center">
              <span aria-hidden className="pointer-events-none absolute -top-16 left-1/2 size-56 -translate-x-1/2 rounded-full bg-[var(--sys-indigo)] opacity-25 blur-3xl" />
              <span className="relative rounded-full p-1 shadow-[0_12px_30px_-12px_var(--sys-indigo)] ring-1 ring-[var(--hair)]">
                <Initials name={session.name} size={92} color="var(--sys-indigo)" />
              </span>
              <p className="relative mt-4 text-[22px] font-bold tracking-[-0.025em]">{session.name}</p>
              <p className="relative text-[13px] text-muted">{session.email}</p>
              <span className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--tint-2)] py-1 pl-1 pr-3 text-[12px] font-semibold">
                <RowIcon icon={RI} color={rc} size={20} /> {session.role}
              </span>
            </div>
            <Row label="Last active" value={session.lastActive ? fmtDate(session.lastActive) : 'Today'} />
            <Row label="Account ID" value={<span className="font-mono text-[12px]">{session.apiId ? session.username || session.apiId.slice(0, 8) : `PT-ADM-${String(session.id).padStart(3, '0')}`}</span>} />
          </Group>
        </Reveal>

        <div className="flex flex-col gap-6">
          <Reveal delay={0.04}>
            <Group title="Personal information" footer="Your name appears on bookings you create and on notes you leave.">
              <Row label="Full name" htmlFor="pf-name" error={err.name} hint={session.apiId ? 'Comes from the sign-in service' : undefined} icon={<RowIcon icon={UserRound} color="var(--sys-blue)" />}>
                <input id="pf-name" className={rowInputCls} value={form.name} readOnly={!!session.apiId} aria-invalid={!!err.name || undefined} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Row>
              <Row label="Email" htmlFor="pf-email" error={err.email} hint={session.apiId ? session.username || 'Used to sign in' : 'Used to sign in'} icon={<RowIcon icon={Mail} color="var(--sys-cyan)" />}>
                <input id="pf-email" type="email" className={rowInputCls} value={form.email} readOnly={!!session.apiId} aria-invalid={!!err.email || undefined} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </Row>
              <Row label="Role" hint="Change roles under Admin Users" icon={<RowIcon icon={ShieldCheck} color="var(--sys-indigo)" />} value={session.role} />
            </Group>
          </Reveal>
          <Reveal delay={0.08}>
            <Group title="Sign-in & security">
              <Row label="Password" hint={session.apiId ? 'Held by the sign-in service' : 'At least 8 characters'} icon={<RowIcon icon={KeyRound} color="var(--sys-gray)" />} value="••••••••" onClick={session.apiId ? undefined : () => { setErr({}); setPwOpen(true) }} chevron={!session.apiId} />
              <Row label="Sign out" icon={<RowIcon icon={LogOut} color="var(--sys-red)" />} danger onClick={actions.logout} chevron={false} />
            </Group>
          </Reveal>
          {session.apiId && (
            <Reveal delay={0.12}>
              <MySessions onSignOut={actions.logout} />
            </Reveal>
          )}
        </div>
      </div>
      <SaveBar dirty={dirty} onDiscard={() => { setForm({ name: session.name, email: session.email }); setErr({}) }} onSave={saveDetails} saveLabel="Save details" />

      <Sheet
        open={pwOpen}
        onClose={() => setPwOpen(false)}
        title="Change password"
        sub="You stay signed in on this device"
        onSubmit={savePassword}
        footer={<><Button variant="plain" className="flex-1" onClick={() => setPwOpen(false)}>Cancel</Button><Button type="submit" className="flex-1" disabled={!pw.current || !pw.next}>Update password</Button></>}
      >
        <div className="grid gap-3 pt-2">
          <Field label="Current password" error={err.current}><Input type="password" autoComplete="current-password" value={pw.current} invalid={!!err.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
          <Field label="New password" error={err.next} hint="At least 8 characters"><Input type="password" autoComplete="new-password" value={pw.next} invalid={!!err.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
          <Field label="Confirm new password" error={err.confirm}><Input type="password" autoComplete="new-password" value={pw.confirm} invalid={!!err.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
        </div>
      </Sheet>
    </div>
  )
}

/** Your own open sign-ins (Part 38.15). Ending the current one signs you out here. */
function MySessions({ onSignOut }: { onSignOut: () => void }) {
  const [rows, setRows] = useState<Session[] | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let live = true
    mySessions()
      .then((data) => live && setRows(data))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : 'Sessions couldn’t be loaded'))
    return () => {
      live = false
    }
  }, [version])
  const end = (s: Session) => {
    void endMySession(s.id)
      .then(() => (s.current ? onSignOut() : setVersion((v) => v + 1)))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Couldn’t end that session'))
  }
  return (
    <Group title="Where you’re signed in" footer={error || 'End a session you don’t recognise, then change your password.'}>
      {!rows && <Row label="Loading…" />}
      {rows?.map((s) => (
        <Row
          key={s.id}
          label={`${s.browser} on ${s.os}${s.current ? ' · this device' : ''}`}
          hint={`${s.ip ?? 'Unknown IP'} · signed in ${fmtDate(s.signedInAt)} ${fmtTime(s.signedInAt)}`}
          icon={<RowIcon icon={Lock} color={s.current ? 'var(--sys-green)' : 'var(--sys-gray)'} />}
          value={<Button variant={s.current ? 'plain' : 'danger'} className="h-7 px-2.5 text-[11.5px]" onClick={() => end(s)}>{s.current ? 'Sign out' : 'End'}</Button>}
        />
      ))}
      {rows && !rows.length && <Row label="No open sessions" />}
    </Group>
  )
}
