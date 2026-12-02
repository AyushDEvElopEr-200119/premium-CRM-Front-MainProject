import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Copy, Megaphone, Plus, Wallet } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import { BrandPicker } from '../BrandPicker'
import {
  CAMPAIGN_STATUSES,
  CAMPAIGN_TYPES,
  CHANNELS,
  addSpend,
  campaignStep,
  createCampaign,
  deleteCampaign,
  deleteSpend,
  duplicateCampaign,
  getCampaign,
  listCampaigns,
  loadOverview,
  updateCampaign,
  type Campaign,
  type CampaignDetail,
  type CampaignInput,
} from '../marketingApi'
import { Button, Chip, Confirm, Empty, Field, FilterSelect, Input, SearchBox, SelectInput, Sheet, StatTiles, Table, Tabs, TextArea } from '../ui'
import { BUDGET_COLOR, BUDGET_LABEL, BudgetBar, CAMPAIGN_STATUS_COLOR, CAMPAIGN_STATUS_LABEL, ErrorLine, Muted, brandLabel, gbp, num, pct, today, useBrandScope, useLoad } from './common'

type Step = { action: string; label: string; danger?: boolean; reason?: boolean; approve?: boolean }
const STEPS: Record<string, Step[]> = {
  DRAFT: [{ action: 'plan', label: 'Mark planned' }, { action: 'submit', label: 'Submit for approval' }, { action: 'archive', label: 'Archive', danger: true }],
  PLANNED: [{ action: 'submit', label: 'Submit for approval' }, { action: 'archive', label: 'Archive', danger: true }],
  APPROVAL_PENDING: [{ action: 'approve', label: 'Approve', approve: true }, { action: 'reject', label: 'Send back', danger: true, reason: true }],
  APPROVED: [{ action: 'activate', label: 'Start now' }, { action: 'schedule', label: 'Schedule for start date' }, { action: 'revise', label: 'Revise', reason: true }],
  SCHEDULED: [{ action: 'activate', label: 'Start now' }, { action: 'pause', label: 'Pause', reason: true }, { action: 'revise', label: 'Revise', reason: true }],
  ACTIVE: [{ action: 'pause', label: 'Pause', reason: true }, { action: 'complete', label: 'Complete' }],
  PAUSED: [{ action: 'activate', label: 'Resume' }, { action: 'complete', label: 'Complete' }, { action: 'revise', label: 'Revise', reason: true }, { action: 'archive', label: 'Archive', danger: true }],
  COMPLETED: [{ action: 'archive', label: 'Archive', danger: true }],
  ARCHIVED: [],
}

/** Campaign management (Part 28.6 to 28.9). */
export default function CampaignsPage() {
  const { brand, showBrand } = useBrandScope()
  const list = useLoad(() => listCampaigns(brand), brand)
  const [status, setStatus] = useState('')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Campaign | 'new' | null>(null)
  const [openId, setOpenId] = useState<number | null>(null)
  const rows = list.data ?? []
  const q = query.trim().toLowerCase()
  const shown = rows.filter((c) => (!status || c.status === status) && (!q || `${c.code} ${c.name} ${c.channel} ${c.owner}`.toLowerCase().includes(q)))
  const live = rows.filter((c) => c.status === 'ACTIVE')

  return (
    <div className="flex flex-col gap-5">
      <StatTiles
        items={[
          { label: 'Active', value: live.length, color: 'var(--sys-green)', icon: <Megaphone size={16} /> },
          { label: 'Waiting approval', value: rows.filter((c) => c.status === 'APPROVAL_PENDING').length, color: 'var(--sys-orange)', icon: <CheckCircle2 size={16} /> },
          { label: 'Active budget', value: live.reduce((t, c) => t + c.budget.base, 0), format: (n) => gbp(n), color: 'var(--sys-blue)', icon: <Wallet size={16} />, note: `${gbp(live.reduce((t, c) => t + c.budget.spent, 0))} spent` },
          { label: 'Over 80% of budget', value: rows.filter((c) => c.budget.state !== 'ok' && c.status !== 'ARCHIVED').length, color: 'var(--sys-red)', icon: <AlertTriangle size={16} /> },
        ]}
      />
      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={query} onChange={setQuery} placeholder="Search ID, name, channel or owner" className="max-w-[320px]" />
          <FilterSelect value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">All statuses</option>
            {CAMPAIGN_STATUSES.map((s) => (
              <option key={s} value={s}>
                {CAMPAIGN_STATUS_LABEL[s]}
              </option>
            ))}
          </FilterSelect>
          <Button className="ml-auto h-9 px-3.5" onClick={() => setEditing('new')}>
            <Plus size={15} /> New campaign
          </Button>
        </div>
        <ErrorLine text={list.error} />
        <div className="mt-3">
          <Table minWidth={980} head={['Campaign', ...(showBrand ? ['Brand'] : []), 'Type', 'Channel', 'Dates', 'Budget', 'Owner', 'Status']} empty={list.data && !shown.length && <Empty>No campaigns yet.</Empty>}>
            {shown.map((c) => (
              <tr key={c.id} className="cursor-pointer" onClick={() => setOpenId(c.id)}>
                <td>
                  <span className="block font-medium">{c.name}</span>
                  <span className="block font-mono text-[11px] text-muted">{c.code}</span>
                </td>
                {showBrand && <td>{brandLabel(c.brand)}</td>}
                <td>{c.type}</td>
                <td>{c.channel}</td>
                <td className="whitespace-nowrap text-muted">{c.startDate ? `${c.startDate} → ${c.endDate || '…'}` : '—'}</td>
                <td>
                  <BudgetBar budget={c.budget} />
                </td>
                <td className="text-muted">{c.owner || '—'}</td>
                <td>
                  <Chip color={CAMPAIGN_STATUS_COLOR[c.status]}>{CAMPAIGN_STATUS_LABEL[c.status]}</Chip>
                  {c.needsExecutive && c.status === 'APPROVAL_PENDING' && <span className="mt-1 block text-[11px] text-[var(--sys-orange)]">Executive approval</span>}
                </td>
              </tr>
            ))}
          </Table>
          {!list.data && !list.error && <Muted>Loading…</Muted>}
        </div>
      </Reveal>
      {editing && (
        <CampaignForm
          key={editing === 'new' ? 'new' : editing.id}
          campaign={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(c) => {
            setEditing(null)
            list.reload()
            setOpenId(c.id)
          }}
        />
      )}
      {openId && (
        <CampaignSheet
          key={openId}
          id={openId}
          onClose={() => setOpenId(null)}
          onChanged={list.reload}
          onEdit={(c) => {
            setOpenId(null)
            setEditing(c)
          }}
          onOpen={(id) => setOpenId(id)}
        />
      )}
    </div>
  )
}

function CampaignForm({ campaign, onClose, onSaved }: { campaign: Campaign | null; onClose: () => void; onSaved: (c: CampaignDetail) => void }) {
  const [d, setD] = useState<CampaignInput & { keywordsText?: string }>(() =>
    campaign
      ? { ...campaign, keywordsText: campaign.keywords.join(', ') }
      : { name: '', type: 'Airport transfer', channel: 'Paid Search', startDate: today(1), endDate: today(31), plannedBudget: 0, conversionGoal: 'Lead', keywordsText: '' },
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (patch: Partial<typeof d>) => setD({ ...d, ...patch })
  const locked = !!campaign && !['DRAFT', 'PLANNED'].includes(campaign.status)

  async function save() {
    setBusy(true)
    setError('')
    const body: CampaignInput = { ...d, keywords: (d.keywordsText ?? '').split(',').map((k) => k.trim()).filter(Boolean), plannedBudget: Number(d.plannedBudget) || 0, dailyBudget: Number(d.dailyBudget) || 0 }
    delete (body as { keywordsText?: string }).keywordsText
    for (const k of ['id', 'code', 'status', 'budget', 'impressions', 'clicks', 'approvedBudget', 'needsExecutive', 'submittedBy', 'approvedBy', 'approvedAt', 'statusReason', 'createdBy', 'createdAt', 'spendRows', 'checks'] as const) delete (body as Record<string, unknown>)[k]
    if (campaign) delete body.brand
    try {
      onSaved(campaign ? await updateCampaign(campaign.id, body) : await createCampaign(body))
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
      title={campaign ? `Edit ${campaign.name}` : 'New campaign'}
      sub={campaign?.code ?? 'The campaign ID is made from the brand, city, type, platform and year'}
      width={640}
      onSubmit={() => void save()}
      footer={
        <>
          <Button variant="plain" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !d.name?.trim()}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <ErrorLine text={error} />
        {!campaign && (
          <div className="sm:col-span-2">
            <BrandPicker id="campaign-brand" value={d.brand} onChange={(brand) => set({ brand })} />
          </div>
        )}
        {locked && <p className="text-[12.5px] text-[var(--sys-orange)] sm:col-span-2">This campaign is approved. Budget, dates, channel, landing page and tracking can only change after Revise.</p>}
        <Field label="Name" className="sm:col-span-2">
          <Input value={d.name ?? ''} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Type">
          <SelectInput value={d.type} onChange={(e) => set({ type: e.target.value })}>
            {CAMPAIGN_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Channel">
          <SelectInput value={d.channel} disabled={locked} onChange={(e) => set({ channel: e.target.value })}>
            {CHANNELS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Market">
          <Input value={d.market ?? ''} onChange={(e) => set({ market: e.target.value })} placeholder="e.g. UK" />
        </Field>
        <Field label="City">
          <Input value={d.city ?? ''} onChange={(e) => set({ city: e.target.value })} placeholder="e.g. London" />
        </Field>
        <Field label="Start">
          <Input type="date" value={d.startDate ?? ''} disabled={locked} onChange={(e) => set({ startDate: e.target.value })} />
        </Field>
        <Field label="End">
          <Input type="date" value={d.endDate ?? ''} disabled={locked} onChange={(e) => set({ endDate: e.target.value })} />
        </Field>
        <Field label="Planned budget (£)">
          <Input inputMode="decimal" value={String(d.plannedBudget ?? '')} disabled={locked} onChange={(e) => set({ plannedBudget: e.target.value as unknown as number })} />
        </Field>
        <Field label="Daily budget (£)" hint="Optional">
          <Input inputMode="decimal" value={String(d.dailyBudget ?? '')} disabled={locked} onChange={(e) => set({ dailyBudget: e.target.value as unknown as number })} />
        </Field>
        <Field label="Objective" className="sm:col-span-2">
          <Input value={d.objective ?? ''} onChange={(e) => set({ objective: e.target.value })} placeholder="e.g. 200 Heathrow transfer leads at under £15 each" />
        </Field>
        <Field label="Conversion goal">
          <SelectInput value={d.conversionGoal ?? ''} onChange={(e) => set({ conversionGoal: e.target.value })}>
            {['Lead', 'Quote', 'Booking', 'Visit'].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Owner">
          <Input value={d.owner ?? ''} onChange={(e) => set({ owner: e.target.value })} placeholder="You, if left blank" />
        </Field>
        <Field label="Landing page" className="sm:col-span-2">
          <Input value={d.landingPage ?? ''} disabled={locked} onChange={(e) => set({ landingPage: e.target.value })} placeholder="https://" />
        </Field>
        <Field label="Platform (utm_source)" hint="e.g. google, meta, linkedin">
          <Input value={d.utmSource ?? ''} disabled={locked} onChange={(e) => set({ utmSource: e.target.value })} />
        </Field>
        <Field label="utm_medium" hint="Filled from the channel if left blank">
          <Input value={d.utmMedium ?? ''} disabled={locked} onChange={(e) => set({ utmMedium: e.target.value })} />
        </Field>
        <Field label="Target audience" className="sm:col-span-2">
          <Input value={d.audience ?? ''} onChange={(e) => set({ audience: e.target.value })} />
        </Field>
        <Field label="Offer">
          <Input value={d.offer ?? ''} onChange={(e) => set({ offer: e.target.value })} />
        </Field>
        <Field label="Keywords" hint="Separate with commas">
          <Input value={d.keywordsText ?? ''} onChange={(e) => set({ keywordsText: e.target.value })} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <TextArea rows={3} value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
      </div>
    </Sheet>
  )
}

function CampaignSheet({ id, onClose, onChanged, onEdit, onOpen }: { id: number; onClose: () => void; onChanged: () => void; onEdit: (c: Campaign) => void; onOpen: (id: number) => void }) {
  const { notify } = useAdmin()
  const { showBrand } = useBrandScope()
  const detail = useLoad(() => getCampaign(id), id)
  const c = detail.data
  const perf = useLoad(() => (c ? loadOverview({ brand: c.brand, from: c.startDate || today(-90), to: today(), model: undefined }) : Promise.resolve(null)), c ? `${c.id}|${c.startDate}` : '')
  const row = perf.data?.campaigns.find((x) => x.code === c?.code)
  const [tab, setTab] = useState<'details' | 'spend' | 'performance'>('details')
  const [step, setStep] = useState<Step | null>(null)
  const [reason, setReason] = useState('')
  const [approved, setApproved] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [remove, setRemove] = useState(false)
  const [spend, setSpend] = useState({ date: today(), amount: '', impressions: '', clicks: '', note: '' })
  const steps = useMemo(() => (c ? STEPS[c.status] ?? [] : []), [c])

  async function run(label: string, task: () => Promise<unknown>, after?: () => void) {
    setBusy(true)
    setError('')
    try {
      await task()
      notify(label)
      detail.reload()
      perf.reload()
      onChanged()
      after?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={c?.name ?? 'Campaign'}
      sub={c ? `${c.code}${showBrand ? ` · ${brandLabel(c.brand)}` : ''}` : undefined}
      width={720}
      footer={
        c && (
          <>
            {['DRAFT', 'PLANNED'].includes(c.status) && (
              <Button variant="danger" onClick={() => setRemove(true)}>
                Delete
              </Button>
            )}
            <Button variant="plain" onClick={() => void run('Campaign duplicated', async () => onOpen((await duplicateCampaign(c.id)).id))}>
              <Copy size={14} /> Duplicate
            </Button>
            <Button variant="plain" className="ml-auto" onClick={() => onEdit(c)}>
              Edit
            </Button>
            <Button variant="plain" onClick={onClose}>
              Close
            </Button>
          </>
        )
      }
    >
      {!c ? (
        <Muted>{detail.error || 'Loading…'}</Muted>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Chip color={CAMPAIGN_STATUS_COLOR[c.status]}>{CAMPAIGN_STATUS_LABEL[c.status]}</Chip>
            <Chip color={BUDGET_COLOR[c.budget.state]}>{BUDGET_LABEL[c.budget.state]}</Chip>
            {c.needsExecutive && <Chip color="var(--sys-orange)">Executive approval</Chip>}
            {c.approvedBy && <span className="text-[12px] text-muted">Approved by {c.approvedBy}</span>}
          </div>
          {c.statusReason && <p className="rounded-[12px] bg-[var(--fill)] px-3 py-2 text-[13px]">{c.statusReason}</p>}
          <ErrorLine text={error} />
          {(c.status === 'DRAFT' || c.status === 'PLANNED') && (
            <div className={`rounded-[14px] px-3 py-2.5 text-[13px] ${c.checks.ready ? 'bg-[color-mix(in_srgb,var(--sys-green)_10%,transparent)]' : 'bg-[color-mix(in_srgb,var(--sys-orange)_10%,transparent)]'}`}>
              {c.checks.ready ? 'Ready to submit for approval.' : <>Before approval, add: {c.checks.missing.join('; ')}.</>}
            </div>
          )}
          {steps.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {steps.map((s) => (
                <Button
                  key={s.action}
                  variant={s.danger ? 'danger' : s.action === 'submit' || s.approve || s.action === 'activate' ? 'primary' : 'plain'}
                  className="h-8 px-3 text-[12.5px]"
                  disabled={busy}
                  onClick={() => {
                    if (s.reason || s.approve) {
                      setStep(s)
                      setReason('')
                      setApproved(String(c.plannedBudget))
                    } else void run(`${s.label}: done`, () => campaignStep(c.id, s.action))
                  }}
                >
                  {s.label}
                </Button>
              ))}
            </div>
          )}
          {step && (
            <div className="rounded-[16px] border border-[var(--hair)] p-3.5">
              {step.approve ? (
                <Field label="Approved budget (£)" hint={`Up to the planned ${gbp(c.plannedBudget)}`}>
                  <Input inputMode="decimal" value={approved} onChange={(e) => setApproved(e.target.value)} />
                </Field>
              ) : (
                <Field label="Reason">
                  <TextArea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
              )}
              <div className="mt-3 flex justify-end gap-2">
                <Button variant="plain" onClick={() => setStep(null)}>
                  Cancel
                </Button>
                <Button
                  variant={step.danger ? 'danger' : 'primary'}
                  disabled={busy || (!!step.reason && reason.trim().length < 3)}
                  onClick={() => void run(`${step.label}: done`, () => campaignStep(c.id, step.action, step.approve ? { approvedBudget: Number(approved) || c.plannedBudget } : { reason: reason.trim() }), () => setStep(null))}
                >
                  {step.label}
                </Button>
              </div>
            </div>
          )}

          <Tabs
            id="campaign-tab"
            label="Campaign"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'details', label: 'Details' },
              { value: 'spend', label: `Spend (${c.spendRows.length})` },
              { value: 'performance', label: 'Performance' },
            ]}
          />
          {tab === 'details' && (
            <dl className="grid gap-x-4 gap-y-2 text-[13px] sm:grid-cols-2">
              {[
                ['Type', c.type],
                ['Channel', c.channel],
                ['Market / city', [c.market, c.country, c.city].filter(Boolean).join(' · ') || '—'],
                ['Dates', c.startDate ? `${c.startDate} → ${c.endDate}` : '—'],
                ['Planned budget', gbp(c.plannedBudget)],
                ['Approved budget', c.approvedBudget ? gbp(c.approvedBudget) : '—'],
                ['Daily budget', c.dailyBudget ? gbp(c.dailyBudget) : '—'],
                ['Owner', c.owner || '—'],
                ['Objective', c.objective || '—'],
                ['Conversion goal', c.conversionGoal || '—'],
                ['Audience', c.audience || '—'],
                ['Offer', c.offer || '—'],
                ['Landing page', c.landingPage || '—'],
                ['UTM', `${c.utmSource || '?'} / ${c.utmMedium || '?'} / ${c.utmCampaign || '?'}`],
                ['Keywords', c.keywords.join(', ') || '—'],
                ['Created by', c.createdBy],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-[11.5px] uppercase tracking-[0.05em] text-muted">{k}</dt>
                  <dd className="break-words">{v}</dd>
                </div>
              ))}
              {c.notes && <p className="whitespace-pre-wrap text-muted sm:col-span-2">{c.notes}</p>}
            </dl>
          )}
          {tab === 'spend' && (
            <div className="flex flex-col gap-3">
              <BudgetBar budget={c.budget} />
              {['DRAFT', 'PLANNED', 'APPROVAL_PENDING'].includes(c.status) ? (
                <Muted>Spend can be recorded once the campaign is approved.</Muted>
              ) : (
                <div className="grid gap-2 rounded-[16px] border border-[var(--hair)] p-3 sm:grid-cols-5">
                  <Input type="date" aria-label="Date" value={spend.date} onChange={(e) => setSpend({ ...spend, date: e.target.value })} />
                  <Input inputMode="decimal" aria-label="Amount" placeholder="£ amount" value={spend.amount} onChange={(e) => setSpend({ ...spend, amount: e.target.value })} />
                  <Input inputMode="numeric" aria-label="Impressions" placeholder="Impressions" value={spend.impressions} onChange={(e) => setSpend({ ...spend, impressions: e.target.value })} />
                  <Input inputMode="numeric" aria-label="Clicks" placeholder="Clicks" value={spend.clicks} onChange={(e) => setSpend({ ...spend, clicks: e.target.value })} />
                  <Button
                    disabled={busy || !(Number(spend.amount) >= 0) || spend.amount === ''}
                    onClick={() =>
                      void run('Spend added', () => addSpend({ campaignId: c.id, date: spend.date, amount: Number(spend.amount), impressions: Number(spend.impressions) || 0, clicks: Number(spend.clicks) || 0, note: spend.note }), () => setSpend({ ...spend, amount: '', impressions: '', clicks: '' }))
                    }
                  >
                    Add spend
                  </Button>
                </div>
              )}
              <Table minWidth={560} head={['Date', 'Amount', 'Impressions', 'Clicks', 'By', '']} empty={!c.spendRows.length && <Empty>No spend recorded.</Empty>}>
                {c.spendRows.map((s) => (
                  <tr key={s.id}>
                    <td>{s.date}</td>
                    <td className="tabular-nums">{gbp(s.amount, 2)}</td>
                    <td className="tabular-nums">{num(s.impressions)}</td>
                    <td className="tabular-nums">{num(s.clicks)}</td>
                    <td className="text-muted">{s.by}</td>
                    <td className="text-right">
                      <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" disabled={busy} onClick={() => void run('Spend removed', () => deleteSpend(s.id))}>
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </Table>
            </div>
          )}
          {tab === 'performance' && (
            <div className="flex flex-col gap-3">
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ['Impressions', num(c.impressions)],
                  ['Clicks', num(c.clicks)],
                  ['CTR', c.impressions ? pct((c.clicks / c.impressions) * 100) : '—'],
                  ['Visits', num(row?.visits ?? 0)],
                  ['Leads', num(row?.leads ?? 0)],
                  ['Quotes', num(row?.quotes ?? 0)],
                  ['Bookings', num(row?.conversions ?? 0)],
                  ['Revenue', gbp(row?.revenue ?? 0)],
                  ['Spend', gbp(c.budget.spent)],
                  ['CPL', gbp(row?.cpl, 2)],
                  ['Cost per booking', gbp(row?.cpa, 2)],
                  ['ROAS', row?.roas == null ? '—' : `${row.roas.toFixed(2)}×`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-[14px] bg-[var(--fill)] px-3 py-2.5">
                    <dt className="text-[11px] uppercase tracking-[0.05em] text-muted">{k}</dt>
                    <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              <Muted>
                Since {c.startDate || 'the last 90 days'}, {perf.data ? `${perf.data.model} touch attribution` : '…'}. {perf.data?.note}
              </Muted>
            </div>
          )}
        </div>
      )}
      <Confirm
        open={remove}
        title={`Delete ${c?.name}?`}
        body="Only draft and planned campaigns can be deleted. The deletion is audited."
        confirmLabel="Delete"
        danger
        onClose={() => setRemove(false)}
        onConfirm={() =>
          void run('Campaign deleted', () => deleteCampaign(id), () => {
            setRemove(false)
            onClose()
          })
        }
      />
    </Sheet>
  )
}
