import { useState } from 'react'
import { Copy, Upload } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import { buildUtm, importSpend, listCampaigns } from '../marketingApi'
import { Button, Empty, Field, Input, SelectInput, Table, TextArea } from '../ui'
import { BudgetBar, CAMPAIGN_STATUS_LABEL, ErrorLine, Muted, brandLabel, useBrandScope, useLoad } from './common'

/** Campaign URL builder (Part 28.33): consistent, lower-case UTM tags. */
export function UtmBuilderPage() {
  const { brand } = useBrandScope()
  const { notify } = useAdmin()
  const campaigns = useLoad(() => listCampaigns(brand), brand)
  const [d, setD] = useState({ url: '', campaignId: '', source: '', medium: '', campaign: '', content: '', term: '' })
  const [result, setResult] = useState<{ url: string; campaignCode: string | null } | null>(null)
  const [error, setError] = useState('')
  const set = (patch: Partial<typeof d>) => {
    setD({ ...d, ...patch })
    setResult(null)
  }

  async function build() {
    setError('')
    try {
      const r = await buildUtm({ url: d.url.trim(), campaignId: d.campaignId ? Number(d.campaignId) : undefined, source: d.source || undefined, medium: d.medium || undefined, campaign: d.campaign || undefined, content: d.content || undefined, term: d.term || undefined })
      setResult(r)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t build the link')
    }
  }

  return (
    <Reveal className="glass max-w-[760px] rounded-[22px] p-4 sm:p-5">
      <p className="mb-4 text-[13px] text-muted">Pick a campaign to fill its source, medium and campaign name, so every link of that campaign is tagged the same way. Leads that arrive through the link are credited to it.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Page link" className="sm:col-span-2">
          <Input value={d.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://www.premiumtransfers.co.uk/heathrow" />
        </Field>
        <Field label="Campaign" className="sm:col-span-2">
          <SelectInput value={d.campaignId} onChange={(e) => set({ campaignId: e.target.value })}>
            <option value="">No campaign: fill the tags yourself</option>
            {(campaigns.data ?? [])
              .filter((c) => c.status !== 'ARCHIVED')
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.code} ({CAMPAIGN_STATUS_LABEL[c.status]})
                </option>
              ))}
          </SelectInput>
        </Field>
        <Field label="utm_source" hint={d.campaignId ? 'From the campaign unless you type one' : 'e.g. google, meta, newsletter'}>
          <Input value={d.source} onChange={(e) => set({ source: e.target.value })} />
        </Field>
        <Field label="utm_medium" hint="e.g. cpc, paid_social, email">
          <Input value={d.medium} onChange={(e) => set({ medium: e.target.value })} />
        </Field>
        <Field label="utm_campaign">
          <Input value={d.campaign} onChange={(e) => set({ campaign: e.target.value })} />
        </Field>
        <Field label="utm_content" hint="Optional: which ad or button">
          <Input value={d.content} onChange={(e) => set({ content: e.target.value })} />
        </Field>
        <Field label="utm_term" hint="Optional: keyword">
          <Input value={d.term} onChange={(e) => set({ term: e.target.value })} />
        </Field>
      </div>
      <ErrorLine text={error} />
      <div className="mt-4 flex justify-end">
        <Button disabled={!d.url.trim()} onClick={() => void build()}>
          Build link
        </Button>
      </div>
      {result && (
        <div className="mt-4 rounded-[16px] bg-[var(--fill)] p-3.5">
          <p className="break-all font-mono text-[12.5px]">{result.url}</p>
          <div className="mt-2 flex items-center gap-2">
            <Button
              variant="plain"
              className="h-8 px-3 text-[12px]"
              onClick={() =>
                void navigator.clipboard
                  .writeText(result.url)
                  .then(() => notify('Link copied'))
                  .catch(() => notify('Copy the link by hand', 'error'))
              }
            >
              <Copy size={14} /> Copy
            </Button>
            {result.campaignCode && <Muted>Credited to {result.campaignCode}</Muted>}
          </div>
        </div>
      )}
    </Reveal>
  )
}

/** Spend overview and CSV import from ad platforms (Part 28.9). */
export function SpendPage() {
  const { brand, showBrand } = useBrandScope()
  const { notify } = useAdmin()
  const campaigns = useLoad(() => listCampaigns(brand), brand)
  const [csv, setCsv] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const rows = (campaigns.data ?? []).filter((c) => !['DRAFT', 'PLANNED', 'ARCHIVED'].includes(c.status))

  /** campaignCode,date,amount,impressions,clicks — a header row is skipped. */
  function parse() {
    const out = []
    for (const [i, line] of csv.split(/\r?\n/).entries()) {
      const cells = line.split(',').map((c) => c.trim())
      if (!line.trim() || (i === 0 && /code/i.test(cells[0]))) continue
      const [campaignCode, date, amount, impressions, clicks] = cells
      if (!campaignCode || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || !Number.isFinite(Number(amount))) throw new Error(`Line ${i + 1} is not campaign ID, YYYY-MM-DD date, amount`)
      out.push({ campaignCode, date, amount: Number(amount), impressions: Number(impressions) || 0, clicks: Number(clicks) || 0 })
    }
    return out
  }

  async function run() {
    setBusy(true)
    setError('')
    try {
      const result = await importSpend(parse())
      notify(`${result.imported} spend rows imported`)
      setCsv('')
      campaigns.reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <h2 className="mb-3 text-[15px] font-semibold">Budget use</h2>
        <Table minWidth={720} head={['Campaign', ...(showBrand ? ['Brand'] : []), 'Status', 'Spend against budget']} empty={campaigns.data && !rows.length && <Empty>No approved campaigns yet.</Empty>}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td>
                <span className="block font-medium">{c.name}</span>
                <span className="block font-mono text-[11px] text-muted">{c.code}</span>
              </td>
              {showBrand && <td>{brandLabel(c.brand)}</td>}
              <td>{CAMPAIGN_STATUS_LABEL[c.status]}</td>
              <td className="w-[45%]">
                <BudgetBar budget={c.budget} />
              </td>
            </tr>
          ))}
        </Table>
      </Reveal>
      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <h2 className="mb-1 text-[15px] font-semibold">Import spend</h2>
        <p className="mb-3 text-[12.5px] text-muted">Paste rows exported from Google Ads, Meta or another platform: campaign ID, date (YYYY-MM-DD), amount, impressions, clicks. Nothing is imported if any row names an unknown or unapproved campaign.</p>
        <TextArea rows={6} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={'campaignCode,date,amount,impressions,clicks\nPT-LON-AIRPORT-GOOGLE-2027-01,2027-01-15,120.50,8400,310'} className="font-mono text-[12.5px]" />
        <ErrorLine text={error} />
        <div className="mt-3 flex justify-end">
          <Button disabled={busy || !csv.trim()} onClick={() => void run()}>
            <Upload size={14} /> {busy ? 'Importing…' : 'Import'}
          </Button>
        </div>
      </Reveal>
    </div>
  )
}
