import { useEffect, useState } from 'react'
import { Route } from 'lucide-react'
import { useAdmin } from '../store'
import { loadAttribution, type Attribution, type Touch } from '../marketingApi'

/** Where a lead came from (Part 28.32): first and last touch, campaign, landing page, click id. */
export function LeadAttribution({ leadRef }: { leadRef: string }) {
  const { session } = useAdmin()
  const [a, setA] = useState<Attribution | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!session?.apiId || !leadRef) return
    let stop = false
    loadAttribution(leadRef)
      .then((r) => !stop && setA(r))
      .catch((e: unknown) => !stop && setError(e instanceof Error ? e.message : 'Attribution couldn’t be loaded'))
    return () => {
      stop = true
    }
  }, [leadRef, session?.apiId])
  if (!session?.apiId || (!a && !error)) return null

  return (
    <section className="glass rounded-[22px] p-4 sm:p-5">
      <h3 className="flex items-center gap-1.5 text-[15px] font-semibold tracking-[-0.02em]">
        <Route size={15} /> Where this lead came from
      </h3>
      {error ? (
        <p className="mt-1 text-[12.5px] text-muted">{error}</p>
      ) : a && (
        <>
          {!a.tracked && <p className="mt-1 text-[12.5px] text-muted">Not tracked from the website. Credited to its lead source.</p>}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <TouchCard title="First touch" t={a.first} />
            <TouchCard title="Last touch" t={a.last} />
          </div>
          {(a.referrer || a.clickId) && (
            <p className="mt-2 text-[12px] text-muted">
              {a.referrer && <>Referrer {a.referrer}</>}
              {a.referrer && a.clickId && ' · '}
              {a.clickId && <>Ad click id {a.clickId.slice(0, 24)}</>}
            </p>
          )}
          {a.path.length > 2 && <p className="mt-1 text-[12px] text-muted">Path: {a.path.map((p) => p.c || p.ch).join(' → ')}</p>}
        </>
      )}
    </section>
  )
}

function TouchCard({ title, t }: { title: string; t: Touch }) {
  return (
    <div className="rounded-[14px] bg-[var(--fill)] px-3 py-2.5 text-[12.5px]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted">{title}</p>
      <p className="mt-0.5 text-[13.5px] font-semibold">{t.channel}</p>
      <p className="text-muted">{[t.source, t.medium].filter(Boolean).join(' / ') || 'No tags'}</p>
      {t.campaign && <p className="font-mono text-[11.5px]">{t.campaign}</p>}
      {t.landing && <p className="truncate text-muted">{t.landing}</p>}
    </div>
  )
}
