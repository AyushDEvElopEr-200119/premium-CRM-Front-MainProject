import type { Admin } from './types'

/**
 * Back-office sign-in.
 * The access token lives in memory only. The refresh token is an httpOnly cookie
 * set by the API (see X-Use-Cookie) and is never written to localStorage.
 */

const API = ''

export type Pagination = { page: number; pageSize: number; total: number; totalPages: number }
type Envelope<T> = { code: number; msg: string; data: T; rel?: { errorCode?: string; pagination?: Pagination } }

export type TokenPair = { accessToken: string; refreshToken?: string; expiresIn: number; tokenType: 'Bearer' }

type Me = {
  id: string
  username?: string | null
  email: string
  firstName?: string | null
  lastName?: string | null
  roleType?: number
  roles?: string[]
  /** The brands this staff member may work on (pt, ac, pc). */
  brands?: string[]
  permissions?: string[]
}

let accessToken: string | null = null
let accessUntil = 0
let refreshFlight: Promise<TokenPair | null> | null = null

export function clearAccessToken() {
  accessToken = null
  accessUntil = 0
}

function authHeaders(json = false): Headers {
  const headers = new Headers()
  headers.set('X-Use-Cookie', '1')
  if (json) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  return headers
}

function failureMessage(body: Envelope<unknown> | null, status: number, label: string) {
  if (!body) return `${label} returned an unexpected response`
  if (status >= 500) return `${label} is unavailable`
  const fields = Array.isArray(body.data) ? (body.data as { errors?: string[] }[]) : []
  const detail = fields.find((item) => item?.errors?.length)?.errors?.[0]
  return detail || body.msg || 'Request failed'
}

async function call<T>(path: string, init: RequestInit = {}, label = 'The sign-in service'): Promise<Envelope<T>> {
  try {
    return await callOnce<T>(path, init, label)
  } catch (error) {
    // A database blip comes back as 500/503. Reads are safe to try once more; writes are not.
    const method = (init.method ?? 'GET').toUpperCase()
    const status = requestStatus(error)
    const dropped = error instanceof Error && error.message.startsWith('Can’t reach the server')
    if ((method === 'GET' || method === 'HEAD') && (status >= 500 || dropped)) {
      await new Promise((resolve) => setTimeout(resolve, 400))
      return await callOnce<T>(path, init, label)
    }
    throw error
  }
}

async function callOnce<T>(path: string, init: RequestInit, label: string): Promise<Envelope<T>> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20_000)
  try {
    const res = await fetch(`${API}${path}`, { ...init, credentials: 'include', signal: controller.signal })
    const text = await res.text()
    let body: Envelope<T> | null = null
    if (text) {
      try { body = JSON.parse(text) as Envelope<T> } catch { body = null }
    }
    if (res.status === 204) return { code: 204, msg: 'Success', data: undefined as T }
    if (!res.ok || !body) {
      const error = new Error(failureMessage(body, res.status, label)) as Error & { status: number; code?: string; wait: number }
      error.status = res.status
      error.code = body?.rel?.errorCode
      error.wait = waitOf(body)
      throw error
    }
    return body
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error(`${label} took too long to answer`)
    if (error instanceof TypeError) throw new Error(`Can’t reach the server. Check that the API is running.`)
    throw error
  } finally {
    clearTimeout(timer)
  }
}

/** Seconds the server asks to wait before the next try. */
function waitOf(body: Envelope<unknown> | null): number {
  const data = Array.isArray(body?.data) ? (body.data[0] as unknown) : body?.data
  const wait = data && typeof data === 'object' && 'retryAfterSeconds' in data ? Number((data as { retryAfterSeconds: unknown }).retryAfterSeconds) : 0
  return Number.isFinite(wait) ? Math.max(0, Math.ceil(wait)) : 0
}

export const requestWait = (error: unknown) => (typeof error === 'object' && error !== null && 'wait' in error ? Number((error as { wait: number }).wait) || 0 : 0)
export const requestCode = (error: unknown) => (typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: string }).code ?? '') : '')

export function requestStatus(error: unknown) {
  return typeof error === 'object' && error !== null && 'status' in error ? Number((error as { status: number }).status) : 0
}

/** Authenticated request. Refreshes the access token once if it has expired. */
export async function apiSend<T>(path: string, init: RequestInit = {}): Promise<T> {
  return (await apiEnvelope<T>(path, init)).data
}

/** One page of a list endpoint: the rows are `data`, the counts are in `rel.pagination`. */
export async function apiPage<T>(path: string): Promise<{ items: T[]; pagination: Pagination | null }> {
  const body = await apiEnvelope<T[]>(path)
  return { items: Array.isArray(body.data) ? body.data : [], pagination: body.rel?.pagination ?? null }
}

/** A file from a signed-in endpoint, as a blob (a link can't carry the access token). */
export async function apiBlob(path: string): Promise<Blob> {
  if (!accessToken || Date.now() > accessUntil) {
    const next = await refreshSession()
    if (!next) throw new Error('Your session has ended. Sign in again.')
  }
  const get = () => fetch(`${API}${path}`, { headers: authHeaders(), credentials: 'include' })
  let res = await get()
  if (res.status === 401 && (await refreshSession())) res = await get()
  if (!res.ok) throw new Error(res.status === 404 ? 'That file is no longer there' : 'The file couldn’t be opened')
  return res.blob()
}

async function apiEnvelope<T>(path: string, init: RequestInit = {}): Promise<Envelope<T>> {
  const send = () => {
    const headers = authHeaders(typeof init.body === 'string')
    if (init.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value))
    return call<T>(path, { ...init, headers }, 'The server')
  }
  if (!accessToken || Date.now() > accessUntil) {
    const next = await refreshSession()
    if (!next) throw new Error('Your session has ended. Sign in again.')
  }
  try {
    return await send()
  } catch (error) {
    if (requestStatus(error) !== 401) throw error
    const next = await refreshSession()
    if (!next) throw new Error('Your session has ended. Sign in again.')
    return await send()
  }
}

function remember(pair: TokenPair) {
  if (!pair.accessToken) throw new Error('The sign-in service did not return a session')
  accessToken = pair.accessToken
  accessUntil = Date.now() + Math.max(30, pair.expiresIn - 60) * 1000
}

/**
 * Renewals across every tab of this browser run one after another. The refresh cookie is shared, so two
 * tabs renewing at once would present the same token twice and the server would end the session.
 */
function oneTabAtATime<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  return locks?.request ? locks.request('pt-auth-refresh', task) : task()
}

/** One renewal. If another tab replaced the token a moment ago, the cookie already holds the new one: try once more. */
async function renew(): Promise<TokenPair> {
  const attempt = () => call<TokenPair>('/api/v1/auth/refresh', { method: 'POST', headers: authHeaders(true), body: '{}' })
  try {
    return (await attempt()).data
  } catch (error) {
    if (requestStatus(error) !== 401 || !/already used/i.test(error instanceof Error ? error.message : '')) throw error
    await new Promise((resolve) => setTimeout(resolve, 400))
    return (await attempt()).data
  }
}

/** One refresh at a time. A second caller waits, so a token is never presented twice. */
export function refreshSession(): Promise<TokenPair | null> {
  if (!refreshFlight) {
    refreshFlight = oneTabAtATime(renew)
      .then((pair) => {
        remember(pair)
        return pair
      })
      .catch(() => {
        clearAccessToken()
        return null
      })
      .finally(() => {
        refreshFlight = null
      })
  }
  return refreshFlight
}

/** The password was right and a code was emailed: it has to be entered too. */
export type StaffCode = { codeRequired: true; challenge: string; sentTo: string; expiresIn: number }

export async function signIn(identifier: string, password: string): Promise<Admin | StaffCode> {
  const id = identifier.trim()
  const body = id.includes('@') ? { email: id, password } : { username: id, password }
  const tokens = await call<TokenPair | StaffCode>('/api/v1/auth/back-office/login', {
    method: 'POST',
    headers: authHeaders(true),
    body: JSON.stringify(body),
  })
  if ('codeRequired' in tokens.data) return tokens.data
  return open(tokens.data)
}

/** Second step of the sign-in, when the server asked for it. */
export async function verifyStaffCode(challenge: string, code: string): Promise<Admin> {
  const tokens = await call<TokenPair>('/api/v1/auth/staff-code/verify', { method: 'POST', headers: authHeaders(true), body: JSON.stringify({ challenge, code }) })
  return open(tokens.data)
}

export async function resendStaffCode(challenge: string): Promise<StaffCode> {
  return (await call<StaffCode>('/api/v1/auth/staff-code/resend', { method: 'POST', headers: authHeaders(true), body: JSON.stringify({ challenge }) })).data
}

async function open(tokens: TokenPair): Promise<Admin> {
  remember(tokens)
  try {
    return await currentAdmin()
  } catch (error) {
    await signOut()
    throw error
  }
}

export async function currentAdmin(): Promise<Admin> {
  if (!accessToken || Date.now() > accessUntil) {
    const next = await refreshSession()
    if (!next) throw new Error('Your session has ended. Sign in again.')
  }
  const body = await call<Me>('/api/v1/auth/me', { headers: authHeaders() })
  return toSession(body.data)
}

export async function signOut() {
  try {
    await call<unknown>('/api/v1/auth/logout', { method: 'POST', headers: authHeaders(true), body: '{}' })
  } catch {
    // The cookie is cleared locally even when the API is unreachable.
  } finally {
    clearAccessToken()
  }
}

export function accessExpiresAt() {
  return accessUntil
}

const SAVED_ROLE: Record<string, string> = {
  SUPER_ADMIN: 'Super admin',
  ADMIN: 'Admin',
  STAFF: 'Staff',
}

function toSession(me: Me): Admin {
  const name = [me.firstName, me.lastName].filter((part) => part && part.trim()).join(' ').trim() || me.username || me.email
  const stored = (me.roles ?? []).find((role) => role && role !== 'SUPER_ADMIN') ?? ''
  const role = me.roleType === 1 ? 'Super admin' : (SAVED_ROLE[stored] ?? (stored || 'Viewer'))
  return {
    id: 0,
    apiId: me.id,
    name,
    email: me.email,
    username: me.username ?? '',
    password: '',
    role,
    // Older APIs don't send brands: every brand, as before
    brands: Array.isArray(me.brands) ? me.brands.filter((b) => b === 'pt' || b === 'ac' || b === 'pc') : ['pt', 'ac', 'pc'],
    permissions: Array.isArray(me.permissions) ? me.permissions : undefined,
    active: true,
    lastActive: new Date().toISOString(),
  }
}
