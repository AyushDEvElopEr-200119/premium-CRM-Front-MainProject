/** Which row the page builder edits. A null id starts a new page. */
export type BuilderTarget = { coll: 'cmsPages' | 'blogs' | 'seoPages'; id: number | null }

const KEY = 'pt-page-builder'

/** Open the full-screen page builder on a page, blog post or SEO page, or a new one. */
export function openPageBuilder(target: BuilderTarget) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(target))
  } catch {
    /* private mode: the builder starts a new page */
  }
  window.location.hash = '/webcms/builder'
}

export function builderTarget(): BuilderTarget {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Partial<BuilderTarget> | null
    if (raw && (raw.coll === 'cmsPages' || raw.coll === 'blogs' || raw.coll === 'seoPages')) return { coll: raw.coll, id: typeof raw.id === 'number' ? raw.id : null }
  } catch {
    /* fall through */
  }
  return { coll: 'cmsPages', id: null }
}
