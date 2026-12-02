import { apiSend } from './authApi'
import type { Rec, Val } from './types'

/** The lead screens: All leads, sources, activities, the timeline, and Lead Settings. */
export type LeadCollection = 'leads' | 'leadSources' | 'leadActivities' | 'leadEvents' | 'leadRecords'

export type LeadBundle = {
  leads: Rec[]
  sources: Rec[]
  activities: Rec[]
  events: Rec[]
  records: Rec[]
  settings: Record<string, Val>
  opportunities?: Rec[]
}

const PATH: Record<LeadCollection, string> = {
  leads: '/api/v1/admin/leads',
  leadSources: '/api/v1/admin/lead-sources',
  leadActivities: '/api/v1/admin/lead-activities',
  leadEvents: '/api/v1/admin/lead-events',
  leadRecords: '/api/v1/admin/lead-records',
}

const KEYS: Record<LeadCollection, string[]> = {
  leads: ['id', 'ref', 'brand', 'name', 'email', 'phone', 'company', 'source', 'owner', 'stage', 'lostReason', 'affiliateCode', 'value', 'pickup', 'dropoff', 'pickupAt', 'vehicle', 'notes', 'createdAt', 'assignedAt', 'assignedBy', 'convertedRef', 'priority', 'tripType', 'stops', 'hours', 'endsAt', 'status', 'hot', 'spam', 'archived', 'feedback'],
  leadSources: ['id', 'name', 'channel', 'budget', 'active', 'notes', 'connector', 'connectorLink', 'connectorAccount', 'connectorOn', 'connectorKey'],
  leadActivities: ['id', 'lead', 'leadRef', 'type', 'summary', 'outcome', 'by', 'at'],
  leadEvents: ['id', 'leadRef', 'at', 'title', 'detail', 'stage'],
  leadRecords: ['id', 'leadRef', 'kind', 'title', 'body', 'status', 'priority', 'assignee', 'at', 'by', 'createdAt', 'fileName', 'fileMime', 'fileSize', 'fileData', 'remindCustomer', 'automate', 'cc', 'bcc', 'attachments'],
}

const SETTING_KEYS = ['defaultSource', 'defaultOwner', 'autoAssign', 'duplicateCheck', 'duplicateMatch', 'duplicateAction', 'responseHours', 'responseRemind', 'escalateAfterHours', 'escalateTo', 'followUp', 'followUpDays', 'followUpChannel', 'staleDays', 'staleAction', 'qualifyPhone', 'qualifyJourney', 'qualifyDate', 'qualifyMinValue', 'convertNeedsQuote', 'lostReason', 'lostReasons']

export function isLeadCollection(coll: string): coll is LeadCollection {
  return coll in PATH
}

function pick(row: Rec, keys: string[]) {
  const out: Record<string, Val> = {}
  for (const key of keys) {
    if (key === 'id' && !row.id) continue
    if (row[key] !== undefined) out[key] = row[key]
  }
  return out
}

function settingsBody(values: Record<string, Val>) {
  const out: Record<string, Val> = {}
  for (const key of SETTING_KEYS) if (values[key] !== undefined) out[key] = values[key]
  return out
}

export function loadLeadBundle() {
  return apiSend<LeadBundle>('/api/v1/admin/leads')
}

export function importLeadBundle(bundle: LeadBundle) {
  return apiSend<LeadBundle>('/api/v1/admin/leads/import', {
    method: 'POST',
    body: JSON.stringify({
      leads: bundle.leads.map((row) => pick(row, KEYS.leads)),
      sources: bundle.sources.map((row) => pick(row, KEYS.leadSources)),
      activities: bundle.activities.map((row) => pick(row, KEYS.leadActivities)),
      events: bundle.events.map((row) => pick(row, KEYS.leadEvents)),
      records: bundle.records.map((row) => pick(row, KEYS.leadRecords)),
      settings: settingsBody(bundle.settings),
    }),
  })
}

export function createLeadRow(coll: LeadCollection, row: Rec) {
  return apiSend<Rec>(PATH[coll], { method: 'POST', body: JSON.stringify(pick(row, KEYS[coll])) })
}

export function updateLeadRow(coll: LeadCollection, id: number, row: Rec) {
  const body = pick(row, KEYS[coll])
  delete body.id
  return apiSend<Rec>(`${PATH[coll]}/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
}

export function deleteLeadRow(coll: LeadCollection, id: number) {
  return apiSend<{ id: number }>(`${PATH[coll]}/${id}`, { method: 'DELETE' })
}

export function saveLeadSettings(values: Record<string, Val>) {
  return apiSend<Record<string, Val>>('/api/v1/admin/lead-settings', { method: 'PUT', body: JSON.stringify(settingsBody(values)) })
}
