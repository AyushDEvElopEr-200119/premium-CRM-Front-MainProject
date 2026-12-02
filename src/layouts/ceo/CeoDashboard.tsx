import { useState } from 'react'
import { SalesLight } from '../sales/SalesPages'
import ComingSoon from '../sales/ComingSoon'
import type { BrandId, NavItem } from '../../data/ceo'
import Drawer from '../../components/ui/Drawer'
import { Reveal } from '../../components/motion'
import BookingsMap from '../shared/BookingsMap'
import Sidebar from './Sidebar'
import Header from './Header'
import KpiRow from './KpiRow'
import RevenueTrend from './RevenueTrend'
import RevenueByBrand from './RevenueByBrand'
import BrandPerformance from './BrandPerformance'
import ServiceType from './ServiceType'
import TopMarkets from './TopMarkets'
import DepartmentOverview from './DepartmentOverview'
import Activities from './Activities'
import Events from './Events'

const titles: Partial<Record<NavItem, [string, string]>> = {
  'CEO Dashboard': ['Welcome Back, Subal', 'CEO Dashboard – Complete view of your business across all brands'],
  'Sales & CRM': ['Sales Dashboard', 'Manage leads, opportunities, quotes and conversions across all brands'],
}

type Props = { brand: BrandId; onBrand: (b: BrandId) => void; page: NavItem; onPage: (p: NavItem) => void }

export default function CeoDashboard({ brand, onBrand: setBrand, page, onPage }: Props) {
  const [drawer, setDrawer] = useState(false)
  const [title, subtitle] = titles[page] ?? [page, 'Chauffeur Group Platform']

  const selectNav = (item: NavItem) => {
    onPage(item)
    setDrawer(false)
  }

  return (
    <div className="page-bg min-h-screen p-2 sm:p-4 lg:p-5">
      <div className="mx-auto flex max-w-[1680px] gap-5 rounded-[30px] bg-[var(--shell)] p-3 shadow-[0_30px_60px_-30px_rgba(60,40,90,.25)] ring-1 ring-white/60 sm:p-4">
        {/* Sidebar: fixed column on desktop, drag-to-dismiss drawer below lg */}
        <div className="sticky top-5 hidden h-[calc(100vh-72px)] w-[230px] shrink-0 overflow-y-auto rounded-[26px] bg-frame p-4 no-scrollbar lg:block">
          <Sidebar active={page} onSelect={selectNav} pillId="ceo-nav-desktop" />
        </div>
        <Drawer open={drawer} onClose={() => setDrawer(false)} className="bg-frame">
          <Sidebar active={page} onSelect={selectNav} pillId="ceo-nav-drawer" />
        </Drawer>

        {/* key: each page mounts fresh so its sections reveal in again */}
        <main key={page} className="flex min-w-0 flex-1 flex-col gap-3 rounded-[26px] bg-frame p-3 sm:p-5">
          <Reveal>
            <Header title={title} subtitle={subtitle} brand={brand} onBrand={setBrand} onMenu={() => setDrawer(true)} />
          </Reveal>
          {page === 'CEO Dashboard' ? (
            <CeoContent brand={brand} onBrand={setBrand} />
          ) : page === 'Sales & CRM' ? (
            <SalesLight brand={brand} onBrand={setBrand} />
          ) : (
            <ComingSoon page={page} onBack={() => onPage('CEO Dashboard')} />
          )}
        </main>
      </div>
    </div>
  )
}

function CeoContent({ brand, onBrand: setBrand }: { brand: BrandId; onBrand: (b: BrandId) => void }) {
  return (
    <>
      <KpiRow brand={brand} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 2xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1.15fr)]">
        <Reveal className="flex md:col-span-2 2xl:col-span-1 [&>*]:flex-1" delay={0.1}>
          <RevenueTrend brand={brand} />
        </Reveal>
        <Reveal className="flex [&>*]:flex-1" delay={0.16}>
          <RevenueByBrand />
        </Reveal>
        <Reveal className="flex [&>*]:flex-1" delay={0.22}>
          <BookingsMap showRegions />
        </Reveal>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Reveal className="flex md:col-span-2 2xl:col-span-1 [&>*]:flex-1">
          <BrandPerformance brand={brand} onBrand={setBrand} />
        </Reveal>
        <Reveal className="flex [&>*]:flex-1" delay={0.06}>
          <ServiceType brand={brand} />
        </Reveal>
        <Reveal className="flex [&>*]:flex-1" delay={0.12}>
          <TopMarkets brand={brand} />
        </Reveal>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Reveal className="flex md:col-span-2 2xl:col-span-1 [&>*]:flex-1">
          <DepartmentOverview />
        </Reveal>
        <Reveal className="flex [&>*]:flex-1" delay={0.06}>
          <Activities />
        </Reveal>
        <Reveal className="flex [&>*]:flex-1" delay={0.12}>
          <Events />
        </Reveal>
      </div>
    </>
  )
}
