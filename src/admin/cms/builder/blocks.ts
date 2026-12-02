import { HOME_BLOCKS } from './homeBlocks'
import { SECTION_BLOCKS } from './sectionBlocks'
import { SERVICE_BLOCKS } from './serviceBlocks'
import { OVERVIEW_BLOCKS } from './overviewBlocks'
import { BLOG_BLOCKS } from './blogBlocks'

/**
 * Page builder blocks: what each section is, the settings it offers, and what it starts with.
 * A page stores `blocks` (an array of these) in its row; the website and the preview render the same JSON.
 */

/** `place`: a map search (list items only); it also stores <key>Lat, <key>Lng and <key>Airport. `form`: one of the brand's forms (WebCMS → Forms). */
export type FieldKind = 'text' | 'textarea' | 'html' | 'image' | 'url' | 'select' | 'number' | 'toggle' | 'color' | 'list' | 'place' | 'form'
export type Field = {
  key: string
  label: string
  kind: FieldKind
  hint?: string
  options?: string[]
  /** For `list`: the fields of each item. */
  item?: Field[]
  /** For `list`: what a new item starts with. */
  blank?: Record<string, unknown>
}

export type Block = {
  id: string
  type: string
  /** Hidden blocks stay in the page but are not shown on the website. */
  hidden?: boolean
  data: Record<string, unknown>
  style: BlockStyle
}

export type BlockStyle = {
  background: 'none' | 'light' | 'dark' | 'brand' | 'image'
  backgroundImage?: string
  padding: 'none' | 'small' | 'medium' | 'large'
  align: 'left' | 'center'
  width: 'narrow' | 'normal' | 'wide' | 'full'
  hideOnMobile?: boolean
  hideOnDesktop?: boolean
  anchor?: string
}

export type BlockDef = { type: string; label: string; group: 'Hero & booking' | 'Content' | 'Trust' | 'Services' | 'Media' | 'Layout' | 'Home page' | 'Blog'; description: string; fields: Field[]; defaults: () => Record<string, unknown>; style?: Partial<BlockStyle> }

const button: Field[] = [
  { key: 'label', label: 'Text', kind: 'text' },
  { key: 'url', label: 'Link', kind: 'url' },
  { key: 'variant', label: 'Style', kind: 'select', options: ['Primary', 'Secondary'] },
]

export const BLOCKS: BlockDef[] = [
  {
    type: 'hero',
    label: 'Hero banner',
    group: 'Hero & booking',
    description: 'Big heading, intro, buttons and a background photo. Its heading is the page H1.',
    fields: [
      { key: 'eyebrow', label: 'Small line above', kind: 'text' },
      { key: 'heading', label: 'Heading (H1)', kind: 'text' },
      { key: 'text', label: 'Intro', kind: 'textarea' },
      { key: 'image', label: 'Background photo', kind: 'image' },
      { key: 'imageAlt', label: 'Photo description (ALT)', kind: 'text' },
      { key: 'overlay', label: 'Darken photo (%)', kind: 'number' },
      { key: 'layout', label: 'Layout', kind: 'select', options: ['Photo behind', 'Photo right', 'No photo'] },
      { key: 'buttons', label: 'Buttons', kind: 'list', item: button, blank: { label: 'Book now', url: '/book', variant: 'Primary' } },
      { key: 'showBooking', label: 'Show the booking search in the hero', kind: 'toggle' },
      { key: 'defaultTab', label: 'Booking tab open first', kind: 'select', options: ['One-way', 'Hourly', 'Multiday'], hint: 'When the booking search is shown' },
    ],
    defaults: () => ({ eyebrow: 'Fixed prices · Free flight tracking', heading: 'Heathrow airport transfers', text: 'Executive cars, meet and greet in arrivals, and a price agreed before you travel.', image: '', imageAlt: '', overlay: 45, layout: 'Photo behind', buttons: [{ label: 'Get a price', url: '/book', variant: 'Primary' }, { label: 'Call us', url: 'tel:', variant: 'Secondary' }], showBooking: true }),
    style: { background: 'dark', padding: 'large' },
  },
  {
    type: 'booking',
    label: 'Booking search',
    group: 'Hero & booking',
    description: 'Pickup, drop-off, date and passengers, sending visitors to the booking page.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'buttonLabel', label: 'Button', kind: 'text' },
      { key: 'pickup', label: 'Pre-filled pickup', kind: 'text', hint: 'e.g. Heathrow Airport' },
      { key: 'dropoff', label: 'Pre-filled drop-off', kind: 'text' },
      { key: 'showReturn', label: 'Offer a return journey', kind: 'toggle' },
    ],
    defaults: () => ({ heading: 'Get an instant price', buttonLabel: 'See prices', pickup: '', dropoff: '', showReturn: true }),
    style: { background: 'light' },
  },
  {
    type: 'text',
    label: 'Text',
    group: 'Content',
    description: 'A heading and formatted text. Use it for most of the writing.',
    fields: [
      { key: 'heading', label: 'Heading (H2)', kind: 'text' },
      { key: 'body', label: 'Text', kind: 'html', hint: 'Plain text, or simple HTML: <b>, <i>, <a href>, <ul><li>, <h3>' },
    ],
    defaults: () => ({ heading: 'Why travel with us', body: '<p>Every journey is fixed-price and tracked. Your chauffeur watches your flight and waits 60 minutes free.</p>' }),
    style: { width: 'narrow' },
  },
  {
    type: 'imageText',
    label: 'Image and text',
    group: 'Content',
    description: 'A photo beside a heading, text and a button.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'body', label: 'Text', kind: 'html' },
      { key: 'image', label: 'Photo', kind: 'image' },
      { key: 'imageAlt', label: 'Photo description (ALT)', kind: 'text' },
      { key: 'imageSide', label: 'Photo side', kind: 'select', options: ['Left', 'Right'] },
      { key: 'buttonLabel', label: 'Button text', kind: 'text' },
      { key: 'buttonUrl', label: 'Button link', kind: 'url' },
    ],
    defaults: () => ({ heading: 'Meet and greet in arrivals', body: '<p>Your chauffeur waits with a name board and helps with your luggage.</p>', image: '', imageAlt: '', imageSide: 'Right', buttonLabel: 'Learn more', buttonUrl: '#' }),
  },
  {
    type: 'features',
    label: 'Feature grid',
    group: 'Content',
    description: 'Short reasons to book, in a grid of cards with icons.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'intro', label: 'Intro', kind: 'textarea' },
      { key: 'columns', label: 'Columns', kind: 'select', options: ['2', '3', '4'] },
      { key: 'items', label: 'Features', kind: 'list', item: [{ key: 'icon', label: 'Icon', kind: 'select', options: ['✈️', '🕒', '💷', '🚘', '🛡️', '⭐', '📍', '👔', '🧳', '📱'] }, { key: 'title', label: 'Title', kind: 'text' }, { key: 'text', label: 'Text', kind: 'textarea' }], blank: { icon: '⭐', title: 'New feature', text: '' } },
    ],
    defaults: () => ({
      heading: 'Everything included',
      intro: '',
      columns: '3',
      items: [
        { icon: '✈️', title: 'Flight tracking', text: 'We adjust your pickup if your flight is early or late.' },
        { icon: '🕒', title: '60 minutes free waiting', text: 'No rush through passport control.' },
        { icon: '💷', title: 'Fixed prices', text: 'The price you book is the price you pay.' },
      ],
    }),
  },
  {
    type: 'steps',
    label: 'How it works',
    group: 'Content',
    description: 'Numbered steps from booking to arrival.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'items', label: 'Steps', kind: 'list', item: [{ key: 'title', label: 'Title', kind: 'text' }, { key: 'text', label: 'Text', kind: 'textarea' }], blank: { title: 'Next step', text: '' } },
    ],
    defaults: () => ({ heading: 'How it works', items: [{ title: 'Get a price', text: 'Enter your journey and choose a car.' }, { title: 'Book in a minute', text: 'Pay securely, and get your confirmation by email.' }, { title: 'Meet your chauffeur', text: 'We track your flight and wait in arrivals.' }] }),
    style: { background: 'light' },
  },
  {
    type: 'fleet',
    label: 'Fleet',
    group: 'Services',
    description: 'Vehicle classes with passengers, luggage and a starting price. Filled from your fleet.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'intro', label: 'Intro', kind: 'textarea' },
      { key: 'showPrices', label: 'Show "from" prices', kind: 'toggle' },
      { key: 'buttonLabel', label: 'Button on each car', kind: 'text' },
    ],
    defaults: () => ({ heading: 'Choose your vehicle', intro: 'From business saloons to people carriers.', showPrices: true, buttonLabel: 'Book this car' }),
  },
  {
    type: 'pricing',
    label: 'Route prices',
    group: 'Services',
    description: 'Popular routes with their fixed prices.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'note', label: 'Note under the table', kind: 'text' },
      { key: 'items', label: 'Routes', kind: 'list', item: [{ key: 'from', label: 'From', kind: 'text' }, { key: 'to', label: 'To', kind: 'text' }, { key: 'price', label: 'Price (£)', kind: 'number' }, { key: 'vehicle', label: 'Vehicle', kind: 'text' }], blank: { from: 'Heathrow', to: 'Central London', price: 85, vehicle: 'Saloon' } },
    ],
    defaults: () => ({ heading: 'Popular fixed prices', note: 'Prices include parking, tolls and waiting. Book online for the exact fare.', items: [{ from: 'Heathrow', to: 'Central London', price: 85, vehicle: 'Saloon' }, { from: 'Gatwick', to: 'Central London', price: 110, vehicle: 'Saloon' }, { from: 'Heathrow', to: 'Gatwick', price: 120, vehicle: 'Saloon' }] }),
  },
  {
    type: 'stats',
    label: 'Numbers',
    group: 'Trust',
    description: 'Big numbers that build trust, like journeys completed or rating.',
    fields: [{ key: 'items', label: 'Numbers', kind: 'list', item: [{ key: 'value', label: 'Number', kind: 'text' }, { key: 'label', label: 'Label', kind: 'text' }], blank: { value: '100+', label: 'Label' } }],
    defaults: () => ({ items: [{ value: '250k+', label: 'Journeys completed' }, { value: '4.9/5', label: 'Average rating' }, { value: '24/7', label: 'Support' }, { value: '15', label: 'Years in London' }] }),
    style: { background: 'brand', padding: 'medium' },
  },
  {
    type: 'testimonials',
    label: 'Reviews',
    group: 'Trust',
    description: 'Customer quotes with names and star ratings.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'items', label: 'Reviews', kind: 'list', item: [{ key: 'quote', label: 'Quote', kind: 'textarea' }, { key: 'name', label: 'Name', kind: 'text' }, { key: 'detail', label: 'Detail', kind: 'text', hint: 'e.g. Heathrow → Mayfair' }, { key: 'stars', label: 'Stars', kind: 'select', options: ['5', '4', '3'] }], blank: { quote: '', name: '', detail: '', stars: '5' } },
    ],
    defaults: () => ({ heading: 'What our customers say', items: [{ quote: 'Driver was waiting with a sign even though the flight was an hour late. Spotless car.', name: 'Sarah M.', detail: 'Heathrow → Kensington', stars: '5' }, { quote: 'Booked for the whole team. Everything on time, great communication.', name: 'James P.', detail: 'Corporate account', stars: '5' }] }),
  },
  {
    type: 'logos',
    label: 'Logos',
    group: 'Trust',
    description: 'Partner, client or award logos in a row.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'items', label: 'Logos', kind: 'list', item: [{ key: 'image', label: 'Logo', kind: 'image' }, { key: 'name', label: 'Name (ALT)', kind: 'text' }], blank: { image: '', name: '' } },
    ],
    defaults: () => ({ heading: 'Trusted by', items: [{ image: '', name: 'Partner one' }, { image: '', name: 'Partner two' }, { image: '', name: 'Partner three' }, { image: '', name: 'Partner four' }] }),
    style: { padding: 'small' },
  },
  {
    type: 'faq',
    label: 'FAQs',
    group: 'Content',
    description: 'Questions and answers. Also added to search results as FAQ rich results.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'items', label: 'Questions', kind: 'list', item: [{ key: 'q', label: 'Question', kind: 'text' }, { key: 'a', label: 'Answer', kind: 'textarea' }], blank: { q: 'New question', a: '' } },
    ],
    defaults: () => ({ heading: 'Frequently asked questions', items: [{ q: 'What happens if my flight is delayed?', a: 'We track every flight and adjust your pickup time at no extra cost.' }, { q: 'Where will I meet my driver?', a: 'In the arrivals hall, holding a sign with your name.' }] }),
    style: { width: 'narrow' },
  },
  {
    type: 'cta',
    label: 'Call to action',
    group: 'Hero & booking',
    description: 'A bold strip with a short message and buttons.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'text', label: 'Text', kind: 'textarea' },
      { key: 'buttons', label: 'Buttons', kind: 'list', item: button, blank: { label: 'Book now', url: '/book', variant: 'Primary' } },
    ],
    defaults: () => ({ heading: 'Ready to book your transfer?', text: 'Get an instant fixed price in under a minute.', buttons: [{ label: 'Get a price', url: '/book', variant: 'Primary' }] }),
    style: { background: 'brand', align: 'center' },
  },
  {
    type: 'image',
    label: 'Image',
    group: 'Media',
    description: 'One photo with an optional caption.',
    fields: [
      { key: 'image', label: 'Photo', kind: 'image' },
      { key: 'alt', label: 'Description (ALT)', kind: 'text' },
      { key: 'caption', label: 'Caption', kind: 'text' },
      { key: 'rounded', label: 'Rounded corners', kind: 'toggle' },
    ],
    defaults: () => ({ image: '', alt: '', caption: '', rounded: true }),
  },
  {
    type: 'gallery',
    label: 'Gallery',
    group: 'Media',
    description: 'A grid of photos.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'columns', label: 'Columns', kind: 'select', options: ['2', '3', '4'] },
      { key: 'items', label: 'Photos', kind: 'list', item: [{ key: 'image', label: 'Photo', kind: 'image' }, { key: 'alt', label: 'Description (ALT)', kind: 'text' }], blank: { image: '', alt: '' } },
    ],
    defaults: () => ({ heading: '', columns: '3', items: [{ image: '', alt: '' }, { image: '', alt: '' }, { image: '', alt: '' }] }),
  },
  {
    type: 'video',
    label: 'Video',
    group: 'Media',
    description: 'A YouTube or Vimeo video.',
    fields: [
      { key: 'url', label: 'YouTube or Vimeo link', kind: 'url' },
      { key: 'title', label: 'Title', kind: 'text' },
    ],
    defaults: () => ({ url: '', title: '' }),
  },
  {
    type: 'map',
    label: 'Map',
    group: 'Media',
    description: 'A Google map of an address or place.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'place', label: 'Address or place', kind: 'text' },
      { key: 'height', label: 'Height (px)', kind: 'number' },
    ],
    defaults: () => ({ heading: '', place: 'Heathrow Airport, London', height: 360 }),
  },
  {
    type: 'contact',
    label: 'Contact form',
    group: 'Hero & booking',
    description: 'An enquiry form. Messages arrive as leads in the CRM with their campaign tracking.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'text', label: 'Text', kind: 'textarea' },
      { key: 'buttonLabel', label: 'Button', kind: 'text' },
      { key: 'showJourney', label: 'Ask for pickup, drop-off and date', kind: 'toggle' },
      { key: 'consent', label: 'Ask for marketing consent', kind: 'toggle' },
    ],
    defaults: () => ({ heading: 'Ask for a quote', text: 'Tell us about your journey and we will reply within the hour.', buttonLabel: 'Send', showJourney: true, consent: true }),
    style: { background: 'light', width: 'narrow' },
  },
  {
    type: 'columns',
    label: 'Columns',
    group: 'Layout',
    description: 'Two or three columns of heading and text.',
    fields: [{ key: 'items', label: 'Columns', kind: 'list', item: [{ key: 'heading', label: 'Heading', kind: 'text' }, { key: 'body', label: 'Text', kind: 'html' }], blank: { heading: 'Column', body: '' } }],
    defaults: () => ({ items: [{ heading: 'Airports', body: '<p>Heathrow, Gatwick, Stansted, Luton, City and Southend.</p>' }, { heading: 'Stations', body: '<p>King’s Cross, St Pancras, Paddington, Euston.</p>' }, { heading: 'Cruise ports', body: '<p>Southampton, Dover, Tilbury.</p>' }] }),
  },
  {
    type: 'divider',
    label: 'Spacer',
    group: 'Layout',
    description: 'Space between sections, with an optional line.',
    fields: [
      { key: 'size', label: 'Height', kind: 'select', options: ['Small', 'Medium', 'Large'] },
      { key: 'line', label: 'Show a line', kind: 'toggle' },
    ],
    defaults: () => ({ size: 'Medium', line: false }),
    style: { padding: 'none' },
  },
  {
    type: 'html',
    label: 'Custom HTML',
    group: 'Layout',
    description: 'Your own HTML for embeds. Scripts are not run in the preview.',
    fields: [{ key: 'code', label: 'HTML', kind: 'textarea' }],
    defaults: () => ({ code: '<div style="text-align:center">Custom embed</div>' }),
  },
]

// The website's home page sections (see homeBlocks.ts)
BLOCKS.push(...HOME_BLOCKS)
// Page header with breadcrumb, and content + booking search (see sectionBlocks.ts)
BLOCKS.push(...SECTION_BLOCKS)
// Sections of the service pages (see serviceBlocks.ts)
BLOCKS.push(...SERVICE_BLOCKS)
// Services and contact page sections
BLOCKS.push(...OVERVIEW_BLOCKS)
BLOCKS.push(...BLOG_BLOCKS)

export const BLOCK_BY_TYPE = Object.fromEntries(BLOCKS.map((b) => [b.type, b])) as Record<string, BlockDef>

export const DEFAULT_STYLE: BlockStyle = { background: 'none', padding: 'medium', align: 'left', width: 'normal' }

export const newId = () => Math.random().toString(36).slice(2, 10)

export function makeBlock(type: string): Block {
  const def = BLOCK_BY_TYPE[type]
  return { id: newId(), type, data: def ? def.defaults() : {}, style: { ...DEFAULT_STYLE, ...(def?.style ?? {}) } }
}

/** A copy with fresh ids, for duplicate and templates. */
export const cloneBlock = (b: Block): Block => ({ ...JSON.parse(JSON.stringify(b)) as Block, id: newId() })

/** Blocks from a stored row; anything malformed is dropped. */
export function readBlocks(value: unknown): Block[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((b): b is Block => !!b && typeof b === 'object' && typeof (b as Block).type === 'string' && !!BLOCK_BY_TYPE[(b as Block).type])
    .map((b) => ({ id: typeof b.id === 'string' ? b.id : newId(), type: b.type, hidden: !!b.hidden, data: b.data && typeof b.data === 'object' ? b.data : {}, style: { ...DEFAULT_STYLE, ...(b.style ?? {}) } }))
}

/** Ready-made layouts to start a page from. */
export const STARTERS: { id: string; name: string; description: string; blocks: () => Block[] }[] = [
  { id: 'blank', name: 'Blank page', description: 'Start with a heading and text.', blocks: () => [makeBlock('text')] },
  { id: 'airport', name: 'Airport transfer', description: 'Hero with booking, features, fleet, prices, reviews, FAQs.', blocks: () => ['hero', 'features', 'fleet', 'pricing', 'testimonials', 'faq', 'cta'].map(makeBlock) },
  { id: 'service', name: 'Service page', description: 'Hero, image and text, how it works, fleet, contact.', blocks: () => ['hero', 'imageText', 'steps', 'fleet', 'stats', 'contact'].map(makeBlock) },
  { id: 'city', name: 'City or area page', description: 'Hero, text, routes, columns of places, map, FAQs.', blocks: () => ['hero', 'text', 'pricing', 'columns', 'map', 'faq', 'cta'].map(makeBlock) },
  { id: 'corporate', name: 'Corporate travel', description: 'Hero, numbers, logos, features, reviews, contact form.', blocks: () => ['hero', 'stats', 'logos', 'features', 'testimonials', 'contact'].map(makeBlock) },
  { id: 'article', name: 'Blog article', description: 'Text, image, more text, call to action.', blocks: () => ['text', 'image', 'text', 'cta'].map(makeBlock) },
]

/** The brand's site look. Stored per brand as the `siteTheme` settings form. */
export type SiteTheme = {
  primary: string
  accent: string
  dark: string
  light: string
  text: string
  headingFont: string
  bodyFont: string
  radius: number
  logo: string
  siteName: string
}

export const THEME_DEFAULTS: Record<string, SiteTheme> = {
  pt: { primary: '#0b5fff', accent: '#ffb800', dark: '#0b1526', light: '#f3f6fb', text: '#1b2433', headingFont: 'Poppins', bodyFont: 'Inter', radius: 14, logo: '', siteName: 'Premium Transfers' },
  ac: { primary: '#16a34a', accent: '#0ea5e9', dark: '#0f1f17', light: '#f2faf5', text: '#1f2a24', headingFont: 'Montserrat', bodyFont: 'Inter', radius: 10, logo: '', siteName: 'AnyCar' },
  pc: { primary: '#b08d57', accent: '#1d1d1f', dark: '#111111', light: '#f7f4ef', text: '#222222', headingFont: 'Playfair Display', bodyFont: 'Lato', radius: 6, logo: '', siteName: 'PremiumChauffeur' },
}

export const FONTS = ['Inter', 'Poppins', 'Montserrat', 'Lato', 'Roboto', 'Open Sans', 'Playfair Display', 'Merriweather', 'DM Sans', 'Manrope']
