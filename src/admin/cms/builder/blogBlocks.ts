import type { BlockDef } from './blocks'

/** The blog page's sections (website: components/blog/BlogSections.tsx has the same fields). Posts come from WebCMS → Blogs. */
export const BLOG_BLOCKS: BlockDef[] = [
  {
    type: 'blogHero',
    label: 'Blog header',
    group: 'Blog',
    description: 'Centred title on a photo. On a category’s page the title and text are the category’s.',
    fields: [
      { key: 'crumb', label: 'Breadcrumb', kind: 'text' },
      { key: 'heading', label: 'Title (H1)', kind: 'textarea' },
      { key: 'text', label: 'Intro', kind: 'textarea' },
      { key: 'image', label: 'Photo', kind: 'image' },
      { key: 'imageAlt', label: 'Photo description (ALT)', kind: 'text' },
      { key: 'overlay', label: 'Darken the photo (%)', kind: 'number', hint: '0 to 90' },
    ],
    defaults: () => ({ crumb: 'Blogs', heading: 'Blogs & News', text: '', image: '/images/design/blogs--hero.jpg', imageAlt: '', overlay: 35 }),
  },
  {
    type: 'blogList',
    label: 'Blog posts',
    group: 'Blog',
    description: 'Category filter, search, the posts nine to a page, and the featured post.',
    fields: [
      { key: 'filterLabel', label: 'Words before the filter', kind: 'text' },
      { key: 'allLabel', label: 'Filter: every category', kind: 'text' },
      { key: 'searchLabel', label: 'Search box', kind: 'text' },
      { key: 'eyebrow', label: 'Small line above', kind: 'text' },
      { key: 'heading', label: 'Heading (H2)', kind: 'text' },
      { key: 'text', label: 'Intro', kind: 'textarea' },
      { key: 'none', label: 'When nothing matches', kind: 'text' },
      { key: 'showFeatured', label: 'Show the featured post', kind: 'toggle' },
    ],
    defaults: () => ({ filterLabel: 'Filter by:', allLabel: 'All Categories', searchLabel: 'Search articles...', eyebrow: 'Latest Articles', heading: 'Our Latest Blogs And News', text: '', none: 'Nothing matches. Try other words or another category.', showFeatured: true }),
  },
]
