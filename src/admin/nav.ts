import {
  Activity,
  Anchor,
  Bot,
  Braces,
  ChartLine,
  CodeXml,
  Factory,
  FilePenLine,
  FlaskConical,
  GitPullRequestArrow,
  Globe,
  Languages,
  Lightbulb,
  ListTree,
  MapPin,
  Network,
  SlidersHorizontal,
  Sparkles,
  Split,
  Swords,
  TextSearch,
  TrendingUp,
  Waypoints,
  Workflow,
  Wrench,
  BadgePercent,
  BarChart3,
  Bell,
  Briefcase,
  BriefcaseBusiness,
  Building2,
  Calculator,
  CalendarDays,
  CarFront,
  CircleUser,
  ClipboardList,
  ExternalLink,
  FileCheck,
  FileQuestion,
  FileText,
  Handshake,
  LayoutDashboard,
  LayoutTemplate,
  MapPinned,
  MessageCircle,
  MessageSquareWarning,
  RadioTower,
  Settings,
  Shield,
  ShieldCheck,
  User,
  UserCog,
  UserPlus,
  Users,
  ClipboardCheck,
  MonitorSmartphone,
  ScrollText,
  ShieldAlert,
  type LucideIcon,
  Megaphone,
} from 'lucide-react'

// Premium Transfers admin menu, grouped the way a dispatch CRM is used:
// sell, book, look after the customer, then run the fleet. Settings sit last in each group.
// Page ids double as the URL hash (#/enquiry/quote).

export type NavLeaf = { id: string; label: string }
export type NavEntry = { id: string; label: string; icon: LucideIcon; color: string; children?: NavLeaf[] }
export type NavSection = { title: string; items: NavEntry[] }

export const nav: NavSection[] = [
  {
    // One dashboard for every role: operations, business (CEO), sales, technology (CTO) and SEO,
    // shown by what Dashboard setup gives the role. The old CEO and CTO pages open it.
    title: 'Overview',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, color: 'var(--sys-blue)' }],
  },
  {
    title: 'Sales',
    items: [
      {
        id: 'leads',
        label: 'Lead management',
        icon: UserPlus,
        color: 'var(--sys-pink)',
        children: [
          { id: 'leads/all', label: 'All Leads' },
          { id: 'leads/pipeline', label: 'Lead Pipeline' },
          { id: 'leads/activities', label: 'Lead Activities' },
          { id: 'leads/sources', label: 'Lead Sources' },
          { id: 'leads/settings', label: 'Lead Settings' },
        ],
      },
      {
        id: 'sales',
        label: 'Sales numbers',
        icon: BadgePercent,
        color: 'var(--sys-pink)',
        children: [
          { id: 'sales/numbers', label: 'Forecast and funnel' },
          { id: 'channels/inbox', label: 'Channel inbox' },
        ],
      },
      {
        id: 'opportunities',
        label: 'Opportunities',
        icon: Handshake,
        color: 'var(--sys-indigo)',
        children: [
          { id: 'opportunities/all', label: 'All opportunities' },
          { id: 'opportunities/pipeline', label: 'Pipeline' },
        ],
      },
      {
        id: 'enquiry',
        label: 'Enquiry',
        icon: FileQuestion, color: 'var(--sys-orange)',
        children: [
          { id: 'enquiry/quote', label: 'Quote Enquiry' },
          { id: 'enquiry/checkout', label: 'Checkout Enquiry' },
          { id: 'enquiry/abandon-cart', label: 'Abandon Cart Enquiry' },
          { id: 'enquiry/business', label: 'Business Enquiry' },
          { id: 'enquiry/contact', label: 'Contact Enquiry' },
          { id: 'enquiry/chat-ai', label: 'Booking Chat AI Enquiry' },
          { id: 'enquiry/carrier', label: 'Become A Carrier Enquiry' },
        ],
      },
      {
        id: 'quotations',
        label: 'Quotations Management',
        icon: FileText,
        color: 'var(--sys-indigo)',
        children: [
          { id: 'quotations/all', label: 'All Quotations' },
          { id: 'quotations/negotiation', label: 'Negotiation' },
          { id: 'quotations/settings', label: 'Settings' },
        ],
      },
      { id: 'price-calculator', label: 'Price Calculator', icon: Calculator, color: 'var(--sys-gray)' },
    ],
  },
  {
    title: 'Bookings',
    items: [
      {
        id: 'booking',
        label: 'Booking',
        icon: ClipboardList, color: 'var(--sys-blue)',
        children: [
          { id: 'booking/upcoming', label: 'Upcoming Bookings' },
          { id: 'booking/past', label: 'Past Bookings' },
          { id: 'booking/website', label: 'Website Bookings' },
          { id: 'booking/rules', label: 'Booking Rules' },
        ],
      },
      {
        id: 'company-booking',
        label: 'Company Booking',
        icon: CalendarDays, color: 'var(--sys-teal)',
        children: [
          { id: 'company-booking/upcoming', label: 'Upcoming Bookings' },
          { id: 'company-booking/past', label: 'Past Bookings' },
        ],
      },
    ],
  },
  {
    title: 'Customers',
    items: [
      { id: 'customers', label: 'Customers', icon: User, color: 'var(--sys-cyan)' },
      {
        id: 'corporate',
        label: 'Corporate',
        icon: Users, color: 'var(--sys-indigo)',
        children: [
          { id: 'corporate/accounts', label: 'Accounts' },
          { id: 'corporate/deferred-charges', label: 'Deferred Charges' },
        ],
      },
      { id: 'trade', label: 'Trade', icon: BriefcaseBusiness, color: 'var(--sys-purple)' },
      {
        id: 'affiliates',
        label: 'Affiliates',
        icon: BadgePercent,
        color: 'var(--sys-purple)',
        children: [
          { id: 'affiliates/all', label: 'Partners' },
          { id: 'affiliates/review', label: 'Review and payouts' },
        ],
      },
      { id: 'customers/duplicates', label: 'Duplicate customers', icon: Users, color: 'var(--sys-cyan)' },
      { id: 'complaints', label: 'Complaints', icon: MessageSquareWarning, color: 'var(--sys-red)' },
    ],
  },
  {
    title: 'Operations',
    items: [
      {
        id: 'operators',
        label: 'Operator',
        icon: Building2, color: 'var(--sys-orange)',
        children: [
          { id: 'operators/all', label: 'All Operators' },
          { id: 'operators/onboard', label: 'Onboard operator' },
          { id: 'operators/assignments', label: 'Operator Assignments' },
          { id: 'operators/vehicles', label: 'Operator Vehicles' },
          { id: 'operators/compliance', label: 'Operator Compliance' },
          { id: 'operators/settlements', label: 'Settlements' },
          { id: 'operators/settings', label: 'Operator Settings' },
        ],
      },
      {
        id: 'drivers',
        label: 'Drivers',
        icon: FileCheck, color: 'var(--sys-green)',
        children: [
          { id: 'drivers/list', label: 'Drivers' },
          { id: 'drivers/compliance', label: 'Driver Compliance' },
          { id: 'drivers/reminders', label: 'Reminder History' },
          { id: 'drivers/compliance-settings', label: 'Compliance Settings' },
        ],
      },
      { id: 'driver-live-locations', label: 'Driver Live Locations', icon: MapPinned, color: 'var(--sys-red)' },
      {
        id: 'fleets',
        label: 'Fleets',
        icon: CarFront, color: 'var(--sys-mint)',
        children: [
          { id: 'fleets/details', label: 'Fleet Details' },
          { id: 'fleets/type', label: 'Fleet Type' },
          { id: 'fleets/make', label: 'Vehicle Make' },
          { id: 'fleets/price', label: 'Fleet Price' },
          { id: 'fleets/event-pricing', label: 'Event Pricing' },
          { id: 'fleets/hire-rules', label: 'Hire Rules & Extras' },
          { id: 'fleets/wedding-cars', label: 'Wedding Fleet' },
          { id: 'fleets/wedding-extras', label: 'Wedding Extras' },
          { id: 'fleets/wedding-settings', label: 'Wedding Settings' },
        ],
      },
      { id: 'tours/packages', label: 'Tour Packages', icon: MapPinned, color: 'var(--sys-orange)' },
    ],
  },
  {
    title: 'Insights',
    items: [
      {
        id: 'reporting',
        label: 'Reporting',
        icon: BarChart3, color: 'var(--sys-pink)',
        children: [
          { id: 'reporting/bookings', label: 'Booking Report' },
          { id: 'reporting/revenue', label: 'Revenue Report' },
          { id: 'reporting/payments', label: 'Payments & Invoices' },
          { id: 'reporting/operators', label: 'Operator Report' },
          { id: 'reporting/drivers', label: 'Driver Report' },
        ],
      },
    ],
  },
  {
    title: 'Recruitment',
    items: [
      {
        id: 'jobs',
        label: 'Jobs',
        icon: Briefcase, color: 'var(--sys-brown)',
        children: [
          { id: 'jobs/list', label: 'Jobs' },
          { id: 'jobs/applications', label: 'Job Applications' },
        ],
      },
    ],
  },
  {
    title: 'Communication',
    items: [
      { id: 'notifications', label: 'Notifications', icon: Bell, color: 'var(--sys-red)' },
      { id: 'whatsapp', label: 'WhatsApp Messaging', icon: MessageCircle, color: 'var(--sys-green)' },
      { id: 'broadcast', label: 'Broadcast Messages', icon: RadioTower, color: 'var(--sys-orange)' },
    ],
  },
  {
    title: 'Marketing',
    items: [
      {
        id: 'marketing',
        label: 'Marketing',
        icon: Megaphone, color: 'var(--sys-pink)',
        children: [
          { id: 'marketing/dashboard', label: 'Marketing Dashboard' },
          { id: 'marketing/campaigns', label: 'Campaigns' },
          { id: 'marketing/utm', label: 'UTM Builder' },
          { id: 'marketing/spend', label: 'Spend' },
          { id: 'marketing/audiences', label: 'Audiences' },
          { id: 'marketing/messages', label: 'Email & WhatsApp' },
          { id: 'marketing/social', label: 'Social Calendar' },
          { id: 'marketing/automation', label: 'Automation' },
          { id: 'marketing/consent', label: 'Consent' },
          { id: 'marketing/alerts', label: 'Alerts' },
          { id: 'marketing/settings', label: 'Marketing Settings' },
        ],
      },
    ],
  },
  {
    title: 'Website',
    items: [
      {
        id: 'webcms',
        label: 'WebCMS',
        icon: LayoutTemplate, color: 'var(--sys-blue)',
        children: [
          { id: 'webcms/pages', label: 'Pages' },
          { id: 'webcms/menus', label: 'Menus' },
          { id: 'webcms/header-footer', label: 'Header & Footer' },
          { id: 'webcms/media', label: 'Media Library' },
          { id: 'webcms/blogs', label: 'Blogs' },
          { id: 'webcms/categories', label: 'Categories' },
          { id: 'webcms/redirects', label: 'Redirects' },
          { id: 'webcms/sitemap', label: 'Sitemap' },
          { id: 'webcms/forms', label: 'Forms' },
        ],
      },
      { id: 'links', label: 'Links', icon: ExternalLink, color: 'var(--sys-teal)' },
    ],
  },
  {
    // From the SEO Control Center spec (§7), in the same order
    title: 'SEO Management',
    items: [
      { id: 'seo/overview', label: 'Overview Dashboard', icon: Activity, color: 'var(--sys-blue)' },
      { id: 'seo/domains', label: 'Domain Management', icon: Globe, color: 'var(--sys-indigo)' },
      { id: 'seo/channels', label: 'Channel Management', icon: Split, color: 'var(--sys-purple)' },
      { id: 'seo/pages', label: 'SEO Page Studio', icon: FilePenLine, color: 'var(--sys-blue)' },
      { id: 'seo/dynamic', label: 'Dynamic SEO Engine', icon: Braces, color: 'var(--sys-orange)' },
      { id: 'seo/generator', label: 'Landing Page Generator', icon: Factory, color: 'var(--sys-teal)' },
      { id: 'seo/keywords', label: 'Keyword Intelligence', icon: TextSearch, color: 'var(--sys-green)' },
      { id: 'seo/competitors', label: 'Competitor Intelligence', icon: Swords, color: 'var(--sys-red)' },
      { id: 'seo/opportunities', label: 'SEO Opportunity Engine', icon: Lightbulb, color: 'var(--sys-yellow)' },
      { id: 'seo/local', label: 'Local SEO', icon: MapPin, color: 'var(--sys-red)' },
      { id: 'seo/internal-links', label: 'Internal Link Intelligence', icon: Network, color: 'var(--sys-cyan)' },
      { id: 'seo/technical', label: 'Technical SEO', icon: Wrench, color: 'var(--sys-gray)' },
      { id: 'seo/sitemaps', label: 'Sitemap Manager', icon: ListTree, color: 'var(--sys-green)' },
      { id: 'seo/robots', label: 'Robots.txt Manager', icon: Bot, color: 'var(--sys-gray)' },
      { id: 'seo/canonicals', label: 'Canonical Manager', icon: Anchor, color: 'var(--sys-teal)' },
      { id: 'seo/redirects', label: 'Redirect Manager', icon: Waypoints, color: 'var(--sys-orange)' },
      { id: 'seo/schema', label: 'Schema Studio', icon: CodeXml, color: 'var(--sys-purple)' },
      { id: 'seo/ai', label: 'AI SEO Studio', icon: Sparkles, color: 'var(--sys-pink)' },
      { id: 'seo/international', label: 'International SEO', icon: Languages, color: 'var(--sys-indigo)' },
      { id: 'seo/analytics', label: 'SEO Analytics', icon: ChartLine, color: 'var(--sys-blue)' },
      { id: 'seo/bi', label: 'SEO Business Intelligence', icon: TrendingUp, color: 'var(--sys-green)' },
      { id: 'seo/automation', label: 'SEO Automation', icon: Workflow, color: 'var(--sys-orange)' },
      { id: 'seo/experiments', label: 'SEO Experiment Lab', icon: FlaskConical, color: 'var(--sys-mint)' },
      { id: 'seo/approvals', label: 'Approval & Version History', icon: GitPullRequestArrow, color: 'var(--sys-teal)' },
      { id: 'seo/settings', label: 'Settings & Permissions', icon: SlidersHorizontal, color: 'var(--sys-gray)' },
    ],
  },
  {
    title: 'Configuration',
    items: [
      {
        id: 'master',
        label: 'Master',
        icon: Shield, color: 'var(--sys-gray)',
        children: [
          { id: 'master/markups', label: 'Mark-ups' },
          { id: 'master/discount', label: 'Discount' },
          { id: 'master/settings', label: 'Settings' },
        ],
      },
      { id: 'system-settings', label: 'System Settings', icon: Settings, color: 'var(--sys-gray)' },
    ],
  },
  {
    title: 'Administration',
    items: [
      { id: 'dashboard-setup', label: 'Dashboard setup', icon: LayoutDashboard, color: 'var(--sys-teal)' },
      { id: 'roles', label: 'Roles & Permissions', icon: ShieldCheck, color: 'var(--sys-blue)' },
      { id: 'admin-users', label: 'Admin Users', icon: UserCog, color: 'var(--sys-purple)' },
      { id: 'organization', label: 'Organization', icon: Network, color: 'var(--sys-indigo)' },
      { id: 'sessions', label: 'Sessions', icon: MonitorSmartphone, color: 'var(--sys-cyan)' },
      { id: 'access-review', label: 'Access Review', icon: ClipboardCheck, color: 'var(--sys-orange)' },
      { id: 'security', label: 'Security', icon: ShieldAlert, color: 'var(--sys-red)' },
      { id: 'audit', label: 'Audit Log', icon: ScrollText, color: 'var(--sys-brown)' },
      { id: 'profile', label: 'Profile', icon: CircleUser, color: 'var(--sys-gray)' },
    ],
  },
]

/** Top-level entry for a page id (its own entry, or the parent of a submenu page). */
export const entryOf = (id: string) =>
  nav.flatMap((s) => s.items).find((i) => i.id === id || i.children?.some((c) => c.id === id))
  ?? (id === 'quotations/new' ? nav.flatMap((s) => s.items).find((i) => i.id === 'quotations') : undefined)
  ?? (id === 'webcms/builder' ? nav.flatMap((s) => s.items).find((i) => i.id === 'webcms') : undefined)

/** Every routable page id with its label and the parent's label (for the page caption). */
export const pages: Record<string, { label: string; parent?: string }> = Object.fromEntries(
  nav.flatMap((s) => s.items.flatMap((i) => (i.children ? i.children.map((c) => [c.id, { label: c.label, parent: i.label }]) : [[i.id, { label: i.label, parent: s.title === 'Overview' ? undefined : s.title }]]))),
)

// Chauffeur Group modules without a Premium Transfers page (shown as "coming soon")
pages['quotations/new'] = { label: 'New quotation', parent: 'Quotations Management' }
pages['webcms/builder'] = { label: 'Page builder', parent: 'WebCMS' }
pages['group/procurement'] = { label: 'Procurement', parent: 'Chauffeur Group' }
pages['group/projects'] = { label: 'Projects', parent: 'Chauffeur Group' }

/** Old bookmarks of the single Quotations page. */
// The CEO and CTO dashboards are sections of the one dashboard now; Sales & CRM is Sales numbers
export const pageAlias: Record<string, string> = { quotations: 'quotations/all', 'leads/create': 'leads/all', 'group/ceo': 'dashboard', 'group/cto': 'dashboard', 'group/sales': 'sales/numbers' }

export const DEFAULT_PAGE = 'dashboard'
