import { useEffect, useState } from 'react'
import { Mail, MessageCircle, Phone, Smartphone } from 'lucide-react'
import { useAdmin } from '../store'
import type { Rec } from '../types'
import { leadNow } from '../leads'
import { Button, Field, Input, Sheet, TextArea, fmtTime } from '../ui'
import { cn } from '../../components/ui'

export type Channel = 'WhatsApp' | 'SMS' | 'Call' | 'Email'
type CallOutcome = 'Connected' | 'No answer' | 'Voicemail' | 'Follow-up'

const CHANNELS: { id: Channel; icon: typeof Phone; color: string; needs: 'phone' | 'email' }[] = [
  { id: 'WhatsApp', icon: MessageCircle, color: 'var(--sys-green)', needs: 'phone' },
  { id: 'SMS', icon: Smartphone, color: 'var(--sys-teal)', needs: 'phone' },
  { id: 'Call', icon: Phone, color: 'var(--sys-blue)', needs: 'phone' },
  { id: 'Email', icon: Mail, color: 'var(--sys-indigo)', needs: 'email' },
]

const CALL_OUTCOMES: CallOutcome[] = ['Connected', 'No answer', 'Voicemail', 'Follow-up']

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || 'there'
}

function dial(phone: string) {
  return phone.replace(/[^\d+]/g, '')
}

function followUp(lead: Rec, agent: string) {
  const name = firstName(String(lead.name ?? ''))
  const journey = lead.pickup && lead.dropoff ? ` from ${lead.pickup} to ${lead.dropoff}` : ''
  return `Hi ${name}, this is ${agent} from Premium Transfers. I'm following up on your journey${journey}. When is a good time to talk?`
}

function quoteReady(lead: Rec, agent: string) {
  const name = firstName(String(lead.name ?? ''))
  return `Hi ${name}, your quote is ready. Reply here and I'll send the vehicle options and price. — ${agent}, Premium Transfers`
}

function missedYou(lead: Rec, agent: string) {
  const name = firstName(String(lead.name ?? ''))
  return `Hi ${name}, I tried to reach you about your transfer. Reply to this message and I'll call you back. — ${agent}`
}

function emailBody(lead: Rec, agent: string) {
  const name = firstName(String(lead.name ?? ''))
  const journey = lead.pickup && lead.dropoff ? ` from ${lead.pickup} to ${lead.dropoff}` : ''
  return `Hello ${name},\n\nThis is ${agent} at Premium Transfers. I'm following up on your journey${journey}.\n\nReply to this email and I'll send the vehicle options and price.\n\n${agent}\nPremium Transfers`
}

function openLink(href: string, blank: boolean) {
  const a = document.createElement('a')
  a.href = href
  if (blank) {
    a.target = '_blank'
    a.rel = 'noreferrer'
  }
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/** Contact a lead by WhatsApp, SMS, phone or email, and keep the touch on the lead. */
export function LeadConnectSheet({ lead, onClose, start }: { lead: Rec | null; onClose: () => void; start?: Channel }) {
  const { data, actions, session } = useAdmin()
  const agent = session?.name || 'Unassigned'
  const [channel, setChannel] = useState<Channel>('WhatsApp')
  const [body, setBody] = useState('')
  const [subject, setSubject] = useState('')
  const [outcome, setOutcome] = useState<CallOutcome>('Connected')

  useEffect(() => {
    if (!lead) return
    const phone = String(lead.phone ?? '').trim()
    const email = String(lead.email ?? '').trim()
    const next: Channel = start ?? (phone ? 'WhatsApp' : email ? 'Email' : 'Call')
    setChannel(next)
    setOutcome('Connected')
    setSubject(`Your chauffeur enquiry${lead.ref ? ` · ${lead.ref}` : ''}`)
    setBody(next === 'Email' ? emailBody(lead, agent) : next === 'Call' ? '' : followUp(lead, agent))
  }, [lead, agent, start])

  const phone = String(lead?.phone ?? '').trim()
  const email = String(lead?.email ?? '').trim()
  const ready = channel === 'Email' ? !!email && !!subject.trim() && !!body.trim() : channel === 'Call' ? !!phone : !!phone && !!body.trim()

  const recent = (data.records.leadActivities ?? [])
    .filter((a) => lead && (a.leadRef === lead.ref || a.lead === lead.name))
    .slice()
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .slice(0, 3)

  function useTemplate(text: string) {
    setBody(text)
  }

  function send() {
    if (!lead || !ready) return
    const summary =
      channel === 'Call'
        ? body.trim() || (outcome === 'Connected' ? `Spoke with ${lead.name}` : outcome === 'Voicemail' ? `Left a voicemail for ${lead.name}` : outcome === 'No answer' ? `No answer from ${lead.name}` : `Follow-up agreed with ${lead.name}`)
        : channel === 'Email'
          ? `${subject.trim()} — ${body.trim()}`
          : body.trim()
    const activityOutcome = channel === 'Call' ? (outcome === 'No answer' ? 'No answer' : outcome === 'Connected' ? 'Done' : 'Follow-up') : 'Done'
    const at = leadNow()
    const wasNew = lead.stage === 'New'
    actions.saveRecord(
      'leadActivities',
      { id: 0, lead: lead.name, leadRef: lead.ref, type: channel, summary, outcome: activityOutcome, by: agent, at },
      channel === 'Call' ? `Call logged for ${lead.name}` : `${channel} sent to ${lead.name}`,
    )
    if (wasNew) actions.saveRecord('leads', { ...lead, stage: 'Contacted' }, '')
    actions.saveRecord(
      'leadEvents',
      { id: 0, leadRef: lead.ref, at, title: `Contacted by ${channel}`, detail: summary.slice(0, 180), stage: wasNew ? 'Contacted' : String(lead.stage ?? '') },
      '',
    )
    actions.saveRecord(
      'leadRecords',
      {
        id: 0,
        leadRef: lead.ref,
        kind: channel === 'Call' ? 'call' : channel === 'Email' ? 'email' : 'whatsapp',
        title: channel === 'Call' ? outcome : channel === 'Email' ? subject.trim() : channel,
        body: channel === 'Call' ? body.trim() || summary : body.trim(),
        status: channel === 'Call' ? outcome : channel,
        priority: '',
        assignee: channel === 'Email' ? email : phone,
        at: '',
        by: agent,
        createdAt: at,
      },
      '',
    )
    if (channel === 'WhatsApp') actions.saveRecord('whatsapp', { id: 0, contact: lead.name, phone, outgoing: true, text: body.trim(), at, read: true }, '')
    const href =
      channel === 'WhatsApp'
        ? `https://wa.me/${dial(phone).replace(/^\+/, '')}?text=${encodeURIComponent(body.trim())}`
        : channel === 'SMS'
          ? `sms:${dial(phone)}?body=${encodeURIComponent(body.trim())}`
          : channel === 'Call'
            ? `tel:${dial(phone)}`
            : `mailto:${email}?subject=${encodeURIComponent(subject.trim())}&body=${encodeURIComponent(body.trim())}`
    onClose()
    openLink(href, channel === 'WhatsApp')
  }

  return (
    <Sheet
      open={!!lead}
      onClose={onClose}
      width={520}
      title={lead ? `Contact ${lead.name}` : 'Contact'}
      sub={lead ? [lead.ref, lead.company, lead.stage].filter(Boolean).join(' · ') : undefined}
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
      footer={
        <>
          <Button variant="plain" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!ready}>
            {channel === 'Call' ? 'Log call' : `Send ${channel}`}
          </Button>
        </>
      }
    >
      {lead && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CHANNELS.map((c) => {
              const missing = c.needs === 'phone' ? !phone : !email
              const on = channel === c.id
              const Icon = c.icon
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={missing}
                  aria-pressed={on}
                  onClick={() => {
                    setChannel(c.id)
                    setBody(c.id === 'Email' ? emailBody(lead, agent) : c.id === 'Call' ? '' : followUp(lead, agent))
                  }}
                  className={cn(
                    'flex h-[72px] flex-col items-center justify-center gap-1 rounded-[14px] text-[12px] font-semibold ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                    on ? 'text-ink' : 'bg-[var(--tint-1)] text-muted ring-[var(--hair)] hover:bg-[var(--tint-2)]',
                  )}
                  style={on ? { background: `color-mix(in srgb, ${c.color} 14%, var(--raised))`, boxShadow: `inset 0 0 0 1.5px ${c.color}` } : undefined}
                >
                  <Icon size={16} style={{ color: c.color }} />
                  {c.id}
                </button>
              )
            })}
          </div>
          <p className="text-[12.5px] text-muted">
            {channel === 'Email' ? email || 'No email on this lead.' : phone || 'No phone on this lead.'}
            {lead.pickup && lead.dropoff ? ` · ${lead.pickup} → ${lead.dropoff}` : ''}
          </p>

          {channel === 'Call' ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-[12px] font-medium text-muted">Outcome</legend>
              <div className="grid grid-cols-2 gap-2">
                {CALL_OUTCOMES.map((o) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={outcome === o}
                    onClick={() => setOutcome(o)}
                    className={cn(
                      'h-9 rounded-[11px] text-[13px] font-medium ring-1',
                      outcome === o ? 'bg-[var(--tint-3)] text-ink ring-[var(--sys-blue)]' : 'bg-[var(--tint-1)] text-muted ring-[var(--hair)] hover:bg-[var(--tint-2)]',
                    )}
                  >
                    {o}
                  </button>
                ))}
              </div>
              <Field label="Note">
                <TextArea value={body} onChange={(e) => setBody(e.target.value)} placeholder="What was said, or when to try again" rows={4} />
              </Field>
            </fieldset>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['Follow-up', followUp(lead, agent)],
                    ['Quote ready', quoteReady(lead, agent)],
                    ['Missed you', missedYou(lead, agent)],
                  ] as const
                ).map(([label, text]) => (
                  <button key={label} type="button" onClick={() => useTemplate(text)} className="h-7 rounded-full bg-[var(--tint-2)] px-2.5 text-[12px] font-medium text-ink hover:bg-[var(--tint-3)]">
                    {label}
                  </button>
                ))}
              </div>
              {channel === 'Email' && (
                <Field label="Subject">
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
                </Field>
              )}
              <Field label="Message" hint={channel === 'SMS' ? `${body.length} characters` : undefined}>
                <TextArea value={body} onChange={(e) => setBody(e.target.value)} rows={6} />
              </Field>
            </>
          )}

          {recent.length > 0 && (
            <div>
              <p className="mb-1.5 text-[12px] font-medium text-muted">Recent contact</p>
              <ul className="flex flex-col gap-1.5">
                {recent.map((a) => (
                  <li key={a.id} className="rounded-[12px] bg-[var(--tint-1)] px-3 py-2 text-[12.5px] ring-1 ring-[var(--hair)]">
                    <span className="font-semibold">{String(a.type)}</span>
                    <span className="text-muted"> · {fmtTime(String(a.at))} · {String(a.outcome)}</span>
                    <span className="mt-0.5 block truncate text-muted">{String(a.summary)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Sheet>
  )
}
