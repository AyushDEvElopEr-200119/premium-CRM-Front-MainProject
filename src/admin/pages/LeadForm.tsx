import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDown, ArrowRight, ArrowUp, CalendarRange, Clock, MapPin, Plus, Search, X } from 'lucide-react'
import { cn } from '../../components/ui'
import { LEAD_PRIORITIES, LEAD_STAGES, TRIP_TYPES, leadSettings, leadSourceNames, leadStops, lostReasonOptions, ownerChoices } from '../leads'
import { useAdmin } from '../store'
import { matchPlace, roadMiles, searchPlaces, type Place } from '../places'
import { classNames } from '../records'
import type { Val } from '../types'
import { Field, Input, SelectInput, Tabs, TextArea } from '../ui'
import { BrandPicker } from '../BrandPicker'

const TRIP_COPY: Record<(typeof TRIP_TYPES)[number], string> = {
  'One way': 'A single journey from the pickup to the drop-off.',
  Hourly: 'The car stays with them. A drop-off can be decided on the day.',
  'Multi-day': 'The same car across more than one day.',
}

type Draft = Record<string, Val>
type Props = { draft: Draft; setDraft: (next: Draft) => void; errors: Record<string, string> }

export function LeadForm({ draft, setDraft, errors }: Props) {
  const { staff, data } = useAdmin()
  const owners = ownerChoices(staff, String(draft.owner ?? ''))
  const sources = leadSourceNames(data.records.leadSources, String(draft.source ?? ''))
  const trip = String(draft.tripType ?? '')
  const [stopRows, setStopRows] = useState<string[]>(() => {
    const raw = String(draft.stops ?? '')
    return raw ? raw.split('\n') : []
  })
  const filledStops = stopRows.map((item) => item.trim()).filter(Boolean)
  const set = (patch: Draft) => setDraft({ ...draft, ...patch })
  const updateStops = (next: string[]) => {
    setStopRows(next)
    set({ stops: next.map((item) => item.trim()).filter(Boolean).join('\n') })
  }
  const miles = useMemo(() => journeyMiles(String(draft.pickup ?? ''), leadStops(draft.stops), String(draft.dropoff ?? '')), [draft.pickup, draft.dropoff, draft.stops])

  return (
    <div className="flex flex-col gap-3">
      <Section title="Customer" caption="Who this enquiry is for, and which brand it came to.">
        <div className="mb-3">
          <BrandPicker id="lead-brand" value={draft.brand} onChange={(brand) => set({ brand })} error={errors.brand} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" error={errors.name}>
            <Input value={String(draft.name ?? '')} aria-label="Name" placeholder="Full name" invalid={!!errors.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Email" error={errors.email}>
            <Input type="email" value={String(draft.email ?? '')} aria-label="Email" placeholder="name@company.com" invalid={!!errors.email} onChange={(e) => set({ email: e.target.value })} />
          </Field>
          <Field label="Phone" error={errors.phone}>
            <Input type="tel" value={String(draft.phone ?? '')} aria-label="Phone" placeholder="+44" invalid={!!errors.phone} onChange={(e) => set({ phone: e.target.value })} />
          </Field>
          <Field label="Company">
            <Input value={String(draft.company ?? '')} aria-label="Company" placeholder="Optional" onChange={(e) => set({ company: e.target.value })} />
          </Field>
        </div>
      </Section>

      <Section title="Journey" caption="Choose the trip, then search each place. A typed address is kept when it is not in the list.">
        <Field label="Trip type" error={errors.tripType} group>
          <Tabs
            id="lead-trip-type"
            label="Trip type"
            primary
            value={trip}
            onChange={(value) => set({ tripType: value, hours: value === 'Hourly' && !Number(draft.hours) ? 3 : draft.hours })}
            options={[
              { value: 'One way', label: 'One way', icon: <ArrowRight size={13} /> },
              { value: 'Hourly', label: 'Hourly', icon: <Clock size={13} /> },
              { value: 'Multi-day', label: 'Multi-day', icon: <CalendarRange size={13} /> },
            ]}
          />
        </Field>
        {TRIP_TYPES.includes(trip as (typeof TRIP_TYPES)[number]) && <p className="-mt-1 text-[12px] text-muted">{TRIP_COPY[trip as (typeof TRIP_TYPES)[number]]}</p>}

        <div className="flex flex-col gap-2.5">
          <PlaceField label="Pickup" value={String(draft.pickup ?? '')} error={errors.pickup} onChange={(pickup) => set({ pickup })} />
          {stopRows.map((stop, index) => (
            <div key={index} className="flex items-start gap-1.5">
              <div className="min-w-0 flex-1">
                <PlaceField label={`Stop ${index + 1}`} value={stop} placeholder="Search a stop" onChange={(value) => updateStops(stopRows.map((item, i) => (i === index ? value : item)))} />
              </div>
              <div className="mt-7 flex shrink-0 gap-1">
                <IconButton label="Move stop up" disabled={index === 0} onClick={() => updateStops(swap(stopRows, index, index - 1))}>
                  <ArrowUp size={13} />
                </IconButton>
                <IconButton label="Move stop down" disabled={index === stopRows.length - 1} onClick={() => updateStops(swap(stopRows, index, index + 1))}>
                  <ArrowDown size={13} />
                </IconButton>
                <IconButton label="Remove stop" onClick={() => updateStops(stopRows.filter((_, i) => i !== index))}>
                  <X size={13} />
                </IconButton>
              </div>
            </div>
          ))}
          {errors.stops && <p className="text-[11.5px] text-[var(--sys-red)]">{errors.stops}</p>}
          <button
            type="button"
            disabled={filledStops.length >= 5}
            onClick={() => filledStops.length < 5 && updateStops([...stopRows.filter((item) => item.trim()), ''])}
            className="flex h-9 w-fit items-center gap-1.5 rounded-full bg-[var(--tint-2)] px-3 text-[12.5px] font-semibold text-ink disabled:opacity-40"
          >
            <Plus size={13} /> Add stop
          </button>
          <PlaceField
            label="Drop-off"
            value={String(draft.dropoff ?? '')}
            error={errors.dropoff}
            hint={trip === 'Hourly' ? 'Optional for hourly hire. Leave it blank if the car is as directed.' : undefined}
            onChange={(dropoff) => set({ dropoff })}
          />
        </div>

        {miles !== null && (
          <p className="rounded-[12px] bg-[color-mix(in_srgb,var(--sys-blue)_10%,transparent)] px-3 py-2 text-[12.5px] font-medium text-[var(--sys-blue-ink)]">
            About {miles} miles{filledStops.length ? ` · ${filledStops.length} stop${filledStops.length === 1 ? '' : 's'}` : ''}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Pickup date & time">
            <Input type="datetime-local" value={String(draft.pickupAt ?? '')} aria-label="Pickup date and time" onChange={(e) => set({ pickupAt: e.target.value })} />
          </Field>
          <Field label="Vehicle">
            <SelectInput value={String(draft.vehicle || 'saloon')} aria-label="Vehicle" onChange={(e) => set({ vehicle: e.target.value })}>
              {Object.entries(classNames).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </SelectInput>
          </Field>
          {trip === 'Hourly' && (
            <Field label="Hours" error={errors.hours} hint="From 1 to 24.">
              <Input type="number" min={1} max={24} step={1} value={String(draft.hours ?? '')} aria-label="Hours" invalid={!!errors.hours} onChange={(e) => set({ hours: e.target.value === '' ? '' : Number(e.target.value) })} />
            </Field>
          )}
          {trip === 'Multi-day' && (
            <Field label="Hire ends" error={errors.endsAt}>
              <Input type="datetime-local" value={String(draft.endsAt ?? '')} aria-label="Hire ends" invalid={!!errors.endsAt} onChange={(e) => set({ endsAt: e.target.value })} />
            </Field>
          )}
        </div>
      </Section>

      <Section title="Ownership" caption="Who looks after it, and how urgent it is.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Source" error={errors.source} hint={sources.length ? undefined : 'Add a source under Lead sources first.'}>
            <SelectInput value={String(draft.source ?? '')} aria-label="Source" onChange={(e) => set({ source: e.target.value })}>
              {!draft.source && <option value="">{sources.length ? 'Choose…' : 'No sources yet'}</option>}
              {sources.map((item) => <option key={item}>{item}</option>)}
            </SelectInput>
          </Field>
          <Field label="Owner" hint={staff.length ? 'Active staff from the office.' : undefined}>
            <SelectInput value={String(draft.owner || 'Unassigned')} aria-label="Owner" onChange={(e) => set({ owner: e.target.value })}>
              {owners.map((item) => <option key={item}>{item}</option>)}
            </SelectInput>
          </Field>
          <Field label="Stage" error={errors.stage}>
            <SelectInput value={String(draft.stage || 'New')} aria-label="Stage" onChange={(e) => set({ stage: e.target.value })}>
              {LEAD_STAGES.map((item) => <option key={item}>{item}</option>)}
            </SelectInput>
          </Field>
          {String(draft.stage) === 'Lost' && (
            <Field label="Lost reason" error={errors.lostReason}>
              <SelectInput value={String(draft.lostReason ?? '')} aria-label="Lost reason" onChange={(e) => set({ lostReason: e.target.value })}>
                <option value="">Choose a reason</option>
                {lostReasonOptions(leadSettings(data.forms)).map((item) => <option key={item}>{item}</option>)}
              </SelectInput>
            </Field>
          )}
          <Field label="Priority">
            <SelectInput value={String(draft.priority || 'Normal')} aria-label="Priority" onChange={(e) => set({ priority: e.target.value })}>
              {LEAD_PRIORITIES.map((item) => <option key={item}>{item}</option>)}
            </SelectInput>
          </Field>
          <Field label="Affiliate code" hint="Filled when the enquiry came from a partner link.">
            <Input value={String(draft.affiliateCode ?? '')} aria-label="Affiliate code" onChange={(e) => set({ affiliateCode: e.target.value })} />
          </Field>
          <Field label="Estimated value (£)">
            <Input type="number" min={0} step="0.01" value={String(draft.value ?? '')} aria-label="Estimated value" onChange={(e) => set({ value: e.target.value === '' ? '' : Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="Notes">
          <TextArea rows={3} value={String(draft.notes ?? '')} placeholder="What they asked for" onChange={(e) => set({ notes: e.target.value })} />
        </Field>
      </Section>
    </div>
  )
}

function Section({ title, caption, children }: { title: string; caption: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[18px] bg-[var(--tint-1)] p-3.5 shadow-[inset_0_0_0_1px_var(--hair)]">
      <h3 className="text-[13.5px] font-semibold tracking-[-0.01em]">{title}</h3>
      <p className="mt-0.5 text-[12px] text-muted">{caption}</p>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  )
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="grid size-8 place-items-center rounded-full bg-[var(--tint-2)] text-muted hover:text-ink disabled:opacity-30">
      {children}
    </button>
  )
}

function journeyMiles(pickup: string, stops: string[], dropoff: string) {
  const labels = [pickup, ...stops, dropoff].map((item) => item.trim()).filter(Boolean)
  const places = labels.map((label) => matchPlace(label))
  if (places.length < 2 || places.some((place) => !place)) return null
  let miles = 0
  for (let i = 1; i < places.length; i += 1) miles += roadMiles(places[i - 1] as Place, places[i] as Place)
  return miles
}

function swap(items: string[], from: number, to: number) {
  if (to < 0 || to >= items.length) return items
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function PlaceField({ label, value, onChange, error, hint, placeholder }: { label: string; value: string; onChange: (value: string) => void; error?: string; hint?: string; placeholder?: string }) {
  const listId = useId()
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const results = useMemo(() => (open ? searchPlaces(value) : []), [open, value])
  const custom = value.trim() && !results.some((place) => place.label.toLowerCase() === value.trim().toLowerCase())
  const options = custom ? results.length + 1 : results.length
  const known = matchPlace(value)

  useEffect(() => setActive(0), [value, open])
  useEffect(() => {
    if (!open) return
    const place = () => setRect(box.current?.getBoundingClientRect() ?? null)
    place()
    const onDoc = (event: MouseEvent) => {
      const target = event.target as Node
      if (!box.current?.contains(target) && !list.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open])

  function choose(next: string) {
    onChange(next)
    setOpen(false)
  }

  return (
    <div ref={box}>
      <Field label={label} error={error} hint={error ? undefined : known ? `${known.kind} · ${known.detail}` : hint} group>
        <div className={cn('flex h-10 items-center gap-2 rounded-[11px] bg-[var(--pt-field,var(--tint-2))] px-3 ring-1 ring-inset transition-[box-shadow,background-color] focus-within:bg-[var(--pt-field-focus,var(--raised))] focus-within:ring-2 focus-within:ring-[var(--sys-blue)]', error ? 'ring-[var(--sys-red)]' : 'ring-[var(--hair)]')}>
          <Search size={14} className="shrink-0 text-muted" />
          <input
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-label={label}
            value={value}
            placeholder={placeholder ?? 'Search airport, hotel, station or area'}
            className="w-full min-w-0 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-muted/70"
            onChange={(e) => {
              onChange(e.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setOpen(true)
                setActive((n) => Math.min(n + 1, Math.max(options - 1, 0)))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((n) => Math.max(n - 1, 0))
              } else if (e.key === 'Enter' && open) {
                e.preventDefault()
                if (custom && active === 0) choose(value.trim())
                else {
                  const place = results[custom ? active - 1 : active]
                  if (place) choose(place.label)
                }
              } else if (e.key === 'Escape' && open) {
                e.preventDefault()
                e.stopPropagation()
                setOpen(false)
              }
            }}
          />
          {value && (
            <button type="button" aria-label={`Clear ${label}`} className="text-muted hover:text-ink" onClick={() => { onChange(''); setOpen(true) }}>
              <X size={13} />
            </button>
          )}
        </div>
      </Field>
      {open && rect && createPortal(
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label}
          className="max-h-64 overflow-auto rounded-[16px] bg-[var(--raised)] p-1.5 shadow-[var(--raised-shadow)] ring-1 ring-[var(--hair)]"
          style={{ position: 'fixed', top: rect.bottom + 6, left: rect.left, width: rect.width, zIndex: 60 }}
        >
          {custom && (
            <li role="option" aria-selected={active === 0}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(0)} onClick={() => choose(value.trim())} className={cn('flex w-full items-center gap-3 rounded-[12px] px-2.5 py-2 text-left', active === 0 && 'bg-[var(--tint-2)]')}>
                <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--tint-2)] text-muted"><MapPin size={14} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium">Use “{value.trim()}”</span>
                  <span className="block text-[11.5px] text-muted">Keep this address</span>
                </span>
              </button>
            </li>
          )}
          {results.length === 0 && !custom && <li className="px-3 py-5 text-center text-[13px] text-muted">Start typing a place.</li>}
          {!value.trim() && results.length > 0 && <li className="px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Airports and stations</li>}
          {results.map((place, index) => {
            const item = custom ? index + 1 : index
            return (
              <li key={place.id} role="option" aria-selected={item === active}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(item)} onClick={() => choose(place.label)} className={cn('flex w-full items-center gap-3 rounded-[12px] px-2.5 py-2 text-left', item === active && 'bg-[var(--tint-2)]')}>
                  <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--tint-2)] text-muted"><MapPin size={14} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">{place.label}</span>
                    <span className="block truncate text-[11.5px] text-muted">{place.detail}</span>
                  </span>
                  <span className="shrink-0 text-[11px] font-semibold text-muted">{place.kind}</span>
                </button>
              </li>
            )
          })}
        </ul>,
        document.body,
      )}
    </div>
  )
}
