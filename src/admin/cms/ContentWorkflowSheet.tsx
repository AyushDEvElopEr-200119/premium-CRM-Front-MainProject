import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, History, ShieldCheck, XCircle } from 'lucide-react'
import { useAdmin } from '../store'
import type { Rec, Val } from '../types'
import { BRAND_LABEL, WORKFLOW_MOVES, contentStatusColor, contentVersions, isBrand, restoreVersion, seoCheck, type ContentVersion, type SeoIssue } from '../cmsApi'
import { Button, Chip, Field, Input, Sheet, Tabs, TextArea } from '../ui'

const fmt = (iso: unknown) => (typeof iso === 'string' && iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '')
const SKIP = new Set(['id', 'brand', 'status', 'workflow', 'version', 'updatedBy', 'updatedAt'])
const show = (v: Val | undefined) => (v == null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v))

/**
 * Review and publishing of one page, blog or SEO page (Part 28.11 to 28.16): its SEO check, the steps
 * the person may take, and every saved version with its change reason.
 */
export function ContentWorkflowSheet({ coll, row: picked, onClose }: { coll: string; row: Rec | null; onClose: () => void }) {
  const { data, session, actions, notify } = useAdmin()
  const row = useMemo(() => (picked ? ((data.records[coll] ?? []).find((r) => r.id === picked.id) ?? picked) : null), [data.records, coll, picked])
  const brand = row && isBrand(row.brand) ? row.brand : null
  const [tab, setTab] = useState<'review' | 'versions'>('review')
  const [issues, setIssues] = useState<SeoIssue[] | null>(null)
  const [versions, setVersions] = useState<ContentVersion[] | null>(null)
  const [compare, setCompare] = useState<number | null>(null)
  const [reason, setReason] = useState('')
  const [when, setWhen] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  const live = !!session?.apiId
  const canPublish = !!session?.permissions?.includes('content:publish') || session?.role === 'Super admin'
  const status = String(row?.status || 'Draft')
  const wf = (row?.workflow && typeof row.workflow === 'object' ? row.workflow : {}) as Record<string, Val>

  useEffect(() => {
    if (!row || !brand || !live) return
    let stop = false
    seoCheck(brand, coll, Number(row.id))
      .then((r) => !stop && setIssues(r.issues))
      .catch((e: unknown) => !stop && setError(e instanceof Error ? e.message : 'The SEO check could not run'))
    contentVersions(brand, coll, Number(row.id))
      .then((v) => !stop && setVersions(v))
      .catch(() => !stop && setVersions([]))
    return () => {
      stop = true
    }
    // Run again after each step, and when the row's saved version changes
  }, [brand, coll, live, row?.id, row?.version, tick]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!row) return null
  const errors = (issues ?? []).filter((i) => i.level === 'error')
  const warnings = (issues ?? []).filter((i) => i.level === 'warning')
  // Publishers (super admin, Full access to WebCMS or SEO) publish directly; others submit for someone who can.
  const moves = WORKFLOW_MOVES.filter((m) => m.from.includes(status) && (canPublish || !m.publisher) && !(canPublish && m.action === 'submit'))
  const current = versions?.find((v) => v.version === compare)

  async function step(action: (typeof WORKFLOW_MOVES)[number]) {
    if (!row) return
    setBusy(true)
    setError('')
    try {
      await actions.contentStep(coll, row, action.action, { ...(reason.trim() ? { reason: reason.trim() } : {}), ...(action.when && when ? { publishAt: new Date(when).toISOString() } : {}) })
      notify(`${action.label}: done`)
      setReason('')
      setTick((t) => t + 1)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work')
      setTick((t) => t + 1)
    } finally {
      setBusy(false)
    }
  }

  async function restore(v: number) {
    if (!row || !brand) return
    setBusy(true)
    setError('')
    try {
      const saved = await restoreVersion(brand, coll, Number(row.id), v)
      actions.applyContentRow(coll, { ...saved, brand })
      notify(`Version ${v} restored as a new change`)
      setCompare(null)
      setTick((t) => t + 1)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t restore')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={onClose} title="Review & publish" sub={`${String(row.title ?? row.name ?? `#${row.id}`)}${brand ? ` · ${BRAND_LABEL[brand]}` : ''}`} width={640} footer={<Button variant="plain" className="ml-auto" onClick={onClose}>Close</Button>}>
      {!live ? (
        <p className="text-[13px] text-muted">Sign in with your staff account to review and publish. Sample content has no server to check or publish it.</p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Chip color={contentStatusColor[status] ?? 'var(--sys-gray)'}>{status}</Chip>
            <span className="text-[12.5px] text-muted">Version {String(row.version ?? '—')}</span>
            {wf.publishedVersion ? <span className="text-[12.5px] text-muted">· live: version {String(wf.publishedVersion)}</span> : <span className="text-[12.5px] text-muted">· not on the website</span>}
            {wf.publishAt ? <span className="text-[12.5px] text-[var(--sys-indigo)]">· publishes {fmt(wf.publishAt)}</span> : null}
          </div>
          {(wf.submittedBy || wf.approvedBy || wf.reason) && (
            <p className="text-[12.5px] text-muted">
              {[wf.submittedBy && `Submitted by ${String(wf.submittedBy)}`, wf.approvedBy && `approved by ${String(wf.approvedBy)}`].filter(Boolean).join(', ')}
              {wf.reason ? <span className="mt-1 block rounded-[10px] bg-[var(--fill)] px-2.5 py-1.5 text-ink">{String(wf.reason)}</span> : null}
            </p>
          )}
          {status === 'Updated' && <p className="rounded-[12px] bg-[color-mix(in_srgb,var(--sys-teal)_10%,transparent)] px-3 py-2 text-[12.5px]">This page has changes that are not live. The website shows the published copy until they are reviewed and published.</p>}
          {error && <p role="alert" className="rounded-[12px] bg-[color-mix(in_srgb,var(--sys-red)_12%,transparent)] px-3 py-2.5 text-[13px] text-[var(--sys-red)]">{error}</p>}

          <Tabs id="cms-wf" label="Review" value={tab} onChange={setTab} options={[{ value: 'review', label: 'Review' }, { value: 'versions', label: `Versions${versions ? ` (${versions.length})` : ''}` }]} />

          {tab === 'review' && (
            <>
              <section className="rounded-[16px] border border-[var(--hair)] p-3.5">
                <p className="mb-2 flex items-center gap-1.5 text-[13.5px] font-semibold">
                  <ShieldCheck size={15} /> SEO check
                  {issues && (errors.length ? <Chip color="var(--sys-red)">{errors.length} to fix</Chip> : <Chip color="var(--sys-green)">Ready</Chip>)}
                </p>
                {!issues ? (
                  <p className="text-[12.5px] text-muted">Checking…</p>
                ) : !issues.length ? (
                  <p className="flex items-center gap-1.5 text-[12.5px] text-muted">
                    <CheckCircle2 size={14} className="text-[var(--sys-green)]" /> Title, description, H1, URL, canonical and redirects all look right.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {[...errors, ...warnings].map((i, n) => (
                      <li key={n} className="flex items-start gap-1.5 text-[12.5px]">
                        {i.level === 'error' ? <XCircle size={14} className="mt-0.5 shrink-0 text-[var(--sys-red)]" /> : <AlertTriangle size={14} className="mt-0.5 shrink-0 text-[var(--sys-orange)]" />}
                        <span>{i.message}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {errors.length > 0 && <p className="mt-2 text-[12px] text-muted">Errors stop the page going to review or being published. Edit the page, then check again.</p>}
              </section>

              {moves.length > 0 && (
                <section className="flex flex-col gap-3">
                  <Field label="Note" hint="Why, or what needs changing. Kept with the step.">
                    <TextArea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
                  </Field>
                  {moves.some((m) => m.when) && canPublish && (
                    <Field label="Publish at" hint="For Schedule">
                      <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
                    </Field>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {moves.map((m) => (
                      <Button
                        key={m.action}
                        variant={m.danger ? 'danger' : m.action === 'publish' || m.action === 'submit' || m.action === 'approve' ? 'primary' : 'plain'}
                        className="h-8 px-3 text-[12.5px]"
                        disabled={busy || (m.publisher && !canPublish) || (m.reason && reason.trim().length < 3) || (m.when && !when) || ((m.action === 'submit' || m.action === 'approve' || m.action === 'publish') && errors.length > 0)}
                        title={m.publisher && !canPublish ? 'Needs publishing rights' : undefined}
                        onClick={() => void step(m)}
                      >
                        {m.label}
                      </Button>
                    ))}
                  </div>
                </section>
              )}
              {status !== 'Published' && status !== 'Archived' && (
                <p className="text-[12px] text-muted">
                  {canPublish
                    ? 'You have publishing rights, so you can publish without a second approval.'
                    : status === 'Pending review'
                      ? 'Waiting for someone with publishing rights (Full access to WebCMS or SEO) to approve it.'
                      : 'Submit it for review. Someone with publishing rights (Full access to WebCMS or SEO) approves and publishes it.'}
                </p>
              )}
            </>
          )}

          {tab === 'versions' && (
            <section className="flex flex-col gap-2">
              {!versions?.length && <p className="text-[13px] text-muted">{versions ? 'No versions yet. Each save from now on is kept.' : 'Loading…'}</p>}
              <ol className="ml-1.5 border-l border-[var(--hair)]">
                {(versions ?? []).map((v) => (
                  <li key={v.version} className="relative pb-3 pl-5 last:pb-0">
                    <span aria-hidden className="absolute -left-[5px] top-[7px] size-[9px] rounded-full ring-2 ring-[var(--raised)]" style={{ background: contentStatusColor[v.status] ?? 'var(--sys-gray)' }} />
                    <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold">
                      <History size={13} /> Version {v.version}
                      <Chip color={contentStatusColor[v.status] ?? 'var(--sys-gray)'}>{v.status}</Chip>
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-muted">{[v.changeReason, v.author && `by ${v.author}`, fmt(v.at)].filter(Boolean).join(' · ')}</p>
                    <div className="mt-1.5 flex gap-1.5">
                      <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" onClick={() => setCompare(compare === v.version ? null : v.version)}>
                        {compare === v.version ? 'Hide changes' : 'Compare with now'}
                      </Button>
                      <Button variant="plain" className="h-7 px-2.5 text-[11.5px]" disabled={busy} onClick={() => void restore(v.version)}>
                        Restore
                      </Button>
                    </div>
                    {compare === v.version && current && <Diff then={current.data} now={row} />}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </Sheet>
  )
}

function Diff({ then, now }: { then: Record<string, Val>; now: Rec }) {
  const keys = [...new Set([...Object.keys(then), ...Object.keys(now)])].filter((k) => !SKIP.has(k) && show(then[k]) !== show(now[k]))
  if (!keys.length) return <p className="mt-2 text-[12px] text-muted">Same as the current page.</p>
  return (
    <dl className="mt-2 grid gap-1.5 rounded-[12px] bg-[var(--fill)] p-2.5 text-[12px]">
      {keys.map((k) => (
        <div key={k}>
          <dt className="font-semibold">{k}</dt>
          <dd className="text-[var(--sys-red)] line-through decoration-1">{show(then[k]).slice(0, 300)}</dd>
          <dd className="text-[var(--sys-green)]">{show(now[k]).slice(0, 300)}</dd>
        </div>
      ))}
    </dl>
  )
}
