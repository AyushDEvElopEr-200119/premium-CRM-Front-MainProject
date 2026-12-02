import { useEffect, useState } from 'react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import type { Val } from '../types'
import { Group, SaveBar } from '../ui'
import { isBrandForm } from '../cmsApi'
import { FieldRows, validate, type FieldDef } from './ResourcePage'

export type FormDef = { key: string; sections: { title: string; caption?: string; fields: FieldDef[] }[]; saved?: string }

/** Single settings form (Compliance Settings, Header & Footer, Master Settings…), laid out as grouped rows. */
export default function FormPage({ form }: { form: FormDef }) {
  const { data, actions, staff, session } = useAdmin()
  const stored = data.forms[form.key] ?? {}
  // A website settings form shows what is live: fetch the brand's current copy each time it opens
  const live = isBrandForm(form.key) && !!session?.apiId
  useEffect(() => {
    if (live) void actions.reloadContent()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per form opened
  }, [form.key, live])
  const [draft, setDraft] = useState<Record<string, Val>>(stored)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const all = form.sections.flatMap((s) => s.fields)
  // The saved values the draft started from. A brand's live settings can arrive after the page opens
  // (or change brand); until something is typed, the form follows them.
  const [base, setBase] = useState(() => JSON.stringify(stored))
  const storedKey = JSON.stringify(stored)
  if (storedKey !== base) {
    const was = JSON.parse(base) as Record<string, Val>
    if (!all.some((f) => draft[f.key] !== was[f.key])) setDraft(stored)
    setBase(storedKey)
  }
  const dirty = all.some((f) => draft[f.key] !== stored[f.key])

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault()
        const errs = validate(all, draft)
        setErrors(errs)
        if (!Object.keys(errs).length) actions.saveForm(form.key, { ...stored, ...draft }, form.saved)
      }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
        {form.sections.map((s, i) => (
          <Reveal key={s.title} delay={i * 0.04}>
            <Group title={s.title} footer={s.caption}>
              <FieldRows fields={s.fields} people={staff} draft={draft} setDraft={setDraft} errors={errors} />
            </Group>
          </Reveal>
        ))}
      </div>
      <SaveBar
        dirty={dirty}
        onDiscard={() => {
          setDraft(stored)
          setErrors({})
        }}
      />
    </form>
  )
}
