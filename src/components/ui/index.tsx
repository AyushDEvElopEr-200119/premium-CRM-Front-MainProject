import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { ChevronDown, Moon, Sun } from 'lucide-react'
import { motion } from 'framer-motion'
import { useTheme } from '../../theme/ThemeContext'
import { springSnappy } from '../../lib/motion'

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ')
}

export const avatar = (id: number) => `/avatars/a${id}.jpg`

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <section className={cn('card min-w-0 p-4', className)} {...rest}>
      {children}
    </section>
  )
}

/** Card heading: accent bar + title, optional right-side slot. */
export function CardHeader({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex min-h-8 items-center gap-2.5">
      <span className="card-accent h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-[var(--c1)] to-[var(--c2)] dark:hidden" />
      <h3 className="min-w-0 text-[15.5px] font-semibold leading-tight tracking-tight">
        {title}
        {sub && <span className="ml-1 text-[12px] font-normal text-muted">{sub}</span>}
      </h3>
      {right && <div className="ml-auto flex shrink-0 items-center gap-2">{right}</div>}
    </div>
  )
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className={cn('relative flex h-8 items-center rounded-full bg-surface-2 text-[11.5px]', className)}>
      <select className="h-full cursor-pointer appearance-none rounded-full bg-transparent pl-3 pr-7 outline-none" {...rest}>
        {children}
      </select>
      <ChevronDown size={13} className="pointer-events-none absolute right-2.5 text-muted" />
    </label>
  )
}

export function Avatar({ id, size = 32, className }: { id: number; size?: number; className?: string }) {
  return (
    <img
      src={avatar(id)}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={cn('shrink-0 rounded-full object-cover', className)}
    />
  )
}

export function IconButton({ className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        'grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:brightness-95',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Small tinted icon tile. `color` is any CSS color, usually a palette var. */
export function IconTile({ color, size = 40, className, children }: { color: string; size?: number; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn('grid shrink-0 place-items-center rounded-[14px]', className)}
      style={{ width: size, height: size, color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}
    >
      {children}
    </span>
  )
}

/** `goodWhenUp=false` flips the color, e.g. for costs. */
export function Trend({ value, goodWhenUp = true, className }: { value: number; goodWhenUp?: boolean; className?: string }) {
  const up = value >= 0
  const good = up === goodWhenUp
  return (
    <span className={cn('inline-flex items-center gap-0.5 font-semibold', good ? 'text-up' : 'text-down', className)}>
      {up ? '↑' : '↓'} {Math.abs(value)}%
    </span>
  )
}

/** Sun / moon segmented pill. The thumb slides on a critically damped spring. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  return (
    <SegmentedControl
      ariaLabel="Color theme"
      layoutId="theme-thumb"
      className={cn('bg-surface p-1 shadow-[var(--card-shadow)]', className)}
      itemClassName="size-8 justify-center px-0"
      value={theme}
      onChange={setTheme}
      options={[
        { value: 'light', label: 'Light theme', icon: <ToggleIcon active={theme === 'light'} icon={<Sun size={16} />} turn={90} /> },
        { value: 'dark', label: 'Dark theme', icon: <ToggleIcon active={theme === 'dark'} icon={<Moon size={16} />} turn={-45} /> },
      ]}
    />
  )
}

/** The newly active theme icon turns into place (sun spins, moon tilts) on a spring. */
function ToggleIcon({ active, icon, turn }: { active: boolean; icon: ReactNode; turn: number }) {
  return (
    <motion.span
      className="grid place-items-center"
      initial={active ? { rotate: -turn, scale: 0.6, opacity: 0.4 } : false}
      animate={{ rotate: 0, scale: 1, opacity: 1 }}
      transition={{ ...springSnappy, duration: 0.5 }}
    >
      {icon}
    </motion.span>
  )
}

type SegmentOption<T extends string> = { value: T; label: string; icon?: ReactNode; hideLabel?: boolean }

/**
 * Segmented control with a sliding indicator (shared layoutId + spring), so the
 * selection moves continuously from wherever it is — even if changed mid-flight.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  className,
  itemClassName,
  thumbClassName = 'pill-active',
  activeTextClassName = 'text-white',
}: {
  options: SegmentOption<T>[]
  value: T
  onChange: (v: T) => void
  layoutId: string
  ariaLabel: string
  className?: string
  itemClassName?: string
  thumbClassName?: string
  activeTextClassName?: string
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn('relative flex items-center gap-1 rounded-full', className)}>
      {options.map((o) => {
        const active = o.value === value
        const iconOnly = !!o.icon && (o.hideLabel ?? true) && options.every((x) => x.icon)
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={iconOnly ? o.label : undefined}
            // respond on pointer-down, not on release
            onPointerDown={(e) => e.button === 0 && onChange(o.value)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onChange(o.value)}
            className={cn(
              'relative flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[11.5px] font-medium transition-colors duration-200',
              active ? activeTextClassName : 'text-muted hover:text-ink',
              itemClassName,
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={springSnappy}
                className={cn('absolute inset-0 rounded-full', thumbClassName)}
              />
            )}
            <span className="relative flex items-center gap-1.5">
              {o.icon}
              {!iconOnly && o.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function Dots({ className }: { className?: string }) {
  return (
    <span className={cn('flex gap-[3px]', className)}>
      <span className="size-[4px] rounded-full bg-current" />
      <span className="size-[4px] rounded-full bg-current" />
      <span className="size-[4px] rounded-full bg-current" />
    </span>
  )
}
