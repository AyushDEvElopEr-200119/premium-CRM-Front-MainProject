import { useCallback, useEffect, useMemo, useState } from 'react'
import { Ban, Clock3, KeyRound, LogOut, MailPlus, Plus, ShieldCheck, UserCheck, Users } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import { createStaff, listStaff, setStaffStatus, revokeStaffSessions, updateStaff, STAFF_STATUSES, type LifecycleAction, type StaffAccount, type StaffBody, type StaffStatus } from '../staffApi'
import { listAudit, listSessions, loadOrganization, loginAttempts, reviewHistory, revokeSession, type AuditEvent, type LoginAttempt, type Organization, type ReviewRecord, type Session } from '../governanceApi'
import ReauthSheet, { type ReauthRequest } from '../ReauthSheet'
import { Button, Empty, Field, FilterSelect, Initials, Input, MultiSelect, Rows, SearchBox, SectionTitle, SelectInput, Sheet, StatTiles, Table, Tabs } from '../ui'
import { BRAND_OPTIONS, ErrorLine, Muted, Pill, STATUS_COLOR, STATUS_LABEL, StatusChip, ago, brandName, fmtDateTime, fromLocalInput, reasonLabel, toLocalInput } from './common'

const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{10,128}$/

/** Lifecycle buttons offered for each status, with the plain-words impact (Part 38.7, 38.72). */
const ACTIONS: Record<LifecycleAction, { label: string; from: StaffStatus[]; danger?: boolean; impact: string[] }> = {
  activate: { label: 'Activate', from: ['INVITED'], impact: ['They can sign in with their username or email and password.', 'Their role, brands and markets take effect now.'] },
  suspend: { label: 'Suspend', from: ['ACTIVE'], danger: true, impact: ['They are signed out everywhere at once.', 'They can’t sign in until reactivated.', 'Their records and history are kept.'] },
  reactivate: { label: 'Reactivate', from: ['SUSPENDED', 'DEACTIVATED'], impact: ['They can sign in again with their existing access.'] },
  lock: { label: 'Lock', from: ['ACTIVE'], danger: true, impact: ['They are signed out everywhere at once.', 'Sign-in is blocked until someone unlocks the account.'] },
  unlock: { label: 'Unlock', from: ['LOCKED'], impact: ['They can sign in again.', 'Failed sign-in history stays in Security.'] },
  deactivate: { label: 'Deactivate (leaver)', from: ['INVITED', 'ACTIVE', 'SUSPENDED', 'LOCKED'], danger: true, impact: ['Sign-in is disabled and every session is revoked.', 'Temporary access is cleared.', 'Audit history is kept; the account can be archived later.'] },
  archive: { label: 'Archive', from: ['DEACTIVATED'], impact: ['The account is hidden from the default list.', 'Its audit history is kept.'] },
}

type Draft = {
  id: string
  name: string
  username: string
  email: string
  employeeId: string
  roleId: string
  brands: string[]
  markets: string[]
  departmentId: string
  teamId: string
  managerId: string
  accessExpiresAt: string
}

const blank = (roleId: string, brands: string[]): Draft => ({
  id: '',
  name: '',
  username: '',
  email: '',
  employeeId: '',
  roleId,
  brands: brands.length === 1 ? brands : [],
  markets: [],
  departmentId: '',
  teamId: '',
  managerId: '',
  accessExpiresAt: '',
})

const toDraft = (p: StaffAccount): Draft => ({
  id: p.id,
  name: p.name,
  username: p.username,
  email: p.email,
  employeeId: p.employeeId ?? '',
  roleId: p.roleId,
  brands: p.brands,
  markets: p.markets,
  departmentId: p.departmentId ?? '',
  teamId: p.teamId ?? '',
  managerId: p.managerId ?? '',
  accessExpiresAt: toLocalInput(p.accessExpiresAt),
})

/** Users (Part 38.7–38.10): lifecycle, organization scope, brand and market access, sessions and history. */
export default function UsersPage() {
  const { office, session, actions } = useAdmin()
  const [staff, setStaff] = useState<StaffAccount[] | null>(null)
  const [org, setOrg] = useState<Organization>({ departments: [], teams: [], markets: [] })
  const [archived, setArchived] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [role, setRole] = useState('')
  const [department, setDepartment] = useState('')
  const [brand, setBrand] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [form, setForm] = useState<{ draft: Draft; original: StaffAccount | null } | null>(null)
  const [reauth, setReauth] = useState<ReauthRequest | null>(null)

  const reload = useCallback(() => {
    listStaff(archived)
      .then((rows) => {
        setStaff(rows)
        setError('')
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Staff couldn’t be loaded'))
    loadOrganization()
      .then(setOrg)
      .catch(() => undefined)
  }, [archived])
  useEffect(() => reload(), [reload])

  const roles = (office?.roles ?? []).filter((r) => r.id && r.name !== 'Super admin')
  const myBrands = session?.brands ?? []
  const brandChoices = BRAND_OPTIONS.filter((b) => myBrands.includes(b.id))
  const q = query.trim().toLowerCase()
  const rows = useMemo(
    () =>
      (staff ?? []).filter(
        (p) =>
          (!q || `${p.name} ${p.username} ${p.email} ${p.employeeId ?? ''}`.toLowerCase().includes(q)) &&
          (!status || p.status === status) &&
          (!role || p.role === role) &&
          (!department || p.departmentId === department) &&
          (!brand || p.brands.includes(brand)),
      ),
    [staff, q, status, role, department, brand],
  )
  const count = (s: StaffStatus[]) => (staff ?? []).filter((p) => s.includes(p.status)).length
  const person = staff?.find((p) => p.id === open) ?? null

  function lifecycle(p: StaffAccount, action: LifecycleAction) {
    const step = ACTIONS[action]
    setReauth({
      title: `${step.label}: ${p.name}`,
      impact: step.impact,
      context: [
        { label: 'Account', value: `@${p.username}` },
        { label: 'Role', value: p.role },
        { label: 'Brands', value: p.brands.map(brandName).join(', ') || '—' },
        { label: 'Status', value: STATUS_LABEL[p.status] },
      ],
      confirmLabel: step.label,
      danger: step.danger,
      run: async (reason, token) => {
        await setStaffStatus(p.id, action, reason, token)
        reload()
        void actions.reloadOffice()
      },
    })
  }

  function signOutEverywhere(p: StaffAccount) {
    setReauth({
      title: `Sign out ${p.name} everywhere`,
      impact: ['Every open session on every device ends at once.', 'They can sign in again straight away.'],
      context: [{ label: 'Account', value: `@${p.username}` }],
      confirmLabel: 'Sign out everywhere',
      danger: true,
      run: async (reason, token) => {
        await revokeStaffSessions(p.id, reason, token)
      },
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <StatTiles
        items={[
          { label: 'Active', value: count(['ACTIVE']), color: 'var(--sys-green)', icon: <UserCheck size={16} /> },
          { label: 'Invited', value: count(['INVITED']), color: 'var(--sys-blue)', icon: <MailPlus size={16} />, note: 'Waiting for activation' },
          { label: 'Suspended or locked', value: count(['SUSPENDED', 'LOCKED']), color: 'var(--sys-orange)', icon: <Ban size={16} /> },
          { label: 'Temporary access', value: (staff ?? []).filter((p) => p.accessExpiresAt).length, color: 'var(--sys-purple)', icon: <Clock3 size={16} /> },
        ]}
      />
      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={query} onChange={setQuery} placeholder="Search name, username, email or employee ID" className="min-w-[220px] flex-1" />
          <FilterSelect value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">All statuses</option>
            {STAFF_STATUSES.filter((s) => archived || s !== 'ARCHIVED').map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
            <option value="">All roles</option>
            {[...new Set((staff ?? []).map((p) => p.role))].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </FilterSelect>
          <FilterSelect value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Department">
            <option value="">All departments</option>
            {org.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Brand">
            <option value="">All brands</option>
            {brandChoices.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </FilterSelect>
          <label className="flex items-center gap-1.5 text-[12.5px] text-muted">
            <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Show archived
          </label>
          <Button className="ml-auto h-9 px-3.5" disabled={!roles.length} onClick={() => setForm({ draft: blank(roles.find((r) => r.name === 'Dispatcher')?.id ?? roles[0]?.id ?? '', myBrands), original: null })}>
            <Plus size={15} /> Invite user
          </Button>
        </div>
        <ErrorLine text={error} />
        <div className="mt-3">
          <Table minWidth={900} head={['Person', 'Role', 'Department · Team', 'Brands', 'Status', 'Last sign-in']} empty={staff && !rows.length && <Empty>{staff.length ? 'Nothing matches.' : 'No users yet.'}</Empty>}>
            {rows.map((p) => (
              <tr key={p.id} className="cursor-pointer" onClick={() => setOpen(p.id)}>
                <td>
                  <span className="flex items-center gap-2.5">
                    <Initials name={p.name} size={32} color={STATUS_COLOR[p.status]} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {p.name} {p.id === session?.apiId && <span className="ml-1 rounded-full bg-[var(--tint-2)] px-2 py-px text-[10.5px] font-semibold text-muted">You</span>}
                      </span>
                      <span className="block truncate text-[11.5px] text-muted">
                        @{p.username} · {p.email}
                      </span>
                    </span>
                  </span>
                </td>
                <td>{p.role}</td>
                <td className="max-w-[200px] truncate">{[p.department, p.team].filter(Boolean).join(' · ') || '—'}</td>
                <td className="max-w-[200px] truncate">{p.locked ? 'All brands' : p.brands.map(brandName).join(', ') || '—'}</td>
                <td>
                  <span className="flex flex-col items-start gap-1">
                    <StatusChip status={p.status} />
                    {p.accessExpiresAt && <span className="text-[11px] text-muted">Until {fmtDateTime(p.accessExpiresAt)}</span>}
                  </span>
                </td>
                <td className="whitespace-nowrap text-muted">{p.lastLoginAt ? ago(p.lastLoginAt) : 'Never'}</td>
              </tr>
            ))}
          </Table>
          {!staff && !error && <Muted>Loading users…</Muted>}
        </div>
      </Reveal>

      <UserDrawer
        person={person}
        isSelf={person?.id === session?.apiId}
        onClose={() => setOpen(null)}
        onEdit={(p) => setForm({ draft: toDraft(p), original: p })}
        onLifecycle={lifecycle}
        onSignOut={signOutEverywhere}
        onReauth={setReauth}
      />
      {form && (
        <UserForm
          key={form.draft.id || 'new'}
          draft={form.draft}
          original={form.original}
          roles={roles}
          org={org}
          staff={staff ?? []}
          brandChoices={brandChoices}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null)
            reload()
          }}
          onReauth={setReauth}
        />
      )}
      <ReauthSheet request={reauth} onClose={() => setReauth(null)} />
    </div>
  )
}

function UserForm({
  draft: initial,
  original,
  roles,
  org,
  staff,
  brandChoices,
  onClose,
  onSaved,
  onReauth,
}: {
  draft: Draft
  original: StaffAccount | null
  roles: { id: string; name: string; description: string }[]
  org: Organization
  staff: StaffAccount[]
  brandChoices: { id: string; label: string }[]
  onClose: () => void
  onSaved: () => void
  onReauth: (r: ReauthRequest) => void
}) {
  const { session } = useAdmin()
  const [d, setD] = useState(initial)
  const [password, setPassword] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const isNew = !original
  const isSelf = !!original && original.id === session?.apiId
  const locked = !!original?.locked
  const teams = org.teams.filter((t) => t.departmentId === d.departmentId)
  const errors: Record<string, string> = {}
  if (d.name.trim().length < 2) errors.name = 'Enter a name'
  if (!/^[A-Za-z0-9._-]{3,64}$/.test(d.username.trim())) errors.username = 'Use 3–64 letters, numbers, dots or dashes'
  if (!/^\S+@\S+\.\S+$/.test(d.email.trim())) errors.email = 'Enter a valid email'
  if (!locked && !d.brands.length) errors.brands = 'Choose at least one brand'
  if (!locked && !d.roleId) errors.role = 'Choose a role'
  if ((isNew || password) && !STRONG_PASSWORD.test(password)) errors.password = 'Use 10+ characters with a capital letter, a small letter and a number'
  if (d.accessExpiresAt && new Date(d.accessExpiresAt) <= new Date()) errors.expiry = 'Choose a time in the future'
  const show = (k: string) => (tried ? errors[k] : undefined)

  /** Only the fields that changed. Access fields need re-confirmation. */
  function changes(): { profile: Partial<StaffBody>; access: Partial<StaffBody>; summary: string[] } {
    const profile: Partial<StaffBody> = {}
    const access: Partial<StaffBody> = {}
    const summary: string[] = []
    const o = original!
    if (d.name.trim() !== o.name) profile.name = d.name.trim()
    if (d.username.trim() !== o.username) profile.username = d.username.trim()
    if (d.email.trim() !== o.email) profile.email = d.email.trim()
    if ((d.employeeId.trim() || null) !== o.employeeId) profile.employeeId = d.employeeId.trim() || null
    if (!locked && d.roleId !== o.roleId) {
      access.roleId = d.roleId
      summary.push(`Role: ${o.role} → ${roles.find((r) => r.id === d.roleId)?.name ?? '?'}`)
    }
    if (!locked && [...d.brands].sort().join() !== [...o.brands].sort().join()) {
      access.brands = d.brands
      summary.push(`Brands: ${o.brands.map(brandName).join(', ') || '—'} → ${d.brands.map(brandName).join(', ')}`)
    }
    if ([...d.markets].sort().join() !== [...o.markets].sort().join()) {
      access.markets = d.markets
      summary.push(`Markets changed (${d.markets.length || 'all'})`)
    }
    if ((d.departmentId || null) !== o.departmentId) {
      access.departmentId = d.departmentId || null
      summary.push(`Department: ${o.department ?? '—'} → ${org.departments.find((x) => x.id === d.departmentId)?.name ?? '—'}`)
    }
    if ((d.teamId || null) !== o.teamId) {
      access.teamId = d.teamId || null
      summary.push(`Team: ${o.team ?? '—'} → ${org.teams.find((x) => x.id === d.teamId)?.name ?? '—'}`)
    }
    if ((d.managerId || null) !== o.managerId) {
      access.managerId = d.managerId || null
      summary.push(`Manager: ${o.manager ?? '—'} → ${staff.find((x) => x.id === d.managerId)?.name ?? '—'}`)
    }
    if (toLocalInput(o.accessExpiresAt) !== d.accessExpiresAt) {
      access.accessExpiresAt = fromLocalInput(d.accessExpiresAt)
      summary.push(d.accessExpiresAt ? `Temporary access until ${fmtDateTime(fromLocalInput(d.accessExpiresAt))}` : 'Access made permanent')
    }
    if (password) {
      access.password = password
      summary.push('Password reset')
    }
    return { profile, access, summary }
  }

  async function save() {
    setTried(true)
    if (Object.keys(errors).length || busy) return
    setError('')
    if (isNew) {
      setBusy(true)
      try {
        await createStaff({
          name: d.name.trim(),
          username: d.username.trim(),
          email: d.email.trim(),
          password,
          roleId: d.roleId,
          brands: d.brands,
          markets: d.markets,
          departmentId: d.departmentId || null,
          teamId: d.teamId || null,
          managerId: d.managerId || null,
          employeeId: d.employeeId.trim() || null,
          accessExpiresAt: fromLocalInput(d.accessExpiresAt),
        })
        onSaved()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Couldn’t invite that user')
      } finally {
        setBusy(false)
      }
      return
    }
    const { profile, access, summary } = changes()
    if (!Object.keys(profile).length && !Object.keys(access).length) {
      onClose()
      return
    }
    if (!Object.keys(access).length) {
      setBusy(true)
      try {
        await updateStaff(original!.id, profile)
        onSaved()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Couldn’t save')
      } finally {
        setBusy(false)
      }
      return
    }
    const signsOut = !!(access.password || access.roleId || access.brands || access.markets)
    onReauth({
      title: `Change access: ${original!.name}`,
      impact: [...summary, signsOut ? 'They are signed out and sign in again with the new access.' : 'The change applies on their next request.', 'They are flagged for the next access review.'],
      context: [
        { label: 'Account', value: `@${original!.username}` },
        { label: 'Current role', value: original!.role },
      ],
      confirmLabel: 'Save access change',
      run: async (reason, token) => {
        await updateStaff(original!.id, { ...profile, ...access, reason }, token)
        onSaved()
      },
    })
  }

  return (
    <Sheet
      open
      onClose={onClose}
      width={560}
      title={isNew ? 'Invite user' : `Edit ${original!.name}`}
      sub={isNew ? 'New users start as Invited. Activate them once their access is reviewed.' : 'Changing access, brands, markets or the password asks for your password and a reason.'}
      onSubmit={() => void save()}
      footer={
        <>
          <Button variant="plain" className="ml-auto" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : isNew ? 'Create invite' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <ErrorLine text={error} />
        <Field label="Full name" error={show('name')} className="sm:col-span-2">
          <Input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} invalid={!!show('name')} />
        </Field>
        <Field label="Username" error={show('username')}>
          <Input value={d.username} onChange={(e) => setD({ ...d, username: e.target.value })} autoComplete="off" invalid={!!show('username')} />
        </Field>
        <Field label="Employee ID" hint="Optional HR reference">
          <Input value={d.employeeId} onChange={(e) => setD({ ...d, employeeId: e.target.value })} />
        </Field>
        <Field label="Email" error={show('email')} className="sm:col-span-2">
          <Input value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} inputMode="email" invalid={!!show('email')} />
        </Field>
        <SectionTitle>Organization</SectionTitle>
        <span className="hidden sm:block" />
        <Field label="Department">
          <SelectInput value={d.departmentId} onChange={(e) => setD({ ...d, departmentId: e.target.value, teamId: '' })}>
            <option value="">None</option>
            {org.departments.filter((x) => x.active || x.id === d.departmentId).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Team">
          <SelectInput value={d.teamId} disabled={!d.departmentId} onChange={(e) => setD({ ...d, teamId: e.target.value })}>
            <option value="">None</option>
            {teams.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Manager" className="sm:col-span-2">
          <SelectInput value={d.managerId} onChange={(e) => setD({ ...d, managerId: e.target.value })}>
            <option value="">None</option>
            {staff.filter((x) => x.id !== d.id && x.status !== 'ARCHIVED').map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} · {x.role}
              </option>
            ))}
          </SelectInput>
        </Field>
        <SectionTitle>Access</SectionTitle>
        <span className="hidden sm:block" />
        <Field label="Role" error={show('role')} hint={locked ? 'Super admin can’t be changed' : isSelf ? 'You can’t change your own role' : roles.find((r) => r.id === d.roleId)?.description} className="sm:col-span-2">
          <SelectInput value={locked ? '' : d.roleId} disabled={locked || isSelf} onChange={(e) => setD({ ...d, roleId: e.target.value })}>
            {locked && <option value="">Super admin</option>}
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        {!locked && (
          <Field label="Brands" error={show('brands')} hint="Only brands you hold yourself can be given" group className="sm:col-span-2">
            <MultiSelect label="Brands" options={brandChoices} value={d.brands} placeholder="Choose a brand" onChange={(next) => setD({ ...d, brands: next })} />
          </Field>
        )}
        <Field label="Markets" hint={org.markets.length ? 'Empty: every market' : 'Add markets under Organization first'} group className="sm:col-span-2">
          <MultiSelect label="Markets" options={org.markets.filter((m) => m.active).map((m) => ({ id: m.id, label: `${m.name} (${m.code})` }))} value={d.markets} placeholder="Every market" onChange={(next) => setD({ ...d, markets: next })} />
        </Field>
        {!locked && (
          <Field label="Temporary access until" error={show('expiry')} hint="Leave empty for permanent access. Ends automatically." className="sm:col-span-2">
            <Input type="datetime-local" value={d.accessExpiresAt} onChange={(e) => setD({ ...d, accessExpiresAt: e.target.value })} invalid={!!show('expiry')} />
          </Field>
        )}
        <Field label={isNew ? 'Temporary password' : 'Reset password'} error={show('password')} hint={isNew ? '10+ characters with a capital letter, a small letter and a number' : 'Leave blank to keep the current password'} className="sm:col-span-2">
          <Input type="text" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" invalid={!!show('password')} />
        </Field>
      </div>
    </Sheet>
  )
}

type DrawerTab = 'profile' | 'sessions' | 'signins' | 'audit' | 'reviews'

function UserDrawer({
  person,
  isSelf,
  onClose,
  onEdit,
  onLifecycle,
  onSignOut,
  onReauth,
}: {
  person: StaffAccount | null
  isSelf: boolean
  onClose: () => void
  onEdit: (p: StaffAccount) => void
  onLifecycle: (p: StaffAccount, a: LifecycleAction) => void
  onSignOut: (p: StaffAccount) => void
  onReauth: (r: ReauthRequest) => void
}) {
  const [tab, setTab] = useState<DrawerTab>('profile')
  const [seen, setSeen] = useState<string | null>(null)
  if (person && seen !== person.id) {
    setSeen(person.id)
    setTab('profile')
  }
  const p = person
  const available = p && !p.locked && !isSelf ? (Object.keys(ACTIONS) as LifecycleAction[]).filter((a) => ACTIONS[a].from.includes(p.status)) : []
  return (
    <Sheet open={!!p} onClose={onClose} width={640} title={p?.name ?? ''} sub={p ? `@${p.username} · ${p.email}` : undefined}>
      {p && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip status={p.status} />
            <Pill color="var(--sys-indigo)">{p.role}</Pill>
            {p.accessExpiresAt && <Pill color="var(--sys-purple)">Temporary until {fmtDateTime(p.accessExpiresAt)}</Pill>}
          </div>
          <Tabs
            id="user-drawer"
            label="User details"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'profile', label: 'Profile & access' },
              { value: 'sessions', label: 'Sessions' },
              { value: 'signins', label: 'Sign-ins' },
              { value: 'audit', label: 'Audit' },
              { value: 'reviews', label: 'Reviews' },
            ]}
          />
          {tab === 'profile' && (
            <>
              <Rows
                rows={[
                  ['Employee ID', p.employeeId ?? '—'],
                  ['Department', p.department ?? '—'],
                  ['Team', p.team ?? '—'],
                  ['Manager', p.manager ?? '—'],
                  ['Brands', p.locked ? 'All brands' : p.brands.map(brandName).join(', ') || '—'],
                  ['Markets', p.markets.length ? `${p.markets.length} market${p.markets.length === 1 ? '' : 's'}` : 'Every market'],
                  ['Status reason', p.statusReason ?? '—'],
                  ['Created', fmtDateTime(p.createdAt)],
                  ['Activated', fmtDateTime(p.activatedAt)],
                  ['Last sign-in', fmtDateTime(p.lastLoginAt)],
                  ['Access changed', fmtDateTime(p.accessChangedAt)],
                  ['Last reviewed', fmtDateTime(p.lastReviewedAt)],
                ]}
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="plain" onClick={() => onEdit(p)}>
                  <KeyRound size={15} /> Edit profile & access
                </Button>
                {p.status === 'ACTIVE' && !isSelf && (
                  <Button variant="plain" onClick={() => onSignOut(p)}>
                    <LogOut size={15} /> Sign out everywhere
                  </Button>
                )}
                {available.map((a) => (
                  <Button key={a} variant={ACTIONS[a].danger ? 'danger' : 'plain'} onClick={() => onLifecycle(p, a)}>
                    {a === 'activate' ? <ShieldCheck size={15} /> : a === 'deactivate' ? <Users size={15} /> : null} {ACTIONS[a].label}
                  </Button>
                ))}
              </div>
              {(p.locked || isSelf) && <Muted>{p.locked ? 'Super admin’s status and role can’t be changed here.' : 'You can’t change your own status or role.'}</Muted>}
            </>
          )}
          {tab === 'sessions' && <UserSessions staffId={p.id} name={p.name} onReauth={onReauth} />}
          {tab === 'signins' && <UserSignIns staffId={p.id} />}
          {tab === 'audit' && <UserAudit staffId={p.id} />}
          {tab === 'reviews' && <UserReviews staffId={p.id} />}
        </div>
      )}
    </Sheet>
  )
}

function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data: T | null; error: string }>({ data: null, error: '' })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let live = true
    load()
      .then((data) => live && setState({ data, error: '' }))
      .catch((e: unknown) => live && setState({ data: null, error: e instanceof Error ? e.message : 'Couldn’t load' }))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])
  return { ...state, reload: () => setVersion((v) => v + 1) }
}

function UserSessions({ staffId, name, onReauth }: { staffId: string; name: string; onReauth: (r: ReauthRequest) => void }) {
  const { data, error, reload } = useLoad<Session[]>(() => listSessions(staffId), [staffId])
  if (error) return <ErrorLine text={error} />
  if (!data) return <Muted>Loading sessions…</Muted>
  if (!data.length) return <Muted>No open sessions.</Muted>
  return (
    <ul className="flex flex-col gap-2">
      {data.map((s) => (
        <li key={s.id} className="flex items-center gap-3 rounded-[16px] bg-[var(--tint-1)] p-3 shadow-[inset_0_0_0_1px_var(--hair)]">
          <div className="min-w-0 flex-1 text-[13px]">
            <p className="font-medium">
              {s.browser} on {s.os} {s.current && <span className="text-[var(--sys-green)]">· this session</span>}
            </p>
            <p className="text-[12px] text-muted">
              {s.ip ?? 'Unknown IP'} · signed in {fmtDateTime(s.signedInAt)} · active {ago(s.lastActiveAt)}
            </p>
          </div>
          <Button
            variant="danger"
            className="h-8 px-3 text-[12px]"
            onClick={() =>
              onReauth({
                title: `End ${name}’s session`,
                impact: [`${s.browser} on ${s.os} (${s.ip ?? 'unknown IP'}) is signed out at once.`],
                confirmLabel: 'End session',
                danger: true,
                run: async (reason, token) => {
                  await revokeSession(s.id, reason, token)
                  reload()
                },
              })
            }
          >
            End
          </Button>
        </li>
      ))}
    </ul>
  )
}


function UserSignIns({ staffId }: { staffId: string }) {
  const { data, error } = useLoad(() => loginAttempts({ adminId: staffId }, 1, 50), [staffId])
  if (error) return <ErrorLine text={error} />
  if (!data) return <Muted>Loading sign-ins…</Muted>
  if (!data.items.length) return <Muted>No sign-in attempts recorded yet.</Muted>
  return (
    <ul className="divide-y divide-[var(--hair)] rounded-[16px] bg-[var(--tint-1)] px-3.5 text-[13px]">
      {data.items.map((a: LoginAttempt) => (
        <li key={a.id} className="flex items-center gap-3 py-2.5">
          <span className="size-2 shrink-0 rounded-full" style={{ background: a.success ? 'var(--sys-green)' : 'var(--sys-red)' }} />
          <span className="flex-1">{reasonLabel(a.reason)}</span>
          <span className="text-muted">{a.ip ?? '—'}</span>
          <span className="w-[150px] text-right text-muted">{fmtDateTime(a.createdAt)}</span>
        </li>
      ))}
    </ul>
  )
}

function UserAudit({ staffId }: { staffId: string }) {
  const { data, error } = useLoad(() => listAudit({ entityId: staffId }, 1, 50), [staffId])
  if (error) return <ErrorLine text={error} />
  if (!data) return <Muted>Loading audit trail…</Muted>
  if (!data.items.length) return <Muted>No audit events for this account yet.</Muted>
  return (
    <ul className="flex flex-col gap-2">
      {data.items.map((e: AuditEvent) => (
        <li key={e.id} className="rounded-[16px] bg-[var(--tint-1)] p-3 text-[13px] shadow-[inset_0_0_0_1px_var(--hair)]">
          <p className="flex flex-wrap items-center gap-2 font-medium">
            {e.action}
            {e.result === 'FAILURE' && <Pill color="var(--sys-red)">Failed</Pill>}
            {e.riskLevel && <Pill color={e.riskLevel === 'HIGH' || e.riskLevel === 'CRITICAL' ? 'var(--sys-red)' : 'var(--sys-orange)'}>{e.riskLevel}</Pill>}
          </p>
          <p className="text-[12px] text-muted">
            {e.actorName ?? 'system'} · {fmtDateTime(e.createdAt)}
            {e.reason ? ` · “${e.reason}”` : ''}
          </p>
        </li>
      ))}
    </ul>
  )
}

function UserReviews({ staffId }: { staffId: string }) {
  const { data, error } = useLoad<ReviewRecord[]>(() => reviewHistory(staffId), [staffId])
  if (error) return <ErrorLine text={error} />
  if (!data) return <Muted>Loading reviews…</Muted>
  if (!data.length) return <Muted>Not reviewed yet. Record a review under Access review.</Muted>
  return (
    <ul className="divide-y divide-[var(--hair)] rounded-[16px] bg-[var(--tint-1)] px-3.5 text-[13px]">
      {data.map((r) => (
        <li key={r.id} className="py-2.5">
          <p className="font-medium">
            {r.decision === 'KEEP' ? 'Access kept' : r.decision === 'MODIFY' ? 'Access to be changed' : 'Access to be revoked'} · {r.reviewer}
          </p>
          <p className="text-[12px] text-muted">
            {fmtDateTime(r.createdAt)}
            {r.note ? ` · ${r.note}` : ''}
          </p>
        </li>
      ))}
    </ul>
  )
}
