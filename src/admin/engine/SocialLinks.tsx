import { useId } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Val } from '../types'
import { Button, RowSelect, Toggle, rowInputCls } from '../ui'

/**
 * The website's social networks (Header & Footer → Social networks): a list where each network has a
 * link and an on/off switch, and more can be added. Stored in the form as JSON text under one key,
 * because settings values are plain values. The website shows the switched-on ones that have a link.
 */

export type SocialLink = { network: string; name?: string; url: string; active: boolean }

/** Networks the website has an icon for. "Other" takes its own name and gets a generic icon. */
export const SOCIAL_NETWORKS = ['Facebook', 'Instagram', 'TikTok', 'LinkedIn', 'YouTube', 'X', 'WhatsApp', 'Pinterest', 'Threads', 'Snapchat', 'Telegram', 'Other'] as const

/** The fields the form used before the list; read once so links saved there aren't lost. */
const LEGACY: [string, string][] = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['linkedin', 'LinkedIn'], ['youtube', 'YouTube']]

/** The list from a form draft: the stored JSON, or one built from the old per-network fields. */
export function readSocials(draft: Record<string, Val>, key: string): SocialLink[] {
  const raw = draft[key]
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const list = JSON.parse(raw) as unknown
      if (Array.isArray(list)) {
        return list
          .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
          .map((x) => ({ network: String(x.network ?? 'Other'), name: x.name ? String(x.name) : undefined, url: String(x.url ?? ''), active: x.active !== false }))
      }
    } catch {
      /* unreadable: start again from the old fields */
    }
  }
  return LEGACY.map(([field, network]) => {
    const url = typeof draft[field] === 'string' ? (draft[field] as string).trim() : ''
    return { network, url, active: !!url }
  })
}

const okUrl = (url: string) => /^https?:\/\/\S+$/i.test(url.trim())

/** Problems with the list, for the form's validation. */
export function socialsError(list: SocialLink[]): string | undefined {
  if (list.some((s) => s.network === 'Other' && !s.name?.trim())) return 'Give each “Other” network a name'
  if (list.some((s) => s.url.trim() && !okUrl(s.url))) return 'Links start with https://'
  if (list.some((s) => s.active && !s.url.trim())) return 'A network that is on needs a link'
  return undefined
}

export function SocialLinksRows({ list, onChange, error }: { list: SocialLink[]; onChange: (list: SocialLink[]) => void; error?: string }) {
  const uid = useId()
  const set = (i: number, patch: Partial<SocialLink>) => onChange(list.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const used = new Set(list.map((s) => s.network))
  const nextNetwork = SOCIAL_NETWORKS.find((n) => n !== 'Other' && !used.has(n)) ?? 'Other'

  return (
    <>
      {list.map((s, i) => {
        const id = `${uid}-${i}`
        const label = s.network === 'Other' ? s.name?.trim() || 'Other network' : s.network
        return (
          <div key={i} className="pt-row relative flex min-h-[52px] flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2 sm:flex-nowrap">
            <span className="w-[132px] shrink-0">
              <RowSelect aria-label={`Network ${i + 1}`} value={s.network} onChange={(e) => set(i, { network: e.target.value })} className="!text-left [text-align-last:left] font-medium">
                {SOCIAL_NETWORKS.map((n) => (
                  <option key={n} value={n} disabled={n !== 'Other' && n !== s.network && used.has(n)}>
                    {n}
                  </option>
                ))}
              </RowSelect>
            </span>
            {s.network === 'Other' && (
              <input aria-label="Network name" className={`${rowInputCls} !w-[130px] shrink-0 !text-left`} placeholder="Name" value={s.name ?? ''} onChange={(e) => set(i, { name: e.target.value })} />
            )}
            <input
              id={id}
              type="url"
              aria-label={`${label} link`}
              className={`${rowInputCls} min-w-[160px] flex-1`}
              placeholder="https://"
              value={s.url}
              aria-invalid={(!!s.url.trim() && !okUrl(s.url)) || (s.active && !s.url.trim()) || undefined}
              onChange={(e) => set(i, { url: e.target.value })}
            />
            <span className="flex shrink-0 items-center gap-1">
              <Toggle checked={s.active} onChange={(active) => set(i, { active })} label={`Show ${label} on the website`} />
              <button
                type="button"
                aria-label={`Remove ${label}`}
                onClick={() => onChange(list.filter((_, j) => j !== i))}
                className="grid size-8 place-items-center rounded-[9px] text-muted transition-colors hover:bg-[var(--tint-1)] hover:text-[var(--sys-red)]"
              >
                <Trash2 size={15} />
              </button>
            </span>
          </div>
        )
      })}
      <div className="pt-row flex items-center justify-between gap-3 px-4 py-2.5">
        <span className="text-[12px] leading-snug text-muted">{error ? <span className="text-[var(--sys-red)]">{error}</span> : 'Switched-on networks with a link show in the website footer, in this order.'}</span>
        <Button type="button" variant="plain" className="h-8 shrink-0 px-3 text-[12.5px]" onClick={() => onChange([...list, { network: nextNetwork, url: '', active: true }])}>
          <Plus size={14} /> Add social network
        </Button>
      </div>
    </>
  )
}
