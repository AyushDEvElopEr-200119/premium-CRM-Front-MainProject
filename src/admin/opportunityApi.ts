import { apiSend } from './authApi'
import type { Rec, Val } from './types'

const KEYS = ['leadRef', 'brand', 'owner', 'stage', 'forecast', 'service', 'requirement', 'estimatedValue', 'expectedMargin', 'probability', 'closeDate', 'competitor', 'notes', 'nextAction', 'nextActionDue', 'lostReason']

function pick(row: Rec) {
  const out: Record<string, Val> = {}
  for (const key of KEYS) if (row[key] !== undefined) out[key] = row[key]
  return out
}

export function createOpportunity(row: Rec) {
  return apiSend<Rec>('/api/v1/admin/opportunities', { method: 'POST', body: JSON.stringify(pick(row)) })
}

export function updateOpportunity(id: number, row: Rec) {
  return apiSend<Rec>(`/api/v1/admin/opportunities/${id}`, { method: 'PATCH', body: JSON.stringify(pick(row)) })
}
