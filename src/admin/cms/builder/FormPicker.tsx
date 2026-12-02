import { useContext } from 'react'
import { Field, SelectInput } from '../../ui'
import { BuilderForms } from './builderForms'

/** Choose one of the brand's forms for the Form section. Drafts can be picked but don't show on the website. */
export function FormPicker({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (id: string) => void }) {
  const forms = useContext(BuilderForms)
  const picked = forms?.find((f) => f.id === value)
  const note = !forms
    ? 'Loading the forms…'
    : !forms.length
      ? 'This brand has no forms yet. Create one in WebCMS → Forms.'
      : value && !picked
        ? 'That form was deleted. Pick another one.'
        : picked?.status === 'Draft'
          ? 'This form is a draft: publish it in WebCMS → Forms to show it on the website.'
          : hint
  return (
    <Field label={label} hint={note} group>
      <SelectInput aria-label={label} value={value} disabled={!forms} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose a form…</option>
        {(forms ?? []).map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
            {f.status === 'Draft' ? ' (draft)' : ''}
          </option>
        ))}
        {value && forms && !picked && <option value={value}>Deleted form</option>}
      </SelectInput>
    </Field>
  )
}
