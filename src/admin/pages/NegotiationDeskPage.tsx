import { useMemo, useState } from 'react'
import { BellRing, Handshake, Percent, ShieldAlert, Trophy } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import type { Rec } from '../types'
import { firstPrice, followUpColor, isOpenQuote, negotiatedOff, offerStatusColor, quoteStatusColor } from '../quotes'
import { Button, Chip, Empty, SearchBox, StatTiles, Table, fmtDate, fmtTime, money } from '../ui'
import { QuoteNegotiationSheet } from './QuoteNegotiation'

const when = (s: unknown) => (s ? `${fmtDate(String(s))}, ${fmtTime(String(s))}` : '—')
const DAY = 86_400_000

/** Negotiation desk: every open price discussion, offers waiting for a manager, and follow-ups that are due. */
export default function NegotiationDeskPage() {
  const { data, session } = useAdmin()
  const [open, setOpen] = useState<Rec | null>(null)
  const [query, setQuery] = useState('')
  // Fixed when the page opens, so overdue counts don't shift on every render
  const [now] = useState(() => Date.now())
  const quotes = useMemo(() => data.records.quotations ?? [], [data.records.quotations])
  const offers = useMemo(() => data.records.quotationOffers ?? [], [data.records.quotationOffers])
  const followUps = useMemo(() => data.records.quotationFollowUps ?? [], [data.records.quotationFollowUps])
  const byRef = useMemo(() => new Map(quotes.map((q) => [String(q.ref), q])), [quotes])
  const canApprove = !!session?.permissions?.includes('quotation:approve') || session?.role === 'Super admin'

  const q = query.trim().toLowerCase()
  const live = quotes.filter((r) => isOpenQuote(r)).filter((r) => !q || `${String(r.ref)} ${String(r.name)} ${String(r.email)} ${String(r.pickup)} ${String(r.dropoff)}`.toLowerCase().includes(q))
  const waiting = offers.filter((o) => o.status === 'Pending approval')
  const due = followUps.filter((f) => f.status === 'Due' || (f.status === 'Scheduled' && Date.parse(String(f.dueAt)) <= now)).sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt)))

  // Outcomes in the last 90 days, by when the customer answered (or the quotation was made)
  const recent = quotes.filter((r) => ['Accepted', 'Converted', 'Declined', 'Expired'].includes(String(r.status)) && now - Date.parse(String(r.respondedAt || r.createdAt)) <= 90 * DAY)
  const won = recent.filter((r) => r.status === 'Accepted' || r.status === 'Converted')
  const winRate = recent.length ? Math.round((won.length / recent.length) * 100) : 0
  const avgOff = won.length ? won.reduce((t, r) => t + negotiatedOff(r).percent, 0) / won.length : 0
  const reasons = Object.entries(
    recent
      .filter((r) => r.status === 'Declined' || r.status === 'Expired')
      .reduce<Record<string, number>>((acc, r) => {
        const why = String(r.declineReason || r.status)
        acc[why] = (acc[why] ?? 0) + 1
        return acc
      }, {}),
  ).sort((a, b) => b[1] - a[1])
  const lost = reasons.reduce((t, [, n]) => t + n, 0)

  const lastOffer = (ref: string, party?: string) => offers.filter((o) => o.quoteRef === ref && (!party || o.party === party)).sort((a, b) => Number(b.id) - Number(a.id))[0]

  return (
    <div className="flex flex-col gap-5">
      <StatTiles
        items={[
          { label: 'Open negotiations', value: quotes.filter((r) => isOpenQuote(r)).length, color: 'var(--sys-indigo)', icon: <Handshake size={16} />, note: `${money(quotes.filter((r) => isOpenQuote(r)).reduce((t, r) => t + (Number(r.price) || 0), 0))} on the table` },
          { label: 'Waiting for approval', value: waiting.length, color: 'var(--sys-orange)', icon: <ShieldAlert size={16} />, note: canApprove ? 'You can decide these' : 'A manager decides these' },
          { label: 'Follow-ups due', value: due.length, color: 'var(--sys-red)', icon: <BellRing size={16} /> },
          { label: 'Win rate, 90 days', value: winRate, format: (n) => `${n}%`, color: 'var(--sys-green)', icon: <Trophy size={16} />, note: `${won.length} of ${recent.length} answered` },
          { label: 'Average discount won', value: Math.round(avgOff * 10) / 10, format: (n) => `${n}%`, color: 'var(--sys-purple)', icon: <Percent size={16} />, note: 'Off the first price' },
        ]}
      />

      {waiting.length > 0 && (
        <Reveal className="glass rounded-[22px] p-4 sm:p-5">
          <h2 className="mb-3 text-[15px] font-semibold">Waiting for approval</h2>
          <Table minWidth={760} head={['Quote', 'Customer', 'First price', 'Offer', 'Why', 'Asked by', '']}>
            {waiting.map((o) => {
              const quote = byRef.get(String(o.quoteRef))
              return (
                <tr key={String(o.id)}>
                  <td className="font-medium">{String(o.quoteRef)}</td>
                  <td>{String(quote?.name ?? '—')}</td>
                  <td className="tabular-nums">{quote ? money(firstPrice(quote)) : '—'}</td>
                  <td className="tabular-nums font-semibold">{money(Number(o.amount) || 0)}</td>
                  <td className="max-w-[260px] text-[12.5px] text-[var(--sys-orange)]">{String(o.approvalWhy)}</td>
                  <td className="text-muted">
                    {String(o.by)}
                    <span className="block text-[11.5px]">{when(o.at)}</span>
                  </td>
                  <td className="text-right">
                    <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" disabled={!quote} onClick={() => quote && setOpen(quote)}>
                      {canApprove ? 'Review' : 'Open'}
                    </Button>
                  </td>
                </tr>
              )
            })}
          </Table>
        </Reveal>
      )}

      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <h2 className="mb-3 text-[15px] font-semibold">Follow-ups due</h2>
        <Table minWidth={720} head={['When', 'Quote', 'Customer', 'Follow-up', 'By', 'Who', '']} empty={!due.length && <Empty>Nothing due. Reminders are planned when a quotation is sent.</Empty>}>
          {due.map((f) => {
            const quote = byRef.get(String(f.quoteRef))
            return (
              <tr key={String(f.id)}>
                <td className="whitespace-nowrap text-[var(--sys-orange)]">{when(f.dueAt)}</td>
                <td className="font-medium">{String(f.quoteRef)}</td>
                <td>{String(quote?.name ?? '—')}</td>
                <td>
                  {String(f.title)} <Chip color={followUpColor[String(f.status)] ?? 'var(--sys-gray)'}>Due</Chip>
                </td>
                <td>{String(f.channel)}</td>
                <td className="text-muted">{String(f.assignee || '—')}</td>
                <td className="text-right">
                  <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" disabled={!quote} onClick={() => quote && setOpen(quote)}>
                    Open
                  </Button>
                </td>
              </tr>
            )
          })}
        </Table>
      </Reveal>

      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="text-[15px] font-semibold">Open negotiations</h2>
          <SearchBox value={query} onChange={setQuery} placeholder="Search quote, customer or journey" className="ml-auto max-w-[320px]" />
        </div>
        <Table minWidth={980} head={['Quote', 'Customer', 'First price', 'Our price', 'Their last offer', 'Rounds', 'Last move', 'Valid until', 'Status']} empty={!live.length && <Empty>No quotations are being negotiated.</Empty>}>
          {live.map((r) => {
            const theirs = lastOffer(String(r.ref), 'Customer')
            const last = lastOffer(String(r.ref))
            const expiring = r.validUntil && Date.parse(String(r.validUntil)) - now < 2 * DAY
            return (
              <tr key={String(r.id)} className="cursor-pointer" onClick={() => setOpen(r)}>
                <td className="font-medium">{String(r.ref)}</td>
                <td>
                  {String(r.name)}
                  <span className="block text-[11.5px] text-muted">{String(r.email)}</span>
                </td>
                <td className="tabular-nums text-muted">{money(firstPrice(r))}</td>
                <td className="tabular-nums font-semibold">{money(Number(r.price) || 0)}</td>
                <td className="tabular-nums">{theirs ? <Chip color={offerStatusColor[String(theirs.status)] ?? 'var(--sys-gray)'}>{money(Number(theirs.amount) || 0)}</Chip> : '—'}</td>
                <td className="tabular-nums">{Number(r.rounds) || 0}</td>
                <td className="whitespace-nowrap text-muted">{last ? when(last.at) : when(r.sentAt || r.createdAt)}</td>
                <td className={`whitespace-nowrap ${expiring ? 'text-[var(--sys-orange)]' : 'text-muted'}`}>{r.validUntil ? fmtDate(String(r.validUntil)) : '—'}</td>
                <td>
                  <span className="flex flex-wrap gap-1">
                    <Chip color={quoteStatusColor[String(r.status)] ?? 'var(--sys-gray)'}>{String(r.status)}</Chip>
                    {r.approval === 'Pending' && <Chip color="var(--sys-orange)">Approval</Chip>}
                  </span>
                </td>
              </tr>
            )
          })}
        </Table>
      </Reveal>

      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <h2 className="mb-1 text-[15px] font-semibold">Why quotations are lost</h2>
        <p className="mb-3 text-[12.5px] text-muted">Declined and expired quotations in the last 90 days.</p>
        {reasons.length ? (
          <ul className="flex flex-col gap-2">
            {reasons.map(([why, n]) => (
              <li key={why} className="flex items-center gap-3 text-[13px]">
                <span className="w-[170px] shrink-0">{why}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--fill)]">
                  <span className="block h-full rounded-full bg-[var(--sys-red)]" style={{ width: `${(n / lost) * 100}%` }} />
                </span>
                <span className="w-8 text-right tabular-nums text-muted">{n}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No lost quotations in the last 90 days.</Empty>
        )}
      </Reveal>

      {open && <QuoteNegotiationSheet quote={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
