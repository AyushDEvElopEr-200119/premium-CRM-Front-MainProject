import type { ReactNode } from 'react'
import { cn } from '../../components/ui'

/** Tinted status pill — same recipe as the Sales lead chips. */
export function Chip({ color, dot, children, className }: { color: string; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn('inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[11px] font-semibold', className)}
      style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color: `color-mix(in srgb, ${color} 72%, var(--ink))` }}
    >
      {dot && <span className="size-1.5 rounded-full" style={{ background: color }} />}
      {children}
    </span>
  )
}

export function ViewAll({ label = 'View all' }: { label?: string }) {
  return (
    <button type="button" className="text-[12px] font-semibold text-accent-ink hover:underline">
      {label}
    </button>
  )
}
