import { useState, type ReactNode } from 'react'
import { AlertTriangle, CalendarClock, CarFront, ChevronRight, CircleAlert, FileClock, FileQuestion, FileText, Globe, Lightbulb, MessageSquareWarning, PoundSterling, TextSearch } from 'lucide-react'
import type { BrandId } from '../../data/ceo'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import Departments from '../../layouts/glass/Departments'
import Notifications from '../../layouts/glass/Notifications'
import BookingsMap from '../../layouts/shared/BookingsMap'
import CtoKpis from '../../layouts/cto/CtoKpis'
import ServiceTiles from '../../layouts/cto/glass/ServiceTiles'
import ServerGauges from '../../layouts/cto/glass/ServerGauges'
import Spend from '../../layouts/cto/glass/Spend'
import Integrations from '../../layouts/cto/glass/Integrations'
import SecurityPosture from '../../layouts/cto/glass/SecurityPosture'
import Renewals from '../../layouts/cto/glass/Renewals'
import ActivityFeed from '../../layouts/cto/glass/ActivityFeed'
import { useAdmin, useLookups } from '../store'
import { DASH_WIDGETS, isSample, widgetsFor, type DashGroup } from '../dashboardSetup'
import { BRANDS } from '../cmsApi'
import { LiveBrandCards, LiveBrandShare, LiveKpis, LiveMarkets, LiveRevenue, LiveServices, LiveWeekAhead, Sample, SalesKpis, SalesPipeline, SalesQuotes, SalesSources, SystemStatus } from './dashboard/live'
import { Meter } from '../seo/kit'
import { statusColor } from '../seo/data'
import { bookingColor } from '../status'
import { Chip, StatTiles, Table, Tabs, daysUntil, fmtDay, fmtTime, money } from '../ui'

const enquiryColls: [string, string, string][] = [
  ['checkout', 'Checkout', 'enquiry/checkout'],
  ['quote', 'Quote', 'enquiry/quote'],
  ['contact', 'Contact', 'enquiry/contact'],
  ['carrier', 'Carrier', 'enquiry/carrier'],
  ['business', 'Business', 'enquiry/business'],
  ['chatAi', 'Chat AI', 'enquiry/chat-ai'],
  ['abandon', 'Abandoned cart', 'enquiry/abandon-cart'],
]
const isNew = (s: unknown) => s === 'New' || s === 'Not contacted'
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

function Heading({ children }: { children: string }) {
  return <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">{children}</h2>
}

/** A widget that still shows example figures gets a "Sample data" mark. */
function Block({ show, className, children, id }: { show: boolean; className: string; children: ReactNode; id?: string }) {
  if (!show) return null
  return <Reveal className={className}>{id && isSample(id) ? <Sample>{children}</Sample> : children}</Reveal>
}

type Section = 'all' | DashGroup
const SECTION_LABEL: Record<DashGroup, string> = { Operational: 'Operations', CEO: 'Business', Sales: 'Sales', CTO: 'Technology', SEO: 'SEO' }
const SECTION_KEY = 'pt-dashboard-section'
const groupOf = new Map(DASH_WIDGETS.map((item) => [item.id, item.group]))

/**
 * The one dashboard for every role: operations, the CEO's business view, sales, the CTO's technology
 * view and SEO. Super admin sees all of it; other roles see what Dashboard setup gives them. The tabs
 * narrow it to one area, and only show the areas the role has.
 */
export default function DashboardPage({ brand, go, onBrand }: { brand: BrandId; go: (id: string) => void; onBrand: (b: BrandId) => void }) {
  const { data, session } = useAdmin()
  const chosen = new Set(widgetsFor(data.forms.dashboard, session?.role))
  const sections = (['Operational', 'CEO', 'Sales', 'CTO', 'SEO'] as DashGroup[]).filter((group) => DASH_WIDGETS.some((item) => item.group === group && chosen.has(item.id)))
  const [picked, setPicked] = useState<Section>(() => (localStorage.getItem(SECTION_KEY) as Section | null) ?? 'all')
  const section: Section = picked === 'all' || sections.includes(picked) ? picked : 'all'
  const pick = (value: Section) => {
    setPicked(value)
    localStorage.setItem(SECTION_KEY, value)
  }
  const on = (id: string) => chosen.has(id) && (section === 'all' || groupOf.get(id) === section)
  const brands = BRANDS.filter((id) => (brand === 'all' ? (session?.brands ?? BRANDS).includes(id) : id === brand))
  const leads = data.records.leads ?? []
  const quotes = data.records.quotations ?? []
  const L = useLookups()
  const now = new Date()
  const bookings = data.bookings.filter((b) => brand === 'all' || b.brand === brand)
  const open = (s: string) => !['Completed', 'Cancelled'].includes(s)

  const month = bookings.filter((b) => b.status !== 'Cancelled' && new Date(b.pickupAt).getMonth() === now.getMonth() && new Date(b.pickupAt).getFullYear() === now.getFullYear())
  const enquiries = enquiryColls.flatMap(([coll, label, page]) => (data.records[coll] ?? []).map((r) => ({ r, label, page, at: String(r.receivedAt ?? r.abandonedAt ?? '') })))
  const newEnquiries = enquiries.filter((e) => isNew(e.r.status))
  const complaints = (data.records.complaints ?? []).filter((c) => c.status === 'Open' || c.status === 'Investigating')
  const docAlerts = data.drivers.filter((d) => d.status !== 'Suspended' && (daysUntil(d.pcoExpiry) <= 30 || daysUntil(d.licenceExpiry) <= 30))

  // bookings per day: last 7 days and next 7
  const days = (() => {
    const out: { label: string; count: number; revenue: number; today: boolean }[] = []
    for (let i = -7; i <= 6; i++) {
      const d = new Date()
      d.setDate(d.getDate() + i)
      const list = bookings.filter((b) => b.status !== 'Cancelled' && sameDay(new Date(b.pickupAt), d))
      out.push({ label: d.toLocaleDateString('en-GB', { weekday: 'narrow', day: 'numeric' }), count: list.length, revenue: list.reduce((t, b) => t + b.fare, 0), today: i === 0 })
    }
    return out
  })()
  const peak = Math.max(...days.map((d) => d.count), 1)

  const next = bookings.filter((b) => open(b.status) && new Date(b.pickupAt) >= new Date(now.getTime() - 3600_000)).sort((a, b) => a.pickupAt.localeCompare(b.pickupAt)).slice(0, 8)

  const groupOn = (group: DashGroup) => DASH_WIDGETS.some((item) => item.group === group && on(item.id))
  const operational = groupOn('Operational')
  const ceo = groupOn('CEO')
  const sales = groupOn('Sales')
  const cto = groupOn('CTO')
  const seo = groupOn('SEO')
  // Section headings only help when more than one area is on screen
  const headed = [operational, ceo, sales, cto, seo].filter(Boolean).length > 1
  const pages = data.records.seoPages ?? []
  const domains = (data.records.seoDomains ?? []).filter((item) => item.seoStatus !== 'Archived')
  const issues = (data.records.seoIssues ?? []).filter((item) => item.status === 'Open')
  const keywords = data.records.seoKeywords ?? []
  const opportunities = (data.records.seoOpportunities ?? []).filter((item) => item.status === 'New')
  const pendingPages = pages.filter((item) => item.status === 'Pending review')
  const pageStatuses = ['Published', 'Approved', 'Pending review', 'Changes requested', 'Draft']
  const severityRank: Record<string, number> = { Critical: 0, Warning: 1, Notice: 2 }
  const severityColor: Record<string, string> = { Critical: 'var(--sys-red)', Warning: 'var(--sys-orange)', Notice: 'var(--sys-gray)' }
  const wide = (id: string, other: string, span: string) => (on(id) ? (on(other) ? span : 'flex xl:col-span-12 [&>*]:flex-1') : '')

  return (
    <>
      {sections.length > 1 && (
        <Tabs
          id="dashboard-section"
          label="Dashboard area"
          value={section}
          onChange={pick}
          options={[{ value: 'all' as Section, label: 'Everything' }, ...sections.map((group) => ({ value: group as Section, label: SECTION_LABEL[group] }))]}
        />
      )}

      {!operational && !ceo && !sales && !cto && !seo && (
        <div className="glass mx-auto max-w-lg rounded-[22px] px-6 py-12 text-center">
          <p className="text-[17px] font-semibold tracking-[-0.02em]">No analytics for this role</p>
          <p className="mt-1 text-[13px] text-muted">A super admin can choose them under Dashboard setup.</p>
        </div>
      )}

      {operational && headed && <Heading>Operations</Heading>}
      {on('op-today') && (
      <StatTiles
        items={[
          { label: 'Jobs today', value: bookings.filter((b) => sameDay(new Date(b.pickupAt), now) && b.status !== 'Cancelled').length, color: 'var(--sys-blue)', icon: <CalendarClock size={13} />, note: `${bookings.filter((b) => open(b.status) && !b.driverId).length} need a driver` },
          { label: 'Upcoming bookings', value: bookings.filter((b) => open(b.status) && new Date(b.pickupAt) > now).length, color: 'var(--sys-purple)', icon: <CarFront size={13} />, note: 'Booked ahead' },
          { label: 'Revenue this month', value: month.reduce((t, b) => t + b.fare, 0), format: (n) => money(Math.round(n)), color: 'var(--sys-green)', icon: <PoundSterling size={13} />, note: `${month.length} journeys` },
          { label: 'New enquiries', value: newEnquiries.length, color: 'var(--sys-orange)', icon: <FileQuestion size={13} />, note: 'Across all enquiry forms' },
          { label: 'Open complaints', value: complaints.length, color: 'var(--sys-red)', icon: <MessageSquareWarning size={13} />, note: `${docAlerts.length} driver document alerts` },
        ]}
      />
      )}

      {(on('op-bookings') || on('op-enquiries')) && (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
        <Block show={on('op-bookings')} className={wide('op-bookings', 'op-enquiries', 'flex xl:col-span-7 [&>*]:flex-1')}>
          <Widget title="Bookings by day" caption="Last week and the week ahead · cancelled jobs excluded">
            <div className="relative flex h-[230px] items-end gap-1.5 sm:gap-2.5">
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-6 top-6 flex flex-col justify-between">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="border-t border-dashed border-[var(--hair)]" />
                ))}
              </div>
              {days.map((d, i) => (
                <div key={i} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-[11px] font-semibold tabular-nums text-muted group-hover:text-ink">{d.count}</span>
                  <div
                    className="relative w-full max-w-[30px] rounded-[9px] transition-[filter] duration-150 group-hover:brightness-110"
                    title={`${d.count} jobs · ${money(d.revenue)}`}
                    style={{
                      height: `${Math.max((d.count / peak) * 160, 4)}px`,
                      background: d.today ? 'linear-gradient(180deg, color-mix(in srgb, var(--sys-blue) 70%, #fff), var(--sys-blue))' : 'linear-gradient(180deg, color-mix(in srgb, var(--sys-blue) 38%, transparent), color-mix(in srgb, var(--sys-blue) 16%, transparent))',
                      boxShadow: d.today ? 'inset 0 1px 0 rgba(255,255,255,.3), 0 10px 22px -10px var(--sys-blue)' : 'inset 0 1px 0 rgba(255,255,255,.15)',
                    }}
                  />
                  <span className={`text-[11px] ${d.today ? 'font-semibold text-ink' : 'text-muted'}`}>{d.label}</span>
                </div>
              ))}
            </div>
          </Widget>
        </Block>

        <Block show={on('op-enquiries')} className={wide('op-enquiries', 'op-bookings', 'flex xl:col-span-5 [&>*]:flex-1')}>
          <Widget title="New enquiries" caption={`${newEnquiries.length} waiting for a reply`}>
            <div className="flex flex-col gap-1.5">
              {enquiryColls.map(([coll, label, page]) => {
                const rows = data.records[coll] ?? []
                const n = rows.filter((r) => isNew(r.status)).length
                return (
                  <button key={coll} type="button" onClick={() => go(page)} className="flex items-center gap-3 rounded-[12px] px-3 py-2 text-left hover:bg-[var(--tint-2)]">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium">{label} enquiries</span>
                      <span className="block text-[11.5px] text-muted">{rows.length} total</span>
                    </span>
                    {n > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[var(--sys-orange)] px-2 text-[11.5px] font-bold text-white">{n}</span>}
                    <ChevronRight size={15} className="text-muted" />
                  </button>
                )
              })}
            </div>
          </Widget>
        </Block>
      </div>
      )}

      {(on('op-pickups') || on('op-attention')) && (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
        <Block show={on('op-pickups')} className={wide('op-pickups', 'op-attention', 'flex xl:col-span-8 [&>*]:flex-1')}>
          <Widget
            title="Next pickups"
            caption="Open jobs, soonest first"
            right={
              <button type="button" onClick={() => go('booking/upcoming')} className="text-[12.5px] font-semibold text-[var(--sys-blue-ink)] hover:underline">
                All upcoming
              </button>
            }
          >
            <Table minWidth={680} head={['Pickup', 'Ref', 'Passenger', 'Journey', 'Driver', 'Status']}>
              {next.map((b) => (
                <tr key={b.id} className="cursor-pointer" onClick={() => go('booking/upcoming')}>
                  <td className="whitespace-nowrap">
                    {fmtDay(b.pickupAt)}
                    <span className="block text-[11.5px] text-muted">{fmtTime(b.pickupAt)}</span>
                  </td>
                  <td className="whitespace-nowrap font-medium">{b.ref}</td>
                  <td className="whitespace-nowrap">{L.customer.get(b.customerId)?.name}</td>
                  <td className="max-w-[240px]">
                    <span className="block truncate">{b.pickup}</span>
                    <span className="block truncate text-[11.5px] text-muted">→ {b.dropoff}</span>
                  </td>
                  <td className="whitespace-nowrap">{b.driverId ? L.driver.get(b.driverId)?.name : <span className="font-medium text-[var(--sys-orange)]">Unassigned</span>}</td>
                  <td>
                    <Chip color={bookingColor[b.status]}>{b.status}</Chip>
                  </td>
                </tr>
              ))}
            </Table>
          </Widget>
        </Block>

        <Block show={on('op-attention')} className={wide('op-attention', 'op-pickups', 'flex xl:col-span-4 [&>*]:flex-1')}>
          <Widget title="Needs attention">
            <div className="flex flex-col gap-2">
              {[
                { n: bookings.filter((b) => open(b.status) && !b.driverId).length, label: 'Jobs without a driver', page: 'booking/upcoming', color: 'var(--sys-orange)' },
                { n: docAlerts.length, label: 'Driver documents expiring', page: 'drivers/compliance', color: 'var(--sys-red)' },
                { n: complaints.length, label: 'Open complaints', page: 'complaints', color: 'var(--sys-red)' },
                { n: (data.records.quotations ?? []).filter((q) => q.status === 'Draft').length, label: 'Draft quotations', page: 'quotations/all', color: 'var(--sys-blue)' },
                { n: data.invoices.filter((i) => i.status !== 'Paid' && daysUntil(i.due) < 0).length, label: 'Overdue invoices', page: 'reporting/payments', color: 'var(--sys-purple)' },
                { n: (data.records.whatsapp ?? []).filter((m) => !m.outgoing && !m.read).length, label: 'Unread WhatsApp messages', page: 'whatsapp', color: 'var(--sys-green)' },
              ].map((x) => (
                <button key={x.label} type="button" onClick={() => go(x.page)} className="flex items-center gap-3 rounded-[14px] bg-[var(--tint-1)] p-3 text-left hover:bg-[var(--tint-2)]">
                  <span className="grid size-9 place-items-center rounded-[10px] text-[14px] font-bold tabular-nums text-white" style={{ background: x.n ? x.color : 'var(--sys-gray)' }}>
                    {x.n}
                  </span>
                  <span className="flex-1 text-[13px] font-medium">{x.label}</span>
                  {x.n > 0 && <AlertTriangle size={14} style={{ color: x.color }} />}
                  <ChevronRight size={15} className="text-muted" />
                </button>
              ))}
            </div>
          </Widget>
        </Block>
      </div>
      )}

      {ceo && headed && <Heading>Business</Heading>}
      {on('ceo-kpis') && <LiveKpis bookings={bookings} />}
      {(on('ceo-revenue') || on('ceo-brands')) && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
          <Block show={on('ceo-revenue')} className={wide('ceo-revenue', 'ceo-brands', 'flex xl:col-span-8 [&>*]:flex-1')}><LiveRevenue bookings={bookings} /></Block>
          <Block show={on('ceo-brands')} className={wide('ceo-brands', 'ceo-revenue', 'flex xl:col-span-4 [&>*]:flex-1')}><LiveBrandShare bookings={data.bookings} brands={brands} /></Block>
        </div>
      )}
      {on('ceo-carousel') && brands.length > 1 && (
        <Reveal>
          <LiveBrandCards bookings={data.bookings} brands={BRANDS.filter((id) => (session?.brands ?? BRANDS).includes(id))} brand={brand} onBrand={onBrand} />
        </Reveal>
      )}
      {(on('ceo-services') || on('ceo-markets') || on('ceo-upnext')) && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-12">
          <Block show={on('ceo-services')} className="flex xl:col-span-4 [&>*]:flex-1"><LiveServices bookings={bookings} /></Block>
          <Block show={on('ceo-markets')} className="flex xl:col-span-4 [&>*]:flex-1"><LiveMarkets bookings={bookings} /></Block>
          <Block show={on('ceo-upnext')} className="flex md:col-span-2 xl:col-span-4 [&>*]:flex-1"><LiveWeekAhead bookings={bookings} go={go} /></Block>
        </div>
      )}
      {(on('ceo-map') || on('ceo-departments')) && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
          <Block id="ceo-map" show={on('ceo-map')} className={wide('ceo-map', 'ceo-departments', 'flex xl:col-span-5 [&>*]:flex-1')}><BookingsMap /></Block>
          <Block id="ceo-departments" show={on('ceo-departments')} className={wide('ceo-departments', 'ceo-map', 'flex xl:col-span-7 [&>*]:flex-1')}><Departments /></Block>
        </div>
      )}
      {on('ceo-alerts') && (
        <Block id="ceo-alerts" show className="flex [&>*]:flex-1"><Notifications /></Block>
      )}

      {sales && headed && <Heading>Sales</Heading>}
      {on('sales-kpis') && <SalesKpis leads={leads} quotes={quotes} />}
      {(on('sales-pipeline') || on('sales-quotes') || on('sales-sources')) && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-12">
          <Block show={on('sales-pipeline')} className="flex xl:col-span-5 [&>*]:flex-1"><SalesPipeline leads={leads} go={go} /></Block>
          <Block show={on('sales-quotes')} className="flex xl:col-span-4 [&>*]:flex-1"><SalesQuotes quotes={quotes} go={go} /></Block>
          <Block show={on('sales-sources')} className="flex md:col-span-2 xl:col-span-3 [&>*]:flex-1"><SalesSources leads={leads} /></Block>
        </div>
      )}

      {cto && headed && <Heading>Technology</Heading>}
      {(on('cto-status') || on('cto-services')) && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
          <Block show={on('cto-status')} className={wide('cto-status', 'cto-services', 'flex xl:col-span-7 [&>*]:flex-1')}><SystemStatus /></Block>
          <Block id="cto-services" show={on('cto-services')} className={wide('cto-services', 'cto-status', 'flex xl:col-span-5 [&>*]:flex-1')}><ServiceTiles brand={brand} /></Block>
        </div>
      )}
      {on('cto-kpis') && <Block id="cto-kpis" show className="flex flex-col"><CtoKpis variant="glass" /></Block>}
      {(on('cto-servers') || on('cto-spend') || on('cto-activity')) && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
          <Block id="cto-servers" show={on('cto-servers')} className="flex xl:col-span-7 [&>*]:flex-1"><ServerGauges /></Block>
          <Block id="cto-spend" show={on('cto-spend')} className="flex xl:col-span-5 [&>*]:flex-1"><Spend /></Block>
          <Block id="cto-activity" show={on('cto-activity')} className="flex xl:col-span-7 [&>*]:flex-1"><ActivityFeed /></Block>
        </div>
      )}
      {(on('cto-integrations') || on('cto-security') || on('cto-renewals')) && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
          <Block id="cto-integrations" show={on('cto-integrations')} className="flex xl:col-span-5 [&>*]:flex-1"><Integrations /></Block>
          <Block id="cto-security" show={on('cto-security')} className="flex xl:col-span-4 [&>*]:flex-1"><SecurityPosture /></Block>
          <Block id="cto-renewals" show={on('cto-renewals')} className="flex xl:col-span-3 [&>*]:flex-1"><Renewals /></Block>
        </div>
      )}

      {seo && headed && <Heading>SEO</Heading>}
      {on('seo-summary') && (
        <StatTiles
          items={[
            { label: 'Active domains', value: domains.length, color: 'var(--sys-indigo)', icon: <Globe size={13} />, note: `${domains.filter((item) => item.seoStatus === 'Active').length} active` },
            { label: 'SEO pages', value: pages.length, color: 'var(--sys-blue)', icon: <FileText size={13} />, note: `${pages.filter((item) => item.status === 'Published').length} published` },
            { label: 'Open issues', value: issues.length, color: 'var(--sys-red)', icon: <CircleAlert size={13} />, note: `${issues.filter((item) => item.severity === 'Critical').length} critical` },
            { label: 'Awaiting review', value: pendingPages.length, color: 'var(--sys-orange)', icon: <FileClock size={13} />, note: 'Pages pending review' },
            { label: 'New opportunities', value: opportunities.length, color: 'var(--sys-yellow)', icon: <Lightbulb size={13} />, note: `${keywords.filter((item) => !item.targetPage).length} keywords with no page` },
          ]}
        />
      )}
      {(on('seo-health') || on('seo-issues')) && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
          <Block show={on('seo-health')} className={wide('seo-health', 'seo-issues', 'flex xl:col-span-6 [&>*]:flex-1')}>
            <Widget
              title="Domain health"
              caption="Checklist score from the SEO panel"
              right={<button type="button" onClick={() => go('seo/domains')} className="text-[12.5px] font-semibold text-[var(--sys-blue-ink)] hover:underline">Domains</button>}
            >
              <div className="flex flex-col gap-2">
                {domains.map((item) => (
                  <button key={item.id} type="button" onClick={() => go('seo/domains')} className="flex items-center gap-3 rounded-[12px] px-2 py-1.5 text-left hover:bg-[var(--tint-2)]">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium">{String(item.domainName)}</span>
                      <span className="block text-[11.5px] text-muted">{String(item.channel)} · {String(item.seoStatus)}</span>
                    </span>
                    <Meter value={Number(item.health)} />
                    <span className="w-7 text-right text-[13px] font-semibold tabular-nums">{Number(item.health)}</span>
                  </button>
                ))}
              </div>
            </Widget>
          </Block>
          <Block show={on('seo-issues')} className={wide('seo-issues', 'seo-health', 'flex xl:col-span-6 [&>*]:flex-1')}>
            <Widget
              title="Technical issues"
              caption={`${issues.filter((item) => item.severity === 'Critical').length} critical`}
              right={<button type="button" onClick={() => go('seo/technical')} className="text-[12.5px] font-semibold text-[var(--sys-blue-ink)] hover:underline">Technical SEO</button>}
            >
              <div className="flex flex-col gap-1.5">
                {[...issues].sort((a, b) => (severityRank[String(a.severity)] ?? 9) - (severityRank[String(b.severity)] ?? 9)).slice(0, 6).map((item) => (
                  <button key={item.id} type="button" onClick={() => go('seo/technical')} className="flex items-center gap-3 rounded-[12px] px-2 py-1.5 text-left hover:bg-[var(--tint-2)]">
                    <Chip color={severityColor[String(item.severity)] ?? 'var(--sys-gray)'}>{String(item.severity)}</Chip>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium">{String(item.description)}</span>
                      <span className="block truncate font-mono text-[11.5px] text-muted">{String(item.pageUrl)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </Widget>
          </Block>
        </div>
      )}
      {(on('seo-keywords') || on('seo-pages')) && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
          <Block show={on('seo-keywords')} className={wide('seo-keywords', 'seo-pages', 'flex xl:col-span-7 [&>*]:flex-1')}>
            <Widget
              title="Keywords"
              caption={`${keywords.length} tracked · ${keywords.filter((item) => !item.targetPage).length} with no page`}
              right={<button type="button" onClick={() => go('seo/keywords')} className="text-[12.5px] font-semibold text-[var(--sys-blue-ink)] hover:underline">Keywords</button>}
            >
              <div className="flex flex-col gap-1.5">
                {[...keywords].sort((a, b) => Number(b.volume) - Number(a.volume)).slice(0, 6).map((item) => (
                  <button key={item.id} type="button" onClick={() => go('seo/keywords')} className="flex items-center gap-3 rounded-[12px] px-2 py-1.5 text-left hover:bg-[var(--tint-2)]">
                    <TextSearch size={14} className="shrink-0 text-muted" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium">{String(item.keyword)}</span>
                      <span className="block truncate text-[11.5px] text-muted">{item.targetPage ? String(item.targetPage) : 'No page yet'}</span>
                    </span>
                    <span className="text-right text-[12px] tabular-nums">
                      <span className="block font-semibold">{Number(item.volume).toLocaleString('en-GB')}</span>
                      <span className="block text-[11px] text-muted">{item.position == null ? 'Unranked' : `pos ${item.position}`}</span>
                    </span>
                  </button>
                ))}
              </div>
            </Widget>
          </Block>
          <Block show={on('seo-pages')} className={wide('seo-pages', 'seo-keywords', 'flex xl:col-span-5 [&>*]:flex-1')}>
            <Widget title="Pages by status" caption={`${pages.length} pages in the studio`} right={<button type="button" onClick={() => go('seo/pages')} className="text-[12.5px] font-semibold text-[var(--sys-blue-ink)] hover:underline">Page studio</button>}>
              <div className="flex h-3 overflow-hidden rounded-full bg-[var(--tint-2)]">
                {pageStatuses.map((status) => {
                  const count = pages.filter((item) => item.status === status).length
                  return count ? <span key={status} title={`${status}: ${count}`} style={{ width: `${(count / Math.max(pages.length, 1)) * 100}%`, background: statusColor[status] }} /> : null
                })}
              </div>
              <div className="mt-3 flex flex-col gap-1.5">
                {pageStatuses.map((status) => (
                  <button key={status} type="button" onClick={() => go('seo/pages')} className="flex items-center gap-2 rounded-[10px] px-2 py-1 text-left text-[13px] hover:bg-[var(--tint-2)]">
                    <span className="size-2 rounded-full" style={{ background: statusColor[status] }} />
                    <span className="flex-1">{status}</span>
                    <span className="font-semibold tabular-nums">{pages.filter((item) => item.status === status).length}</span>
                  </button>
                ))}
              </div>
            </Widget>
          </Block>
        </div>
      )}
      {on('seo-opportunities') && (
        <Reveal>
          <Widget
            title="Opportunities"
            caption="Suggested pages that do not exist yet"
            right={<button type="button" onClick={() => go('seo/opportunities')} className="text-[12.5px] font-semibold text-[var(--sys-blue-ink)] hover:underline">All opportunities</button>}
          >
            <div className="grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-2">
              {[...opportunities].sort((a, b) => Number(b.score) - Number(a.score)).slice(0, 6).map((item) => (
                <button key={item.id} type="button" onClick={() => go('seo/opportunities')} className="flex items-center gap-3 rounded-[14px] bg-[var(--tint-1)] p-3 text-left hover:bg-[var(--tint-2)]">
                  <span className="grid size-9 place-items-center rounded-[10px] text-[13px] font-bold tabular-nums text-white" style={{ background: 'var(--sys-yellow)' }}>{Number(item.score)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{String(item.suggestedPage)}</span>
                    <span className="block truncate text-[11.5px] text-muted">{String(item.pageType)} · {String(item.priority)}</span>
                  </span>
                  <ChevronRight size={15} className="text-muted" />
                </button>
              ))}
            </div>
          </Widget>
        </Reveal>
      )}
    </>
  )
}
