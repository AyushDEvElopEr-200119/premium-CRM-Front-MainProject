import type { Brand } from '../types'

/**
 * Each brand's website, for the page builder's live preview (it loads `<site>/cms-preview` in the canvas).
 * Set in the dashboard's environment, e.g. in `.env.development.local`:
 *
 *   VITE_SITE_URL_PT=http://localhost:3001
 *   VITE_SITE_URL_AC=https://www.anycar.example
 *   VITE_SITE_URL_PC=https://www.premiumchauffeur.example
 *
 * A brand without one, or whose site doesn't answer, gets the builder's own simplified preview.
 * The website must allow this dashboard's origin (CMS_PREVIEW_ORIGINS on the website).
 */
const SITES: Record<Brand, string | undefined> = {
  pt: import.meta.env.VITE_SITE_URL_PT,
  ac: import.meta.env.VITE_SITE_URL_AC,
  pc: import.meta.env.VITE_SITE_URL_PC,
}

export function siteUrlFor(brand: Brand): string {
  const raw = (SITES[brand] ?? '').trim().replace(/\/+$/, '')
  try {
    return raw && /^https?:$/.test(new URL(raw).protocol) ? raw : ''
  } catch {
    return ''
  }
}
