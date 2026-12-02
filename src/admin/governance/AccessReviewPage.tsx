import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ClipboardCheck, ShieldAlert, UserX } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import { accessReview, recordReview, type ReviewRow } from '../governanceApi'
import { Button, Empty, Field, FilterSelect, SelectInput, Sheet, StatTiles, Table, TextArea } from '../ui'
import { ErrorLine, Muted, Pill, ago, brandName, fmtDateTime } from './common'

const LEVEL_COLOR = { info: 'var(--sys-gray)', warning: 'var(--sys-orange)', risk: 'var(--sys-red)' } as const
const RISK_LABEL = { ok: 'No issues', warning: 'Needs a look', risk: 'High risk' } as const

/** Access review (Part 38.9, 38.66, 38.67): excessive privileges, dormant accounts, movers. */
export default function AccessReviewPage() {
  const { session } = useAdmin()
  const [rows, setRows] = useState<ReviewRow[] | null>(null)
  const [error, setError] = useState('')
  const [risk, setRisk] = useState('')
  const [open, setOpen] = useState<ReviewRow | null>(null)
  const load = useCallback(() => {
    accessReview()
      .then((data) => {
        setRows(data)
        setError('')
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Access review couldn’t be loaded'))
  }, [])
  useEffect(() => load(), [load])
  const shown = useMemo(() => (rows ?? []).filter((r) => !risk || r.risk === risk).sort((a, b) => ['risk', 'warning', 'ok'].indexOf(a.risk) - ['risk', 'warning', 'ok'].indexOf(b.risk)), [rows, risk])
  const has = (code: string) => (rows ?? []).filter((r) => r.findings.some((f) => f.code === code)).length

  return (
    <div className="flex flex-col gap-5">
      <StatTiles
        items={[
          { label: 'High risk', value: (rows ?? []).filter((r) => r.risk === 'risk').length, color: 'var(--sys-red)', icon: <ShieldAlert size={16} /> },
          { label: 'Need a look', value: (rows ?? []).filter((r) => r.risk === 'warning').length, color: 'var(--sys-orange)', icon: <AlertTriangle size={16} /> },
          { label: 'Inactive 30+ days', value: has('inactive_30') + has('inactive_90'), color: 'var(--sys-gray)', icon: <UserX size={16} /> },
          { label: 'Changed since review', value: has('changed_since_review'), color: 'var(--sys-blue)', icon: <ClipboardCheck size={16} /> },
        ]}
      />
      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect value={risk} onChange={(e) => setRisk(e.target.value)} aria-label="Risk">
            <option value="">Everyone</option>
            <option value="risk">High risk</option>
            <option value="warning">Needs a look</option>
            <option value="ok">No issues</option>
          </FilterSelect>
          <Muted>Record a decision for each person. Someone else must review your own access.</Muted>
        </div>
        <ErrorLine text={error} />
        <div className="mt-3">
          <Table minWidth={900} head={['Person', 'Role', 'Brands', 'Findings', 'Last sign-in', 'Last reviewed', '']} empty={rows && !shown.length && <Empty>Nobody to review.</Empty>}>
            {shown.map((r) => (
              <tr key={r.staffId}>
                <td>
                  <span className="block font-medium">{r.name}</span>
                  <span className="block text-[11.5px] text-muted">
                    @{r.username} · {r.status.toLowerCase()}
                  </span>
                </td>
                <td>{r.role}</td>
                <td className="max-w-[160px] truncate">{r.brands.map(brandName).join(', ') || '—'}</td>
                <td>
                  <span className="flex max-w-[340px] flex-wrap gap-1">
                    {r.findings.length ? r.findings.map((f) => <Pill key={f.code} color={LEVEL_COLOR[f.level]}>{f.label}</Pill>) : <Pill color="var(--sys-green)">{RISK_LABEL.ok}</Pill>}
                  </span>
                </td>
                <td className="whitespace-nowrap text-muted">{r.lastLoginAt ? ago(r.lastLoginAt) : 'Never'}</td>
                <td className="whitespace-nowrap text-muted">{r.lastReviewedAt ? fmtDateTime(r.lastReviewedAt) : 'Never'}</td>
                <td className="text-right">
                  <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" disabled={r.staffId === session?.apiId} onClick={() => setOpen(r)}>
                    Review
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
          {!rows && !error && <Muted>Loading…</Muted>}
        </div>
      </Reveal>
      {open && (
        <ReviewSheet
          key={open.staffId}
          row={open}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null)
            load()
          }}
        />
      )}
    </div>
  )
}

function ReviewSheet({ row, onClose, onSaved }: { row: ReviewRow; onClose: () => void; onSaved: () => void }) {
  const [decision, setDecision] = useState<'KEEP' | 'MODIFY' | 'REVOKE'>(row.risk === 'risk' ? 'MODIFY' : 'KEEP')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const noteNeeded = decision !== 'KEEP' && note.trim().length < 3

  async function save() {
    if (busy || noteNeeded) return
    setBusy(true)
    setError('')
    try {
      await recordReview(row.staffId, decision, note.trim())
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t record the review')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Review ${row.name}`}
      sub={`${row.role} · ${row.brands.map(brandName).join(', ') || 'no brands'}`}
      onSubmit={() => void save()}
      footer={
        <>
          <Button variant="plain" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || noteNeeded}>
            {busy ? 'Saving…' : 'Record review'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5">
          {row.findings.length ? row.findings.map((f) => <Pill key={f.code} color={LEVEL_COLOR[f.level]}>{f.label}</Pill>) : <Pill color="var(--sys-green)">No issues found</Pill>}
        </div>
        <Field label="Decision" hint="Recording a decision marks the person as reviewed today. Make the change itself under Admin Users.">
          <SelectInput value={decision} onChange={(e) => setDecision(e.target.value as typeof decision)}>
            <option value="KEEP">Keep access as it is</option>
            <option value="MODIFY">Access needs changing</option>
            <option value="REVOKE">Access should be revoked</option>
          </SelectInput>
        </Field>
        <Field label="Note" hint={decision === 'KEEP' ? 'Optional' : 'Required: what should change and why'} error={note && noteNeeded ? 'At least 3 characters' : undefined}>
          <TextArea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <ErrorLine text={error} />
      </div>
    </Sheet>
  )
}
