import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { MapPin, Plane, X } from 'lucide-react'
import type { Brand } from '../../types'
import { searchMapPlaces, suggestMapPlaces, type PlaceSuggestion } from '../../cmsApi'
import { Field, Input } from '../../ui'
import type { Field as BlockField } from './blocks'

/** The brand of the page being built: its map (WebCMS → Maps) answers the place search. */
export const BuilderBrand = createContext<Brand>('pt')

/**
 * A place picked with the brand's map search. It stores, in the list item, the name under `key` and
 * the place's position under `<key>Lat` / `<key>Lng`, and `<key>Airport` when Google calls it an
 * airport. The website works out the distance, time and price from the two positions itself.
 */
export function PlaceField({ field, item, onPatch }: { field: BlockField; item: Record<string, unknown>; onPatch: (patch: Record<string, unknown>) => void }) {
  const brand = useContext(BuilderBrand)
  const key = field.key
  const name = typeof item[key] === 'string' ? (item[key] as string) : ''
  const lat = Number(item[`${key}Lat`])
  const lng = Number(item[`${key}Lng`])
  const linked = Number.isFinite(lat) && Number.isFinite(lng) && !!item[`${key}Lat`]
  const airport = !!item[`${key}Airport`]

  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([])
  const ticket = useRef(0)

  // Suggestions a moment after typing stops
  useEffect(() => {
    if (!open || query.trim().length < 2) return
    const mine = ++ticket.current
    const t = setTimeout(() => {
      suggestMapPlaces(brand, query.trim())
        .then((r) => {
          if (mine !== ticket.current) return
          setSuggestions(r?.suggestions ?? [])
          setError('')
        })
        .catch((e: unknown) => mine === ticket.current && setError(e instanceof Error ? e.message : 'Map search isn’t available'))
    }, 300)
    return () => clearTimeout(t)
  }, [query, open, brand])

  async function pick(s: PlaceSuggestion) {
    setBusy(true)
    setOpen(false)
    try {
      const r = await searchMapPlaces(brand, s.label, s.placeId)
      const place = r?.places?.[0] as Record<string, unknown> | undefined
      if (!place) throw new Error('That place couldn’t be found')
      const types = String(place.types ?? '')
      onPatch({
        [key]: String(place.name || s.label),
        [`${key}Lat`]: Number(place.lat),
        [`${key}Lng`]: Number(place.lng),
        [`${key}Airport`]: /\bairport\b/.test(types) || /\bairport\b/i.test(String(place.name || s.label)),
      })
      setQuery('')
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That place couldn’t be found')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Field group label={field.label} hint={error ? undefined : field.hint} error={error || undefined}>
      <div className="relative grid gap-1.5">
        <Input value={name} onChange={(e) => onPatch({ [key]: e.target.value })} placeholder="Name shown on the website" />
        <div className="relative">
          <Input
            value={query}
            placeholder={linked ? 'Search to change the place on the map…' : 'Search the map for this place…'}
            onChange={(e) => {
              setQuery(e.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
          />
          {open && query.trim().length >= 2 && suggestions.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-auto rounded-[10px] bg-[var(--raised,#fff)] p-1 shadow-lg ring-1 ring-black/10">
              {suggestions.map((s) => (
                <li key={s.placeId}>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void pick(s)} className="w-full rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[var(--tint-1)]">
                    <span className="block text-[13px] font-medium">{s.label}</span>
                    {s.detail && <span className="block text-[11.5px] text-muted">{s.detail}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="flex items-center gap-1.5 text-[11.5px] text-muted">
          {busy ? (
            'Finding the place…'
          ) : linked ? (
            <>
              {airport ? <Plane size={12} /> : <MapPin size={12} />}
              On the map at {lat.toFixed(4)}, {lng.toFixed(4)}
              {airport ? ' · airport' : ''}
              <button type="button" aria-label="Remove the map position" title="Remove the map position" className="ml-auto rounded p-0.5 hover:text-[var(--sys-red)]" onClick={() => onPatch({ [`${key}Lat`]: null, [`${key}Lng`]: null, [`${key}Airport`]: false })}>
                <X size={12} />
              </button>
            </>
          ) : (
            'Not on the map yet: time and price can’t be worked out until both ends are.'
          )}
        </p>
      </div>
    </Field>
  )
}
