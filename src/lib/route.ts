import { useEffect, useState } from 'react'
import { DEFAULT_PAGE, pageAlias, pages } from '../admin/nav'

function fromHash(): string {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  if (/^(leads|customers)\/open\/\d+$/.test(raw)) return raw
  const s = pageAlias[raw] ?? raw
  if (s !== raw) window.history.replaceState(null, '', `#/${s}`)
  return s in pages ? s : DEFAULT_PAGE
}

/**
 * Back to the dashboard, replacing the current history entry. Used on sign-in and sign-out,
 * so the next person (or the same one) starts on the dashboard set up for their role
 * instead of whatever page was open when the last session ended.
 */
export function goHome() {
  if (fromHash() !== DEFAULT_PAGE) window.location.replace(`#/${DEFAULT_PAGE}`)
  window.scrollTo({ top: 0 })
}

/** Current page id (e.g. "enquiry/quote"), kept in the URL hash so reloads, theme switches and back/forward keep it. */
export function usePage() {
  const [page, setPage] = useState<string>(fromHash)

  useEffect(() => {
    const onHash = () => setPage(fromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (id: string) => {
    const next = pageAlias[id] ?? id
    if (next === page) return
    window.location.hash = `/${next}`
    window.scrollTo({ top: 0 })
  }

  return [page, go] as const
}
