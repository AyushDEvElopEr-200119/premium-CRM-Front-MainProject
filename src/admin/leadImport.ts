import { LEAD_SOURCES, LEAD_STAGES, assigneeForNewLead, duplicateLead, leadNow, type LeadSettings } from './leads'
import { classNames } from './records'
import type { Rec } from './types'

export const LEAD_IMPORT_FIELDS = [
  { id: 'name', label: 'Full name' },
  { id: 'phone', label: 'Phone' },
  { id: 'email', label: 'Email' },
  { id: 'company', label: 'Company' },
  { id: 'city', label: 'City' },
  { id: 'source', label: 'Source' },
  { id: 'value', label: 'Estimated value' },
  { id: 'pickup', label: 'Pickup' },
  { id: 'dropoff', label: 'Drop-off' },
  { id: 'pickupAt', label: 'Pickup date' },
  { id: 'vehicle', label: 'Vehicle' },
  { id: 'notes', label: 'Requirement' },
  { id: 'owner', label: 'Owner' },
  { id: 'stage', label: 'Stage' },
] as const

export type LeadImportField = (typeof LEAD_IMPORT_FIELDS)[number]['id']

const ALIASES: Record<LeadImportField, string[]> = {
  name: ['name', 'full name', 'customer', 'lead', 'contact'],
  phone: ['phone', 'mobile', 'tel', 'telephone', 'phone number'],
  email: ['email', 'e-mail', 'email address'],
  company: ['company', 'organisation', 'organization'],
  city: ['city', 'town'],
  source: ['source', 'lead source', 'channel'],
  value: ['value', 'budget', 'estimated value', 'amount'],
  pickup: ['pickup', 'pick up', 'pick-up', 'from'],
  dropoff: ['dropoff', 'drop-off', 'drop off', 'destination', 'to'],
  pickupAt: ['pickup date', 'pickup at', 'travel date', 'date', 'pickup time'],
  vehicle: ['vehicle', 'car', 'class'],
  notes: ['notes', 'note', 'requirement', 'requirements', 'message', 'details'],
  owner: ['owner', 'assignee', 'assigned to', 'assigned'],
  stage: ['stage', 'status'],
}

const SOURCE_ALIASES: Record<string, (typeof LEAD_SOURCES)[number]> = {
  website: 'Website',
  web: 'Website',
  organic: 'Website',
  'google ads': 'Google Ads',
  google: 'Google Ads',
  ads: 'Google Ads',
  phone: 'Phone',
  call: 'Phone',
  referral: 'Referral',
  referred: 'Referral',
  partner: 'Partner',
  whatsapp: 'WhatsApp',
  wa: 'WhatsApp',
  event: 'Event',
  'walk-in': 'Walk-in',
  walkin: 'Walk-in',
  'walk in': 'Walk-in',
}

export const LEAD_IMPORT_SAMPLE: (string | number)[][] = [
  ['Name', 'Phone', 'Email', 'Company', 'City', 'Source', 'Budget', 'Pickup', 'Drop-off', 'Requirement'],
  ['Rahul Sharma', '919876543210', 'rahul@example.com', 'Acme Corp', 'Mumbai', 'Website', 400, 'Heathrow Airport Terminal 5', "King's Cross St Pancras", 'Airport transfer Friday evening'],
  ['Priya Patel', '919812345678', 'priya@example.com', '', 'Pune', 'Google Ads', 750, 'Brighton BN1', 'Mayfair W1J', 'Evening pickup for four'],
]

export type ParsedSheet = { headers: string[]; rows: string[][] }

export type ImportIssue = { row: number; name: string; reason: string }

/** Reads a CSV, including quoted commas and quotes. */
export function parseCsv(text: string): ParsedSheet | null {
  const source = text.replace(/^\uFEFF/, '')
  const grid: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"'
          i += 1
        } else quoted = false
      } else cell += char
      continue
    }
    if (char === '"') quoted = true
    else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i += 1
      row.push(cell)
      if (row.some((value) => value.trim())) grid.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  if (cell.length || row.length) {
    row.push(cell)
    if (row.some((value) => value.trim())) grid.push(row)
  }
  const [headers, ...rows] = grid
  if (!headers?.length) return null
  return { headers: headers.map((header) => header.trim()), rows: rows.map((line) => line.map((value) => value.trim())) }
}

/** First matching column wins, so two columns are not mapped to the same field. */
export function guessLeadMapping(headers: string[]): string[] {
  const used = new Set<string>()
  return headers.map((header) => {
    const key = header.trim().toLowerCase()
    const field = LEAD_IMPORT_FIELDS.find((item) => !used.has(item.id) && ALIASES[item.id].includes(key))
    if (!field) return ''
    used.add(field.id)
    return field.id
  })
}

export function columnSamples(rows: string[][], index: number) {
  const values = rows.map((row) => row[index] ?? '').filter(Boolean).slice(0, 2)
  return values.join(' · ')
}

function knownSource(value: string, names: string[]) {
  const key = value.trim().toLowerCase()
  if (!key) return ''
  return names.find((source) => source.toLowerCase() === key) ?? SOURCE_ALIASES[key] ?? LEAD_SOURCES.find((source) => source.toLowerCase() === key) ?? ''
}

function knownStage(value: string) {
  const key = value.trim().toLowerCase()
  return LEAD_STAGES.find((stage) => stage.toLowerCase() === key) ?? ''
}

function moneyOf(value: string) {
  const n = Number(value.replace(/[^0-9.]/g, ''))
  if (!Number.isFinite(n)) return 0
  return Math.min(10_000_000, Math.max(0, Math.round(n * 100) / 100))
}

function vehicleOf(value: string) {
  const key = value.trim().toLowerCase()
  if (!key) return 'saloon'
  if (key in classNames) return key
  const named = Object.entries(classNames).find(([, label]) => label.toLowerCase() === key)
  if (named) return named[0]
  if (key.includes('saloon') || key.includes('e-class')) return 'saloon'
  if (key.includes('first') || key.includes('s-class')) return 'executive'
  if (key.includes('van') || key.includes('mpv') || key.includes('v-class')) return 'mpv'
  if (key.includes('luxury') || key.includes('rolls')) return 'luxury'
  if (key.includes('mini') || key.includes('sprinter')) return 'minibus'
  return value.trim().slice(0, 40)
}

function pickupAtOf(value: string) {
  const text = value.trim()
  if (!text) return ''
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}T${iso[4] ?? '00'}:${iso[5] ?? '00'}`
  const local = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T](\d{1,2}):(\d{2}))?/)
  if (!local) return ''
  const pad = (part: string) => part.padStart(2, '0')
  return `${local[3]}-${pad(local[2])}-${pad(local[1])}T${pad(local[4] ?? '0')}:${local[5] ?? '00'}`
}

function taken(mapping: string[], field: LeadImportField, row: string[]) {
  const index = mapping.indexOf(field)
  return index < 0 ? '' : (row[index] ?? '').trim()
}

const emailOk = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/** Turns the mapped sheet into lead rows. Rows that cannot be saved are returned as issues. */
export function leadsFromSheet(
  sheet: ParsedSheet,
  mapping: string[],
  ctx: { leads: Rec[]; staff: string[]; settings: LeadSettings; me: string; sources?: string[] },
): { ready: Rec[]; issues: ImportIssue[] } {
  const ready: Rec[] = []
  const issues: ImportIssue[] = []
  const seen = [...ctx.leads]
  sheet.rows.forEach((row, index) => {
    const line = index + 2
    if (!row.some(Boolean)) return
    const name = taken(mapping, 'name', row).slice(0, 160)
    const email = taken(mapping, 'email', row).toLowerCase().slice(0, 191)
    if (!name) {
      issues.push({ row: line, name: email || 'This row', reason: 'Full name is empty.' })
      return
    }
    if (!emailOk(email)) {
      issues.push({ row: line, name, reason: email ? 'Email is not valid.' : 'Email is empty.' })
      return
    }
    const phone = taken(mapping, 'phone', row).slice(0, 40)
    const sourceText = taken(mapping, 'source', row)
    const sourceNames = ctx.sources ?? []
    const known = knownSource(sourceText, sourceNames)
    const fallback = sourceNames.includes(ctx.settings.defaultSource) ? ctx.settings.defaultSource : (sourceNames[0] ?? 'Website')
    const source = known || fallback
    const stage = knownStage(taken(mapping, 'stage', row)) || 'New'
    const ownerText = taken(mapping, 'owner', row)
    const ownerMatch = ctx.staff.find((person) => person.toLowerCase() === ownerText.toLowerCase())
    const owner = ownerMatch || (!ownerText ? assigneeForNewLead(ctx.settings, seen, ctx.staff) : 'Unassigned')
    const city = taken(mapping, 'city', row)
    const requirement = taken(mapping, 'notes', row)
    const extra = [
      requirement,
      city ? `City: ${city}` : '',
      sourceText && !known ? `Source: ${sourceText}` : '',
      ownerText && !ownerMatch ? `Owner: ${ownerText}` : '',
    ].filter(Boolean)
    const draft: Rec = {
      id: 0,
      name,
      email,
      phone,
      company: taken(mapping, 'company', row).slice(0, 191),
      source,
      owner,
      stage,
      value: moneyOf(taken(mapping, 'value', row)),
      pickup: taken(mapping, 'pickup', row).slice(0, 240),
      dropoff: taken(mapping, 'dropoff', row).slice(0, 240),
      pickupAt: pickupAtOf(taken(mapping, 'pickupAt', row)),
      vehicle: vehicleOf(taken(mapping, 'vehicle', row)),
      notes: extra.join('\n').slice(0, 4000),
      createdAt: leadNow(),
      priority: 'Normal',
      tripType: '',
      stops: '',
      hours: 3,
      endsAt: '',
      assignedAt: owner === 'Unassigned' ? '' : leadNow(),
      assignedBy: owner === 'Unassigned' ? '' : ctx.me,
      convertedRef: '',
    }
    if (ctx.settings.duplicateAction === 'Block') {
      const hit = duplicateLead(seen, draft, ctx.settings)
      if (hit) {
        issues.push({ row: line, name, reason: `Already a lead (${String(hit.ref || 'in this file')}, ${String(hit.name)}).` })
        return
      }
    }
    ready.push(draft)
    seen.push(draft)
  })
  return { ready, issues }
}
