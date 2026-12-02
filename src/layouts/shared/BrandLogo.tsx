import type { BrandId } from '../../data/ceo'
import { cn } from '../../components/ui'

/** Simple monogram marks for each brand, tinted with the theme's brand color. */
export default function BrandLogo({ id, size = 36, className }: { id: Exclude<BrandId, 'all'>; size?: number; className?: string }) {
  const color = `var(--brand-${id})`
  return (
    <span
      className={cn('grid shrink-0 place-items-center rounded-[10px] text-white', className)}
      style={{ width: size, height: size, background: color, boxShadow: `0 6px 14px -6px ${color}` }}
    >
      <svg viewBox="0 0 24 24" style={{ width: size * 0.6, height: size * 0.6 }} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
        {id === 'pt' && (
          <>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 7v10M7 12h10" />
          </>
        )}
        {id === 'ac' && <path d="M5 18V7l4 6 3-6 3 6 4-6v11" strokeLinejoin="round" />}
        {id === 'pc' && (
          <>
            <path d="M6 19V5h5a3.5 3.5 0 0 1 0 7H6" />
            <path d="M20 8a5 5 0 1 0 0 8" />
          </>
        )}
      </svg>
    </span>
  )
}

export function GroupLogo({ size = 44 }: { size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[14px] bg-gradient-to-br from-[var(--c1)] to-[var(--c2)] font-serif text-white shadow-[0_8px_18px_-8px_var(--c1)] dark:from-[#6e4bff] dark:to-[#3a2599]"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      <span className="italic tracking-[-0.12em]">PC</span>
    </span>
  )
}
