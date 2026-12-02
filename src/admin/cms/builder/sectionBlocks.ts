import type { BlockDef, Field } from './blocks'

/**
 * Page-top sections drawn by the website's own components (website: components/cms/PageSections.tsx).
 * Both sit under the fixed site header and make room for it.
 */

const buttons: Field = {
  key: 'buttons',
  label: 'Buttons',
  kind: 'list',
  item: [
    { key: 'label', label: 'Text', kind: 'text' },
    { key: 'url', label: 'Link', kind: 'url' },
    { key: 'variant', label: 'Style', kind: 'select', options: ['Primary', 'Secondary'] },
  ],
  blank: { label: 'Get a price', url: '/#book', variant: 'Primary' },
}

const background: Field[] = [
  { key: 'background', label: 'Background', kind: 'select', options: ['light', 'cream', 'dark', 'image'], hint: 'image: the photo below, darkened' },
  { key: 'image', label: 'Background photo', kind: 'image' },
  { key: 'imageAlt', label: 'Photo description (ALT)', kind: 'text' },
  { key: 'overlay', label: 'Darken the photo (%)', kind: 'number', hint: '0 to 90' },
]

export const SECTION_BLOCKS: BlockDef[] = [
  {
    type: 'pageHeader',
    label: 'Page header with breadcrumb',
    group: 'Hero & booking',
    description: 'Breadcrumb, big title (the page H1), subtitle and buttons, on a colour or a photo. The breadcrumb follows the page address unless you set your own.',
    fields: [
      { key: 'showBreadcrumb', label: 'Show the breadcrumb', kind: 'toggle' },
      {
        key: 'crumbs',
        label: 'Breadcrumb links (leave empty for Home › parts of the address › this page)',
        kind: 'list',
        item: [
          { key: 'label', label: 'Text', kind: 'text' },
          { key: 'url', label: 'Link', kind: 'url', hint: 'Empty for the last one' },
        ],
        blank: { label: '', url: '' },
      },
      { key: 'eyebrow', label: 'Small line above the title', kind: 'text' },
      { key: 'title', label: 'Title (H1)', kind: 'textarea', hint: 'Empty uses the page title. A new line starts a new line; **two stars** make a word bold.' },
      { key: 'subtitle', label: 'Subtitle', kind: 'textarea' },
      buttons,
      { key: 'align', label: 'Alignment', kind: 'select', options: ['left', 'center'] },
      { key: 'size', label: 'Size', kind: 'select', options: ['small', 'medium', 'large'] },
      ...background,
    ],
    defaults: () => ({ showBreadcrumb: true, crumbs: [], eyebrow: '', title: '', subtitle: 'A short line about this page.', buttons: [], align: 'left', size: 'medium', background: 'cream', image: '', imageAlt: '', overlay: 50 }),
  },
  {
    type: 'searchHero',
    label: 'Content + booking search',
    group: 'Hero & booking',
    description: 'Your text on one side (headline, intro, ticked points, buttons, ratings) and the website’s booking search with its tabs on the other.',
    fields: [
      { key: 'eyebrow', label: 'Small line above', kind: 'text' },
      { key: 'heading', label: 'Headline (H1)', kind: 'textarea', hint: 'A new line starts a new line; **two stars** make a word bold' },
      { key: 'text', label: 'Intro', kind: 'textarea' },
      { key: 'points', label: 'Ticked points', kind: 'list', item: [{ key: 'text', label: 'Text', kind: 'text' }], blank: { text: 'Fixed, all-inclusive price' } },
      buttons,
      { key: 'googleRating', label: 'Google rating', kind: 'text', hint: 'e.g. 4.9, or empty to hide' },
      { key: 'trustpilotRating', label: 'Trustpilot rating', kind: 'text', hint: 'e.g. 4.8, or empty to hide' },
      { key: 'defaultTab', label: 'Booking tab open first', kind: 'select', options: ['One-way', 'Hourly', 'Multiday'] },
      { key: 'searchSide', label: 'Booking search on the', kind: 'select', options: ['right', 'left'] },
      { key: 'height', label: 'Height', kind: 'select', options: ['tall', 'compact'] },
      ...background,
    ],
    defaults: () => ({
      eyebrow: 'Airport transfers',
      heading: 'Your airport ride,\n**fixed** and on time',
      text: 'Meet & greet at arrivals, real-time flight tracking, and 60 minutes free waiting time.',
      points: [{ text: 'Fixed, all-inclusive prices' }, { text: 'Free flight tracking' }, { text: 'Free changes up to 24 hours' }],
      buttons: [],
      googleRating: '4.9',
      trustpilotRating: '4.8',
      defaultTab: 'One-way',
      searchSide: 'right',
      height: 'tall',
      background: 'image',
      image: '/images/hero.jpg',
      imageAlt: 'Chauffeur-driven passenger in a luxury car',
      overlay: 45,
    }),
  },
  {
    type: 'form',
    label: 'Form',
    group: 'Content',
    description: 'A form from WebCMS → Forms: contact, quote or callback. Visitors fill it in on the page; entries arrive in WebCMS → Forms.',
    fields: [
      { key: 'heading', label: 'Heading', kind: 'text' },
      { key: 'text', label: 'Intro', kind: 'textarea' },
      { key: 'formId', label: 'Form', kind: 'form', hint: 'Only published forms show on the website.' },
    ],
    defaults: () => ({ heading: 'Get in touch', text: 'Send us a message and we’ll reply within one working day.', formId: '' }),
    style: { background: 'light', width: 'narrow' },
  },
]
