import { useCallback, useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { listAudit, listExports, type AuditEvent, type AuditFilter, type ExportRecord } from '../governanceApi'
import type { Pagination } from '../authApi'
import { Button, Empty, FilterSelect, Input, Rows, SearchBox, Sheet, Table, Tabs } from '../ui'
import { BRAND_OPTIONS, ErrorLine, Muted, Pill, brandName, fmtDateTime } from './common'

const MODULES = ['identity', 'roles', 'sessions', 'security', 'access-review', 'organization', 'cms', 'crm', 'export']
const RISK_COLOR: Record<string, string> = { LOW: 'var(--sys-blue)', MEDIUM: 'var(--sys-orange)', HIGH: 'var(--sys-red)', CRITICAL: 'var(--sys-pink)' }

type Tab = 'events' | 'exports'

/** Audit control tower (Part 38.33–38.36). Read-only: audit rows can't be edited or deleted, even by the database user. */
export default function AuditPage() {
  const [tab, setTab] = useState<Tab>('events')
  return (
    <div className="flex flex-col gap-5">
      <p className="flex items-center gap-2 text-[13px] text-muted">
        <Lock size={14} /> Audit records are append-only. They can’t be edited or deleted.
      </p>
      <Tabs
        id="audit-tab"
        label="Audit view"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'events', label: 'Audit events' },
          { value: 'exports', label: 'Data exports' },
        ]}
      />
      {tab === 'events' ? <Events /> : <Exports />}
    </div>
  )
}

function Events() {
  const [filter, setFilter] = useState<AuditFilter>({})
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<AuditEvent[] | null>(null)
  const [pagination, setPagination] = useState<Pagination | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<AuditEvent | null>(null)

  const load = useCallback(() => {
    listAudit({ ...filter, q: query.trim() || undefined }, page, 50)
      .then((result) => {
        setRows(result.items)
        setPagination(result.pagination)
        setError('')
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Audit events couldn’t be loaded'))
  }, [filter, query, page])
  useEffect(() => {
    const t = setTimeout(load, 250)
    return () => clearTimeout(t)
  }, [load])
  const set = (patch: AuditFilter) => {
    setPage(1)
    setFilter((f) => ({ ...f, ...patch }))
  }

  return (
    <Reveal className="glass rounded-[22px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={query} onChange={(v) => { setPage(1); setQuery(v) }} placeholder="Search action, person, reason or record" className="min-w-[220px] flex-1" />
        <FilterSelect value={filter.module ?? ''} onChange={(e) => set({ module: e.target.value || undefined })} aria-label="Module">
          <option value="">All modules</option>
          {MODULES.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </FilterSelect>
        <FilterSelect value={filter.brand ?? ''} onChange={(e) => set({ brand: e.target.value || undefined })} aria-label="Brand">
          <option value="">All brands</option>
          {BRAND_OPTIONS.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect value={filter.result ?? ''} onChange={(e) => set({ result: e.target.value || undefined })} aria-label="Result">
          <option value="">Any result</option>
          <option value="SUCCESS">Success</option>
          <option value="FAILURE">Failure</option>
        </FilterSelect>
        <FilterSelect value={filter.risk ?? ''} onChange={(e) => set({ risk: e.target.value || undefined })} aria-label="Risk">
          <option value="">Any risk</option>
          {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </FilterSelect>
        <label className="flex items-center gap-1.5 text-[12.5px] text-muted">
          From <Input type="date" className="h-9 w-[150px]" value={filter.from?.slice(0, 10) ?? ''} onChange={(e) => set({ from: e.target.value ? new Date(`${e.target.value}T00:00:00`).toISOString() : undefined })} />
        </label>
        <label className="flex items-center gap-1.5 text-[12.5px] text-muted">
          To <Input type="date" className="h-9 w-[150px]" value={filter.to?.slice(0, 10) ?? ''} onChange={(e) => set({ to: e.target.value ? new Date(`${e.target.value}T23:59:59`).toISOString() : undefined })} />
        </label>
      </div>
      <ErrorLine text={error} />
      <div className="mt-3">
        <Table minWidth={980} head={['When', 'Who', 'Action', 'Module', 'Record', 'Brand', 'Result', 'Reason']} empty={rows && !rows.length && <Empty>No audit events match.</Empty>}>
          {(rows ?? []).map((e) => (
            <tr key={e.id} className="cursor-pointer" onClick={() => setOpen(e)}>
              <td className="whitespace-nowrap">{fmtDateTime(e.createdAt)}</td>
              <td className="max-w-[180px] truncate">{e.actorName ?? 'system'}</td>
              <td>
                <span className="flex items-center gap-1.5 font-medium">
                  {e.action}
                  {e.riskLevel && <Pill color={RISK_COLOR[e.riskLevel] ?? 'var(--sys-gray)'}>{e.riskLevel}</Pill>}
                </span>
              </td>
              <td className="text-muted">{e.module ?? '—'}</td>
              <td className="max-w-[160px] truncate text-muted">{e.entityType}</td>
              <td>{e.brand ? brandName(e.brand) : '—'}</td>
              <td>
                <Pill color={e.result === 'SUCCESS' ? 'var(--sys-green)' : 'var(--sys-red)'}>{e.result === 'SUCCESS' ? 'Success' : 'Failure'}</Pill>
              </td>
              <td className="max-w-[200px] truncate text-muted">{e.reason ?? '—'}</td>
            </tr>
          ))}
        </Table>
        {!rows && !error && <Muted>Loading…</Muted>}
        {pagination && pagination.totalPages > 1 && (
          <div className="mt-3 flex items-center gap-2 text-[12.5px] text-muted">
            <Button variant="plain" className="h-8 px-3" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            Page {page} of {pagination.totalPages} · {pagination.total} events
            <Button variant="plain" className="h-8 px-3" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        )}
      </div>
      <EventSheet event={open} onClose={() => setOpen(null)} />
    </Reveal>
  )
}

/** Fields that differ between before and after, for a readable diff (Part 38.21). */
function diff(before: unknown, after: unknown): { key: string; from: string; to: string }[] {
  const a = before && typeof before === 'object' ? (before as Record<string, unknown>) : {}
  const b = after && typeof after === 'object' ? (after as Record<string, unknown>) : {}
  const show = (v: unknown) => (v === undefined || v === null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v))
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((key) => JSON.stringify(a[key]) !== JSON.stringify(b[key]))
    .map((key) => ({ key, from: show(a[key]), to: show(b[key]) }))
}

function EventSheet({ event, onClose }: { event: AuditEvent | null; onClose: () => void }) {
  const changes = event ? diff(event.before, event.after) : []
  return (
    <Sheet open={!!event} onClose={onClose} width={600} title={event?.action ?? ''} sub={event ? fmtDateTime(event.createdAt) : undefined}>
      {event && (
        <div className="flex flex-col gap-4">
          <Rows
            rows={[
              ['Who', `${event.actorName ?? 'system'}${event.actorRole ? ` (${event.actorRole})` : ''}`],
              ['Module', event.module ?? '—'],
              ['Record', `${event.entityType}${event.entityId ? ` · ${event.entityId}` : ''}`],
              ['Brand', event.brand ? brandName(event.brand) : '—'],
              ['Market', event.market ?? '—'],
              ['Result', event.result],
              ['Risk', event.riskLevel ?? '—'],
              ['Reason', event.reason ?? '—'],
              ['IP address', event.ip ?? '—'],
              ['Device', event.userAgent ?? '—'],
              ['Correlation ID', event.correlationId ?? '—'],
              ['Audit ID', event.id],
            ]}
          />
          {changes.length > 0 && (
            <div>
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-muted">Changes</p>
              <ul className="divide-y divide-[var(--hair)] rounded-[16px] bg-[var(--tint-1)] px-3.5 text-[12.5px]">
                {changes.map((c) => (
                  <li key={c.key} className="grid grid-cols-[110px_1fr] gap-2 py-2">
                    <span className="font-medium">{c.key}</span>
                    <span className="min-w-0 break-words">
                      <span className="text-[var(--sys-red)] line-through decoration-1">{c.from}</span> → <span className="text-[var(--sys-green)]">{c.to}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {changes.length === 0 && (event.before != null || event.after != null) && (
            <pre className="overflow-x-auto rounded-[14px] bg-[var(--tint-1)] p-3 text-[11.5px] text-muted">{JSON.stringify(event.after ?? event.before, null, 2)}</pre>
          )}
        </div>
      )}
    </Sheet>
  )
}

function Exports() {
  const [rows, setRows] = useState<ExportRecord[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    listExports(1, 100)
      .then((page) => setRows(page.items))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Exports couldn’t be loaded'))
  }, [])
  return (
    <Reveal className="glass rounded-[22px] p-4 sm:p-5">
      <Muted>Every CSV download from the dashboard is recorded here (Part 38.46).</Muted>
      <ErrorLine text={error} />
      <div className="mt-3">
        <Table minWidth={700} head={['When', 'Who', 'Dataset', 'Rows', 'Brand', 'IP']} empty={rows && !rows.length && <Empty>No exports yet.</Empty>}>
          {(rows ?? []).map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
              <td>{r.actor}</td>
              <td className="font-medium">{r.dataset}</td>
              <td className="tabular-nums">{r.rowCount}</td>
              <td>{r.brand ? brandName(r.brand) : '—'}</td>
              <td className="text-muted">{r.ip ?? '—'}</td>
            </tr>
          ))}
        </Table>
      </div>
    </Reveal>
  )
}
