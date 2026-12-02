import { useState } from 'react'
import { Check, CircleAlert, History, RotateCcw, Send, ShieldCheck, X } from 'lucide-react'
import { Reveal } from '../../../components/motion'
import FormPage from '../../engine/FormPage'
import type { Rec, Val } from '../../types'
import { Button, Chip, Group, Row, RowIcon, Sheet, Tabs, TextArea, Field, fmtDate, fmtTime } from '../../ui'
import { cn } from '../../../components/ui'
import { statusColor, type PageStatus } from '../data'
import { useSeo } from '../kit'
import { runRule } from '../automation'

const str = (v: Val | undefined) => (v === null || v === undefined ? '' : String(v))

/* ───────────────────────── Approvals & versions ───────────────────────── */

type Queue = 'Pending review' | 'Changes requested' | 'Approved' | 'Draft'

export function ApprovalsPage() {
  const seo = useSeo()
  const [queue, setQueue] = useState<Queue>('Pending review')
  const [open, setOpen] = useState<Rec | null>(null)
  const [comment, setComment] = useState('')
  const editorsPublish = !!seo.forms.seoSettings?.editorsCanPublish
  const isSuper = seo.session?.role === 'Super admin' || !seo.session?.role
  const rows = seo.pages.filter((p) => p.status === queue).sort((a, b) => str(b.updatedAt).localeCompare(str(a.updatedAt)))
  const page = open && seo.pages.find((p) => p.id === open.id)
  const versions = page ? seo.list('seoVersions').filter((v) => v.pageId === page.id).sort((a, b) => Number(b.version) - Number(a.version)) : []
  const prev = versions[1]

  const move = (status: PageStatus) => {
    if (!page) return
    if (status === 'Changes requested' && !comment.trim()) return seo.notify('Add a comment so the editor knows what to change')
    seo.setStatus(page, status, { reviewer: seo.session?.name ?? '', comment: comment.trim() || str(page.comment), ...(status === 'Published' && { robots: page.robots === 'Noindex' && page.generated && !seo.forms.seoB2C?.indexGenerated ? 'Noindex' : page.robots }) })
    setComment('')
    setOpen(null)
  }
  const count = (s: string) => seo.pages.filter((p) => p.status === s).length

  return (
    <div className="flex flex-col gap-6">
      <Tabs
        id="appr-q"
        label="Queue"
        value={queue}
        onChange={setQueue}
        options={(['Pending review', 'Changes requested', 'Approved', 'Draft'] as Queue[]).map((q) => ({ value: q, label: `${q} · ${count(q)}` }))}
      />
      <Reveal>
        <Group footer="Draft → Pending review → Approved → Published. Every save keeps a version you can compare and restore.">
          {!rows.length && <Row label="Nothing here" hint="Pages appear when their status changes" />}
          {rows.map((p) => (
            <Row
              key={p.id}
              icon={<RowIcon icon={History} color={statusColor[str(p.status)]} />}
              label={str(p.title)}
              hint={<>{seo.domainName(p.domainId)}<span className="font-mono">{str(p.slug)}</span> · v{str(p.version)}{p.comment ? ` · “${str(p.comment)}”` : ''}</>}
              value={fmtDate(str(p.updatedAt))}
              onClick={() => setOpen(p)}
            />
          ))}
        </Group>
      </Reveal>

      <Sheet
        open={!!page}
        onClose={() => setOpen(null)}
        width={620}
        title={str(page?.title)}
        sub={page && <span className="flex items-center gap-2"><Chip color={statusColor[str(page.status)]}>{str(page.status)}</Chip> v{str(page.version)} · {str(page.reviewer) || 'No reviewer yet'}</span>}
        footer={
          page && (
            <div className="flex w-full flex-wrap justify-end gap-2">
              {(page.status === 'Draft' || page.status === 'Changes requested') && <Button onClick={() => move('Pending review')}><Send size={14} /> Submit for review</Button>}
              {page.status === 'Pending review' && (
                <>
                  <Button variant="plain" onClick={() => move('Changes requested')}><X size={14} /> Request changes</Button>
                  <Button onClick={() => move('Approved')}><Check size={14} /> Approve</Button>
                </>
              )}
              {page.status === 'Approved' && (
                <Button disabled={!isSuper && !editorsPublish} onClick={() => move('Published')}>Publish</Button>
              )}
            </div>
          )
        }
      >
        {page && (
          <div className="flex flex-col gap-5">
            {page.status === 'Pending review' && (
              <Field label="Reviewer comment" hint="Required when requesting changes">
                <TextArea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="e.g. Shorten the description" />
              </Field>
            )}
            {page.robots === 'Noindex' && page.status === 'Approved' && (
              <p className="flex items-center gap-2 rounded-[12px] bg-[color-mix(in_srgb,var(--sys-orange)_12%,transparent)] px-3 py-2 text-[12.5px]"><CircleAlert size={14} className="text-[var(--sys-orange)]" /> This page is noindex — publishing it won't make it searchable until robots is set to Index.</p>
            )}
            <div>
              <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted">Compare with previous version</p>
              {prev ? (
                <div className="grid gap-2 text-[12.5px]">
                  {(['metaTitle', 'metaDescription'] as const).map((k) => {
                    const changed = str(prev[k]) !== str(page[k])
                    return (
                      <div key={k} className="grid grid-cols-2 gap-2">
                        <div className={cn('rounded-[12px] px-3 py-2', changed ? 'bg-[color-mix(in_srgb,var(--sys-red)_10%,transparent)]' : 'bg-[var(--tint-1)]')}>
                          <span className="block text-[10.5px] font-semibold uppercase text-muted">v{str(prev.version)} · {k === 'metaTitle' ? 'Title' : 'Description'}</span>
                          {str(prev[k]) || <span className="text-muted">empty</span>}
                        </div>
                        <div className={cn('rounded-[12px] px-3 py-2', changed ? 'bg-[color-mix(in_srgb,var(--sys-green)_12%,transparent)]' : 'bg-[var(--tint-1)]')}>
                          <span className="block text-[10.5px] font-semibold uppercase text-muted">Now · {k === 'metaTitle' ? 'Title' : 'Description'}</span>
                          {str(page[k]) || <span className="text-muted">empty</span>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-[12.5px] text-muted">This is the first version.</p>
              )}
            </div>
            <div>
              <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted">History</p>
              <div className="overflow-hidden rounded-[14px] bg-[var(--tint-1)]">
                {versions.map((v, i) => (
                  <div key={`${str(v.version)}-${i}`} className="pt-row flex items-center gap-3 px-3 py-2 text-[12.5px]">
                    <b className="w-8 tabular-nums">v{str(v.version)}</b>
                    <span className="min-w-0 flex-1 truncate">{str(v.metaTitle) || '—'}</span>
                    <span className="text-muted">{str(v.changedBy)} · {fmtDate(str(v.changedAt))}</span>
                    {i > 0 && (
                      <button type="button" aria-label={`Restore version ${str(v.version)}`} onClick={() => seo.savePage({ ...page, metaTitle: str(v.metaTitle), metaDescription: str(v.metaDescription), status: 'Draft' }, `Restored v${str(v.version)} as a new draft version`)} className="text-muted hover:text-ink">
                        <RotateCcw size={13} />
                      </button>
                    )}
                  </div>
                ))}
                {!versions.length && <p className="px-3 py-2 text-[12.5px] text-muted">No versions recorded.</p>}
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}

/* ───────────────────────── Settings & permissions ───────────────────────── */

const perms: [string, string[]][] = [
  ['Super admin', ['Edit', 'Approve', 'Publish', 'Robots & redirects', 'Providers']],
  ['Dispatcher', ['View pages', 'Submit for review']],
  ['Accounts', ['View analytics & BI']],
  ['Viewer', ['Read only']],
]

export function SeoSettingsPage() {
  const seo = useSeo()
  return (
    <div className="flex flex-col gap-6">
      <FormPage
        form={{
          key: 'seoSettings',
          saved: 'SEO settings saved',
          sections: [
            {
              title: 'Approvals',
              caption: 'Generated and AI content always starts as a draft.',
              fields: [
                { key: 'requireApproval', label: 'Require approval before publishing', type: 'boolean' },
                { key: 'editorsCanPublish', label: 'Editors can publish approved pages', type: 'boolean' },
                { key: 'approvers', label: 'Approvers' },
                { key: 'highImpactConfirm', label: 'Confirm high-impact changes', type: 'boolean', hint: 'robots.txt blocks, bulk redirects' },
              ],
            },
            {
              title: 'Content quality',
              fields: [
                { key: 'maxBulkDrafts', label: 'Max drafts per generator run', type: 'number' },
                { key: 'minWords', label: 'Minimum words per page', type: 'number' },
                { key: 'blockThinContent', label: 'Block thin content from indexing', type: 'boolean' },
                { key: 'showSampleLabels', label: 'Label sample data', type: 'boolean' },
              ],
            },
            {
              title: 'AI',
              caption: 'No provider is configured. API keys belong on the server, never in this panel.',
              fields: [
                { key: 'aiProvider', label: 'Provider', type: 'select', options: ['Mock (no provider)'] },
                { key: 'aiTone', label: 'Default tone', type: 'select', options: ['Professional', 'Friendly'] },
              ],
            },
          ],
        }}
      />
      <FormPage
        form={{
          key: 'seoProviders',
          saved: 'Provider details saved — not connected',
          sections: [
            {
              title: 'Search providers',
              caption: 'Saving a property ID does not connect anything. Connection needs server-side OAuth.',
              fields: [
                { key: 'gscProperty', label: 'Search Console property', placeholder: 'sc-domain:example.co.uk' },
                { key: 'ga4Id', label: 'GA4 measurement ID', placeholder: 'G-XXXXXXX' },
                { key: 'bingSite', label: 'Bing site URL', type: 'url' },
              ],
            },
          ],
        }}
      />
      <Reveal>
        <Group title="Permissions" footer="Edit roles under Configuration → Roles & Permissions.">
          {perms.map(([role, can]) => (
            <Row key={role} icon={<RowIcon icon={ShieldCheck} color={role === 'Super admin' ? 'var(--sys-red)' : role === 'Viewer' ? 'var(--sys-gray)' : 'var(--sys-blue)'} />} label={role} hint={can.join(' · ')} value={seo.session?.role === role ? 'You' : undefined} />
          ))}
        </Group>
      </Reveal>
    </div>
  )
}

/* ───────────────────────── Automation log ───────────────────────── */

export function RunLog() {
  const seo = useSeo()
  const runs = [...seo.list('seoRuns')].sort((a, b) => str(b.at).localeCompare(str(a.at))).slice(0, 12)
  const color = (r: Rec) => (r.result === 'Success' ? 'var(--sys-green)' : r.result === 'Failed' ? 'var(--sys-red)' : 'var(--sys-orange)')
  return (
    <Reveal>
      <Group title="Execution log" footer="What each run found and changed. Page changes are new versions; published pages change on the website after review.">
        {runs.map((r) => (
          <div key={r.id} className="pt-row flex items-center gap-3 px-4 py-2.5">
            <span className="size-2 shrink-0 rounded-full" style={{ background: color(r) }} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-medium">{str(r.ruleName)}</span>
              <span className="block truncate text-[12px] text-muted">{str(r.detail)}</span>
            </span>
            <span className="shrink-0 text-right text-[12px] text-muted">
              <span className="block" style={{ color: color(r) }}>{str(r.result)}</span>
              {fmtDate(str(r.at))}, {fmtTime(str(r.at))}
            </span>
            {r.result === 'Failed' && (
              <Button
                variant="plain"
                className="h-8 px-3 text-[12px]"
                onClick={() => {
                  const rule = seo.list('seoRules').find((x) => x.id === r.ruleId)
                  if (rule) void runRule(seo, rule, { event: 'Retry' })
                  else seo.notify('That rule no longer exists', 'error')
                }}
              >
                Retry
              </Button>
            )}
          </div>
        ))}
        {!runs.length && <Row label="No runs yet" hint="Use Run test on a rule" />}
      </Group>
    </Reveal>
  )
}
