import { CheckCircle2, Copy, XCircle } from 'lucide-react'
import type { Val } from '../types'

type Step = { type: string; name: string; value: string; purpose: string }
type Check = { key: string; label: string; ok: boolean; detail: string }
export type DnsCheck = { at: string; domain: string; token: string; verified: boolean; health: number; summary: string; checks: Check[]; steps: Step[]; records: { ns: string[] } }

const copy = (text: string) => void navigator.clipboard?.writeText(text)

/** Which provider runs the domain, from its name servers, so the steps can name it. */
function provider(ns: string[]) {
  const n = ns.join(' ')
  if (/domaincontrol/.test(n)) return 'GoDaddy'
  if (/cloudflare/.test(n)) return 'Cloudflare'
  if (/awsdns/.test(n)) return 'Amazon Route 53'
  if (/registrar-servers|namecheap/.test(n)) return 'Namecheap'
  if (/googledomains|google/.test(n)) return 'Google / Squarespace Domains'
  if (/123-reg/.test(n)) return '123 Reg'
  if (/ionos|ui-dns/.test(n)) return 'IONOS'
  return ''
}

/** DNS setup and the last real check of a domain, shown when a domain is opened. */
export function DomainDns({ draft }: { draft: Record<string, Val> }) {
  const check = (draft.dnsCheck && typeof draft.dnsCheck === 'object' ? draft.dnsCheck : null) as unknown as DnsCheck | null
  if (!check) {
    return (
      <div className="rounded-[16px] bg-[var(--tint-1)] p-3 text-[12.5px] shadow-[inset_0_0_0_1px_var(--hair)]">
        <p className="font-semibold">DNS setup</p>
        <p className="mt-1 text-muted">Save the domain, then use <b>Run check</b>. It looks up the real DNS and shows exactly which records to add at your domain provider.</p>
      </div>
    )
  }
  const host = provider(check.records?.ns ?? [])
  return (
    <div className="grid gap-3 rounded-[16px] bg-[var(--tint-1)] p-3 text-[12.5px] shadow-[inset_0_0_0_1px_var(--hair)]">
      <div>
        <p className="font-semibold">DNS setup{host ? ` at ${host}` : ''}</p>
        <p className="text-muted">
          Last checked {new Date(check.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {check.summary} · health {check.health}/100
        </p>
      </div>
      <div>
        <p className="mb-1 font-medium">Add these records{host ? ` in ${host} → DNS` : ' in your domain provider’s DNS settings'}:</p>
        <div className="overflow-hidden rounded-[12px] ring-1 ring-[var(--hair)]">
          {check.steps.map((s, i) => (
            <div key={i} className="grid grid-cols-[52px_1fr] gap-x-2 gap-y-0.5 border-b border-[var(--hair)] bg-[var(--raised)] px-2.5 py-2 last:border-0">
              <span className="row-span-3 self-start rounded-md bg-[var(--tint-2)] px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold">{s.type}</span>
              <CopyLine label="Name" value={host === 'GoDaddy' && s.name.endsWith(check.domain.replace(/^www\./, '')) ? hostLabel(s.name, check.domain) : s.name} />
              <CopyLine label="Value" value={s.value} />
              <span className="text-[11.5px] text-muted">{s.purpose}</span>
            </div>
          ))}
        </div>
        {host === 'GoDaddy' && <p className="mt-1 text-[11.5px] text-muted">In GoDaddy the name is entered without the domain, as shown. Use “@” for the bare domain.</p>}
        <p className="mt-1 text-[11.5px] text-muted">DNS changes can take from a few minutes up to a few hours to appear. Run the check again afterwards.</p>
      </div>
      <ul className="grid gap-1">
        {check.checks.map((c) => (
          <li key={c.key} className="flex items-start gap-1.5">
            {c.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[var(--sys-green)]" /> : <XCircle size={14} className="mt-0.5 shrink-0 text-[var(--sys-red)]" />}
            <span>
              <b>{c.label}</b> <span className="text-muted">{c.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The record name as GoDaddy-style panels want it: relative to the domain, or "@". */
function hostLabel(name: string, domain: string) {
  const apex = domain.replace(/^www\./, '')
  if (name === apex) return '@'
  return name.endsWith(`.${apex}`) ? name.slice(0, -(apex.length + 1)) : name
}

function CopyLine({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="w-10 shrink-0 text-[11px] text-muted">{label}</span>
      <span className="min-w-0 flex-1 truncate font-mono text-[11.5px]">{value}</span>
      <button type="button" aria-label={`Copy ${label.toLowerCase()}`} onClick={() => copy(value)} className="grid size-6 shrink-0 place-items-center rounded-full hover:bg-[var(--tint-2)]">
        <Copy size={12} />
      </button>
    </span>
  )
}
