import type { BlockDef, Field } from './blocks'

/**
 * Home page sections of the Premium Transfers website. Each renders with the site's own component
 * (website: src/lib/homeContent.ts has the same fields and the content the site shows by default).
 * A field left out of a block keeps the site's default; an empty list shows no cards.
 */

const head = (buttonHint = 'Leave empty for no button'): Field[] => [
  { key: 'eyebrow', label: 'Small line above', kind: 'text' },
  { key: 'heading', label: 'Heading (H2)', kind: 'text' },
  { key: 'text', label: 'Intro', kind: 'textarea' },
  { key: 'buttonLabel', label: 'Button text', kind: 'text', hint: buttonHint },
  { key: 'buttonUrl', label: 'Button link', kind: 'url' },
]

const AMENITY_ICONS = ['charging', 'devices', 'sanitiser', 'towel', 'privacy', 'champagne', 'wifi', 'water', 'star']
const STEP_ICONS = ['route', 'car', 'shield']
const FEATURE_ICONS = ['users', 'clock', 'car', 'receipt', 'headset', 'userCheck', 'usersRound', 'file']

export const HOME_BLOCKS: BlockDef[] = [
  {
    type: 'homeHero',
    label: 'Booking hero',
    group: 'Home page',
    description: 'The home page hero: headline, photo and ratings, next to the booking search (the search form itself is fixed).',
    fields: [
      { key: 'headline', label: 'Headline (H1)', kind: 'textarea', hint: 'One line per line. Put **two stars** around a word to make it bold.' },
      { key: 'image', label: 'Background photo', kind: 'image' },
      { key: 'imageAlt', label: 'Photo description (ALT)', kind: 'text' },
      { key: 'googleRating', label: 'Google rating', kind: 'text', hint: 'e.g. 4.9, or empty to hide it' },
      { key: 'googleLabel', label: 'Under the Google rating', kind: 'text' },
      { key: 'trustpilotRating', label: 'Trustpilot rating', kind: 'text', hint: 'e.g. 4.8, or empty to hide it' },
      { key: 'trustpilotLabel', label: 'Under the Trustpilot rating', kind: 'text' },
      { key: 'badges', label: 'Badges under the booking card', kind: 'list', item: [{ key: 'icon', label: 'Icon', kind: 'select', options: ['shield', 'plane', 'check', 'clock', 'star'] }, { key: 'label', label: 'Text', kind: 'text' }], blank: { icon: 'check', label: 'New badge' } },
    ],
    defaults: () => ({ headline: 'Your luxury\nride, **booked**\nin minutes', image: '/images/hero.jpg', imageAlt: 'Chauffeur-driven passenger in a luxury car', googleRating: '4.9', googleLabel: 'Google Reviews', trustpilotRating: '4.8', trustpilotLabel: 'Trustpilot', badges: [{ icon: 'shield', label: 'All-Inclusive Fixed Rates' }, { icon: 'plane', label: 'Complimentary Flight Tracking' }, { icon: 'check', label: 'Free Changes Up To 24 Hours' }] }),
  },
  {
    type: 'homeFleet',
    label: 'Fleet carousel',
    group: 'Home page',
    description: '“Select your vehicle”: amenity chips and a carousel of cars with seats, bags and price.',
    fields: [
      ...head(),
      {
        key: 'source',
        label: 'Cars from',
        kind: 'select',
        options: ['fleet', 'own'],
        hint: 'fleet: Fleet management (active fleet types, one card per make and model of their vehicles, with photos, amenities and the hourly price). own: the cards below. The cards below also show while the fleet has nothing.',
      },
      { key: 'pricePrefix', label: 'Before the hourly price', kind: 'text', hint: '“From” shows “From £85/hr”' },
      { key: 'look', label: 'Car cards', kind: 'select', options: ['plain', 'badge'], hint: 'badge: the class on a dark label over the photo, and a “Book now” link' },
      { key: 'bookUrl', label: 'Where a car card goes', kind: 'url', hint: 'Leave empty for the home page booking search' },
      { key: 'amenities', label: 'Amenities (when not from the fleet)', kind: 'list', item: [{ key: 'icon', label: 'Icon', kind: 'select', options: AMENITY_ICONS }, { key: 'label', label: 'Text', kind: 'text' }], blank: { icon: 'star', label: 'New amenity' } },
      {
        key: 'vehicles',
        label: 'Vehicles (when not from the fleet)',
        kind: 'list',
        item: [
          { key: 'name', label: 'Name', kind: 'text' },
          { key: 'image', label: 'Photo', kind: 'image' },
          { key: 'seats', label: 'Seats', kind: 'number' },
          { key: 'bags', label: 'Large bags', kind: 'number' },
          { key: 'price', label: 'Price', kind: 'text', hint: 'e.g. From £85/hr' },
          { key: 'tag', label: 'Tag', kind: 'text', hint: 'e.g. Saloon' },
        ],
        blank: { name: 'New vehicle', image: '', seats: 3, bags: 2, price: 'From £', tag: '' },
      },
    ],
    defaults: () => ({ eyebrow: 'Our Fleet', heading: 'Select your vehicle', text: 'Every vehicle is professionally maintained, fully insured, and driven by vetted chauffeurs.', buttonLabel: 'View full fleet', buttonUrl: '/fleet', source: 'fleet', pricePrefix: 'From', look: 'plain', bookUrl: '', amenities: [{ icon: 'charging', label: 'Charging Cable' }, { icon: 'privacy', label: 'Privacy Glass' }], vehicles: [{ name: 'Mercedes S-Class', image: '/images/business-saloon.jpg', seats: 3, bags: 2, price: 'From £80/hr', tag: 'Saloon' }] }),
  },
  {
    type: 'homeServices',
    label: 'Service cards',
    group: 'Home page',
    description: '“Every journey, covered”: photo cards with a price and a link.',
    fields: [
      ...head(),
      {
        key: 'items',
        label: 'Services',
        kind: 'list',
        item: [
          { key: 'title', label: 'Title', kind: 'text' },
          { key: 'image', label: 'Photo', kind: 'image' },
          { key: 'text', label: 'Text', kind: 'textarea' },
          { key: 'price', label: 'Price', kind: 'text', hint: 'e.g. From £55, or Get Quote' },
          { key: 'cta', label: 'Link text', kind: 'text' },
          { key: 'url', label: 'Link', kind: 'url' },
        ],
        blank: { title: 'New service', image: '', text: '', price: '', cta: 'Book now →', url: '/#book' },
      },
    ],
    defaults: () => ({ eyebrow: 'Our Services', heading: 'Every journey, covered', text: '', buttonLabel: 'View all services', buttonUrl: '/services', items: [{ title: 'Airport Transfers', image: '/images/service-airport.jpg', text: 'Meet & greet at arrivals, real-time flight tracking, and 60 minutes free waiting time.', price: 'From £55', cta: 'Book now →', url: '/#book' }] }),
  },
  {
    type: 'homeSteps',
    label: 'How it works (app)',
    group: 'Home page',
    description: 'Steps with an icon and an app screenshot, and a button under them.',
    fields: [
      { key: 'eyebrow', label: 'Small line above', kind: 'text' },
      { key: 'heading', label: 'Heading (H2)', kind: 'text' },
      { key: 'text', label: 'Intro', kind: 'textarea' },
      {
        key: 'steps',
        label: 'Steps',
        kind: 'list',
        item: [
          { key: 'icon', label: 'Icon', kind: 'select', options: STEP_ICONS },
          { key: 'title', label: 'Title', kind: 'text' },
          { key: 'text', label: 'Text', kind: 'textarea' },
          { key: 'image', label: 'Screenshot', kind: 'image' },
          { key: 'alt', label: 'Screenshot description (ALT)', kind: 'text' },
        ],
        blank: { icon: 'route', title: 'Next step', text: '', image: '', alt: '' },
      },
      { key: 'buttonLabel', label: 'Button text', kind: 'text', hint: 'Leave empty for no button' },
      { key: 'buttonUrl', label: 'Button link', kind: 'url' },
    ],
    defaults: () => ({ eyebrow: 'How it works', heading: 'Book in under 60 seconds', text: '', steps: [{ icon: 'route', title: 'Enter your trip', text: 'Tell us pickup, destination, date, and passengers.', image: '/images/phone-trip.png', alt: '' }], buttonLabel: 'Book Now', buttonUrl: '/#book' }),
  },
  {
    type: 'homeRoutes',
    label: 'Popular routes',
    group: 'Home page',
    description: 'Dark section of route tiles. Pick both ends on the map: the journey time and the lowest fleet price are worked out for you, and kept up to date.',
    fields: [
      ...head(),
      {
        key: 'routes',
        label: 'Routes',
        kind: 'list',
        item: [
          { key: 'from', label: 'From', kind: 'place', hint: 'Search the map, then pick the place' },
          { key: 'to', label: 'To', kind: 'place', hint: 'Search the map, then pick the place' },
          { key: 'fromAirport', label: 'Pickup is an airport (adds the airport pickup charge)', kind: 'toggle' },
          { key: 'toAirport', label: 'Drop-off is an airport (adds the airport drop-off charge)', kind: 'toggle' },
          { key: 'mins', label: 'Minutes', kind: 'number', hint: '0 = worked out from the distance between the two places' },
          { key: 'price', label: 'Price (£)', kind: 'number', hint: '0 = the cheapest active fleet price for this distance' },
          { key: 'url', label: 'Link', kind: 'url' },
        ],
        blank: { from: '', to: '', fromAirport: false, toAirport: false, mins: 0, price: 0, url: '/#book' },
      },
      { key: 'ctaLabel', label: 'Button under the routes', kind: 'text', hint: 'Leave empty for no button' },
      { key: 'ctaUrl', label: 'Its link', kind: 'url' },
    ],
    defaults: () => ({ eyebrow: 'Popular Routes', heading: 'Transparent, fixed pricing', text: '', buttonLabel: 'View all routes', buttonUrl: '/pricing', routes: [{ from: 'Heathrow Terminal 5', fromLat: 51.4723, fromLng: -0.488, fromAirport: true, to: 'Central London', toLat: 51.5074, toLng: -0.1278, toAirport: false, mins: 0, price: 0, url: '/#book' }], ctaLabel: 'Select your pickup point', ctaUrl: '/#book' }),
  },
  {
    type: 'homeCorporate',
    label: 'Corporate features',
    group: 'Home page',
    description: 'Feature cards with an icon and a link, and a call-to-action box under them.',
    fields: [
      { key: 'eyebrow', label: 'Small line above', kind: 'text' },
      { key: 'heading', label: 'Heading (H2)', kind: 'text' },
      { key: 'text', label: 'Intro', kind: 'textarea' },
      {
        key: 'items',
        label: 'Features',
        kind: 'list',
        item: [
          { key: 'icon', label: 'Icon', kind: 'select', options: FEATURE_ICONS },
          { key: 'title', label: 'Title', kind: 'text' },
          { key: 'text', label: 'Text', kind: 'textarea' },
          { key: 'cta', label: 'Link text', kind: 'text' },
          { key: 'url', label: 'Link', kind: 'url' },
        ],
        blank: { icon: 'users', title: 'New feature', text: '', cta: 'Get in touch', url: '/contact-us' },
      },
      { key: 'ratesHeading', label: 'Box heading', kind: 'text', hint: 'Leave empty to hide the box' },
      { key: 'ratesText', label: 'Box text', kind: 'textarea' },
      { key: 'ratesButtonLabel', label: 'Box button text', kind: 'text' },
      { key: 'ratesButtonUrl', label: 'Box button link', kind: 'url' },
    ],
    defaults: () => ({ eyebrow: 'For Business', heading: 'Corporate accounts', text: '', items: [{ icon: 'users', title: 'Meet-and-greet, every time', text: '', cta: 'Speak with our team', url: '/contact-us' }], ratesHeading: '', ratesText: '', ratesButtonLabel: '', ratesButtonUrl: '' }),
  },
  {
    type: 'homeBusiness',
    label: 'Business perks',
    group: 'Home page',
    description: 'Numbered perks with a button, next to vehicle cards.',
    fields: [
      { key: 'eyebrow', label: 'Small line above', kind: 'text' },
      { key: 'heading', label: 'Heading (H2)', kind: 'text' },
      { key: 'text', label: 'Intro', kind: 'textarea' },
      { key: 'perks', label: 'Perks', kind: 'list', item: [{ key: 'title', label: 'Title', kind: 'text' }, { key: 'text', label: 'Text', kind: 'text' }], blank: { title: 'New perk', text: '' } },
      { key: 'buttonLabel', label: 'Button text', kind: 'text', hint: 'Leave empty for no button' },
      { key: 'buttonUrl', label: 'Button link', kind: 'url' },
      { key: 'vehicles', label: 'Vehicle cards', kind: 'list', item: [{ key: 'title', label: 'Title', kind: 'text' }, { key: 'text', label: 'Text', kind: 'text' }, { key: 'image', label: 'Photo', kind: 'image' }], blank: { title: 'New vehicle', text: '', image: '' } },
    ],
    defaults: () => ({ eyebrow: 'For Business', heading: 'Premium travel for your team', text: '', perks: [{ title: 'Centralised Billing', text: 'One invoice for all rides across the business' }], buttonLabel: 'Contact Sales', buttonUrl: '/for-business', vehicles: [] }),
  },
  {
    type: 'homeApp',
    label: 'App promo',
    group: 'Home page',
    description: 'Download-the-app section with store badges (links from Header & Footer → Footer apps).',
    fields: [
      { key: 'heading', label: 'Heading (H2)', kind: 'text' },
      { key: 'text', label: 'Text', kind: 'textarea' },
      { key: 'label', label: 'Line above the badges', kind: 'text' },
      { key: 'image', label: 'App screenshot', kind: 'image' },
    ],
    defaults: () => ({ heading: 'Book Your Ride On The Go', text: '', label: 'Get the App', image: '/images/phone-app.png' }),
  },
  {
    type: 'homeBlog',
    label: 'Latest blog posts',
    group: 'Home page',
    description: 'The newest published posts from WebCMS → Blogs, with their photo, date and excerpt. Hidden until a post is published.',
    fields: [...head(), { key: 'count', label: 'How many posts', kind: 'number', hint: 'The newest published posts, 3 by default' }],
    defaults: () => ({ eyebrow: 'Blogs', heading: 'Insights from the Road', text: '', buttonLabel: 'View blogs', buttonUrl: '/blog', count: 3 }),
  },
  {
    type: 'homeReviews',
    label: 'Reviews with photos',
    group: 'Home page',
    description: 'Dark section of customer quotes, each with a photo, and an overall rating.',
    fields: [
      { key: 'eyebrow', label: 'Small line above', kind: 'text' },
      { key: 'heading', label: 'Heading (H2)', kind: 'text' },
      { key: 'rating', label: 'Rating', kind: 'text', hint: 'e.g. 4.9, or empty to hide' },
      { key: 'ratingNote', label: 'Next to the rating', kind: 'text', hint: 'e.g. from 2,400+ reviews' },
      {
        key: 'reviews',
        label: 'Reviews',
        kind: 'list',
        item: [
          { key: 'quote', label: 'Quote', kind: 'textarea' },
          { key: 'name', label: 'Name', kind: 'text' },
          { key: 'tag', label: 'Detail', kind: 'text', hint: 'e.g. Airport Transfer' },
          { key: 'image', label: 'Photo', kind: 'image' },
        ],
        blank: { quote: '', name: '', tag: '', image: '' },
      },
    ],
    defaults: () => ({ eyebrow: 'Testimonials', heading: 'Loved by thousands', rating: '4.9', ratingNote: 'from 2,400+ reviews', reviews: [] }),
  },
  {
    type: 'homeFaq',
    label: 'FAQs with a heading',
    group: 'Home page',
    description: 'Centred heading and questions in one or two columns, with a button.',
    fields: [
      { key: 'eyebrow', label: 'Small line above', kind: 'text' },
      { key: 'heading', label: 'Heading (H2)', kind: 'text' },
      { key: 'text', label: 'Intro', kind: 'textarea' },
      { key: 'columns', label: 'Columns', kind: 'select', options: ['2', '1'], hint: '2: the first half of the questions is on the left' },
      { key: 'items', label: 'Questions', kind: 'list', item: [{ key: 'q', label: 'Question', kind: 'text' }, { key: 'a', label: 'Answer', kind: 'textarea' }], blank: { q: 'New question', a: '' } },
      { key: 'buttonLabel', label: 'Button text', kind: 'text', hint: 'Leave empty for no button' },
      { key: 'buttonUrl', label: 'Button link', kind: 'url' },
    ],
    defaults: () => ({ eyebrow: "FAQ's", heading: 'Frequently Asked Questions', text: '', columns: '2', items: [{ q: 'How do I book?', a: '' }], buttonLabel: 'View All FAQs', buttonUrl: '/support' }),
  },
]
