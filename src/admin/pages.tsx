import type { ReactNode } from 'react'
import type { BrandId } from '../data/ceo'
import OperationsPage from './bookings/OperationsPage'
import WebsiteBookings, { BookingsPage } from './bookings/LiveBookings'
import FleetPage from './fleet/FleetPage'
import FleetPricePage from './fleet/FleetPricePage'
import CustomersPage from './customers/CustomersPage'
import SettingsPage from './settings/SettingsPage'
import UsersPage from './governance/UsersPage'
import OrganizationPage from './governance/OrganizationPage'
import SessionsPage from './governance/SessionsPage'
import AccessReviewPage from './governance/AccessReviewPage'
import SecurityPage from './governance/SecurityPage'
import AuditPage from './governance/AuditPage'
import ResourcePage from './engine/ResourcePage'
import FormPage from './engine/FormPage'
import { forms, resources } from './resources'
import DashboardPage from './pages/DashboardPage'
import DashboardSetupPage from './pages/DashboardSetupPage'
import PriceCalculatorPage from './pages/PriceCalculatorPage'
import QuoteWizardPage from './pages/QuoteWizardPage'
import OperatorOnboarding from './pages/OperatorOnboarding'
import NegotiationDeskPage from './pages/NegotiationDeskPage'
import CompliancePage from './pages/CompliancePage'
import LiveMapPage from './pages/LiveMapPage'
import ReportingPage from './pages/ReportingPage'
import BookingReport from './reports/BookingReport'
import { DriverReport, OperatorReport } from './reports/SupplyReports'
import WhatsAppPage from './pages/WhatsAppPage'
import { FleetTypePage, ProfilePage, RolesPage, SitemapPage } from './pages/SystemPages'
import FinancePage from './finance/FinancePage'
import { SeoList } from './seo/resources'
import { AnalyticsPage, BiPage, OverviewPage } from './seo/pages/Insights'
import { AiPage, ChannelsPage, DynamicPage, GeneratorPage } from './seo/pages/Engine'
import { InternalLinksPage, InternationalPage, RobotsPage, SchemaPage, SitemapsPage } from './seo/pages/Technical'
import { ApprovalsPage, RunLog, SeoSettingsPage } from './seo/pages/Governance'
import { LeadPipelinePage } from './pages/LeadPages'
import { OpportunityPipelinePage } from './pages/OpportunityPages'
import { LeadDeskPage } from './pages/LeadDeskPage'
import { CustomerDeskPage } from './pages/CustomerDeskPage'
import { AffiliateDeskPage, ChannelInboxPage, CustomerDuplicatesPage, SalesNumbersPage } from './pages/CommercialPages'
import MarketingDashboardPage from './marketing/DashboardPage'
import MediaLibraryPage from './cms/MediaLibraryPage'
import FormsPage from './cms/FormsPage'
import PageBuilder from './cms/builder/PageBuilder'
import CampaignsPage from './marketing/CampaignsPage'
import { SpendPage, UtmBuilderPage } from './marketing/ToolsPages'
import { AudiencesPage, ConsentPage } from './marketing/AudiencePages'
import { MessagesPage, SocialPage } from './marketing/OutreachPages'
import { AlertsPage, AutomationPage, MarketingSettingsPage } from './marketing/AutomationPages'

type Ctx = { brand: BrandId; go: (id: string) => void; onBrand: (b: BrandId) => void }

/** Every Premium Transfers menu page id → its screen. The Chauffeur Group dashboards are rendered by the layout. */
const custom: Record<string, (c: Ctx) => ReactNode> = {
  dashboard: (c) => <DashboardPage {...c} />,
  'marketing/dashboard': (c) => <MarketingDashboardPage go={c.go} />,
  'marketing/campaigns': () => <CampaignsPage />,
  'marketing/utm': () => <UtmBuilderPage />,
  'marketing/spend': () => <SpendPage />,
  'marketing/audiences': () => <AudiencesPage />,
  'marketing/messages': () => <MessagesPage />,
  'marketing/social': () => <SocialPage />,
  'marketing/automation': () => <AutomationPage />,
  'marketing/consent': () => <ConsentPage />,
  'marketing/alerts': () => <AlertsPage />,
  'marketing/settings': () => <MarketingSettingsPage />,
  'dashboard-setup': () => <DashboardSetupPage />,
  'leads/pipeline': () => <LeadPipelinePage />,
  'opportunities/pipeline': () => <OpportunityPipelinePage />,
  'price-calculator': (c) => <PriceCalculatorPage go={c.go} />,
  'quotations/new': (c) => <QuoteWizardPage go={c.go} />,
  'quotations/negotiation': () => <NegotiationDeskPage />,
  'booking/upcoming': (c) => <BookingsPage key="b-up" brand={c.brand} view="upcoming" />,
  'booking/past': (c) => <BookingsPage key="b-past" brand={c.brand} view="past" />,
  'booking/website': (c) => <WebsiteBookings brand={c.brand} />,
  'company-booking/upcoming': (c) => <OperationsPage key="c-up" brand={c.brand} scope={{ when: 'upcoming', company: true }} />,
  'company-booking/past': (c) => <OperationsPage key="c-past" brand={c.brand} scope={{ when: 'past', company: true }} />,
  'drivers/list': () => <FleetPage key="drivers" only="drivers" />,
  'drivers/compliance': (c) => <CompliancePage go={c.go} />,
  'drivers/compliance-settings': () => <FormPage form={forms['drivers/compliance-settings']} />,
  'quotations/settings': () => <FormPage form={forms['quotations/settings']} />,
  'leads/settings': () => <FormPage form={forms['leads/settings']} />,
  'operators/settings': () => <FormPage form={forms['operators/settings']} />,
  'operators/onboard': (c) => <OperatorOnboarding go={c.go} />,
  'driver-live-locations': () => <LiveMapPage />,
  customers: (c) => <CustomersPage key="cust" brand={c.brand} only="customers" go={c.go} />,
  'customers/duplicates': () => <CustomerDuplicatesPage />,
  'affiliates/review': () => <AffiliateDeskPage />,
  'sales/numbers': () => <SalesNumbersPage />,
  'channels/inbox': () => <ChannelInboxPage />,
  'corporate/accounts': (c) => (
    <>
      <CustomersPage key="acc" brand={c.brand} only="accounts" />
      <FinancePage brand={c.brand} />
    </>
  ),
  'fleets/type': (c) => <FleetTypePage go={c.go} />,
  'fleets/details': () => <FleetPage key="vehicles" only="vehicles" />,
  'fleets/price': () => <FleetPricePage />,
  'fleets/hire-rules': () => <FormPage form={forms['fleets/hire-rules']} />,
  'fleets/wedding-settings': () => <FormPage key="wedding" form={forms['fleets/wedding-settings']} />,
  'reporting/bookings': (c) => <BookingReport key="rb" brand={c.brand} />,
  'reporting/operators': (c) => <OperatorReport key="ro" brand={c.brand} />,
  'reporting/revenue': (c) => <ReportingPage key="rr" kind="revenue" brand={c.brand} />,
  'reporting/payments': (c) => <ReportingPage key="rp" kind="payments" brand={c.brand} />,
  'reporting/drivers': (c) => <DriverReport key="rd" brand={c.brand} />,
  'booking/rules': () => <FormPage key="booking-rules" form={forms['booking/rules']} />,
  whatsapp: () => <WhatsAppPage />,
  'webcms/header-footer': () => <FormPage key="hf" form={forms['webcms/header-footer']} />,
  'webcms/sitemap': () => <SitemapPage />,
  'webcms/media': () => <MediaLibraryPage />,
  'webcms/forms': () => <FormsPage />,
  'webcms/builder': (c) => <PageBuilder go={c.go} />,
  'master/settings': () => <FormPage key="ms" form={forms['master/settings']} />,
  'system-settings': () => <SettingsPage key="site" only="site" />,
  roles: (c) => <RolesPage go={c.go} />,
  'admin-users': () => <UsersPage />,
  organization: () => <OrganizationPage />,
  sessions: () => <SessionsPage />,
  'access-review': () => <AccessReviewPage />,
  security: () => <SecurityPage />,
  audit: () => <AuditPage />,
  profile: () => <ProfilePage />,
  'seo/overview': (c) => <OverviewPage go={c.go} />,
  'seo/channels': () => <ChannelsPage />,
  'seo/dynamic': () => <DynamicPage />,
  'seo/generator': (c) => <GeneratorPage go={c.go} />,
  'seo/internal-links': () => <InternalLinksPage />,
  'seo/sitemaps': () => <SitemapsPage />,
  'seo/robots': () => <RobotsPage />,
  'seo/schema': () => <SchemaPage />,
  'seo/ai': () => <AiPage />,
  'seo/international': () => <InternationalPage />,
  'seo/analytics': (c) => <AnalyticsPage go={c.go} />,
  'seo/bi': () => <BiPage />,
  'seo/automation': () => (
    <div className="flex flex-col gap-6">
      <SeoList id="seo/automation" />
      <RunLog />
    </div>
  ),
  'seo/approvals': () => <ApprovalsPage />,
  'seo/settings': () => <SeoSettingsPage />,
  ...Object.fromEntries(['seo/domains', 'seo/pages', 'seo/keywords', 'seo/competitors', 'seo/opportunities', 'seo/local', 'seo/technical', 'seo/canonicals', 'seo/redirects', 'seo/experiments'].map((id) => [id, () => <SeoList id={id} />])),
}

export function renderPage(id: string, ctx: Ctx): ReactNode | null {
  if (id.startsWith('leads/open/')) return <LeadDeskPage id={Number(id.split('/')[2])} go={ctx.go} />
  if (id.startsWith('customers/open/')) return <CustomerDeskPage id={Number(id.split('/')[2])} go={ctx.go} />
  if (custom[id]) return custom[id](ctx)
  if (resources[id]) return <ResourcePage key={id} res={resources[id]} />
  return null
}

/** Short line above each page title. */
export const captions: Record<string, string> = {
  dashboard: 'Premium Transfers · today at a glance',
  'dashboard-setup': 'Choose the operational, CEO, sales, CTO and SEO analytics each role sees',
  'leads/all': 'Everyone who might book',
  'leads/sources': 'Where new leads come from',
  'leads/pipeline': 'Move a lead from first contact to a booking',
  'opportunities/all': 'Qualified requirements, weighted by how likely they are to close',
  'opportunities/pipeline': 'Requirement through to a won booking',
  'customers/duplicates': 'Review people who share an email before anyone is merged',
  'affiliates/all': 'Tracking, commission and the dispute window',
  'affiliates/review': 'Fraud review, then payout only after the window',
  'sales/numbers': 'Forecast, funnel, account health and approved incentives',
  'channels/inbox': 'Email and WhatsApp, only where a connector is switched on',
  'leads/activities': 'Calls, emails and notes',
  'leads/settings': 'Assignment, duplicates, follow-up, qualification and conversion',
  'quotations/all': 'Edit a quotation, contact the customer, and follow the timeline',
  'quotations/new': 'Choose the customer, then search the journey and preview the proposal',
  'quotations/negotiation': 'Counter offers, approvals and follow-ups on quotations the customer has',
  'quotations/settings': 'Reminders, follow-ups and negotiation limits after a quotation is sent',
  'price-calculator': 'Instant fares for phone and email enquiries',
  'booking/upcoming': 'Live bookings that are still open: confirm, assign a driver, change, take payment',
  'booking/past': 'Completed, cancelled and no-show bookings',
  'booking/website': 'What customers booked online: one way, hourly, wedding and multi-day',
  'company-booking/upcoming': 'Open jobs for corporate-account passengers',
  'company-booking/past': 'Completed and cancelled corporate journeys',
  'operators/all': 'Partner companies that supply vehicles',
  'operators/onboard': 'Company, operations, commercial terms and compliance for a new operator',
  'operators/vehicles': 'Cars each operator can send',
  'operators/compliance': 'Operator licences and insurance',
  'operators/assignments': 'Jobs offered to an operator',
  'operators/settlements': 'What is owed to each operator',
  'operators/settings': 'Offers, compliance warnings and payouts',
  'driver-live-locations': 'Where every chauffeur is right now',
  customers: 'Proposals, contact and offers for each customer',
  'corporate/accounts': 'Credit terms, balances, payments and invoices',
  'fleets/details': 'Registration, fleet type, passengers, luggage and photos',
  'fleets/price': 'Mile bands (£ per mile), night surcharge and airport charges. The hourly price also prices hourly and multi-day hire',
  'fleets/wedding-cars': 'Cars, prices and photos of the website’s wedding booking',
  'tours/packages': 'Sightseeing tours on the website: details, photos, prices and the day’s plan',
  'fleets/wedding-extras': 'Ribbons, flowers and other extras offered with a wedding',
  'fleets/wedding-settings': 'Hours, full day times, included items and notes of the wedding booking',
  'fleets/hire-rules': 'VAT, markup, hourly and multi-day rules and the extras offered when booking',
  'system-settings': 'Company, domains, currency, language, mail, maps, payments and maintenance for the selected brand',
  'admin-users': 'Lifecycle, organization, brand and market access',
  organization: 'Departments, teams and markets used as access scopes',
  sessions: 'Every open sign-in, with revoke',
  'access-review': 'Excessive privileges, dormant accounts and movers',
  security: 'Failed sign-ins and security events',
  audit: 'Who changed what, when and why',
  'marketing/dashboard': 'Spend, leads, bookings and revenue by channel and campaign',
  'marketing/campaigns': 'Plan, approve and run campaigns with their budgets',
  'marketing/utm': 'Tracking links that credit leads to the right campaign',
  'marketing/spend': 'Budget use and spend imported from ad platforms',
  'marketing/audiences': 'Groups of customers and leads to message',
  'marketing/messages': 'Email and WhatsApp campaigns, sent only with consent',
  'marketing/social': 'Plan, approve and record social posts',
  'marketing/automation': 'Rules that act on new leads, quotations and customers',
  'marketing/consent': 'Who agreed to marketing, on which channel',
  'marketing/alerts': 'Budget, cost and tracking warnings',
  'marketing/settings': 'Budget thresholds, approval limits, attribution and KPIs',
  'seo/overview': 'SEO across every domain and channel',
  'seo/domains': 'Brands, country sites, subdomains and white-label partners',
  'seo/channels': 'Separate defaults for passengers and partners',
  'seo/pages': 'Metadata, headings, previews and on-page checks',
  'seo/dynamic': 'Templates that fill metadata from your own data',
  'seo/generator': 'Bulk drafts for airports, cities, routes and vehicles',
  'seo/keywords': 'Clusters, targets and cannibalisation',
  'seo/competitors': 'Who you compete with, and where the gaps are',
  'seo/opportunities': 'Pages worth creating, from what you already serve',
  'seo/local': 'City, airport, station and venue coverage',
  'seo/internal-links': 'Suggested links, orphans and the link graph',
  'seo/technical': 'Audit issues by severity',
  'seo/sitemaps': 'What each domain tells search engines to crawl',
  'seo/robots': 'Crawl rules per domain, with versions',
  'seo/canonicals': 'The main version of each URL',
  'seo/redirects': '301, 302, 307, 308 and 410 rules',
  'seo/schema': 'Structured data blocks, validated',
  'seo/ai': 'Draft suggestions that a person approves',
  'seo/international': 'hreflang clusters and return links',
  'seo/analytics': 'Search and traffic once a provider is connected',
  'seo/bi': 'From organic visit to booking',
  'seo/automation': 'Rules that run on events or a schedule',
  'seo/experiments': 'Before-and-after SEO changes',
  'seo/approvals': 'Review queue and version history',
  'seo/settings': 'Approvals, limits, providers and roles',
}
