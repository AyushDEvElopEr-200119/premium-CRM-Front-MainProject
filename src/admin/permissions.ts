import { Calculator, Crown, Eye, Headset, Shield, type LucideIcon } from 'lucide-react'
import { nav, type NavSection } from './nav'
import type { Val } from './types'

export const CAPS = ['View', 'Edit', 'Delete', 'Full'] as const
export type Cap = (typeof CAPS)[number]
export const ACCESS = ['None', ...CAPS] as const
export type Access = (typeof ACCESS)[number]

/** Explicit selection. A leading * keeps a lone Edit from being read as the old single level. */
export function formatAccess(levels: readonly Cap[]): string {
  return `*${CAPS.filter((cap) => levels.includes(cap)).join('+')}`
}

function readStored(value: string): Cap[] | null {
  if (value.startsWith('*')) {
    const parts = value.slice(1).split('+').filter(Boolean)
    if (parts.every((part) => (CAPS as readonly string[]).includes(part))) return CAPS.filter((cap) => parts.includes(cap))
    return null
  }
  if (value === 'None') return []
  if (value === 'View') return ['View']
  if (value === 'Edit') return ['View', 'Edit']
  if (value === 'Delete') return ['Delete']
  if (value === 'Full') return [...CAPS]
  return null
}

export function expandAccess(level: Access): Cap[] {
  return readStored(level) ?? []
}

export const BUILTIN_ROLES = ['Super admin', 'Dispatcher', 'Accounts', 'Viewer'] as const

const NOTES: Record<string, string> = {
  'Super admin': 'Everything, including pricing and admin users',
  Dispatcher: 'Bookings, drivers and vehicles',
  Accounts: 'Payments, invoices and customers',
  Viewer: 'Read-only access',
}

/** Older permission keys, so a saved module level still covers its menus. */
const MODULE: Record<string, string> = {
  dashboard: 'Dashboard',
  leads: 'Lead management',
  enquiry: 'Enquiries',
  quotations: 'Quotations & calculator',
  'price-calculator': 'Quotations & calculator',
  booking: 'Bookings',
  'company-booking': 'Bookings',
  jobs: 'Jobs',
  operators: 'Operators',
  drivers: 'Drivers & compliance',
  'driver-live-locations': 'Drivers & compliance',
  customers: 'Customers & corporate',
  corporate: 'Customers & corporate',
  trade: 'Customers & corporate',
  fleets: 'Fleets & pricing',
  reporting: 'Reporting',
  complaints: 'Complaints',
  notifications: 'Communication',
  whatsapp: 'Communication',
  broadcast: 'Communication',
  marketing: 'Marketing',
  webcms: 'WebCMS & links',
  links: 'WebCMS & links',
  master: 'Configuration',
  'system-settings': 'Configuration',
  'dashboard-setup': 'Administration',
  roles: 'Administration',
  'admin-users': 'Administration',
  organization: 'Administration',
  sessions: 'Administration',
  'access-review': 'Administration',
  security: 'Administration',
  audit: 'Administration',
  profile: 'Administration',
}

const PAGE_FOLLOWS: Record<string, string> = { 'quotations/new': 'quotations/all', 'webcms/builder': 'webcms/pages', 'quotations/negotiation': 'quotations/all' }

export type PermItem = { id: string; label: string; children?: { id: string; label: string }[] }

export function rootId(id: string) {
  if (id.startsWith('x:') || id.startsWith('seo/') || id.startsWith('group/')) return id
  const slash = id.indexOf('/')
  return slash === -1 ? id : id.slice(0, slash)
}

function moduleOf(id: string) {
  return MODULE[rootId(id)] ?? 'Other'
}

export function defaultAccess(role: string, id: string): Access {
  if (role === 'Super admin') return 'Full'
  if (role === 'Admin') return id === 'roles' || id.startsWith('roles/') ? 'None' : 'Full'
  if (role === 'Staff') return defaultAccess('Dispatcher', id)
  if (id.startsWith('x:')) return 'None'
  const m = moduleOf(id)
  if (role === 'Viewer' || !BUILTIN_ROLES.includes(role as (typeof BUILTIN_ROLES)[number])) return m === 'Administration' || m === 'Configuration' ? 'None' : 'View'
  if (role === 'Dispatcher') return ['Bookings', 'Operators', 'Drivers & compliance', 'Lead management', 'Enquiries', 'Quotations & calculator', 'Communication', 'Complaints'].includes(m) ? 'Edit' : ['Administration', 'Configuration', 'WebCMS & links'].includes(m) ? 'None' : 'View'
  return ['Customers & corporate', 'Reporting', 'Operators'].includes(m) ? 'Edit' : ['Administration', 'Configuration', 'WebCMS & links', 'Drivers & compliance'].includes(m) ? 'None' : 'View'
}

/** The capabilities selected for a menu. Empty means None. */
export function accessSet(map: Record<string, Val> | undefined, role: string, id: string): Cap[] {
  if (role === 'Super admin') return [...CAPS]
  const bag = map ?? {}
  const read = (key: string) => {
    const value = bag[`${role}|${key}`]
    return typeof value === 'string' ? readStored(value) : null
  }
  const exact = read(id)
  if (exact) return exact
  const root = rootId(id)
  if (root !== id) {
    const parent = read(root)
    if (parent) return parent
  }
  const legacy = read(moduleOf(id))
  if (legacy) return legacy
  return expandAccess(defaultAccess(role, id))
}

export function canOpen(map: Record<string, Val> | undefined, role: string | undefined, pageId: string) {
  if (!role || role === 'Super admin') return true
  const id = /^leads\/open\/\d+$/.test(pageId) ? 'leads/all' : /^customers\/open\/\d+$/.test(pageId) ? 'customers' : pageId
  return accessSet(map, role, PAGE_FOLLOWS[id] ?? id).length > 0
}

/** Where a role starts: the dashboard when it may open it, otherwise the first page in its menu. */
export function homePage(role: string | undefined, map: Record<string, Val> | undefined) {
  if (canOpen(map, role, 'dashboard')) return 'dashboard'
  const first = visibleNav(role, map)[0]?.items[0]
  return first?.children?.[0]?.id ?? first?.id ?? 'profile'
}

export function visibleNav(role: string | undefined, map: Record<string, Val> | undefined): NavSection[] {
  if (!role || role === 'Super admin') return nav
  return nav
    .map((section) => ({
      ...section,
      items: section.items.flatMap((item) => {
        if (!item.children?.length) return canOpen(map, role, item.id) ? [item] : []
        const children = item.children.filter((child) => canOpen(map, role, child.id))
        return children.length ? [{ ...item, children }] : []
      }),
    }))
    .filter((section) => section.items.length)
}

export function menuTree(): { section: string; items: PermItem[] }[] {
  return nav.map((section) => ({
    section: section.title,
    items: section.items.map((item) => ({
      id: item.id,
      label: item.label,
      children: item.children?.map((child) => ({ id: child.id, label: child.label })),
    })),
  }))
}

function lines(value: Val | undefined) {
  return String(value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

export function extraRoles(map: Record<string, Val> | undefined) {
  return lines(map?.__roles).filter((role) => !BUILTIN_ROLES.includes(role as (typeof BUILTIN_ROLES)[number]))
}

export function allRoles(map: Record<string, Val> | undefined) {
  return [...BUILTIN_ROLES, ...extraRoles(map)]
}

export function roleNote(map: Record<string, Val> | undefined, role: string) {
  const custom = String(map?.[`__note:${role}`] ?? '').trim()
  return custom || NOTES[role] || 'Custom role'
}

export function customPermissions(map: Record<string, Val> | undefined): { id: string; label: string }[] {
  return lines(map?.__permissions).flatMap((line) => {
    const tab = line.indexOf('\t')
    if (tab === -1) return []
    const id = line.slice(0, tab).trim()
    const label = line.slice(tab + 1).trim()
    return id.startsWith('x:') && label ? [{ id, label }] : []
  })
}

export function permissionIds(map: Record<string, Val> | undefined) {
  const ids: string[] = []
  for (const section of menuTree()) {
    for (const item of section.items) {
      ids.push(item.id)
      for (const child of item.children ?? []) ids.push(child.id)
    }
  }
  for (const extra of customPermissions(map)) ids.push(extra.id)
  return ids
}

export function permissionTargets(map: Record<string, Val> | undefined) {
  const leaves: { id: string; label: string }[] = []
  for (const section of menuTree()) {
    for (const item of section.items) {
      if (item.children?.length) leaves.push(...item.children)
      else leaves.push({ id: item.id, label: item.label })
    }
  }
  return [...leaves, ...customPermissions(map)]
}

const CUSTOM_COLORS = ['var(--sys-teal)', 'var(--sys-purple)', 'var(--sys-pink)', 'var(--sys-cyan)', 'var(--sys-brown)']

export function roleStyle(role: string): { icon: LucideIcon; color: string } {
  if (role === 'Super admin') return { icon: Crown, color: 'var(--sys-orange)' }
  if (role === 'Dispatcher') return { icon: Headset, color: 'var(--sys-blue)' }
  if (role === 'Accounts') return { icon: Calculator, color: 'var(--sys-green)' }
  if (role === 'Viewer') return { icon: Eye, color: 'var(--sys-gray)' }
  const n = [...role].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  return { icon: Shield, color: CUSTOM_COLORS[n % CUSTOM_COLORS.length] }
}

export function slug(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
}
