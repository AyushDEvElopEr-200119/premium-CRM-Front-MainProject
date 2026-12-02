import { useEffect, useState } from 'react'
import { SalesNumbersPage } from '../../admin/pages/CommercialPages'
import { useToday } from '../../lib/today'
import ComingSoon from '../sales/ComingSoon'
import CtoGlass from '../cto/glass/CtoGlass'
import type { BrandId } from '../../data/ceo'
import Drawer from '../../components/ui/Drawer'
import { cn } from '../../components/ui'
import { Reveal } from '../../components/motion'
import BookingsMap from '../shared/BookingsMap'
import GlassSidebar, { IconTile } from './GlassSidebar'
import GroupSidebar from './GroupSidebar'
import Toolbar from './Toolbar'
import RevenueHero from './RevenueHero'
import BrandRings from './BrandRings'
import KpiWidgets from './KpiWidgets'
import BrandCarousel from './BrandCarousel'
import ServiceStorage from './ServiceStorage'
import MarketsList from './MarketsList'
import Departments from './Departments'
import UpNext from './UpNext'
import { useAdmin } from '../../admin/store'
import { DEFAULT_PAGE, entryOf, pages } from '../../admin/nav'
import { canOpen, homePage } from '../../admin/permissions'
import { captions, renderPage } from '../../admin/pages'
import Notifications from './Notifications'

/** One glass layout in light and dark: Premium Transfers admin plus the Chauffeur Group dashboards. */
type Props = { brand: BrandId; onBrand: (b: BrandId) => void; page: string; onPage: (p: string) => void }

export default function GlassDashboard({ brand, onBrand, page, onPage }: Props) {
  const [drawer, setDrawer] = useState(false)
  const today = useToday()
  const { session, data, officeReady } = useAdmin()

  // Overview pages open with the date and a personal greeting; modules show their name
  const leadDesk = /^leads\/open\/\d+$/.test(page)
  const customerDesk = /^customers\/open\/\d+$/.test(page)
  const desk = leadDesk || customerDesk
  const shown = leadDesk ? 'leads/all' : customerDesk ? 'customers' : page
  const personal = page === 'dashboard' || page === 'group/ceo' || page === 'group/cto'
  const meta = pages[shown]
  // the Chauffeur Group dashboards keep their own sidebar, toolbar and greeting
  const group = page.startsWith('group/')
  const allowed = canOpen(data.forms.roles, session?.role, page)
  // Sign-in lands on the dashboard; a role without it goes to the first page its menu offers,
  // once the role permissions have loaded
  const home = homePage(session?.role, data.forms.roles)
  useEffect(() => {
    if (page === DEFAULT_PAGE && !allowed && officeReady && home !== page) onPage(home)
  }, [page, allowed, officeReady, home, onPage])
  const Side = group ? GroupSidebar : GlassSidebar
  const entry = entryOf(shown)
  const body = renderPage(page, { brand, go: onPage, onBrand })

  return (
    <div className={cn('relative min-h-screen bg-bg text-ink', !group && 'pt')}>
      {/* Ambient light behind the glass — static, no looping motion */}
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden opacity-[var(--ambient-opacity)]">
        <div className="absolute -left-40 -top-40 size-[640px] rounded-full bg-[var(--sys-blue)]/25 blur-[140px]" />
        <div className="absolute right-[-10%] top-[20%] size-[560px] rounded-full bg-[var(--sys-purple)]/20 blur-[140px]" />
        <div className="absolute bottom-[-20%] left-[30%] size-[600px] rounded-full bg-[var(--sys-orange)]/12 blur-[160px]" />
      </div>

      <div className="relative flex">
        <aside className={cn('glass-thick sticky top-0 hidden h-screen shrink-0 overflow-y-auto no-scrollbar lg:block', group ? 'w-[248px] p-4' : 'w-[272px] px-3 py-4')}>
          <Side active={shown} onSelect={onPage} pillId="glass-nav-desktop" />
        </aside>
        <Drawer open={drawer} onClose={() => setDrawer(false)} className="glass-thick">
          <Side
            pillId="glass-nav-drawer"
            active={shown}
            onSelect={(i) => {
              onPage(i)
              setDrawer(false)
            }}
          />
        </Drawer>

        <div className="min-w-0 flex-1">
          <Toolbar title={leadDesk ? 'Lead' : customerDesk ? 'Customer' : (meta?.label ?? '')} brand={brand} onBrand={onBrand} onMenu={() => setDrawer(true)} onSettings={() => onPage('system-settings')} onNotifications={() => onPage('notifications')} group={group} />

          <main key={page} className={cn('mx-auto flex max-w-[1500px] flex-col px-4 pb-12 pt-6 sm:px-6', group ? 'gap-4' : 'gap-5 lg:px-8')}>
            {desk ? null : group ? (
              <Reveal>
                <p className="caption text-[13px] font-semibold text-muted">{personal ? today.label : (captions[page] ?? meta?.parent ?? 'Premium Transfers')}</p>
                <h1 className="display mt-1 text-[clamp(1.9rem,3.6vw,2.6rem)] font-bold">{personal ? `${today.greeting}, Subal` : (meta?.label ?? 'Not found')}</h1>
              </Reveal>
            ) : (
              <Reveal className="flex items-center gap-4 pb-1 pt-2">
                {entry && <IconTile icon={entry.icon} color={entry.color} size={52} />}
                <div className="min-w-0">
                  <p className="caption flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-muted">
                    {page === 'dashboard' ? (
                      today.label
                    ) : (
                      <>
                        <span>{meta?.parent ?? 'Premium Transfers'}</span>
                        {captions[page] && (
                          <>
                            <span aria-hidden className="text-muted/50">·</span>
                            <span className="text-muted/80">{captions[page]}</span>
                          </>
                        )}
                      </>
                    )}
                  </p>
                  <h1 className="pt-title mt-0.5 text-balance break-words">{page === 'dashboard' ? `${today.greeting}, ${session?.name.split(' ')[0] ?? 'there'}` : (meta?.label ?? 'Not found')}</h1>
                </div>
              </Reveal>
            )}

            {!allowed ? (
              <div className="glass mx-auto max-w-lg rounded-[22px] px-6 py-12 text-center">
                <p className="text-[17px] font-semibold tracking-[-0.02em]">This page isn’t available for your role</p>
                <p className="mt-1 text-[13px] text-muted">A super admin can allow it under Roles & Permissions.</p>
                <button type="button" onClick={() => onPage('dashboard')} className="mt-4 text-[13.5px] font-semibold text-[var(--sys-blue)]">Back to dashboard</button>
              </div>
            ) : page === 'group/ceo' ? (
              <>
                <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
                  <Reveal className="flex xl:col-span-8 [&>*]:flex-1" delay={0.05}>
                    <RevenueHero brand={brand} />
                  </Reveal>
                  <Reveal className="flex xl:col-span-4 [&>*]:flex-1" delay={0.12}>
                    <BrandRings />
                  </Reveal>
                </div>

                <KpiWidgets brand={brand} />
                <Reveal>
                  <BrandCarousel brand={brand} onBrand={onBrand} />
                </Reveal>

                <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-12">
                  <Reveal className="flex xl:col-span-4 [&>*]:flex-1">
                    <ServiceStorage brand={brand} />
                  </Reveal>
                  <Reveal className="flex md:col-span-2 md:row-start-2 xl:col-span-5 xl:row-start-auto [&>*]:flex-1" delay={0.06}>
                    <BookingsMap />
                  </Reveal>
                  <Reveal className="flex xl:col-span-3 [&>*]:flex-1" delay={0.12}>
                    <MarketsList brand={brand} />
                  </Reveal>
                </div>

                <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
                  <Reveal className="flex xl:col-span-7 [&>*]:flex-1">
                    <Departments />
                  </Reveal>
                  <Reveal className="flex xl:col-span-5 [&>*]:flex-1" delay={0.08}>
                    <UpNext />
                  </Reveal>
                </div>

                <Reveal>
                  <Notifications />
                </Reveal>
              </>
            ) : page === 'group/cto' ? (
              <CtoGlass brand={brand} />
            ) : page === 'group/sales' ? (
              <SalesNumbersPage />
            ) : body ? (
              body
            ) : (
              <ComingSoon page={meta?.label ?? page} onBack={() => onPage('dashboard')} />
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
