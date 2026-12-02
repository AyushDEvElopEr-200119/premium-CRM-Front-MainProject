import { useEffect, useState } from 'react'
import { Mail, MessageCircle, Phone, Smartphone } from 'lucide-react'
import { cn } from '../../components/ui'
import { leadNow } from '../leads'
import { QUOTE_STATUSES } from '../quotes'
import { useAdmin } from '../store'
import type { Rec } from '../types'
import { Button, Field, Sheet, TextArea } from '../ui'

type Channel = 'WhatsApp' | 'SMS' | 'Call' | 'Email'

const CHANNELS: { id: Channel; icon: typeof Phone; needs: 'phone' | 'email' }[] = [
  { id: 'WhatsApp', icon: MessageCircle, needs: 'phone' },
  { id: 'SMS', icon: Smartphone, needs: 'phone' },
  { id: 'Call', icon: Phone, needs: 'phone' },
  { id: 'Email', icon: Mail, needs: 'email' },
]

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || 'there'
}

function dial(phone: string) {
  return phone.replace(/[^\d+]/g, '')
}

function messageFor(quote: Rec, agent: string) {
  const name = firstName(String(quote.name ?? ''))
  const journey = quote.pickup && quote.dropoff ? ` from ${quote.pickup} to ${quote.dropoff}` : ''
  const price = Number(quote.price) ? ` The quoted price is £${Number(quote.price).toLocaleString('en-GB')}.` : ''
  return `Hi ${name}, this is ${agent} from Premium Transfers. I'm following up on quotation ${quote.ref}${journey}.${price}`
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

/** Contact the customer about a quotation and, if needed, move its status. */
export function QuoteConnectSheet({ quote, onClose }: { quote: Rec | null; onClose: () => void }) {
  const { actions, session } = useAdmin()
  const agent = session?.name ?? 'Demo Admin'
  const [channel, setChannel] = useState<Channel>('WhatsApp')
  const [body, setBody] = useState('')
  const [status, setStatus] = useState('Sent')

  useEffect(() => {
    if (!quote) return
    const phone = String(quote.phone ?? '').trim()
    setChannel(phone ? 'WhatsApp' : 'Email')
    setBody(messageFor(quote, agent))
    setStatus(String(quote.status || 'Draft'))
  }, [quote, agent])

  const phone = String(quote?.phone ?? '').trim()
  const email = String(quote?.email ?? '').trim()
  const ready = channel === 'Email' || channel === 'Call' ? (channel === 'Email' ? !!email && !!body.trim() : !!phone) : !!phone && !!body.trim()
  // Accept, decline and expiry go through Negotiate, so limits and approvals apply
  const choices = QUOTE_STATUSES.filter((s) => s === 'Draft' || s === 'Sent' || s === quote?.status)

  function save() {
    if (!quote || !ready) return
    const at = leadNow()
    const summary = body.trim() || `Spoke with ${quote.name}`
    const changed = status !== String(quote.status)
    actions.saveRecord(
      'quotationEvents',
      { id: 0, quoteRef: quote.ref, at, title: `Contacted by ${channel}`, detail: summary.slice(0, 180), status },
      changed ? '' : `${channel} logged for ${quote.name}`,
    )
    if (changed && status !== 'Converted') {
      actions.saveRecord('quotations', { ...quote, status }, '')
      actions.saveRecord('quotationEvents', { id: 0, quoteRef: quote.ref, at, title: `Status set to ${status}`, detail: `Was ${quote.status}`, status }, `Status set to ${status}`)
    }
    if (channel === 'WhatsApp') actions.saveRecord('whatsapp', { id: 0, contact: quote.name, phone, outgoing: true, text: summary, at, read: true }, '')
    const href =
      channel === 'WhatsApp'
        ? `https://wa.me/${dial(phone).replace(/^\+/, '')}?text=${encodeURIComponent(summary)}`
        : channel === 'SMS'
          ? `sms:${dial(phone)}?body=${encodeURIComponent(summary)}`
          : channel === 'Call'
            ? `tel:${dial(phone)}`
            : `mailto:${email}?subject=${encodeURIComponent(`${quote.ref} · ${quote.pickup ?? 'Your quotation'}`)}&body=${encodeURIComponent(summary)}`
    onClose()
    openLink(href, channel === 'WhatsApp')
  }

  return (
    <Sheet
      open={!!quote}
      onClose={onClose}
      width={520}
      title={quote ? `Contact ${quote.name}` : 'Contact'}
      sub={quote ? [quote.ref, quote.status].filter(Boolean).join(' · ') : undefined}
      onSubmit={(e) => {
        e.preventDefault()
        save()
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
      {quote && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CHANNELS.map((c) => {
              const missing = c.needs === 'phone' ? !phone : !email
              const on = channel === c.id
              const Icon = c.icon
              return (
                <button key={c.id} type="button" disabled={missing} aria-pressed={on} onClick={() => setChannel(c.id)} className={cn('flex h-10 items-center justify-center gap-1.5 rounded-full text-[12.5px] font-semibold disabled:opacity-40', on ? 'bg-[var(--sys-blue)] text-white' : 'bg-[var(--tint-2)] text-ink')}>
                  <Icon size={14} /> {c.id}
                </button>
              )
            })}
          </div>
          <Field label="Message">
            <TextArea rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <Field label="Status" hint="Saved with this contact. Converted quotations stay on the booking.">
            <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} disabled={quote.status === 'Converted'} className="h-11 w-full rounded-[12px] bg-[var(--pt-field,var(--tint-2))] px-3 text-[14px] outline-none ring-1 ring-inset ring-[var(--hair)]">
              {choices.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Field>
          <p className="text-[12.5px] text-muted">{channel === 'Call' ? phone || 'No phone number' : channel === 'Email' ? email || 'No email' : phone || 'No phone number'}</p>
        </div>
      )}
    </Sheet>
  )
}
