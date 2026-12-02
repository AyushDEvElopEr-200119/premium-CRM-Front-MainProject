import { useState } from 'react'
import { ExternalLink, Mail, MessageCircle, Plus } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import { BrandPicker } from '../BrandPicker'
import {
  SOCIAL_CHANNELS,
  deleteMessage,
  deletePost,
  getMessage,
  listCampaigns,
  listMessages,
  listPosts,
  listSegments,
  markDelivery,
  messageStep,
  postStep,
  saveMessage,
  savePost,
  type Message,
  type SocialPost,
} from '../marketingApi'
import { Button, Chip, Confirm, Empty, Field, Input, MultiSelect, SelectInput, Sheet, Table, TextArea } from '../ui'
import { ErrorLine, FLOW_COLOR, Muted, brandLabel, fmtDateTime, fromLocalInput, titleCase, toLocalInput, useBrandScope, useLoad } from './common'

const render = (template: string, name: string) => template.replace(/\{\{\s*first_name\s*\}\}/gi, name.split(/\s+/)[0] ?? '').replace(/\{\{\s*name\s*\}\}/gi, name)

/** Email and WhatsApp campaigns (Part 28.26, 28.27). */
export function MessagesPage() {
  const { brand, showBrand } = useBrandScope()
  const list = useLoad(() => listMessages(brand), brand)
  const segments = useLoad(() => listSegments(brand), brand)
  const [edit, setEdit] = useState<Message | 'new' | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const segName = (id: number | null) => segments.data?.find((s) => s.id === id)?.name ?? '—'

  return (
    <Reveal className="glass rounded-[22px] p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Muted>Messages go only to people in the audience who agreed to that channel. Email is sent by the server; WhatsApp is sent by you from the recipient list.</Muted>
        <Button className="ml-auto h-9 px-3.5" onClick={() => setEdit('new')}>
          <Plus size={15} /> New message
        </Button>
      </div>
      <ErrorLine text={list.error} />
      <div className="mt-3">
        <Table minWidth={860} head={['Message', ...(showBrand ? ['Brand'] : []), 'Channel', 'Audience', 'Send', 'Recipients', 'Status']} empty={list.data && !list.data.length && <Empty>No messages yet.</Empty>}>
          {(list.data ?? []).map((m) => (
            <tr key={m.id} className="cursor-pointer" onClick={() => (m.status === 'DRAFT' ? setEdit(m) : setOpen(m.id))}>
              <td>
                <span className="block font-medium">{m.name}</span>
                {m.subject && <span className="block text-[11.5px] text-muted">{m.subject}</span>}
              </td>
              {showBrand && <td>{brandLabel(m.brand)}</td>}
              <td>{m.kind === 'EMAIL' ? <><Mail size={13} className="mr-1 inline" />Email</> : <><MessageCircle size={13} className="mr-1 inline" />WhatsApp</>}</td>
              <td>{segName(m.segmentId)}</td>
              <td className="whitespace-nowrap text-muted">{m.sentAt ? `Sent ${fmtDateTime(m.sentAt)}` : m.scheduledAt ? fmtDateTime(m.scheduledAt) : '—'}</td>
              <td className="tabular-nums">
                {m.recipients ? `${m.delivered}/${m.recipients}` : '—'}
                {m.skipped > 0 && <span className="block text-[11px] text-muted">{m.skipped} without consent</span>}
                {m.failed > 0 && <span className="block text-[11px] text-[var(--sys-red)]">{m.failed} failed</span>}
              </td>
              <td>
                <Chip color={FLOW_COLOR[m.status] ?? 'var(--sys-gray)'}>{titleCase(m.status)}</Chip>
              </td>
            </tr>
          ))}
        </Table>
      </div>
      {edit && (
        <MessageForm
          key={edit === 'new' ? 'new' : edit.id}
          message={edit === 'new' ? null : edit}
          segments={segments.data ?? []}
          onClose={() => setEdit(null)}
          onSaved={(id) => {
            setEdit(null)
            list.reload()
            setOpen(id)
          }}
        />
      )}
      {open && <MessageSheet key={open} id={open} onClose={() => setOpen(null)} onChanged={list.reload} onEdit={(m) => { setOpen(null); setEdit(m) }} />}
    </Reveal>
  )
}

function MessageForm({ message, segments, onClose, onSaved }: { message: Message | null; segments: { id: number; name: string; brand: string }[]; onClose: () => void; onSaved: (id: number) => void }) {
  const { brand: header } = useBrandScope()
  const [brand, setBrand] = useState<unknown>(message?.brand)
  const [d, setD] = useState({ kind: message?.kind ?? 'EMAIL', name: message?.name ?? '', segmentId: message?.segmentId ? String(message.segmentId) : '', campaignCode: message?.campaignCode ?? '', subject: message?.subject ?? '', body: message?.body ?? 'Hello {{first_name}},\n\n', scheduledAt: toLocalInput(message?.scheduledAt) })
  const campaigns = useLoad(() => listCampaigns(header), header)
  const [error, setError] = useState('')
  const [remove, setRemove] = useState(false)
  const b = message?.brand ?? (typeof brand === 'string' ? brand : '')
  const mine = segments.filter((s) => !b || s.brand === b)

  async function save() {
    setError('')
    try {
      const saved = await saveMessage(message?.id ?? null, { ...(message ? {} : { brand: String(brand ?? '') || undefined }), kind: d.kind, name: d.name.trim(), segmentId: d.segmentId ? Number(d.segmentId) : undefined, campaignCode: d.campaignCode || undefined, subject: d.subject.trim() || undefined, body: d.body, scheduledAt: fromLocalInput(d.scheduledAt) ?? undefined })
      onSaved(saved.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save')
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={message ? `Edit ${message.name}` : 'New message'}
      width={640}
      onSubmit={() => void save()}
      footer={
        <>
          {message && (
            <Button variant="danger" onClick={() => setRemove(true)}>
              Delete
            </Button>
          )}
          <Button variant="plain" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={d.name.trim().length < 2 || !d.body.trim()}>
            Save draft
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <ErrorLine text={error} />
        {!message && (
          <div className="sm:col-span-2">
            <BrandPicker id="message-brand" value={brand} onChange={setBrand} />
          </div>
        )}
        <Field label="Channel">
          <SelectInput value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as 'EMAIL' | 'WHATSAPP' })}>
            <option value="EMAIL">Email</option>
            <option value="WHATSAPP">WhatsApp</option>
          </SelectInput>
        </Field>
        <Field label="Name" hint="For your list only">
          <Input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
        </Field>
        <Field label="Audience">
          <SelectInput value={d.segmentId} onChange={(e) => setD({ ...d, segmentId: e.target.value })}>
            <option value="">Choose before approval</option>
            {mine.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Campaign" hint="Optional">
          <SelectInput value={d.campaignCode} onChange={(e) => setD({ ...d, campaignCode: e.target.value })}>
            <option value="">None</option>
            {(campaigns.data ?? [])
              .filter((c) => !b || c.brand === b)
              .map((c) => (
                <option key={c.id} value={c.code}>
                  {c.name}
                </option>
              ))}
          </SelectInput>
        </Field>
        {d.kind === 'EMAIL' && (
          <Field label="Subject" className="sm:col-span-2">
            <Input value={d.subject} onChange={(e) => setD({ ...d, subject: e.target.value })} />
          </Field>
        )}
        <Field label="Message" hint="{{first_name}} and {{name}} are filled in for each person. An unsubscribe line is added to emails." className="sm:col-span-2">
          <TextArea rows={8} value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} />
        </Field>
        <Field label="Send at" hint="Optional: schedule after approval">
          <Input type="datetime-local" value={d.scheduledAt} onChange={(e) => setD({ ...d, scheduledAt: e.target.value })} />
        </Field>
      </div>
      <Confirm open={remove} title={`Delete ${message?.name}?`} confirmLabel="Delete" danger onClose={() => setRemove(false)} onConfirm={() => void deleteMessage(message!.id).then(onClose).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Couldn’t delete'))} />
    </Sheet>
  )
}

function MessageSheet({ id, onClose, onChanged, onEdit }: { id: number; onClose: () => void; onChanged: () => void; onEdit: (m: Message) => void }) {
  const { notify } = useAdmin()
  const m = useLoad(() => getMessage(id), id)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [when, setWhen] = useState('')
  const msg = m.data

  async function run(label: string, task: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await task()
      notify(label)
      m.reload()
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={onClose} title={msg?.name ?? 'Message'} sub={msg ? `${msg.kind === 'EMAIL' ? 'Email' : 'WhatsApp'} · ${titleCase(msg.status)}` : undefined} width={680} footer={<Button variant="plain" className="ml-auto" onClick={onClose}>Close</Button>}>
      {!msg ? (
        <Muted>{m.error || 'Loading…'}</Muted>
      ) : (
        <div className="flex flex-col gap-4">
          <ErrorLine text={error} />
          <div className="flex flex-wrap gap-2">
            {msg.status === 'DRAFT' && (
              <>
                <Button className="h-8 px-3 text-[12.5px]" disabled={busy} onClick={() => void run('Message approved', () => messageStep(id, 'approve'))}>
                  Approve
                </Button>
                <Button variant="plain" className="h-8 px-3 text-[12.5px]" onClick={() => onEdit(msg)}>
                  Edit
                </Button>
              </>
            )}
            {(msg.status === 'APPROVED' || msg.status === 'SCHEDULED') && (
              <>
                <Button className="h-8 px-3 text-[12.5px]" disabled={busy} onClick={() => void run(msg.kind === 'EMAIL' ? 'Sending: emails are going out' : 'Recipient list ready', () => messageStep(id, 'send'))}>
                  Send now
                </Button>
                {msg.status === 'APPROVED' && (
                  <>
                    <Input type="datetime-local" aria-label="Send at" className="h-8 w-auto" value={when || toLocalInput(msg.scheduledAt)} onChange={(e) => setWhen(e.target.value)} />
                    <Button variant="plain" className="h-8 px-3 text-[12.5px]" disabled={busy} onClick={() => void run('Scheduled', () => messageStep(id, 'schedule', fromLocalInput(when || toLocalInput(msg.scheduledAt)) ?? undefined))}>
                      Schedule
                    </Button>
                  </>
                )}
                <Button variant="plain" className="h-8 px-3 text-[12.5px]" disabled={busy} onClick={() => void run('Back to draft', () => messageStep(id, 'revise'))}>
                  Revise
                </Button>
                <Button variant="danger" className="h-8 px-3 text-[12.5px]" disabled={busy} onClick={() => void run('Cancelled', () => messageStep(id, 'cancel'))}>
                  Cancel
                </Button>
              </>
            )}
          </div>
          {msg.approvedBy && <Muted>Approved by {msg.approvedBy}</Muted>}
          <div className="rounded-[16px] bg-[var(--fill)] p-3.5">
            {msg.subject && <p className="mb-2 font-semibold">{msg.subject}</p>}
            <p className="whitespace-pre-wrap text-[13px]">{msg.body}</p>
          </div>
          {msg.recipients > 0 && (
            <>
              <div className="flex flex-wrap gap-2">
                <Chip color="var(--sys-blue)">{msg.recipients} recipients</Chip>
                <Chip color="var(--sys-green)">{msg.delivered} sent</Chip>
                {msg.failed > 0 && <Chip color="var(--sys-red)">{msg.failed} failed</Chip>}
                {msg.skipped > 0 && <Chip color="var(--sys-gray)">{msg.skipped} left out: no consent</Chip>}
              </div>
              <Table minWidth={560} head={['Name', 'Contact', 'Status', '']}>
                {msg.deliveries.map((d) => (
                  <tr key={d.id}>
                    <td className="font-medium">{d.name}</td>
                    <td className="text-muted">{d.contact}</td>
                    <td>
                      <Chip color={d.status === 'SENT' ? 'var(--sys-green)' : d.status === 'FAILED' ? 'var(--sys-red)' : 'var(--sys-orange)'}>{d.status === 'MANUAL' ? 'To send' : titleCase(d.status)}</Chip>
                      {d.error && <span className="block text-[11px] text-muted">{d.error}</span>}
                    </td>
                    <td className="text-right">
                      {d.status === 'MANUAL' && (
                        <span className="inline-flex gap-1.5">
                          <a className="inline-flex h-7 items-center gap-1 rounded-full bg-[var(--fill)] px-2.5 text-[11.5px] font-medium" href={`https://wa.me/${d.contact.replace(/[^\d]/g, '')}?text=${encodeURIComponent(render(msg.body, d.name))}`} target="_blank" rel="noreferrer">
                            <ExternalLink size={12} /> Open WhatsApp
                          </a>
                          <Button className="h-7 px-2.5 text-[11.5px]" disabled={busy} onClick={() => void run('Marked sent', () => markDelivery(d.id, 'SENT'))}>
                            Sent
                          </Button>
                          <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" disabled={busy} onClick={() => void run('Marked failed', () => markDelivery(d.id, 'FAILED', 'Could not be sent'))}>
                            Failed
                          </Button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </Table>
            </>
          )}
        </div>
      )}
    </Sheet>
  )
}

const SOCIAL_STEPS: Record<string, { action: string; label: string; reason?: boolean; danger?: boolean; publish?: boolean; schedule?: boolean }[]> = {
  DRAFT: [{ action: 'submit', label: 'Send for review' }, { action: 'archive', label: 'Archive', danger: true }],
  REVIEW: [{ action: 'approve', label: 'Approve' }, { action: 'reject', label: 'Request changes', reason: true, danger: true }],
  APPROVED: [{ action: 'schedule', label: 'Schedule', schedule: true }, { action: 'publish', label: 'Mark published', publish: true }],
  SCHEDULED: [{ action: 'publish', label: 'Mark published', publish: true }, { action: 'archive', label: 'Archive', danger: true }],
  PUBLISHED: [{ action: 'archive', label: 'Archive', danger: true }],
  ARCHIVED: [],
}

/** Social content calendar (Part 28.20 to 28.22). Posting on the networks is done by staff, then recorded here. */
export function SocialPage() {
  const { brand, showBrand } = useBrandScope()
  const { notify } = useAdmin()
  const list = useLoad(() => listPosts(brand), brand)
  const [edit, setEdit] = useState<SocialPost | 'new' | null>(null)
  const [act, setAct] = useState<{ post: SocialPost; step: (typeof SOCIAL_STEPS)[string][number] } | null>(null)
  const [extra, setExtra] = useState('')
  const [error, setError] = useState('')
  const groups = new Map<string, SocialPost[]>()
  for (const p of list.data ?? []) {
    const key = p.scheduledAt ? p.scheduledAt.slice(0, 10) : 'Not scheduled'
    groups.set(key, [...(groups.get(key) ?? []), p])
  }

  async function step(post: SocialPost, s: (typeof SOCIAL_STEPS)[string][number], value?: string) {
    setError('')
    try {
      await postStep(post.id, s.action, s.reason ? { reason: value } : s.schedule ? { scheduledAt: fromLocalInput(value ?? '') ?? undefined } : s.publish ? { publishedUrl: value } : {})
      notify(`${s.label}: done`)
      setAct(null)
      list.reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work')
    }
  }

  return (
    <Reveal className="glass rounded-[22px] p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Muted>Plan posts, get them approved, then post them on the network and mark them published.</Muted>
        <Button className="ml-auto h-9 px-3.5" onClick={() => setEdit('new')}>
          <Plus size={15} /> New post
        </Button>
      </div>
      <ErrorLine text={list.error || error} />
      {list.data && !list.data.length && <Empty>No posts planned.</Empty>}
      <div className="mt-3 flex flex-col gap-4">
        {[...groups.entries()].map(([day, posts]) => (
          <section key={day}>
            <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">{day === 'Not scheduled' ? day : new Date(`${day}T12:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
            <ul className="flex flex-col gap-2">
              {posts.map((p) => (
                <li key={p.id} className="rounded-[16px] border border-[var(--hair)] p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip color={FLOW_COLOR[p.status] ?? 'var(--sys-gray)'}>{titleCase(p.status)}</Chip>
                    <span className="text-[12.5px] font-medium">{p.channels.join(', ')}</span>
                    {showBrand && <span className="text-[12px] text-muted">{brandLabel(p.brand)}</span>}
                    {p.scheduledAt && <span className="text-[12px] text-muted">{fmtDateTime(p.scheduledAt)}</span>}
                    {p.campaignCode && <span className="font-mono text-[11px] text-muted">{p.campaignCode}</span>}
                  </div>
                  <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-[13px]">{p.caption}</p>
                  {p.statusReason && p.status === 'DRAFT' && <p className="mt-1 text-[12px] text-[var(--sys-orange)]">Changes requested: {p.statusReason}</p>}
                  {p.publishedUrl && (
                    <a className="mt-1 inline-flex items-center gap-1 text-[12px] text-[var(--sys-blue)]" href={p.publishedUrl} target="_blank" rel="noreferrer">
                      <ExternalLink size={12} /> View post
                    </a>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {p.status !== 'PUBLISHED' && p.status !== 'ARCHIVED' && (
                      <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" onClick={() => setEdit(p)}>
                        Edit
                      </Button>
                    )}
                    {(SOCIAL_STEPS[p.status] ?? []).map((s) => (
                      <Button
                        key={s.action}
                        variant={s.danger ? 'danger' : 'plain'}
                        className="h-7 px-2.5 text-[11.5px]"
                        onClick={() => {
                          if (s.reason || s.schedule || s.publish) {
                            setAct({ post: p, step: s })
                            setExtra(s.schedule ? toLocalInput(p.scheduledAt) : '')
                          } else void step(p, s)
                        }}
                      >
                        {s.label}
                      </Button>
                    ))}
                  </div>
                  {act?.post.id === p.id && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {act.step.schedule ? (
                        <Input type="datetime-local" aria-label="Post at" className="h-8 w-auto" value={extra} onChange={(e) => setExtra(e.target.value)} />
                      ) : (
                        <Input className="h-8 flex-1" aria-label={act.step.reason ? 'What needs changing' : 'Link to the post'} placeholder={act.step.reason ? 'What needs changing' : 'Link to the post (optional)'} value={extra} onChange={(e) => setExtra(e.target.value)} />
                      )}
                      <Button className="h-8 px-3 text-[12px]" disabled={(!!act.step.reason && extra.trim().length < 3) || (!!act.step.schedule && !extra)} onClick={() => void step(p, act.step, extra)}>
                        {act.step.label}
                      </Button>
                      <Button variant="plain" className="h-8 px-3 text-[12px]" onClick={() => setAct(null)}>
                        Cancel
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {edit && <PostForm key={edit === 'new' ? 'new' : edit.id} post={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); list.reload() }} />}
    </Reveal>
  )
}

function PostForm({ post, onClose, onSaved }: { post: SocialPost | null; onClose: () => void; onSaved: () => void }) {
  const { brand: header } = useBrandScope()
  const campaigns = useLoad(() => listCampaigns(header), header)
  const [brand, setBrand] = useState<unknown>(post?.brand)
  const [d, setD] = useState({ channels: post?.channels ?? ['Instagram'], caption: post?.caption ?? '', assets: (post?.assets ?? []).join('\n'), campaignCode: post?.campaignCode ?? '', scheduledAt: toLocalInput(post?.scheduledAt) })
  const [error, setError] = useState('')
  const [remove, setRemove] = useState(false)
  async function save() {
    setError('')
    try {
      await savePost(post?.id ?? null, { ...(post ? {} : { brand: String(brand ?? '') || undefined }), channels: d.channels, caption: d.caption, assets: d.assets.split('\n').map((a) => a.trim()).filter(Boolean), campaignCode: d.campaignCode || undefined, scheduledAt: fromLocalInput(d.scheduledAt) ?? undefined })
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save')
    }
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={post ? 'Edit post' : 'New post'}
      sub={post && post.status !== 'DRAFT' ? 'Saving a change sends the post back to draft for review' : undefined}
      width={600}
      onSubmit={() => void save()}
      footer={
        <>
          {post?.status === 'DRAFT' && (
            <Button variant="danger" onClick={() => setRemove(true)}>
              Delete
            </Button>
          )}
          <Button variant="plain" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!d.caption.trim() || !d.channels.length}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <ErrorLine text={error} />
        {!post && <BrandPicker id="post-brand" value={brand} onChange={setBrand} />}
        <Field label="Networks">
          <MultiSelect label="Networks" options={SOCIAL_CHANNELS.map((c) => ({ id: c, label: c }))} value={d.channels} onChange={(v) => setD({ ...d, channels: v })} />
        </Field>
        <Field label="Caption">
          <TextArea rows={6} value={d.caption} onChange={(e) => setD({ ...d, caption: e.target.value })} />
        </Field>
        <Field label="Images and videos" hint="One media library link per line">
          <TextArea rows={2} value={d.assets} onChange={(e) => setD({ ...d, assets: e.target.value })} />
        </Field>
        <Field label="Campaign" hint="Optional">
          <SelectInput value={d.campaignCode} onChange={(e) => setD({ ...d, campaignCode: e.target.value })}>
            <option value="">None</option>
            {(campaigns.data ?? []).map((c) => (
              <option key={c.id} value={c.code}>
                {c.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Planned for">
          <Input type="datetime-local" value={d.scheduledAt} onChange={(e) => setD({ ...d, scheduledAt: e.target.value })} />
        </Field>
      </div>
      <Confirm open={remove} title="Delete this post?" confirmLabel="Delete" danger onClose={() => setRemove(false)} onConfirm={() => void deletePost(post!.id).then(onSaved).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Couldn’t delete'))} />
    </Sheet>
  )
}
