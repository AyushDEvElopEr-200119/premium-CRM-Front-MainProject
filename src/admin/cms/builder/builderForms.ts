import { createContext, useEffect, useState } from 'react'
import { listForms, type CmsForm } from '../../formsApi'
import type { Brand } from '../../types'

/** The brand's forms (WebCMS → Forms), loaded once by the builder for the picker and the preview. */
export const BuilderForms = createContext<CmsForm[] | null>(null)

/** The forms of one brand; null while loading. A failed load leaves an empty list. */
export function useBrandForms(brand: Brand, live: boolean): CmsForm[] | null {
  const [state, setState] = useState<{ brand: Brand; forms: CmsForm[] } | null>(null)
  useEffect(() => {
    if (!live) return
    let on = true
    listForms(brand).then(
      (forms) => on && setState({ brand, forms }),
      () => on && setState({ brand, forms: [] }),
    )
    return () => {
      on = false
    }
  }, [brand, live])
  if (!live) return []
  return state?.brand === brand ? state.forms : null
}
