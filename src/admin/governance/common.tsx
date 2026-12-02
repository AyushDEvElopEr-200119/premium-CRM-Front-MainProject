import type { ReactNode } from 'react'
import { brands } from '../../data/ceo'
import { Chip } from '../ui'
import type { StaffStatus } from '../staffApi'

export const BRAND_OPTIONS = brands.map((b) => ({ id: b.id as string, label: b.name }))
export const brandName = (id: string) => BRAND_OPTIONS.find((b) => b.id === id)?.label ?? id

export const STATUS_COLOR: Record<StaffStatus, string> = {
  INVITED: 'var(--sys-blue)',
  ACTIVE: 'var(--sys-green)',
  SUSPENDED: 'var(--sys-orange)',
  LOCKED: 'var(--sys-red)',
  DEACTIVATED: 'var(--sys-gray)',
  ARCHIVED: 'var(--sys-gray)',
}

export const STATUS_LABEL: Record<StaffStatus, string> = {
  INVITED: 'Invited',
  ACTIVE: 'Active',
  SUSPENDED: 'Suspended',
  LOCKED: 'Locked',
  DEACTIVATED: 'Deactivated',
  ARCHIVED: 'Archived',
}

export const SEVERITY_COLOR: Record<string, string> = {
  INFO: 'var(--sys-gray)',
  LOW: 'var(--sys-blue)',
  MEDIUM: 'var(--sys-orange)',
  HIGH: 'var(--sys-red)',
  CRITICAL: 'var(--sys-pink)',
}

export function StatusChip({ status }: { status: StaffStatus }) {
  return <Chip color={STATUS_COLOR[status]}>{STATUS_LABEL[status]}</Chip>
}

export function Pill({ color, children }: { color: string; children: ReactNode }) {
  return <Chip color={color}>{children}</Chip>
}

/** 19 Nov 2026, 14:05 */
export const fmtDateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'

/** "5 min ago", "3 days ago" */
export function ago(iso: string | null | undefined) {
  if (!iso) return 'never'
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours} h ago`
  return `${Math.round(hours / 24)} days ago`
}

/** Local datetime-local input value ↔ ISO. */
export const toLocalInput = (iso: string | null | undefined) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
export const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null)

export function ErrorLine({ text }: { text: string }) {
  return text ? <p className="text-[13px] text-[var(--sys-red)]">{text}</p> : null
}

export function Muted({ children }: { children: ReactNode }) {
  return <p className="text-[13px] text-muted">{children}</p>
}

/** Plain words for a sign-in attempt's reason. */
const REASON_LABEL: Record<string, string> = {
  ok: 'Signed in',
  bad_password: 'Wrong password',
  unknown_user: 'Unknown account',
  suspended: 'Account suspended',
  locked: 'Account locked',
  deactivated: 'Account deactivated',
  invited: 'Not activated yet',
  archived: 'Account archived',
  expired: 'Temporary access ended',
  rate_limited: 'Too many attempts',
  no_role: 'Role no longer exists',
}
export const reasonLabel = (r: string) => REASON_LABEL[r] ?? r
