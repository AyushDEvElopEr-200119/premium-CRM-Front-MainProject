import { useState } from 'react'
import { Plus, Users } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import { BrandPicker } from '../BrandPicker'
import { LEAD_STAGES } from '../leads'
import { deleteSegment, listConsents, listSegments, previewSegment, saveConsent, saveSegment, type Segment, type SegmentRules } from '../marketingApi'
import { Button, Chip, Confirm, Empty, Field, FilterSelect, Input, MultiSelect, SearchBox, SelectInput, Sheet, Table, TextArea } from '../ui'
import { ErrorLine, Muted, ago, brandLabel, fmtDateTime, useBrandScope, useLoad } from './common'

const QUOTE_STATUSES = ['Any', 'Sent', 'Negotiating', 'Accepted', 'Declined', 'Expired', 'Converted']

function describe(r: SegmentRules) {
  const parts: string[] = []
  if (r.stages?.length) parts.push(`stage ${r.stages.join('/')}`)
  if (r.sources?.length) parts.push(`source ${r.sources.join('/')}`)
  if (r.quoteStatuses?.length) parts.push(`quotation ${r.quoteStatuses.join('/')}`)
  if (r.noQuote) parts.push('never quoted')
  if (r.inactiveDays) parts.push(`quiet ${r.inactiveDays}+ days`)
  if (r.newWithinDays) parts.push(`new in ${r.newWithinDays} days`)
  if (r.vip !== undefined) parts.push(r.vip ? 'VIP' : 'not VIP')
  if (r.corporate !== undefined) parts.push(r.corporate ? 'corporate' : 'not corporate')
  if (r.consent) parts.push(`${r.consent.toLowerCase()} consent`)
  return parts.join(' · ') || 'Everyone with a lead or quotation'
}

/** Audiences (Part 28.28): rules over the people who enquired with or were quoted by the brand. */
export function AudiencesPage() {
  const { brand, showBrand } = useBrandScope()
  const { data } = useAdmin()
  const list = useLoad(() => listSegments(brand), brand)
  const [edit, setEdit] = useState<Segment | 'new' | null>(null)
  const [preview, setPreview] = useState<Segment | null>(null)
  const sources = [...new Set((data.records.leadSources ?? []).map((s) => String(s.name)))]

  return (
    <Reveal className="glass rounded-[22px] p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Muted>An audience is worked out again each time it is used, so new leads join it automatically. Messages only go to people who agreed to that channel.</Muted>
        <Button className="ml-auto h-9 px-3.5" onClick={() => setEdit('new')}>
          <Plus size={15} /> New audience
        </Button>
      </div>
      <ErrorLine text={list.error} />
      <div className="mt-3">
        <Table minWidth={760} head={['Audience', ...(showBrand ? ['Brand'] : []), 'Rules', 'People', '']} empty={list.data && !list.data.length && <Empty>No audiences yet.</Empty>}>
          {(list.data ?? []).map((s) => (
            <tr key={s.id} className="cursor-pointer" onClick={() => setEdit(s)}>
              <td>
                <span className="block font-medium">{s.name}</span>
                {s.description && <span className="block text-[11.5px] text-muted">{s.description}</span>}
              </td>
              {showBrand && <td>{brandLabel(s.brand)}</td>}
              <td className="max-w-[340px] text-[12.5px] text-muted">{describe(s.rules)}</td>
              <td className="tabular-nums">
                {s.lastCount}
                {s.countedAt && <span className="block text-[11px] text-muted">{ago(s.countedAt)}</span>}
              </td>
              <td className="text-right" onClick={(e) => e.stopPropagation()}>
                <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" onClick={() => setPreview(s)}>
                  <Users size={13} /> Who is in it
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      </div>
      {edit && <SegmentSheet key={edit === 'new' ? 'new' : edit.id} segment={edit === 'new' ? null : edit} sources={sources} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); list.reload() }} />}
      {preview && <PreviewSheet segment={preview} onClose={() => { setPreview(null); list.reload() }} />}
    </Reveal>
  )
}

function SegmentSheet({ segment, sources, onClose, onSaved }: { segment: Segment | null; sources: string[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(segment?.name ?? '')
  const [description, setDescription] = useState(segment?.description ?? '')
  const [brand, setBrand] = useState<unknown>(segment?.brand)
  const [r, setR] = useState<SegmentRules>(segment?.rules ?? {})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [remove, setRemove] = useState(false)
  const tri = (v: boolean | undefined) => (v === undefined ? '' : v ? 'yes' : 'no')
  const fromTri = (v: string) => (v === '' ? undefined : v === 'yes')

  async function save() {
    setBusy(true)
    setError('')
    try {
      await saveSegment(segment?.id ?? null, { ...(segment ? {} : { brand: String(brand ?? '') || undefined }), name: name.trim(), description: description.trim(), rules: r })
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={segment ? `Edit ${segment.name}` : 'New audience'}
      width={600}
      onSubmit={() => void save()}
      footer={
        <>
          {segment && (
            <Button variant="danger" onClick={() => setRemove(true)}>
              Delete
            </Button>
          )}
          <Button variant="plain" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || name.trim().length < 2}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <ErrorLine text={error} />
        {!segment && (
          <div className="sm:col-span-2">
            <BrandPicker id="segment-brand" value={brand} onChange={setBrand} />
          </div>
        )}
        <Field label="Name" className="sm:col-span-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Heathrow customers, quiet for 6 months" />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <TextArea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field label="Lead stage" className="sm:col-span-2">
          <MultiSelect label="Lead stage" options={LEAD_STAGES.map((s) => ({ id: s, label: s }))} value={r.stages ?? []} onChange={(v) => setR({ ...r, stages: v })} placeholder="Any stage" />
        </Field>
        <Field label="Lead source" className="sm:col-span-2">
          <MultiSelect label="Lead source" options={sources.map((s) => ({ id: s, label: s }))} value={r.sources ?? []} onChange={(v) => setR({ ...r, sources: v })} placeholder="Any source" />
        </Field>
        <Field label="Quotation" className="sm:col-span-2">
          <MultiSelect label="Quotation" options={QUOTE_STATUSES.map((s) => ({ id: s, label: s }))} value={r.quoteStatuses ?? []} onChange={(v) => setR({ ...r, quoteStatuses: v, noQuote: v.length ? undefined : r.noQuote })} placeholder="Any, or none" />
        </Field>
        <Field label="Never had a quotation">
          <SelectInput value={r.noQuote ? 'yes' : ''} onChange={(e) => setR({ ...r, noQuote: e.target.value === 'yes' || undefined, quoteStatuses: e.target.value === 'yes' ? [] : r.quoteStatuses })}>
            <option value="">Doesn’t matter</option>
            <option value="yes">Only people never quoted</option>
          </SelectInput>
        </Field>
        <Field label="Quiet for at least (days)" hint="No new lead or quotation">
          <Input inputMode="numeric" value={r.inactiveDays ?? ''} onChange={(e) => setR({ ...r, inactiveDays: Number(e.target.value) || undefined })} />
        </Field>
        <Field label="First seen within (days)">
          <Input inputMode="numeric" value={r.newWithinDays ?? ''} onChange={(e) => setR({ ...r, newWithinDays: Number(e.target.value) || undefined })} />
        </Field>
        <Field label="VIP">
          <SelectInput value={tri(r.vip)} onChange={(e) => setR({ ...r, vip: fromTri(e.target.value) })}>
            <option value="">Doesn’t matter</option>
            <option value="yes">VIP only</option>
            <option value="no">Not VIP</option>
          </SelectInput>
        </Field>
        <Field label="Corporate">
          <SelectInput value={tri(r.corporate)} onChange={(e) => setR({ ...r, corporate: fromTri(e.target.value) })}>
            <option value="">Doesn’t matter</option>
            <option value="yes">Corporate only</option>
            <option value="no">Not corporate</option>
          </SelectInput>
        </Field>
        <Field label="Marketing consent">
          <SelectInput value={r.consent ?? ''} onChange={(e) => setR({ ...r, consent: (e.target.value || undefined) as SegmentRules['consent'] })}>
            <option value="">Doesn’t matter</option>
            <option value="EMAIL">Agreed to email</option>
            <option value="WHATSAPP">Agreed to WhatsApp</option>
          </SelectInput>
        </Field>
      </div>
      <Confirm
        open={remove}
        title={`Delete ${segment?.name}?`}
        body="An audience used by a message that is not sent yet can't be deleted."
        confirmLabel="Delete"
        danger
        onClose={() => setRemove(false)}
        onConfirm={() =>
          void deleteSegment(segment!.id)
            .then(onSaved)
            .catch((e: unknown) => {
              setRemove(false)
              setError(e instanceof Error ? e.message : 'Couldn’t delete')
            })
        }
      />
    </Sheet>
  )
}

function PreviewSheet({ segment, onClose }: { segment: Segment; onClose: () => void }) {
  const p = useLoad(() => previewSegment(segment.id), segment.id)
  return (
    <Sheet open onClose={onClose} title={segment.name} sub={describe(segment.rules)} width={620} footer={<Button variant="plain" className="ml-auto" onClick={onClose}>Close</Button>}>
      <ErrorLine text={p.error} />
      {p.data ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Chip color="var(--sys-blue)">{p.data.count} people</Chip>
            <Chip color="var(--sys-green)">{p.data.emailConsent} can be emailed</Chip>
            <Chip color="var(--sys-teal)">{p.data.whatsappConsent} can get WhatsApp</Chip>
          </div>
          <Table minWidth={520} head={['Name', 'Email', 'Phone', 'Stage', 'Last activity']} empty={!p.data.sample.length && <Empty>Nobody matches.</Empty>}>
            {p.data.sample.map((x) => (
              <tr key={x.email}>
                <td className="font-medium">{x.name}</td>
                <td className="text-muted">{x.email}</td>
                <td className="text-muted">{x.phone || '—'}</td>
                <td>{x.stages.join(', ') || '—'}</td>
                <td className="whitespace-nowrap text-muted">{x.lastAt.replace('T', ' ')}</td>
              </tr>
            ))}
          </Table>
          {p.data.count > p.data.sample.length && <Muted>Showing the {p.data.sample.length} most recent.</Muted>}
        </div>
      ) : (
        <Muted>Working it out…</Muted>
      )}
    </Sheet>
  )
}

/** Marketing consent (Part 28.48): who agreed to what, with the full history. */
export function ConsentPage() {
  const { brand, showBrand } = useBrandScope()
  const { notify } = useAdmin()
  const [contact, setContact] = useState('')
  const list = useLoad(() => listConsents({ contact: contact.trim() || undefined, brand }), `${brand}|${contact}`)
  const [onlyCurrent, setOnlyCurrent] = useState('current')
  const [add, setAdd] = useState(false)
  const rows = (list.data ?? []).filter((r) => onlyCurrent !== 'current' || r.current)

  return (
    <Reveal className="glass rounded-[22px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={contact} onChange={setContact} placeholder="Search email or phone" className="max-w-[300px]" />
        <FilterSelect value={onlyCurrent} onChange={(e) => setOnlyCurrent(e.target.value)} aria-label="Show">
          <option value="current">Current answers</option>
          <option value="all">Full history</option>
        </FilterSelect>
        <Button className="ml-auto h-9 px-3.5" onClick={() => setAdd(true)}>
          <Plus size={15} /> Record consent
        </Button>
      </div>
      <ErrorLine text={list.error} />
      <div className="mt-3">
        <Table minWidth={760} head={['Contact', ...(showBrand ? ['Brand'] : []), 'Channel', 'Answer', 'Source', 'By', 'When']} empty={list.data && !rows.length && <Empty>No consent recorded yet. Website forms record it automatically.</Empty>}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="font-medium">{r.contact}</td>
              {showBrand && <td>{brandLabel(r.brand)}</td>}
              <td>{r.channel === 'WHATSAPP' ? 'WhatsApp' : r.channel === 'SMS' ? 'SMS' : 'Email'}</td>
              <td>
                <Chip color={r.granted ? 'var(--sys-green)' : 'var(--sys-red)'}>{r.granted ? 'Agreed' : 'Refused'}</Chip>
                {!r.current && <span className="ml-1 text-[11px] text-muted">replaced</span>}
              </td>
              <td className="text-muted">{r.source}</td>
              <td className="text-muted">{r.by || '—'}</td>
              <td className="whitespace-nowrap text-muted">{fmtDateTime(r.at)}</td>
            </tr>
          ))}
        </Table>
      </div>
      {add && (
        <ConsentSheet
          onClose={() => setAdd(false)}
          onSaved={() => {
            setAdd(false)
            notify('Consent recorded')
            list.reload()
          }}
        />
      )}
    </Reveal>
  )
}

function ConsentSheet({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [brand, setBrand] = useState<unknown>(undefined)
  const [d, setD] = useState({ contact: '', channel: 'EMAIL', granted: 'yes', note: '' })
  const [error, setError] = useState('')
  async function save() {
    setError('')
    try {
      await saveConsent({ brand: String(brand ?? ''), contact: d.contact.trim(), channel: d.channel, granted: d.granted === 'yes', note: d.note.trim() || undefined })
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save')
    }
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title="Record consent"
      sub="For a customer who told you by phone, email or in person"
      onSubmit={() => void save()}
      footer={
        <>
          <Button variant="plain" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={d.contact.trim().length < 3 || !brand}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <ErrorLine text={error} />
        <BrandPicker id="consent-brand" value={brand} onChange={setBrand} />
        <Field label="Channel">
          <SelectInput value={d.channel} onChange={(e) => setD({ ...d, channel: e.target.value })}>
            <option value="EMAIL">Email</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="SMS">SMS</option>
          </SelectInput>
        </Field>
        <Field label={d.channel === 'EMAIL' ? 'Email address' : 'Phone number'}>
          <Input value={d.contact} onChange={(e) => setD({ ...d, contact: e.target.value })} />
        </Field>
        <Field label="Answer">
          <SelectInput value={d.granted} onChange={(e) => setD({ ...d, granted: e.target.value })}>
            <option value="yes">Agreed to marketing</option>
            <option value="no">Does not want marketing</option>
          </SelectInput>
        </Field>
        <Field label="Note" hint="How they told you">
          <Input value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} />
        </Field>
      </div>
    </Sheet>
  )
}
