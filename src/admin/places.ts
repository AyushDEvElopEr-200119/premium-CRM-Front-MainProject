// Places the quotation wizard can search. Coordinates are approximate, enough to estimate road miles.

export type PlaceKind = 'Airport' | 'Hotel' | 'Station' | 'Area' | 'Venue' | 'Cruise'

export type Place = {
  id: string
  label: string
  kind: PlaceKind
  detail: string
  lat: number
  lon: number
  /** Set on airports so the fare engine can add the pickup fee. */
  airport?: string
  aliases: string[]
}

export const PLACES: Place[] = [
  { id: 'lhr', label: 'Heathrow Airport Terminal 5', kind: 'Airport', detail: 'LHR · Hounslow', lat: 51.472, lon: -0.488, airport: 'LHR', aliases: ['heathrow', 'lhr', 'terminal 5'] },
  { id: 'lgw', label: 'Gatwick Airport North Terminal', kind: 'Airport', detail: 'LGW · Crawley', lat: 51.167, lon: -0.178, airport: 'LGW', aliases: ['gatwick', 'lgw'] },
  { id: 'stn', label: 'Stansted Airport', kind: 'Airport', detail: 'STN · Essex', lat: 51.886, lon: 0.239, airport: 'STN', aliases: ['stansted', 'stn'] },
  { id: 'ltn', label: 'Luton Airport', kind: 'Airport', detail: 'LTN · Bedfordshire', lat: 51.876, lon: -0.372, airport: 'LTN', aliases: ['luton', 'ltn'] },
  { id: 'lcy', label: 'London City Airport', kind: 'Airport', detail: 'LCY · Royal Docks', lat: 51.505, lon: 0.055, airport: 'LCY', aliases: ['london city', 'lcy', 'city airport'] },
  { id: 'savoy', label: 'The Savoy, Strand WC2R', kind: 'Hotel', detail: 'Covent Garden', lat: 51.51, lon: -0.121, aliases: ['savoy', 'strand'] },
  { id: 'dorchester', label: 'The Dorchester, Park Lane W1K', kind: 'Hotel', detail: 'Mayfair', lat: 51.507, lon: -0.152, aliases: ['dorchester', 'park lane'] },
  { id: 'claridges', label: 'Claridge’s, Brook Street W1K', kind: 'Hotel', detail: 'Mayfair', lat: 51.513, lon: -0.148, aliases: ['claridge'] },
  { id: 'shard', label: 'The Shard, London Bridge SE1', kind: 'Venue', detail: 'Southwark', lat: 51.504, lon: -0.086, aliases: ['shard', 'london bridge'] },
  { id: 'wharf', label: 'Canary Wharf E14', kind: 'Area', detail: 'One Canada Square', lat: 51.505, lon: -0.02, aliases: ['canary wharf', 'e14'] },
  { id: 'kings', label: 'King’s Cross St Pancras N1C', kind: 'Station', detail: 'National Rail and Eurostar', lat: 51.531, lon: -0.124, aliases: ['king', 'pancras', "king's cross", 'kings cross'] },
  { id: 'mayfair', label: 'Mayfair W1J', kind: 'Area', detail: 'Central London', lat: 51.51, lon: -0.147, aliases: ['mayfair', 'berkeley'] },
  { id: 'kensington', label: 'Kensington SW7', kind: 'Area', detail: 'Cromwell Road', lat: 51.495, lon: -0.175, aliases: ['kensington', 'sw7'] },
  { id: 'wimbledon', label: 'Wimbledon SW19', kind: 'Area', detail: 'Parkside', lat: 51.434, lon: -0.214, aliases: ['wimbledon'] },
  { id: 'windsor', label: 'Windsor SL4', kind: 'Area', detail: 'Windsor Castle', lat: 51.484, lon: -0.604, aliases: ['windsor'] },
  { id: 'oxford', label: 'Oxford OX1', kind: 'Area', detail: 'Randolph Hotel', lat: 51.755, lon: -1.254, aliases: ['oxford'] },
  { id: 'cambridge', label: 'Cambridge CB2', kind: 'Area', detail: 'Trinity Street', lat: 52.205, lon: 0.122, aliases: ['cambridge'] },
  { id: 'excel', label: 'Excel London E16', kind: 'Venue', detail: 'Royal Victoria Dock', lat: 51.508, lon: 0.03, aliases: ['excel'] },
  { id: 'wembley', label: 'Wembley Stadium HA9', kind: 'Venue', detail: 'Wembley', lat: 51.556, lon: -0.28, aliases: ['wembley'] },
  { id: 'chelsea', label: 'Chelsea SW1W', kind: 'Area', detail: 'Sloane Square', lat: 51.493, lon: -0.157, aliases: ['chelsea', 'sloane'] },
  { id: 'richmond', label: 'Richmond TW9', kind: 'Area', detail: 'Hill Street', lat: 51.461, lon: -0.304, aliases: ['richmond'] },
  { id: 'brighton', label: 'Brighton BN1', kind: 'Area', detail: 'The Grand', lat: 50.822, lon: -0.147, aliases: ['brighton'] },
  { id: 'southampton', label: 'Southampton Cruise Terminal', kind: 'Cruise', detail: 'SO14', lat: 50.899, lon: -1.404, aliases: ['southampton', 'cruise'] },
]

/** Straight-line distance, stretched a little so it reads like a road journey. */
export function roadMiles(a: Place, b: Place) {
  const toRad = (n: number) => (n * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2
  const crow = 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(s)))
  return Math.max(1, Math.round(crow * 1.28))
}

export function searchPlaces(query: string, limit = 8): Place[] {
  const q = query.trim().toLowerCase()
  if (!q) return PLACES.filter((p) => p.kind === 'Airport' || p.kind === 'Station').slice(0, limit)
  return PLACES.map((p) => {
    const label = p.label.toLowerCase()
    const hay = `${label} ${p.detail} ${p.kind} ${p.aliases.join(' ')}`.toLowerCase()
    if (label.startsWith(q)) return { p, rank: 0 }
    if (p.aliases.some((a) => a.startsWith(q))) return { p, rank: 1 }
    if (hay.includes(q)) return { p, rank: 2 }
    return null
  })
    .filter((x): x is { p: Place; rank: number } => !!x)
    .sort((a, b) => a.rank - b.rank || a.p.label.localeCompare(b.p.label))
    .slice(0, limit)
    .map((x) => x.p)
}

/** Match a free-text lead address onto a known place, when one is obvious. */
export function matchPlace(text: string) {
  const t = text.trim().toLowerCase()
  if (!t) return undefined
  return (
    PLACES.find((p) => p.label.toLowerCase() === t) ??
    PLACES.find((p) => p.aliases.some((a) => a.length > 3 && t.includes(a))) ??
    PLACES.find((p) => t.includes(p.label.toLowerCase()))
  )
}
