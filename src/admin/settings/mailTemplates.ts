import type { Val } from '../types'
import { settingId } from './brandConfig'

export const MAIL_TEMPLATE_FORM = 'mailTemplates'

export type MailUse =
  | 'otp-customer'
  | 'otp-operator'
  | 'otp-driver'
  | 'otp-staff-code'
  | 'otp-staff'
  | 'form'
  | 'contract'
  | 'booking-received'
  | 'booking-confirmed'
  | 'booking-assigned'
  | 'booking-cancelled'
  | 'booking-rescheduled'
  | 'booking-completed'
  | 'quotation'

export type MailTemplate = {
  id: string
  name: string
  use: MailUse
  /** For use "form": which forms. Empty = every form without a template of its own. */
  formIds: string[]
  /** Empty = the first mail account turned on. */
  accountId: string
  subject: string
  html: string
  enabled: boolean
}

type Token = [name: string, what: string]
export type UseInfo = { label: string; hint: string; tokens: Token[]; required: string[]; subject: string; title: string; body: string; box?: string; button?: string }

const PERSON: Token[] = [['name', 'Name, when known'], ['email', 'Email address']]
const CODE: Token[] = [['code', 'The 6-digit code'], ['minutes', 'Minutes the code works'], ...PERSON]
const BOOKING: Token[] = [['reference', 'Booking reference'], ['pickup', 'Pickup date and time'], ['service', 'Service'], ['vehicle', 'Vehicle class'], ['price', 'Price'], ['status', 'Booking status'], ['reason', 'Reason, if any'], ...PERSON]
const details = (rows: [string, string][]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:8px 0 16px">\n${rows.map(([k, v]) => `  <tr><td style="padding:8px 0;border-bottom:1px solid #e5e7eb;color:#6b7280;font-size:14px;width:40%">${k}</td><td style="padding:8px 0;border-bottom:1px solid #e5e7eb;color:#111827;font-size:14px">${v}</td></tr>`).join('\n')}\n</table>`
const TRIP = details([['Booking', '{{reference}}'], ['Pickup', '{{pickup}}'], ['Vehicle', '{{vehicle}}'], ['Price', '{{price}}']])
const WHO: Record<string, string> = { Operator: ' as an operator', Driver: ' as a driver', Staff: ' to the dashboard' }
const codeInfo = (who: string, hint: string): UseInfo => ({
  label: `${who} sign-in code`,
  hint,
  tokens: CODE,
  required: ['code'],
  subject: '{{code}} is your sign-in code',
  title: 'Your sign-in code',
  body: `<p>Use this code to sign in${WHO[who] ?? ''}:</p>`,
  box: '{{code}}',
})

export const USES: Record<MailUse, UseInfo> = {
  'otp-customer': codeInfo('Customer', 'Website sign-in and new customers'),
  'otp-operator': codeInfo('Operator', 'When the email belongs to an operator'),
  'otp-driver': codeInfo('Driver', 'When the email belongs to a driver'),
  'otp-staff-code': codeInfo('Staff', 'After the password on this dashboard, when the server has STAFF_LOGIN_CODE on'),
  'otp-staff': {
    label: 'Staff-only email on the website',
    hint: 'Only for the API’s own admin login, which can’t be a customer. Staff added here get a customer code',
    tokens: [['email', 'Email address']],
    required: [],
    subject: 'Your sign-in request',
    title: 'This is a staff email',
    body: '<p>Someone asked for a website sign-in code for {{email}}. It belongs to a staff account, so no code was sent.</p>\n<p>Please sign in on the staff dashboard with your password. To use the website as a customer, use a different email.</p>',
  },
  form: {
    label: 'Website form',
    hint: 'Sent to the form’s recipients on every entry',
    tokens: [['answers', 'All answers, as a table'], ['form', 'Form name'], ['page', 'Page it was sent from']],
    required: [],
    subject: 'New entry: {{form}}',
    title: 'New entry: {{form}}',
    body: '<p>Someone sent the form “{{form}}”:</p>\n{{answers}}\n<p style="font-size:13px;color:#6b7280">Page: {{page}}</p>',
  },
  contract: {
    label: 'Operator contract',
    hint: 'The link to read and sign a contract',
    tokens: [['link', 'The signing link'], ['document', 'Document name'], ['operator', 'Operator'], ['expires', 'Last day the link works'], ...PERSON],
    required: ['link'],
    subject: 'Please sign: {{document}}',
    title: 'Ready for you to sign',
    body: '<p>Hello {{name}},</p>\n<p>{{document}} is ready for you to read and sign. The link works until {{expires}}.</p>',
    button: 'Read and sign',
  },
  'booking-received': { label: 'Booking received', hint: 'To the customer', tokens: BOOKING, required: [], subject: 'We received your booking {{reference}}', title: 'We received your booking', body: `<p>Dear {{name}},</p>\n<p>Thank you. We will confirm your booking shortly.</p>\n${TRIP}` },
  'booking-confirmed': { label: 'Booking confirmed', hint: 'To the customer', tokens: BOOKING, required: [], subject: 'Booking {{reference}} confirmed', title: 'Your booking is confirmed', body: `<p>Dear {{name}},</p>\n${TRIP}` },
  'booking-assigned': { label: 'Driver assigned', hint: 'To the customer', tokens: BOOKING, required: [], subject: 'Your driver is assigned for {{reference}}', title: 'Your driver is assigned', body: `<p>Dear {{name}},</p>\n${TRIP}` },
  'booking-rescheduled': { label: 'Booking rescheduled', hint: 'To the customer, with the new date and time', tokens: BOOKING, required: [], subject: 'Booking {{reference}} has a new date or time', title: 'Your booking is rescheduled', body: `<p>Dear {{name}},</p>\n<p>Your booking has a new date or time.</p>\n${TRIP}` },
  'booking-cancelled': { label: 'Booking cancelled', hint: 'To the customer', tokens: BOOKING, required: [], subject: 'Booking {{reference}} cancelled', title: 'Your booking is cancelled', body: `<p>Dear {{name}},</p>\n<p>{{reason}}</p>\n${TRIP}` },
  'booking-completed': { label: 'Booking completed', hint: 'To the customer', tokens: BOOKING, required: [], subject: 'Thank you for riding with us ({{reference}})', title: 'Thank you for riding with us', body: `<p>Dear {{name}},</p>\n${TRIP}` },
  quotation: { label: 'Quotation', hint: 'To the customer', tokens: [['reference', 'Quotation reference'], ['total', 'Total'], ['email', 'Email address']], required: [], subject: 'Your quotation {{reference}}', title: 'Your quotation', body: '<p>Your quotation {{reference}} totals <strong>{{total}}</strong>.</p>\n<p>Reply to this email to accept.</p>' },
}

export const USE_GROUPS: { title: string; uses: MailUse[] }[] = [
  { title: 'Sign-in codes', uses: ['otp-customer', 'otp-operator', 'otp-driver', 'otp-staff-code', 'otp-staff'] },
  { title: 'Website forms', uses: ['form'] },
  { title: 'Operators', uses: ['contract'] },
  { title: 'Bookings and quotations', uses: ['booking-received', 'booking-confirmed', 'booking-assigned', 'booking-cancelled', 'booking-rescheduled', 'booking-completed', 'quotation'] },
]
/** Sent by the worker process, which has to be running. */
export const WORKER_USES = new Set<MailUse>(USE_GROUPS[3].uses)

/** A ready design, to start from. */
export function starterHtml(use: MailUse): string {
  const u = USES[use]
  const box = u.box ? `\n<p style="margin:20px 0;padding:16px;background:#f3f4f6;border-radius:12px;text-align:center;font-size:32px;font-weight:700;letter-spacing:8px;color:#111827">${u.box}</p>\n<p>It expires in {{minutes}} minutes and can be used once. Never share this code with anyone.</p>` : ''
  const button = u.button ? `\n<p style="margin:24px 0"><a href="{{link}}" style="display:inline-block;padding:13px 24px;background:#b8892b;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:600">${u.button}</a></p>` : ''
  const foot = use.startsWith('otp-') ? 'If this was not you, you can ignore this email.' : '{{brand}}'
  return `<!doctype html>
<html>
<body style="margin:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#374151">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="padding:20px 28px;background:#111827;color:#ffffff;font-size:18px;font-weight:700">{{brand}}</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6">
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#111827">${u.title}</h1>
${u.body}${box}${button}
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280">${foot}</td></tr>
</table>
</td></tr></table>
</body>
</html>`
}

export function newTemplate(use: MailUse): MailTemplate {
  return { id: settingId().padEnd(6, '0'), name: USES[use].label, use, formIds: [], accountId: '', subject: USES[use].subject, html: starterHtml(use), enabled: true }
}

const ROW_ID = /^[a-zA-Z0-9_-]{4,40}$/
export const MAX_HTML = 40_000
const MAX_TOTAL = 90_000

export function readTemplates(raw: Record<string, Val> | undefined): MailTemplate[] {
  let list: unknown = raw?.templates
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list)
    } catch {
      list = []
    }
  }
  if (!Array.isArray(list)) return []
  const out: MailTemplate[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const id = String(row.id ?? '')
    if (!ROW_ID.test(id) || out.some((t) => t.id === id) || typeof row.use !== 'string' || !Object.hasOwn(USES, row.use)) continue
    const use = row.use as MailUse
    out.push({
      id,
      name: String(row.name ?? '').slice(0, 60),
      use,
      formIds: use === 'form' && Array.isArray(row.formIds) ? row.formIds.map(String).slice(0, 50) : [],
      accountId: String(row.accountId ?? ''),
      subject: String(row.subject ?? '').slice(0, 200),
      html: String(row.html ?? '').slice(0, MAX_HTML),
      enabled: row.enabled === true,
    })
  }
  return out
}

export const templatesForm = (templates: MailTemplate[]): Record<string, Val> => ({ templates: JSON.stringify(templates) })

const TOKEN = /\{\{\s*([a-zA-Z][a-zA-Z0-9_-]{0,59})\s*\}\}/g
export const tokensOf = (text: string) => [...new Set([...text.matchAll(TOKEN)].map((m) => m[1]))]

/** What stops this template, or ''. */
export function templateProblem(t: MailTemplate): string {
  const name = t.name.trim()
  if (name.length < 2) return 'Name the template'
  if (!t.subject.trim()) return `Enter the subject of ${name}`
  if (!t.html.trim()) return `Enter the HTML of ${name}`
  const missing = USES[t.use].required.filter((k) => !tokensOf(t.html).includes(k))
  if (missing.length) return `${name} has to show {{${missing[0]}}}`
  return ''
}

/** Names in the template that nothing fills. Form templates can also use a form's own field names. */
export function unknownTokens(t: MailTemplate): string[] {
  const known = new Set(['brand', ...USES[t.use].tokens.map(([name]) => name)])
  return t.use === 'form' ? [] : tokensOf(t.subject + t.html).filter((name) => !known.has(name))
}

export function templatesIssue(templates: MailTemplate[]): string {
  if (templates.length > 30) return 'You can keep up to 30 email templates'
  for (const t of templates) {
    const problem = templateProblem(t)
    if (problem) return problem
  }
  const forms = new Set<string>()
  for (const t of templates.filter((x) => x.use === 'form' && x.enabled))
    for (const id of t.formIds.length ? t.formIds : ['all forms']) {
      if (forms.has(id)) return id === 'all forms' ? 'Only one template can be for all forms' : 'A form is on two templates: choose one'
      forms.add(id)
    }
  if (new TextEncoder().encode(JSON.stringify(templatesForm(templates))).length > MAX_TOTAL) return 'The templates are too large together (90 KB). Use image links instead of embedded images'
  return ''
}

const SAMPLE: Record<string, string> = {
  name: 'Alex Taylor', email: 'alex@example.com', code: '123456', minutes: '5', form: 'Contact us', page: 'https://www.example.com/contact',
  document: 'Operator agreement', operator: 'Sample Cars Ltd', link: 'https://www.example.com/sign', expires: 'Mon, 04 Jan 2027',
  reference: 'PT-1042', service: 'TRANSFER', vehicle: 'SALOON', pickup: 'Mon, 04 Jan 2027 09:30 GMT', price: '£84.00', total: '£84.00', status: 'CONFIRMED', reason: '',
}
const ANSWERS = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${[['Name', 'Alex Taylor'], ['Email', 'alex@example.com'], ['Message', 'Hello, I would like a quote.']].map(([k, v]) => `<tr><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#6b7280;width:38%">${k}</td><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#111827">${v}</td></tr>`).join('')}</table>`

const escapeHtml = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** With made-up values, for the preview. The API fills the real ones. */
export function preview(t: MailTemplate, brand: string): { subject: string; html: string } {
  const get = (name: string) => (name === 'brand' ? brand : (SAMPLE[name] ?? ''))
  return {
    subject: t.subject.replace(TOKEN, (_, name: string) => get(name)),
    html: t.html.replace(TOKEN, (_, name: string) => (name === 'answers' ? ANSWERS : escapeHtml(get(name)))),
  }
}
