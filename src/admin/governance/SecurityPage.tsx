import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, KeyRound, Lock, ShieldAlert } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { closeSecurityEvent, loginAttempts, loginMonitor, securityEvents, securitySummary, updateSecurityEvent, SECURITY_STATUSES, type LoginAttempt, type LoginWatch, type SecurityEvent, type SecuritySummary } from '../governanceApi'
import ReauthSheet, { type ReauthRequest } from '../ReauthSheet'
import { Button, Empty, Field, FilterSelect, Rows, SelectInput, Sheet, StatTiles, Table, Tabs, TextArea } from '../ui'
import { ErrorLine, Muted, Pill, SEVERITY_COLOR, ago, fmtDateTime, reasonLabel } from './common'

const WATCH_COLOR: Record<LoginWatch['status'], string> = {
  NORMAL: 'var(--sys-green)',
  WARNING: 'var(--sys-orange)',
  SUSPICIOUS: 'var(--sys-red)',
  BLOCKED: 'var(--sys-pink)',
}

const TYPE_LABEL: Record<string, string> = {
  repeated_failed_logins: 'Repeated failed sign-ins',
  account_locked: 'Account locked',
  disabled_account_attempt: 'Disabled account sign-in',
  token_reuse: 'Sign-in token reused',
  access_violation: 'Access violation',
}

type Tab = 'events' | 'monitor' | 'attempts'

/** Security operations (Part 38.16, 38.37, 38.38): failed sign-ins and security events with their lifecycle. */
export default function SecurityPage() {
  const [tab, setTab] = useState<Tab>('events')
  const [summary, setSummary] = useState<SecuritySummary | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  useEffect(() => {
    securitySummary()
      .then(setSummary)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Security data couldn’t be loaded'))
  }, [version])

  return (
    <div className="flex flex-col gap-5">
      <StatTiles
        items={[
          { label: 'Open events', value: summary?.openEvents ?? 0, color: 'var(--sys-orange)', icon: <ShieldAlert size={16} /> },
          { label: 'High or critical', value: summary?.highOpenEvents ?? 0, color: 'var(--sys-red)', icon: <AlertTriangle size={16} /> },
          { label: 'Failed sign-ins (24 h)', value: summary?.failedSignIns24h ?? 0, color: 'var(--sys-purple)', icon: <KeyRound size={16} /> },
          { label: 'Locked accounts', value: summary?.lockedAccounts ?? 0, color: 'var(--sys-pink)', icon: <Lock size={16} />, note: 'Unlock under Admin Users' },
        ]}
      />
      <ErrorLine text={error} />
      <Tabs
        id="security-tab"
        label="Security view"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'events', label: 'Security events' },
          { value: 'monitor', label: 'Failed sign-in monitor' },
          { value: 'attempts', label: 'All sign-in attempts' },
        ]}
      />
      {tab === 'events' && <Events version={version} onChange={refresh} />}
      {tab === 'monitor' && <Monitor version={version} />}
      {tab === 'attempts' && <Attempts version={version} />}
    </div>
  )
}

function Events({ version, onChange }: { version: number; onChange: () => void }) {
  const [filter, setFilter] = useState<{ open: boolean; severity: string }>({ open: true, severity: '' })
  const [rows, setRows] = useState<SecurityEvent[] | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<SecurityEvent | null>(null)
  const [reauth, setReauth] = useState<ReauthRequest | null>(null)
  const load = useCallback(() => {
    securityEvents({ open: filter.open || undefined, severity: filter.severity || undefined })
      .then((page) => setRows(page.items))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Events couldn’t be loaded'))
  }, [filter])
  useEffect(() => load(), [load, version])

  return (
    <Reveal className="glass rounded-[22px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect value={filter.open ? 'open' : 'all'} onChange={(e) => setFilter({ ...filter, open: e.target.value === 'open' })} aria-label="Which events">
          <option value="open">Open</option>
          <option value="all">All, including closed</option>
        </FilterSelect>
        <FilterSelect value={filter.severity} onChange={(e) => setFilter({ ...filter, severity: e.target.value })} aria-label="Severity">
          <option value="">Any severity</option>
          {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </FilterSelect>
      </div>
      <ErrorLine text={error} />
      <div className="mt-3">
        <Table minWidth={820} head={['Event', 'Severity', 'Status', 'Who', 'Seen', 'Last seen']} empty={rows && !rows.length && <Empty>No security events.</Empty>}>
          {(rows ?? []).map((e) => (
            <tr key={e.id} className="cursor-pointer" onClick={() => setOpen(e)}>
              <td>
                <span className="block font-medium">{TYPE_LABEL[e.type] ?? e.type}</span>
                <span className="block max-w-[280px] truncate text-[11.5px] text-muted">{e.title}</span>
              </td>
              <td>
                <Pill color={SEVERITY_COLOR[e.severity]}>{e.severity}</Pill>
              </td>
              <td>{e.status}</td>
              <td className="max-w-[180px] truncate">{e.identifier ?? e.adminId ?? '—'}</td>
              <td className="tabular-nums">{e.occurrences}×</td>
              <td className="whitespace-nowrap text-muted">{ago(e.lastSeenAt)}</td>
            </tr>
          ))}
        </Table>
        {!rows && !error && <Muted>Loading…</Muted>}
      </div>
      {open && (
        <EventSheet
          key={open.id}
          event={open}
          onClose={() => setOpen(null)}
          onSaved={(saved) => {
            setOpen(saved)
            load()
            onChange()
          }}
          onClose2={(e) =>
            setReauth({
              title: 'Close security event',
              impact: ['The event is closed and leaves the open queue.', 'Its notes and history are kept.'],
              context: [
                { label: 'Event', value: TYPE_LABEL[e.type] ?? e.type },
                { label: 'Severity', value: e.severity },
              ],
              confirmLabel: 'Close event',
              run: async (reason, token) => {
                const saved = await closeSecurityEvent(e.id, reason, token)
                setOpen(saved)
                load()
                onChange()
              },
            })
          }
        />
      )}
      <ReauthSheet request={reauth} onClose={() => setReauth(null)} />
    </Reveal>
  )
}

function EventSheet({ event, onClose, onSaved, onClose2 }: { event: SecurityEvent; onClose: () => void; onSaved: (e: SecurityEvent) => void; onClose2: (e: SecurityEvent) => void }) {
  const [status, setStatus] = useState(event.status)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const closed = event.status === 'CLOSED'

  async function save() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      onSaved(await updateSecurityEvent(event.id, { status: status !== event.status ? status : undefined, note: note.trim() || undefined }))
      setNote('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      width={560}
      title={TYPE_LABEL[event.type] ?? event.type}
      sub={event.title}
      footer={
        !closed && (
          <>
            <Button variant="plain" onClick={() => onClose2(event)}>
              Close event
            </Button>
            <Button className="ml-auto" disabled={busy || (status === event.status && !note.trim())} onClick={() => void save()}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Pill color={SEVERITY_COLOR[event.severity]}>{event.severity}</Pill>
          <Pill color="var(--sys-indigo)">{event.status}</Pill>
        </div>
        <Rows
          rows={[
            ['Account', event.identifier ?? event.adminId ?? '—'],
            ['IP address', event.ip ?? '—'],
            ['Occurrences', String(event.occurrences)],
            ['First seen', fmtDateTime(event.firstSeenAt)],
            ['Last seen', fmtDateTime(event.lastSeenAt)],
            ['Closed', fmtDateTime(event.closedAt)],
          ]}
        />
        {event.details && <pre className="overflow-x-auto rounded-[14px] bg-[var(--tint-1)] p-3 text-[11.5px] text-muted">{JSON.stringify(event.details, null, 2)}</pre>}
        {!closed && (
          <>
            <Field label="Status" hint="Detected → classified → assigned → investigated → contained → resolved">
              <SelectInput value={status} onChange={(e) => setStatus(e.target.value as SecurityEvent['status'])}>
                {SECURITY_STATUSES.filter((s) => s !== 'CLOSED').map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Add a note">
              <TextArea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you find or do?" />
            </Field>
          </>
        )}
        {event.notes && <pre className="whitespace-pre-wrap rounded-[14px] bg-[var(--tint-1)] p-3 text-[12.5px]">{event.notes}</pre>}
        <ErrorLine text={error} />
      </div>
    </Sheet>
  )
}

function Monitor({ version }: { version: number }) {
  const [rows, setRows] = useState<LoginWatch[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    loginMonitor()
      .then(setRows)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Couldn’t load the monitor'))
  }, [version])
  return (
    <Reveal className="glass rounded-[22px] p-4 sm:p-5">
      <Muted>Accounts with failed sign-ins in the last 24 hours. 3 failures in 15 minutes is a warning, 5 is suspicious, and 10 in 30 minutes locks the account.</Muted>
      <ErrorLine text={error} />
      <div className="mt-3">
        <Table minWidth={760} head={['Account', 'Status', 'Last 15 min', 'Last 24 h', 'Last reason', 'IPs', 'Last failure']} empty={rows && !rows.length && <Empty>No failed sign-ins in the last 24 hours.</Empty>}>
          {(rows ?? []).map((r) => (
            <tr key={r.identifier}>
              <td className="font-medium">{r.identifier}</td>
              <td>
                <Pill color={WATCH_COLOR[r.status]}>{r.status}</Pill>
              </td>
              <td className="tabular-nums">{r.failuresRecent}</td>
              <td className="tabular-nums">{r.failures24h}</td>
              <td>{r.lastReason ? reasonLabel(r.lastReason) : '—'}</td>
              <td className="max-w-[160px] truncate text-muted">{r.ips.join(', ') || '—'}</td>
              <td className="whitespace-nowrap text-muted">{ago(r.lastFailureAt)}</td>
            </tr>
          ))}
        </Table>
      </div>
    </Reveal>
  )
}

function Attempts({ version }: { version: number }) {
  const [filter, setFilter] = useState('')
  const [rows, setRows] = useState<LoginAttempt[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    loginAttempts({ success: filter === '' ? undefined : filter === 'ok' }, 1, 100)
      .then((page) => setRows(page.items))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Couldn’t load sign-ins'))
  }, [filter, version])
  return (
    <Reveal className="glass rounded-[22px] p-4 sm:p-5">
      <FilterSelect value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Result">
        <option value="">All attempts</option>
        <option value="ok">Successful</option>
        <option value="failed">Failed</option>
      </FilterSelect>
      <ErrorLine text={error} />
      <div className="mt-3">
        <Table minWidth={760} head={['When', 'Account', 'Result', 'IP', 'Device']} empty={rows && !rows.length && <Empty>No sign-in attempts yet.</Empty>}>
          {(rows ?? []).map((a) => (
            <tr key={a.id}>
              <td className="whitespace-nowrap">{fmtDateTime(a.createdAt)}</td>
              <td className="font-medium">{a.identifier}</td>
              <td>
                <Pill color={a.success ? 'var(--sys-green)' : 'var(--sys-red)'}>{reasonLabel(a.reason)}</Pill>
              </td>
              <td className="text-muted">{a.ip ?? '—'}</td>
              <td className="max-w-[260px] truncate text-muted">{a.userAgent ?? '—'}</td>
            </tr>
          ))}
        </Table>
      </div>
    </Reveal>
  )
}
