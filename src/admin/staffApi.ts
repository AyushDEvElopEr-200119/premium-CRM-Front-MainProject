import { apiSend } from './authApi'

/** Back-office account lifecycle (Part 38.7). Only ACTIVE accounts can sign in. */
export const STAFF_STATUSES = ['INVITED', 'ACTIVE', 'SUSPENDED', 'LOCKED', 'DEACTIVATED', 'ARCHIVED'] as const
export type StaffStatus = (typeof STAFF_STATUSES)[number]

export type StaffAccount = {
  id: string
  username: string
  email: string
  name: string
  employeeId: string | null
  role: string
  roleId: string
  brands: string[]
  markets: string[]
  departmentId: string | null
  department: string | null
  teamId: string | null
  team: string | null
  managerId: string | null
  manager: string | null
  status: StaffStatus
  statusReason: string | null
  /** True only when the account can sign in. */
  active: boolean
  lastLoginAt: string | null
  accessExpiresAt: string | null
  activatedAt: string | null
  accessChangedAt: string | null
  lastReviewedAt: string | null
  createdAt: string
  /** Super admin: role and status can't be changed. */
  locked: boolean
}

export type StaffBody = {
  name: string
  username: string
  email: string
  password?: string
  roleId: string
  brands: string[]
  markets?: string[]
  departmentId?: string | null
  teamId?: string | null
  managerId?: string | null
  employeeId?: string | null
  accessExpiresAt?: string | null
  reason?: string
}

export type LifecycleAction = 'activate' | 'suspend' | 'reactivate' | 'lock' | 'unlock' | 'deactivate' | 'archive'

const reauthHeader = (token?: string): HeadersInit | undefined => (token ? { 'X-Reauth': token } : undefined)

export function listStaff(archived = false) {
  return apiSend<StaffAccount[]>(`/api/v1/admin/staff${archived ? '?archived=true' : ''}`)
}

export function getStaff(id: string) {
  return apiSend<StaffAccount>(`/api/v1/admin/staff/${id}`)
}

/** New accounts start INVITED and are activated separately. */
export function createStaff(body: StaffBody & { password: string }) {
  return apiSend<StaffAccount>('/api/v1/admin/staff', { method: 'POST', body: JSON.stringify(body) })
}

/** Access or password changes need a re-confirmation token and a reason. */
export function updateStaff(id: string, body: Partial<StaffBody>, reauth?: string) {
  return apiSend<StaffAccount>(`/api/v1/admin/staff/${id}`, { method: 'PATCH', body: JSON.stringify(body), headers: reauthHeader(reauth) })
}

export function setStaffStatus(id: string, action: LifecycleAction, reason: string, reauth: string) {
  return apiSend<StaffAccount>(`/api/v1/admin/staff/${id}/status`, { method: 'POST', body: JSON.stringify({ action, reason }), headers: reauthHeader(reauth) })
}

export function revokeStaffSessions(id: string, reason: string, reauth: string) {
  return apiSend<{ revoked: number }>(`/api/v1/admin/staff/${id}/sessions/revoke`, { method: 'POST', body: JSON.stringify({ reason }), headers: reauthHeader(reauth) })
}
