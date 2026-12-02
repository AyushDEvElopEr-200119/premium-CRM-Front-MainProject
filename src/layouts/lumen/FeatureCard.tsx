import { ArrowUpRight } from 'lucide-react'
import { brands, brandShare, kpis, money, type BrandId } from '../../data/ceo'
import { AnimatedNumber } from '../../components/motion'
import { Sparkline } from '../../components/charts'
import BrandLogo from '../shared/BrandLogo'

/** The one dark surface on the page: headline revenue with a jump into Sales. */
export default function FeatureCard({ brand, onOpen }: { brand: BrandId; onOpen: () => void }) {
  const k = kpis[0]
  return (
    <section className="relative flex min-h-[300px] flex-col overflow-hidden rounded-[16px] bg-[var(--navy)] p-5 text-white shadow-[0_20px_40px_-24px_rgba(15,26,60,.7)]">
      <div className="dot-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-[#f07c2a]/25 blur-3xl" />
      <div className="relative flex items-center justify-between">
        <span className="text-[12.5px] font-medium text-white/70">Group revenue · October</span>
        <button
          type="button"
          onClick={onOpen}
          aria-label="Open Sales & CRM"
          className="grid size-8 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
        >
          <ArrowUpRight size={16} />
        </button>
      </div>
      <AnimatedNumber value={k.value * brandShare[brand]} format={money} className="relative mt-5 block text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums" />
      <p className="relative mt-2 text-[12.5px] text-white/70">
        <span className="font-semibold text-[#7ee2b0]">↑ {k.change}%</span> vs September
      </p>
      <div className="relative mt-4 opacity-90">
        <Sparkline data={k.spark} color="#f6a35f" height={40} />
      </div>
      <div className="relative mt-auto pt-5">
        <div className="flex -space-x-1.5">
          {brands.map((b) => (
            <span key={b.id} className="rounded-[11px] ring-2 ring-[var(--navy)]">
              <BrandLogo id={b.id} size={26} />
            </span>
          ))}
        </div>
        <p className="mt-3 text-[15px] font-medium leading-snug">Track the pipeline, compare brands, and act on what matters.</p>
      </div>
    </section>
  )
}
