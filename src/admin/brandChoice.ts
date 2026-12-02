import { useAdmin } from './store'
import type { Brand, ServiceTier } from './types'
import { fleetTiers, inTiers } from './fleetBrand'

/**
 * The brand a new lead or quotation must use: the brand picked in the header, or the person's only brand.
 * Null means they work on several and the header shows All Brands, so they choose.
 */
export function useFixedBrand(): Brand | null {
  const { brand, brands } = useAdmin()
  if (brand !== 'all') return brand
  return brands.length === 1 ? brands[0] : null
}

/** Error text for a lead or quotation saved without a brand. */
export const brandError = (value: unknown) => (value === '' ? 'Choose the brand this is for' : undefined)

/**
 * What the fleet screens need for the header brand: the tiers to show, the tier a new row gets when
 * one brand is picked (null with All Brands, when the form asks), and the tiers to choose from.
 */
export function useFleetBrand() {
  const { brand, brands } = useAdmin()
  const tiers = fleetTiers(brand, brands)
  const fixed: ServiceTier | null = tiers.length === 1 ? tiers[0] : null
  return { tiers, fixed, all: !fixed, visible: (tier: unknown) => inTiers(tiers, tier) }
}
