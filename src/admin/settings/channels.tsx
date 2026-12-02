import { useEffect, useId, useRef, useState } from 'react'
import { Banknote, CreditCard, Eye, FlaskConical, Globe2, Landmark, Mail, MapPin, MapPinned, MessageCircle, Plus, Radio, Search, Send, Server, Smartphone, Trash2, Wallet } from 'lucide-react'
import type { MailTest, PlaceSuggestion } from '../cmsApi'
import { MailTemplatesPanel } from './MailTemplatesPanel'
import { USES, type MailTemplate } from './mailTemplates'
import { cn } from '../../components/ui'
import { SavedPlacesMap, type MapPinPlace } from './SavedPlacesMap'
import type { Brand, Rec } from '../types'
import { Button, Group, Input, RowIcon, SelectInput, Toggle } from '../ui'
import {
  COUNTRY,
  GATEWAY_LABEL,
  blankGateway,
  blankMail,
  blankMap,
  blankMessaging,
  endpointProblem,
  missingField,
  MESSAGING_PROVIDERS,
  type Gateway,
  type MessagingChannel,
  type MessagingConnection,
  type MessagingMode,
  type MessagingProvider,
  type GatewayProvider,
  type MapConnection,
  type MapScope,
  type SmtpAccount,
} from './brandConfig'

const securityLabel: Record<SmtpAccount['security'], string> = { starttls: 'STARTTLS', ssl: 'SSL', none: 'None' }

function patchAt<T>(items: T[], index: number, next: T) {
  return items.map((item, itemIndex) => (itemIndex === index ? next : item))
}

function PlaceBox({
  placeQuery,
  setPlaceQuery,
  suggestions,
  suggesting,
  searching,
  onPick,
  onSearch,
}: {
  placeQuery: string
  setPlaceQuery: (value: string) => void
  suggestions: PlaceSuggestion[]
  suggesting: boolean
  searching: boolean
  onPick: (place: PlaceSuggestion) => void
  onSearch: () => void
}) {
  const listId = useId()
  const box = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const show = open && placeQuery.trim().length >= 2 && !searching

  useEffect(() => setActive(0), [placeQuery, suggestions])
  useEffect(() => {
    const onDoc = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  function choose(place: PlaceSuggestion) {
    setOpen(false)
    onPick(place)
  }

  return (
    <div ref={box} className="relative w-full max-w-xl min-w-72 flex-1">
      <Input
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={show && suggestions[active] ? `${listId}-${active}` : undefined}
        aria-label="Place search"
        placeholder="Heathrow Airport"
        value={placeQuery}
        autoComplete="off"
        spellCheck={false}
        className="!h-9"
        onFocus={() => setOpen(true)}
        onChange={(event) => { setPlaceQuery(event.target.value); setOpen(true) }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
            setActive((index) => Math.min(index + 1, Math.max(suggestions.length - 1, 0)))
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((index) => Math.max(index - 1, 0))
          } else if (event.key === 'Enter') {
            event.preventDefault()
            if (show && suggestions[active]) choose(suggestions[active])
            else onSearch()
          } else if (event.key === 'Escape') setOpen(false)
        }}
      />
      {show && (
        <ul id={listId} role="listbox" aria-label="Place suggestions" className="absolute z-30 mt-1.5 max-h-72 w-full overflow-auto rounded-[16px] bg-[var(--raised)] p-1.5 shadow-[var(--raised-shadow)] ring-1 ring-[var(--hair)]">
          {suggesting && !suggestions.length && <li className="px-3 py-3 text-[13px] text-muted">Searching…</li>}
          {!suggesting && !suggestions.length && <li className="px-3 py-3 text-[13px] text-muted">No places match “{placeQuery.trim()}”.</li>}
          {suggestions.map((place, index) => (
            <li key={place.placeId} id={`${listId}-${index}`} role="option" aria-selected={index === active}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(place)}
                className={cn('flex w-full items-center gap-3 rounded-[12px] px-2.5 py-2 text-left', index === active && 'bg-[var(--tint-2)]')}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--tint-2)] text-muted"><MapPin size={14} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium">{place.label}</span>
                  {place.detail && <span className="block truncate text-[11.5px] text-muted">{place.detail}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function MailPanel({ brand, brandName, accounts, onChange, templates, onTemplates, dirty, signedIn, onTest }: { brand: Brand; brandName: string; accounts: SmtpAccount[]; onChange: (next: SmtpAccount[]) => void; templates: MailTemplate[]; onTemplates: (next: MailTemplate[]) => string; dirty: boolean; signedIn: boolean; onTest: (accountId: string, to: string, message: string, templateId: string) => Promise<MailTest> }) {
  return (
    <div className="flex flex-col gap-6">
    <Group title="Mail accounts" footer="Passwords stay on this brand and are not sent to the public website. The first account turned on sends every email, unless its template below names another.">
      {accounts.map((account, index) => (
        <div key={account.id} className="border-t border-[var(--hair)] first:border-t-0">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <RowIcon icon={account.enabled ? Mail : Server} color={account.enabled ? 'var(--sys-blue)' : 'var(--sys-gray)'} />
            <Input aria-label={`Mail account ${index + 1} name`} placeholder="Bookings" value={account.name} onChange={(event) => onChange(patchAt(accounts, index, { ...account, name: event.target.value }))} className="h-9 !w-44" />
            <label className="flex items-center gap-2 text-[12.5px] text-muted">
              Enabled
              <Toggle checked={account.enabled} label={`Enable ${account.name || 'mail account'}`} onChange={(enabled) => onChange(patchAt(accounts, index, { ...account, enabled }))} />
            </label>
            <button type="button" aria-label={`Remove ${account.name || 'mail account'}`} onClick={() => onChange(accounts.filter((item) => item.id !== account.id))} className="ml-auto grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
              <Trash2 size={14} />
            </button>
          </div>
          <div className="flex flex-wrap items-end gap-2 px-4 pb-3">
            <label className="flex min-w-44 flex-1 flex-col gap-1 text-[12px] text-muted">
              Server
              <Input aria-label={`Server for ${account.name || 'mail account'}`} placeholder="smtp.example.com" value={account.host} onChange={(event) => onChange(patchAt(accounts, index, { ...account, host: event.target.value }))} className="h-9" />
            </label>
            <label className="flex w-24 flex-col gap-1 text-[12px] text-muted">
              Port
              <Input aria-label={`Port for ${account.name || 'mail account'}`} inputMode="numeric" value={account.port} onChange={(event) => onChange(patchAt(accounts, index, { ...account, port: event.target.value.replace(/\D/g, '').slice(0, 5) }))} className="h-9" />
            </label>
            <label className="flex w-36 flex-col gap-1 text-[12px] text-muted">
              Security
              <SelectInput aria-label={`Security for ${account.name || 'mail account'}`} value={account.security} onChange={(event) => onChange(patchAt(accounts, index, { ...account, security: event.target.value as SmtpAccount['security'] }))}>
                {(Object.keys(securityLabel) as SmtpAccount['security'][]).map((item) => <option key={item} value={item}>{securityLabel[item]}</option>)}
              </SelectInput>
            </label>
            <label className="flex min-w-40 flex-1 flex-col gap-1 text-[12px] text-muted">
              Username
              <Input aria-label={`Username for ${account.name || 'mail account'}`} value={account.username} onChange={(event) => onChange(patchAt(accounts, index, { ...account, username: event.target.value }))} className="h-9" autoComplete="off" />
            </label>
            <label className="flex min-w-40 flex-1 flex-col gap-1 text-[12px] text-muted">
              Password
              <Input aria-label={`Password for ${account.name || 'mail account'}`} type="password" value={account.password} onChange={(event) => onChange(patchAt(accounts, index, { ...account, password: event.target.value }))} className="h-9" autoComplete="new-password" />
            </label>
            <label className="flex min-w-40 flex-1 flex-col gap-1 text-[12px] text-muted">
              From name
              <Input aria-label={`From name for ${account.name || 'mail account'}`} placeholder="Premium Transfers" value={account.fromName} onChange={(event) => onChange(patchAt(accounts, index, { ...account, fromName: event.target.value }))} className="h-9" />
            </label>
            <label className="flex min-w-52 flex-1 flex-col gap-1 text-[12px] text-muted">
              From email
              <Input aria-label={`From email for ${account.name || 'mail account'}`} type="email" placeholder="bookings@example.com" value={account.fromEmail} onChange={(event) => onChange(patchAt(accounts, index, { ...account, fromEmail: event.target.value }))} className="h-9" />
            </label>
          </div>
        </div>
      ))}
      {!accounts.length && <p className="px-4 py-3 text-[13px] text-muted">No mail accounts for this brand yet.</p>}
      <div className="border-t border-[var(--hair)] px-4 py-3">
        <Button variant="plain" disabled={accounts.length >= 10} onClick={() => onChange([...accounts, blankMail()])}><Plus size={15} /> Add mail account</Button>
      </div>
    </Group>
    <MailTemplatesPanel brand={brand} brandName={brandName} accounts={accounts} templates={templates} onChange={onTemplates} signedIn={signedIn} />
    <MailTester accounts={accounts} templates={templates} dirty={dirty} signedIn={signedIn} onTest={onTest} />
    </div>
  )
}

/** Tries a saved account: the connection alone, or with a real email. Shows each step. */
function MailTester({ accounts, templates, dirty, signedIn, onTest }: { accounts: SmtpAccount[]; templates: MailTemplate[]; dirty: boolean; signedIn: boolean; onTest: (accountId: string, to: string, message: string, templateId: string) => Promise<MailTest> }) {
  const [picked, setPicked] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [to, setTo] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState<'' | 'check' | 'send'>('')
  const [error, setError] = useState('')
  const [result, setResult] = useState<MailTest | null>(null)
  const template = templates.find((item) => item.id === templateId)
  const account = accounts.find((item) => item.id === picked) ?? accounts.find((item) => item.enabled && item.id === template?.accountId) ?? accounts.find((item) => item.enabled) ?? accounts[0]
  const blocked = !signedIn ? 'Sign in to test a mail account.' : !account ? 'Add a mail account and save first.' : dirty ? 'Save settings first: the test uses the saved account.' : ''

  async function run(kind: 'check' | 'send') {
    setResult(null)
    setError('')
    if (blocked || !account) return setError(blocked)
    if (kind === 'send' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim())) return setError('Enter the address to send the test to.')
    setBusy(kind)
    try {
      setResult(await onTest(account.id, kind === 'send' ? to.trim() : '', message.trim(), kind === 'send' ? (template?.id ?? '') : ''))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The mail account could not be tested.')
    } finally {
      setBusy('')
    }
  }

  return (
    <Group title="Test mail account" footer={account ? `Uses the saved "${account.name || account.host}" account${account.enabled ? '' : ', which is turned off'}. Check connection sends nothing.` : 'Add a mail account and save to test it.'}>
      <div className="flex flex-wrap items-end gap-2 px-4 py-3">
        {accounts.length > 1 && (
          <label className="flex w-44 flex-col gap-1 text-[12px] text-muted">
            Account
            <SelectInput aria-label="Mail account to test" value={account?.id ?? ''} onChange={(event) => { setPicked(event.target.value); setResult(null); setError('') }}>
              {accounts.map((item) => <option key={item.id} value={item.id}>{item.name || item.host || 'Mail account'}</option>)}
            </SelectInput>
          </label>
        )}
        <label className="flex w-60 flex-col gap-1 text-[12px] text-muted">
          Send to
          <Input aria-label="Test email recipient" type="email" placeholder="you@example.com" value={to} onChange={(event) => setTo(event.target.value)} className="h-9" autoComplete="email" />
        </label>
        {templates.length > 0 && (
          <label className="flex w-56 flex-col gap-1 text-[12px] text-muted">
            Email
            <SelectInput aria-label="Email to test" value={template?.id ?? ''} onChange={(event) => { setTemplateId(event.target.value); setResult(null); setError('') }}>
              <option value="">Test message</option>
              {templates.map((item) => <option key={item.id} value={item.id}>{item.name || USES[item.use].label}</option>)}
            </SelectInput>
          </label>
        )}
        {!template && <label className="flex min-w-60 flex-1 flex-col gap-1 text-[12px] text-muted">
          Message (optional)
          <Input aria-label="Test email message" placeholder="This is a test email" value={message} onChange={(event) => setMessage(event.target.value)} className="h-9" maxLength={1000} />
        </label>}
        <Button variant="plain" onClick={() => void run('check')} disabled={!!busy}>
          <Server size={14} /> {busy === 'check' ? 'Checking…' : 'Check connection'}
        </Button>
        <Button onClick={() => void run('send')} disabled={!!busy}>
          <Send size={14} /> {busy === 'send' ? 'Sending…' : 'Send test email'}
        </Button>
      </div>
      {(error || (!result && blocked)) && <p role="status" className={cn('px-4 pb-3 text-[12.5px]', error ? 'text-[var(--sys-red)]' : 'text-muted')}>{error || blocked}</p>}
      {result && (
        <div role="status" className="border-t border-[var(--hair)] px-4 py-3 text-[12.5px]">
          <p className={cn('font-semibold', result.ok ? 'text-[var(--sys-green)]' : 'text-[var(--sys-red)]')}>
            {result.ok ? (result.steps.some((step) => step.key === 'send') ? `Sent with ${result.account || 'the account'}. Look for it in the inbox, and in spam.` : `${result.account || 'The account'} works.`) : 'The test did not finish.'}
          </p>
          <ol className="mt-2 grid gap-1.5">
            {result.steps.map((step) => (
              <li key={step.key} className="flex gap-2">
                <span aria-hidden className={step.ok ? 'text-[var(--sys-green)]' : 'text-[var(--sys-red)]'}>{step.ok ? '✓' : '✕'}</span>
                <span className="min-w-0"><span className="font-medium">{step.label}{step.ok ? '' : ': failed'}</span>{step.detail && <span className="block break-words text-muted">{step.detail}</span>}</span>
              </li>
            ))}
          </ol>
          {result.note && <p className="mt-2 rounded-[10px] bg-[color-mix(in_srgb,var(--sys-orange)_12%,transparent)] px-3 py-2">{result.note}</p>}
        </div>
      )}
    </Group>
  )
}

export function MapsPanel({
  maps,
  onChange,
  regionDraft,
  setRegionDraft,
  places,
  placeQuery,
  setPlaceQuery,
  suggestions,
  suggesting,
  onPick,
  onSearch,
  searching,
  placeNote,
  hint,
  onDelete,
}: {
  maps: MapConnection[]
  onChange: (next: MapConnection[]) => void
  regionDraft: Record<string, string>
  setRegionDraft: (next: Record<string, string>) => void
  places: Rec[]
  placeQuery: string
  setPlaceQuery: (value: string) => void
  suggestions: PlaceSuggestion[]
  suggesting: boolean
  onPick: (place: PlaceSuggestion) => void
  onSearch: () => void
  searching: boolean
  placeNote: string
  hint: string
  onDelete: (row: Rec) => void
}) {
  const visible = maps.find((item) => item.visible)
  const [activePlace, setActivePlace] = useState<number | null>(null)
  const pins: MapPinPlace[] = places.flatMap((row) => {
    const lat = Number(row.lat)
    const lng = Number(row.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return []
    return [{
      id: Number(row.id),
      name: String(row.name || 'Place'),
      detail: [row.address, row.city, row.country].filter(Boolean).map(String).join(' · '),
      lat,
      lng,
    }]
  })
  return (
    <div className="flex flex-col gap-6">
      <Group title="Maps" footer="One map is visible on the website. Search uses that map’s key, keeps only the chosen countries or cities, and saves each place.">
        {maps.map((map, index) => {
          const draft = regionDraft[map.id] ?? ''
          const addRegion = () => {
            const value = map.scope === 'countries' ? draft.trim().toUpperCase() : draft.trim()
            if (map.scope === 'countries' && !COUNTRY.test(value)) return
            if (map.scope === 'cities' && value.length < 2) return
            if (map.regions.some((region) => region.toLowerCase() === value.toLowerCase())) return
            onChange(patchAt(maps, index, { ...map, regions: [...map.regions, value].slice(0, 20) }))
            setRegionDraft({ ...regionDraft, [map.id]: '' })
          }
          return (
            <div key={map.id} className="border-t border-[var(--hair)] first:border-t-0">
              <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                <RowIcon icon={map.visible ? Eye : MapPinned} color={map.visible ? 'var(--sys-green)' : 'var(--sys-gray)'} />
                <Input aria-label={`Map ${index + 1} name`} value={map.name} onChange={(event) => onChange(patchAt(maps, index, { ...map, name: event.target.value }))} className="h-9 !w-40" />
                <span className="text-[12px] font-semibold text-muted">Google</span>
                <label className="flex items-center gap-2 text-[12.5px] text-muted">
                  Visible
                  <Toggle checked={map.visible} label={`Show ${map.name || 'map'}`} onChange={(on) => onChange(maps.map((item) => ({ ...item, visible: on && item.id === map.id })))} />
                </label>
                <button type="button" aria-label={`Remove ${map.name || 'map'}`} onClick={() => onChange(maps.filter((item) => item.id !== map.id))} className="ml-auto grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="flex flex-wrap items-end gap-2 px-4 pb-3">
                <label className="flex min-w-52 flex-1 flex-col gap-1 text-[12px] text-muted">
                  Map key
                  <Input aria-label={`Key for ${map.name || 'map'}`} type="password" value={map.apiKey} onChange={(event) => onChange(patchAt(maps, index, { ...map, apiKey: event.target.value }))} className="h-9" autoComplete="new-password" />
                </label>
                <label className="flex w-48 flex-col gap-1 text-[12px] text-muted">
                  Search area
                  <SelectInput aria-label={`Search area for ${map.name || 'map'}`} value={map.scope} onChange={(event) => onChange(patchAt(maps, index, { ...map, scope: event.target.value as MapScope, regions: [] }))}>
                    <option value="all">All locations</option>
                    <option value="countries">Countries</option>
                    <option value="cities">Cities</option>
                  </SelectInput>
                </label>
                {map.scope !== 'all' && (
                  <>
                    <Input aria-label={map.scope === 'countries' ? 'Country code' : 'City'} placeholder={map.scope === 'countries' ? 'GB' : 'London'} value={draft} onChange={(event) => setRegionDraft({ ...regionDraft, [map.id]: map.scope === 'countries' ? event.target.value.toUpperCase() : event.target.value })} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addRegion() } }} className="h-9 !w-36" />
                    <Button variant="plain" onClick={addRegion}><Plus size={15} /> Add</Button>
                  </>
                )}
              </div>
              {map.scope !== 'all' && (
                <div className="flex flex-wrap gap-2 px-4 pb-3">
                  {map.regions.map((region) => (
                    <button key={region} type="button" onClick={() => onChange(patchAt(maps, index, { ...map, regions: map.regions.filter((item) => item !== region) }))} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[var(--tint-2)] px-2.5 text-[12px] font-semibold text-ink">
                      <Globe2 size={12} /> {region} <span className="text-muted">Remove</span>
                    </button>
                  ))}
                  {!map.regions.length && <p className="text-[12.5px] text-muted">{map.scope === 'countries' ? 'Add country codes such as GB or AE.' : 'Add the cities that search should keep.'}</p>}
                </div>
              )}
            </div>
          )
        })}
        {!maps.length && <p className="px-4 py-3 text-[13px] text-muted">No map for this brand yet.</p>}
        <div className="border-t border-[var(--hair)] px-4 py-3">
          <Button variant="plain" disabled={maps.length >= 5} onClick={() => onChange([...maps, blankMap()])}><Plus size={15} /> Add map</Button>
        </div>
      </Group>
      <Group clip={false} title="Saved places" footer={visible ? `Searching with ${visible.name}. Each result stores the address, city, country, latitude and longitude, and the map that found it.` : 'Turn a map on and save its key. Then a search stores the places here.'}>
        <div className="relative z-20 flex flex-wrap items-start gap-2 px-4 py-3">
          <PlaceBox placeQuery={placeQuery} setPlaceQuery={setPlaceQuery} suggestions={suggestions} suggesting={suggesting} searching={searching} onPick={onPick} onSearch={onSearch} />
          <Button variant="plain" disabled={searching || placeQuery.trim().length < 2} onClick={onSearch}><Search size={15} /> {searching ? 'Searching…' : 'Search and save'}</Button>
        </div>
        {(placeNote || hint) && <p className="px-4 pb-2 text-[12.5px] text-muted">{placeNote || hint}</p>}
        {pins.length > 0 && (
          <div className="relative z-0 mx-4 mb-3 overflow-hidden rounded-[16px] ring-1 ring-[var(--hair)]">
            <SavedPlacesMap places={pins} activeId={activePlace} apiKey={visible?.apiKey ?? ''} />
          </div>
        )}
        {places.map((row) => (
          <div key={row.id} className={cn('flex flex-wrap items-center gap-3 border-t border-[var(--hair)] px-4 py-3', activePlace === Number(row.id) && 'bg-[var(--tint-2)]')}>
            <button type="button" onClick={() => setActivePlace(Number(row.id))} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <RowIcon icon={MapPinned} color="var(--sys-teal)" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold">{String(row.name || 'Place')}</span>
                <span className="block truncate text-[12px] text-muted">{[row.address, row.city, row.country].filter(Boolean).map(String).join(' · ') || 'No address stored'}</span>
                <span className="mt-0.5 block text-[11.5px] tabular-nums text-muted">{Number(row.lat).toFixed(5)}, {Number(row.lng).toFixed(5)} · {String(row.mapName || 'Map')}</span>
              </span>
            </button>
            <button type="button" aria-label={`Remove ${String(row.name || 'place')}`} onClick={() => onDelete(row)} className="grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        {!places.length && <p className="border-t border-[var(--hair)] px-4 py-3 text-[13px] text-muted">No places saved yet.</p>}
      </Group>
    </div>
  )
}

const gatewayIcon = {
  stripe: CreditCard,
  paypal: Wallet,
  square: Landmark,
  worldpay: CreditCard,
  cash: Banknote,
  bank: Landmark,
} as const

const gatewayColor: Record<GatewayProvider, string> = {
  stripe: 'var(--sys-indigo)',
  paypal: 'var(--sys-blue)',
  square: 'var(--sys-teal)',
  worldpay: 'var(--sys-purple)',
  cash: 'var(--sys-green)',
  bank: 'var(--sys-gray)',
}

export function PaymentsPanel({ gateways, onChange }: { gateways: Gateway[]; onChange: (next: Gateway[]) => void }) {
  return (
    <Group title="Payment gateways" footer="Turn a gateway on, choose whether the customer pays before the booking or after the journey, and set its convenience fee. Secret keys stay in the admin.">
      {gateways.map((gateway, index) => {
        const Icon = gatewayIcon[gateway.provider]
        const keyed = gateway.provider !== 'cash' && gateway.provider !== 'bank'
        return (
          <div key={gateway.id} className="border-t border-[var(--hair)] first:border-t-0">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3">
              <RowIcon icon={Icon} color={gateway.enabled ? gatewayColor[gateway.provider] : 'var(--sys-gray)'} />
              <span className="w-40"><SelectInput aria-label={`Provider for ${gateway.name || 'gateway'}`} value={gateway.provider} onChange={(event) => {
                const provider = event.target.value as GatewayProvider
                onChange(patchAt(gateways, index, { ...gateway, provider, name: gateway.name.trim() ? gateway.name : GATEWAY_LABEL[provider] }))
              }}>
                {(Object.keys(GATEWAY_LABEL) as GatewayProvider[]).map((item) => <option key={item} value={item}>{GATEWAY_LABEL[item]}</option>)}
              </SelectInput></span>
              <Input aria-label={`Name for gateway ${index + 1}`} value={gateway.name} onChange={(event) => onChange(patchAt(gateways, index, { ...gateway, name: event.target.value }))} className="h-9 !w-40" />
              <label className="flex items-center gap-2 text-[12.5px] text-muted">
                Active
                <Toggle checked={gateway.enabled} label={`Activate ${gateway.name || 'gateway'}`} onChange={(enabled) => onChange(patchAt(gateways, index, { ...gateway, enabled }))} />
              </label>
              <button type="button" aria-label={`Remove ${gateway.name || 'gateway'}`} onClick={() => onChange(gateways.filter((item) => item.id !== gateway.id))} className="ml-auto grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
                <Trash2 size={14} />
              </button>
            </div>
            <div className="flex flex-wrap items-end gap-2 px-4 pb-3">
              <label className="flex w-52 flex-col gap-1 text-[12px] text-muted">
                When the customer pays
                <SelectInput aria-label={`When ${gateway.name || 'gateway'} is charged`} value={gateway.timing} onChange={(event) => onChange(patchAt(gateways, index, { ...gateway, timing: event.target.value as Gateway['timing'] }))}>
                  <option value="before">Before the booking</option>
                  <option value="after">After the journey</option>
                </SelectInput>
              </label>
              <label className="flex w-40 flex-col gap-1 text-[12px] text-muted">
                Convenience fee
                <SelectInput aria-label={`Fee type for ${gateway.name || 'gateway'}`} value={gateway.feeKind} onChange={(event) => onChange(patchAt(gateways, index, { ...gateway, feeKind: event.target.value as Gateway['feeKind'] }))}>
                  <option value="percent">Percent</option>
                  <option value="fixed">Fixed amount</option>
                </SelectInput>
              </label>
              <label className="flex w-28 flex-col gap-1 text-[12px] text-muted">
                {gateway.feeKind === 'percent' ? 'Percent' : 'Amount'}
                <Input aria-label={`Fee for ${gateway.name || 'gateway'}`} inputMode="decimal" value={gateway.fee} onChange={(event) => onChange(patchAt(gateways, index, { ...gateway, fee: event.target.value }))} className="h-9" />
              </label>
              {keyed && (
                <>
                  <label className="flex min-w-44 flex-1 flex-col gap-1 text-[12px] text-muted">
                    Publishable key
                    <Input aria-label={`Publishable key for ${gateway.name || 'gateway'}`} value={gateway.publicKey} onChange={(event) => onChange(patchAt(gateways, index, { ...gateway, publicKey: event.target.value }))} className="h-9" autoComplete="off" />
                  </label>
                  <label className="flex min-w-44 flex-1 flex-col gap-1 text-[12px] text-muted">
                    Secret key
                    <Input aria-label={`Secret key for ${gateway.name || 'gateway'}`} type="password" value={gateway.secretKey} onChange={(event) => onChange(patchAt(gateways, index, { ...gateway, secretKey: event.target.value }))} className="h-9" autoComplete="new-password" />
                  </label>
                </>
              )}
            </div>
          </div>
        )
      })}
      {!gateways.length && <p className="px-4 py-3 text-[13px] text-muted">No payment gateways for this brand yet.</p>}
      <div className="flex flex-wrap gap-2 border-t border-[var(--hair)] px-4 py-3">
        <Button variant="plain" disabled={gateways.length >= 8} onClick={() => onChange([...gateways, blankGateway()])}><Plus size={15} /> Add gateway</Button>
      </div>
    </Group>
  )
}

const MODE_LABEL: Record<MessagingMode, string> = { test: 'Test', live: 'Live' }

function CredentialColumn({ channel, row, mode, inUse, onChange }: { channel: MessagingChannel; row: MessagingConnection; mode: MessagingMode; inUse: boolean; onChange: (next: Record<string, string>) => void }) {
  const spec = MESSAGING_PROVIDERS[channel][row.provider]
  const missing = missingField(channel, row, mode)
  return (
    <div className={cn('flex min-w-0 flex-1 flex-col gap-2 rounded-[14px] p-3 ring-1', inUse ? 'bg-[var(--tint-2)] ring-[var(--sys-blue)]' : 'ring-[var(--hair)]')}>
      <p className="flex items-center gap-2 text-[12.5px] font-semibold">
        {mode === 'live' ? <Radio size={14} className="text-[var(--sys-green)]" /> : <FlaskConical size={14} className="text-[var(--sys-orange)]" />}
        {mode === 'live' ? 'Live (production) credentials' : 'Test (sandbox) credentials'}
        {inUse && <span className="ml-auto rounded-full bg-[var(--sys-blue)] px-2 py-0.5 text-[10.5px] font-semibold text-white">In use</span>}
        {!inUse && missing && <span className="ml-auto text-[11px] font-normal text-muted">Incomplete</span>}
      </p>
      {spec?.fields.map((field) => (
        <label key={field.key} className="flex flex-col gap-1 text-[12px] text-muted">
          <span>
            {field.label}
            {field.optional ? ' (optional)' : ''}
            {field.hint ? <span className="text-[11px]"> · {field.hint}</span> : null}
          </span>
          <Input
            aria-label={`${MODE_LABEL[mode]} ${field.label} for ${row.name || 'connection'}`}
            type={field.secret ? 'password' : 'text'}
            autoComplete={field.secret ? 'new-password' : 'off'}
            spellCheck={false}
            placeholder={field.placeholder}
            value={row[mode][field.key] ?? ''}
            onChange={(event) => onChange({ ...row[mode], [field.key]: event.target.value })}
            inputMode={field.kind === 'url' ? 'url' : undefined}
            invalid={field.kind === 'url' && !!endpointProblem(row[mode][field.key] ?? '')}
            className="h-9"
          />
          {field.kind === 'url' && endpointProblem(row[mode][field.key] ?? '') && <span className="text-[11px] text-[var(--sys-red)]">The endpoint URL {endpointProblem(row[mode][field.key] ?? '')}</span>}
        </label>
      ))}
      {mode === 'test' && spec && <p className="text-[11.5px] leading-[16px] text-muted">{spec.testNote}</p>}
    </div>
  )
}

/**
 * WhatsApp or SMS connections for a brand. Each has Test and Live credentials and a switch for which is used;
 * one connection is turned on at a time. Secrets stay on the server and are never sent to the website.
 */
export function MessagingPanel({
  channel,
  rows,
  onChange,
  dirty,
  signedIn,
  onTest,
}: {
  channel: MessagingChannel
  rows: MessagingConnection[]
  onChange: (next: MessagingConnection[]) => void
  dirty: boolean
  signedIn: boolean
  onTest: (to: string, message: string) => Promise<string>
}) {
  const what = channel === 'whatsapp' ? 'WhatsApp' : 'SMS'
  const providers = Object.entries(MESSAGING_PROVIDERS[channel]) as [MessagingProvider, { label: string }][]
  const [to, setTo] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const active = rows.find((row) => row.enabled)
  const blocked = !signedIn ? 'Sign in to send a test message.' : dirty ? 'Save settings first: the test uses the saved connection.' : !active ? `Turn on a ${what} connection and save first.` : ''

  async function send() {
    if (blocked) return setNote({ ok: false, text: blocked })
    if (!/^\+[1-9][\d\s()-]{6,20}$/.test(to.trim())) return setNote({ ok: false, text: 'Use the international format, like +447700900123.' })
    setSending(true)
    setNote(null)
    try {
      setNote({ ok: true, text: await onTest(to.trim(), message.trim()) })
    } catch (error) {
      setNote({ ok: false, text: error instanceof Error ? error.message : 'The message could not be sent.' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Group
        title={`${what} connections`}
        footer={`Test uses the provider’s sandbox credentials; Live sends real ${what} messages from your production account. Only one connection is on at a time. Tokens stay on the server and are never sent to the website.`}
      >
        {rows.map((row, index) => (
          <div key={row.id} className="border-t border-[var(--hair)] first:border-t-0">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3">
              <RowIcon icon={channel === 'whatsapp' ? MessageCircle : Smartphone} color={row.enabled ? (row.mode === 'live' ? 'var(--sys-green)' : 'var(--sys-orange)') : 'var(--sys-gray)'} />
              <Input aria-label={`${what} connection ${index + 1} name`} placeholder="Bookings" value={row.name} onChange={(event) => onChange(patchAt(rows, index, { ...row, name: event.target.value }))} className="h-9 !w-44" />
              <SelectInput
                aria-label={`Provider for ${row.name || 'connection'}`}
                value={row.provider}
                onChange={(event) => {
                  const provider = event.target.value as MessagingProvider
                  const fresh = blankMessaging(channel, provider)
                  const auto = !row.name.trim() || row.name === MESSAGING_PROVIDERS[channel][row.provider]?.label
                  onChange(patchAt(rows, index, { ...fresh, id: row.id, name: auto ? fresh.name : row.name, enabled: row.enabled, mode: row.mode }))
                }}
                className="!w-56"
              >
                {providers.map(([value, spec]) => <option key={value} value={value}>{spec.label}</option>)}
              </SelectInput>
              <div role="radiogroup" aria-label={`Mode for ${row.name || 'connection'}`} className="flex rounded-full bg-[var(--tint-2)] p-0.5 text-[12.5px]">
                {(['test', 'live'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={row.mode === mode}
                    onClick={() => onChange(patchAt(rows, index, { ...row, mode }))}
                    className={cn('flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition', row.mode === mode ? (mode === 'live' ? 'bg-[var(--sys-green)] text-white' : 'bg-[var(--sys-orange)] text-white') : 'text-muted hover:text-ink')}
                  >
                    {mode === 'live' ? <Radio size={13} /> : <FlaskConical size={13} />} {mode === 'live' ? 'Live' : 'Test'}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-[12.5px] text-muted">
                On
                <Toggle
                  checked={row.enabled}
                  label={`Turn on ${row.name || 'connection'}`}
                  onChange={(enabled) => onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, enabled } : enabled ? { ...item, enabled: false } : item)))}
                />
              </label>
              <button type="button" aria-label={`Remove ${row.name || 'connection'}`} onClick={() => onChange(rows.filter((item) => item.id !== row.id))} className="ml-auto grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
                <Trash2 size={14} />
              </button>
            </div>
            {row.enabled && row.mode === 'live' && (
              <p className="mx-4 mb-2 rounded-[10px] bg-[color-mix(in_srgb,var(--sys-green)_12%,transparent)] px-3 py-2 text-[12px] text-ink">Live: booking messages from this brand go to real customers and are billed by the provider.</p>
            )}
            <div className="flex flex-col gap-3 px-4 pb-4 md:flex-row">
              {(['test', 'live'] as const).map((mode) => (
                <CredentialColumn key={mode} channel={channel} row={row} mode={mode} inUse={row.mode === mode} onChange={(set) => onChange(patchAt(rows, index, { ...row, [mode]: set }))} />
              ))}
            </div>
          </div>
        ))}
        {!rows.length && <p className="px-4 py-3 text-[13px] text-muted">No {what} connection for this brand yet.</p>}
        <div className="border-t border-[var(--hair)] px-4 py-3">
          <Button variant="plain" disabled={rows.length >= 5} onClick={() => onChange([...rows, blankMessaging(channel)])}><Plus size={15} /> Add {what} connection</Button>
        </div>
      </Group>

      <Group title="Send a test message" footer={active ? `Sends with ${active.name || what} in ${active.mode === 'live' ? 'Live' : 'Test'} mode.${channel === 'whatsapp' && active.provider === 'meta' ? ' Meta sends the approved template (hello_world by default), not free text.' : ''}` : `Turn on a ${what} connection and save to test it.`}>
        <div className="flex flex-wrap items-end gap-2 px-4 py-3">
          <label className="flex w-52 flex-col gap-1 text-[12px] text-muted">
            To
            <Input aria-label="Test recipient" type="tel" placeholder="+447700900123" value={to} onChange={(event) => setTo(event.target.value)} className="h-9" />
          </label>
          <label className="flex min-w-60 flex-1 flex-col gap-1 text-[12px] text-muted">
            Message (optional)
            <Input aria-label="Test message" placeholder={`Test message from ${what} settings`} value={message} onChange={(event) => setMessage(event.target.value)} className="h-9" maxLength={1000} />
          </label>
          <Button onClick={() => void send()} disabled={sending}>
            <Send size={14} /> {sending ? 'Sending…' : 'Send test'}
          </Button>
        </div>
        {(note || blocked) && (
          <p role="status" className={cn('px-4 pb-3 text-[12.5px]', note ? (note.ok ? 'text-[var(--sys-green)]' : 'text-[var(--sys-red)]') : 'text-muted')}>
            {note?.text ?? blocked}
          </p>
        )}
      </Group>
    </div>
  )
}
