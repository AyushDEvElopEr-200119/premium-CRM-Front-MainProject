import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, CheckCheck, ChevronDown, Clock, RefreshCw, Search, Send, TriangleAlert } from 'lucide-react'
import { checkMessage, listMessages, type MessageEntry, type MessagePage, type MessageStatus } from '../cmsApi'
import { cn } from '../../components/ui'
import type { Brand } from '../types'
import { Button, Chip, Group, Input, SelectInput, fmtDate, fmtTime } from '../ui'

const STATUS: Record<MessageStatus, { label: string; color: string; icon: typeof Check; hint: string }> = {
  pending: { label: 'Pending', color: 'var(--sys-orange)', icon: Clock, hint: 'The provider accepted it and is still working on it' },
  sent: { label: 'Sent', color: 'var(--sys-blue)', icon: Check, hint: 'Handed to the phone network' },
  delivered: { label: 'Delivered', color: 'var(--sys-green)', icon: CheckCheck, hint: 'Reached the phone' },
  read: { label: 'Read', color: 'var(--sys-green)', icon: CheckCheck, hint: 'Opened by the recipient' },
  failed: { label: 'Failed', color: 'var(--sys-red)', icon: TriangleAlert, hint: 'Not delivered' },
}
const ORDER: MessageStatus[] = ['pending', 'sent', 'delivered', 'read', 'failed']
const PROVIDER: Record<string, string> = { meta: 'Meta', twilio: 'Twilio', vonage: 'Vonage', infobip: 'Infobip', smtp: 'Mail server' }
const when = (iso: string) => `${fmtDate(iso)} · ${fmtTime(iso)}`
const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : 'The message log could not be loaded')

/** Every WhatsApp or SMS message of the brand, and what became of it. `sent` is the newest one's id, checked shortly after. */
export function MessageLog({ brand, channel, sent }: { brand: Brand; channel: 'whatsapp' | 'sms' | 'mail'; sent: { id: string | null; at: number } | null }) {
  const what = channel === 'whatsapp' ? 'WhatsApp' : channel === 'sms' ? 'SMS' : 'Mail'
  const [data, setData] = useState<MessagePage | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState<MessageStatus | ''>('')
  const [words, setWords] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState<string[]>([])
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [open, setOpen] = useState<string | null>(null)
  const turn = useRef(0)

  const load = useCallback(async () => {
    const mine = ++turn.current
    setBusy(true)
    try {
      const next = await listMessages(brand, channel, { page, status, q })
      if (mine !== turn.current) return
      setData(next)
      setError('')
    } catch (e) {
      if (mine === turn.current) setError(errorText(e))
    } finally {
      if (mine === turn.current) setBusy(false)
    }
  }, [brand, channel, page, status, q])

  useEffect(() => {
    void load()
  }, [load, sent])

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(words.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [words])

  const check = useCallback(
    async (id: string, quiet = false) => {
      if (channel === 'mail') return // a mail server only says whether it took the email
      setChecking((c) => [...c, id])
      setNotes((n) => ({ ...n, [id]: '' }))
      try {
        const row = await checkMessage(brand, channel, id)
        setData((d) => d && { ...d, items: d.items.map((i) => (i.id === id ? row : i)) })
        if (!quiet && row.status === 'pending') setNotes((n) => ({ ...n, [id]: 'Still pending. Check again in a minute.' }))
      } catch (e) {
        if (!quiet) setNotes((n) => ({ ...n, [id]: errorText(e) }))
      } finally {
        setChecking((c) => c.filter((x) => x !== id))
      }
    },
    [brand, channel],
  )

  // Look once more shortly after a test, so its status is usually there without asking
  useEffect(() => {
    if (!sent?.id) return
    const id = sent.id
    const timer = setTimeout(() => void check(id, true), 6000)
    return () => clearTimeout(timer)
  }, [sent, check])

  const rows = data?.items ?? []
  return (
    <Group
      title={channel === 'mail' ? 'Test email log' : `${what} message log`}
      right={
        <Button variant="plain" className="h-7 px-3 text-[12px]" disabled={busy} onClick={() => void load()}>
          <RefreshCw size={13} className={cn(busy && 'animate-spin')} /> Refresh
        </Button>
      }
      footer={channel === 'mail' ? `Test emails, kept for ${data?.keepDays ?? 90} days. Sent means the mail server took the email; it can still be returned or marked as spam. Sign-in codes are not kept here.` : `Test messages and notifications, kept for ${data?.keepDays ?? 90} days. Pending means the provider accepted the message.${data && !data.reports ? ' Automatic delivery reports from Infobip need PUBLIC_API_URL on the server; until then use Check status where the provider offers it, or the provider’s own logs.' : ''}`}
    >
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <label className="relative min-w-56 flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <span className="sr-only">Search messages</span>
          <Input type="search" placeholder={channel === 'mail' ? 'Address or text' : 'Number, text or message id'} value={words} onChange={(e) => setWords(e.target.value)} className="h-9 !pl-9" maxLength={60} />
        </label>
        <span className="w-48">
          <SelectInput aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value as MessageStatus | ''); setPage(1) }}>
            <option value="">All statuses</option>
            {ORDER.map((s) => <option key={s} value={s}>{STATUS[s].label}{data ? ` (${data.counts[s] ?? 0})` : ''}</option>)}
          </SelectInput>
        </span>
      </div>
      {error && <p role="alert" className="border-t border-[var(--hair)] px-4 py-3 text-[12.5px] text-[var(--sys-red)]">{error}</p>}
      {!error && !data && <p className="border-t border-[var(--hair)] px-4 py-3 text-[13px] text-muted">Loading…</p>}
      {data && !rows.length && <p className="border-t border-[var(--hair)] px-4 py-6 text-center text-[13px] text-muted">{q || status ? 'No messages match.' : channel === 'mail' ? 'No test emails yet. Send one to see it here.' : `No ${what} messages yet. Send a test to see it here.`}</p>}
      <ul>
        {rows.map((m) => <Row key={m.id} m={m} open={open === m.id} onOpen={() => setOpen(open === m.id ? null : m.id)} checking={checking.includes(m.id)} note={notes[m.id]} onCheck={() => void check(m.id)} />)}
      </ul>
      {data && data.pages > 1 && (
        <div className="flex items-center justify-between gap-2 border-t border-[var(--hair)] px-4 py-2.5 text-[12px] text-muted">
          <span>{data.total.toLocaleString('en-GB')} messages · page {data.page} of {data.pages}</span>
          <span className="flex gap-2">
            <Button variant="plain" className="h-8 px-3" disabled={data.page <= 1 || busy} onClick={() => setPage(data.page - 1)}>Newer</Button>
            <Button variant="plain" className="h-8 px-3" disabled={data.page >= data.pages || busy} onClick={() => setPage(data.page + 1)}>Older</Button>
          </span>
        </div>
      )}
    </Group>
  )
}

function Row({ m, open, onOpen, checking, note, onCheck }: { m: MessageEntry; open: boolean; onOpen: () => void; checking: boolean; note?: string; onCheck: () => void }) {
  const s = STATUS[m.status] ?? STATUS.pending
  const Icon = s.icon
  const done = m.status === 'failed' || m.status === 'read'
  const facts: [string, string][] = [
    ['Provider', `${PROVIDER[m.provider] ?? m.provider} · ${m.connection}`],
    ...(m.provider === 'smtp' ? [] : [['Mode', m.mode === 'live' ? 'Live' : 'Test'] as [string, string]]),
    ['Type', m.kind || '—'],
    ['Sent by', m.sentBy || 'System'],
    ['Message id', m.messageId || '—'],
    ['Status since', m.statusAt ? when(m.statusAt) : '—'],
    ['Last checked', m.checkedAt ? when(m.checkedAt) : '—'],
  ]
  return (
    <li className="border-t border-[var(--hair)]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
        <button type="button" aria-expanded={open} onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <Send size={14} className="shrink-0 text-muted" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-2 text-[13px] font-medium">{m.to} <span className="text-[11.5px] font-normal text-muted">{when(m.createdAt)} · {m.provider === 'smtp' ? m.connection : `${PROVIDER[m.provider] ?? m.provider} · ${m.mode === 'live' ? 'Live' : 'Test'}`}</span></span>
            <span className="block truncate text-[12px] text-muted">{m.status === 'failed' && m.detail ? m.detail : m.message}</span>
          </span>
          <span title={s.hint}><Chip color={s.color}><Icon size={12} aria-hidden /> {s.label}</Chip></span>
          <ChevronDown size={14} aria-hidden className={cn('shrink-0 text-muted transition', open && 'rotate-180')} />
        </button>
        {m.checkable && !done && (
          <Button variant="plain" className="h-7 px-3 text-[12px]" disabled={checking} onClick={onCheck}>
            <RefreshCw size={12} className={cn(checking && 'animate-spin')} /> {checking ? 'Checking…' : 'Check status'}
          </Button>
        )}
      </div>
      {note && <p role="status" className="px-4 pb-2.5 text-[12px] text-muted">{note}</p>}
      {open && (
        <div className="px-4 pb-3 text-[12px]">
          <p className="whitespace-pre-wrap rounded-[10px] bg-[var(--tint-1)] px-3 py-2">{m.message}</p>
          <dl className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {facts.map(([k, v]) => <div key={k} className="flex gap-2"><dt className="w-24 shrink-0 text-muted">{k}</dt><dd className="min-w-0 break-all">{v}</dd></div>)}
          </dl>
          {m.detail && <p className="mt-2"><span className="text-muted">Provider says: </span>{m.detail}</p>}
        </div>
      )}
    </li>
  )
}
