/** Green → amber → red as a load / usage figure climbs. */
export const loadColor = (pct: number) => (pct >= 80 ? 'var(--down)' : pct >= 60 ? 'var(--c3)' : 'var(--up)')

export const statusColor: Record<string, string> = {
  Online: 'var(--up)',
  Active: 'var(--up)',
  Degraded: 'var(--c3)',
  Down: 'var(--down)',
  Inactive: 'var(--c6)',
}

/** Shared table look: tinted header row, hairline rows. */
export const thead = 'bg-surface-2 text-[11.5px] font-semibold text-muted [&>th]:whitespace-nowrap [&>th]:px-2 [&>th]:py-2.5 [&>th:first-child]:rounded-l-xl [&>th:last-child]:rounded-r-xl'
export const trow = 'border-b border-line last:border-0 [&>td]:px-2 [&>td]:py-2.5'
