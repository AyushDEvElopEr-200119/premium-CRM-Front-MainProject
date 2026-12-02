import { useCallback, useEffect, useState } from 'react'
import { Building2, Globe2, Plus, Users } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { loadOrganization, removeOrg, saveOrg, type Department, type Market, type Organization, type Team } from '../governanceApi'
import { listStaff, type StaffAccount } from '../staffApi'
import { Button, Confirm, Empty, Field, Input, SelectInput, Sheet, StatTiles, Table, Tabs, Toggle } from '../ui'
import { ErrorLine, Muted, Pill } from './common'

type Kind = 'departments' | 'teams' | 'markets'
type Draft = Record<string, string | boolean>

const FIELDS: Record<Kind, { key: string; label: string; hint?: string; select?: 'department' | 'lead' }[]> = {
  departments: [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code', hint: 'Optional, e.g. SALES' },
  ],
  teams: [
    { key: 'name', label: 'Name' },
    { key: 'departmentId', label: 'Department', select: 'department' },
    { key: 'leadId', label: 'Team lead', select: 'lead' },
  ],
  markets: [
    { key: 'code', label: 'Code', hint: 'e.g. UK' },
    { key: 'name', label: 'Name', hint: 'e.g. United Kingdom' },
    { key: 'country', label: 'Country' },
    { key: 'timezone', label: 'Time zone', hint: 'e.g. Europe/London' },
    { key: 'currency', label: 'Currency', hint: 'e.g. GBP' },
  ],
}

const SINGULAR: Record<Kind, string> = { departments: 'department', teams: 'team', markets: 'market' }

/** Organization (Part 38.5): departments, teams and markets used as access scopes on staff accounts. */
export default function OrganizationPage() {
  const [org, setOrg] = useState<Organization | null>(null)
  const [staff, setStaff] = useState<StaffAccount[]>([])
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Kind>('departments')
  const [edit, setEdit] = useState<{ kind: Kind; id: string | null; draft: Draft } | null>(null)
  const [remove, setRemove] = useState<{ kind: Kind; id: string; name: string } | null>(null)

  const load = useCallback(() => {
    loadOrganization()
      .then((data) => {
        setOrg(data)
        setError('')
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Organization couldn’t be loaded'))
    listStaff()
      .then(setStaff)
      .catch(() => undefined)
  }, [])
  useEffect(() => load(), [load])

  const deptName = (id: string) => org?.departments.find((d) => d.id === id)?.name ?? '—'
  const personName = (id: string | null) => (id ? (staff.find((p) => p.id === id)?.name ?? '—') : '—')

  function start(kind: Kind, row?: Department | Team | Market) {
    const draft: Draft = row ? Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === 'boolean' ? v : v == null ? '' : String(v)])) : { active: true }
    if (!row && kind === 'teams' && org?.departments[0]) draft.departmentId = org.departments[0].id
    setEdit({ kind, id: row?.id ?? null, draft })
  }

  return (
    <div className="flex flex-col gap-5">
      <StatTiles
        items={[
          { label: 'Departments', value: org?.departments.length ?? 0, color: 'var(--sys-blue)', icon: <Building2 size={16} /> },
          { label: 'Teams', value: org?.teams.length ?? 0, color: 'var(--sys-purple)', icon: <Users size={16} /> },
          { label: 'Markets', value: org?.markets.length ?? 0, color: 'var(--sys-teal)', icon: <Globe2 size={16} /> },
        ]}
      />
      <ErrorLine text={error} />
      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            id="org-tab"
            label="Organization"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'departments', label: 'Departments' },
              { value: 'teams', label: 'Teams' },
              { value: 'markets', label: 'Markets' },
            ]}
          />
          <Button className="ml-auto h-9 px-3.5" disabled={tab === 'teams' && !org?.departments.length} onClick={() => start(tab)}>
            <Plus size={15} /> Add {SINGULAR[tab]}
          </Button>
        </div>
        {tab === 'teams' && org && !org.departments.length && <Muted>Add a department first; every team belongs to one.</Muted>}
        <div className="mt-3">
          {tab === 'departments' && (
            <Table minWidth={600} head={['Department', 'Code', 'Teams', 'People', 'Status']} empty={org && !org.departments.length && <Empty>No departments yet.</Empty>}>
              {(org?.departments ?? []).map((d) => (
                <tr key={d.id} className="cursor-pointer" onClick={() => start('departments', d)}>
                  <td className="font-medium">{d.name}</td>
                  <td className="text-muted">{d.code ?? '—'}</td>
                  <td className="tabular-nums">{d.teams}</td>
                  <td className="tabular-nums">{d.people}</td>
                  <td>{d.active ? <Pill color="var(--sys-green)">Active</Pill> : <Pill color="var(--sys-gray)">Inactive</Pill>}</td>
                </tr>
              ))}
            </Table>
          )}
          {tab === 'teams' && (
            <Table minWidth={600} head={['Team', 'Department', 'Lead', 'People', 'Status']} empty={org && !org.teams.length && <Empty>No teams yet.</Empty>}>
              {(org?.teams ?? []).map((t) => (
                <tr key={t.id} className="cursor-pointer" onClick={() => start('teams', t)}>
                  <td className="font-medium">{t.name}</td>
                  <td>{deptName(t.departmentId)}</td>
                  <td>{personName(t.leadId)}</td>
                  <td className="tabular-nums">{t.people}</td>
                  <td>{t.active ? <Pill color="var(--sys-green)">Active</Pill> : <Pill color="var(--sys-gray)">Inactive</Pill>}</td>
                </tr>
              ))}
            </Table>
          )}
          {tab === 'markets' && (
            <Table minWidth={700} head={['Market', 'Code', 'Country', 'Time zone', 'Currency', 'Status']} empty={org && !org.markets.length && <Empty>No markets yet.</Empty>}>
              {(org?.markets ?? []).map((m) => (
                <tr key={m.id} className="cursor-pointer" onClick={() => start('markets', m)}>
                  <td className="font-medium">{m.name}</td>
                  <td>{m.code}</td>
                  <td>{m.country}</td>
                  <td className="text-muted">{m.timezone}</td>
                  <td>{m.currency}</td>
                  <td>{m.active ? <Pill color="var(--sys-green)">Active</Pill> : <Pill color="var(--sys-gray)">Inactive</Pill>}</td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      </Reveal>
      {edit && (
        <OrgSheet
          key={`${edit.kind}-${edit.id ?? 'new'}`}
          kind={edit.kind}
          id={edit.id}
          draft={edit.draft}
          org={org}
          staff={staff}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null)
            load()
          }}
          onRemove={(name) => setRemove({ kind: edit.kind, id: edit.id!, name })}
        />
      )}
      <Confirm
        open={!!remove}
        title={`Delete ${remove?.name}?`}
        body="Only possible when nobody is assigned to it. The change is audited."
        confirmLabel="Delete"
        danger
        onClose={() => setRemove(null)}
        onConfirm={() => {
          if (!remove) return
          void removeOrg(remove.kind, remove.id)
            .then(() => {
              setEdit(null)
              load()
            })
            .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Couldn’t delete'))
        }}
      />
    </div>
  )
}

function OrgSheet({ kind, id, draft: initial, org, staff, onClose, onSaved, onRemove }: { kind: Kind; id: string | null; draft: Draft; org: Organization | null; staff: StaffAccount[]; onClose: () => void; onSaved: () => void; onRemove: (name: string) => void }) {
  const [d, setD] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fields = FIELDS[kind]

  async function save() {
    setBusy(true)
    setError('')
    const body: Record<string, unknown> = { active: d.active !== false }
    for (const f of fields) {
      const value = String(d[f.key] ?? '').trim()
      body[f.key] = value === '' && (f.key === 'code' || f.key === 'leadId') ? null : value
    }
    try {
      await saveOrg(kind, id, body)
      onSaved()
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
      title={id ? `Edit ${SINGULAR[kind]}` : `Add ${SINGULAR[kind]}`}
      onSubmit={() => void save()}
      footer={
        <>
          {id && (
            <Button variant="danger" onClick={() => onRemove(String(d.name ?? SINGULAR[kind]))}>
              Delete
            </Button>
          )}
          <Button variant="plain" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <ErrorLine text={error} />
        {fields.map((f) =>
          f.select ? (
            <Field key={f.key} label={f.label}>
              <SelectInput value={String(d[f.key] ?? '')} onChange={(e) => setD({ ...d, [f.key]: e.target.value })}>
                {f.select === 'lead' && <option value="">None</option>}
                {f.select === 'department'
                  ? (org?.departments ?? []).map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))
                  : staff.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
              </SelectInput>
            </Field>
          ) : (
            <Field key={f.key} label={f.label} hint={f.hint}>
              <Input value={String(d[f.key] ?? '')} onChange={(e) => setD({ ...d, [f.key]: e.target.value })} />
            </Field>
          ),
        )}
        <Toggle checked={d.active !== false} onChange={(v) => setD({ ...d, active: v })} label="Active" />
      </div>
    </Sheet>
  )
}
