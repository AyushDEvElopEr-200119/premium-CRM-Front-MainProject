import { useEffect, useRef, useState } from 'react'
import { FileCode2, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { listForms, type CmsForm } from '../formsApi'
import type { Brand } from '../types'
import { Button, Confirm, Field, Group, Input, MultiSelect, RowIcon, SelectInput, Sheet, Switch, Toggle } from '../ui'
import type { SmtpAccount } from './brandConfig'
import { MAX_HTML, USES, USE_GROUPS, WORKER_USES, newTemplate, preview, starterHtml, templateProblem, unknownTokens, type MailTemplate } from './mailTemplates'

/** Which email each kind of sign-in, form, contract and booking sends. Without a template it is a plain text email. */
export function MailTemplatesPanel({ brand, brandName, accounts, templates, onChange, signedIn }: { brand: Brand; brandName: string; accounts: SmtpAccount[]; templates: MailTemplate[]; onChange: (next: MailTemplate[]) => string; signedIn: boolean }) {
  const [forms, setForms] = useState<CmsForm[]>([])
  const [formsError, setFormsError] = useState('')
  const [draft, setDraft] = useState<MailTemplate | null>(null)
  const [error, setError] = useState('')
  const [remove, setRemove] = useState<MailTemplate | null>(null)

  useEffect(() => {
    if (!signedIn) return
    let live = true
    listForms(brand)
      .then((rows) => live && setForms(rows))
      .catch(() => live && setFormsError('The forms could not be loaded, so a template can only be for all forms.'))
    return () => {
      live = false
    }
  }, [brand, signedIn])

  const formName = (id: string) => forms.find((f) => f.id === id)?.name ?? 'Deleted form'
  const scope = (t: MailTemplate) => (t.use !== 'form' ? '' : t.formIds.length ? t.formIds.map(formName).join(', ') : 'All forms')
  const accountName = (t: MailTemplate) => accounts.find((a) => a.id === t.accountId)?.name || 'first account turned on'
  const keep = (t: MailTemplate) => onChange(templates.some((x) => x.id === t.id) ? templates.map((x) => (x.id === t.id ? t : x)) : [...templates, t])

  return (
    <>
      {USE_GROUPS.map((group) => (
        <Group
          key={group.title}
          title={group.title === 'Sign-in codes' ? 'Email templates: sign-in codes' : group.title}
          footer={group.title === 'Sign-in codes' ? 'The account the email belongs to decides which one is sent.' : group.title === 'Website forms' ? formsError || 'Recipients are set on each form in WebCMS → Forms.' : WORKER_USES.has(group.uses[0]) ? 'Sent by the worker service on the server, which has to be running.' : undefined}
        >
          {group.uses.flatMap((use) => {
            const rows: (MailTemplate | null)[] = templates.filter((t) => t.use === use)
            if (!rows.length) rows.push(null)
            return rows.map((t) => (
              <div key={t?.id ?? use} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[var(--hair)] px-4 py-2.5 first:border-t-0">
                <RowIcon icon={FileCode2} color={t?.enabled ? 'var(--sys-blue)' : 'var(--sys-gray)'} />
                <span className="min-w-48 flex-1">
                  <span className="block text-[13.5px] font-medium">{use === 'form' && t ? `${USES[use].label}: ${scope(t)}` : USES[use].label}</span>
                  <span className="block text-[12px] text-muted">{t ? `${t.enabled ? `“${t.subject}”` : 'Template off: the standard text email is sent'} · ${accountName(t)}` : `Standard text email · ${USES[use].hint}`}</span>
                </span>
                {t ? (
                  <>
                    <Toggle checked={t.enabled} label={`Use the template for ${USES[use].label}`} onChange={(enabled) => setError(keep({ ...t, enabled }))} />
                    <Button variant="plain" className="h-8 px-3" onClick={() => setDraft(t)}><Pencil size={13} /> Edit</Button>
                    <button type="button" aria-label={`Remove ${t.name}`} onClick={() => setRemove(t)} className="grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
                      <Trash2 size={14} />
                    </button>
                  </>
                ) : (
                  <Button variant="plain" className="h-8 px-3" onClick={() => setDraft(newTemplate(use))}><Plus size={13} /> Add template</Button>
                )}
              </div>
            ))
          })}
          {group.uses[0] === 'form' && templates.some((t) => t.use === 'form') && (
            <div className="border-t border-[var(--hair)] px-4 py-3">
              <Button variant="plain" onClick={() => setDraft(newTemplate('form'))}><Plus size={15} /> Add another form template</Button>
            </div>
          )}
        </Group>
      ))}
      {error && <p role="alert" className="px-4 text-[12.5px] text-[var(--sys-red)]">{error}</p>}
      {draft && (
        <TemplateSheet
          key={draft.id}
          template={draft}
          brandName={brandName}
          accounts={accounts}
          forms={forms}
          onClose={() => setDraft(null)}
          onSave={(t) => {
            const problem = keep(t)
            if (!problem) {
              setDraft(null)
              setError('')
            }
            return problem
          }}
        />
      )}
      <Confirm open={!!remove} onClose={() => setRemove(null)} title="Remove this template?" body="That email goes back to the standard text." confirmLabel="Remove" danger onConfirm={() => remove && setError(onChange(templates.filter((t) => t.id !== remove.id)))} />
    </>
  )
}

function TemplateSheet({ template, brandName, accounts, forms, onClose, onSave }: { template: MailTemplate; brandName: string; accounts: SmtpAccount[]; forms: CmsForm[]; onClose: () => void; onSave: (t: MailTemplate) => string }) {
  const [t, setT] = useState(template)
  const [error, setError] = useState('')
  const [leave, setLeave] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const set = (part: Partial<MailTemplate>) => {
    setT((old) => ({ ...old, ...part }))
    setError('')
  }
  const info = USES[t.use]
  const picked = forms.filter((f) => t.formIds.includes(f.id))
  const fieldTokens = t.use === 'form' ? [...new Map(picked.flatMap((f) => f.fields.filter((x) => x.type !== 'heading').map((x) => [x.name, x.label || x.name] as [string, string])))] : []
  const tokens: [string, string][] = [...info.tokens, ['brand', 'From name of the mail account'], ...fieldTokens.filter(([name]) => !info.tokens.some(([k]) => k === name))]
  const unknown = unknownTokens(t)
  const shown = preview(t, accounts.find((a) => a.id === t.accountId)?.fromName || accounts.find((a) => a.enabled)?.fromName || brandName)
  const changed = JSON.stringify(t) !== JSON.stringify(template)

  function insert(name: string) {
    const el = box.current
    const at = el ? el.selectionStart : t.html.length
    const end = el ? el.selectionEnd : at
    const text = `{{${name}}}`
    set({ html: (t.html.slice(0, at) + text + t.html.slice(end)).slice(0, MAX_HTML) })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(at + text.length, at + text.length)
    })
  }

  return (
    <>
      <Sheet
        open
        onClose={() => (leave ? undefined : changed ? setLeave(true) : onClose())}
        title={info.label}
        sub={info.hint}
        width={1180}
        onSubmit={() => {
          setError(templateProblem(t) || onSave(t))
        }}
        footer={
          <>
            <span role="status" className={error ? 'self-center text-[12.5px] text-[var(--sys-red)]' : 'self-center text-[12.5px] text-muted'}>{error || 'Saved at once. Emails use it within about 10 seconds.'}</span>
            <Button variant="plain" className="ml-auto" onClick={() => (changed ? setLeave(true) : onClose())}>Cancel</Button>
            <Button type="submit">Save template</Button>
          </>
        }
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Template name"><Input value={t.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></Field>
              <Field label="Send with">
                <SelectInput value={accounts.some((a) => a.id === t.accountId) ? t.accountId : ''} onChange={(e) => set({ accountId: e.target.value })}>
                  <option value="">First account turned on</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name || a.host || 'Mail account'}{a.enabled ? '' : ' (off)'}</option>)}
                </SelectInput>
              </Field>
            </div>
            {t.use === 'form' && (
              <Field group label="Forms" hint="Empty = every form without a template of its own">
                <MultiSelect label="Forms" placeholder="All forms" options={forms.map((f) => ({ id: f.id, label: f.name }))} value={t.formIds} onChange={(formIds) => set({ formIds })} />
              </Field>
            )}
            <Field label="Subject"><Input value={t.subject} maxLength={200} onChange={(e) => set({ subject: e.target.value })} /></Field>
            <Field label="HTML body" hint={`${t.html.length.toLocaleString('en-GB')} of ${MAX_HTML.toLocaleString('en-GB')} characters. Scripts and forms are removed when it is sent.`}>
              <textarea ref={box} value={t.html} maxLength={MAX_HTML} spellCheck={false} onChange={(e) => set({ html: e.target.value })} className="h-[46vh] min-h-64 w-full resize-y rounded-[12px] bg-[var(--tint-1)] px-3 py-2.5 font-mono text-[12px] leading-relaxed text-ink outline-none ring-1 ring-inset ring-[var(--hair)] focus:ring-2 focus:ring-[var(--sys-blue)]" />
            </Field>
            <div>
              <p className="text-[12.5px] font-medium text-ink/80">Insert a value</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {tokens.map(([name, what]) => (
                  <button key={name} type="button" title={what} onClick={() => insert(name)} className="rounded-full bg-[var(--tint-2)] px-2.5 py-1 font-mono text-[11.5px] hover:bg-[var(--tint-3)]">
                    {`{{${name}}}`}{info.required.includes(name) ? ' *' : ''}
                  </button>
                ))}
              </div>
              {info.required.length > 0 && <p className="mt-1.5 text-[11.5px] text-muted">* The email has to show this.</p>}
              {unknown.length > 0 && <p className="mt-1.5 text-[11.5px] text-[var(--sys-orange)]">Nothing fills {unknown.map((name) => `{{${name}}}`).join(', ')}: it will be empty.</p>}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Switch checked={t.enabled} onChange={(enabled) => set({ enabled })} label="Use this template" />
              <Button variant="plain" onClick={() => set({ html: starterHtml(t.use), subject: info.subject })}><RotateCcw size={14} /> Start again from the ready design</Button>
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-ink/80">Preview, with made-up values</p>
            <p className="mt-1.5 truncate rounded-t-[12px] bg-[var(--tint-2)] px-3 py-2 text-[13px] font-semibold">{shown.subject || 'No subject'}</p>
            {/* No scripts, no forms, no access to this page */}
            <iframe title="Email preview" sandbox="" referrerPolicy="no-referrer" srcDoc={shown.html} className="h-[68vh] min-h-96 w-full rounded-b-[12px] bg-white ring-1 ring-[var(--hair)]" />
          </div>
        </div>
      </Sheet>
      <Confirm open={leave} onClose={() => setLeave(false)} title="Leave without keeping the changes?" body="What you changed in this template is lost." confirmLabel="Leave" danger onConfirm={onClose} />
    </>
  )
}
