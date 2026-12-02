import { useEffect } from 'react'
import { useAdmin } from './store'
import { BRAND_LABEL, isBrand } from './cmsApi'
import type { Brand } from './types'
import { useFixedBrand } from './brandChoice'
import { Field, Tabs } from './ui'

/**
 * Brand field for leads and quotations. With All Brands in the header it offers each of the person's
 * brands; with one brand picked there, it shows that brand and can't be changed here.
 * An empty value means "not chosen yet", which the form reports as an error.
 */
export function BrandPicker({ value, onChange, error, id = 'brand-pick' }: { value: unknown; onChange: (brand: Brand | '') => void; error?: string; id?: string }) {
  const { brand: header, brands } = useAdmin()
  const fixed = useFixedBrand()
  const current = isBrand(value) ? value : ''

  // A new row starts on the fixed brand, or blank so the person has to choose
  useEffect(() => {
    if (fixed && current !== fixed && !isBrand(value)) onChange(fixed)
    else if (!fixed && value === undefined) onChange('')
  }, [fixed, current, value, onChange])

  if (fixed) {
    const other = isBrand(value) && value !== fixed
    return (
      <Field label="Brand" hint={header !== 'all' && brands.length > 1 ? 'Set by the brand picked at the top. Choose All Brands there to pick another.' : undefined}>
        <span className="inline-flex h-10 items-center rounded-full bg-[var(--fill)] px-4 text-[13.5px] font-semibold">{BRAND_LABEL[other ? (value as Brand) : fixed]}</span>
      </Field>
    )
  }
  return (
    <Field label="Brand" error={error} group>
      <Tabs<Brand | ''> id={id} label="Brand" value={current} onChange={(next) => onChange(next)} options={brands.map((b) => ({ value: b, label: BRAND_LABEL[b] }))} />
    </Field>
  )
}
