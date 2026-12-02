import type { Val } from './types'

// Shared lead-management values. Kept free of UI imports so the sample data can use them.

export const LEAD_STAGES = ['New', 'Contacted', 'Qualified', 'Requirement', 'Quote', 'Negotiation', 'Verbal confirmation', 'Won', 'Lost'] as const
export const OPPORTUNITY_STAGES = ['Requirement', 'Quote', 'Negotiation', 'Verbal confirmation', 'Won', 'Lost'] as const
export const DEFAULT_LOST_REASONS = ['Price', 'Competitor', 'No response', 'Requirement cancelled', 'Date unavailable', 'Service unavailable', 'Payment issue', 'Other'] as const
export const LEAD_SOURCES = ['Website', 'Google Ads', 'Phone', 'Referral', 'Partner', 'WhatsApp', 'Event', 'Walk-in'] as const

/** Active lead sources, in the order they are saved. The current value stays available when a lead already uses a source that is off. */
export function leadSourceNames(rows: { [key: string]: Val | undefined }[] | undefined, current = '') {
  const names: string[] = []
  for (const row of rows ?? []) {
    if (row.active === false) continue
    const name = String(row.name ?? '').trim()
    if (name && !names.includes(name)) names.push(name)
  }
  const extra = current.trim()
  if (extra && !names.includes(extra)) names.push(extra)
  return names
}
/** Kept for the offline sample generator. Live assignment uses staff from the API. */
export const LEAD_OWNERS = ['Unassigned', 'Demo Admin', 'Rachel Moore', 'Kevin Doyle', 'Anita Sharma'] as const
export const LEAD_CHANNELS = ['Organic', 'Paid', 'Direct', 'Partner', 'Event'] as const

/** Where a saved source can be connected. The id is what the API stores. */
export const SOURCE_CONNECTORS = [
  { id: 'website', label: 'Website', detail: 'Form on your site', link: 'Form link', account: 'Form name' },
  { id: 'gmail', label: 'Gmail', detail: 'Enquiry mailbox', link: 'Inbox link', account: 'Mailbox' },
  { id: 'google-ads', label: 'Google Ads', detail: 'Lead form ads', link: 'Form link', account: 'Account ID' },
  { id: 'facebook', label: 'Facebook', detail: 'Page lead ads', link: 'Page link', account: 'Page name' },
  { id: 'instagram', label: 'Instagram', detail: 'Profile lead ads', link: 'Profile link', account: 'Username' },
  { id: 'whatsapp', label: 'WhatsApp', detail: 'Business chat', link: 'Chat link', account: 'Business number' },
  { id: 'linkedin', label: 'LinkedIn', detail: 'Lead gen forms', link: 'Page link', account: 'Page name' },
  { id: 'webhook', label: 'Webhook', detail: 'Another system posts leads', link: 'Webhook link', account: 'System name' },
  { id: 'custom', label: 'Custom API', detail: 'Your own key and link', link: 'API link', account: 'Account' },
] as const

export type SourceConnectorId = (typeof SOURCE_CONNECTORS)[number]['id']

export function connectorLabel(id: string) {
  return SOURCE_CONNECTORS.find((item) => item.id === id)?.label ?? ''
}

export function connectorLinkError(value: string) {
  const link = value.trim()
  if (!link) return ''
  if (/^https?:\/\/\S+$/i.test(link) || /^mailto:\S+$/i.test(link)) return ''
  return 'Use a full link, starting with https://'
}
export const LEAD_PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'] as const
export const LEAD_FEEDBACK = ['Good lead', 'Fake lead', 'Wrong number', 'Low budget'] as const
export const leadFeedbackColor: Record<(typeof LEAD_FEEDBACK)[number], string> = {
  'Good lead': 'var(--sys-green)',
  'Fake lead': 'var(--sys-red)',
  'Wrong number': 'var(--sys-orange)',
  'Low budget': 'var(--sys-gray)',
}
export const TRIP_TYPES = ['One way', 'Hourly', 'Multi-day'] as const
export const ACTIVITY_TYPES = ['Call', 'Email', 'Meeting', 'Note', 'WhatsApp', 'SMS', 'Task'] as const
export const ACTIVITY_OUTCOMES = ['Planned', 'Done', 'No answer', 'Follow-up'] as const

export const leadStageColor: Record<(typeof LEAD_STAGES)[number], string> = {
  New: 'var(--sys-orange)',
  Contacted: 'var(--sys-blue)',
  Qualified: 'var(--sys-teal)',
  Requirement: 'var(--sys-purple)',
  Quote: 'var(--sys-purple)',
  Negotiation: 'var(--sys-indigo)',
  'Verbal confirmation': 'var(--sys-pink)',
  Won: 'var(--sys-green)',
  Lost: 'var(--sys-gray)',
}

/** Next LD- reference, from the highest existing number so a deleted row cannot be reused. */
export function nextLeadRef(rows: ReadonlyArray<Record<string, unknown>>) {
  const n = rows.reduce((max, row) => {
    const num = Number(String(row.ref ?? '').replace(/\D/g, ''))
    return Number.isFinite(num) ? Math.max(max, num) : max
  }, 2400)
  return `LD-${n + 1}`
}

export type LeadSettings = {
  defaultSource: string
  defaultOwner: string
  autoAssign: string
  duplicateCheck: boolean
  duplicateMatch: string
  duplicateAction: string
  responseHours: number
  responseRemind: boolean
  escalateAfterHours: number
  escalateTo: string
  followUp: boolean
  followUpDays: number
  followUpChannel: string
  staleDays: number
  staleAction: string
  qualifyPhone: boolean
  qualifyJourney: boolean
  qualifyDate: boolean
  qualifyMinValue: number
  convertNeedsQuote: boolean
  lostReason: boolean
  lostReasons: string
}

const text = (v: Val | undefined, fallback: string) => (v === undefined || v === null || v === '' ? fallback : String(v))
const flag = (v: Val | undefined, fallback: boolean) => (v === undefined || v === null ? fallback : !!v)
const num = (v: Val | undefined, fallback: number) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

/** Saved Lead Settings, with the same defaults the settings page starts from. */
export function leadSettings(forms: Record<string, Record<string, Val>> | undefined): LeadSettings {
  const f = forms?.leads ?? {}
  return {
    defaultSource: text(f.defaultSource, 'Website'),
    defaultOwner: text(f.defaultOwner, 'Unassigned'),
    autoAssign: text(f.autoAssign, 'Leave unassigned'),
    duplicateCheck: flag(f.duplicateCheck, true),
    duplicateMatch: text(f.duplicateMatch, 'Email or phone'),
    duplicateAction: text(f.duplicateAction, 'Warn and allow'),
    responseHours: num(f.responseHours, 1),
    responseRemind: flag(f.responseRemind, true),
    escalateAfterHours: num(f.escalateAfterHours, 4),
    escalateTo: text(f.escalateTo, 'Sales manager'),
    followUp: flag(f.followUp, true),
    followUpDays: num(f.followUpDays, 2),
    followUpChannel: text(f.followUpChannel, 'Task'),
    staleDays: num(f.staleDays, 14),
    staleAction: text(f.staleAction, 'Notify owner'),
    qualifyPhone: flag(f.qualifyPhone, false),
    qualifyJourney: flag(f.qualifyJourney, false),
    qualifyDate: flag(f.qualifyDate, false),
    qualifyMinValue: num(f.qualifyMinValue, 0),
    convertNeedsQuote: flag(f.convertNeedsQuote, false),
    lostReason: flag(f.lostReason, true),
    lostReasons: text(f.lostReasons, DEFAULT_LOST_REASONS.join('\n')),
  }
}

type LeadLike = { [key: string]: string | number | boolean | null | undefined }

/** Active staff names, in alphabetical order. */
export function staffNames(people: readonly { name?: string; active?: boolean }[]) {
  return [...new Set(people.filter((person) => person.active !== false && String(person.name ?? '').trim()).map((person) => String(person.name).trim()))].sort((a, b) => a.localeCompare(b))
}

/** Unassigned, then active staff. A saved owner who is no longer on staff stays visible so the value is not lost. */
export function ownerChoices(people: readonly { name?: string; active?: boolean }[], current = '', unassigned = true) {
  const names = staffNames(people)
  const saved = current.trim()
  const extra = saved && saved !== 'Unassigned' && !names.includes(saved) ? [saved] : []
  return [...(unassigned ? ['Unassigned'] : []), ...names, ...extra]
}

/** Owner for a brand-new lead, from the assignment rule and the live staff list. */
export function assigneeForNewLead(settings: LeadSettings, leads: readonly LeadLike[], people: readonly string[] = []) {
  if (settings.autoAssign === 'Default owner') {
    const owner = settings.defaultOwner || 'Unassigned'
    if (owner !== 'Unassigned' && people.length && !people.includes(owner)) return 'Unassigned'
    return owner || 'Unassigned'
  }
  if (settings.autoAssign !== 'Round robin' || !people.length) return 'Unassigned'
  const open = leads.filter((r) => r.stage !== 'Won' && r.stage !== 'Lost')
  return [...people].sort((a, b) => open.filter((r) => r.owner === a).length - open.filter((r) => r.owner === b).length || a.localeCompare(b))[0]
}

/** Another open-or-closed lead with the same email or phone, when duplicate checking is on. */
export function duplicateLead(rows: readonly LeadLike[], draft: LeadLike, settings: LeadSettings) {
  if (!settings.duplicateCheck) return undefined
  const email = String(draft.email ?? '').trim().toLowerCase()
  const phone = String(draft.phone ?? '').replace(/\s/g, '')
  // The same person may enquire with two brands, so duplicates are counted within one brand
  const brand = String(draft.brand ?? '')
  return rows.find((r) => {
    if (brand && r.brand && String(r.brand) !== brand) return false
    const sameEmail = !!email && String(r.email ?? '').trim().toLowerCase() === email
    const samePhone = !!phone && String(r.phone ?? '').replace(/\s/g, '') === phone
    if (settings.duplicateMatch === 'Email') return sameEmail
    if (settings.duplicateMatch === 'Phone') return samePhone
    return sameEmail || samePhone
  })
}

/** Why Qualify should wait, or an empty string when the lead meets the rules. */
export function qualificationIssue(lead: LeadLike, settings: LeadSettings) {
  if (settings.qualifyPhone && !String(lead.phone ?? '').trim()) return 'Add a phone number before qualifying this lead.'
  if (settings.qualifyJourney && (!String(lead.pickup ?? '').trim() || !String(lead.dropoff ?? '').trim())) return 'Add the pickup and drop-off before qualifying this lead.'
  if (settings.qualifyDate && !String(lead.pickupAt ?? '').trim()) return 'Add the travel date before qualifying this lead.'
  if (settings.qualifyMinValue > 0 && Number(lead.value) < settings.qualifyMinValue) return `Estimated value needs to be at least £${settings.qualifyMinValue} before qualifying.`
  return ''
}

/** Why Convert should wait, or an empty string when a quotation is not required or one exists. */
export function conversionIssue(lead: LeadLike, settings: LeadSettings, quotations: readonly LeadLike[]) {
  if (!settings.convertNeedsQuote) return ''
  const email = String(lead.email ?? '').trim().toLowerCase()
  const ref = String(lead.ref ?? '')
  const quoted = quotations.some((q) => String(q.email ?? '').trim().toLowerCase() === email || (!!ref && String(q.notes ?? '').includes(ref)))
  return quoted ? '' : 'Create a quotation for this lead before converting it to a booking.'
}

/** Reasons the desk may store, from Lead Settings or the spec list when that box is empty. */
export function lostReasonOptions(settings: LeadSettings) {
  const lines = settings.lostReasons.split('\n').map((s) => s.trim()).filter(Boolean)
  return lines.length ? lines : [...DEFAULT_LOST_REASONS]
}

/** Why Mark lost should wait, or an empty string when a reason is chosen or not required. */
export function lostIssue(lead: LeadLike, settings: LeadSettings) {
  if (!settings.lostReason) return ''
  const reason = String(lead.lostReason ?? '').trim()
  const reasons = lostReasonOptions(settings)
  if (!reason) return `Choose a lost reason: ${reasons.join(', ')}.`
  if (!reasons.includes(reason)) return `Choose a lost reason: ${reasons.join(', ')}.`
  return ''
}

export function leadNow() {
  return fromMs(Date.now())
}

/** Open a lead on its own page. Adding a lead still uses the sheet. */
export function openLead(id: number) {
  window.location.hash = `/leads/open/${id}`
  window.scrollTo({ top: 0 })
}

const WORK = ['New', 'Working', 'Waiting', 'Done'] as const

/** Status beside the pipeline stage. An empty saved status follows the stage. */
export function leadWorkStatus(lead: LeadLike) {
  const saved = String(lead.status ?? '')
  if ((WORK as readonly string[]).includes(saved)) return saved
  if (lead.stage === 'Won' || lead.stage === 'Lost') return 'Done'
  if (lead.stage === 'New') return 'New'
  return 'Working'
}

/** Stops saved on a lead, one address per line. Blank rows are ignored. */
export function leadStops(value: unknown) {
  return String(value ?? '')
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 5)
}

/** Keep the journey fields in the shape the lead API stores. */
export function normalizeLeadJourney(draft: LeadLike) {
  const trip = String(draft.tripType ?? '')
  const tripType = (TRIP_TYPES as readonly string[]).includes(trip) ? trip : ''
  const priority = String(draft.priority ?? '')
  return {
    tripType,
    stops: leadStops(draft.stops).join('\n'),
    hours: tripType === 'Hourly' ? Math.min(24, Math.max(0, Math.round(Number(draft.hours) || 0))) : 0,
    endsAt: tripType === 'Multi-day' ? String(draft.endsAt ?? '').trim() : '',
    pickup: String(draft.pickup ?? '').trim(),
    dropoff: String(draft.dropoff ?? '').trim(),
    priority: (LEAD_PRIORITIES as readonly string[]).includes(priority) ? priority : 'Normal',
  }
}

/** Journey rules for the lead form. An older lead can be saved without a trip type until one is chosen. */
export function leadJourneyErrors(draft: LeadLike, mode: 'create' | 'edit' = 'create') {
  const errors: Record<string, string> = {}
  const trip = String(draft.tripType ?? '')
  const chosen = (TRIP_TYPES as readonly string[]).includes(trip)
  if (mode === 'create' && !chosen) errors.tripType = 'Choose one way, hourly or multi-day.'
  if (mode === 'edit' && !chosen) return errors
  const pickup = String(draft.pickup ?? '').trim()
  const dropoff = String(draft.dropoff ?? '').trim()
  if (!pickup) errors.pickup = 'Add a pickup.'
  if (trip !== 'Hourly' && !dropoff) errors.dropoff = 'Add a drop-off.'
  if (pickup && dropoff && pickup.toLowerCase() === dropoff.toLowerCase()) errors.dropoff = 'Pickup and drop-off need to be different places.'
  const stops = leadStops(draft.stops)
  if (stops.length > 5) errors.stops = 'A journey can have up to 5 stops.'
  else if (stops.some((stop) => stop.length > 240)) errors.stops = 'A stop is too long.'
  else if (stops.some((stop) => pickup && stop.toLowerCase() === pickup.toLowerCase())) errors.stops = 'A stop matches the pickup.'
  else if (stops.some((stop) => dropoff && stop.toLowerCase() === dropoff.toLowerCase())) errors.stops = 'A stop matches the drop-off.'
  if (trip === 'Hourly') {
    const hours = Number(draft.hours)
    if (!Number.isInteger(hours) || hours < 1 || hours > 24) errors.hours = 'Enter the hours, from 1 to 24.'
  }
  if (trip === 'Multi-day') {
    const end = String(draft.endsAt ?? '').trim()
    if (!end) errors.endsAt = 'Add when the hire ends.'
    const start = Date.parse(String(draft.pickupAt ?? ''))
    const finish = Date.parse(end)
    if (end && Number.isFinite(start) && Number.isFinite(finish) && finish <= start) errors.endsAt = 'The end needs to be after the pickup.'
  }
  return errors
}

/** How complete the lead is, and the gaps still worth filling. */
export function leadScore(lead: LeadLike) {
  const gaps: string[] = []
  let score = 0
  const add = (ok: boolean, points: number, gap: string) => {
    if (ok) score += points
    else gaps.push(gap)
  }
  add(!!String(lead.email ?? '').trim(), 10, 'Add an email')
  add(!!String(lead.phone ?? '').trim(), 15, 'Add a phone number')
  add(!!String(lead.company ?? '').trim(), 8, 'Add a company')
  add(!!String(lead.pickup ?? '').trim() && (lead.tripType === 'Hourly' || !!String(lead.dropoff ?? '').trim()), 20, lead.tripType === 'Hourly' ? 'Add the pickup' : 'Add the pickup and drop-off')
  add(!!String(lead.pickupAt ?? '').trim(), 12, 'Add the travel time')
  add(Number(lead.value) > 0, 10, 'Add an estimated value')
  add(!!String(lead.owner ?? '') && lead.owner !== 'Unassigned', 10, 'Assign an owner')
  add(!!String(lead.vehicle ?? '').trim(), 5, 'Choose a vehicle')
  add(!!String(lead.notes ?? '').trim(), 5, 'Add notes')
  add(!!lead.stage && lead.stage !== 'New', 5, 'Make first contact')
  return { score, gaps }
}

/** First-response clock from Lead Settings. Contacted leads are met. */
export function leadSla(lead: LeadLike, settings: LeadSettings) {
  const created = Date.parse(String(lead.createdAt ?? ''))
  const hours = settings.responseHours || 1
  if (!Number.isFinite(created)) return { label: 'Pending', tone: 'wait' as const, detail: 'Waiting for a first response' }
  if (lead.stage && lead.stage !== 'New') return { label: 'Met', tone: 'ok' as const, detail: `First response is inside the ${hours}h window` }
  const elapsed = Date.now() - created
  if (elapsed > hours * 3_600_000) {
    const late = elapsed > (settings.escalateAfterHours || 4) * 3_600_000
    return { label: 'Overdue', tone: 'late' as const, detail: late ? `Escalate to ${settings.escalateTo}` : `Reply within ${hours}h` }
  }
  return { label: 'Pending', tone: 'wait' as const, detail: `Reply within ${hours}h of creation` }
}

function fromMs(t: number) {
  const d = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export type LeadMoment = { at: string; title: string; detail: string; color: string }

type Row = { [key: string]: string | number | boolean | null | undefined }

const STAGE_TITLE: Record<string, string> = {
  Contacted: 'Marked contacted',
  Qualified: 'Lead qualified',
  Requirement: 'Requirement captured',
  Quote: 'Moved to Quote',
  Negotiation: 'Price negotiation',
  'Verbal confirmation': 'Verbal confirmation',
  Won: 'Marked won',
  Lost: 'Marked lost',
}

function ms(s: string) {
  const t = Date.parse(s)
  return Number.isFinite(t) ? t : 0
}

/** Spread stage steps between when the lead arrived and now, so a lead with no saved history still has a path. */
function between(startIso: string, index: number, count: number) {
  const start = ms(startIso) || Date.now()
  const span = Math.max(Date.now() - start, 60_000)
  return fromMs(start + (span * (index + 1)) / (count + 1))
}

/**
 * Chronological story for one lead: created, assignment, the stage path, saved updates, and activities.
 * Saved events win over the guessed stage path when they name the same stage.
 */
export function leadTimeline(lead: Row, activities: readonly Row[], logged: readonly Row[]): LeadMoment[] {
  const ref = String(lead.ref ?? '')
  const name = String(lead.name ?? '')
  const stage = String(lead.stage ?? 'New')
  const created = String(lead.createdAt ?? '')
  const moments: LeadMoment[] = []
  const color = (s: string) => leadStageColor[s as (typeof LEAD_STAGES)[number]] ?? 'var(--sys-gray)'

  moments.push({
    at: created,
    title: 'Lead created',
    detail: [lead.source ? `Source: ${lead.source}` : '', lead.pickup && lead.dropoff ? `${lead.pickup} → ${lead.dropoff}` : ''].filter(Boolean).join(' · '),
    color: 'var(--sys-blue)',
  })

  const owner = String(lead.owner ?? '')
  if (owner && owner !== 'Unassigned') {
    moments.push({
      at: String(lead.assignedAt || created),
      title: `Assigned to ${owner}`,
      detail: lead.assignedBy ? `By ${lead.assignedBy}` : '',
      color: 'var(--sys-purple)',
    })
  }

  const mine = logged.filter((e) => String(e.leadRef ?? '') === ref)
  const loggedStages = new Set(mine.map((e) => String(e.stage ?? '')).filter(Boolean))
  const stageIndex = LEAD_STAGES.indexOf(stage as (typeof LEAD_STAGES)[number])
  const path = stage === 'Lost' ? ['Lost'] : LEAD_STAGES.slice(1, Math.max(stageIndex, 0) + 1).filter((s) => s !== 'Won' || !lead.convertedRef)

  path.forEach((s, i) => {
    if (loggedStages.has(s)) return
    moments.push({
      at: between(created, i, path.length),
      title: STAGE_TITLE[s] ?? s,
      detail: '',
      color: color(s),
    })
  })

  if (lead.convertedRef && !loggedStages.has('Won')) {
    moments.push({
      at: between(created, path.length, path.length + 1),
      title: 'Converted to booking',
      detail: String(lead.convertedRef),
      color: 'var(--sys-green)',
    })
  }

  for (const e of mine) {
    const st = String(e.stage ?? '')
    moments.push({
      at: String(e.at ?? ''),
      title: String(e.title ?? 'Update'),
      detail: String(e.detail ?? ''),
      color: st ? color(st) : 'var(--sys-teal)',
    })
  }

  for (const a of activities) {
    if (String(a.leadRef ?? '') !== ref && String(a.lead ?? '') !== name) continue
    const outcome = String(a.outcome ?? '')
    const by = String(a.by ?? '')
    moments.push({
      at: String(a.at ?? ''),
      title: String(a.type || 'Activity'),
      detail: [a.summary, outcome, by && `by ${by}`].filter(Boolean).join(' · '),
      color: 'var(--sys-teal)',
    })
  }

  const kept = new Map<string, LeadMoment>()
  for (const m of moments) {
    const key = m.title.startsWith('Assigned to ') ? m.title : `${m.title}|${m.at}|${m.detail}`
    const prev = kept.get(key)
    if (!prev || ms(m.at) >= ms(prev.at)) kept.set(key, m)
  }
  return [...kept.values()].sort((a, b) => ms(b.at) - ms(a.at))
}
