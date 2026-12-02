/** What the customer sees beside the fare: the car, a short description, and what is included. */
export type FleetProfile = {
  image: string
  description: string
  benefits: string[]
}

export const FLEET: Record<string, FleetProfile> = {
  saloon: {
    image: '/fleet/saloon.jpg',
    description: 'A Mercedes-Benz E-Class with a chauffeur, for airport runs and meetings in the city.',
    benefits: ['3 passengers', '2 large bags', 'Leather seats', 'Bottled water', 'Phone charging'],
  },
  executive: {
    image: '/fleet/executive.jpg',
    description: 'A Mercedes-Benz S-Class for clients who want a quieter cabin and more room in the rear.',
    benefits: ['3 passengers', '2 large bags', 'Rear climate control', 'Privacy glass', 'Wi-Fi'],
  },
  mpv: {
    image: '/fleet/mpv.jpg',
    description: 'A Mercedes-Benz V-Class for families and small groups, with sliding doors and a flat floor.',
    benefits: ['7 passengers', '6 bags', 'Child-seat anchors', 'Sliding doors', 'Extra legroom'],
  },
  luxury: {
    image: '/fleet/luxury.jpg',
    description: 'A Rolls-Royce Ghost for arrivals that should feel considered, from a wedding to a board meeting.',
    benefits: ['3 passengers', '2 bags', 'Privacy glass', 'Chauffeur', 'Soft-close doors'],
  },
  minibus: {
    image: '/fleet/minibus.jpg',
    description: 'A Mercedes-Benz Sprinter for groups, roadshows and hotel shuttles, with the luggage in the same vehicle.',
    benefits: ['16 passengers', '16 bags', 'Air conditioning', 'One vehicle for the group', 'Luggage hold'],
  },
}

export function fleetOf(id: string, details?: { example?: string; passengers?: number; luggage?: number }): FleetProfile {
  if (FLEET[id]) return FLEET[id]
  const passengers = details?.passengers ?? 3
  const luggage = details?.luggage ?? 2
  return {
    image: FLEET.saloon.image,
    description: details?.example ? `${details.example}, for ${passengers} passengers and ${luggage} bags.` : FLEET.saloon.description,
    benefits: [`${passengers} passengers`, `${luggage} bags`],
  }
}
