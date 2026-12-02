import type { ReactNode } from 'react'
import { cn } from '../../components/ui'

/** Glass widget surface: translucent material, bright top edge, deeper shadow for bigger surfaces. */
export default function Widget({
  title,
  caption,
  right,
  className,
  children,
}: {
  title?: ReactNode
  caption?: ReactNode
  right?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cn('glass flex min-w-0 flex-col rounded-[26px] p-5', className)}>
      {(title || right) && (
        <header className="mb-4 flex items-start gap-3">
          <div className="min-w-0">
            {title && <h3 className="text-[15px] font-semibold leading-tight tracking-[-0.01em]">{title}</h3>}
            {caption && <p className="caption mt-0.5 text-[11.5px] font-medium text-muted">{caption}</p>}
          </div>
          {right && <div className="ml-auto flex shrink-0 items-center gap-2">{right}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

/** iOS-style solid app icon tile (color on a solid layer, white glyph). */
export function AppIcon({ color, size = 28, children }: { color: string; size?: number; children: ReactNode }) {
  return (
    <span
      className="grid shrink-0 place-items-center text-white"
      style={{ width: size, height: size, borderRadius: size * 0.28, background: color }}
    >
      {children}
    </span>
  )
}
