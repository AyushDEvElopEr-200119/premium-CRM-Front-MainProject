import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Car, Check, ChevronDown, Pencil, Plus, ShieldCheck, Star, Upload, Users, Wrench, X } from 'lucide-react'
import { FleetImport } from '../pages/FleetImport'
import { Avatar, cn } from '../../components/ui'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { BRAND_LABEL, BRAND_TIER, isBrand } from '../cmsApi'
import { useAdmin, useLookups } from '../store'
import { useFleetBrand } from '../brandChoice'
import { inTiers, tierBrandName } from '../fleetBrand'
import { driverColor, expiryColor, vehicleColor } from '../status'
import type { Brand, ClassId, Driver, DriverStatus, Rec, ServiceTier, Vehicle, VehicleStatus } from '../types'
import { Button, Chip, Empty, Field, FilterSelect, Initials, Input, SearchBox, SelectInput, Sheet, StatTiles, Table, Tabs, TagsInput, TextArea, daysUntil, fieldCls, fmtDate } from '../ui'

type Tab = 'drivers' | 'vehicles'

function Expiry({ date }: { date: string }) {
  const d = daysUntil(date)
  return (
    <span className="whitespace-nowrap">
      <span className="block">{fmtDate(date)}</span>
      <span className="text-[11.5px] font-medium" style={{ color: expiryColor(d) }}>
        {d < 0 ? `Expired ${-d}d ago` : d === 0 ? 'Expires today' : `${d} days left`}
      </span>
    </span>
  )
}

const emptyDriver: Driver = { id: 0, name: '', phone: '', email: '', avatar: null, licence: '', licenceExpiry: '', pcoExpiry: '', joined: new Date().toISOString().slice(0, 10), rating: 5, status: 'Active', vehicleId: null }
const emptyVehicle: Vehicle = { id: 0, make: '', model: '', reg: '', classId: 'saloon', colour: 'Obsidian Black', year: new Date().getFullYear(), motExpiry: '', insuranceExpiry: '', status: 'Available', passengers: 3, luggage: 2, extraLuggage: 0, largeLuggage: 0, description: '', benchmarkDescription: '', amenities: '', features: '', facilities: '', rearImages: '', backImages: '', insideSeatImages: '' }

const BRAND_OF_TIER: Record<ServiceTier, Brand> = { TRANSFER: 'pt', ANY_CAR: 'ac', CHAUFFEUR: 'pc' }

type SavedMake = { id: string; make: string; country: string; models: string[]; tier: ServiceTier; active: boolean }
type SuggestOption = { id: string; title: string; detail: string }

/** Vehicles of the header brand, through their fleet type. Vehicles without a fleet type always show. */
function useBrandVehicles() {
  const { data } = useAdmin()
  const { tiers } = useFleetBrand()
  const key = tiers.join()
  return useMemo(() => data.vehicles.filter((v) => inTiers(key.split(',') as ServiceTier[], data.classes.find((c) => c.id === v.classId)?.serviceTier)), [data.vehicles, data.classes, key])
}

function asTier(value: unknown): ServiceTier {
  return value === 'ANY_CAR' || value === 'CHAUFFEUR' || value === 'TRANSFER' ? value : 'TRANSFER'
}

/** Vehicle makes saved for the toolbar brand. All Brands includes every brand this person can use. */
function savedMakes(rows: Rec[], brand: string, allowed: Brand[], currentMake: string, editing: boolean): SavedMake[] {
  const tiers = new Set(brand === 'all' || !isBrand(brand) ? allowed.map((item) => BRAND_TIER[item]) : [BRAND_TIER[brand]])
  return rows.flatMap((row) => {
    const tier = asTier(row.serviceTier)
    const make = String(row.make ?? '').trim()
    if (!make || !tiers.has(tier)) return []
    const active = row.active !== false
    if (!active && !(editing && make.toLowerCase() === currentMake.trim().toLowerCase())) return []
    const models = String(row.models ?? '').split(',').map((item) => item.trim()).filter(Boolean)
    return [{ id: String(row.apiId ?? row.id), make, country: String(row.country ?? '').trim(), models, tier, active }]
  }).sort((a, b) => a.make.localeCompare(b.make) || a.tier.localeCompare(b.tier))
}

function matchMake(options: SavedMake[], make: string, model: string) {
  const same = options.filter((item) => item.make.toLowerCase() === make.trim().toLowerCase())
  return same.find((item) => item.models.some((name) => name.toLowerCase() === model.trim().toLowerCase())) ?? same[0] ?? null
}

function makeDetail(item: SavedMake, showBrand: boolean) {
  return [showBrand ? BRAND_LABEL[BRAND_OF_TIER[item.tier]] : '', item.country, item.models.join(', '), item.active ? '' : 'Not for new vehicles'].filter(Boolean).join(' · ')
}

/** One choice from a list. Typing narrows the list; a click or Enter selects that one row. */
function SingleSuggest({ label, value, display, options, placeholder, error, empty, hint, onChange }: { label: string; value: string; display: string; options: SuggestOption[]; placeholder?: string; error?: string; empty: string; hint?: string; onChange: (id: string) => void }) {
  const listId = useId()
  const box = useRef<HTMLDivElement>(null)
  const [text, setText] = useState(display)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const selected = options.find((item) => item.id === value)
  const query = open && text.trim().toLowerCase() !== (selected?.title ?? display).trim().toLowerCase() ? text.trim().toLowerCase() : ''
  const shown = options.filter((item) => !query || item.title.toLowerCase().includes(query) || item.detail.toLowerCase().includes(query))

  useEffect(() => setText(display), [display])
  useEffect(() => setActive(0), [text, open])
  useEffect(() => {
    const onDoc = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  function choose(option: SuggestOption) {
    onChange(option.id)
    setText(option.title)
    setOpen(false)
  }

  return (
    <div ref={box}>
      <Field label={label} error={error} hint={hint} group>
        <div className={cn(fieldCls, 'flex items-center gap-2 pr-2', !!error && 'ring-[var(--sys-red)]')}>
          <input
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-label={label}
            aria-invalid={!!error || undefined}
            value={text}
            placeholder={placeholder}
            className="w-full min-w-0 bg-transparent text-ink outline-none placeholder:text-muted/70"
            onChange={(event) => { setText(event.target.value); setOpen(true) }}
            onFocus={() => setOpen(true)}
            onBlur={() => setText(selected?.title ?? display)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setOpen(true)
                setActive((index) => Math.min(index + 1, Math.max(shown.length - 1, 0)))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActive((index) => Math.max(index - 1, 0))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                if (open && shown[active]) choose(shown[active])
              } else if (event.key === 'Escape') setOpen(false)
            }}
          />
          {value && (
            <button type="button" aria-label={`Clear ${label}`} className="shrink-0 text-muted hover:text-ink" onMouseDown={(event) => event.preventDefault()} onClick={() => { onChange(''); setText(''); setOpen(true) }}>
              <X size={14} />
            </button>
          )}
          <ChevronDown size={14} className="shrink-0 text-muted" />
        </div>
        {open && (
          <ul id={listId} role="listbox" aria-label={label} className="mt-1.5 max-h-52 overflow-auto rounded-[14px] bg-[var(--raised)] p-1.5 shadow-[var(--raised-shadow)] ring-1 ring-[var(--hair)]">
            {shown.length === 0 && <li className="px-3 py-4 text-center text-[13px] text-muted">{query ? `No matches for “${text.trim()}”.` : empty}</li>}
            {shown.map((option, index) => (
              <li key={option.id} role="option" aria-selected={option.id === value}>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setActive(index)} onClick={() => choose(option)} className={cn('flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-left', index === active && 'bg-[var(--tint-2)]')}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">{option.title}</span>
                    {option.detail && <span className="block truncate text-[11.5px] text-muted">{option.detail}</span>}
                  </span>
                  {option.id === value && <Check size={14} className="shrink-0 text-[var(--sys-blue)]" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Field>
    </div>
  )
}

type Photo = { name: string; src: string }
const PHOTO_LIMIT = 10

function parsePhotos(raw: string | undefined): Photo[] {
  const text = (raw ?? '').trim()
  if (!text) return []
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text) as { name?: string; src?: string }[]
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item) => item && (item.src || item.name))
          .map((item) => ({ name: String(item.name || 'Photo'), src: String(item.src || '') }))
      }
    } catch {
      /* older comma-separated names */
    }
  }
  return text.split(',').map((name) => name.trim()).filter(Boolean).map((name) => ({ name, src: '' }))
}

function encodePhotos(photos: Photo[]) {
  return JSON.stringify(photos.map(({ name, src }) => ({ name, src })))
}

function shrinkPhoto(file: File): Promise<Photo> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onerror = () => resolve({ name: file.name, src: '' })
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const max = 480
        const scale = Math.min(1, max / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.width * scale))
        canvas.height = Math.max(1, Math.round(img.height * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve({ name: file.name, src: String(reader.result || '') })
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve({ name: file.name, src: canvas.toDataURL('image/jpeg', 0.72) })
      }
      img.onerror = () => resolve({ name: file.name, src: '' })
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  })
}

/** Thumbnail grid with a + tile. Photos stay in the form until the vehicle is saved. */
function PhotoGrid({ label, value, onChange }: { label: string; value: string | undefined; onChange: (next: string) => void }) {
  const photos = parsePhotos(value)
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<Photo | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const room = PHOTO_LIMIT - photos.length

  useEffect(() => {
    if (!preview) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setPreview(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [preview])

  async function add(list: FileList | null) {
    const files = [...(list ?? [])]
    if (input.current) input.current.value = ''
    if (!files.length || room <= 0) return
    const images = files.filter((file) => file.type.startsWith('image/'))
    if (!images.length) return setNote('Choose a photo.')
    setBusy(true)
    const added: Photo[] = []
    for (const file of images.slice(0, room)) {
      const photo = await shrinkPhoto(file)
      if (photo.src) added.push(photo)
    }
    setBusy(false)
    if (!added.length) return setNote('That photo could not be read.')
    onChange(encodePhotos([...photos, ...added]))
    setNote(images.length > room ? `Only ${PHOTO_LIMIT} photos. The extra ones were left out.` : '')
  }

  function remove(index: number) {
    const next = photos.filter((_, i) => i !== index)
    onChange(next.length ? encodePhotos(next) : '')
    setNote('')
  }

  return (
    <div>
      {photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((photo, index) => (
            <div key={`${photo.name}-${index}`} className="relative aspect-square overflow-hidden rounded-[14px] bg-[var(--tint-2)]">
              {photo.src ? (
                <button type="button" className="size-full" aria-label={`Preview ${photo.name}`} onClick={() => setPreview(photo)}>
                  <img src={photo.src} alt="" className="size-full object-cover" />
                </button>
              ) : (
                <span className="grid size-full place-items-center px-1.5 text-center text-[10px] leading-tight text-muted">{photo.name}</span>
              )}
              <button type="button" aria-label={`Remove ${photo.name}`} onClick={() => remove(index)} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white">
                <X size={12} />
              </button>
            </div>
          ))}
          {room > 0 && (
            <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-[14px] border border-dashed border-[var(--hair)] bg-[var(--tint-1)] text-muted hover:bg-[var(--tint-2)] hover:text-ink disabled:opacity-50">
              <Plus size={18} />
              <span className="text-[10.5px] font-medium">Add</span>
            </button>
          )}
        </div>
      )}
      {photos.length === 0 && (
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex h-[88px] w-full flex-col items-center justify-center gap-1 rounded-[14px] border border-dashed border-[var(--hair)] bg-[var(--tint-1)] text-muted hover:bg-[var(--tint-2)] hover:text-ink disabled:opacity-50">
          <Plus size={20} />
          <span className="text-[12.5px] font-medium">Add photo</span>
        </button>
      )}
      <input ref={input} type="file" accept="image/*" multiple className="sr-only" aria-label={`Add ${label}`} onChange={(e) => void add(e.target.files)} />
      <p className="mt-1.5 text-[11.5px] text-muted">{note || `${photos.length} of ${PHOTO_LIMIT}`}</p>
      {preview?.src && createPortal(
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label={preview.name}>
          <button type="button" className="absolute inset-0 bg-black/70" aria-label="Close preview" onClick={() => setPreview(null)} />
          <figure className="relative z-10 max-w-[min(920px,92vw)]">
            <img src={preview.src} alt={preview.name} className="max-h-[80vh] max-w-full rounded-[18px] object-contain" />
            <figcaption className="mt-2 text-center text-[13px] text-white">{preview.name}</figcaption>
          </figure>
        </div>,
        document.body,
      )}
    </div>
  )
}

/** Fleet & Chauffeurs → drivers (documents, status, assigned car) and vehicles. */
export default function FleetPage({ only }: { only?: Tab }) {
  const { data } = useAdmin()
  const vehicles = useBrandVehicles()
  const [picked, setTab] = useState<Tab>('drivers')
  const tab = only ?? picked
  const [driverEdit, setDriverEdit] = useState<{ d: Driver; open: boolean }>({ d: emptyDriver, open: false })
  const [vehicleEdit, setVehicleEdit] = useState<{ v: Vehicle; open: boolean }>({ v: emptyVehicle, open: false })
  const [importer, setImporter] = useState(false)

  const docAlerts = data.drivers.filter((d) => d.status !== 'Suspended' && (daysUntil(d.pcoExpiry) <= 30 || daysUntil(d.licenceExpiry) <= 30)).length + vehicles.filter((v) => daysUntil(v.motExpiry) <= 30 || daysUntil(v.insuranceExpiry) <= 30).length

  return (
    <>
      <StatTiles
        items={[
          { label: 'Chauffeurs', value: data.drivers.length, color: 'var(--sys-blue)', icon: <Users size={13} />, note: `${data.drivers.filter((d) => d.status === 'Active').length} active` },
          { label: 'Vehicles', value: vehicles.length, color: 'var(--sys-purple)', icon: <Car size={13} />, note: `${vehicles.filter((v) => v.status === 'Available').length} available` },
          { label: 'In maintenance', value: vehicles.filter((v) => v.status !== 'Available').length, color: 'var(--sys-orange)', icon: <Wrench size={13} />, note: 'Maintenance or off road' },
          { label: 'Document alerts', value: docAlerts, color: 'var(--sys-red)', icon: <AlertTriangle size={13} />, note: 'Expired or due in 30 days' },
          { label: 'Average rating', value: data.drivers.reduce((t, d) => t + d.rating, 0) / Math.max(data.drivers.length, 1), format: (n) => `${n.toFixed(2)} ★`, color: 'var(--sys-green)', icon: <Star size={13} />, note: 'Across all chauffeurs' },
        ]}
      />
      <Reveal>
        <Widget
          title={tab === 'drivers' ? 'Chauffeurs' : 'Vehicles'}
          caption={tab === 'drivers' ? 'Licences, PCO badges and assigned cars' : 'MOT, insurance and availability'}
          right={
            <span className="flex gap-2">
              {tab === 'vehicles' && (
                <Button variant="plain" onClick={() => setImporter(true)} aria-label="Import CSV">
                  <Upload size={15} /> Import
                </Button>
              )}
              <Button onClick={() => (tab === 'drivers' ? setDriverEdit({ d: emptyDriver, open: true }) : setVehicleEdit({ v: emptyVehicle, open: true }))}>
                <Plus size={15} /> {tab === 'drivers' ? 'Add driver' : 'Add vehicle'}
              </Button>
            </span>
          }
        >
          {!only && <Tabs
            id="fleet-tab"
            label="Fleet section"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'drivers', label: `Drivers (${data.drivers.length})` },
              { value: 'vehicles', label: `Vehicles (${vehicles.length})` },
            ]}
          />}
          <div className="mt-3">{tab === 'drivers' ? <Drivers onEdit={(d) => setDriverEdit({ d, open: true })} /> : <Vehicles onEdit={(v) => setVehicleEdit({ v, open: true })} />}</div>
        </Widget>
      </Reveal>

      <DriverSheet {...driverEdit} onClose={() => setDriverEdit((x) => ({ ...x, open: false }))} />
      <VehicleSheet {...vehicleEdit} onClose={() => setVehicleEdit((x) => ({ ...x, open: false }))} />
      {tab === 'vehicles' && <FleetImport kind="vehicles" open={importer} onClose={() => setImporter(false)} />}
    </>
  )
}

function Drivers({ onEdit }: { onEdit: (d: Driver) => void }) {
  const { data } = useAdmin()
  const L = useLookups()
  const [status, setStatus] = useState<'all' | DriverStatus>('all')
  const [query, setQuery] = useState('')
  const jobs = useMemo(() => {
    const m = new Map<number, number>()
    data.bookings.forEach((b) => b.driverId && b.status === 'Completed' && m.set(b.driverId, (m.get(b.driverId) ?? 0) + 1))
    return m
  }, [data.bookings])
  const rows = data.drivers.filter((d) => (status === 'all' || d.status === status) && (!query || [d.name, d.phone, d.email].some((f) => f.toLowerCase().includes(query.toLowerCase()))))

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <FilterSelect value={status} onChange={(e) => setStatus(e.target.value as DriverStatus)} aria-label="Driver status">
          <option value="all">All statuses</option>
          {(['Active', 'Off duty', 'Suspended'] as const).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </FilterSelect>
        <SearchBox value={query} onChange={setQuery} placeholder="Name, phone or email" />
      </div>
      <Table head={['Chauffeur', 'Vehicle', 'Driving licence', 'PCO badge', 'Rating', 'Trips', 'Status', '']} empty={!rows.length && <Empty>No drivers match.</Empty>}>
        {rows.map((d) => {
          const v = d.vehicleId ? L.vehicle.get(d.vehicleId) : null
          return (
            <tr key={d.id}>
              <td>
                <span className="flex items-center gap-2.5">
                  {d.avatar ? <Avatar id={d.avatar} size={34} /> : <Initials name={d.name} size={34} />}
                  <span className="min-w-0">
                    <span className="block whitespace-nowrap font-medium">{d.name}</span>
                    <span className="block whitespace-nowrap text-[11.5px] text-muted">{d.phone}</span>
                  </span>
                </span>
              </td>
              <td className="whitespace-nowrap">{v ? <>{v.make} {v.model}<span className="block text-[11.5px] text-muted">{v.reg} · {L.cls.get(v.classId)?.name}</span></> : <span className="text-muted">Not assigned</span>}</td>
              <td><Expiry date={d.licenceExpiry} /></td>
              <td><Expiry date={d.pcoExpiry} /></td>
              <td className="whitespace-nowrap font-medium tabular-nums">★ {d.rating.toFixed(1)}</td>
              <td className="tabular-nums">{jobs.get(d.id) ?? 0}</td>
              <td><Chip color={driverColor[d.status]}>{d.status}</Chip></td>
              <td>
                <button type="button" onClick={() => onEdit(d)} aria-label={`Edit ${d.name}`} className="grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-ink">
                  <Pencil size={14} />
                </button>
              </td>
            </tr>
          )
        })}
      </Table>
    </>
  )
}

function Vehicles({ onEdit }: { onEdit: (v: Vehicle) => void }) {
  const { data } = useAdmin()
  const L = useLookups()
  const fleet = useFleetBrand()
  const vehicles = useBrandVehicles()
  const [cls, setCls] = useState<'all' | ClassId>('all')
  const [query, setQuery] = useState('')
  const driverOf = new Map(data.drivers.filter((d) => d.vehicleId).map((d) => [d.vehicleId!, d]))
  const rows = vehicles.filter((v) => (cls === 'all' || v.classId === cls) && (!query || [v.reg, v.make, v.model].some((f) => f.toLowerCase().includes(query.toLowerCase()))))

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <FilterSelect value={cls} onChange={(e) => setCls(e.target.value as ClassId)} aria-label="Vehicle class">
          <option value="all">All classes</option>
          {data.classes.filter((c) => fleet.visible(c.serviceTier)).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </FilterSelect>
        <SearchBox value={query} onChange={setQuery} placeholder="Registration, make or model" />
      </div>
      <Table head={['Vehicle', 'Registration', 'Class', 'Driver', 'MOT', 'Insurance', 'Status', '']} empty={!rows.length && <Empty>No vehicles match.</Empty>}>
        {rows.map((v) => (
          <tr key={v.id}>
            <td className="whitespace-nowrap">
              <span className="block font-medium">
                {v.make} {v.model}
              </span>
              <span className="text-[11.5px] text-muted">
                {v.year} · {v.colour}
              </span>
            </td>
            <td>
              <span className="whitespace-nowrap rounded-[6px] bg-[#f6d33c] px-2 py-0.5 font-mono text-[12px] font-bold text-black">{v.reg}</span>
            </td>
            <td className="whitespace-nowrap text-muted">{L.cls.get(v.classId)?.name}</td>
            <td className="whitespace-nowrap">{driverOf.get(v.id)?.name ?? <span className="text-muted">—</span>}</td>
            <td>{v.motExpiry ? <Expiry date={v.motExpiry} /> : <span className="text-muted">—</span>}</td>
            <td>{v.insuranceExpiry ? <Expiry date={v.insuranceExpiry} /> : <span className="text-muted">—</span>}</td>
            <td><Chip color={vehicleColor[v.status]}>{v.status}</Chip></td>
            <td>
              <button type="button" onClick={() => onEdit(v)} aria-label={`Edit ${v.reg}`} className="grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-ink">
                <Pencil size={14} />
              </button>
            </td>
          </tr>
        ))}
      </Table>
    </>
  )
}

function DriverSheet({ d: initial, open, onClose }: { d: Driver; open: boolean; onClose: () => void }) {
  const { data, actions } = useAdmin()
  const [d, setD] = useState(initial)
  const [tried, setTried] = useState(false)
  const [seen, setSeen] = useState<Driver | null>(null)
  if (open && seen !== initial) {
    setSeen(initial)
    setD(initial)
    setTried(false)
  }
  const set = <K extends keyof Driver>(k: K, v: Driver[K]) => setD((x) => ({ ...x, [k]: v }))
  const errors: Record<string, string> = {}
  if (!d.name.trim()) errors.name = 'Enter the driver’s name'
  if (!d.phone.trim()) errors.phone = 'Enter a mobile number'
  if (d.email && !/^\S+@\S+\.\S+$/.test(d.email)) errors.email = 'That email doesn’t look right'
  if (!d.licenceExpiry) errors.licenceExpiry = 'Required'
  if (!d.pcoExpiry) errors.pcoExpiry = 'Required'
  const e = (k: string) => (tried ? errors[k] : undefined)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initial.id ? `Edit ${initial.name}` : 'Add driver'}
      sub="Documents within 30 days of expiry are flagged on the list"
      onSubmit={() => {
        setTried(true)
        if (Object.keys(errors).length) return
        actions.saveDriver({ ...d, name: d.name.trim(), phone: d.phone.trim(), email: d.email.trim(), licence: d.licence.trim().toUpperCase() })
        onClose()
      }}
      footer={
        <>
          <Button variant="plain" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1">
            {initial.id ? 'Save driver' : 'Add driver'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Field label="Full name" error={e('name')} className="col-span-2">
          <Input value={d.name} onChange={(x) => set('name', x.target.value)} invalid={!!e('name')} />
        </Field>
        <Field label="Mobile" error={e('phone')}>
          <Input value={d.phone} onChange={(x) => set('phone', x.target.value)} inputMode="tel" invalid={!!e('phone')} />
        </Field>
        <Field label="Email" error={e('email')}>
          <Input value={d.email} onChange={(x) => set('email', x.target.value)} inputMode="email" invalid={!!e('email')} />
        </Field>
        <Field label="Driving licence no." className="col-span-2">
          <Input value={d.licence} onChange={(x) => set('licence', x.target.value)} />
        </Field>
        <Field label="Licence expiry" error={e('licenceExpiry')}>
          <Input type="date" value={d.licenceExpiry} onChange={(x) => set('licenceExpiry', x.target.value)} invalid={!!e('licenceExpiry')} />
        </Field>
        <Field label="PCO badge expiry" error={e('pcoExpiry')}>
          <Input type="date" value={d.pcoExpiry} onChange={(x) => set('pcoExpiry', x.target.value)} invalid={!!e('pcoExpiry')} />
        </Field>
        <Field label="Assigned vehicle" hint="A car can only be with one driver; reassigning moves it" className="col-span-2">
          <SelectInput value={d.vehicleId ?? ''} onChange={(x) => set('vehicleId', x.target.value ? Number(x.target.value) : null)}>
            <option value="">No vehicle</option>
            {data.vehicles.map((v) => {
              const holder = data.drivers.find((o) => o.vehicleId === v.id && o.id !== d.id)
              return (
                <option key={v.id} value={v.id}>
                  {v.reg} · {v.make} {v.model}
                  {holder ? ` (with ${holder.name})` : ''}
                </option>
              )
            })}
          </SelectInput>
        </Field>
        <Field label="Status" className="col-span-2" group>
          <div className="grid grid-cols-3 gap-1 rounded-[12px] bg-[var(--tint-2)] p-1">
            {(['Active', 'Off duty', 'Suspended'] as DriverStatus[]).map((s) => (
              <button key={s} type="button" onClick={() => set('status', s)} className={`h-8 rounded-[9px] text-[12.5px] font-medium ${d.status === s ? 'bg-[var(--thumb)] shadow-[var(--thumb-shadow)]' : 'text-muted'}`}>
                {s}
              </button>
            ))}
          </div>
        </Field>
      </div>
      {initial.id > 0 && (
        <p className="mt-4 flex items-center gap-1.5 text-[12px] text-muted">
          <ShieldCheck size={14} /> Joined {fmtDate(initial.joined)} · ★ {initial.rating.toFixed(1)}
        </p>
      )}
    </Sheet>
  )
}

function VehicleSheet({ v: initial, open, onClose }: { v: Vehicle; open: boolean; onClose: () => void }) {
  const { data, actions, session, brands } = useAdmin()
  const fleet = useFleetBrand()
  // A vehicle is for one brand: the brand of its fleet type. The header brand fixes it; with All
  // Brands the form asks. Fleet types, makes and operators then follow that brand.
  const startTier = (): ServiceTier => data.classes.find((item) => item.id === initial.classId)?.serviceTier ?? fleet.fixed ?? fleet.tiers[0] ?? 'TRANSFER'
  const [tier, setTier] = useState<ServiceTier>(startTier)
  const allTypes = session?.apiId ? data.classes.filter((item) => item.apiId) : data.classes
  const types = allTypes.filter((item) => (item.serviceTier ?? 'TRANSFER') === tier)
  // Operators approved for this brand (an operator without a list serves every brand)
  const operators = (data.records.operators ?? []).filter((item) => {
    if (typeof item.apiId !== 'string') return false
    const served = String(item.serviceTiers ?? '').split(',').filter(Boolean)
    return !served.length || served.includes(tier)
  })
  const [v, setV] = useState(initial)
  const [makeId, setMakeId] = useState('')
  const [tried, setTried] = useState(false)
  const [seen, setSeen] = useState<Vehicle | null>(null)
  const makeOptions = useMemo(() => savedMakes(data.records.makes ?? [], BRAND_OF_TIER[tier], brands, initial.make, initial.id > 0), [data.records.makes, tier, brands, initial])
  if (open && seen !== initial) {
    setSeen(initial)
    setV(initial)
    setTier(startTier())
    setMakeId(matchMake(makeOptions, initial.make, initial.model)?.id ?? '')
    setTried(false)
  }
  /** A different brand: drop the fleet type, make and operator that belong to the old one. */
  function changeTier(next: ServiceTier) {
    setTier(next)
    setMakeId('')
    setV((current) => ({ ...current, classId: '' as ClassId, make: '', model: '', operatorId: '' }))
  }
  useEffect(() => {
    if (!open || makeId || v.make.trim().toLowerCase() !== initial.make.trim().toLowerCase()) return
    const found = matchMake(makeOptions, initial.make, initial.model)
    if (found) setMakeId(found.id)
  }, [open, makeId, makeOptions, v.make, initial])
  const chosen = makeOptions.find((item) => item.id === makeId) ?? null
  const set = <K extends keyof Vehicle>(k: K, val: Vehicle[K]) => setV((x) => ({ ...x, [k]: val }))
  const passengers = v.passengers ?? 3
  const luggage = v.luggage ?? 2
  const extraLuggage = v.extraLuggage ?? 0
  const largeLuggage = v.largeLuggage ?? 0
  const countOk = (n: number) => Number.isInteger(n) && n >= 0 && n <= 60
  const operatorId = operators.some((item) => item.apiId === v.operatorId) ? String(v.operatorId) : operators.length === 1 ? String(operators[0].apiId) : ''
  const errors: Record<string, string> = {}
  if (session?.apiId && !operatorId) errors.operator = operators.length ? 'Choose an operator' : `No operator is approved for ${tierBrandName(tier)} yet`
  const modelName = chosen?.models.find((item) => item.toLowerCase() === v.model.trim().toLowerCase()) ?? ''
  if (!chosen) errors.make = makeOptions.length ? 'Choose a make saved for this brand' : 'Add a vehicle make for this brand first'
  if (!modelName) errors.model = chosen ? (chosen.models.length ? 'Choose a model for this make' : 'This make has no models yet') : 'Choose a make first'
  if (!v.reg.trim() || v.reg.trim().length < 2 || v.reg.trim().length > 20) errors.reg = 'Enter the registration'
  else if (data.vehicles.some((o) => o.id !== v.id && o.reg.replace(/\s/g, '') === v.reg.replace(/\s/g, '').toUpperCase())) errors.reg = 'Another vehicle has this registration'
  if (session?.apiId && !types.some((item) => item.id === v.classId)) errors.classId = types.length ? 'Choose a fleet type' : 'Add a fleet type before saving a vehicle'
  else if (!v.classId) errors.classId = 'Choose a fleet type'
  if (!Number.isInteger(v.year) || v.year < 1990 || v.year > 2100) errors.year = 'Use a year from 1990 to 2100'
  if (passengers < 1 || passengers > 60) errors.passengers = '1 to 60'
  if (!countOk(luggage)) errors.luggage = '0 to 60'
  if (!countOk(extraLuggage)) errors.extraLuggage = '0 to 60'
  if (!countOk(largeLuggage)) errors.largeLuggage = '0 to 60'
  const e = (k: string) => (tried ? errors[k] : undefined)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      width={640}
      title={initial.id ? `Edit ${initial.reg}` : 'Add vehicle'}
      sub="Registration, fleet type, passengers and luggage are required"
      onSubmit={() => {
        setTried(true)
        if (Object.keys(errors).length) return
        actions.saveVehicle({ ...v, operatorId, reg: v.reg.trim().toUpperCase(), make: chosen?.make ?? v.make.trim(), model: modelName, colour: v.colour.trim(), passengers, luggage, extraLuggage, largeLuggage, description: (v.description ?? '').trim(), benchmarkDescription: (v.benchmarkDescription ?? '').trim(), amenities: (v.amenities ?? '').trim(), features: (v.features ?? '').trim(), facilities: (v.facilities ?? '').trim() })
        onClose()
      }}
      footer={
        <>
          <Button variant="plain" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1">
            {initial.id ? 'Save vehicle' : 'Add vehicle'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Field label="Brand" hint={fleet.fixed ? 'Follows the brand picked at the top of the page' : 'Fleet types, makes and operators follow this brand'}>
          <SelectInput value={tier} disabled={!!fleet.fixed} onChange={(x) => changeTier(x.target.value as ServiceTier)}>
            {(fleet.fixed ? [fleet.fixed] : fleet.tiers).map((item) => (
              <option key={item} value={item}>{tierBrandName(item)}</option>
            ))}
          </SelectInput>
        </Field>
        {session?.apiId && (
          <Field label="Operator" error={e('operator') ?? (operators.length ? undefined : errors.operator)}>
            <SelectInput value={operatorId} onChange={(x) => set('operatorId', x.target.value)}>
              <option value="">{operators.length ? 'Choose an operator' : 'No operator for this brand'}</option>
              {operators.map((item) => (
                <option key={String(item.apiId)} value={String(item.apiId)}>{String(item.name)}</option>
              ))}
            </SelectInput>
          </Field>
        )}
        <SingleSuggest
          label="Make"
          value={makeId}
          display={chosen?.make ?? ''}
          options={makeOptions.map((item) => ({ id: item.id, title: item.make, detail: makeDetail(item, false) }))}
          placeholder="Search makes"
          error={e('make')}
          empty={`No vehicle makes saved for ${tierBrandName(tier)}.`}
          hint={chosen ? makeDetail(chosen, false) : `Saved vehicle makes for ${tierBrandName(tier)}`}
          onChange={(id) => {
            const next = makeOptions.find((item) => item.id === id) ?? null
            setMakeId(id)
            setV((current) => ({
              ...current,
              make: next?.make ?? '',
              model: next?.models.find((item) => item.toLowerCase() === current.model.trim().toLowerCase()) ?? '',
            }))
          }}
        />
        <SingleSuggest
          label="Model"
          value={modelName}
          display={modelName}
          options={(chosen?.models ?? []).map((item) => ({ id: item, title: item, detail: chosen ? [chosen.make, chosen.country].filter(Boolean).join(' · ') : '' }))}
          placeholder={chosen ? 'Search models' : 'Choose a make first'}
          error={e('model')}
          empty={chosen ? 'This make has no models yet.' : 'Choose a make first.'}
          hint={chosen ? `Models saved for ${chosen.make}` : undefined}
          onChange={(id) => set('model', id)}
        />
        <Field label="Registration" error={e('reg')}>
          <Input value={v.reg} onChange={(x) => set('reg', x.target.value)} placeholder="LB24 ABC" invalid={!!e('reg')} className="uppercase" />
        </Field>
        <Field label="Fleet type" error={e('classId')}>
          <SelectInput value={types.some((item) => item.id === v.classId) ? v.classId : ''} onChange={(x) => set('classId', x.target.value as ClassId)}>
            {session?.apiId && <option value="">{types.length ? 'Choose a fleet type' : `No fleet types for ${tierBrandName(tier)}`}</option>}
            {types.map((c) => (
              <option key={c.apiId || c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Colour">
          <Input value={v.colour} onChange={(x) => set('colour', x.target.value)} placeholder="Obsidian Black" />
        </Field>
        <Field label="Year" error={e('year')}>
          <Input type="number" min={1990} max={2100} value={v.year} onChange={(x) => set('year', Number(x.target.value))} invalid={!!e('year')} />
        </Field>
        <Field label="Passengers" error={e('passengers')}>
          <Input type="number" min={1} max={60} value={passengers} onChange={(x) => set('passengers', Number(x.target.value))} invalid={!!e('passengers')} />
        </Field>
        <Field label="Luggage" error={e('luggage')}>
          <Input type="number" min={0} max={60} value={luggage} onChange={(x) => set('luggage', Number(x.target.value))} invalid={!!e('luggage')} />
        </Field>
        <Field label="Extra luggage" error={e('extraLuggage')}>
          <Input type="number" min={0} max={60} value={extraLuggage} onChange={(x) => set('extraLuggage', Number(x.target.value))} invalid={!!e('extraLuggage')} />
        </Field>
        <Field label="Large luggage" error={e('largeLuggage')}>
          <Input type="number" min={0} max={60} value={largeLuggage} onChange={(x) => set('largeLuggage', Number(x.target.value))} invalid={!!e('largeLuggage')} />
        </Field>
        <Field label="Description" className="col-span-2">
          <TextArea rows={3} value={v.description ?? ''} onChange={(x) => set('description', x.target.value)} />
        </Field>
        <Field label="Benchmark description" className="col-span-2">
          <TextArea rows={3} value={v.benchmarkDescription ?? ''} onChange={(x) => set('benchmarkDescription', x.target.value)} />
        </Field>
        <Field label="Amenities" hint="Type one, then comma or Enter" className="col-span-2" group>
          <TagsInput label="Amenities" value={v.amenities ?? ''} placeholder="Wi-Fi" onChange={(value) => set('amenities', value)} />
        </Field>
        <Field label="Features" hint="Type one, then comma or Enter" className="col-span-2" group>
          <TagsInput label="Features" value={v.features ?? ''} placeholder="Leather seats" onChange={(value) => set('features', value)} />
        </Field>
        <Field label="Facilities" hint="Type one, then comma or Enter" className="col-span-2" group>
          <TagsInput label="Facilities" value={v.facilities ?? ''} placeholder="USB charging" onChange={(value) => set('facilities', value)} />
        </Field>
        <Field label="Rear images" className="col-span-2" group>
          <PhotoGrid label="rear images" value={v.rearImages} onChange={(next) => set('rearImages', next)} />
        </Field>
        <Field label="Back images" hint="Boot / trunk photos: shown as “Boot space” on the website" className="col-span-2" group>
          <PhotoGrid label="back images" value={v.backImages} onChange={(next) => set('backImages', next)} />
        </Field>
        <Field label="Inside seat images" className="col-span-2" group>
          <PhotoGrid label="inside seat images" value={v.insideSeatImages} onChange={(next) => set('insideSeatImages', next)} />
        </Field>
        <Field label="MOT expiry">
          <Input type="date" value={v.motExpiry} onChange={(x) => set('motExpiry', x.target.value)} />
        </Field>
        <Field label="Insurance expiry">
          <Input type="date" value={v.insuranceExpiry} onChange={(x) => set('insuranceExpiry', x.target.value)} />
        </Field>
        <Field label="Status" className="col-span-2" hint="Available can be assigned to jobs. Maintenance is off the road for work. Off road is inactive." group>
          <div className="grid grid-cols-3 gap-1 rounded-[12px] bg-[var(--tint-2)] p-1">
            {(['Available', 'Maintenance', 'Off road'] as VehicleStatus[]).map((s) => (
              <button key={s} type="button" onClick={() => set('status', s)} className={`h-8 rounded-[9px] text-[12.5px] font-medium ${v.status === s ? 'bg-[var(--thumb)] shadow-[var(--thumb-shadow)]' : 'text-muted'}`}>
                {s}
              </button>
            ))}
          </div>
        </Field>
      </div>
    </Sheet>
  )
}
