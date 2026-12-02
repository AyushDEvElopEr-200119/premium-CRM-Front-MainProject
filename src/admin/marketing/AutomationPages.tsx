import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import { BrandPicker } from '../BrandPicker'
import {
  ATTRIBUTION_MODELS,
  AUTOMATION_ACTIONS,
  AUTOMATION_TRIGGERS,
  automationRuns,
  deleteAutomation,
  listAlerts,
  listAutomations,
  loadMarketingSettings,
  saveAutomation,
  saveMarketingSettings,
  updateAlert,
  type Automation,
  type AutomationAction,
  type Kpi,
  type MarketingSettings,
} from '../marketingApi'
import { Button, Chip, Confirm, Empty, Field, FilterSelect, Input, SelectInput, Sheet, Switch, Table, TextArea } from '../ui'
import { ErrorLine, Muted, ago, brandLabel, fmtDateTime, titleCase, useBrandScope, useLoad } from './common'

const triggerLabel = (t: string) => AUTOMATION_TRIGGERS.find((x) => x.value === t)?.label ?? t
const actionLabel = (t: string) => AUTOMATION_ACTIONS.find((x) => x.value === t)?.label ?? t

/** Marketing automation (Part 28.38 to 28.40). The worker checks enabled rules every 15 minutes. */
export function AutomationPage() {
  const { brand, showBrand } = useBrandScope()
  const list = useLoad(() => listAutomations(brand), brand)
  const [edit, setEdit] = useState<Automation | 'new' | null>(null)
  const [runs, setRuns] = useState<Automation | null>(null)

  return (
    <Reveal className="glass rounded-[22px] p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Muted>A rule acts once for each lead, quotation or customer that matches it after the rule was saved. Emails go only to people who agreed to email.</Muted>
        <Button className="ml-auto h-9 px-3.5" onClick={() => setEdit('new')}>
          <Plus size={15} /> New rule
        </Button>
      </div>
      <ErrorLine text={list.error} />
      <div className="mt-3">
        <Table minWidth={820} head={['Rule', ...(showBrand ? ['Brand'] : []), 'When', 'Then', 'Runs', 'Status', '']} empty={list.data && !list.data.length && <Empty>No automation rules yet.</Empty>}>
          {(list.data ?? []).map((a) => (
            <tr key={a.id} className="cursor-pointer" onClick={() => setEdit(a)}>
              <td className="font-medium">{a.name}</td>
              {showBrand && <td>{brandLabel(a.brand)}</td>}
              <td className="max-w-[220px] text-[12.5px]">{triggerLabel(a.trigger)}</td>
              <td className="max-w-[240px] text-[12.5px] text-muted">{a.actions.map((x) => actionLabel(x.type)).join(', ')}</td>
              <td className="tabular-nums">
                {a.runs ?? 0}
                {a.lastRunAt && <span className="block text-[11px] text-muted">checked {ago(a.lastRunAt)}</span>}
              </td>
              <td>
                <Chip color={a.enabled ? 'var(--sys-green)' : 'var(--sys-gray)'}>{a.enabled ? 'On' : 'Off'}</Chip>
              </td>
              <td className="text-right" onClick={(e) => e.stopPropagation()}>
                <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" onClick={() => setRuns(a)}>
                  History
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      </div>
      {edit && <RuleSheet key={edit === 'new' ? 'new' : edit.id} rule={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); list.reload() }} />}
      {runs && <RunsSheet rule={runs} onClose={() => setRuns(null)} />}
    </Reveal>
  )
}

function RuleSheet({ rule, onClose, onSaved }: { rule: Automation | null; onClose: () => void; onSaved: () => void }) {
  const [brand, setBrand] = useState<unknown>(rule?.brand)
  const [name, setName] = useState(rule?.name ?? '')
  const [trigger, setTrigger] = useState(rule?.trigger ?? 'LEAD_CREATED')
  const cond = rule?.conditions ?? {}
  const [hours, setHours] = useState(String(cond.hours ?? 48))
  const [days, setDays] = useState(String(cond.days ?? 180))
  const [minValue, setMinValue] = useState(cond.minValue ? String(cond.minValue) : '')
  const [actions, setActions] = useState<AutomationAction[]>(rule?.actions.length ? rule.actions : [{ type: 'CREATE_TASK', title: 'Follow up {{name}}' }])
  const [enabled, setEnabled] = useState(rule?.enabled ?? false)
  const [error, setError] = useState('')
  const [remove, setRemove] = useState(false)
  const setAction = (i: number, patch: Partial<AutomationAction>) => setActions(actions.map((a, j) => (j === i ? { ...a, ...patch } : a)))

  async function save() {
    setError('')
    try {
      await saveAutomation(rule?.id ?? null, {
        ...(rule ? {} : { brand: String(brand ?? '') || undefined }),
        name: name.trim(),
        trigger,
        conditions: { ...(trigger === 'QUOTE_NO_REPLY' ? { hours: Number(hours) || 48 } : {}), ...(trigger === 'CUSTOMER_INACTIVE' ? { days: Number(days) || 180 } : {}), ...(minValue ? { minValue: Number(minValue) } : {}) },
        actions,
        enabled,
      })
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save')
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={rule ? `Edit ${rule.name}` : 'New rule'}
      width={640}
      onSubmit={() => void save()}
      footer={
        <>
          {rule && (
            <Button variant="danger" onClick={() => setRemove(true)}>
              Delete
            </Button>
          )}
          <Button variant="plain" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={name.trim().length < 2 || !actions.length}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <ErrorLine text={error} />
        {!rule && <BrandPicker id="rule-brand" value={brand} onChange={setBrand} />}
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Welcome new website leads" />
        </Field>
        <Field label="When">
          <SelectInput value={trigger} onChange={(e) => setTrigger(e.target.value)}>
            {AUTOMATION_TRIGGERS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </SelectInput>
        </Field>
        {trigger === 'QUOTE_NO_REPLY' && (
          <Field label="No reply after (hours)">
            <Input inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value)} />
          </Field>
        )}
        {trigger === 'CUSTOMER_INACTIVE' && (
          <Field label="No booking for (days)">
            <Input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} />
          </Field>
        )}
        {trigger !== 'CUSTOMER_INACTIVE' && (
          <Field label="Only when the value is at least (£)" hint="Optional">
            <Input inputMode="decimal" value={minValue} onChange={(e) => setMinValue(e.target.value)} />
          </Field>
        )}
        <p className="mt-1 text-[13px] font-semibold">Then</p>
        {actions.map((a, i) => (
          <div key={i} className="grid gap-2 rounded-[16px] border border-[var(--hair)] p-3">
            <div className="flex gap-2">
              <SelectInput value={a.type} onChange={(e) => setAction(i, { type: e.target.value })}>
                {AUTOMATION_ACTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </SelectInput>
              <Button variant="plain" className="h-10 px-3" aria-label="Remove this action" onClick={() => setActions(actions.filter((_, j) => j !== i))}>
                <Trash2 size={14} />
              </Button>
            </div>
            {a.type === 'CREATE_TASK' && (
              <>
                <Input aria-label="Task title" placeholder="Task title, e.g. Call {{name}}" value={a.title ?? ''} onChange={(e) => setAction(i, { title: e.target.value })} />
                <Input aria-label="Assign to" placeholder="Assign to (optional)" value={a.assignee ?? ''} onChange={(e) => setAction(i, { assignee: e.target.value })} />
              </>
            )}
            {a.type === 'SEND_EMAIL' && (
              <>
                <Input aria-label="Subject" placeholder="Subject" value={a.subject ?? ''} onChange={(e) => setAction(i, { subject: e.target.value })} />
                <TextArea aria-label="Email" rows={4} placeholder="Hello {{first_name}}, …" value={a.body ?? ''} onChange={(e) => setAction(i, { body: e.target.value })} />
              </>
            )}
            {a.type === 'TAG_LEAD' && (
              <SelectInput value={a.tag ?? 'Hot'} onChange={(e) => setAction(i, { tag: e.target.value })}>
                <option>Hot</option>
                <option>High priority</option>
              </SelectInput>
            )}
            {a.type === 'ASSIGN_OWNER' && <Input aria-label="Owner" placeholder="Owner name (only if the lead has none)" value={a.assignee ?? ''} onChange={(e) => setAction(i, { assignee: e.target.value })} />}
          </div>
        ))}
        {actions.length < 5 && (
          <Button variant="plain" className="h-8 w-fit px-3 text-[12px]" onClick={() => setActions([...actions, { type: 'CREATE_TASK', title: '' }])}>
            <Plus size={13} /> Add action
          </Button>
        )}
        <Switch checked={enabled} onChange={setEnabled} label="Rule is on" hint="It starts with leads and quotations from after it is saved" />
      </div>
      <Confirm open={remove} title={`Delete ${rule?.name}?`} confirmLabel="Delete" danger onClose={() => setRemove(false)} onConfirm={() => void deleteAutomation(rule!.id).then(onSaved).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Couldn’t delete'))} />
    </Sheet>
  )
}

function RunsSheet({ rule, onClose }: { rule: Automation; onClose: () => void }) {
  const runs = useLoad(() => automationRuns(rule.id), rule.id)
  return (
    <Sheet open onClose={onClose} title={rule.name} sub="Every time the rule acted" width={620} footer={<Button variant="plain" className="ml-auto" onClick={onClose}>Close</Button>}>
      <ErrorLine text={runs.error} />
      <Table minWidth={520} head={['For', 'Result', 'Details', 'When']} empty={runs.data && !runs.data.length && <Empty>The rule has not acted yet.</Empty>}>
        {(runs.data ?? []).map((r) => (
          <tr key={r.id}>
            <td className="font-mono text-[12px]">{r.subject.replace(/^\w+:/, '')}</td>
            <td>
              <Chip color={r.outcome === 'DONE' ? 'var(--sys-green)' : r.outcome === 'FAILED' ? 'var(--sys-red)' : 'var(--sys-gray)'}>{titleCase(r.outcome)}</Chip>
            </td>
            <td className="text-[12.5px] text-muted">{r.detail}</td>
            <td className="whitespace-nowrap text-muted">{fmtDateTime(r.at)}</td>
          </tr>
        ))}
      </Table>
    </Sheet>
  )
}

const LEVEL_COLOR = { CRITICAL: 'var(--sys-red)', WARNING: 'var(--sys-orange)', INFO: 'var(--sys-blue)' } as const

/** Marketing alerts (Part 28.43). */
export function AlertsPage() {
  const { brand, showBrand } = useBrandScope()
  const [status, setStatus] = useState('OPEN')
  const list = useLoad(() => listAlerts(status || undefined), status)
  const rows = (list.data ?? []).filter((a) => !brand || a.brand === brand)
  return (
    <Reveal className="glass rounded-[22px] p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <FilterSelect value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="OPEN">Open</option>
          <option value="ACKNOWLEDGED">Acknowledged</option>
          <option value="RESOLVED">Resolved</option>
          <option value="">All</option>
        </FilterSelect>
        <Muted>Checked every 15 minutes: budget use, cost per lead, falling leads, silent website tracking, late content.</Muted>
      </div>
      <ErrorLine text={list.error} />
      <div className="mt-3">
        <Table minWidth={760} head={['Level', 'Alert', ...(showBrand ? ['Brand'] : []), 'Raised', 'Status', '']} empty={list.data && !rows.length && <Empty>No alerts.</Empty>}>
          {rows.map((a) => (
            <tr key={a.id}>
              <td>
                <Chip color={LEVEL_COLOR[a.level]}>{titleCase(a.level)}</Chip>
              </td>
              <td className="text-[13px]">{a.message}</td>
              {showBrand && <td>{brandLabel(a.brand)}</td>}
              <td className="whitespace-nowrap text-muted">{fmtDateTime(a.createdAt)}</td>
              <td className="text-muted">
                {titleCase(a.status)}
                {a.ackBy && <span className="block text-[11px]">{a.ackBy}</span>}
              </td>
              <td className="text-right">
                {a.status === 'OPEN' && (
                  <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" onClick={() => void updateAlert(a.id, 'ACKNOWLEDGED').then(list.reload)}>
                    Acknowledge
                  </Button>
                )}
                {a.status !== 'RESOLVED' && (
                  <Button variant="plain" className="ml-1 h-7 px-2.5 text-[11.5px]" onClick={() => void updateAlert(a.id, 'RESOLVED').then(list.reload)}>
                    Resolve
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </div>
    </Reveal>
  )
}

/** Marketing settings: budget alert thresholds, executive approval, attribution model, KPI registry (28.45). */
export function MarketingSettingsPage() {
  const { notify } = useAdmin()
  const loaded = useLoad(loadMarketingSettings, 'settings')
  return loaded.data ? <SettingsForm key={JSON.stringify(loaded.data)} initial={loaded.data} onSaved={() => { notify('Marketing settings saved'); loaded.reload() }} /> : <Muted>{loaded.error || 'Loading…'}</Muted>
}

function SettingsForm({ initial, onSaved }: { initial: MarketingSettings; onSaved: () => void }) {
  const [s, setS] = useState(initial)
  const [error, setError] = useState('')
  const n = (k: keyof MarketingSettings) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: Number(e.target.value) })
  const setKpi = (i: number, patch: Partial<Kpi>) => setS({ ...s, kpis: s.kpis.map((k, j) => (j === i ? { ...k, ...patch } : k)) })
  async function save() {
    setError('')
    try {
      await saveMarketingSettings(s)
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save')
    }
  }
  return (
    <div className="flex flex-col gap-5">
      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <h2 className="mb-3 text-[15px] font-semibold">Budgets and approval</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Warning at (% of budget)">
            <Input inputMode="numeric" value={s.budgetWarning} onChange={n('budgetWarning')} />
          </Field>
          <Field label="Critical at (%)">
            <Input inputMode="numeric" value={s.budgetCritical} onChange={n('budgetCritical')} />
          </Field>
          <Field label="Used up at (%)">
            <Input inputMode="numeric" value={s.budgetExhausted} onChange={n('budgetExhausted')} />
          </Field>
          <Field label="Executive approval from (£)" hint="Campaigns with this budget or more need a super admin. 0 turns it off.">
            <Input inputMode="numeric" value={s.executiveThreshold} onChange={n('executiveThreshold')} />
          </Field>
          <Field label="Cost-per-lead rise alert (%)" hint="Week on week">
            <Input inputMode="numeric" value={s.cplRiseAlert} onChange={n('cplRiseAlert')} />
          </Field>
          <Field label="Tracking silence alert (hours)" hint="0 turns it off">
            <Input inputMode="numeric" value={s.trackingSilenceHours} onChange={n('trackingSilenceHours')} />
          </Field>
          <Field label="Default attribution model">
            <SelectInput value={s.attributionModel} onChange={(e) => setS({ ...s, attributionModel: e.target.value })}>
              {ATTRIBUTION_MODELS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>
      </Reveal>
      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <h2 className="mb-1 text-[15px] font-semibold">KPI registry</h2>
        <p className="mb-3 text-[12.5px] text-muted">How each marketing number is defined, who owns it and its target.</p>
        <Table minWidth={980} head={['ID', 'KPI', 'Definition', 'Formula', 'Owner', 'Frequency', 'Target', 'Alert below']}>
          {s.kpis.map((k, i) => (
            <tr key={k.id}>
              <td className="font-mono text-[11.5px]">{k.id}</td>
              <td className="font-medium">{k.name}</td>
              <td className="max-w-[220px] text-[12.5px] text-muted">{k.definition}</td>
              <td className="font-mono text-[11.5px] text-muted">{k.formula}</td>
              <td>
                <Input aria-label={`${k.name} owner`} className="h-8" value={k.owner} onChange={(e) => setKpi(i, { owner: e.target.value })} />
              </td>
              <td>
                <SelectInput aria-label={`${k.name} frequency`} className="h-8" value={k.frequency} onChange={(e) => setKpi(i, { frequency: e.target.value })}>
                  {['Daily', 'Weekly', 'Monthly'].map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </SelectInput>
              </td>
              <td>
                <Input aria-label={`${k.name} target`} className="h-8 w-24" inputMode="decimal" value={k.target} onChange={(e) => setKpi(i, { target: Number(e.target.value) || 0 })} />
              </td>
              <td>
                <Input aria-label={`${k.name} threshold`} className="h-8 w-24" inputMode="decimal" value={k.threshold} onChange={(e) => setKpi(i, { threshold: Number(e.target.value) || 0 })} />
              </td>
            </tr>
          ))}
        </Table>
      </Reveal>
      <ErrorLine text={error} />
      <div className="flex justify-end">
        <Button onClick={() => void save()}>Save settings</Button>
      </div>
    </div>
  )
}
