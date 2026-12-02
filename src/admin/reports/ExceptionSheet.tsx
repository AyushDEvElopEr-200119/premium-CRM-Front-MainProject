import { useState } from 'react'
import type { BrandId } from '../../data/ceo'
import { BRAND_TIER } from '../cmsApi'
import { useAdmin } from '../store'
import type { Brand } from '../types'
import { Button, Field, Input, SelectInput, Sheet, TextArea } from '../ui'
import { StatusChip } from './parts'
import { createException, errorText, updateException, words, type Exception } from './reportsApi'

const CATEGORIES = ['PAYMENT', 'PRICING', 'AVAILABILITY', 'SUPPLIER', 'DRIVER', 'VEHICLE', 'FLIGHT', 'CUSTOMER', 'SUPPORT', 'COMPLIANCE', 'TECHNOLOGY', 'FINANCE']
const PRIORITIES: [string, string][] = [['P0', 'P0 Critical'], ['P1', 'P1 High'], ['P2', 'P2 Medium'], ['P3', 'P3 Low'], ['P4', 'P4 Information']]
const STEPS = ['OPEN', 'ACKNOWLEDGED', 'ASSIGNED', 'INVESTIGATING', 'ACTION_REQUIRED', 'RESOLVED', 'VERIFIED', 'CLOSED']

/** One exception: who has it, how far it is, and what came of it. Also for a new one, about a booking or not. */
export function ExceptionSheet({ row, brand, booking, onClose, onSaved }: { row: Exception | null; brand: BrandId; booking?: { id: string; reference: string }; onClose: () => void; onSaved: () => void }) {
  const { notify } = useAdmin()
  const [d, setD] = useState({ category: row?.category ?? 'SUPPORT', priority: row?.priority ?? 'P2', title: row?.title ?? '', detail: row?.detail ?? '', owner: row?.owner ?? '', department: row?.department ?? 'Operations', status: row?.status ?? 'OPEN', rootCause: row?.rootCause ?? '', resolution: row?.resolution ?? '', cost: row ? String(row.impactMinor / 100) : '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof d>) => { setD((x) => ({ ...x, ...p })); setError('') }
  const closed = row?.status === 'CLOSED'

  async function save(escalate = false) {
    if (!row && d.title.trim().length < 3) return setError('Say what went wrong')
    if (!row && !booking && brand === 'all') return setError('Choose one brand in the toolbar first')
    const cost = Math.round(Number(d.cost || 0) * 100)
    if (!Number.isFinite(cost) || cost < 0) return setError('The cost must be 0 or more')
    setBusy(true)
    setError('')
    try {
      if (row) await updateException(row.id, { status: d.status, owner: d.owner, department: d.department, priority: d.priority, rootCause: d.rootCause, resolution: d.resolution, impactMinor: cost, ...(escalate ? { escalate: true } : {}) })
      else await createException({ ...(booking ? { bookingId: booking.id } : { serviceTier: BRAND_TIER[brand as Brand] }), category: d.category, priority: d.priority, title: d.title.trim(), detail: d.detail, owner: d.owner, department: d.department })
      notify(row ? (escalate ? 'Escalated' : 'Exception saved') : 'Exception opened')
      onSaved()
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      width={560}
      onClose={() => !busy && onClose()}
      title={row ? row.title : booking ? `New exception for ${booking.reference}` : 'New exception'}
      sub={row ? <span className="flex items-center gap-2"><StatusChip status={row.status} /> {row.reference} · {words(row.category)}</span> : undefined}
      onSubmit={() => void save()}
      footer={
        <>
          {row && !row.resolvedAt && <Button variant="danger" disabled={busy} onClick={() => void save(true)}>Escalate</Button>}
          <Button variant="plain" className="ml-auto" disabled={busy} onClick={onClose}>Close</Button>
          {!closed && <Button type="submit" disabled={busy}>{busy ? 'Saving…' : row ? 'Save' : 'Open exception'}</Button>}
        </>
      }
    >
      <div className="grid gap-4">
        {!row && (
          <>
            <Field label="What went wrong?"><Input value={d.title} maxLength={160} onChange={(e) => set({ title: e.target.value })} /></Field>
            <Field label="Category"><SelectInput value={d.category} onChange={(e) => set({ category: e.target.value })}>{CATEGORIES.map((c) => <option key={c} value={c}>{words(c)}</option>)}</SelectInput></Field>
            <Field label="Details"><TextArea value={d.detail} maxLength={2000} onChange={(e) => set({ detail: e.target.value })} /></Field>
          </>
        )}
        {row?.detail && <p className="whitespace-pre-line rounded-[12px] bg-[var(--tint-1)] px-4 py-3 text-[13px]">{row.detail}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Priority"><SelectInput value={d.priority} disabled={closed} onChange={(e) => set({ priority: e.target.value })}>{PRIORITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</SelectInput></Field>
          {row && <Field label="Status"><SelectInput value={d.status} disabled={closed} onChange={(e) => set({ status: e.target.value })}>{STEPS.map((s) => <option key={s} value={s}>{words(s)}</option>)}</SelectInput></Field>}
          <Field label="Owner"><Input value={d.owner} maxLength={120} placeholder="Operations team" disabled={closed} onChange={(e) => set({ owner: e.target.value })} /></Field>
          <Field label="Department"><Input value={d.department} maxLength={60} disabled={closed} onChange={(e) => set({ department: e.target.value })} /></Field>
        </div>
        {row && (
          <>
            <Field label="Root cause"><Input value={d.rootCause} maxLength={1000} disabled={closed} onChange={(e) => set({ rootCause: e.target.value })} /></Field>
            <Field label="How was it resolved?" hint="Needed to mark it resolved"><TextArea value={d.resolution} maxLength={2000} disabled={closed} onChange={(e) => set({ resolution: e.target.value })} /></Field>
            <Field label="Cost (£)"><Input inputMode="decimal" value={d.cost} disabled={closed} onChange={(e) => set({ cost: e.target.value })} /></Field>
          </>
        )}
        {error && <p role="alert" className="text-[12.5px] text-[var(--sys-red)]">{error}</p>}
      </div>
    </Sheet>
  )
}
