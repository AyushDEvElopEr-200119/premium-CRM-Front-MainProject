import { motion } from 'framer-motion'
import { Check, ShieldCheck, TriangleAlert } from 'lucide-react'
import { security } from '../../../data/cto'
import { spring } from '../../../lib/motion'
import Widget from '../../glass/Widget'

const R = 40
const C = 2 * Math.PI * R

/** One score ring for the posture, then every control as a checklist. */
export default function SecurityPosture() {
  const passing = security.filter((s) => s.state === 'ok').length
  const warn = security.filter((s) => s.state !== 'ok')

  return (
    <Widget title="Security & Compliance" caption="Checked continuously" className="h-full">
      <div className="flex items-center gap-4 rounded-[18px] bg-[var(--tint-1)] p-4">
        <div className="relative size-[96px] shrink-0">
          <svg viewBox="0 0 96 96" className="size-full -rotate-90">
            <circle cx={48} cy={48} r={R} fill="none" style={{ stroke: 'color-mix(in srgb, var(--sys-green) 18%, transparent)' }} strokeWidth={10} />
            <motion.circle
              cx={48}
              cy={48}
              r={R}
              fill="none"
              style={{ stroke: 'var(--sys-green)' }}
              strokeWidth={10}
              strokeLinecap="round"
              strokeDasharray={C}
              initial={{ strokeDashoffset: C }}
              animate={{ strokeDashoffset: C * (1 - passing / security.length) }}
              transition={{ ...spring, duration: 1 }}
            />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-[var(--sys-green)]">
            <ShieldCheck size={30} />
          </span>
        </div>
        <div className="min-w-0">
          <p className="display text-[26px] font-bold">Secure</p>
          <p className="caption text-[12.5px] text-muted">
            {passing} of {security.length} controls passing
          </p>
          {warn.map((w) => (
            <p key={w.label} className="caption mt-1 text-[12px] font-semibold text-[var(--sys-orange)]">
              {w.label}: {w.note}
            </p>
          ))}
        </div>
      </div>

      <ul className="mt-3 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        {security.map((s) => {
          const ok = s.state === 'ok'
          return (
            <li key={s.label} className="flex items-center gap-2.5 border-b border-[var(--hair)] py-2">
              <span className={`grid size-5 shrink-0 place-items-center rounded-full text-black ${ok ? 'bg-[var(--sys-green)]' : 'bg-[var(--sys-orange)]'}`}>
                {ok ? <Check size={12} strokeWidth={3} /> : <TriangleAlert size={11} strokeWidth={2.5} />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[12.5px] font-medium">{s.label}</span>
                <span className="caption block truncate text-[11px] text-muted">{s.note}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </Widget>
  )
}
