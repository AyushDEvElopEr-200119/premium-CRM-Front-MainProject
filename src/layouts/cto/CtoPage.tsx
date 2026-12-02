import type { BrandId } from '../../data/ceo'
import { Reveal } from '../../components/motion'
import CtoKpis from './CtoKpis'
import AppStatus from './AppStatus'
import ServerLoad from './ServerLoad'
import Uptime from './Uptime'
import ApiIntegrations from './ApiIntegrations'
import Security from './Security'
import Subscriptions from './Subscriptions'
import ItCosts from './ItCosts'
import Logs from './Logs'
import Incidents from './Incidents'

/**
 * CTO / IT Director view. Built from the shared Card primitives, so the same composition
 * takes the Lumen look in light mode and glass in dark; only the KPI row switches variant.
 */
export default function CtoPage({ brand, variant }: { brand: BrandId; variant: 'strip' | 'glass' }) {
  return (
    <>
      <CtoKpis variant={variant} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 2xl:grid-cols-12">
        <Reveal className="flex md:col-span-2 2xl:col-span-6 [&>*]:flex-1" delay={0.05}>
          <AppStatus brand={brand} />
        </Reveal>
        <Reveal className="flex 2xl:col-span-3 [&>*]:flex-1" delay={0.1}>
          <ServerLoad />
        </Reveal>
        <Reveal className="flex 2xl:col-span-3 [&>*]:flex-1" delay={0.15}>
          <Uptime brand={brand} />
        </Reveal>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 2xl:grid-cols-12">
        <Reveal className="flex md:col-span-2 2xl:col-span-5 [&>*]:flex-1">
          <ApiIntegrations />
        </Reveal>
        <Reveal className="flex 2xl:col-span-4 [&>*]:flex-1" delay={0.06}>
          <Security />
        </Reveal>
        <Reveal className="flex 2xl:col-span-3 [&>*]:flex-1" delay={0.12}>
          <Subscriptions />
        </Reveal>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 2xl:grid-cols-12">
        <Reveal className="flex md:col-span-2 2xl:col-span-5 [&>*]:flex-1">
          <ItCosts />
        </Reveal>
        <Reveal className="flex 2xl:col-span-4 [&>*]:flex-1" delay={0.06}>
          <Logs />
        </Reveal>
        <Reveal className="flex 2xl:col-span-3 [&>*]:flex-1" delay={0.12}>
          <Incidents />
        </Reveal>
      </div>
    </>
  )
}
