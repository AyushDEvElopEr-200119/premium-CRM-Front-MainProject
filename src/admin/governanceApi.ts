import { apiPage, apiSend, type Pagination } from './authApi'

// Part 38 phase 1: audit trail, sign-in monitoring, security events, sessions, organization,
// access review and the export log. All of it is filtered to the caller's brands by the API.

export type Paged<T> = { items: T[]; pagination: Pagination | null }

const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  const text = search.toString()
  return text ? `?${text}` : ''
}
const reauthHeader = (token?: string): HeadersInit | undefined => (token ? { 'X-Reauth': token } : undefined)

// ── Re-confirmation (stand-in for MFA on privileged actions) ────────────────

let reauthToken: { token: string; until: number } | null = null

/** A re-confirmation token from the last few minutes, if there is one. */
export function freshReauth(): string | null {
  return reauthToken && Date.now() < reauthToken.until ? reauthToken.token : null
}

export function clearReauth() {
  reauthToken = null
}

/** Re-enter the password; the token is kept for slightly less than the server's five minutes. */
export async function reauthenticate(password: string): Promise<string> {
  const body = await apiSend<{ token: string; expiresIn: number }>('/api/v1/auth/reauth', { method: 'POST', body: JSON.stringify({ password }) })
  reauthToken = { token: body.token, until: Date.now() + Math.max(30, body.expiresIn - 20) * 1000 }
  return body.token
}

// ── Audit ───────────────────────────────────────────────────────────────────

export type AuditEvent = {
  id: string
  actorId: string | null
  actorName: string | null
  actorRole: string | null
  action: string
  module: string | null
  entityType: string
  entityId: string | null
  brand: string | null
  market: string | null
  before: unknown
  after: unknown
  reason: string | null
  result: 'SUCCESS' | 'FAILURE'
  riskLevel: string | null
  ip: string | null
  userAgent: string | null
  correlationId: string | null
  createdAt: string
}

export type AuditFilter = { q?: string; module?: string; brand?: string; result?: string; risk?: string; actorId?: string; entityId?: string; from?: string; to?: string }

export function listAudit(filter: AuditFilter, page = 1, pageSize = 50): Promise<Paged<AuditEvent>> {
  return apiPage<AuditEvent>(`/api/v1/admin/audit-events${qs({ ...filter, page, pageSize })}`)
}

// ── Security ────────────────────────────────────────────────────────────────

export type SecuritySummary = { openEvents: number; highOpenEvents: number; failedSignIns24h: number; lockedAccounts: number }
export type LoginAttempt = { id: string; identifier: string; adminId: string | null; ip: string | null; userAgent: string | null; success: boolean; reason: string; createdAt: string }
export type LoginWatch = {
  identifier: string
  adminId: string | null
  failures24h: number
  failuresRecent: number
  lastFailureAt: string | null
  ips: string[]
  lastReason: string | null
  status: 'NORMAL' | 'WARNING' | 'SUSPICIOUS' | 'BLOCKED'
}
export const SECURITY_STATUSES = ['DETECTED', 'CLASSIFIED', 'ASSIGNED', 'INVESTIGATED', 'CONTAINED', 'RESOLVED', 'CLOSED'] as const
export type SecurityStatus = (typeof SECURITY_STATUSES)[number]
export type SecurityEvent = {
  id: string
  type: string
  severity: 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  status: SecurityStatus
  title: string
  adminId: string | null
  identifier: string | null
  ip: string | null
  brand: string | null
  details: Record<string, unknown> | null
  occurrences: number
  assignedTo: string | null
  notes: string | null
  firstSeenAt: string
  lastSeenAt: string
  closedAt: string | null
}

export const securitySummary = () => apiSend<SecuritySummary>('/api/v1/admin/security/summary')
export const loginMonitor = () => apiSend<LoginWatch[]>('/api/v1/admin/login-monitor')
export const loginAttempts = (filter: { identifier?: string; adminId?: string; success?: boolean }, page = 1, pageSize = 50) =>
  apiPage<LoginAttempt>(`/api/v1/admin/login-attempts${qs({ ...filter, page, pageSize })}`)
export const securityEvents = (filter: { open?: boolean; status?: string; severity?: string }, page = 1, pageSize = 50) =>
  apiPage<SecurityEvent>(`/api/v1/admin/security-events${qs({ ...filter, page, pageSize })}`)
export const updateSecurityEvent = (id: string, body: { status?: string; severity?: string; assignedTo?: string | null; note?: string }) =>
  apiSend<SecurityEvent>(`/api/v1/admin/security-events/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
export const closeSecurityEvent = (id: string, reason: string, reauth: string) =>
  apiSend<SecurityEvent>(`/api/v1/admin/security-events/${id}/close`, { method: 'POST', body: JSON.stringify({ reason }), headers: reauthHeader(reauth) })

// ── Sessions ────────────────────────────────────────────────────────────────

export type Session = {
  id: string
  staffId: string
  name: string
  username: string
  ip: string | null
  userAgent: string | null
  browser: string
  os: string
  signedInAt: string
  lastActiveAt: string
  expiresAt: string
  current: boolean
}

export const listSessions = (staffId?: string) => apiSend<Session[]>(`/api/v1/admin/sessions${qs({ staffId })}`)
export const revokeSession = (id: string, reason: string, reauth: string) =>
  apiSend<{ revoked: boolean }>(`/api/v1/admin/sessions/${id}`, { method: 'DELETE', body: JSON.stringify({ reason }), headers: reauthHeader(reauth) })
export const mySessions = () => apiSend<Session[]>('/api/v1/auth/sessions')
export const endMySession = (id: string) => apiSend<{ revoked: boolean }>(`/api/v1/auth/sessions/${id}`, { method: 'DELETE' })

// ── Organization ────────────────────────────────────────────────────────────

export type Department = { id: string; name: string; code: string | null; active: boolean; people: number; teams: number }
export type Team = { id: string; name: string; departmentId: string; leadId: string | null; active: boolean; people: number }
export type Market = { id: string; code: string; name: string; country: string; timezone: string; currency: string; active: boolean }
export type Organization = { departments: Department[]; teams: Team[]; markets: Market[] }

export const loadOrganization = () => apiSend<Organization>('/api/v1/admin/organization')

type OrgKind = 'departments' | 'teams' | 'markets'
export function saveOrg(kind: OrgKind, id: string | null, body: Record<string, unknown>) {
  return apiSend<unknown>(`/api/v1/admin/${kind}${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) })
}
export const removeOrg = (kind: OrgKind, id: string) => apiSend<{ deleted: boolean }>(`/api/v1/admin/${kind}/${id}`, { method: 'DELETE' })

// ── Access review ───────────────────────────────────────────────────────────

export type ReviewFinding = { code: string; label: string; level: 'info' | 'warning' | 'risk' }
export type ReviewRow = {
  staffId: string
  name: string
  username: string
  role: string
  status: string
  brands: string[]
  lastLoginAt: string | null
  lastReviewedAt: string | null
  accessChangedAt: string | null
  risk: 'ok' | 'warning' | 'risk'
  findings: ReviewFinding[]
}
export type ReviewRecord = { id: string; staffId: string; reviewerId: string; reviewer: string; decision: 'KEEP' | 'MODIFY' | 'REVOKE'; note: string | null; createdAt: string }

export const accessReview = () => apiSend<ReviewRow[]>('/api/v1/admin/access-review')
export const reviewHistory = (staffId: string) => apiSend<ReviewRecord[]>(`/api/v1/admin/access-review/${staffId}/history`)
export const recordReview = (staffId: string, decision: ReviewRecord['decision'], note: string) =>
  apiSend<ReviewRecord>(`/api/v1/admin/access-review/${staffId}`, { method: 'POST', body: JSON.stringify({ decision, note: note || undefined }) })

// ── Exports ─────────────────────────────────────────────────────────────────

export type ExportRecord = { id: string; actorId: string; actor: string; dataset: string; filters: unknown; rowCount: number; brand: string | null; ip: string | null; createdAt: string }

/** Logged before a download. Never blocks the download if the API is unavailable. */
export function logExport(dataset: string, rowCount: number, brand?: string | null, filters?: Record<string, unknown>) {
  return apiSend<unknown>('/api/v1/admin/exports', { method: 'POST', body: JSON.stringify({ dataset, rowCount, brand: brand || undefined, filters }) }).catch(() => undefined)
}
export const listExports = (page = 1, pageSize = 50) => apiPage<ExportRecord>(`/api/v1/admin/exports${qs({ page, pageSize })}`)
