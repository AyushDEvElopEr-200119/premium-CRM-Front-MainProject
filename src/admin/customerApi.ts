import { apiPage, apiSend } from './authApi'
import { samePerson } from './customers/link'
import type { Account, Customer } from './types'

/**
 * CRM customers on the Premium API (/api/v1/crm/customers).
 * The API keeps name, email, phone, type, company, VIP and notes. Brand, account,
 * priority and the other flags stay in the browser, matched by `apiId`.
 */

export type ApiCustomer = {
  id: string
  /** Set for a self-registered website login. */
  userId: string | null
  type: 'INDIVIDUAL' | 'CORPORATE'
  companyName: string | null
  firstName: string
  lastName: string
  email: string
  phone: string | null
  vip: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type ApiNote = { id: string; entityType: string; entityId: string; body: string; authorId: string; createdAt: string }

type CustomerBody = {
  type: 'INDIVIDUAL' | 'CORPORATE'
  companyName?: string
  firstName: string
  lastName: string
  email: string
  phone?: string
  vip: boolean
  notes?: string
}

const PATH = '/api/v1/crm/customers'
/** The API needs a last name. A one-word name is sent with this and shown without it. */
const NO_LAST_NAME = '-'
const PAGE_SIZE = 100
const MAX_PAGES = 100

/** Every customer, a page at a time (the API allows up to 100 per page). */
export async function listCustomers(): Promise<ApiCustomer[]> {
  const out: ApiCustomer[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await apiPage<ApiCustomer>(`${PATH}?page=${page}&pageSize=${PAGE_SIZE}`)
    out.push(...res.items)
    if (!res.items.length || page >= (res.pagination?.totalPages ?? page)) break
  }
  return out
}

export function createCustomer(body: CustomerBody) {
  return apiSend<ApiCustomer>(PATH, { method: 'POST', body: JSON.stringify(body) })
}

export function updateCustomer(id: string, body: CustomerBody) {
  return apiSend<ApiCustomer>(`${PATH}/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
}

/** Refused with 409 while bookings, requests or quotations point at the customer. */
export function deleteCustomer(id: string) {
  return apiSend<{ id: string; loginSuspended: boolean }>(`${PATH}/${id}`, { method: 'DELETE' })
}

export function listCustomerNotes(apiId: string) {
  return apiSend<ApiNote[]>(`/api/v1/crm/notes/CUSTOMER/${apiId}`)
}

export function addCustomerNote(apiId: string, body: string) {
  return apiSend<ApiNote>('/api/v1/crm/notes', { method: 'POST', body: JSON.stringify({ entityType: 'CUSTOMER', entityId: apiId, body }) })
}

function splitName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const firstName = (parts.shift() ?? '').slice(0, 80)
  const lastName = parts.join(' ').slice(0, 80) || NO_LAST_NAME
  return { firstName, lastName }
}

function joinName(c: Pick<ApiCustomer, 'firstName' | 'lastName'>) {
  return [c.firstName, c.lastName === NO_LAST_NAME ? '' : c.lastName].filter((p) => p && p.trim()).join(' ').trim()
}

/** What the API is sent for a customer. The API requires an email, so a phone-only customer returns null. */
export function customerBody(c: Customer, accounts: readonly Account[]): CustomerBody | null {
  const email = c.email.trim().toLowerCase()
  if (!email || !c.name.trim()) return null
  const company = c.accountId ? accounts.find((a) => a.id === c.accountId)?.company : undefined
  const phone = c.phone.trim()
  const notes = c.notes.trim()
  return {
    type: company ? 'CORPORATE' : 'INDIVIDUAL',
    ...(company ? { companyName: company } : {}),
    ...splitName(c.name),
    email,
    ...(phone ? { phone } : {}),
    vip: c.flag === 'VIP',
    ...(notes ? { notes } : {}),
  }
}

/**
 * The customer list once the API has answered: the server's customers, newest first.
 * A local customer that matches one (by server id, then email or phone) keeps its local id and its
 * local-only details (brand, account, priority, flag). Customers still waiting to reach the server stay.
 * Everything else — the browser's sample customers — is dropped.
 * `usedIds` are customer ids other records point at (e.g. sample bookings); new ids never reuse them,
 * so an old booking can't suddenly show a real customer's name.
 */
export function mergeCustomers(local: readonly Customer[], remote: readonly ApiCustomer[], accounts: readonly Account[], usedIds: Iterable<number> = []): Customer[] {
  const claimed = new Set<number>()
  let nextId = Math.max(0, ...local.map((c) => c.id), ...usedIds) + 1
  const fromServer = remote.map((r): Customer => {
    const byId = local.find((c) => c.apiId === r.id && !claimed.has(c.id))
    const c = byId ?? local.find((x) => !x.apiId && !claimed.has(x.id) && samePerson(x, r))
    const accountId = r.type === 'CORPORATE' && r.companyName ? (accounts.find((a) => a.company.toLowerCase() === r.companyName!.toLowerCase())?.id ?? null) : null
    const base = { apiId: r.id, login: !!r.userId, name: joinName(r), email: r.email, phone: r.phone ?? '', notes: r.notes ?? '', createdAt: r.createdAt }
    if (c) {
      claimed.add(c.id)
      const flag = r.vip ? 'VIP' : c.flag === 'VIP' ? '' : c.flag
      return { ...c, ...base, name: base.name || c.name, createdAt: c.createdAt || r.createdAt, flag, accountId: c.accountId ?? accountId, pending: undefined }
    }
    return { id: nextId++, ...base, brand: 'pt', accountId, priority: 'Normal', flag: r.vip ? 'VIP' : '' }
  })
  const waiting = local.filter((c) => c.pending && !claimed.has(c.id))
  return [...waiting, ...fromServer]
}
