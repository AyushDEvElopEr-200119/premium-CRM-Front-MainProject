import { useAdmin } from '../store'
import type { Rec } from '../types'
import { leadStageColor, leadTimeline } from '../leads'
import { Button, Chip, Sheet, fmtDate, fmtTime } from '../ui'

/** Right-hand sheet: everything that has happened to one lead, newest first. */
export function LeadTimelineSheet({ lead, onClose }: { lead: Rec | null; onClose: () => void }) {
  const { data } = useAdmin()
  const stage = String(lead?.stage ?? '')
  const moments = lead ? leadTimeline(lead, data.records.leadActivities ?? [], data.records.leadEvents ?? []) : []

  return (
    <Sheet
      open={!!lead}
      onClose={onClose}
      title="Lead timeline"
      sub={lead ? `${String(lead.name)} · ${String(lead.ref)}` : undefined}
      width={440}
      footer={
        <Button variant="plain" className="ml-auto" onClick={onClose}>
          Close
        </Button>
      }
    >
      {lead && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Chip color={leadStageColor[stage as keyof typeof leadStageColor] ?? 'var(--sys-gray)'}>{stage || 'Lead'}</Chip>
          <span className="text-[12.5px] text-muted">{String(lead.owner || 'Unassigned')}</span>
          {lead.convertedRef ? <span className="font-mono text-[12px] text-muted">{String(lead.convertedRef)}</span> : null}
        </div>
      )}
      {moments.length === 0 ? (
        <p className="text-[13px] text-muted">Nothing recorded for this lead yet.</p>
      ) : (
        <ol className="ml-1.5 border-l border-[var(--hair)]">
          {moments.map((m, i) => (
            <li key={`${m.at}|${m.title}|${i}`} className="relative pb-5 pl-5 last:pb-0">
              <span aria-hidden className="absolute -left-[5px] top-[7px] size-[9px] rounded-full ring-2 ring-[var(--raised)]" style={{ background: m.color }} />
              <p className="text-[13.5px] font-semibold tracking-[-0.01em]">{m.title}</p>
              {m.detail ? <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{m.detail}</p> : null}
              {m.at ? (
                <p className="mt-1 text-[11.5px] tabular-nums text-muted">
                  {fmtDate(m.at)}, {fmtTime(m.at)}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  )
}
