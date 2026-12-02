import type { BrandId } from '../../../data/ceo'
import { Reveal } from '../../../components/motion'
import CtoKpis from '../CtoKpis'
import StatusHero from './StatusHero'
import ServiceTiles from './ServiceTiles'
import ServerGauges from './ServerGauges'
import Spend from './Spend'
import Integrations from './Integrations'
import SecurityPosture from './SecurityPosture'
import Renewals from './Renewals'
import ActivityFeed from './ActivityFeed'

/**
 * Dark theme: its own Apple-style composition — status first (rings + 31-day strip), then
 * Control Center tiles, gauges, Screen Time–style spend, grouped lists and Live Activity cards.
 */
export default function CtoGlass({ brand }: { brand: BrandId }) {
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
        <Reveal className="flex xl:col-span-7 [&>*]:flex-1" delay={0.05}>
          <StatusHero brand={brand} />
        </Reveal>
        <Reveal className="flex xl:col-span-5 [&>*]:flex-1" delay={0.12}>
          <ServiceTiles brand={brand} />
        </Reveal>
      </div>

      <CtoKpis variant="glass" />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
        <Reveal className="flex xl:col-span-7 [&>*]:flex-1">
          <ServerGauges />
        </Reveal>
        <Reveal className="flex xl:col-span-5 xl:row-span-2 [&>*]:flex-1" delay={0.08}>
          <Spend />
        </Reveal>
        <Reveal className="flex xl:col-span-7 [&>*]:flex-1">
          <ActivityFeed />
        </Reveal>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
        <Reveal className="flex xl:col-span-5 [&>*]:flex-1">
          <Integrations />
        </Reveal>
        <Reveal className="flex xl:col-span-4 [&>*]:flex-1" delay={0.06}>
          <SecurityPosture />
        </Reveal>
        <Reveal className="flex xl:col-span-3 [&>*]:flex-1" delay={0.12}>
          <Renewals />
        </Reveal>
      </div>
    </>
  )
}
