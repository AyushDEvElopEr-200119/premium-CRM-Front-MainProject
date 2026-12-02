import { BRAND_LABEL, BRAND_TIER, BRANDS } from './cmsApi'
import type { Brand, Rec, ServiceTier, VehicleClass } from './types'

/**
 * Fleet data belongs to a brand through its service tier: Premium Transfers is TRANSFER, AnyCar is
 * ANY_CAR and PremiumChauffeur is CHAUFFEUR. Fleet types, makes and event prices carry the tier;
 * fleet prices and vehicles follow their fleet type.
 */
export const TIER_BRAND: Record<ServiceTier, Brand> = { TRANSFER: 'pt', ANY_CAR: 'ac', CHAUFFEUR: 'pc' }

export const tierBrandName = (tier: unknown) => (typeof tier === 'string' && tier in TIER_BRAND ? BRAND_LABEL[TIER_BRAND[tier as ServiceTier]] : '—')

/** The tiers shown for the header brand: that brand's, or every brand this person may use. */
export function fleetTiers(brand: string, allowed: Brand[]): ServiceTier[] {
  if (brand !== 'all' && (BRANDS as string[]).includes(brand)) return [BRAND_TIER[brand as Brand]]
  return allowed.map((b) => BRAND_TIER[b])
}

/** The tier of a fleet price or vehicle: that of its fleet type. */
export function classTier(classes: VehicleClass[], id: unknown): ServiceTier | undefined {
  if (typeof id !== 'string' || !id) return undefined
  return classes.find((c) => c.apiId === id || c.id === id)?.serviceTier
}

/** True when a fleet row with this tier shows for the header brand. Rows without a tier always show. */
export const inTiers = (tiers: ServiceTier[], tier: unknown) => !tier || tiers.includes(tier as ServiceTier)

/** Fleet rows of the header brand. Fleet prices are matched through their fleet type. */
export function scopeFleetRecords(coll: string, rows: Rec[], tiers: ServiceTier[], classes: VehicleClass[]): Rec[] {
  if (coll === 'makes' || coll === 'events') return rows.filter((row) => inTiers(tiers, row.serviceTier))
  if (coll === 'fleetPrices') return rows.filter((row) => inTiers(tiers, classTier(classes, row.fleetTypeId)))
  return rows
}
