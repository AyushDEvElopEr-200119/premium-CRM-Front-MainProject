import { useCallback, useEffect, useRef, useState } from 'react'
import { useAdmin } from '../store'
import { BRAND_LABEL, isBrand } from '../cmsApi'
import type { BudgetState } from '../marketingApi'

export { ErrorLine, Muted, Pill, ago, fmtDateTime, fromLocalInput, toLocalInput } from '../governance/common'

/**
 * The header brand as a filter for marketing lists: undefined with All Brands (the server limits to the
 * person's brands), or one brand. `showBrand` says whether lists need a Brand column.
 */
export function useBrandScope() {
  const { brand, brands } = useAdmin()
  return { brand: brand === 'all' ? undefined : brand, showBrand: brand === 'all' && brands.length > 1 }
}

/** Loads with `fn`, again whenever `key` changes, and on `reload()`. A slower older answer is dropped. */
export function useLoad<T>(fn: () => Promise<T>, key: unknown) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const ticket = useRef(0)
  const fnRef = useRef(fn)
  useEffect(() => {
    fnRef.current = fn
  })
  const reload = useCallback(() => {
    const mine = ++ticket.current
    fnRef
      .current()
      .then((value) => {
        if (mine !== ticket.current) return
        setData(value)
        setError('')
      })
      .catch((e: unknown) => {
        if (mine === ticket.current) setError(e instanceof Error ? e.message : 'Couldn’t load this')
      })
  }, [])
  useEffect(() => {
    reload()
  }, [reload, key])
  return { data, error, reload, setError }
}

export const brandLabel = (b: string) => (isBrand(b) ? BRAND_LABEL[b] : b)

export const gbp = (n: number | null | undefined, dp = 0) => (n == null ? '—' : `£${n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp === 0 ? 0 : 2 })}`)
export const num = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('en-GB', { maximumFractionDigits: 1 }))
export const pct = (n: number | null | undefined) => (n == null ? '—' : `${n.toLocaleString('en-GB', { maximumFractionDigits: 1 })}%`)

export const CAMPAIGN_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draft',
  PLANNED: 'Planned',
  APPROVAL_PENDING: 'Waiting approval',
  APPROVED: 'Approved',
  SCHEDULED: 'Scheduled',
  ACTIVE: 'Active',
  PAUSED: 'Paused',
  COMPLETED: 'Completed',
  ARCHIVED: 'Archived',
}
export const CAMPAIGN_STATUS_COLOR: Record<string, string> = {
  DRAFT: 'var(--sys-gray)',
  PLANNED: 'var(--sys-teal)',
  APPROVAL_PENDING: 'var(--sys-orange)',
  APPROVED: 'var(--sys-blue)',
  SCHEDULED: 'var(--sys-indigo)',
  ACTIVE: 'var(--sys-green)',
  PAUSED: 'var(--sys-orange)',
  COMPLETED: 'var(--sys-purple)',
  ARCHIVED: 'var(--sys-gray)',
}
/** Draft, review, approved … statuses of messages and social posts. */
export const FLOW_COLOR: Record<string, string> = {
  DRAFT: 'var(--sys-gray)',
  REVIEW: 'var(--sys-orange)',
  APPROVED: 'var(--sys-blue)',
  SCHEDULED: 'var(--sys-indigo)',
  SENDING: 'var(--sys-teal)',
  SENT: 'var(--sys-green)',
  PUBLISHED: 'var(--sys-green)',
  CANCELLED: 'var(--sys-gray)',
  ARCHIVED: 'var(--sys-gray)',
}
export const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ')

export const BUDGET_COLOR: Record<BudgetState, string> = { ok: 'var(--sys-green)', warning: 'var(--sys-orange)', critical: 'var(--sys-red)', exhausted: 'var(--sys-red)' }
export const BUDGET_LABEL: Record<BudgetState, string> = { ok: 'On budget', warning: 'Near limit', critical: 'Critical', exhausted: 'Budget used up' }

/** Spend against budget, coloured by the alert thresholds. */
export function BudgetBar({ budget }: { budget: { base: number; spent: number; percent: number; state: BudgetState } }) {
  const width = Math.min(100, budget.percent)
  return (
    <span className="block min-w-[120px]">
      <span className="flex justify-between text-[11.5px] tabular-nums text-muted">
        <span>{gbp(budget.spent)}</span>
        <span>{budget.base ? `${Math.round(budget.percent)}% of ${gbp(budget.base)}` : 'No budget'}</span>
      </span>
      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--fill)]">
        <span className="block h-full rounded-full" style={{ width: `${width}%`, background: BUDGET_COLOR[budget.state] }} />
      </span>
    </span>
  )
}

/** Today, YYYY-MM-DD in local time. */
export const today = (offsetDays = 0) => {
  const d = new Date(Date.now() + offsetDays * 86_400_000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
