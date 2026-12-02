import { ArrowLeft, Hammer } from 'lucide-react'
import { Reveal } from '../../components/motion'

/** Placeholder for modules that aren't built yet — always offers a way back. */
export default function ComingSoon({ page, onBack }: { page: string; onBack: () => void }) {
  return (
    <Reveal className="card flex min-h-[50vh] flex-col items-center justify-center gap-3 p-10 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
        <Hammer size={24} />
      </span>
      <h2 className="text-[22px] font-semibold tracking-tight">{page}</h2>
      <p className="max-w-[380px] text-[13.5px] text-muted">This page couldn’t be found. Pick a page from the menu, or head back to the dashboard.</p>
      <button type="button" onClick={onBack} className="pill-active mt-2 flex h-10 items-center gap-2 rounded-full px-5 text-[13px] font-semibold">
        <ArrowLeft size={15} /> Back to Dashboard
      </button>
    </Reveal>
  )
}
