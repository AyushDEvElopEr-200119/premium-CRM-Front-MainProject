import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  Archive,
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  ClipboardList,
  Clock,
  Copy,
  CircleAlert,
  FileText,
  Flame,
  History,
  ListChecks,
  Mail,
  MessageCircle,
  Paperclip,
  Phone,
  Receipt,
  Sparkles,
  StickyNote,
  Trash2,
  Upload,
  UserRound,
  Video,
} from 'lucide-react'
import { cn } from '../../components/ui'
import { leadFields } from '../resources'
import { classNames } from '../records'
import { confirmAssist, dismissAssist, leadAssist, type Assist } from '../commercialApi'
import { useAdmin } from '../store'
import type { Rec, Val } from '../types'
import { validate } from '../engine/ResourcePage'
import {
  ownerChoices,
  staffNames,
  LEAD_FEEDBACK,
  LEAD_STAGES,
  leadFeedbackColor,
  conversionIssue,
  duplicateLead,
  leadJourneyErrors,
  leadNow,
  leadScore,
  leadSettings,
  leadSla,
  leadStageColor,
  leadStops,
  leadTimeline,
  leadWorkStatus,
  lostIssue,
  normalizeLeadJourney,
  OPPORTUNITY_STAGES,
} from '../leads'
import { LostReasonDialog } from './LostReasonDialog'
import { LeadForm } from './LeadForm'
import { LeadAttribution } from '../marketing/LeadAttribution'
import { brandError } from '../brandChoice'
import { openQuoteWizard } from './QuoteWizardPage'
import { LeadConnectSheet, type Channel } from './LeadConnect'
import { LoggedEmail, MailComposer, mailHtml, mailPlain, type MailComposerHandle, type MailFile } from './MailComposer'
import { Button, Chip, Confirm, Field, Initials, Input, SelectInput, Sheet, Switch, Tabs, TextArea, fmtDate, fmtTime, money } from '../ui'

type Tab = 'notes' | 'followups' | 'tasks' | 'files' | 'calls' | 'emails' | 'whatsapp' | 'meetings' | 'forms' | 'quotes' | 'complaints' | 'history' | 'duplicates'
const FOLLOW_TYPES = ['Call', 'WhatsApp', 'Email', 'Meeting'] as const
type Ask = { title: string; body: string; confirm: string; danger?: boolean; run: () => void }

const PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'] as const
const WORK = ['New', 'Working', 'Waiting', 'Done'] as const
const selectClass = 'h-9 w-full cursor-pointer appearance-none rounded-[11px] bg-[var(--tint-2)] px-3 text-[13px] text-ink outline-none ring-1 ring-transparent focus:bg-[var(--raised)] focus:ring-[var(--sys-blue)]'

function when(value: string) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return `${fmtDate(value)} ${fmtTime(value)}`
}

function plusDays(days: number) {
  const d = new Date(Date.now() + Math.max(0, days) * 86_400_000)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

function sameContact(a: Rec, b: Rec, match: string) {
  const email = String(a.email ?? '').trim().toLowerCase()
  const phone = String(a.phone ?? '').replace(/\s/g, '')
  const sameEmail = !!email && email === String(b.email ?? '').trim().toLowerCase()
  const samePhone = !!phone && phone === String(b.phone ?? '').replace(/\s/g, '')
  if (match === 'Email') return sameEmail
  if (match === 'Phone') return samePhone
  return sameEmail || samePhone
}

/** The lead’s own page: contact, plan, quote and the record of what happened. */
export function LeadDeskPage({ id, go }: { id: number; go: (page: string) => void }) {
  const { data, actions, session, notify, staff } = useAdmin()
  const lead = (data.records.leads ?? []).find((row) => row.id === id)
  const [tab, setTab] = useState<Tab>('notes')
  const [losing, setLosing] = useState(false)
  const [connect, setConnect] = useState<Channel | null>(null)
  const [brief, setBrief] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Record<string, Val>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [ask, setAsk] = useState<Ask | null>(null)
  const [note, setNote] = useState('')
  const [taskTitle, setTaskTitle] = useState('')
  const [taskAt, setTaskAt] = useState('')
  const [taskPriority, setTaskPriority] = useState('Normal')
  const [taskAssignee, setTaskAssignee] = useState('')
  const [callDirection, setCallDirection] = useState('outbound')
  const [callOutcome, setCallOutcome] = useState('completed')
  const [callSeconds, setCallSeconds] = useState('')
  const [callNotes, setCallNotes] = useState('')
  const [mailTo, setMailTo] = useState<string | null>(null)
  const [mailCc, setMailCc] = useState('')
  const [mailBcc, setMailBcc] = useState('')
  const [mailSubject, setMailSubject] = useState('')
  const [mailBody, setMailBody] = useState('')
  const [mailFiles, setMailFiles] = useState<MailFile[]>([])
  const [mailNonce, setMailNonce] = useState(0)
  const mailRef = useRef<MailComposerHandle>(null)
  const [meetTitle, setMeetTitle] = useState('')
  const [meetAt, setMeetAt] = useState('')
  const [meetKind, setMeetKind] = useState('Google Meet')
  const [meetUrl, setMeetUrl] = useState('')
  const [formTitle, setFormTitle] = useState('')
  const [formNote, setFormNote] = useState('')
  const [scheduling, setScheduling] = useState(false)
  const [fuType, setFuType] = useState('Call')
  const [fuAt, setFuAt] = useState('')
  const [fuWho, setFuWho] = useState('')
  const [fuNotes, setFuNotes] = useState('')
  const [fuRemind, setFuRemind] = useState(true)
  const [fuAuto, setFuAuto] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setMailTo(null)
    setMailCc('')
    setMailBcc('')
    setMailSubject('')
    setMailBody('')
    setMailFiles([])
    setMailNonce((current) => current + 1)
  }, [lead?.id])

  if (!lead) {
    return (
      <div className="glass mx-auto max-w-lg rounded-[22px] px-6 py-12 text-center">
        <p className="text-[17px] font-semibold tracking-[-0.02em]">This lead is no longer on the desk</p>
        <Button className="mt-4" onClick={() => go('leads/all')}>All leads</Button>
      </div>
    )
  }

  const agent = session?.name || 'Unassigned'
  const owners = ownerChoices(staff, String(lead.owner ?? ''))
  const people = staffNames(staff)
  const rules = leadSettings(data.forms)
  const stage = String(lead.stage || 'New')
  const work = leadWorkStatus(lead)
  const priority = PRIORITIES.includes(String(lead.priority) as (typeof PRIORITIES)[number]) ? String(lead.priority) : 'Normal'
  const score = leadScore(lead)
  const sla = leadSla(lead, rules)
  const records = (data.records.leadRecords ?? []).filter((row) => row.leadRef === lead.ref)
  const activities = (data.records.leadActivities ?? []).filter((row) => row.leadRef === lead.ref || row.lead === lead.name)
  const events = (data.records.leadEvents ?? []).filter((row) => row.leadRef === lead.ref)
  const quotes = (data.records.quotations ?? []).filter((row) => {
    const email = String(lead.email ?? '').trim().toLowerCase()
    return (!!email && String(row.email ?? '').trim().toLowerCase() === email) || String(row.notes ?? '').includes(String(lead.ref))
  })
  const of = (kind: string) => records.filter((row) => row.kind === kind)
  const unmatched = (type: string, saved: Rec[]) =>
    activities
      .filter((row) => {
        if (String(row.type) !== type) return false
        if (row.outcome === 'Planned' && String(row.summary ?? '').startsWith('Follow-up')) return false
        const summary = String(row.summary ?? '')
        return !saved.some((item) => {
          const body = String(item.body ?? '')
          const title = String(item.title ?? '')
          return (!!body && summary.includes(body)) || (!!title && summary.includes(title))
        })
      })
      .map((row) => ({ id: row.id, leadRef: row.leadRef, kind: type.toLowerCase(), title: String(row.outcome || row.type || ''), body: String(row.summary ?? ''), status: String(row.type ?? ''), assignee: String(row.by ?? ''), at: '', by: row.by, createdAt: row.at, rowKey: `activity-${row.id}`, activity: true }) as Rec)
  const notes = [...of('note'), ...unmatched('Note', of('note'))]
  const calls = [...of('call'), ...unmatched('Call', of('call'))]
  const emails = [...of('email'), ...unmatched('Email', of('email'))]
  const whatsappSaved = of('whatsapp')
  const messages = [...whatsappSaved, ...unmatched('WhatsApp', whatsappSaved), ...unmatched('SMS', whatsappSaved)]
  const meetings = [...of('meeting'), ...unmatched('Meeting', of('meeting'))]
  const tasks = [...of('task'), ...unmatched('Task', of('task'))]
  const documents = records.filter((row) => row.kind === 'quotation' || row.kind === 'invoice')
  const complaints = of('complaint')
  const latest = [...activities.map((row) => String(row.at ?? '')), ...events.map((row) => String(row.at ?? '')), ...records.map((row) => String(row.createdAt || row.at || ''))]
    .filter(Boolean)
    .sort()
    .at(-1)
  const pairs = (data.records.leads ?? []).filter((row) => row.id !== lead.id && sameContact(lead, row, rules.duplicateMatch))
  const history = [
    ...leadTimeline(lead, data.records.leadActivities ?? [], data.records.leadEvents ?? []),
    ...records.filter((row) => {
      const type = { call: 'Call', email: 'Email', whatsapp: 'WhatsApp', note: 'Note', task: 'Task', meeting: 'Meeting' }[String(row.kind)]
      if (!type) return true
      return !activities.some((item) => item.type === type && item.at === row.createdAt)
    }).map((row) => ({
      at: String(row.createdAt || row.at || ''),
      title: kindLabel(String(row.kind)),
      detail: [row.title, row.body].filter(Boolean).join(' — '),
      color: 'var(--sys-indigo)',
    })),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at)))

  function patch(extra: Partial<Rec>, message = '') {
    actions.saveRecord('leads', { ...lead, ...extra } as Rec, message)
  }

  function log(title: string, detail = '', nextStage = stage) {
    actions.saveRecord('leadEvents', { id: 0, leadRef: lead!.ref, at: leadNow(), title, detail: detail.slice(0, 180), stage: nextStage }, '')
  }

  function addRecord(kind: string, extra: Partial<Rec>, message: string) {
    actions.saveRecord('leadRecords', {
      id: 0,
      leadRef: String(lead!.ref),
      kind,
      title: '',
      body: '',
      status: '',
      priority: '',
      assignee: '',
      at: '',
      by: agent,
      createdAt: leadNow(),
      fileName: '',
      fileMime: '',
      fileSize: 0,
      fileData: '',
      ...extra,
    }, message)
    log(kindLabel(kind), String(extra.title || extra.body || ''))
  }

  function touch(type: string, summary: string, outcome: string) {
    actions.saveRecord('leadActivities', { id: 0, lead: lead!.name, leadRef: lead!.ref, type, summary, outcome, by: agent, at: leadNow() }, '')
    if (lead!.stage === 'New') patch({ stage: 'Contacted' })
  }

  function setStage(next: string) {
    if (next === stage) return
    if (next === 'Lost' && rules.lostReason && !String(lead?.lostReason ?? '').trim()) {
      setLosing(true)
      return
    }
    if (next === 'Lost') {
      const issue = lostIssue({ ...lead, stage: next }, rules)
      if (issue) return notify(issue)
    }
    patch({ stage: next }, `${lead!.name} moved to ${next}`)
    log(`Moved to ${next}`, next === 'Lost' ? String(lead?.lostReason ?? '') : '', next)
  }

  function openQuote(kind: 'Quotation' | 'Proposal') {
    addRecord('quotation', { title: kind, status: 'Started', body: String(lead!.ref) }, `${kind} started`)
    openQuoteWizard({
      leadId: lead!.id,
      leadRef: String(lead!.ref),
      brand: String(lead!.brand ?? '') || undefined,
      name: String(lead!.name ?? ''),
      email: String(lead!.email ?? ''),
      phone: String(lead!.phone ?? ''),
      company: String(lead!.company ?? ''),
      pickupText: String(lead!.pickup ?? ''),
      dropoffText: String(lead!.dropoff ?? ''),
      pickupAt: String(lead!.pickupAt ?? ''),
      vehicle: String(lead!.vehicle ?? 'saloon'),
      // A website request keeps its passengers in the notes ("Passengers: 2 Passengers")
      passengers: Number(lead!.passengers) || Number(/^Passengers: (d{1,2})/m.exec(String(lead!.notes ?? ''))?.[1]) || 1,
    })
  }

  function convert() {
    if (stage === 'Won' || stage === 'Lost') return notify('This lead is already closed.')
    const issue = conversionIssue(lead!, rules, data.records.quotations ?? [])
    if (issue) return notify(issue)
    const ref = actions.convertToBooking({
      name: String(lead!.name),
      email: String(lead!.email),
      phone: String(lead!.phone ?? ''),
      pickup: String(lead!.pickup || 'To be confirmed'),
      dropoff: String(lead!.dropoff || 'To be confirmed'),
      pickupAt: String(lead!.pickupAt || leadNow()),
      classId: String(lead!.vehicle || 'saloon'),
      fare: Number(lead!.value) || 0,
      passengers: Number(lead!.passengers) || 1,
      notes: String(lead!.notes ?? ''),
    }, { fromLead: true })
    patch({ stage: 'Won', status: 'Done', convertedRef: ref })
    log('Converted to booking', ref, 'Won')
  }

  function complaint() {
    const ref = `CMP-${String(Date.now()).slice(-6)}`
    const details = `Opened from ${lead!.ref}. ${String(lead!.notes ?? '')}`.trim()
    actions.saveRecord('complaints', {
      id: 0,
      ref,
      customer: String(lead!.name),
      booking: String(lead!.convertedRef || lead!.ref),
      category: 'Other',
      priority: 'Medium',
      assignedTo: String(lead!.owner || agent),
      status: 'Open',
      details,
      resolution: '',
      receivedAt: leadNow(),
    }, '')
    addRecord('complaint', { title: ref, body: details, status: 'Open', priority: 'Medium', assignee: String(lead!.owner || agent) }, 'Complaint opened')
    setTab('complaints')
  }

  function openSchedule() {
    setFuType('Call')
    setFuAt(plusDays(rules.followUpDays || 2))
    setFuWho('')
    setFuNotes('')
    setFuRemind(true)
    setFuAuto(false)
    setScheduling(true)
    setTab('followups')
  }

  function scheduleFollowUp(e: FormEvent) {
    e.preventDefault()
    if (!fuAt) return notify('Choose when to follow up.')
    addRecord('followup', { title: fuType, body: fuNotes.trim(), at: fuAt, assignee: fuWho, status: 'Scheduled', remindCustomer: fuRemind, automate: fuAuto }, 'Follow-up scheduled')
    actions.saveRecord('leadActivities', { id: 0, lead: lead!.name, leadRef: lead!.ref, type: fuType, summary: `Follow-up ${fuType.toLowerCase()} on ${when(fuAt)}${fuNotes.trim() ? ` — ${fuNotes.trim()}` : ''}`, outcome: 'Planned', by: agent, at: leadNow() }, '')
    setScheduling(false)
    setTab('followups')
  }

  function logEmail() {
    const snap = mailRef.current?.snapshot()
    const to = (snap?.to || (mailTo ?? String(lead!.email ?? ''))).trim()
    const cc = (snap?.cc ?? mailCc).trim()
    const bcc = (snap?.bcc ?? mailBcc).trim()
    const subject = mailSubject.trim()
    const html = snap?.body ?? mailHtml(mailBody)
    const plain = mailPlain(html)
    if (!to) return notify('Add who the email went to.')
    if (to.length > 120) return notify('Keep To under 120 characters. Put other people on Cc.')
    if (cc.length > 500 || bcc.length > 500) return notify('That Cc or Bcc list is too long.')
    if (!subject || !plain) return
    if (subject.length > 200) return notify('Keep the subject under 200 characters.')
    if (html.length > 20_000) return notify('That email is too long to keep on the lead.')
    const attachments = mailFiles.length ? JSON.stringify(mailFiles) : ''
    if (attachments.length > 1_600_000) return notify('Attachments are too large to keep with the lead. Use files under 1 MB.')
    const copies = [cc && `Cc ${cc}`, bcc && `Bcc ${bcc}`].filter(Boolean).join(' · ')
    addRecord('email', {
      title: subject,
      body: html,
      assignee: to,
      cc,
      bcc,
      attachments,
      fileName: mailFiles.length === 1 ? mailFiles[0].name : '',
      fileMime: mailFiles.length === 1 ? mailFiles[0].mime : '',
      fileSize: mailFiles.reduce((sum, file) => sum + file.size, 0),
      fileData: '',
    }, 'Email logged')
    touch('Email', `${subject}${copies ? ` · ${copies}` : ''} — ${plain}`.slice(0, 2000), 'Done')
    setMailTo(null)
    setMailCc('')
    setMailBcc('')
    setMailSubject('')
    setMailBody('')
    setMailFiles([])
    setMailNonce((current) => current + 1)
  }

  function onFile(file: File | undefined) {
    if (!file) return
    if (file.size > 900_000) return notify('Use a file under 1 MB.')
    const reader = new FileReader()
    reader.onload = () => {
      const fileData = String(reader.result ?? '')
      if (fileData.length > 1_600_000) return notify('That file is too large to keep with the lead. Use a file under 1 MB.')
      addRecord('file', { title: file.name, fileName: file.name, fileMime: file.type || 'file', fileSize: file.size, fileData }, 'File added')
    }
    reader.readAsDataURL(file)
  }

  function removeRecord(row: Rec) {
    const coll = row.activity ? 'leadActivities' : 'leadRecords'
    setAsk({ title: 'Remove this from the lead?', body: 'It is taken off this lead. The stage stays as it is.', confirm: 'Remove', danger: true, run: () => actions.deleteRecord(coll, row.id) })
  }

  function merge(other: Rec) {
    const line = `Merged into ${lead!.ref}`
    const notes = String(other.notes ?? '')
    actions.saveRecord('leads', { ...other, archived: true, notes: notes.includes(line) ? notes : `${notes}${notes ? '\n' : ''}${line}` }, `${other.ref} archived into ${lead!.ref}`)
    for (const row of (data.records.leadRecords ?? []).filter((item) => item.leadRef === other.ref)) {
      actions.saveRecord('leadRecords', { ...row, id: 0, leadRef: lead!.ref, createdAt: leadNow() }, '')
    }
    for (const row of (data.records.leadActivities ?? []).filter((item) => item.leadRef === other.ref)) {
      actions.saveRecord('leadActivities', { ...row, id: 0, lead: lead!.name, leadRef: lead!.ref }, '')
    }
    for (const row of (data.records.leadEvents ?? []).filter((item) => item.leadRef === other.ref)) {
      actions.saveRecord('leadEvents', { ...row, id: 0, leadRef: lead!.ref }, '')
    }
    log('Merged a duplicate', `Kept this lead and archived ${other.ref}`)
  }

  function saveEdit(e: FormEvent) {
    e.preventDefault()
    const nextErrors: Record<string, string> = { ...validate(leadFields, draft), ...leadJourneyErrors(draft, 'edit') }
    const missingBrand = brandError(draft.brand)
    if (missingBrand) nextErrors.brand = missingBrand
    if (rules.duplicateAction === 'Block') {
      const hit = duplicateLead((data.records.leads ?? []).filter((row) => row.id !== lead!.id), draft, rules)
      if (hit) nextErrors[rules.duplicateMatch === 'Phone' ? 'phone' : 'email'] = `Already a lead (${hit.ref}, ${hit.name}).`
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    const next = { ...lead, ...draft, ...normalizeLeadJourney(draft) } as Rec
    actions.saveRecord('leads', next, 'Lead updated')
    if (String(next.stage) !== stage) log(`Moved to ${next.stage}`, '', String(next.stage))
    if (String(next.owner) !== String(lead!.owner)) log(String(next.owner) === 'Unassigned' ? 'Unassigned' : `Assigned to ${next.owner}`, '', stage)
    setEditing(false)
  }

  const slaColor = sla.tone === 'ok' ? 'var(--sys-green)' : sla.tone === 'late' ? 'var(--sys-red)' : 'var(--sys-orange)'

  return (
    <div className="flex flex-col gap-5">
      <button type="button" onClick={() => go('leads/all')} className="flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--sys-blue)]">
        <ArrowLeft size={15} /> All leads
      </button>

      <section className="glass rounded-[22px] p-4 sm:p-5">
        <div className="flex flex-wrap items-start gap-4">
          <Initials name={String(lead.name)} size={52} color={leadStageColor[stage as keyof typeof leadStageColor] ?? 'var(--sys-blue)'} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[22px] font-semibold tracking-[-0.03em]">{String(lead.name)}</h2>
              <Chip color="var(--sys-gray)">{String(lead.ref)}</Chip>
              <Chip color={leadStageColor[stage as keyof typeof leadStageColor] ?? 'var(--sys-gray)'}>{stage}</Chip>
              {!!lead.hot && <Chip color="var(--sys-red)">Hot</Chip>}
              {!!lead.spam && <Chip color="var(--sys-red)">Spam</Chip>}
              {LEAD_FEEDBACK.includes(String(lead.feedback) as (typeof LEAD_FEEDBACK)[number]) && <Chip color={leadFeedbackColor[String(lead.feedback) as (typeof LEAD_FEEDBACK)[number]]}>{String(lead.feedback)}</Chip>}
              {!!lead.archived && <Chip color="var(--sys-gray)">Archived</Chip>}
            </div>
            <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted">
              {lead.phone ? <a className="font-medium text-ink" href={`tel:${String(lead.phone).replace(/[^\d+]/g, '')}`}>{String(lead.phone)}</a> : <span>No phone</span>}
              {lead.email ? <a className="font-medium text-ink" href={`mailto:${lead.email}`}>{String(lead.email)}</a> : <span>No email</span>}
              <span>{String(lead.company || 'No company')}</span>
              <span>{when(String(lead.createdAt ?? ''))}</span>
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="plain" onClick={() => setConnect('Call')}><Phone size={14} /> Call</Button>
          <Button variant="plain" onClick={() => setConnect('WhatsApp')}><MessageCircle size={14} /> WhatsApp template</Button>
          <Button variant="plain" onClick={() => setConnect('WhatsApp')}><MessageCircle size={14} /> WhatsApp</Button>
          <Button variant="plain" onClick={() => setConnect('WhatsApp')}><Mail size={14} /> Insert template</Button>
          <Button variant="plain" onClick={() => openQuote('Quotation')}><FileText size={14} /> Create deal</Button>
          <Button onClick={convert}>Convert</Button>
          <Button variant="plain" onClick={() => { setDraft({ ...lead }); setErrors({}); setEditing(true) }}><UserRound size={14} /> Edit</Button>
          <Button variant="plain" onClick={() => setAsk({ title: lead.archived ? 'Bring this lead back?' : 'Archive this lead?', body: 'The stage stays as it is. Archived leads remain in the list with an archived mark.', confirm: lead.archived ? 'Restore' : 'Archive', run: () => { patch({ archived: !lead.archived }, lead.archived ? 'Lead restored' : 'Lead archived'); log(lead.archived ? 'Restored' : 'Archived') } })}><Archive size={14} /> {lead.archived ? 'Restore' : 'Archive'}</Button>
          <Button variant="danger" onClick={() => setAsk({ title: lead.spam ? 'Clear the spam mark?' : 'Mark this lead as spam?', body: 'The stage stays as it is. Spam is a flag on the lead, not a lost reason.', confirm: lead.spam ? 'Clear spam' : 'Mark as spam', danger: !lead.spam, run: () => { patch({ spam: !lead.spam }, lead.spam ? 'Spam mark cleared' : 'Marked as spam'); log(lead.spam ? 'Spam mark cleared' : 'Marked as spam') } })}>Mark as spam</Button>
        </div>

        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Mark as</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Lead feedback">
            {LEAD_FEEDBACK.map((reason) => {
              const on = lead.feedback === reason
              return (
                <button
                  key={reason}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    const next = on ? '' : reason
                    patch({ feedback: next }, next ? `Marked as ${reason}` : 'Feedback cleared')
                    log(next ? `Marked as ${reason}` : 'Feedback cleared')
                  }}
                  className={cn('h-8 rounded-full px-3 text-[12.5px] font-semibold ring-1 transition-colors', on ? 'text-white ring-transparent' : 'bg-[var(--raised)] text-ink ring-[var(--hair)] hover:bg-[var(--tint-2)]')}
                  style={on ? { background: leadFeedbackColor[reason] } : undefined}
                >
                  {reason}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Value" value={money(Number(lead.value) || 0)} />
          <Metric label="Score" value={`${score.score}`} hint={score.gaps[0] ?? 'Record is complete'} />
          <Metric label="SLA" value={sla.label} hint={sla.detail} tone={slaColor} />
          <Metric label="Last activity" value={latest ? when(latest) : 'None yet'} hint={String(lead.owner || 'Unassigned')} />
        </div>
        <OpportunityBar lead={lead} stage={stage} />
        <AssistBar lead={lead} />

        {(lead.pickup || lead.dropoff || lead.tripType) && (
          <div className="mt-4 rounded-[16px] bg-[var(--tint-1)] px-3 py-2.5 text-[13px] shadow-[inset_0_0_0_1px_var(--hair)]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {!!lead.tripType && <Chip color="var(--sys-blue)">{String(lead.tripType)}</Chip>}
              {[String(lead.pickup || ''), ...leadStops(lead.stops), String(lead.dropoff || '')].filter(Boolean).map((point, index, all) => (
                <span key={`${point}-${index}`} className="inline-flex items-center gap-2">
                  {index > 0 && <span className="text-muted">→</span>}
                  <span className={index === 0 || index === all.length - 1 ? 'font-semibold' : 'text-muted'}>{point}</span>
                </span>
              ))}
            </div>
            <p className="mt-1 text-[12px] text-muted">{[classNames[String(lead.vehicle)] ?? lead.vehicle, lead.pickupAt ? when(String(lead.pickupAt)) : '', lead.tripType === 'Hourly' && Number(lead.hours) ? `${lead.hours} h` : '', lead.tripType === 'Multi-day' && lead.endsAt ? `Until ${when(String(lead.endsAt))}` : ''].filter(Boolean).join(' · ')}</p>
          </div>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Stage">
            <select className={selectClass} value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Stage">
              {LEAD_STAGES.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select className={selectClass} value={work} onChange={(e) => patch({ status: e.target.value }, 'Status updated')} aria-label="Status">
              {WORK.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Priority">
            <select className={selectClass} value={priority} onChange={(e) => patch({ priority: e.target.value }, 'Priority updated')} aria-label="Priority">
              {PRIORITIES.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Owner">
            <select className={selectClass} value={String(lead.owner || 'Unassigned')} onChange={(e) => { patch({ owner: e.target.value, assignedAt: leadNow(), assignedBy: agent }, 'Owner updated'); log(e.target.value === 'Unassigned' ? 'Unassigned' : `Assigned to ${e.target.value}`) }} aria-label="Owner">
              {owners.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
        </div>

        {quotes.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {quotes.map((quote) => (
              <button key={quote.id} type="button" onClick={() => go('quotations/all')} className="rounded-full bg-[var(--tint-2)] px-3 py-1.5 text-[12px] font-semibold">
                {String(quote.ref)} · {String(quote.status || 'Draft')} · {money(Number(quote.price) || 0)}
              </button>
            ))}
          </div>
        )}
        {!!lead.convertedRef && <p className="mt-3 text-[13px] text-muted">Booking <button type="button" className="font-semibold text-ink" onClick={() => go('booking/upcoming')}>{String(lead.convertedRef)}</button></p>}
      </section>

      {brief && (
        <section className="glass rounded-[22px] p-4 sm:p-5">
          <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Desk brief</h3>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            {String(lead.name)} is {stage.toLowerCase()} with a score of {score.score} out of 100. {sla.detail}. {score.gaps.length ? `Still open: ${score.gaps.join(', ')}.` : 'The lead record is complete.'} {quotes.length ? `${quotes.length} quotation${quotes.length === 1 ? '' : 's'} already sit on this email.` : 'There is no quotation yet.'}
          </p>
        </section>
      )}

      <LeadAttribution leadRef={String(lead.ref)} />

      <section className="glass rounded-[22px] p-4 sm:p-5">
        <header className="mb-3">
          <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Quick actions</h3>
          <p className="text-[12.5px] text-muted">Reach them, plan the next step, or turn the enquiry into a quote.</p>
        </header>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Quick icon={MessageCircle} label="WhatsApp" color="var(--sys-green)" onClick={() => { setTab('whatsapp'); setConnect('WhatsApp') }} />
          <Quick icon={Mail} label="Email" color="var(--sys-blue)" onClick={() => { setTab('emails'); setConnect('Email') }} />
          <Quick icon={Phone} label="Call" color="var(--sys-teal)" onClick={() => { setTab('calls'); setConnect('Call') }} />
          <Quick icon={Calendar} label="Schedule meeting" color="var(--sys-indigo)" onClick={() => { setMeetKind('In person'); setTab('meetings') }} />
          <Quick icon={Video} label="Google Meet" color="var(--sys-purple)" onClick={() => { setMeetKind('Google Meet'); setTab('meetings') }} />
          <Quick icon={Bell} label="Follow-up" color="var(--sys-orange)" onClick={openSchedule} />
          <Quick icon={Check} label="Task" color="var(--sys-teal)" onClick={() => setTab('tasks')} />
          <Quick icon={MessageCircle} label="Complaint" color="var(--sys-red)" onClick={complaint} />
          <Quick icon={FileText} label="Proposal" color="var(--sys-purple)" onClick={() => openQuote('Proposal')} />
          <Quick icon={FileText} label="Quotation" color="var(--sys-blue)" onClick={() => openQuote('Quotation')} />
          <Quick icon={Receipt} label="Invoice" color="var(--sys-green)" onClick={() => { if (!lead.convertedRef) return notify('Convert the lead before raising an invoice. Invoices stay with the booking.'); addRecord('invoice', { title: `Invoice ${lead.convertedRef}`, status: 'Draft', body: String(lead.convertedRef) }, 'Invoice started'); go('booking/upcoming') }} />
          <Quick icon={Flame} label={lead.hot ? 'Clear hot' : 'Mark hot'} color="var(--sys-red)" onClick={() => { patch({ hot: !lead.hot }, lead.hot ? 'Hot mark cleared' : 'Marked hot'); log(lead.hot ? 'Hot mark cleared' : 'Marked hot') }} />
          <Quick icon={Sparkles} label="Desk brief" color="var(--sys-indigo)" onClick={() => setBrief((on) => !on)} />
          <Quick icon={Archive} label={lead.archived ? 'Restore' : 'Archive'} color="var(--sys-gray)" onClick={() => setAsk({ title: lead.archived ? 'Bring this lead back?' : 'Archive this lead?', body: 'The stage stays as it is.', confirm: lead.archived ? 'Restore' : 'Archive', run: () => { patch({ archived: !lead.archived }, lead.archived ? 'Lead restored' : 'Lead archived'); log(lead.archived ? 'Restored' : 'Archived') } })} />
          <Quick icon={Trash2} label="Delete" color="var(--sys-red)" onClick={() => setAsk({ title: `Delete ${lead.ref}?`, body: 'The lead and its notes, tasks and files are removed. This can’t be undone.', confirm: 'Delete', danger: true, run: () => { actions.deleteRecord('leads', lead.id); go('leads/all') } })} />
          <Quick icon={FileText} label="Send form" color="var(--sys-orange)" onClick={() => setTab('forms')} />
        </div>
      </section>

      <section className="glass rounded-[22px] p-4 sm:p-5">
        <Tabs
          id="lead-desk"
          label="Lead record"
          primary
          value={tab}
          onChange={setTab}
          options={[
            { value: 'notes', label: `Notes (${notes.length})`, icon: <StickyNote size={13} /> },
            { value: 'followups', label: `Follow-ups (${of('followup').filter((row) => row.status !== 'Done').length})`, icon: <Bell size={13} /> },
            { value: 'tasks', label: `Tasks (${tasks.length})`, icon: <ListChecks size={13} /> },
            { value: 'files', label: `Files (${of('file').length})`, icon: <Paperclip size={13} /> },
            { value: 'calls', label: `Calls (${calls.length})`, icon: <Phone size={13} /> },
            { value: 'emails', label: `Emails (${emails.length})`, icon: <Mail size={13} /> },
            { value: 'whatsapp', label: `WhatsApp (${messages.length})`, icon: <MessageCircle size={13} /> },
            { value: 'meetings', label: `Meetings (${meetings.length})`, icon: <Video size={13} /> },
            { value: 'forms', label: `Forms (${of('form').length})`, icon: <ClipboardList size={13} /> },
            { value: 'quotes', label: `Quotes (${documents.length + quotes.length})`, icon: <FileText size={13} /> },
            { value: 'complaints', label: `Complaints (${complaints.length})`, icon: <CircleAlert size={13} /> },
            { value: 'history', label: 'History', icon: <History size={13} /> },
            { value: 'duplicates', label: `Duplicates (${pairs.length})`, icon: <Copy size={13} /> },
          ]}
        />
        <div className="mt-4">
          {tab === 'notes' && (
            <div className="flex flex-col gap-3">
              <TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note" rows={4} />
              <Button className="self-end" disabled={!note.trim()} onClick={() => { addRecord('note', { body: note.trim() }, 'Note added'); touch('Note', note.trim(), 'Done'); setNote('') }}>Add note</Button>
              <Rows empty="No notes yet." rows={notes} onRemove={removeRecord} render={(row) => <p className="whitespace-pre-wrap text-[13.5px] leading-5">{String(row.body)}</p>} />
            </div>
          )}
          {tab === 'followups' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[14px] font-semibold">Scheduled follow-ups</p>
                  <p className="text-[12.5px] text-muted">The owner is reminded before it is due. The lead’s stage stays as it is.</p>
                </div>
                <Button onClick={openSchedule}><Bell size={14} /> Schedule</Button>
              </div>
              <Rows
                empty="No follow-ups scheduled."
                rows={of('followup').slice().sort((a, b) => String(a.at).localeCompare(String(b.at)))}
                onRemove={removeRecord}
                render={(row) => {
                  const state = followState(String(row.at ?? ''), String(row.status ?? ''))
                  const ownerName = String(row.assignee || (lead.owner && lead.owner !== 'Unassigned' ? lead.owner : 'Unassigned'))
                  return (
                    <div className="flex flex-wrap items-start gap-2">
                      <button type="button" aria-label={row.status === 'Done' ? 'Reopen follow-up' : 'Complete follow-up'} onClick={() => actions.saveRecord('leadRecords', { ...row, status: row.status === 'Done' ? 'Scheduled' : 'Done' }, row.status === 'Done' ? 'Follow-up reopened' : 'Follow-up done')} className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ring-1', row.status === 'Done' ? 'bg-[var(--sys-green)] text-white ring-transparent' : 'ring-[var(--hair)]')}>
                        {row.status === 'Done' && <Check size={12} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={cn('text-[13.5px] font-semibold', row.status === 'Done' && 'text-muted line-through')}>{String(row.title || 'Call')}</p>
                        <p className="text-[12px] text-muted">{[when(String(row.at ?? '')), ownerName, row.body].filter(Boolean).join(' · ')}</p>
                        <span className="mt-1.5 flex flex-wrap gap-1.5">
                          <Chip color={state.color}>{state.label}</Chip>
                          {!!row.remindCustomer && <Chip color="var(--sys-teal)">Customer reminded</Chip>}
                          {!!row.automate && <Chip color="var(--sys-purple)">Runs when due</Chip>}
                        </span>
                      </div>
                    </div>
                  )
                }}
              />
            </div>
          )}
          {tab === 'tasks' && (
            <div className="flex flex-col gap-3">
              <div className="grid gap-2 lg:grid-cols-[1fr_220px_140px]">
                <Input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="New task" aria-label="Task" />
                <Input type="datetime-local" value={taskAt} onChange={(e) => setTaskAt(e.target.value)} aria-label="Due" />
                <SelectInput value={taskPriority} onChange={(e) => setTaskPriority(e.target.value)} aria-label="Task priority">
                  {PRIORITIES.map((item) => <option key={item}>{item}</option>)}
                </SelectInput>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SelectInput className="min-w-[220px] flex-1" value={taskAssignee} onChange={(e) => setTaskAssignee(e.target.value)} aria-label="Assign to">
                  <option value="">Assign to (optional)</option>
                  {people.map((item) => <option key={item}>{item}</option>)}
                </SelectInput>
                <Button disabled={!taskTitle.trim()} onClick={() => { addRecord('task', { title: taskTitle.trim(), at: taskAt, priority: taskPriority, assignee: taskAssignee, status: 'Open' }, 'Task added'); touch('Task', taskTitle.trim(), 'Planned'); setTaskTitle(''); setTaskAt('') }}>+</Button>
              </div>
              <Rows
                empty="No tasks yet."
                rows={tasks}
                onRemove={removeRecord}
                render={(row) => (
                  <div className="flex items-start gap-3">
                    <button type="button" aria-label={row.status === 'Done' ? 'Reopen task' : 'Complete task'} onClick={() => actions.saveRecord('leadRecords', { ...row, status: row.status === 'Done' ? 'Open' : 'Done' }, '')} className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ring-1', row.status === 'Done' ? 'bg-[var(--sys-green)] text-white ring-transparent' : 'ring-[var(--hair)]')}>
                      {row.status === 'Done' && <Check size={12} />}
                    </button>
                    <div className="min-w-0">
                      <p className={cn('text-[13.5px] font-semibold', row.status === 'Done' && 'text-muted line-through')}>{String(row.title)}</p>
                      <p className="text-[12px] text-muted">{[row.priority, row.assignee, row.at ? when(String(row.at)) : ''].filter(Boolean).join(' · ')}</p>
                    </div>
                  </div>
                )}
              />
            </div>
          )}
          {tab === 'files' && (
            <div className="flex flex-col gap-3">
              <input ref={fileRef} type="file" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
              <Button variant="plain" className="w-fit" onClick={() => fileRef.current?.click()}><Upload size={14} /> Upload file</Button>
              <Rows
                empty="No files uploaded."
                rows={of('file')}
                onRemove={removeRecord}
                render={(row) => (
                  <a href={String(row.fileData || '#')} download={String(row.fileName || row.title || 'file')} className="text-[13.5px] font-semibold">
                    {String(row.title || row.fileName)} <span className="font-medium text-muted">{row.fileSize ? `${Math.ceil(Number(row.fileSize) / 1024)} KB` : ''}</span>
                  </a>
                )}
              />
            </div>
          )}
          {tab === 'calls' && (
            <div className="flex flex-col gap-3">
              <p className="text-[13px] font-semibold">Log a call</p>
              <div className="grid gap-2 lg:grid-cols-[1fr_1fr_140px_auto]">
                <SelectInput value={callDirection} onChange={(e) => setCallDirection(e.target.value)} aria-label="Direction">
                  <option value="outbound">outbound</option>
                  <option value="inbound">inbound</option>
                </SelectInput>
                <SelectInput value={callOutcome} onChange={(e) => setCallOutcome(e.target.value)} aria-label="Outcome">
                  <option value="completed">completed</option>
                  <option value="no answer">no answer</option>
                  <option value="voicemail">voicemail</option>
                  <option value="follow-up">follow-up</option>
                </SelectInput>
                <Input value={callSeconds} onChange={(e) => setCallSeconds(e.target.value.replace(/[^\d]/g, ''))} placeholder="Duration (s)" aria-label="Duration in seconds" inputMode="numeric" />
                <Button onClick={() => { const summary = `${callDirection} call, ${callOutcome}${callSeconds ? `, ${callSeconds}s` : ''}${callNotes.trim() ? `. ${callNotes.trim()}` : ''}`; addRecord('call', { title: callOutcome, status: callDirection, at: callSeconds, body: callNotes.trim() }, 'Call logged'); touch('Call', summary, callOutcome === 'no answer' ? 'No answer' : callOutcome === 'completed' ? 'Done' : 'Follow-up'); setCallNotes(''); setCallSeconds('') }}>Log</Button>
              </div>
              <TextArea value={callNotes} onChange={(e) => setCallNotes(e.target.value)} placeholder="Call notes" rows={3} />
              <Rows empty="No calls logged." rows={calls} onRemove={removeRecord} render={(row) => <p className="text-[13.5px]"><span className="font-semibold">{String(row.status)} · {String(row.title)}</span>{/^\d+$/.test(String(row.at ?? '')) ? ` · ${row.at}s` : ''}{row.body ? <span className="mt-1 block text-muted">{String(row.body)}</span> : null}</p>} />
            </div>
          )}
          {tab === 'emails' && (
            <div className="flex flex-col gap-3">
              <p className="text-[13px] font-semibold">Log an email</p>
              <MailComposer
                key={`${lead.id}-${mailNonce}`}
                ref={mailRef}
                to={mailTo ?? String(lead.email ?? '')}
                cc={mailCc}
                bcc={mailBcc}
                subject={mailSubject}
                body={mailBody}
                files={mailFiles}
                onTo={setMailTo}
                onCc={setMailCc}
                onBcc={setMailBcc}
                onSubject={setMailSubject}
                onBody={setMailBody}
                onFiles={setMailFiles}
                onWarn={notify}
              />
              <Button className="self-end" disabled={!((mailTo ?? String(lead.email ?? '')).trim() && mailSubject.trim() && mailPlain(mailBody))} onClick={logEmail}>Log email</Button>
              <Rows empty="No emails logged." rows={emails} onRemove={removeRecord} render={(row) => <LoggedEmail row={row} fallbackTo={String(lead.email ?? '')} />} />
            </div>
          )}
          {tab === 'whatsapp' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-muted">Messages sent from this lead are kept here.</p>
                <Button onClick={() => setConnect('WhatsApp')}><MessageCircle size={14} /> WhatsApp</Button>
              </div>
              <Rows empty="No WhatsApp messages yet." rows={messages} onRemove={removeRecord} render={(row) => <p className="text-[13.5px]"><span className="font-semibold">{String(row.title || row.status || 'WhatsApp')}</span>{row.assignee ? <span className="mt-1 block text-[12px] text-muted">{String(row.assignee)}</span> : null}{row.body ? <span className="mt-1 block whitespace-pre-wrap">{String(row.body)}</span> : null}</p>} />
            </div>
          )}
          {tab === 'meetings' && (
            <div className="flex flex-col gap-3">
              <div className="grid gap-2 lg:grid-cols-[1fr_220px_160px]">
                <Input value={meetTitle} onChange={(e) => setMeetTitle(e.target.value)} placeholder="Meeting title" aria-label="Meeting title" />
                <Input type="datetime-local" value={meetAt} onChange={(e) => setMeetAt(e.target.value)} aria-label="Meeting time" />
                <SelectInput value={meetKind} onChange={(e) => setMeetKind(e.target.value)} aria-label="Meeting type">
                  <option>Google Meet</option>
                  <option>Phone</option>
                  <option>In person</option>
                </SelectInput>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input className="min-w-[220px] flex-1" value={meetUrl} onChange={(e) => setMeetUrl(e.target.value)} placeholder="Meeting URL (optional for Google Meet)" aria-label="Meeting URL" />
                <Button disabled={!meetTitle.trim()} onClick={() => { addRecord('meeting', { title: meetTitle.trim(), at: meetAt, status: meetKind, body: meetUrl.trim() }, 'Meeting scheduled'); touch('Meeting', `${meetTitle.trim()}${meetAt ? ` · ${when(meetAt)}` : ''}`, 'Planned'); setMeetTitle(''); setMeetUrl(''); setMeetAt('') }}>Schedule</Button>
              </div>
              <Rows empty="No meetings scheduled." rows={meetings} onRemove={removeRecord} render={(row) => <p className="text-[13.5px]"><span className="font-semibold">{String(row.title)}</span><span className="mt-1 block text-muted">{[row.status, row.at && !/^\d+$/.test(String(row.at)) ? when(String(row.at)) : '', row.body].filter(Boolean).join(' · ')}</span></p>} />
            </div>
          )}
          {tab === 'forms' && (
            <div className="flex flex-col gap-3">
              <Input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder="Form name" aria-label="Form name" />
              <TextArea value={formNote} onChange={(e) => setFormNote(e.target.value)} placeholder="What you asked them to complete" rows={3} />
              <Button className="self-end" disabled={!formTitle.trim()} onClick={() => { addRecord('form', { title: formTitle.trim(), body: formNote.trim(), status: 'Sent' }, 'Form sent'); setFormTitle(''); setFormNote('') }}>Send form</Button>
              <Rows empty="No forms sent." rows={of('form')} onRemove={removeRecord} render={(row) => <p className="text-[13.5px]"><span className="font-semibold">{String(row.title)}</span> <Chip color="var(--sys-blue)">{String(row.status || 'Sent')}</Chip>{row.body ? <span className="mt-1 block text-muted">{String(row.body)}</span> : null}</p>} />
            </div>
          )}
          {tab === 'quotes' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                <Button variant="plain" onClick={() => openQuote('Quotation')}>Quotation</Button>
                <Button variant="plain" onClick={() => openQuote('Proposal')}>Proposal</Button>
              </div>
              {quotes.map((quote) => (
                <button key={`quote-${quote.id}`} type="button" onClick={() => go('quotations/all')} className="rounded-[16px] bg-[var(--tint-1)] px-3 py-3 text-left shadow-[inset_0_0_0_1px_var(--hair)]">
                  <span className="text-[13.5px] font-semibold">{String(quote.ref)} · {String(quote.status || 'Draft')}</span>
                  <span className="mt-1 block text-[12px] text-muted">{money(Number(quote.price) || 0)}</span>
                </button>
              ))}
              {documents.length > 0 && <Rows rows={documents} empty="No quotations or invoices yet." onRemove={removeRecord} render={(row) => <p className="text-[13.5px]"><span className="font-semibold">{String(row.title)}</span> <Chip color="var(--sys-blue)">{String(row.status || row.kind)}</Chip></p>} />}
              {documents.length === 0 && quotes.length === 0 && <p className="text-[13px] text-muted">No quotations or invoices yet.</p>}
            </div>
          )}
          {tab === 'complaints' && (
            <Rows empty="No complaints opened from this lead." rows={complaints} onRemove={removeRecord} render={(row) => <p className="text-[13.5px]"><span className="font-semibold">{String(row.title)}</span> <Chip color="var(--sys-red)">{String(row.status || 'Open')}</Chip>{row.body ? <span className="mt-1 block text-muted">{String(row.body)}</span> : null}</p>} />
          )}
          {tab === 'history' && (
            <Rows empty="No history entries yet." rows={history.map((item, index) => ({ id: index + 1, ...item }))} render={(row) => (
              <p className="text-[13.5px]"><span className="font-semibold">{String(row.title)}</span>{row.detail ? <span className="mt-0.5 block text-muted">{String(row.detail)}</span> : null}</p>
            )} />
          )}
          {tab === 'duplicates' && (
            <div className="flex flex-col gap-3">
              <p className="text-[13px] text-muted">Other leads with the same {rules.duplicateMatch.toLowerCase()}.</p>
              {pairs.length === 0 && <p className="text-[13px] text-muted">No other lead matches this {rules.duplicateMatch.toLowerCase()}.</p>}
              {pairs.map((other) => (
                <article key={other.id} className="flex flex-wrap items-center gap-3 rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)]">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold">{String(other.name)} <span className="font-mono text-[12px] text-muted">{String(other.ref)}</span></p>
                    <p className="text-[12px] text-muted">{[other.email, other.phone, other.stage].filter(Boolean).join(' · ')}{other.archived ? ' · Archived' : ''}</p>
                  </div>
                  <Button variant="plain" onClick={() => go(`leads/open/${other.id}`)}>Open</Button>
                  {!other.archived && (
                    <Button variant="danger" onClick={() => setAsk({ title: `Keep ${lead.ref}?`, body: `${other.ref} is archived and its notes, tasks and history are copied here. Its stage is left unchanged.`, confirm: 'Merge', danger: true, run: () => merge(other) })}>Merge</Button>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <LeadConnectSheet lead={connect ? lead : null} start={connect ?? undefined} onClose={() => setConnect(null)} />
      <Sheet
        open={scheduling}
        onClose={() => setScheduling(false)}
        title="Schedule follow-up"
        sub={String(lead.ref)}
        onSubmit={scheduleFollowUp}
        footer={<><Button variant="plain" className="ml-auto" onClick={() => setScheduling(false)}>Cancel</Button><Button type="submit" disabled={!fuAt}>Schedule</Button></>}
      >
        <div className="flex flex-col gap-3">
          <Field label="Type">
            <SelectInput value={fuType} onChange={(e) => setFuType(e.target.value)} aria-label="Follow-up type">
              {FOLLOW_TYPES.map((item) => <option key={item}>{item}</option>)}
            </SelectInput>
          </Field>
          <Field label="When">
            <Input type="datetime-local" value={fuAt} onChange={(e) => setFuAt(e.target.value)} aria-label="When" />
          </Field>
          <Field label="Assigned to">
            <SelectInput value={fuWho} onChange={(e) => setFuWho(e.target.value)} aria-label="Assigned to">
              <option value="">Lead owner ({lead.owner && lead.owner !== 'Unassigned' ? String(lead.owner) : 'unassigned'})</option>
              {people.map((item) => <option key={item}>{item}</option>)}
            </SelectInput>
          </Field>
          <Field label="Notes">
            <TextArea value={fuNotes} onChange={(e) => setFuNotes(e.target.value)} rows={3} placeholder="What should happen" />
          </Field>
          <Switch checked={fuRemind} onChange={setFuRemind} label="Remind the customer too" hint="The owner is always reminded by WhatsApp and email before the follow-up. Turn this on to remind the customer as well." />
          <Switch checked={fuAuto} onChange={setFuAuto} label="Automate at due time" hint="Kept on the lead and marked to run when it is due. The stage does not change." />
        </div>
      </Sheet>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Edit lead" sub={String(lead.ref)} width={640} onSubmit={saveEdit} footer={<><Button variant="plain" className="ml-auto" onClick={() => setEditing(false)}>Cancel</Button><Button type="submit">Save changes</Button></>}>
        <LeadForm draft={draft} setDraft={setDraft} errors={errors} />
      </Sheet>
      <Confirm open={!!ask} title={ask?.title ?? ''} body={ask?.body} confirmLabel={ask?.confirm ?? 'Confirm'} danger={ask?.danger} onClose={() => setAsk(null)} onConfirm={() => { ask?.run(); setAsk(null) }} />
      <LostReasonDialog
        open={losing}
        settings={rules}
        onClose={() => setLosing(false)}
        onPick={(reason) => {
          patch({ stage: 'Lost', lostReason: reason }, `${lead.name} marked lost`)
          log('Marked lost', reason, 'Lost')
          setLosing(false)
        }}
      />
    </div>
  )
}

function kindLabel(kind: string) {
  return { note: 'Note', task: 'Task', file: 'File', call: 'Call', email: 'Email', whatsapp: 'WhatsApp', meeting: 'Meeting', form: 'Form', followup: 'Follow-up', complaint: 'Complaint', quotation: 'Quotation', invoice: 'Invoice' }[kind] ?? 'Update'
}

function followState(at: string, status: string) {
  if (status === 'Done') return { label: 'Done', color: 'var(--sys-green)' }
  const due = Date.parse(at)
  if (!Number.isFinite(due)) return { label: 'Scheduled', color: 'var(--sys-blue)' }
  if (due < Date.now()) return { label: 'Overdue', color: 'var(--sys-red)' }
  if (due - Date.now() < 86_400_000) return { label: 'Due soon', color: 'var(--sys-orange)' }
  return { label: 'Scheduled', color: 'var(--sys-blue)' }
}

function Metric({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{label}</p>
      <p className="mt-1 text-[18px] font-semibold tracking-[-0.03em]" style={tone ? { color: tone } : undefined}>{value}</p>
      {hint && <p className="mt-0.5 truncate text-[12px] text-muted">{hint}</p>}
    </div>
  )
}

function Quick({ icon: Icon, label, color, onClick }: { icon: typeof Phone; label: string; color: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-[16px] bg-[var(--tint-1)] px-2 text-center text-[11.5px] font-semibold shadow-[inset_0_0_0_1px_var(--hair)] transition-colors hover:bg-[var(--tint-2)]">
      <span className="grid size-8 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}>
        <Icon size={15} />
      </span>
      {label}
    </button>
  )
}

function loggedAt(row: Rec) {
  const created = String(row.createdAt ?? '')
  if (created && !Number.isNaN(new Date(created).getTime())) return created
  const at = String(row.at ?? '')
  if (at && !/^\d+$/.test(at) && !Number.isNaN(new Date(at).getTime())) return at
  return ''
}

function Stamp({ at, by }: { at: string; by?: string }) {
  const d = new Date(at)
  if (!at || Number.isNaN(d.getTime())) return null
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const today = new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const label = day === start ? 'Today' : day === start - 86_400_000 ? 'Yesterday' : fmtDate(at)
  return (
    <time dateTime={at} className="flex shrink-0 flex-col items-end gap-0.5 text-right">
      <span className="text-[12px] font-semibold tabular-nums tracking-[-0.01em] text-ink">{label}</span>
      <span className="inline-flex items-center gap-1 text-[11.5px] font-medium tabular-nums text-muted"><Clock size={11} />{fmtTime(at)}</span>
      {by ? <span className="max-w-36 truncate text-[11px] text-muted">{by}</span> : null}
    </time>
  )
}

function AssistBar({ lead }: { lead: Rec }) {
  const { session, notify } = useAdmin()
  const [assist, setAssist] = useState<Assist | null>(null)
  const ref = String(lead.ref ?? '')
  useEffect(() => {
    if (!session?.apiId || !ref) return
    let live = true
    leadAssist(ref).then((row) => { if (live) setAssist(row) }).catch(() => { if (live) setAssist(null) })
    return () => { live = false }
  }, [session?.apiId, ref, lead.stage, lead.value, lead.owner])
  if (!assist) return null
  return (
    <div className="mt-3 rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13.5px] font-semibold">Score {assist.score}</p>
        <span className="text-[12px] text-muted">{assist.status}</span>
      </div>
      <ul className="mt-1 list-disc pl-4 text-[12.5px] text-muted">
        {assist.reasons.map((reason) => <li key={reason}>{reason}</li>)}
      </ul>
      <p className="mt-2 text-[13px]">Suggested next action: {assist.suggestion}</p>
      {assist.status !== 'Confirmed' && (
        <div className="mt-2 flex gap-2">
          <Button onClick={() => void confirmAssist(ref).then((row) => { setAssist(row); notify('Next action confirmed') }).catch((error: unknown) => notify(error instanceof Error ? error.message : 'Couldn’t confirm', 'error'))}>Confirm</Button>
          <Button variant="plain" onClick={() => void dismissAssist(ref).then(setAssist).catch((error: unknown) => notify(error instanceof Error ? error.message : 'Couldn’t dismiss', 'error'))}>Dismiss</Button>
        </div>
      )}
    </div>
  )
}

function OpportunityBar({ lead, stage }: { lead: Rec; stage: string }) {
  const { data, actions } = useAdmin()
  const rows = data.records.opportunities ?? []
  const opportunity = rows.find((row) => String(row.leadRef) === String(lead.ref) && row.stage !== 'Won' && row.stage !== 'Lost') ?? rows.find((row) => String(row.leadRef) === String(lead.ref))
  const [action, setAction] = useState(String(opportunity?.nextAction ?? ''))
  const [due, setDue] = useState(String(opportunity?.nextActionDue ?? ''))
  useEffect(() => {
    setAction(String(opportunity?.nextAction ?? ''))
    setDue(String(opportunity?.nextActionDue ?? ''))
  }, [opportunity?.id, opportunity?.nextAction, opportunity?.nextActionDue])
  const qualified = ['Qualified', ...OPPORTUNITY_STAGES].includes(stage)
  if (!opportunity && !qualified) return null
  if (!opportunity) {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)]">
        <p className="text-[13px] text-muted">This lead is qualified. Open an opportunity to track the requirement, the value and the next action.</p>
        <Button
          onClick={() => actions.saveRecord('opportunities', {
            id: 0,
            leadRef: String(lead.ref),
            brand: String(lead.brand ?? 'pt'),
            owner: String(lead.owner || 'Unassigned'),
            stage: OPPORTUNITY_STAGES.includes(stage as (typeof OPPORTUNITY_STAGES)[number]) ? stage : 'Requirement',
            service: String(lead.vehicle ?? ''),
            requirement: String(lead.notes || [lead.pickup, lead.dropoff].filter(Boolean).join(' → ')),
            estimatedValue: Number(lead.value) || 0,
            expectedMargin: 0,
            probability: 50,
            closeDate: '',
            competitor: '',
            notes: '',
            nextAction: '',
            nextActionDue: '',
            lostReason: '',
          }, 'Opportunity opened')}
        >
          Open opportunity
        </Button>
      </div>
    )
  }
  return (
    <div className="mt-4 grid gap-3 rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)] sm:grid-cols-[1fr_1fr_auto]">
      <Field label={`Next action · ${String(opportunity.ref)}`}>
        <Input value={action} onChange={(e) => setAction(e.target.value)} placeholder="Send revised rate" />
      </Field>
      <Field label="Due">
        <Input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
      </Field>
      <Button className="self-end" onClick={() => actions.saveRecord('opportunities', { ...opportunity, nextAction: action, nextActionDue: due }, 'Next action saved')}>Save</Button>
    </div>
  )
}

function Rows({ rows, empty, render, onRemove }: { rows: Rec[]; empty: string; render: (row: Rec) => ReactNode; onRemove?: (row: Rec) => void }) {
  if (!rows.length) return <p className="text-[13px] text-muted">{empty}</p>
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) => {
        const who = String(row.by ?? '').trim()
        return (
          <li key={String(row.rowKey ?? row.id)} className="flex items-start gap-3 rounded-[16px] bg-[var(--tint-1)] px-3 py-3 shadow-[inset_0_0_0_1px_var(--hair)]">
            <div className="min-w-0 flex-1">{render(row)}</div>
            <Stamp at={loggedAt(row)} by={who && who !== 'Unassigned' ? who : undefined} />
            {onRemove && (
              <button type="button" aria-label="Remove" onClick={() => onRemove(row)} className="grid size-7 shrink-0 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
                <Trash2 size={14} />
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
