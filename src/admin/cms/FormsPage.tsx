import { useCallback, useEffect, useMemo, useState, type DragEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Download, GripVertical, Inbox, Pencil, Plus, Trash2 } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { cn } from '../../components/ui'
import { useAdmin } from '../store'
import { BRAND_LABEL } from '../cmsApi'
import {
  FIELD_LABEL,
  FIELD_ROLES,
  FIELD_TYPES,
  answerText,
  createForm,
  deleteForm,
  deleteSubmissions,
  duplicateForm,
  hasOptions,
  listForms,
  listSubmissions,
  markSubmissions,
  newField,
  saveForm,
  starterFields,
  uniqueName,
  type CmsForm,
  type FieldType,
  type FormField,
  type FormSubmission,
} from '../formsApi'
import type { Brand } from '../types'
import { ActionsMenu, Button, Chip, Confirm, Empty, Field, Input, Rows, SelectInput, Sheet, Switch, Table, Tabs, TextArea, downloadCsv, fmtDate, fmtTime } from '../ui'

const STATUS_COLOR = { Draft: 'var(--sys-gray)', Published: 'var(--sys-green)' } as const
const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback)
const when = (iso: string) => `${fmtDate(iso)} · ${fmtTime(iso)}`

type View = { kind: 'list' } | { kind: 'edit'; form: CmsForm } | { kind: 'entries'; form: CmsForm }

/**
 * WebCMS → Forms: contact and enquiry forms for the brand website, like a WordPress form plugin.
 * A published form is placed on a page with the page builder's Form section; entries arrive here.
 */
export default function FormsPage() {
  const { brand: header, brands, session } = useAdmin()
  const [picked, setPicked] = useState<Brand>(brands[0] ?? 'pt')
  const brand: Brand = header === 'all' ? (brands.includes(picked) ? picked : (brands[0] ?? 'pt')) : header
  const [view, setView] = useState<View>({ kind: 'list' })

  if (!session?.apiId) return <p className="text-[13px] text-muted">Sign in with your staff account to build forms. Forms and their entries are kept on the server for each brand.</p>
  if (view.kind === 'edit') return <FormEditor key={view.form.id} brand={brand} initial={view.form} onBack={() => setView({ kind: 'list' })} onEntries={(form) => setView({ kind: 'entries', form })} />
  if (view.kind === 'entries') return <Entries key={view.form.id} brand={brand} form={view.form} onBack={() => setView({ kind: 'list' })} onEdit={(form) => setView({ kind: 'edit', form })} />
  return (
    <FormList
      brand={brand}
      brandTabs={header === 'all' && brands.length > 1 ? <Tabs id="forms-brand" label="Brand" value={brand} onChange={setPicked} options={brands.map((b) => ({ value: b, label: BRAND_LABEL[b] }))} /> : null}
      onEdit={(form) => setView({ kind: 'edit', form })}
      onEntries={(form) => setView({ kind: 'entries', form })}
    />
  )
}

// ── list ─────────────────────────────────────────────────────────────────

function FormList({ brand, brandTabs, onEdit, onEntries }: { brand: Brand; brandTabs: React.ReactNode; onEdit: (f: CmsForm) => void; onEntries: (f: CmsForm) => void }) {
  const { notify } = useAdmin()
  const [forms, setForms] = useState<CmsForm[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState<CmsForm | null>(null)

  const load = useCallback(() => {
    listForms(brand).then(
      (rows) => {
        setForms(rows)
        setError('')
      },
      (e: unknown) => setError(errorText(e, 'The forms couldn’t be loaded')),
    )
  }, [brand])
  useEffect(() => load(), [load])

  async function create() {
    setBusy(true)
    try {
      const form = await createForm(brand, { name: 'Contact form', status: 'Draft', fields: starterFields(), settings: { submitLabel: 'Send message', successMessage: 'Thank you. We’ll get back to you shortly.', recipients: [], createLead: false, leadSource: 'Website' } })
      notify('Form created')
      onEdit(form)
    } catch (e) {
      notify(errorText(e, 'The form couldn’t be created'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function duplicate(f: CmsForm) {
    try {
      await duplicateForm(brand, f.id)
      notify(`${f.name} duplicated`)
      load()
    } catch (e) {
      notify(errorText(e, 'The form couldn’t be duplicated'), 'error')
    }
  }

  return (
    <Reveal>
      <div className="mb-3 flex flex-wrap items-end gap-3 px-1">
        <div>
          <p className="text-[20px] font-semibold tracking-[-0.02em]">
            {forms?.length ?? 0} {forms?.length === 1 ? 'form' : 'forms'}
          </p>
          <p className="text-[12px] text-muted">{BRAND_LABEL[brand]} · add a published form to a page with the page builder’s Form section</p>
        </div>
        {brandTabs}
        <Button className="ml-auto" disabled={busy} onClick={() => void create()}>
          <Plus size={15} /> New form
        </Button>
      </div>
      {error && <p className="mb-3 rounded-[14px] bg-[color-mix(in_srgb,var(--sys-red)_12%,transparent)] p-3 text-[12.5px] text-[var(--sys-red)]">{error}</p>}
      <div className="glass rounded-[24px] p-3">
        <Table
          head={['Form', 'Status', 'Fields', 'Entries', 'Last entry', 'Updated', '']}
          minWidth={760}
          empty={
            forms && !forms.length ? (
              <Empty action={<Button onClick={() => void create()}>Create your first form</Button>}>No forms yet. Build contact, quote or callback forms for the website.</Empty>
            ) : null
          }
        >
          {(forms ?? []).map((f) => (
            <tr key={f.id} className="cursor-pointer" onClick={() => onEdit(f)}>
              <td>
                <span className="font-semibold">{f.name}</span>
              </td>
              <td>
                <Chip color={STATUS_COLOR[f.status]}>{f.status}</Chip>
              </td>
              <td>{f.fields.length}</td>
              <td>
                <button type="button" className="font-medium text-[var(--sys-blue)] hover:underline" onClick={(e) => { e.stopPropagation(); onEntries(f) }}>
                  {f.submissions ?? 0}
                </button>
                {f.unread ? <span className="ml-1.5 rounded-full bg-[var(--sys-blue)] px-1.5 py-0.5 text-[10.5px] font-semibold text-white">{f.unread} new</span> : null}
              </td>
              <td className="text-muted">{f.lastSubmissionAt ? when(f.lastSubmissionAt) : '—'}</td>
              <td className="text-muted">{fmtDate(f.updatedAt)}</td>
              <td className="w-10" onClick={(e) => e.stopPropagation()}>
                <ActionsMenu
                  label={`Actions for ${f.name}`}
                  items={[
                    { label: 'Edit', icon: Pencil, onSelect: () => onEdit(f) },
                    { label: 'Entries', icon: Inbox, onSelect: () => onEntries(f) },
                    { label: 'Duplicate', icon: Copy, onSelect: () => void duplicate(f) },
                    { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setDel(f) },
                  ]}
                />
              </td>
            </tr>
          ))}
        </Table>
      </div>
      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        title={`Delete ${del?.name}?`}
        body={`Its ${del?.submissions ?? 0} ${del?.submissions === 1 ? 'entry is' : 'entries are'} deleted too, and pages using it stop showing a form.`}
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          if (!del) return
          void deleteForm(brand, del.id).then(
            () => {
              notify('Form deleted')
              load()
            },
            (e: unknown) => notify(errorText(e, 'Couldn’t delete'), 'error'),
          )
        }}
      />
    </Reveal>
  )
}

// ── builder ──────────────────────────────────────────────────────────────

function FormEditor({ brand, initial, onBack, onEntries }: { brand: Brand; initial: CmsForm; onBack: () => void; onEntries: (f: CmsForm) => void }) {
  const { notify } = useAdmin()
  const [saved, setSaved] = useState(initial)
  const [form, setForm] = useState(initial)
  const [tab, setTab] = useState<'fields' | 'settings'>('fields')
  const [sel, setSel] = useState<number | null>(initial.fields.length ? 0 : null)
  const [drag, setDrag] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [recipients, setRecipients] = useState(initial.settings.recipients.join(', '))
  const dirty = useMemo(() => JSON.stringify({ ...form, settings: { ...form.settings, recipients: splitEmails(recipients) } }) !== JSON.stringify(saved), [form, saved, recipients])

  const fields = form.fields
  const setFields = (next: FormField[]) => setForm((f) => ({ ...f, fields: next }))
  const patchField = (i: number, patch: Partial<FormField>) => setFields(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)))

  function add(type: FieldType) {
    const field = newField(type, fields.map((f) => f.name))
    const at = sel === null ? fields.length : sel + 1
    setFields([...fields.slice(0, at), field, ...fields.slice(at)])
    setSel(at)
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= fields.length || from === to) return
    const next = [...fields]
    const [it] = next.splice(from, 1)
    next.splice(to, 0, it)
    setFields(next)
    setSel(to)
  }

  function remove(i: number) {
    setFields(fields.filter((_, j) => j !== i))
    setSel(fields.length > 1 ? Math.max(0, Math.min(i, fields.length - 2)) : null)
  }

  const problems = useMemo(() => {
    const out: string[] = []
    fields.forEach((f) => {
      if (f.type !== 'hidden' && !f.label.trim()) out.push(`A ${FIELD_LABEL[f.type].toLowerCase()} field has no label.`)
      if (hasOptions(f.type) && !f.options.some((o) => o.trim())) out.push(`“${f.label || FIELD_LABEL[f.type]}” needs at least one option.`)
    })
    if (form.settings.createLead) {
      if (!fields.some((f) => f.role === 'email' && f.required)) out.push('To create leads, one required field must be used as “Email”.')
      if (!fields.some((f) => ['name', 'firstName', 'lastName'].includes(f.role) && f.required)) out.push('To create leads, one required field must be used as a name.')
    }
    const names = fields.map((f) => f.name)
    if (new Set(names).size !== names.length) out.push('Two fields have the same key.')
    const bad = splitEmails(recipients, true).filter((e) => !EMAIL.test(e))
    if (bad.length) out.push(`Not an email address: ${bad.join(', ')}`)
    return out
  }, [fields, recipients, form.settings.createLead])

  async function save(status = form.status) {
    if (problems.length) {
      notify(problems[0], 'error')
      return
    }
    setSaving(true)
    try {
      const body = { name: form.name, status, fields: fields.map((f) => ({ ...f, options: f.options.map((o) => o.trim()).filter(Boolean) })), settings: { ...form.settings, recipients: splitEmails(recipients) } }
      const next = await saveForm(brand, form.id, body)
      setSaved(next)
      setForm(next)
      setRecipients(next.settings.recipients.join(', '))
      notify(status === 'Published' && saved.status !== 'Published' ? 'Form published' : status === 'Draft' && saved.status === 'Published' ? 'Form unpublished' : 'Form saved')
    } catch (e) {
      notify(errorText(e, 'The form couldn’t be saved'), 'error')
    } finally {
      setSaving(false)
    }
  }

  const current = sel !== null ? fields[sel] : undefined

  return (
    <Reveal>
      <div className="mb-3 flex flex-wrap items-center gap-2 px-1">
        <Button variant="plain" className="h-9 px-2.5" aria-label="Back to forms" onClick={onBack}>
          <ArrowLeft size={15} />
        </Button>
        <Input aria-label="Form name" className="h-9 max-w-[320px] text-[15px] font-semibold" value={form.name} maxLength={120} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Chip color={STATUS_COLOR[saved.status]}>{saved.status}</Chip>
        {dirty && <span className="text-[12px] text-muted">Unsaved changes</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="plain" className="h-9" onClick={() => onEntries(saved)}>
            <Inbox size={14} /> Entries
          </Button>
          <Button variant="plain" className="h-9" disabled={saving} onClick={() => void save(saved.status === 'Published' ? 'Draft' : 'Published')}>
            {saved.status === 'Published' ? 'Unpublish' : 'Publish'}
          </Button>
          <Button className="h-9" disabled={saving || !dirty} onClick={() => void save()}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>
      <div className="mb-3 px-1">
        <Tabs
          id="form-editor-tab"
          label="Form editor"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'fields', label: `Fields (${fields.length})` },
            { value: 'settings', label: 'Settings' },
          ]}
        />
      </div>
      {problems.length > 0 && <p className="mb-3 rounded-[14px] bg-[color-mix(in_srgb,var(--sys-orange)_14%,transparent)] p-3 text-[12.5px]">{problems.join(' ')}</p>}

      {tab === 'fields' ? (
        <div className="grid gap-3 lg:grid-cols-[190px_minmax(0,1fr)_300px]">
          <div className="glass h-fit rounded-[20px] p-2">
            <p className="caption px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-muted">Add a field</p>
            <div className="grid grid-cols-2 gap-1 lg:grid-cols-1">
              {FIELD_TYPES.map((t) => (
                <button key={t} type="button" onClick={() => add(t)} className="flex items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-[13px] font-medium transition-colors hover:bg-[var(--tint-2)]">
                  <Plus size={13} className="text-[var(--sys-blue)]" /> {FIELD_LABEL[t]}
                </button>
              ))}
            </div>
          </div>

          <div className="glass min-h-[320px] rounded-[20px] p-3">
            {!fields.length && <Empty>Add fields from the list on the left.</Empty>}
            <ol className="grid grid-cols-2 gap-2">
              {fields.map((f, i) => (
                <li
                  key={`${f.name}-${i}`}
                  draggable
                  onDragStart={(e: DragEvent) => {
                    setDrag(i)
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (drag !== null) move(drag, i)
                    setDrag(null)
                  }}
                  onDragEnd={() => setDrag(null)}
                  onClick={() => setSel(i)}
                  className={cn(
                    'group flex cursor-pointer items-start gap-2 rounded-[14px] bg-[var(--tint-1)] p-2.5 ring-1 ring-inset ring-[var(--hair)] transition-shadow',
                    f.width === 'half' ? 'col-span-2 sm:col-span-1' : 'col-span-2',
                    sel === i && 'ring-2 ring-[var(--sys-blue)]',
                    drag === i && 'opacity-50',
                  )}
                >
                  <GripVertical size={15} className="mt-0.5 shrink-0 cursor-grab text-muted" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold">
                      {f.label || <span className="text-muted">No label</span>}
                      {f.required && <span className="text-[var(--sys-red)]"> *</span>}
                    </p>
                    <p className="truncate text-[11.5px] text-muted">
                      {FIELD_LABEL[f.type]}
                      {hasOptions(f.type) ? ` · ${f.options.filter(Boolean).length} options` : ''}
                      {f.placeholder ? ` · “${f.placeholder}”` : ''} · {f.name}
                    </p>
                  </div>
                  <span className="flex shrink-0 gap-0.5 opacity-60 group-hover:opacity-100">
                    <IconBtn label={`Move ${f.label || f.name} up`} disabled={i === 0} onClick={() => move(i, i - 1)} icon={<ArrowUp size={13} />} />
                    <IconBtn label={`Move ${f.label || f.name} down`} disabled={i === fields.length - 1} onClick={() => move(i, i + 1)} icon={<ArrowDown size={13} />} />
                    <IconBtn label={`Remove ${f.label || f.name}`} onClick={() => remove(i)} icon={<Trash2 size={13} />} danger />
                  </span>
                </li>
              ))}
            </ol>
            {fields.length > 0 && (
              <div className="mt-3 flex">
                <span className="rounded-full bg-[var(--sys-blue)] px-4 py-2 text-[13px] font-semibold text-white">{form.settings.submitLabel || 'Send'}</span>
              </div>
            )}
          </div>

          <div className="glass h-fit rounded-[20px] p-3">
            {current && sel !== null ? (
              <FieldSettings key={sel} field={current} taken={fields.filter((_, j) => j !== sel).map((f) => f.name)} onChange={(patch) => patchField(sel, patch)} />
            ) : (
              <p className="p-1 text-[13px] text-muted">Click a field to change it.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="glass grid max-w-[640px] gap-3 rounded-[20px] p-4">
          <Field label="Submit button text">
            <Input value={form.settings.submitLabel} maxLength={60} onChange={(e) => setForm({ ...form, settings: { ...form.settings, submitLabel: e.target.value } })} />
          </Field>
          <Field label="Message after sending" hint="Shown in place of the form once it is sent.">
            <TextArea rows={3} value={form.settings.successMessage} maxLength={1000} onChange={(e) => setForm({ ...form, settings: { ...form.settings, successMessage: e.target.value } })} />
          </Field>
          <Field label="Email each entry to" hint="Email addresses, separated by commas (up to 10). Sent through the brand’s mail account (Settings → Mail accounts). Leave empty to only keep entries here.">
            <Input value={recipients} placeholder="sales@example.com, ops@example.com" onChange={(e) => setRecipients(e.target.value)} />
          </Field>
          <Switch checked={form.settings.createLead} onChange={(createLead) => setForm({ ...form, settings: { ...form.settings, createLead } })} label="Create a lead from each entry" hint="Entries also arrive in Leads, where you can quote the final price. Set what each field is under “Use this answer as”." />
          {form.settings.createLead && (
            <Field label="Lead source" hint="As in Leads → Lead Sources">
              <Input value={form.settings.leadSource} maxLength={40} onChange={(e) => setForm({ ...form, settings: { ...form.settings, leadSource: e.target.value } })} />
            </Field>
          )}
          <Switch checked={form.status === 'Published'} onChange={(v) => setForm({ ...form, status: v ? 'Published' : 'Draft' })} label="Published" hint="Only published forms show on the website. Save to apply." />
        </div>
      )}
    </Reveal>
  )
}

const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/
/** The addresses typed in the recipients box. Without `all`, only valid ones. */
function splitEmails(text: string, all = false) {
  const list = [...new Set(text.split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))]
  return all ? list : list.filter((e) => EMAIL.test(e))
}

function IconBtn({ label, icon, onClick, disabled, danger }: { label: string; icon: React.ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={cn('grid size-7 place-items-center rounded-full transition-colors hover:bg-[var(--tint-3)] disabled:opacity-30', danger && 'hover:text-[var(--sys-red)]')}
    >
      {icon}
    </button>
  )
}

function FieldSettings({ field: f, taken, onChange }: { field: FormField; taken: string[]; onChange: (patch: Partial<FormField>) => void }) {
  const [options, setOptions] = useState(f.options.join('\n'))
  const nameTaken = taken.includes(f.name)
  return (
    <div className="grid gap-3">
      <p className="text-[13px] font-semibold">{FIELD_LABEL[f.type]} field</p>
      <Field label={f.type === 'consent' ? 'Consent text' : f.type === 'heading' ? 'Heading' : 'Label'}>
        {f.type === 'consent' ? (
          <TextArea rows={3} value={f.label} maxLength={300} onChange={(e) => onChange({ label: e.target.value })} />
        ) : (
          <Input
            value={f.label}
            maxLength={300}
            onChange={(e) => onChange({ label: e.target.value })}
            onBlur={(e) => {
              // A field still on its starting key takes one from its label
              if (/^(text|email|phone|number|paragraph|dropdown|radio_buttons|checkboxes|date|source|field)(_\d+)?$/.test(f.name) && e.target.value.trim()) onChange({ name: uniqueName(e.target.value, taken) })
            }}
          />
        )}
      </Field>
      {!['hidden', 'consent', 'radio', 'checkboxes', 'date', 'time'].includes(f.type) && (
        <Field label={f.type === 'heading' ? 'Text under the heading' : f.type === 'select' || f.type === 'vehicle' ? 'Text before a choice' : 'Placeholder'} hint={f.type === 'heading' ? undefined : f.type === 'select' || f.type === 'vehicle' ? 'e.g. Choose a vehicle' : 'Grey example text inside the box'}>
          <Input value={f.placeholder} maxLength={200} onChange={(e) => onChange({ placeholder: e.target.value })} />
        </Field>
      )}
      {hasOptions(f.type) && (
        <Field label="Options" hint="One per line">
          <TextArea
            rows={5}
            value={options}
            onChange={(e) => {
              setOptions(e.target.value)
              onChange({ options: e.target.value.split('\n').map((o) => o.trim()).filter(Boolean) })
            }}
          />
        </Field>
      )}
      {f.type === 'hidden' && (
        <Field label="Value" hint="Sent with every entry, e.g. the campaign or page name">
          <Input value={f.defaultValue} maxLength={500} onChange={(e) => onChange({ defaultValue: e.target.value })} />
        </Field>
      )}
      {f.type !== 'heading' && (
        <Field label="Use this answer as" hint="In the lead, and for the website’s price estimate">
          <SelectInput value={f.role} onChange={(e) => onChange({ role: e.target.value })}>
            {FIELD_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </SelectInput>
        </Field>
      )}
      {f.type !== 'hidden' && f.type !== 'heading' && <Switch checked={f.required} onChange={(v) => onChange({ required: v })} label="Required" hint={f.type === 'consent' ? 'The box must be ticked to send' : undefined} />}
      {f.type !== 'hidden' && f.type !== 'consent' && f.type !== 'heading' && (
        <Field label="Width" group>
          <SelectInput value={f.width} onChange={(e) => onChange({ width: e.target.value === 'half' ? 'half' : 'full' })}>
            <option value="full">Full width</option>
            <option value="half">Half width (two side by side)</option>
          </SelectInput>
        </Field>
      )}
      <Field label="Key" error={nameTaken && 'Another field uses this key'} hint="The answer’s name in entries and the CSV export. Letters, numbers, _ and -.">
        <Input value={f.name} maxLength={40} className="font-mono text-[12.5px]" onChange={(e) => onChange({ name: e.target.value.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) })} />
      </Field>
    </div>
  )
}

// ── entries ──────────────────────────────────────────────────────────────

function Entries({ brand, form, onBack, onEdit }: { brand: Brand; form: CmsForm; onBack: () => void; onEdit: (f: CmsForm) => void }) {
  const { notify } = useAdmin()
  const [rows, setRows] = useState<FormSubmission[] | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<FormSubmission | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [del, setDel] = useState<string[] | null>(null)

  const load = useCallback(() => {
    listSubmissions(brand, form.id).then(
      (list) => {
        setRows(list)
        setError('')
      },
      (e: unknown) => setError(errorText(e, 'The entries couldn’t be loaded')),
    )
  }, [brand, form.id])
  useEffect(() => load(), [load])

  // Columns: the form's fields now, then any answer only older entries have
  const columns = useMemo(() => {
    const cols = form.fields.filter((f) => f.type !== 'heading').map((f) => ({ name: f.name, label: f.label || f.name }))
    for (const r of rows ?? []) for (const a of r.answers) if (!cols.some((c) => c.name === a.name)) cols.push({ name: a.name, label: a.label || a.name })
    return cols
  }, [form.fields, rows])
  const shown = columns.slice(0, 3)

  function read(r: FormSubmission) {
    setOpen(r)
    if (!r.read) {
      setRows((all) => (all ?? []).map((x) => (x.id === r.id ? { ...x, read: true } : x)))
      void markSubmissions(brand, form.id, [r.id], true).catch(() => undefined)
    }
  }

  function exportCsv() {
    const list = (rows ?? []).filter((r) => !picked.length || picked.includes(r.id))
    const head = ['Received', ...columns.map((c) => c.label), 'Page']
    const body = list.map((r) => [new Date(r.createdAt).toISOString(), ...columns.map((c) => answerText(r.answers.find((a) => a.name === c.name))), r.pageUrl])
    downloadCsv(`${form.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'form'}-entries.csv`, [head, ...body])
  }

  const all = rows ?? []
  const allPicked = all.length > 0 && picked.length === all.length

  return (
    <Reveal>
      <div className="mb-3 flex flex-wrap items-center gap-2 px-1">
        <Button variant="plain" className="h-9 px-2.5" aria-label="Back to forms" onClick={onBack}>
          <ArrowLeft size={15} />
        </Button>
        <div>
          <p className="text-[18px] font-semibold tracking-[-0.02em]">{form.name}: entries</p>
          <p className="text-[12px] text-muted">
            {all.length} {all.length === 1 ? 'entry' : 'entries'} · {all.filter((r) => !r.read).length} unread · {BRAND_LABEL[brand]}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="plain" className="h-9" onClick={() => onEdit(form)}>
            <Pencil size={14} /> Edit form
          </Button>
          {picked.length > 0 && (
            <>
              <Button variant="plain" className="h-9" onClick={() => void markSubmissions(brand, form.id, picked, false).then(load, (e: unknown) => notify(errorText(e, 'Couldn’t update'), 'error'))}>
                Mark unread
              </Button>
              <Button variant="danger" className="h-9" onClick={() => setDel(picked)}>
                <Trash2 size={14} /> Delete {picked.length}
              </Button>
            </>
          )}
          <Button className="h-9" disabled={!all.length} onClick={exportCsv}>
            <Download size={14} /> Export CSV{picked.length ? ` (${picked.length})` : ''}
          </Button>
        </div>
      </div>
      {error && <p className="mb-3 rounded-[14px] bg-[color-mix(in_srgb,var(--sys-red)_12%,transparent)] p-3 text-[12.5px] text-[var(--sys-red)]">{error}</p>}
      <div className="glass rounded-[24px] p-3">
        <Table
          minWidth={720}
          head={[
            <input key="all" type="checkbox" aria-label="Select all entries" checked={allPicked} onChange={(e) => setPicked(e.target.checked ? all.map((r) => r.id) : [])} />,
            'Received',
            ...shown.map((c) => c.label),
            '',
          ]}
          empty={rows && !rows.length ? <Empty>No entries yet. They appear here as soon as someone sends the form on the website.</Empty> : null}
        >
          {all.map((r) => (
            <tr key={r.id} className={cn('cursor-pointer', !r.read && 'font-semibold')} onClick={() => read(r)}>
              <td className="w-8" onClick={(e) => e.stopPropagation()}>
                <input type="checkbox" aria-label="Select entry" checked={picked.includes(r.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.id] : p.filter((x) => x !== r.id)))} />
              </td>
              <td className="whitespace-nowrap">
                {!r.read && <span className="mr-1.5 inline-block size-2 rounded-full bg-[var(--sys-blue)]" aria-label="Unread" />}
                {when(r.createdAt)}
              </td>
              {shown.map((c) => (
                <td key={c.name} className="max-w-[240px] truncate">
                  {answerText(r.answers.find((a) => a.name === c.name)) || <span className="text-muted">—</span>}
                </td>
              ))}
              <td className="w-10" onClick={(e) => e.stopPropagation()}>
                <IconBtn label="Delete entry" danger onClick={() => setDel([r.id])} icon={<Trash2 size={13} />} />
              </td>
            </tr>
          ))}
        </Table>
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} title="Entry" sub={open ? `${form.name} · ${when(open.createdAt)}` : undefined} width={520}
        footer={
          open ? (
            <Button variant="danger" onClick={() => setDel([open.id])}>
              <Trash2 size={14} /> Delete entry
            </Button>
          ) : undefined
        }
      >
        {open && (
          <div className="grid gap-3">
            <Rows rows={open.answers.map((a) => [a.label || a.name, <span key={a.name} className="whitespace-pre-wrap break-words text-left">{answerText(a) || '—'}</span>])} />
            <Rows rows={[['Page', open.pageUrl || '—'], ['Browser', <span key="ua" className="text-[11.5px] font-normal text-muted">{open.userAgent || '—'}</span>]]} />
          </div>
        )}
      </Sheet>
      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        title={del && del.length > 1 ? `Delete ${del.length} entries?` : 'Delete this entry?'}
        body="This can’t be undone."
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          if (!del) return
          void deleteSubmissions(brand, form.id, del).then(
            (res) => {
              notify(res.deleted === 1 ? 'Entry deleted' : `${res.deleted} entries deleted`)
              setPicked((p) => p.filter((x) => !del.includes(x)))
              if (open && del.includes(open.id)) setOpen(null)
              load()
            },
            (e: unknown) => notify(errorText(e, 'Couldn’t delete'), 'error'),
          )
        }}
      />
    </Reveal>
  )
}
