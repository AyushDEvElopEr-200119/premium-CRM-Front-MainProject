import { Download } from 'lucide-react'
import { brands, brandShare, kpis, type BrandId, type NavItem } from '../../data/ceo'
import { Reveal } from '../../components/motion'
import BookingsMap from '../shared/BookingsMap'
import BrandPerformance from '../ceo/BrandPerformance'
import ServiceType from '../ceo/ServiceType'
import TopMarkets from '../ceo/TopMarkets'
import DepartmentOverview from '../ceo/DepartmentOverview'
import Activities from '../ceo/Activities'
import Events from '../ceo/Events'
import { SalesLight } from '../sales/SalesPages'
import ComingSoon from '../sales/ComingSoon'
import CtoGlass from '../cto/glass/CtoGlass'
import { useToday } from '../../lib/today'
import TopBar from './TopBar'
import PageHeader from './PageHeader'
import KpiStrip from './KpiStrip'
import FeatureCard from './FeatureCard'
import RangeChart from './RangeChart'
import BrandGauge from './BrandGauge'

type Props = { brand: BrandId; onBrand: (b: BrandId) => void; page: NavItem; onPage: (p: NavItem) => void }

/** Download the current KPI figures (respecting the brand filter) as a CSV file. */
function exportKpis(brand: BrandId) {
  const scope = brand === 'all' ? 'All brands' : brands.find((b) => b.id === brand)!.name
  const rows = [['Metric', 'Value', 'Change vs Sep (%)'], ...kpis.map((k) => [k.label, String(Math.round(k.value * brandShare[brand])), String(k.change)])]
  const csv = `Chauffeur Group – October 2026 – ${scope}\n` + rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `chauffeur-group-oct-2026-${brand}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

/** Light theme: "Lumen" — calm off-white, hairline cards, one navy feature card, orange for emphasis. */
export default function LumenDashboard({ brand, onBrand, page, onPage }: Props) {
  const today = useToday()
  const header =
    page === 'CEO Dashboard'
      ? { title: 'Overview', subtitle: 'Welcome back, Subal — here’s the whole group this month' }
      : page === 'CTO Dashboard'
        ? { title: `${today.greeting}, Subal`, subtitle: `${today.label} · applications, infrastructure, security and IT costs` }
        : page === 'Sales & CRM'
        ? { title: 'Sales', subtitle: 'Leads, quotes and conversions across all brands' }
        : { title: page, subtitle: 'Chauffeur Group Platform' }

  return (
    <div className="skin-lumen min-h-screen">
      <TopBar page={page} onPage={onPage} />
      <main key={page} className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 pb-14 pt-6 sm:px-8">
        <Reveal>
          <PageHeader
            {...header}
            brand={brand}
            onBrand={onBrand}
            action={
              page === 'CEO Dashboard' && (
                <button
                  type="button"
                  onClick={() => exportKpis(brand)}
                  className="flex h-9 items-center gap-2 rounded-full bg-accent px-4 text-[13px] font-semibold text-white shadow-[0_6px_16px_-6px_var(--accent)] hover:brightness-105"
                >
                  <Download size={15} /> Export report
                </button>
              )
            }
          />
        </Reveal>

        {page === 'CEO Dashboard' ? (
          <>
            <KpiStrip brand={brand} />

            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-12">
              <Reveal className="flex xl:col-span-3 [&>*]:flex-1" delay={0.05}>
                <FeatureCard brand={brand} onOpen={() => onPage('Sales & CRM')} />
              </Reveal>
              <Reveal className="flex md:col-span-2 md:row-start-1 xl:col-span-6 xl:row-start-auto [&>*]:flex-1" delay={0.1}>
                <RangeChart brand={brand} />
              </Reveal>
              <Reveal className="flex xl:col-span-3 [&>*]:flex-1" delay={0.15}>
                <BrandGauge />
              </Reveal>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12">
              <Reveal className="flex lg:col-span-7 [&>*]:flex-1">
                <BookingsMap showRegions />
              </Reveal>
              <Reveal className="flex lg:col-span-5 [&>*]:flex-1" delay={0.08}>
                <TopMarkets brand={brand} />
              </Reveal>
            </div>

            <Reveal>
              <BrandPerformance brand={brand} onBrand={onBrand} />
            </Reveal>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12">
              <Reveal className="flex lg:col-span-5 [&>*]:flex-1">
                <ServiceType brand={brand} />
              </Reveal>
              <Reveal className="flex lg:col-span-7 [&>*]:flex-1" delay={0.08}>
                <DepartmentOverview />
              </Reveal>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
              <Reveal className="flex [&>*]:flex-1">
                <Activities />
              </Reveal>
              <Reveal className="flex [&>*]:flex-1" delay={0.08}>
                <Events />
              </Reveal>
            </div>
          </>
        ) : page === 'CTO Dashboard' ? (
          <CtoGlass brand={brand} />
        ) : page === 'Sales & CRM' ? (
          <SalesLight brand={brand} onBrand={onBrand} kpiStyle="strip" />
        ) : (
          <ComingSoon page={page} onBack={() => onPage('CEO Dashboard')} />
        )}
      </main>
    </div>
  )
}
