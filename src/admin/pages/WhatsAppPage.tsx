import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, CheckCheck, MessageCirclePlus, Send } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import type { Rec } from '../types'
import { Button, Field, Initials, SearchBox, SelectInput, Sheet, fmtTime, fmtDay } from '../ui'
import { cn } from '../../components/ui'

const nowIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
const templates = ['Your chauffeur is on the way.', 'Your driver has arrived and is waiting at the pickup point.', 'Thanks for travelling with Premium Transfers!', 'Please confirm your availability for tomorrow.']

/** WhatsApp Messaging: conversations with customers and drivers. */
export default function WhatsAppPage() {
  const { data, actions } = useAdmin()
  const msgs = data.records.whatsapp ?? []
  const [active, setActive] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [newChat, setNewChat] = useState(false)
  const [contact, setContact] = useState('')
  const [draftContacts, setDraftContacts] = useState<{ contact: string; phone: string }[]>([])
  const end = useRef<HTMLDivElement>(null)

  const threads = [
    ...Object.values(
      msgs.reduce<Record<string, Rec[]>>((m, r) => {
        ;(m[String(r.contact)] ??= []).push(r)
        return m
      }, {}),
    ).map((list) => {
      const sorted = list.slice().sort((a, b) => String(a.at).localeCompare(String(b.at)))
      return { contact: String(sorted[0].contact), phone: String(sorted[0].phone), list: sorted, last: sorted[sorted.length - 1], unread: sorted.filter((m) => !m.outgoing && !m.read).length }
    }),
    ...draftContacts.filter((c) => !msgs.some((m) => m.contact === c.contact)).map((c) => ({ ...c, list: [] as Rec[], last: null as Rec | null, unread: 0 })),
  ]
    .filter((t) => !query || t.contact.toLowerCase().includes(query.toLowerCase()) || t.phone.includes(query))
    .sort((a, b) => String(b.last?.at ?? '9').localeCompare(String(a.last?.at ?? '9')))
  const thread = threads.find((t) => t.contact === active)

  // opening a conversation marks its messages read
  useEffect(() => {
    if (!thread) return
    thread.list.filter((m) => !m.outgoing && !m.read).forEach((m) => actions.saveRecord('whatsapp', { ...m, read: true }, ''))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])
  useEffect(() => {
    // scroll only the message list, not the page
    const box = end.current?.parentElement?.parentElement
    if (box) box.scrollTop = box.scrollHeight
  }, [active, thread?.list.length])

  function send(body = text) {
    if (!thread || !body.trim()) return
    actions.saveRecord('whatsapp', { id: 0, contact: thread.contact, phone: thread.phone, outgoing: true, text: body.trim(), at: nowIso(), read: true }, '')
    setText('')
  }

  const people = [...data.drivers.map((d) => ({ contact: d.name, phone: d.phone, kind: 'Driver' })), ...data.customers.map((c) => ({ contact: c.name, phone: c.phone, kind: 'Customer' }))]

  return (
    <Reveal>
      <section className="glass flex h-[calc(100vh-190px)] min-h-[520px] overflow-hidden rounded-[26px]">
        <aside className={cn('flex w-full flex-col border-r border-[var(--hair)] md:w-[320px] md:shrink-0', thread && 'hidden md:flex')}>
          <div className="flex items-center gap-2 p-3">
            <SearchBox value={query} onChange={setQuery} placeholder="Search chats" className="!max-w-none" />
            <button type="button" aria-label="New chat" onClick={() => setNewChat(true)} className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--sys-green)] text-white">
              <MessageCirclePlus size={16} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
            {threads.map((t) => (
              <button key={t.contact} type="button" onClick={() => setActive(t.contact)} className={cn('flex w-full items-center gap-3 rounded-[14px] p-2.5 text-left hover:bg-[var(--tint-2)]', active === t.contact && 'bg-[var(--tint-2)]')}>
                <Initials name={t.contact} size={40} color="var(--sys-green)" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate text-[13.5px] font-semibold">{t.contact}</span>
                    {t.last && <span className="ml-auto shrink-0 text-[11px] text-muted">{fmtTime(String(t.last.at))}</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[12px] text-muted">{t.last ? `${t.last.outgoing ? 'You: ' : ''}${String(t.last.text)}` : 'No messages yet'}</span>
                    {t.unread > 0 && <span className="ml-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-[var(--sys-green)] px-1.5 text-[10.5px] font-bold text-white">{t.unread}</span>}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </aside>

        <div className={cn('min-w-0 flex-1 flex-col', thread ? 'flex' : 'hidden md:flex')}>
          {thread ? (
            <>
              <header className="flex items-center gap-3 border-b border-[var(--hair)] p-3">
                <button type="button" aria-label="Back to chats" onClick={() => setActive(null)} className="grid size-8 place-items-center rounded-full bg-[var(--tint-2)] md:hidden">
                  <ArrowLeft size={16} />
                </button>
                <Initials name={thread.contact} size={36} color="var(--sys-green)" />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">{thread.contact}</p>
                  <p className="text-[11.5px] text-muted">{thread.phone}</p>
                </div>
              </header>
              <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--tint-1)] p-4">
                <div className="flex flex-col gap-2">
                  {thread.list.map((m, i) => {
                    const showDay = i === 0 || String(thread.list[i - 1].at).slice(0, 10) !== String(m.at).slice(0, 10)
                    return (
                      <div key={m.id} className="flex flex-col">
                        {showDay && <span className="mx-auto my-2 rounded-full bg-[var(--tint-2)] px-3 py-1 text-[11px] font-medium text-muted">{fmtDay(String(m.at))}</span>}
                        <div className={cn('max-w-[78%] rounded-[16px] px-3 py-2 text-[13px] shadow-[0_1px_1px_rgba(0,0,0,.06)]', m.outgoing ? 'self-end rounded-br-[6px] bg-[color-mix(in_srgb,var(--sys-green)_22%,var(--raised))]' : 'self-start rounded-bl-[6px] bg-[var(--raised)]')}>
                          {String(m.text)}
                          <span className="ml-2 inline-flex translate-y-0.5 items-center gap-0.5 text-[10.5px] text-muted">
                            {fmtTime(String(m.at))}
                            {m.outgoing && (m.read ? <CheckCheck size={12} className="text-[var(--sys-blue)]" /> : <Check size={12} />)}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                  <div ref={end} />
                </div>
              </div>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 pt-2">
                {templates.map((t) => (
                  <button key={t} type="button" onClick={() => send(t)} className="shrink-0 rounded-full bg-[var(--tint-2)] px-3 py-1.5 text-[11.5px] font-medium hover:bg-[var(--tint-3)]">
                    {t}
                  </button>
                ))}
              </div>
              <form
                className="flex items-center gap-2 p-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  send()
                }}
              >
                <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message" aria-label="Message" className="h-10 min-w-0 flex-1 rounded-full bg-[var(--tint-2)] px-4 text-[13px] outline-none placeholder:text-muted focus:ring-1 focus:ring-[var(--sys-green)]" />
                <button type="submit" disabled={!text.trim()} aria-label="Send" className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--sys-green)] text-white disabled:opacity-40">
                  <Send size={16} />
                </button>
              </form>
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-8 text-center text-[13px] text-muted">Choose a chat, or start a new one.</div>
          )}
        </div>
      </section>

      <Sheet
        open={newChat}
        onClose={() => setNewChat(false)}
        title="New chat"
        onSubmit={() => {
          const p = people.find((x) => x.contact === contact)
          if (!p) return
          setDraftContacts((d) => [...d, { contact: p.contact, phone: p.phone }])
          setActive(p.contact)
          setNewChat(false)
        }}
        footer={
          <>
            <Button variant="plain" className="ml-auto" onClick={() => setNewChat(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!contact}>
              Start chat
            </Button>
          </>
        }
      >
        <Field label="Driver or customer">
          <SelectInput value={contact} onChange={(e) => setContact(e.target.value)}>
            <option value="">Choose…</option>
            {people.map((p) => (
              <option key={`${p.kind}-${p.contact}`} value={p.contact}>
                {p.contact} · {p.kind} · {p.phone}
              </option>
            ))}
          </SelectInput>
        </Field>
      </Sheet>
    </Reveal>
  )
}
