import type { BrandId } from '../../data/ceo'
import { Reveal } from '../../components/motion'
import SalesKpis from './SalesKpis'
import LeadsTrend from './LeadsTrend'
import LeadsByBrand from './LeadsByBrand'
import LeadSources from './LeadSources'
import Pipeline from './Pipeline'
import Funnel from './Funnel'
import LeadsTable from './LeadsTable'
import PipelineFlow from '../glass/PipelineFlow'
import BrandShareRings from '../glass/BrandShareRings'
import SourcesTreemap from '../glass/SourcesTreemap'
import LeadsInbox from '../glass/LeadsInbox'

type Props = { brand: BrandId; onBrand: (b: BrandId) => void; kpiStyle?: 'light' | 'strip' }

/** Light theme: same grid rhythm as the CEO dashboard (cards in rows). */
export function SalesLight({ brand, onBrand, kpiStyle = 'light' }: Props) {
  return (
    <>
      <SalesKpis brand={brand} variant={kpiStyle} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 2xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Reveal className="flex md:col-span-2 2xl:col-span-1 [&>*]:flex-1" delay={0.1}>
          <LeadsTrend brand={brand} />
        </Reveal>
        <Reveal className="flex [&>*]:flex-1" delay={0.16}>
          <LeadsByBrand brand={brand} onBrand={onBrand} />
        </Reveal>
        <Reveal className="flex [&>*]:flex-1" delay={0.22}>
          <LeadSources brand={brand} />
        </Reveal>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-[minmax(0,2.6fr)_minmax(0,1fr)]">
        <Reveal className="flex [&>*]:flex-1">
          <Pipeline brand={brand} />
        </Reveal>
        <Reveal className="flex [&>*]:flex-1" delay={0.08}>
          <Funnel brand={brand} />
        </Reveal>
      </div>

      <Reveal>
        <LeadsTable brand={brand} />
      </Reveal>
    </>
  )
}

/** Dark theme: its own Apple-style composition — stage flow, brand rings, source treemap, lead inbox. */
export function SalesGlass({ brand, onBrand }: Props) {
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
        <Reveal className="flex xl:col-span-8 [&>*]:flex-1" delay={0.05}>
          <LeadsTrend brand={brand} />
        </Reveal>
        <Reveal className="flex xl:col-span-4 [&>*]:flex-1" delay={0.12}>
          <Funnel brand={brand} />
        </Reveal>
      </div>

      <SalesKpis brand={brand} variant="glass" />

      <Reveal>
        <PipelineFlow brand={brand} />
      </Reveal>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-12">
        <Reveal className="flex xl:col-span-6 [&>*]:flex-1">
          <BrandShareRings brand={brand} onBrand={onBrand} />
        </Reveal>
        <Reveal className="flex xl:col-span-6 [&>*]:flex-1" delay={0.08}>
          <SourcesTreemap brand={brand} />
        </Reveal>
      </div>

      <Reveal>
        <LeadsInbox brand={brand} />
      </Reveal>
    </>
  )
}
