import { useState } from 'react'
import { useAdmin } from '../store'
import type { Rec } from '../types'
import { quoteAsOf, quoteStatusColor } from '../quotes'
import { QuotePreview, openVersion, printProposal } from './QuoteWizardPage'
import { Button, Chip, Sheet, fmtDate, fmtTime, money } from '../ui'

/** Right-hand sheet: versions and everything recorded against one quotation. */
export function QuoteTimelineSheet({ quote, onClose }: { quote: Rec | null; onClose: () => void }) {
  const { data } = useAdmin()
  const ref = String(quote?.ref ?? '')
  const status = String(quote?.status ?? '')
  const versions = (data.records.quotationVersions ?? [])
    .filter((v) => v.quoteRef === ref)
    .slice()
    .sort((a, b) => Number(b.version) - Number(a.version) || String(b.at).localeCompare(String(a.at)))
  const shown = versions.length
    ? versions
    : quote
      ? [{ id: 0, version: Number(quote.version) || 1, at: quote.createdAt, price: quote.price, pickup: quote.pickup, dropoff: quote.dropoff, status: quote.status, by: '' }]
      : []
  const events = (data.records.quotationEvents ?? [])
    .filter((e) => e.quoteRef === ref)
    .slice()
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
  const createdLogged = events.some((e) => e.title === 'Quotation created')
  const [preview, setPreview] = useState<{ quote: Rec; version: number; source: Rec | null } | null>(null)

  function openPreview(version: Rec) {
    if (!quote) return
    setPreview({ quote: quoteAsOf(quote, version), version: Number(version.version) || 1, source: version.id ? version : null })
  }

  return (
    <Sheet
      open={!!quote}
      onClose={onClose}
      title={preview ? `Version ${preview.version}` : 'Quotation timeline'}
      sub={quote ? `${String(preview?.quote.name ?? quote.name)} · ${ref}` : undefined}
      width={preview ? 820 : 460}
      footer={
        preview && quote ? (
          <>
            <Button variant="plain" onClick={() => setPreview(null)}>Back</Button>
            <Button variant="plain" className="ml-auto" onClick={() => printProposal(ref)}>Download as PDF</Button>
            <Button variant="plain" onClick={() => { openVersion(quote, preview.source, 'edit'); onClose() }}>Edit</Button>
            <Button onClick={() => { openVersion(quote, preview.source, 'copy'); onClose() }}>Send to another customer</Button>
          </>
        ) : (
          <Button variant="plain" className="ml-auto" onClick={onClose}>Close</Button>
        )
      }
    >
      {preview ? (
        <QuotePreview quote={preview.quote} />
      ) : (
      <>
      {quote && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Chip color={quoteStatusColor[status] ?? 'var(--sys-gray)'}>{status || 'Draft'}</Chip>
          <span className="text-[12.5px] font-medium text-muted">Version {Number(quote.version) || shown[0]?.version || 1}</span>
          <span className="text-[12.5px] tabular-nums text-muted">{money(Number(quote.price) || 0)}</span>
        </div>
      )}
      <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Versions</p>
      {shown.length === 0 ? (
        <p className="text-[13px] text-muted">No versions saved yet.</p>
      ) : (
        <ol className="ml-1.5 border-l border-[var(--hair)]">
          {shown.map((v, i) => (
            <li key={`${v.version}|${v.at}|${i}`} className="relative pb-4 pl-5 last:pb-0">
              <span aria-hidden className="absolute -left-[5px] top-[7px] size-[9px] rounded-full bg-[var(--sys-indigo)] ring-2 ring-[var(--raised)]" />
              <p className="text-[13.5px] font-semibold">Version {String(v.version || 1)}{i === 0 ? ' · current' : ''}</p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-muted">
                {[v.pickup && v.dropoff ? `${v.pickup} → ${v.dropoff}` : '', money(Number(v.price) || 0), v.status, v.by ? `by ${v.by}` : ''].filter(Boolean).join(' · ')}
              </p>
              {v.at ? <p className="mt-1 text-[11.5px] tabular-nums text-muted">{fmtDate(String(v.at))}, {fmtTime(String(v.at))}</p> : null}
              {quote && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Button variant="plain" className="h-8 px-3 text-[12px]" onClick={() => openPreview(v as Rec)}>Preview</Button>
                  <Button variant="plain" className="h-8 px-3 text-[12px]" onClick={() => { openVersion(quote, v.id ? (v as Rec) : null, 'edit'); onClose() }}>Edit</Button>
                  <Button variant="plain" className="h-8 px-3 text-[12px]" onClick={() => { openVersion(quote, v.id ? (v as Rec) : null, 'copy'); onClose() }}>Send to another customer</Button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      <p className="mb-2 mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Activity</p>
      <ol className="ml-1.5 border-l border-[var(--hair)]">
        {!createdLogged && quote && (
          <li className="relative pb-4 pl-5">
            <span aria-hidden className="absolute -left-[5px] top-[7px] size-[9px] rounded-full bg-[var(--sys-blue)] ring-2 ring-[var(--raised)]" />
            <p className="text-[13.5px] font-semibold">Quotation created</p>
            <p className="mt-0.5 text-[12.5px] text-muted">{[quote.operator, quote.pickup && quote.dropoff ? `${quote.pickup} → ${quote.dropoff}` : ''].filter(Boolean).join(' · ')}</p>
            {quote.createdAt ? <p className="mt-1 text-[11.5px] tabular-nums text-muted">{fmtDate(String(quote.createdAt))}, {fmtTime(String(quote.createdAt))}</p> : null}
          </li>
        )}
        {events.map((e, i) => (
          <li key={`${e.at}|${e.title}|${i}`} className="relative pb-4 pl-5 last:pb-0">
            <span aria-hidden className="absolute -left-[5px] top-[7px] size-[9px] rounded-full ring-2 ring-[var(--raised)]" style={{ background: quoteStatusColor[String(e.status)] ?? 'var(--sys-blue)' }} />
            <p className="text-[13.5px] font-semibold">{String(e.title)}</p>
            {e.detail ? <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{String(e.detail)}</p> : null}
            {e.at ? <p className="mt-1 text-[11.5px] tabular-nums text-muted">{fmtDate(String(e.at))}, {fmtTime(String(e.at))}</p> : null}
          </li>
        ))}
        {!events.length && !quote && <li className="text-[13px] text-muted">Nothing recorded yet.</li>}
      </ol>
      </>
      )}
    </Sheet>
  )
}
