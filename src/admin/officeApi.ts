import { BUILTIN_ROLES, extraRoles, formatAccess, type Cap } from './permissions'
import type { Val } from './types'
import { apiSend, requestStatus } from './authApi'

export type OfficeRole = {
  id: string
  name: string
  description: string
  system: boolean
  locked: boolean
  people: number
  grants: Record<string, Cap[]>
}

export type OfficeCatalog = {
  manage: boolean
  roles: OfficeRole[]
  permissions: { key: string; label: string }[]
}

export type OfficeGrant = { target: string; levels: Cap[] }

export type SaveOfficeBody = {
  roles: { id: string; description: string; grants: OfficeGrant[] }[]
  permissions: { key: string; label: string }[]
}

export type CreateOfficeBody = {
  name: string
  description: string
  grants: OfficeGrant[]
  permissions: { key: string; label: string }[]
}

type Mine = { role: string; locked: boolean; grants: Record<string, Cap[]> }

/** Full directory for someone who can manage roles, otherwise only their own access. */
export async function loadOfficeCatalog(): Promise<OfficeCatalog> {
  try {
    return await apiSend<OfficeCatalog>('/api/v1/admin/office-roles')
  } catch (error) {
    if (requestStatus(error) !== 403) throw error
    const mine = await apiSend<Mine>('/api/v1/admin/office-access')
    return {
      manage: false,
      roles: [{ id: '', name: mine.role, description: '', system: true, locked: mine.locked, people: 0, grants: mine.grants }],
      permissions: [],
    }
  }
}

export function createOfficeRole(body: CreateOfficeBody) {
  return apiSend<OfficeCatalog>('/api/v1/admin/office-roles', { method: 'POST', body: JSON.stringify(body) })
}

/** Privileged changes carry a re-confirmation token and a reason (Part 38.14). */
export type Confirmation = { token: string; reason: string }

export function saveOfficeAccess(body: SaveOfficeBody, confirm?: Confirmation) {
  return apiSend<OfficeCatalog>('/api/v1/admin/office-roles/access', {
    method: 'PUT',
    body: JSON.stringify({ ...body, reason: confirm?.reason }),
    headers: confirm ? { 'X-Reauth': confirm.token } : undefined,
  })
}

export function deleteOfficeRole(id: string, confirm?: Confirmation) {
  return apiSend<OfficeCatalog>(`/api/v1/admin/office-roles/${id}`, {
    method: 'DELETE',
    body: JSON.stringify({ reason: confirm?.reason }),
    headers: confirm ? { 'X-Reauth': confirm.token } : undefined,
  })
}

/** The shape the menu and the roles screen already read. */
export function catalogToMap(catalog: OfficeCatalog): Record<string, Val> {
  const map: Record<string, Val> = {}
  const extras = catalog.roles
    .map((role) => role.name)
    .filter((name) => name !== 'Super admin' && !BUILTIN_ROLES.includes(name as (typeof BUILTIN_ROLES)[number]))
  map.__roles = extras.join('\n')
  map.__permissions = catalog.permissions.map((item) => `${item.key}\t${item.label}`).join('\n')
  for (const role of catalog.roles) {
    map[`__note:${role.name}`] = role.description
    for (const [target, levels] of Object.entries(role.grants)) map[`${role.name}|${target}`] = formatAccess(levels)
  }
  return map
}

export function applyRole(map: Record<string, Val>, role: OfficeRole): Record<string, Val> {
  const next: Record<string, Val> = { ...map, [`__note:${role.name}`]: role.description }
  if (role.name !== 'Super admin' && !BUILTIN_ROLES.includes(role.name as (typeof BUILTIN_ROLES)[number])) {
    next.__roles = [...extraRoles(map).filter((item) => item !== role.name), role.name].join('\n')
  }
  for (const [target, levels] of Object.entries(role.grants)) next[`${role.name}|${target}`] = formatAccess(levels)
  return next
}

export function stripRole(map: Record<string, Val>, name: string): Record<string, Val> {
  const next: Record<string, Val> = {}
  for (const [key, value] of Object.entries(map)) {
    if (key === `__note:${name}` || key.startsWith(`${name}|`)) continue
    next[key] = value
  }
  next.__roles = extraRoles(map).filter((item) => item !== name).join('\n')
  return next
}
