import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import { cn } from '../../components/ui'
import { Button, Chip, Empty, Field, FilterSelect, Input, Sheet, TextArea } from '../ui'
import { TONE, errorText, words, type Count, type Period } from './reportsApi'

export function Bars({ rows, format = (n) => n.toLocaleString('en-GB'), color = 'var(--sys-blue)', empty = 'Nothing in this period.' }: { rows: (Count & { color?: string })[]; format?: (n: number, row: Count) => string; color?: string; empty?: string }) {
  if (!rows.length) return <p className="text-[12.5px] text-muted">{empty}</p>
  const max = Math.max(...rows.map((r) => r.count), 1)
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,130px)_1fr_auto] items-center gap-3 text-[12.5px]">
          <span className="truncate text-muted" title={r.label}>{words(r.label)}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-[var(--tint-2)]">
            <span className="block h-full rounded-full" style={{ width: `${(r.count / max) * 100}%`, background: r.color ?? color }} />
          </span>
          <span className="min-w-10 text-right font-semibold tabular-nums">{format(r.count, r)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Trips per day. Each bar says its day and number when pointed at. */
export function Trend({ days }: { days: { day: string; count: number }[] }) {
  const max = Math.max(...days.map((d) => d.count), 1)
  const name = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const total = days.reduce((n, d) => n + d.count, 0)
  if (!total) return <p className="text-[12.5px] text-muted">No trips in this period.</p>
  return (
    <div>
      <div className="flex h-32 items-end gap-[2px]" role="img" aria-label={`Trips per day: ${total} in all, at most ${max} on one day`}>
        {days.map((d) => (
          <span key={d.day} title={`${name(d.day)}: ${d.count}`} className="group flex h-full min-w-0 flex-1 items-end">
            <span className="block w-full rounded-t-[4px] bg-[var(--sys-blue)] opacity-85 group-hover:opacity-100" style={{ height: d.count ? `${Math.max(4, (d.count / max) * 100)}%` : 0 }} />
          </span>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between border-t border-[var(--hair)] pt-1.5 text-[11px] text-muted">
        <span>{days[0] && name(days[0].day)}</span>
        <span>Busiest day: {max}</span>
        <span>{days.at(-1) && name(days.at(-1)!.day)}</span>
      </div>
    </div>
  )
}

const DAY = 86_400_000
const iso = (d: Date) => d.toISOString()
const dateInput = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export type Range = 'around' | '7' | '30' | '90' | '365' | 'next30' | 'custom'

/** The period of a report. Past periods end tonight, so today's trips count. */
export function usePeriod(initial: Range = 'around') {
  const [range, setRange] = useState<Range>(initial)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const end = new Date(today.getTime() + DAY)
  const [from, setFrom] = useState(dateInput(new Date(today.getTime() - 29 * DAY)))
  const [to, setTo] = useState(dateInput(today))
  let period: Period
  let problem = ''
  if (range === 'custom') {
    const a = new Date(`${from}T00:00:00`)
    const b = new Date(new Date(`${to}T00:00:00`).getTime() + DAY)
    const ok = !Number.isNaN(a.getTime()) && !Number.isNaN(b.getTime()) && b > a && b.getTime() - a.getTime() <= 400 * DAY
    if (!ok) problem = 'Choose a start before the end, at most 400 days apart'
    period = ok ? { from: iso(a), to: iso(b) } : { from: iso(new Date(end.getTime() - 30 * DAY)), to: iso(end) }
  } else if (range === 'around') period = { from: iso(new Date(today.getTime() - 30 * DAY)), to: iso(new Date(today.getTime() + 31 * DAY)) }
  else if (range === 'next30') period = { from: iso(today), to: iso(new Date(today.getTime() + 30 * DAY)) }
  else period = { from: iso(new Date(end.getTime() - Number(range) * DAY)), to: iso(end) }
  const picker = (
    <span className="flex flex-wrap items-center gap-2">
      <FilterSelect value={range} onChange={(e) => setRange(e.target.value as Range)} aria-label="Period">
        <option value="around">30 days back and ahead</option>
        <option value="7">Last 7 days</option>
        <option value="30">Last 30 days</option>
        <option value="90">Last 90 days</option>
        <option value="365">Last 12 months</option>
        <option value="next30">Next 30 days</option>
        <option value="custom">Choose dates</option>
      </FilterSelect>
      {range === 'custom' && (
        <>
          <Input type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 !w-36" />
          <Input type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 !w-36" />
          {problem && <span role="alert" className="text-[12px] text-[var(--sys-red)]">{problem}</span>}
        </>
      )}
    </span>
  )
  return { period, picker, key: `${range}|${period.from.slice(0, 10)}|${period.to.slice(0, 10)}` }
}

/** Loads again when `key` changes, every minute while the page is in view, and on request. */
export function useLive<T>(key: string, read: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const turn = useRef(0)
  const latest = useRef(read)
  latest.current = read
  const load = useCallback(async () => {
    const mine = ++turn.current
    setBusy(true)
    try {
      const next = await latest.current()
      if (mine === turn.current) {
        setData(next)
        setError('')
      }
    } catch (e) {
      if (mine === turn.current) setError(errorText(e))
    } finally {
      if (mine === turn.current) setBusy(false)
    }
  }, [])
  useEffect(() => {
    setData(null)
    void load()
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), 60_000)
    return () => {
      clearInterval(timer)
      turn.current++
    }
  }, [key, load])
  return { data, error, busy, load }
}

export function Refresh({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return <Button variant="plain" disabled={busy} onClick={onClick}><RefreshCw size={14} className={cn(busy && 'animate-spin')} /> Refresh</Button>
}

export function Loading({ error, onRetry }: { error: string; onRetry: () => void }) {
  return error ? <Empty action={<Button variant="plain" onClick={onRetry}>Try again</Button>}>{error}</Empty> : <p className="px-2 py-6 text-[13px] text-muted" aria-busy="true">Loading…</p>
}

export const StatusChip = ({ status }: { status: string }) => <Chip color={TONE[status] ?? 'var(--sys-gray)'}>{words(status)}</Chip>

/** Asks for a reason or a reference before something is decided. */
export function NoteSheet({ title, sub, label, confirm, danger, required = true, children, onClose, onSend }: { title: string; sub?: ReactNode; label: string; confirm: string; danger?: boolean; required?: boolean; children?: ReactNode; onClose: () => void; onSend: (note: string) => Promise<unknown> }) {
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Sheet
      open
      onClose={() => !busy && onClose()}
      title={title}
      sub={sub}
      onSubmit={() => {
        if (required && note.trim().length < 3) return setError('Write a few words')
        setBusy(true)
        setError('')
        onSend(note.trim()).catch((e) => {
          setError(errorText(e))
          setBusy(false)
        })
      }}
      footer={
        <>
          <Button variant="plain" className="ml-auto" disabled={busy} onClick={onClose}>Back</Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={busy}>{busy ? 'Saving…' : confirm}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        {children}
        <Field label={label}><TextArea value={note} maxLength={500} onChange={(e) => { setNote(e.target.value); setError('') }} /></Field>
        {error && <p role="alert" className="text-[12.5px] text-[var(--sys-red)]">{error}</p>}
      </div>
    </Sheet>
  )
}
