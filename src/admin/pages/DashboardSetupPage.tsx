import { useState } from 'react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import type { Val } from '../types'
import { allRoles } from '../permissions'
import { DASH_GROUPS, widgetsFor, widgetsIn, type DashGroup } from '../dashboardSetup'
import { Button, Group, Row, SaveBar, Toggle } from '../ui'

function pack(map: Record<string, Val> | undefined, roles: string[]) {
  const out: Record<string, string> = {}
  for (const role of roles) out[role] = widgetsFor(map, role).join('\n')
  return out
}

function list(value: string | undefined) {
  return (value ?? '').split('\n').map((id) => id.trim()).filter(Boolean)
}

/** Administration → Dashboard setup: choose which analytics each role sees. */
export default function DashboardSetupPage() {
  const { data, actions } = useAdmin()
  const stored = data.forms.dashboard ?? {}
  const roles = allRoles(data.forms.roles).filter((role) => role !== 'Super admin')
  const signature = `${roles.join('|')}::${JSON.stringify(stored)}`
  const [seen, setSeen] = useState(signature)
  const [role, setRole] = useState(roles[0] ?? 'Dispatcher')
  const [draft, setDraft] = useState(() => pack(stored, roles))
  if (seen !== signature) {
    setSeen(signature)
    setDraft(pack(stored, roles))
    if (!roles.includes(role)) setRole(roles[0] ?? 'Dispatcher')
  }
  const selected = new Set(list(draft[role]))
  const dirty = roles.some((name) => (draft[name] ?? '') !== pack(stored, roles)[name])

  function setGroup(group: DashGroup, on: boolean) {
    const ids = widgetsIn(group).map((item) => item.id)
    const next = new Set(selected)
    for (const id of ids) {
      if (on) next.add(id)
      else next.delete(id)
    }
    setDraft({ ...draft, [role]: [...next].join('\n') })
  }

  function toggle(id: string) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setDraft({ ...draft, [role]: [...next].join('\n') })
  }

  return (
    <div className="flex flex-col gap-6">
      <Reveal>
        <Group title="Super admin" footer="This cannot be limited. Every other role uses the choices below.">
          <Row label="All analytics" hint="Operational, CEO, sales, CTO and SEO, in one dashboard" value="Always on" />
        </Group>
      </Reveal>

      <Reveal delay={0.04}>
        <Group title="Role" footer={`${selected.size} analytics on the dashboard for ${role}.`}>
          <div className="flex flex-wrap gap-2 px-4 py-3">
            {roles.map((name) => (
              <button key={name} type="button" onClick={() => setRole(name)} className={`h-9 rounded-full px-3.5 text-[13px] font-medium ${name === role ? 'bg-[var(--sys-blue)] text-white' : 'bg-[var(--tint-2)] text-ink'}`}>
                {name}
              </button>
            ))}
          </div>
        </Group>
      </Reveal>

      {DASH_GROUPS.map((group) => {
        const items = widgetsIn(group)
        const count = items.filter((item) => selected.has(item.id)).length
        return (
          <Reveal key={group}>
            <Group
              title={group}
              right={
                <span className="flex gap-1">
                  <Button variant="plain" className="h-7 px-2.5 text-[12px]" onClick={() => setGroup(group, true)}>All</Button>
                  <Button variant="plain" className="h-7 px-2.5 text-[12px]" onClick={() => setGroup(group, false)}>None</Button>
                </span>
              }
              footer={count === items.length ? 'Every analytic in this group is on.' : `${count} of ${items.length} on.`}
            >
              {items.map((item) => (
                <Row key={item.id} label={item.label} hint={item.sample ? `${item.detail} · example figures until a data source is connected` : item.detail} fit>
                  <Toggle checked={selected.has(item.id)} label={item.label} onChange={() => toggle(item.id)} />
                </Row>
              ))}
            </Group>
          </Reveal>
        )
      })}

      <SaveBar dirty={dirty} onDiscard={() => setDraft(pack(stored, roles))} onSave={() => actions.saveForm('dashboard', draft, 'Dashboard setup saved')} saveLabel="Save dashboard" />
    </div>
  )
}
