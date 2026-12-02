import { useState } from 'react'
import { PoundSterling, Target, Users } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import type { Rec } from '../types'
import { OPPORTUNITY_STAGES, leadNow, leadSettings, leadStageColor } from '../leads'
import { LostReasonDialog } from './LostReasonDialog'
import { StatTiles, money } from '../ui'

/** One column per commercial stage. The stage menu moves the opportunity and, on the server, the lead. */
export function OpportunityPipelinePage() {
  const { data, actions } = useAdmin()
  const [losing, setLosing] = useState<Rec | null>(null)
  const rules = leadSettings(data.forms)
  const rows = data.records.opportunities ?? []
  const open = rows.filter((r) => r.stage !== 'Won' && r.stage !== 'Lost')
  const weighted = open.reduce((t, r) => t + (Number(r.weightedValue) || (Number(r.estimatedValue) || 0) * (Number(r.probability) || 0) / 100), 0)
  const stats = [
    { label: 'Opportunities', value: rows.length, color: 'var(--sys-blue)', icon: <Users size={13} /> },
    { label: 'Open', value: open.length, color: 'var(--sys-teal)', icon: <Target size={13} /> },
    { label: 'Weighted pipeline', value: weighted, color: 'var(--sys-purple)', icon: <PoundSterling size={13} />, format: (n: number) => `£${Math.round(n).toLocaleString('en-GB')}` },
  ]

  function move(row: Rec, stage: string, lostReason = String(row.lostReason ?? '')) {
    actions.saveRecord('opportunities', { ...row, stage, lostReason }, `${row.ref} moved to ${stage}`)
  }

  return (
    <div className="flex flex-col gap-5">
      <StatTiles items={stats} />
      <Reveal>
        <div className="no-scrollbar -mx-1 overflow-x-auto px-1 pb-1">
          <div className="grid min-w-[1200px] grid-cols-6 gap-3">
            {OPPORTUNITY_STAGES.map((stage) => {
              const items = rows.filter((r) => r.stage === stage)
              return (
                <section key={stage} className="glass flex min-w-0 flex-col rounded-[22px] p-3" aria-label={stage}>
                  <header className="mb-3 flex items-center gap-2 px-0.5">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: leadStageColor[stage] }} />
                    <h3 className="truncate text-[13px] font-semibold">{stage}</h3>
                    <span className="ml-auto text-[12px] font-medium tabular-nums text-muted">{items.length}</span>
                  </header>
                  <ul className="flex min-h-[88px] flex-col gap-2">
                    {items.length === 0 && <li className="px-1 py-6 text-center text-[12px] text-muted">None</li>}
                    {items.map((row) => (
                      <li key={row.id} className="rounded-[16px] bg-[var(--tint-1)] p-3 shadow-[inset_0_0_0_1px_var(--hair)]">
                        <p className="truncate text-[13px] font-semibold">{String(row.service || row.requirement || row.leadRef)}</p>
                        <p className="truncate text-[11.5px] text-muted">{String(row.owner || 'Unassigned')} · {String(row.ref)}</p>
                        <p className="mt-1 text-[12px] font-semibold tabular-nums">{money(Number(row.estimatedValue) || 0)} <span className="font-normal text-muted">· {Number(row.probability) || 0}%</span></p>
                        {!!row.nextAction && <p className="mt-1 truncate text-[11.5px] text-muted">Next: {String(row.nextAction)}</p>}
                        <label className="mt-2.5 block">
                          <span className="sr-only">Stage for {String(row.ref)}</span>
                          <select
                            value={String(row.stage)}
                            onChange={(e) => {
                              const stage = e.target.value
                              if (stage === 'Lost' && rules.lostReason) {
                                setLosing(row)
                                return
                              }
                              move(row, stage)
                            }}
                            className="h-8 w-full cursor-pointer rounded-[9px] bg-[var(--raised)] px-2 text-[12px] text-ink outline-none ring-1 ring-[var(--hair)] focus:ring-2 focus:ring-[var(--sys-blue)]"
                          >
                            {OPPORTUNITY_STAGES.map((s) => (
                              <option key={s} value={s}>{s}</option>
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
      <p className="px-1 text-[12px] text-muted">Weighted value is the estimated value times the probability. Open an opportunity from the lead page once it is qualified.</p>
      <LostReasonDialog
        open={!!losing}
        settings={rules}
        onClose={() => setLosing(null)}
        onPick={(reason) => {
          if (!losing) return
          move(losing, 'Lost', reason)
          actions.saveRecord('leadEvents', { id: 0, leadRef: String(losing.leadRef), at: leadNow(), title: 'Marked lost', detail: reason, stage: 'Lost' }, '')
          setLosing(null)
        }}
      />
    </div>
  )
}
