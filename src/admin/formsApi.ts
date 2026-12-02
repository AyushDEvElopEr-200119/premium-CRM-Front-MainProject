import { apiSend } from './authApi'
import { BRAND_TIER } from './cmsApi'
import type { Brand } from './types'

// WebCMS → Forms. Each brand's forms and their entries live in its own CMS database on the Premium API.

export const FIELD_TYPES = ['text', 'email', 'phone', 'number', 'textarea', 'select', 'radio', 'checkboxes', 'date', 'time', 'place', 'vehicle', 'hidden', 'consent', 'heading', 'code'] as const
export type FieldType = (typeof FIELD_TYPES)[number]

export const FIELD_LABEL: Record<FieldType, string> = {
  text: 'Text',
  email: 'Email',
  phone: 'Phone',
  number: 'Number',
  textarea: 'Paragraph',
  select: 'Dropdown',
  radio: 'Radio buttons',
  checkboxes: 'Checkboxes',
  date: 'Date',
  time: 'Time',
  place: 'Place search',
  vehicle: 'Vehicle (from the fleet)',
  hidden: 'Hidden',
  consent: 'Consent checkbox',
  heading: 'Section heading',
  code: 'Verification code (emailed)',
}

/** What an answer is used as: in the lead made from an entry, and in the website's price estimate. */
export const FIELD_ROLES: { value: string; label: string }[] = [
  { value: '', label: 'Nothing special' },
  { value: 'name', label: 'Full name' },
  { value: 'firstName', label: 'First name' },
  { value: 'lastName', label: 'Last name' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'company', label: 'Company' },
  { value: 'pickup', label: 'Pickup place' },
  { value: 'dropoff', label: 'Drop-off place' },
  { value: 'date', label: 'Pickup date' },
  { value: 'time', label: 'Pickup time' },
  { value: 'passengers', label: 'Passengers' },
  { value: 'vehicle', label: 'Vehicle' },
  { value: 'service', label: 'Service' },
  { value: 'message', label: 'Message' },
  { value: 'estimate', label: 'Estimate shown (hidden field)' },
]

export const hasOptions = (t: FieldType) => t === 'select' || t === 'radio' || t === 'checkboxes'

export type FormField = {
  name: string
  type: FieldType
  label: string
  placeholder: string
  required: boolean
  options: string[]
  width: 'full' | 'half'
  defaultValue: string
  /** One of FIELD_ROLES. */
  role: string
}

export type FormSettings = { submitLabel: string; successMessage: string; recipients: string[]; /** Each entry also becomes a lead. */ createLead: boolean; leadSource: string }

export type CmsForm = {
  id: string
  name: string
  status: 'Draft' | 'Published'
  fields: FormField[]
  settings: FormSettings
  updatedBy: string | null
  createdAt: string
  updatedAt: string
  submissions?: number
  unread?: number
  lastSubmissionAt?: string | null
}

export type FormAnswer = { name: string; label: string; type: FieldType; value: string | number | boolean | string[] }
export type FormSubmission = { id: string; formId: string; answers: FormAnswer[]; pageUrl: string; userAgent: string; read: boolean; createdAt: string }

export type FormInput = Partial<Pick<CmsForm, 'name' | 'status' | 'fields' | 'settings'>>

const base = (brand: Brand) => `/api/v1/cms/${BRAND_TIER[brand]}/forms`
const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })

export const listForms = (brand: Brand) => apiSend<CmsForm[]>(base(brand))
export const getForm = (brand: Brand, id: string) => apiSend<CmsForm>(`${base(brand)}/${id}`)
export const createForm = (brand: Brand, body: FormInput) => apiSend<CmsForm>(base(brand), json('POST', body))
export const saveForm = (brand: Brand, id: string, body: FormInput) => apiSend<CmsForm>(`${base(brand)}/${id}`, json('PUT', body))
export const duplicateForm = (brand: Brand, id: string) => apiSend<CmsForm>(`${base(brand)}/${id}/duplicate`, json('POST', {}))
export const deleteForm = (brand: Brand, id: string) => apiSend<{ deleted: boolean }>(`${base(brand)}/${id}`, { method: 'DELETE' })

export const listSubmissions = (brand: Brand, id: string) => apiSend<FormSubmission[]>(`${base(brand)}/${id}/submissions`)
export const markSubmissions = (brand: Brand, id: string, ids: string[], read: boolean) => apiSend<{ updated: number }>(`${base(brand)}/${id}/submissions`, json('PATCH', { ids, read }))
export const deleteSubmissions = (brand: Brand, id: string, ids: string[]) => apiSend<{ deleted: number }>(`${base(brand)}/${id}/submissions/delete`, json('POST', { ids }))

/** An answer as plain text, for the list and the CSV export. */
export function answerText(a: FormAnswer | undefined): string {
  if (!a) return ''
  if (Array.isArray(a.value)) return a.value.join(', ')
  if (typeof a.value === 'boolean') return a.value ? 'Yes' : 'No'
  return String(a.value ?? '')
}

/** A field key from its label: `Your e-mail` → `your_e_mail`. The server makes keys unique. */
export function slugName(label: string): string {
  const base = label.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32)
  return /^[a-z]/.test(base) ? base : base ? `field_${base}` : 'field'
}

/** A key from the label that no other field of the form uses. */
export function uniqueName(label: string, taken: string[]): string {
  const root = slugName(label)
  let name = root
  for (let n = 2; taken.includes(name); n++) name = `${root}_${n}`
  return name
}

export function newField(type: FieldType, taken: string[]): FormField {
  const label = type === 'consent' ? 'I agree to the privacy policy' : type === 'hidden' ? 'Source' : FIELD_LABEL[type]
  return {
    name: uniqueName(type === 'consent' ? 'consent' : label, taken),
    type,
    label,
    placeholder: '',
    required: type === 'email' || type === 'consent',
    options: hasOptions(type) ? ['Option 1', 'Option 2'] : [],
    width: 'full',
    defaultValue: '',
    role: type === 'email' || type === 'phone' || type === 'vehicle' ? type : '',
  }
}

/** A new form starts as a simple contact form. */
export function starterFields(): FormField[] {
  const make = (type: FieldType, label: string, width: 'full' | 'half', required: boolean): FormField => ({ ...newField(type, []), name: slugName(label), label, width, required })
  return [make('text', 'Name', 'half', true), make('email', 'Email', 'half', true), make('phone', 'Phone', 'full', false), make('textarea', 'Message', 'full', true)]
}
