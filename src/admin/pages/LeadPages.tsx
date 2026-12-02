import { useState } from 'react'
import { BellRing, CheckCircle2, Clock, MessageCircle, PoundSterling, Users } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import type { Rec } from '../types'
import { LEAD_STAGES, leadNow, leadSettings, leadStageColor, openLead } from '../leads'
import { LostReasonDialog } from './LostReasonDialog'
import { ActionsMenu, Chip, StatTiles, money } from '../ui'
import { LeadTimelineSheet } from './LeadTimeline'
import { LeadConnectSheet } from './LeadConnect'

/** Six columns, one per stage. Changing the menu on a card moves that lead. */
export function LeadPipelinePage() {
  const { data, actions } = useAdmin()
  const [timeline, setTimeline] = useState<Rec | null>(null)
  const [connect, setConnect] = useState<Rec | null>(null)
  const [losing, setLosing] = useState<Rec | null>(null)
  const rules = leadSettings(data.forms)
  const leads = data.records.leads ?? []
  const open = leads.filter((r) => r.stage !== 'Won' && r.stage !== 'Lost')
  const stats = [
    { label: 'Leads', value: leads.length, color: 'var(--sys-blue)', icon: <Users size={13} /> },
    { label: 'New', value: leads.filter((r) => r.stage === 'New').length, color: 'var(--sys-orange)', icon: <BellRing size={13} />, note: 'Not contacted yet' },
    { label: 'Open', value: open.length, color: 'var(--sys-teal)', icon: <Clock size={13} /> },
    { label: 'Open value', value: open.reduce((t, r) => t + (Number(r.value) || 0), 0), color: 'var(--sys-purple)', icon: <PoundSterling size={13} />, format: (n: number) => `£${Math.round(n).toLocaleString('en-GB')}` },
  ]

  return (
    <div className="flex flex-col gap-5">
      <StatTiles items={stats} />
      <Reveal>
        <div className="no-scrollbar -mx-1 overflow-x-auto px-1 pb-1">
          <div className="grid min-w-[1680px] grid-cols-9 gap-3">
            {LEAD_STAGES.map((stage) => {
              const items = leads.filter((r) => r.stage === stage)
              return (
                <section key={stage} className="glass flex min-w-0 flex-col rounded-[22px] p-3" aria-label={stage}>
                  <header className="mb-3 flex items-center gap-2 px-0.5">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: leadStageColor[stage] }} />
                    <h3 className="truncate text-[13px] font-semibold">{stage}</h3>
                    <span className="ml-auto text-[12px] font-medium tabular-nums text-muted">{items.length}</span>
                  </header>
                  <ul className="flex min-h-[88px] flex-col gap-2">
                    {items.length === 0 && <li className="px-1 py-6 text-center text-[12px] text-muted">None</li>}
                    {items.map((lead) => (
                      <li key={lead.id} className="cursor-pointer rounded-[16px] bg-[var(--tint-1)] p-3 shadow-[inset_0_0_0_1px_var(--hair)]" onClick={() => openLead(lead.id)}>
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold tracking-[-0.01em]">{String(lead.name)}</p>
                            <p className="truncate text-[11.5px] text-muted">{String(lead.company || lead.source || '')}</p>
                          </div>
                          <span className="shrink-0 text-[12px] font-semibold tabular-nums">{money(Number(lead.value) || 0)}</span>
                          <span onClick={(e) => e.stopPropagation()}>
                          <ActionsMenu
                            label={`Actions for ${String(lead.name)}`}
                            items={[
                              ...(lead.stage !== 'Won' && lead.stage !== 'Lost'
                                ? [{ label: 'Contacted', icon: MessageCircle, onSelect: () => setConnect(lead) }]
                                : []),
                              { label: 'Timeline', icon: Clock, onSelect: () => setTimeline(lead) },
                            ]}
                          />
                          </span>
                        </div>
                        <p className="mt-2 flex min-w-0 items-center gap-1.5 text-[11.5px] text-muted">
                          <span className="shrink-0 font-mono">{String(lead.ref)}</span>
                          <span aria-hidden>·</span>
                          <span className="min-w-0 truncate">{String(lead.owner || 'Unassigned')}</span>
                        </p>
                        {lead.stage === 'Won' && <Chip color="var(--sys-green)" className="mt-2">{lead.convertedRef ? String(lead.convertedRef) : 'Won'}</Chip>}
                        <label className="mt-2.5 block" onClick={(e) => e.stopPropagation()}>
                          <span className="sr-only">Stage for {String(lead.name)}</span>
                          <select
                            value={String(lead.stage)}
                            onChange={(e) => {
                              const stage = e.target.value
                              if (stage === 'Lost' && rules.lostReason && !String(lead.lostReason ?? '').trim()) {
                                setLosing(lead)
                                return
                              }
                              actions.saveRecord('leads', { ...lead, stage }, `${lead.name} moved to ${stage}`)
                              actions.saveRecord('leadEvents', { id: 0, leadRef: String(lead.ref), at: leadNow(), title: `Moved to ${stage}`, detail: String(stage === 'Lost' ? lead.lostReason ?? '' : ''), stage }, '')
                            }}
                            className="h-8 w-full cursor-pointer rounded-[9px] bg-[var(--raised)] px-2 text-[12px] text-ink outline-none ring-1 ring-[var(--hair)] focus:ring-2 focus:ring-[var(--sys-blue)]"
                          >
                            {LEAD_STAGES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </label>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        </div>
      </Reveal>
      <p className="flex items-center gap-1.5 px-1 text-[12px] text-muted">
        <CheckCircle2 size={13} className="text-[var(--sys-green)]" />
        Open a card for the lead page. The stage menu moves it without leaving the board.
      </p>
      <LeadTimelineSheet lead={timeline} onClose={() => setTimeline(null)} />
      <LeadConnectSheet lead={connect} onClose={() => setConnect(null)} />
      <LostReasonDialog
        open={!!losing}
        settings={rules}
        onClose={() => setLosing(null)}
        onPick={(reason) => {
          if (!losing) return
          actions.saveRecord('leads', { ...losing, stage: 'Lost', lostReason: reason }, `${losing.name} marked lost`)
          actions.saveRecord('leadEvents', { id: 0, leadRef: String(losing.ref), at: leadNow(), title: 'Marked lost', detail: reason, stage: 'Lost' }, '')
          setLosing(null)
        }}
      />
    </div>
  )
}
