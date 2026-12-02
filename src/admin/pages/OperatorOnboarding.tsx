import { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { cn } from '../../components/ui'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { apiSend } from '../authApi'
import { useAdmin } from '../store'
import type { ServiceTier, VehicleClass } from '../types'
import { Button, Field, Input, SelectInput, Tabs, TagsInput, TextArea } from '../ui'
import { DocumentSlot } from '../operators/OperatorDocuments'
import { attachOperatorDocs, type DocKind, type OperatorDoc } from '../operatorDocsApi'

const STEPS = ['Company', 'Operational', 'Commercial', 'Compliance', 'Review'] as const

const BRANDS: { id: ServiceTier; label: string }[] = [
  { id: 'TRANSFER', label: 'Premium Transfers' },
  { id: 'ANY_CAR', label: 'AnyCar' },
  { id: 'CHAUFFEUR', label: 'PremiumChauffeur' },
]

const SERVICES = ['Airport transfer', 'Point to point', 'Hourly chauffeur', 'Events', 'Tours', 'Disposal']
const TERMS = ['Due on receipt', '7 days', '14 days', '30 days']
const PAYOUTS = ['Weekly', 'Fortnightly', 'Monthly']
const CURRENCIES = ['GBP', 'EUR', 'USD', 'AED']
const MODELS = ['Commission', 'Fixed cost', 'Hybrid'] as const
const VERIFICATION = ['Pending', 'Verified', 'Needs documents'] as const

type Draft = {
  operatorCode: string
  legalName: string
  tradingName: string
  registrationNumber: string
  vatNumber: string
  registeredAddress: string
  operationalAddress: string
  contactName: string
  email: string
  phone: string
  markets: string
  cities: string
  brands: ServiceTier[]
  services: string[]
  vehicleCategories: string[]
  fleetSize: string
  driverCount: string
  operatingHours: string
  contract: string
  rateCard: string
  paymentTerms: string
  currency: string
  commissionModel: (typeof MODELS)[number]
  commissionPercent: string
  payoutSchedule: string
  insurance: string
  insuranceExpiry: string
  licences: string
  licenceExpiry: string
  certifications: string
  certificationExpiry: string
  contracts: string
  contractExpiry: string
  verificationStatus: (typeof VERIFICATION)[number]
}

function fresh(): Draft {
  return {
    operatorCode: `OP-${Math.floor(1000 + Math.random() * 9000)}`,
    legalName: '',
    tradingName: '',
    registrationNumber: '',
    vatNumber: '',
    registeredAddress: '',
    operationalAddress: '',
    contactName: '',
    email: '',
    phone: '',
    markets: '',
    cities: '',
    brands: [],
    services: [],
    vehicleCategories: [],
    fleetSize: '',
    driverCount: '',
    operatingHours: '',
    contract: '',
    rateCard: '',
    paymentTerms: '14 days',
    currency: 'GBP',
    commissionModel: 'Commission',
    commissionPercent: '15',
    payoutSchedule: 'Monthly',
    insurance: '',
    insuranceExpiry: '',
    licences: '',
    licenceExpiry: '',
    certifications: '',
    certificationExpiry: '',
    contracts: '',
    contractExpiry: '',
    verificationStatus: 'Pending',
  }
}

function toggle<T extends string>(list: T[], id: T): T[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id]
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
type Day = (typeof DAYS)[number]
const DAY_PRESETS = [
  { value: 'all', label: 'Every day', days: [...DAYS] },
  { value: 'weekdays', label: 'Weekdays', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as Day[] },
  { value: 'weekend', label: 'Weekend', days: ['Sat', 'Sun'] as Day[] },
] as const
const CLOCK_HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'))
const CLOCK_MINUTES = ['00', '15', '30', '45']

function dayList(label: string): Day[] {
  const range = label.match(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)–(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/)
  if (range) {
    const start = DAYS.indexOf(range[1] as Day)
    const end = DAYS.indexOf(range[2] as Day)
    if (start >= 0 && end >= start) return [...DAYS.slice(start, end + 1)]
  }
  return label.split(',').map((item) => item.trim()).filter((item): item is Day => (DAYS as readonly string[]).includes(item))
}

function parseHours(value: string) {
  const match = value.trim().match(/^(.*)\s(\d{2}):(\d{2})–(\d{2}):(\d{2})$/)
  if (!match) return { days: [] as Day[], open: '06:00', close: '23:00' }
  const minute = (part: string) => (CLOCK_MINUTES.includes(part) ? part : '00')
  return { days: dayList(match[1]), open: `${match[2]}:${minute(match[3])}`, close: `${match[4]}:${minute(match[5])}` }
}

function formatHours(days: readonly Day[], open: string, close: string) {
  const ordered = DAYS.filter((day) => days.includes(day))
  if (!ordered.length) return ''
  const indexes = ordered.map((day) => DAYS.indexOf(day))
  const contiguous = indexes.every((index, position) => position === 0 || index === indexes[position - 1] + 1)
  const label = contiguous && ordered.length > 1 ? `${ordered[0]}–${ordered[ordered.length - 1]}` : ordered.join(', ')
  return `${label} ${open}–${close}`
}

function presetOf(days: readonly Day[]) {
  const found = DAY_PRESETS.find((preset) => preset.days.length === days.length && preset.days.every((day) => days.includes(day)))
  return found?.value ?? 'custom'
}

/** Hour and minute lists, shown as a digital clock. */
function DigitalTime({ label, value, onChange }: { label: string; value: string; onChange: (next: string) => void }) {
  const [hour, minute] = value.split(':')
  const pick = (nextHour: string, nextMinute: string) => onChange(`${nextHour}:${nextMinute}`)
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12.5px] font-medium text-ink/80">{label}</span>
      <div className="inline-flex h-11 items-center rounded-[11px] bg-[var(--tint-2)] px-2 ring-1 ring-inset ring-[var(--hair)]">
        <select aria-label={`${label} hour`} value={hour} onChange={(event) => pick(event.target.value, minute)} className="h-9 appearance-none bg-transparent px-1 text-center text-[20px] font-semibold tabular-nums text-ink outline-none">
          {CLOCK_HOURS.map((item) => <option key={item}>{item}</option>)}
        </select>
        <span className="text-[20px] font-semibold tabular-nums text-muted" aria-hidden>:</span>
        <select aria-label={`${label} minute`} value={CLOCK_MINUTES.includes(minute) ? minute : '00'} onChange={(event) => pick(hour, event.target.value)} className="h-9 appearance-none bg-transparent px-1 text-center text-[20px] font-semibold tabular-nums text-ink outline-none">
          {CLOCK_MINUTES.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
    </div>
  )
}

/** Day tabs, individual days, and a digital open and close time. */
function OperatingHours({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const parsed = parseHours(value)
  const [open, setOpen] = useState(parsed.open)
  const [close, setClose] = useState(parsed.close)
  const preset = presetOf(parsed.days)
  function write(days: readonly Day[], nextOpen = open, nextClose = close) {
    onChange(formatHours(days, nextOpen, nextClose))
  }
  return (
    <div className="flex flex-col gap-3">
      <Tabs
        id="operator-hours-days"
        label="Operating days"
        primary
        value={preset}
        onChange={(next) => {
          const chosen = DAY_PRESETS.find((item) => item.value === next)
          if (chosen) write(chosen.days)
        }}
        options={DAY_PRESETS.map((item) => ({ value: item.value, label: item.label }))}
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Days">
        {DAYS.map((day) => {
          const on = parsed.days.includes(day)
          return (
            <button key={day} type="button" aria-pressed={on} onClick={() => write(toggle(parsed.days, day))} className={cn('h-9 rounded-full px-3 text-[13px] font-medium ring-1', on ? 'bg-[var(--sys-blue)] text-white ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] text-ink ring-[var(--hair)] hover:bg-[var(--tint-2)]')}>
              {day}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-4">
        <DigitalTime label="Opens" value={open} onChange={(next) => { setOpen(next); write(parsed.days, next, close) }} />
        <DigitalTime label="Closes" value={close} onChange={(next) => { setClose(next); write(parsed.days, open, next) }} />
      </div>
    </div>
  )
}

/** Active fleet types for the brands chosen on this onboarding. */
function fleetTypeNames(classes: VehicleClass[], brands: ServiceTier[], signedIn: boolean) {
  const rows = (signedIn ? classes.filter((item) => item.apiId) : classes)
    .filter((item) => item.status !== 'INACTIVE' && brands.includes(item.serviceTier ?? 'TRANSFER'))
  return [...new Set(rows.map((item) => item.name.trim()).filter(Boolean))]
}

function count(value: string) {
  const n = Number(value)
  return value.trim() && Number.isInteger(n) && n >= 0 ? n : undefined
}

/** One answer from a short list. */
function Picks({ label, options, value, onChange }: { label: string; options: string[]; value: string[]; onChange: (next: string[]) => void }) {
  return (
    <Field label={label} group>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = value.includes(option)
          return (
            <button key={option} type="button" aria-pressed={on} onClick={() => onChange(toggle(value, option))} className={cn('h-9 rounded-full px-3 text-[13px] font-medium ring-1', on ? 'bg-[var(--sys-blue)] text-white ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] text-ink ring-[var(--hair)] hover:bg-[var(--tint-2)]')}>
              {option}
            </button>
          )
        })}
      </div>
    </Field>
  )
}

function tooLong(value: string, max: number, label: string) {
  return value.trim().length > max ? `${label} can be at most ${max} characters` : ''
}

function issue(step: number, draft: Draft) {
  if (step === 0) {
    if (draft.legalName.trim().length < 2) return 'Enter the legal name'
    if (draft.tradingName.trim().length < 2) return 'Enter the trading name'
    const company = tooLong(draft.legalName, 191, 'Legal name')
      || tooLong(draft.tradingName, 120, 'Trading name')
      || tooLong(draft.registrationNumber, 80, 'Registration number')
      || tooLong(draft.vatNumber, 40, 'Tax / VAT')
      || tooLong(draft.registeredAddress, 500, 'Registered address')
      || tooLong(draft.operationalAddress, 500, 'Operational address')
      || tooLong(draft.contactName, 120, 'Contact name')
      || tooLong(draft.operatorCode, 40, 'Operator ID')
    if (company) return company
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) return 'Enter a contact email'
    if (draft.phone.trim() && draft.phone.trim().length > 20) return 'Phone can be at most 20 characters'
    if (!draft.operatorCode.trim()) return 'Enter an operator ID'
  }
  if (step === 1) {
    if (!draft.brands.length) return 'Choose at least one brand'
    const operations = tooLong(draft.markets, 500, 'Markets')
      || tooLong(draft.cities, 500, 'Cities')
      || tooLong(draft.services.join(', '), 500, 'Services')
      || tooLong(draft.vehicleCategories.join(', '), 500, 'Vehicle categories')
      || tooLong(draft.operatingHours, 120, 'Operating hours')
    if (operations) return operations
  }
  if (step === 2) {
    const commercial = tooLong(draft.contract, 200, 'Contract') || tooLong(draft.rateCard, 200, 'Rate card')
    if (commercial) return commercial
    if (!CURRENCIES.includes(draft.currency)) return 'Choose a currency'
    const percent = Number(draft.commissionPercent)
    if (draft.commissionModel !== 'Fixed cost' && !(percent >= 0 && percent <= 100)) return 'Commission is a percentage from 0 to 100'
  }
  if (step === 3) {
    return tooLong(draft.insurance, 200, 'Insurance')
      || tooLong(draft.licences, 200, 'Licences')
      || tooLong(draft.certifications, 200, 'Certifications')
      || tooLong(draft.contracts, 200, 'Contracts')
  }
  return ''
}

function profileOf(draft: Draft) {
  const rows: [string, string | number][] = [
    ['operatorCode', draft.operatorCode.trim()],
    ['tradingName', draft.tradingName.trim()],
    ['registrationNumber', draft.registrationNumber.trim()],
    ['vatNumber', draft.vatNumber.trim()],
    ['registeredAddress', draft.registeredAddress.trim()],
    ['operationalAddress', draft.operationalAddress.trim()],
    ['contactName', draft.contactName.trim()],
    ['markets', draft.markets.trim()],
    ['cities', draft.cities.trim()],
    ['brands', draft.brands.map((id) => BRANDS.find((item) => item.id === id)?.label ?? id).join(', ')],
    ['services', draft.services.join(', ')],
    ['vehicleCategories', draft.vehicleCategories.join(', ')],
    ['operatingHours', draft.operatingHours.trim()],
    ['contract', draft.contract.trim()],
    ['rateCard', draft.rateCard.trim()],
    ['paymentTerms', draft.paymentTerms],
    ['currency', draft.currency],
    ['commissionModel', draft.commissionModel],
    ['payoutSchedule', draft.payoutSchedule],
    ['insurance', draft.insurance.trim()],
    ['licences', draft.licences.trim()],
    ['certifications', draft.certifications.trim()],
    ['contracts', draft.contracts.trim()],
    ['insuranceExpiry', draft.insuranceExpiry],
    ['licenceExpiry', draft.licenceExpiry],
    ['certificationExpiry', draft.certificationExpiry],
    ['contractExpiry', draft.contractExpiry],
    ['verificationStatus', draft.verificationStatus],
  ]
  const profile: Record<string, string | number> = {}
  for (const [key, value] of rows) if (value !== '') profile[key] = value
  const fleetSize = count(draft.fleetSize)
  const driverCount = count(draft.driverCount)
  if (fleetSize !== undefined) profile.fleetSize = fleetSize
  if (driverCount !== undefined) profile.driverCount = driverCount
  return profile
}

const REVIEW: { title: string; rows: (draft: Draft) => [string, string][] }[] = [
  {
    title: 'Company',
    rows: (draft) => [
      ['Operator ID', draft.operatorCode],
      ['Legal name', draft.legalName],
      ['Trading name', draft.tradingName],
      ['Registration number', draft.registrationNumber],
      ['Tax / VAT', draft.vatNumber],
      ['Registered address', draft.registeredAddress],
      ['Operational address', draft.operationalAddress],
      ['Contact', [draft.contactName, draft.email, draft.phone].filter(Boolean).join(' · ')],
    ],
  },
  {
    title: 'Operational',
    rows: (draft) => [
      ['Markets', draft.markets],
      ['Cities', draft.cities],
      ['Brands', draft.brands.map((id) => BRANDS.find((item) => item.id === id)?.label ?? id).join(', ')],
      ['Services', draft.services.join(', ')],
      ['Vehicle categories', draft.vehicleCategories.join(', ')],
      ['Fleet size', draft.fleetSize],
      ['Driver count', draft.driverCount],
      ['Operating hours', draft.operatingHours],
    ],
  },
  {
    title: 'Commercial',
    rows: (draft) => [
      ['Contract', draft.contract],
      ['Rate card', draft.rateCard],
      ['Payment terms', draft.paymentTerms],
      ['Currency', draft.currency],
      ['Commission / cost', draft.commissionModel === 'Fixed cost' ? 'Fixed cost' : `${draft.commissionModel} · ${draft.commissionPercent}%`],
      ['Payout schedule', draft.payoutSchedule],
    ],
  },
  {
    title: 'Compliance',
    rows: (draft) => [
      ['Insurance', [draft.insurance, draft.insuranceExpiry].filter(Boolean).join(' · ')],
      ['Licences', [draft.licences, draft.licenceExpiry].filter(Boolean).join(' · ')],
      ['Certifications', [draft.certifications, draft.certificationExpiry].filter(Boolean).join(' · ')],
      ['Contracts', [draft.contracts, draft.contractExpiry].filter(Boolean).join(' · ')],
      ['Verification', draft.verificationStatus],
    ],
  },
]

/** Supervision wizard that onboards one operator across company, operations, commercial terms and compliance. */
export default function OperatorOnboarding({ go }: { go: (id: string) => void }) {
  const { actions, session, data, notify } = useAdmin()
  const [step, setStep] = useState(0)
  const [unlocked, setUnlocked] = useState(0)
  const [draft, setDraft] = useState<Draft>(fresh)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  // Files uploaded on the Compliance step; they join the operator when it is saved
  const [docs, setDocs] = useState<OperatorDoc[]>([])
  const upsertDoc = (doc: OperatorDoc) => setDocs((all) => [...all.filter((d) => d.id !== doc.id), doc])
  const dropDoc = (id: string) => setDocs((all) => all.filter((d) => d.id !== id))
  const slot = (kind: DocKind) => (
    <div className="sm:col-span-2 -mt-1 mb-1">
      <DocumentSlot kind={kind} docs={docs.filter((d) => d.kind === kind)} signer={{ name: draft.contactName.trim(), email: draft.email.trim() }} onUploaded={upsertDoc} onChanged={upsertDoc} onRemoved={dropDoc} />
    </div>
  )
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }))
  const categories = fleetTypeNames(data.classes, draft.brands, !!session?.apiId)

  function next() {
    const problem = issue(step, draft)
    if (problem) {
      setError(problem)
      return
    }
    setError('')
    const following = Math.min(step + 1, STEPS.length - 1)
    setUnlocked((current) => Math.max(current, following))
    setStep(following)
  }

  async function save() {
    const problem = [0, 1, 2].map((index) => issue(index, draft)).find(Boolean)
    if (problem) {
      setError(problem)
      return
    }
    if (!session?.apiId) {
      setError('Sign in before onboarding an operator.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const percent = Number(draft.commissionPercent)
      const created = await apiSend<{ id: string }>('/api/v1/operators', {
        method: 'POST',
        body: JSON.stringify({
          name: draft.tradingName.trim(),
          legalName: draft.legalName.trim(),
          email: draft.email.trim().toLowerCase(),
          phone: draft.phone.trim() || undefined,
          commissionBps: draft.commissionModel === 'Fixed cost' ? 0 : Math.round((Number.isFinite(percent) ? percent : 0) * 100),
          serviceTiers: draft.brands,
          status: draft.verificationStatus === 'Verified' ? 'ACTIVE' : 'PENDING',
          profile: profileOf(draft),
        }),
      })
      if (docs.length && created?.id) {
        try {
          await attachOperatorDocs(docs.map((d) => d.id), created.id)
        } catch {
          notify('The operator was saved, but its files couldn’t be attached. Open the operator and upload them again.', 'error')
        }
      }
      await actions.reloadFleet()
      go('operators/all')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The operator could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="mx-auto flex w-full max-w-[960px] flex-col gap-4" onSubmit={(event) => { event.preventDefault(); if (step === STEPS.length - 1) void save(); else next() }}>
      <Reveal>
        <ol className="no-scrollbar flex gap-2 overflow-x-auto" aria-label="Onboarding steps">
          {STEPS.map((label, index) => {
            const done = index < step
            const on = index === step
            return (
              <li key={label} className="min-w-[7.5rem] flex-1">
                <button
                  type="button"
                  disabled={index > unlocked}
                  onClick={() => { if (index > unlocked) return; setError(''); setStep(index) }}
                  className={cn('flex h-10 w-full items-center justify-center gap-1.5 rounded-full px-2 text-[12.5px] font-semibold', on && 'bg-[var(--sys-blue)] text-white', done && 'bg-[color-mix(in_srgb,var(--sys-blue)_12%,transparent)] text-[var(--sys-blue)]', !on && !done && 'bg-[var(--tint-2)] text-muted')}
                >
                  <span className={cn('grid size-5 place-items-center rounded-full text-[11px]', on ? 'bg-white/20' : 'bg-[var(--tint-3)]')}>{done ? <Check size={12} /> : index + 1}</span>
                  {label}
                </button>
              </li>
            )
          })}
        </ol>
      </Reveal>

      {step === 0 && (
        <Reveal>
          <Widget title="Company" caption="Who the operator is, and how to reach them.">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Operator ID" hint="A reference for this onboarding. The system also keeps its own id.">
                <Input value={draft.operatorCode} onChange={(event) => set('operatorCode', event.target.value.slice(0, 40))} />
              </Field>
              <Field label="Registration number">
                <Input value={draft.registrationNumber} onChange={(event) => set('registrationNumber', event.target.value)} placeholder="12345678" />
              </Field>
              <Field label="Legal name">
                <Input value={draft.legalName} onChange={(event) => set('legalName', event.target.value)} placeholder="Northstar Cars Ltd" />
              </Field>
              <Field label="Trading name">
                <Input value={draft.tradingName} onChange={(event) => set('tradingName', event.target.value)} placeholder="Northstar" />
              </Field>
              <Field label="Tax / VAT" className="sm:col-span-2">
                <Input value={draft.vatNumber} onChange={(event) => set('vatNumber', event.target.value)} placeholder="GB123456789" />
              </Field>
              <Field label="Registered address">
                <TextArea rows={3} value={draft.registeredAddress} onChange={(event) => set('registeredAddress', event.target.value)} />
              </Field>
              <Field label="Operational address">
                <TextArea rows={3} value={draft.operationalAddress} onChange={(event) => set('operationalAddress', event.target.value)} />
              </Field>
              <Field label="Contact name">
                <Input value={draft.contactName} onChange={(event) => set('contactName', event.target.value)} />
              </Field>
              <Field label="Email">
                <Input type="email" value={draft.email} onChange={(event) => set('email', event.target.value)} />
              </Field>
              <Field label="Phone" hint="Up to 20 characters, for example +442079460000">
                <Input type="tel" value={draft.phone} onChange={(event) => set('phone', event.target.value)} />
              </Field>
            </div>
          </Widget>
        </Reveal>
      )}

      {step === 1 && (
        <Reveal>
          <Widget title="Operational" caption="Where they work, which brands they serve, and the fleet they can send.">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Markets" hint="Type one, then comma or Enter" group>
                <TagsInput label="Markets" value={draft.markets} placeholder="United Kingdom" onChange={(value) => set('markets', value)} />
              </Field>
              <Field label="Cities" hint="Type one, then comma or Enter" group>
                <TagsInput label="Cities" value={draft.cities} placeholder="London" onChange={(value) => set('cities', value)} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Brands" group>
                  <div className="flex flex-wrap gap-2">
                    {BRANDS.map((brand) => {
                      const on = draft.brands.includes(brand.id)
                      return (
                        <button key={brand.id} type="button" aria-pressed={on} onClick={() => {
                          const brands = toggle(draft.brands, brand.id)
                          const allowed = new Set(fleetTypeNames(data.classes, brands, !!session?.apiId))
                          setDraft((current) => ({ ...current, brands, vehicleCategories: current.vehicleCategories.filter((name) => allowed.has(name)) }))
                        }} className={cn('h-9 rounded-full px-3 text-[13px] font-medium ring-1', on ? 'bg-[var(--sys-blue)] text-white ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] text-ink ring-[var(--hair)] hover:bg-[var(--tint-2)]')}>
                          {brand.label}
                        </button>
                      )
                    })}
                  </div>
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Picks label="Services" options={SERVICES} value={draft.services} onChange={(services) => set('services', services)} />
              </div>
              <div className="sm:col-span-2">
                <Picks label="Vehicle categories" options={categories} value={draft.vehicleCategories} onChange={(vehicleCategories) => set('vehicleCategories', vehicleCategories)} />
                <p className="mt-1.5 text-[11.5px] text-muted">{draft.brands.length ? (categories.length ? 'Fleet types saved for the selected brands.' : 'No fleet types saved for these brands.') : 'Choose a brand to see its fleet types.'}</p>
              </div>
              <Field label="Fleet size">
                <Input type="number" min={0} value={draft.fleetSize} onChange={(event) => set('fleetSize', event.target.value)} />
              </Field>
              <Field label="Driver count">
                <Input type="number" min={0} value={draft.driverCount} onChange={(event) => set('driverCount', event.target.value)} />
              </Field>
              <Field label="Operating hours" className="sm:col-span-2" group hint="Choose the days, then the opening and closing time.">
                <OperatingHours value={draft.operatingHours} onChange={(operatingHours) => set('operatingHours', operatingHours)} />
              </Field>
            </div>
          </Widget>
        </Reveal>
      )}

      {step === 2 && (
        <Reveal>
          <Widget title="Commercial" caption="The contract, the rate, and when they are paid.">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Contract">
                <Input value={draft.contract} onChange={(event) => set('contract', event.target.value)} placeholder="Partner agreement 2026" />
              </Field>
              <Field label="Rate card">
                <Input value={draft.rateCard} onChange={(event) => set('rateCard', event.target.value)} placeholder="Standard transfer card" />
              </Field>
              <Field label="Payment terms">
                <SelectInput value={draft.paymentTerms} onChange={(event) => set('paymentTerms', event.target.value)}>
                  {TERMS.map((item) => <option key={item}>{item}</option>)}
                </SelectInput>
              </Field>
              <Field label="Currency">
                <SelectInput value={draft.currency} onChange={(event) => set('currency', event.target.value)}>
                  {CURRENCIES.map((item) => <option key={item}>{item}</option>)}
                </SelectInput>
              </Field>
              <Field label="Commission / cost model">
                <SelectInput value={draft.commissionModel} onChange={(event) => set('commissionModel', event.target.value as Draft['commissionModel'])}>
                  {MODELS.map((item) => <option key={item}>{item}</option>)}
                </SelectInput>
              </Field>
              <Field label="Commission %" hint="Used when the model is commission or hybrid. 15 is 15%.">
                <Input type="number" min={0} max={100} value={draft.commissionPercent} onChange={(event) => set('commissionPercent', event.target.value)} disabled={draft.commissionModel === 'Fixed cost'} />
              </Field>
              <Field label="Payout schedule">
                <SelectInput value={draft.payoutSchedule} onChange={(event) => set('payoutSchedule', event.target.value)}>
                  {PAYOUTS.map((item) => <option key={item}>{item}</option>)}
                </SelectInput>
              </Field>
            </div>
          </Widget>
        </Reveal>
      )}

      {step === 3 && (
        <Reveal>
          <Widget title="Compliance" caption="Documents and their files, the date each one expires, and whether this operator is verified. Contracts can be sent for signature or signed here.">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Insurance">
                <Input value={draft.insurance} onChange={(event) => set('insurance', event.target.value)} placeholder="Policy number" />
              </Field>
              <Field label="Insurance expiry">
                <Input type="date" value={draft.insuranceExpiry} onChange={(event) => set('insuranceExpiry', event.target.value)} />
              </Field>
              {slot('INSURANCE')}
              <Field label="Licences">
                <Input value={draft.licences} onChange={(event) => set('licences', event.target.value)} placeholder="Operator licence" />
              </Field>
              <Field label="Licence expiry">
                <Input type="date" value={draft.licenceExpiry} onChange={(event) => set('licenceExpiry', event.target.value)} />
              </Field>
              {slot('LICENCE')}
              <Field label="Certifications">
                <Input value={draft.certifications} onChange={(event) => set('certifications', event.target.value)} />
              </Field>
              <Field label="Certification expiry">
                <Input type="date" value={draft.certificationExpiry} onChange={(event) => set('certificationExpiry', event.target.value)} />
              </Field>
              {slot('CERTIFICATION')}
              <Field label="Contracts">
                <Input value={draft.contracts} onChange={(event) => set('contracts', event.target.value)} placeholder="Signed contract reference" />
              </Field>
              <Field label="Contract expiry">
                <Input type="date" value={draft.contractExpiry} onChange={(event) => set('contractExpiry', event.target.value)} />
              </Field>
              {slot('CONTRACT')}
              <Field label="Verification status">
                <SelectInput value={draft.verificationStatus} onChange={(event) => set('verificationStatus', event.target.value as Draft['verificationStatus'])}>
                  {VERIFICATION.map((item) => <option key={item}>{item}</option>)}
                </SelectInput>
              </Field>
            </div>
          </Widget>
        </Reveal>
      )}

      {step === 4 && (
        <Reveal>
          <Widget title="Review" caption="Check the onboarding, then save the operator.">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {REVIEW.map((group) => (
                <section key={group.title} className="rounded-[16px] bg-[var(--tint-1)] p-4">
                  <h3 className="text-[13px] font-semibold">{group.title}</h3>
                  <dl className="mt-2 flex flex-col gap-1.5">
                    {group.rows(draft).filter(([, value]) => value.trim()).map(([label, value]) => (
                      <div key={label} className="grid grid-cols-[9.5rem_minmax(0,1fr)] gap-2 text-[13px]">
                        <dt className="text-muted">{label}</dt>
                        <dd className="min-w-0 whitespace-pre-wrap">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          </Widget>
        </Reveal>
      )}

      {error && <p className="px-1 text-[13px] text-[var(--sys-red)]">{error}</p>}

      <div className="flex items-center gap-2">
        <Button type="button" variant="plain" onClick={() => (step === 0 ? go('operators/all') : (setError(''), setStep((current) => current - 1)))}>
          {step === 0 ? 'Cancel' : 'Back'}
        </Button>
        <Button type="submit" className="ml-auto" disabled={saving}>
          {step < STEPS.length - 1 ? <>Continue <ArrowRight size={15} /></> : saving ? 'Saving…' : 'Onboard operator'}
        </Button>
      </div>
    </form>
  )
}
