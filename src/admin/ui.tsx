import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, ChevronRight, ChevronsUpDown, Inbox, MoreVertical, Search, X, type LucideIcon } from 'lucide-react'
import { SegmentedControl, cn } from '../components/ui'
import { AnimatedNumber, Reveal } from '../components/motion'
import { spring } from '../lib/motion'
import { logExport } from './governanceApi'

// Shared building blocks for the admin pages. Styled only with theme tokens, so the
// same glass look renders in both the light and the dark appearance.

export const money = (n: number) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })
export const fmtDate = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const fmtDay = (s: string) => new Date(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
export const fmtTime = (s: string) => new Date(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
export const daysUntil = (date: string) => Math.ceil((new Date(date).getTime() - Date.now()) / 86_400_000)
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

/** Tinted capsule; `color` is any CSS colour, usually a --sys-* var. */
export function Chip({ color, children, className }: { color: string; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn('inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-semibold tracking-[0.005em]', className)}
      style={{ background: `color-mix(in srgb, ${color} 13%, transparent)`, color: `color-mix(in srgb, ${color} 78%, var(--ink))`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 18%, transparent)` }}
    >
      <span className="size-1.5 rounded-full" style={{ background: color }} />
      {children}
    </span>
  )
}

export function Initials({ name, size = 32, color = 'var(--sys-gray)' }: { name: string; size?: number; color?: string }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.36, background: `linear-gradient(180deg, color-mix(in srgb, ${color} 80%, #fff), ${color})` }}
    >
      {initials(name)}
    </span>
  )
}

/** Glass segmented tabs, same material as the toolbar's brand switch. */
export function Tabs<T extends string>({ value, onChange, options, id, label, primary = false }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: ReactNode }[]; id: string; label: string; primary?: boolean }) {
  const icons = options.some((option) => option.icon)
  return (
    <div className="no-scrollbar max-w-full overflow-x-auto">
      <SegmentedControl
        ariaLabel={label}
        layoutId={id}
        className="w-max bg-[var(--tint-2)] p-0.5"
        thumbClassName={primary
          ? 'bg-[linear-gradient(180deg,color-mix(in_srgb,var(--sys-blue)_82%,#fff),var(--sys-blue))] shadow-[inset_0_1px_0_rgba(255,255,255,.28),0_1px_2px_rgba(0,0,0,.12),0_8px_20px_-10px_var(--sys-blue)]'
          : 'bg-[var(--thumb)] shadow-[var(--thumb-shadow)]'}
        activeTextClassName={primary ? 'text-white' : 'text-ink'}
        itemClassName={icons ? 'h-8 text-[12.5px]' : 'h-7 text-[12.5px]'}
        value={value}
        onChange={onChange}
        options={options.map((option) => ({ ...option, hideLabel: false }))}
      />
    </div>
  )
}

export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <label className={cn('flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-[11px] bg-[var(--tint-2)] px-3 text-[13px] ring-1 ring-transparent transition-[box-shadow,background-color] duration-150 focus-within:bg-[var(--raised)] focus-within:ring-[var(--sys-blue)] md:max-w-[300px]', className)}>
      <Search size={14} className="shrink-0 text-muted" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted" />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="text-muted">
          <X size={13} />
        </button>
      )}
    </label>
  )
}

export function FilterSelect({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className={cn('relative flex h-9 items-center rounded-full bg-[var(--tint-2)] text-[12.5px] font-medium transition-colors hover:bg-[var(--tint-3)]', className)}>
      <select className="h-full cursor-pointer appearance-none rounded-full bg-transparent pl-3 pr-7 outline-none" {...rest}>
        {children}
      </select>
      <ChevronDown size={13} className="pointer-events-none absolute right-2.5 text-muted" />
    </label>
  )
}

export function Button({ variant = 'primary', className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'plain' | 'danger' }) {
  return (
    <button
      type="button"
      className={cn(
        'flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold tracking-[-0.005em] transition-[filter,background-color,box-shadow] duration-150 disabled:cursor-not-allowed disabled:opacity-40',
        variant === 'primary' &&
          'bg-[linear-gradient(180deg,color-mix(in_srgb,var(--sys-blue)_82%,#fff),var(--sys-blue))] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.28),0_1px_2px_rgba(0,0,0,.12),0_8px_20px_-10px_var(--sys-blue)] hover:brightness-110',
        variant === 'plain' && 'bg-[var(--tint-2)] text-ink shadow-[inset_0_0_0_1px_var(--hair)] hover:bg-[var(--tint-3)]',
        variant === 'danger' && 'bg-[color-mix(in_srgb,var(--sys-red)_12%,transparent)] text-[var(--sys-red)] hover:bg-[color-mix(in_srgb,var(--sys-red)_18%,transparent)]',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export type ActionItem = { label: string; danger?: boolean; icon?: LucideIcon; onSelect: () => void }

/** Three-dot menu. Portalled so a scrolling table cannot clip it. */
export function ActionsMenu({ label, items }: { label: string; items: ActionItem[] }) {
  const [open, setOpen] = useState(false)
  const [box, setBox] = useState({ top: 0, left: 0 })
  const btn = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  function place() {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    const width = 220
    const height = items.length * 36 + 12
    const left = Math.min(Math.max(8, r.right - width), window.innerWidth - width - 8)
    const top = r.bottom + 6 + height > window.innerHeight ? Math.max(8, r.top - height - 6) : r.bottom + 6
    setBox({ top, left })
  }

  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
      const buttons = [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])]
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
      const next = e.key === 'ArrowDown' ? (i + 1) % buttons.length : (i - 1 + buttons.length) % buttons.length
      buttons[next]?.focus()
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    const t = setTimeout(() => menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus(), 0)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [open])

  if (!items.length) return null
  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          place()
          setOpen((v) => !v)
        }}
        className="grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-3)] hover:text-ink"
      >
        <MoreVertical size={16} />
      </button>
      {open &&
        createPortal(
          <>
            <button type="button" aria-label="Close actions" className="fixed inset-0 z-[70] cursor-default" onClick={() => setOpen(false)} />
            <div
              ref={menu}
              role="menu"
              aria-label={label}
              style={{ top: box.top, left: box.left }}
              className="fixed z-[71] w-[220px] overflow-hidden rounded-[14px] bg-[var(--raised)] p-1.5 shadow-[0_16px_40px_-16px_rgba(0,0,0,.35),inset_0_0_0_1px_var(--hair)]"
            >
              {items.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false)
                      item.onSelect()
                    }}
                    className={cn(
                      'flex h-9 w-full items-center gap-2 rounded-[10px] px-2.5 text-left text-[13px] font-medium hover:bg-[var(--tint-2)]',
                      item.danger ? 'text-[var(--sys-red)]' : 'text-ink',
                    )}
                  >
                    {Icon && <Icon size={15} className={item.danger ? '' : 'text-muted'} />}
                    {item.label}
                  </button>
                )
              })}
            </div>
          </>,
          document.body,
        )}
    </>
  )
}

/** KPI tiles: label and icon on top, a large figure, a soft glow in the tile's colour. */
export function StatTiles({ items }: { items: { label: string; value: number; format?: (n: number) => string; color: string; icon: ReactNode; note?: string }[] }) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3', items.length === 3 ? 'xl:grid-cols-3' : items.length === 4 ? 'md:grid-cols-4' : 'xl:grid-cols-5')}>
      {items.map((k, i) => (
        <Reveal key={k.label} delay={0.04 + i * 0.04} className="glass hover-lift relative flex min-w-0 flex-col overflow-hidden rounded-[22px] p-4 sm:p-5">
          <span aria-hidden className="pointer-events-none absolute -right-10 -top-12 size-32 rounded-full opacity-[.16] blur-2xl" style={{ background: k.color }} />
          <div className="relative flex items-center gap-2.5">
            <span className="pt-icon size-7 shrink-0 rounded-[8px]" style={{ background: `linear-gradient(180deg, color-mix(in srgb, ${k.color} 78%, #fff), ${k.color})`, ['--tile' as string]: k.color }}>
              {k.icon}
            </span>
            <p className="truncate text-[12.5px] font-medium text-muted">{k.label}</p>
          </div>
          <AnimatedNumber value={k.value} format={k.format ?? ((n) => Math.round(n).toLocaleString('en-GB'))} className="relative mt-4 block truncate text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums" />
          {k.note && <p className="relative mt-2 truncate text-[12px] text-muted">{k.note}</p>}
        </Reveal>
      ))}
    </div>
  )
}

/** Table shell: quiet uppercase header, hairline rows with rounded hover, horizontal scroll on small screens. */
export function Table({ head, minWidth = 860, children, empty }: { head: ReactNode[]; minWidth?: number; children: ReactNode; empty?: ReactNode }) {
  return (
    <div className="no-scrollbar -mx-2 overflow-x-auto px-2">
      <table className="w-full border-separate border-spacing-0 text-left text-[13px]" style={{ minWidth }}>
        <thead>
          <tr className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted [&>th]:whitespace-nowrap [&>th]:border-b [&>th]:border-[var(--hair)] [&>th]:px-2.5 [&>th]:pb-2.5 [&>th]:pt-1 [&>th]:font-semibold">
            {head.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr>td]:border-b [&>tr>td]:border-[var(--hair)] [&>tr>td]:px-2.5 [&>tr>td]:py-3.5 [&>tr:last-child>td]:border-transparent [&>tr]:transition-colors [&>tr]:duration-150 [&>tr:hover>td]:bg-[var(--pt-row-hover,var(--tint-1))] [&>tr:hover>td:first-child]:rounded-l-[12px] [&>tr:hover>td:last-child]:rounded-r-[12px]">
          {children}
        </tbody>
      </table>
      {empty}
    </div>
  )
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-center text-[13px] text-muted">
      <span className="grid size-12 place-items-center rounded-full bg-[var(--tint-2)]">
        <Inbox size={20} />
      </span>
      {children}
      {action}
    </div>
  )
}

// ── forms ──

export const fieldCls =
  'h-10 w-full rounded-[11px] bg-[var(--pt-field,var(--tint-2))] px-3 text-[13.5px] text-ink outline-none ring-1 ring-inset ring-[var(--hair)] transition-[box-shadow,background-color] duration-150 placeholder:text-muted/70 focus:bg-[var(--pt-field-focus,var(--raised))] focus:ring-2 focus:ring-[var(--sys-blue)] disabled:opacity-60'

/** `group` renders a div instead of a <label>, for button groups that must not forward clicks. */
export function Field({ label, error, hint, className, group, children }: { label: string; error?: string | false; hint?: string; className?: string; group?: boolean; children: ReactNode }) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className={cn('flex min-w-0 flex-col gap-1.5 text-[12.5px]', className)}>
      <span className="font-medium text-ink/80">{label}</span>
      {children}
      {error ? <span className="text-[11.5px] text-[var(--sys-red)]">{error}</span> : hint ? <span className="text-[11.5px] text-muted">{hint}</span> : null}
    </Tag>
  )
}

export function Input({ invalid, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input className={cn(fieldCls, invalid && 'ring-[var(--sys-red)]', className)} aria-invalid={invalid || undefined} {...rest} />
}

function splitTags(value: string) {
  return value.split(',').map((item) => item.trim()).filter(Boolean)
}

/** A comma or Enter turns the text into a chip. Each chip can be removed. */
export function TagsInput({ value, onChange, placeholder, label }: { value: string; onChange: (value: string) => void; placeholder?: string; label?: string }) {
  const tags = splitTags(value)
  const [draft, setDraft] = useState('')

  function write(next: string[]) {
    onChange(next.join(', '))
  }

  function commit(raw: string) {
    const parts = splitTags(raw)
    if (!parts.length) return setDraft('')
    const next = [...tags]
    for (const part of parts) {
      if (!next.some((item) => item.toLowerCase() === part.toLowerCase())) next.push(part)
    }
    write(next)
    setDraft('')
  }

  function onKey(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      commit(draft)
    } else if (e.key === 'Backspace' && !draft && tags.length) {
      write(tags.slice(0, -1))
    }
  }

  return (
    <div className={cn(fieldCls, 'flex h-auto min-h-10 flex-wrap items-center gap-1.5 py-1.5')}>
      {tags.map((tag) => (
        <span key={tag} className="inline-flex h-7 max-w-full items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--sys-blue)_12%,transparent)] pl-2.5 pr-1 text-[12.5px] font-medium text-[var(--sys-blue-ink)]">
          <span className="truncate">{tag}</span>
          <button type="button" aria-label={`Remove ${tag}`} onMouseDown={(e) => e.preventDefault()} onClick={() => write(tags.filter((item) => item !== tag))} className="grid size-5 shrink-0 place-items-center rounded-full text-[var(--sys-blue-ink)] hover:bg-[color-mix(in_srgb,var(--sys-blue)_16%,transparent)]">
            <X size={12} />
          </button>
        </span>
      ))}
      <input
        aria-label={label}
        value={draft}
        placeholder={tags.length ? '' : (placeholder ?? 'Type and press comma')}
        onChange={(e) => (e.target.value.includes(',') ? commit(e.target.value) : setDraft(e.target.value))}
        onKeyDown={onKey}
        onBlur={() => commit(draft)}
        className="h-7 min-w-[8rem] flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-muted/70"
      />
    </div>
  )
}

/** Pick several from a fixed list. The menu stays open, and each choice is a chip with a cross. */
export function MultiSelect({ options, value, onChange, placeholder, label }: { options: { id: string; label: string }[]; value: string[]; onChange: (value: string[]) => void; placeholder?: string; label?: string }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ top: 0, left: 0, width: 240 })
  const picked = new Set(value)
  const selected = options.filter((option) => picked.has(option.id))

  function place() {
    const rect = root.current?.getBoundingClientRect()
    if (!rect) return
    const width = rect.width
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
    const estimated = Math.min(options.length * 40 + 12, 280)
    const below = rect.bottom + 6
    const top = below + estimated > window.innerHeight - 8 ? Math.max(8, rect.top - estimated - 6) : below
    setBox({ top, left, width })
  }

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
    }
    const move = () => place()
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('resize', move)
    window.addEventListener('scroll', move, true)
    const focus = window.setTimeout(() => menu.current?.querySelector<HTMLButtonElement>('[role="option"]')?.focus({ preventScroll: true }), 0)
    return () => {
      window.clearTimeout(focus)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('resize', move)
      window.removeEventListener('scroll', move, true)
    }
  }, [open])

  function toggle(id: string) {
    onChange(picked.has(id) ? value.filter((item) => item !== id) : [...value, id])
  }

  return (
    <div ref={root} className={cn(fieldCls, 'flex h-auto min-h-10 flex-wrap items-center gap-1.5 py-1.5')}>
      {selected.map((option) => (
        <span key={option.id} className="inline-flex h-7 max-w-full items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--sys-blue)_12%,transparent)] pl-2.5 pr-1 text-[12.5px] font-medium text-[var(--sys-blue-ink)]">
          <span className="truncate">{option.label}</span>
          <button type="button" aria-label={`Remove ${option.label}`} onMouseDown={(event) => event.preventDefault()} onClick={() => onChange(value.filter((id) => id !== option.id))} className="grid size-5 shrink-0 place-items-center rounded-full text-[var(--sys-blue-ink)] hover:bg-[color-mix(in_srgb,var(--sys-blue)_16%,transparent)]">
            <X size={12} />
          </button>
        </span>
      ))}
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          place()
          setOpen((current) => !current)
        }}
        className={cn('flex h-7 items-center gap-2 text-left text-[13.5px] text-muted outline-none', selected.length ? 'ml-auto shrink-0 px-1' : 'min-w-[9rem] flex-1 justify-between')}
      >
        {!selected.length && <span className="truncate">{placeholder ?? 'Choose'}</span>}
        <ChevronDown size={14} className={cn('shrink-0 transition-transform duration-150', open && 'rotate-180')} />
      </button>
      {open &&
        createPortal(
          <>
            <button type="button" aria-label="Close list" className="fixed inset-0 z-[70] cursor-default" onClick={() => setOpen(false)} />
            <div
              ref={menu}
              role="listbox"
              aria-label={label}
              aria-multiselectable="true"
              style={{ top: box.top, left: box.left, width: box.width }}
              className="fixed z-[71] overflow-hidden rounded-[14px] bg-[var(--raised)] p-1.5 shadow-[0_16px_40px_-16px_rgba(0,0,0,.35),inset_0_0_0_1px_var(--hair)]"
            >
              {options.map((option) => {
                const on = picked.has(option.id)
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => toggle(option.id)}
                    className="flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13.5px] text-ink hover:bg-[var(--tint-2)]"
                  >
                    <span className={cn('grid size-[18px] shrink-0 place-items-center rounded-[5px] ring-1', on ? 'bg-[var(--sys-blue)] text-white ring-[var(--sys-blue)]' : 'bg-transparent ring-[var(--hair)]')}>
                      {on && <Check size={12} strokeWidth={2.6} />}
                    </span>
                    <span className="truncate">{option.label}</span>
                  </button>
                )
              })}
            </div>
          </>,
          document.body,
        )}
    </div>
  )
}

export function SelectInput({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select className={cn(fieldCls, 'cursor-pointer appearance-none pr-8', className)} {...rest}>
        {children}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-3 top-3 text-muted" />
    </span>
  )
}

export function TextArea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldCls, 'h-auto min-h-20 resize-y py-2.5', className)} {...rest} />
}

/** The bare iOS toggle, for the right-hand side of a settings row. */
export function Toggle({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label?: string; id?: string }) {
  return (
    <button id={id} type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn('relative h-[28px] w-[48px] shrink-0 rounded-full outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[var(--sys-blue)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent', checked ? 'bg-[var(--sys-green)]' : 'bg-[var(--tint-3)]')}>
      <motion.span layout transition={spring} className={cn('absolute top-[2px] size-[24px] rounded-full bg-white shadow-[0_2px_5px_rgba(0,0,0,.22),0_0_0_0.5px_rgba(0,0,0,.04)]', checked ? 'right-[2px]' : 'left-[2px]')} />
    </button>
  )
}

/** Small coloured tile at the start of a settings row, lit from the top. */
export function RowIcon({ icon: Icon, color, size = 30 }: { icon: LucideIcon; color: string; size?: number }) {
  return (
    <span className="pt-icon shrink-0" style={{ width: size, height: size, borderRadius: size * 0.27, background: `linear-gradient(180deg, color-mix(in srgb, ${color} 78%, #fff), ${color})`, ['--tile' as string]: color }}>
      <Icon size={size * 0.55} strokeWidth={2.1} />
    </span>
  )
}

/**
 * Inset grouped list, as in System Settings: the heading sits outside the card, rows are
 * divided by hairlines inset from the leading edge, and a footnote explains the group.
 */
export function Group({ title, right, footer, children, className, clip = true }: { title?: ReactNode; right?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string; clip?: boolean }) {
  return (
    <section className={cn('min-w-0', className)}>
      {(title || right) && (
        <div className="mb-2 flex min-h-7 items-end gap-2 px-4">
          {title && <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">{title}</h3>}
          {right && <div className="ml-auto flex items-center gap-2">{right}</div>}
        </div>
      )}
      <div className={cn('glass pt-group rounded-[20px]', clip && 'overflow-hidden')}>{children}</div>
      {footer && <p className="mt-2 px-4 text-[12px] leading-snug text-muted">{footer}</p>}
    </section>
  )
}

/** Inputs that read as the row's value: right-aligned, frameless until hovered or focused. */
export const rowInputCls =
  'h-9 w-full min-w-0 rounded-[9px] bg-transparent px-2.5 text-right text-[13.5px] text-ink/85 outline-none ring-inset transition-[background-color,box-shadow] duration-150 placeholder:text-muted/60 hover:bg-[var(--tint-1)] focus:bg-[var(--pt-field-focus,var(--raised))] focus:text-ink focus:ring-2 focus:ring-[var(--sys-blue)] disabled:opacity-60 aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-[var(--sys-red)]'

export function RowSelect({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block w-full">
      <select className={cn(rowInputCls, 'cursor-pointer appearance-none pr-7 [text-align-last:right]', className)} {...rest}>
        {children}
      </select>
      <ChevronsUpDown size={13} className="pointer-events-none absolute right-2 top-[11px] text-muted" />
    </span>
  )
}

/**
 * One row of a Group. A control sits on the right (or below, with `stack`); with `onClick`
 * the whole row is a button and ends in a chevron. `htmlFor` ties the label to its input.
 */
export function Row({
  label,
  hint,
  error,
  icon,
  value,
  children,
  onClick,
  htmlFor,
  stack,
  danger,
  chevron,
  wide,
  wrap,
  fit,
}: {
  label: ReactNode
  hint?: ReactNode
  error?: string | false
  icon?: ReactNode
  value?: ReactNode
  children?: ReactNode
  onClick?: () => void
  htmlFor?: string
  stack?: boolean
  danger?: boolean
  chevron?: boolean
  wide?: boolean
  /** let a wide control drop under the label on phones */
  wrap?: boolean
  /** size the control to its content (toggles, short numbers) */
  fit?: boolean
}) {
  const text = (
    <span className="min-w-0 flex-1">
      {htmlFor ? (
        <label htmlFor={htmlFor} className={cn('block cursor-pointer text-[13.5px] font-medium leading-snug tracking-[-0.005em]', danger && 'text-[var(--sys-red)]')}>
          {label}
        </label>
      ) : (
        <span className={cn('block text-[13.5px] font-medium leading-snug tracking-[-0.005em]', danger && 'text-[var(--sys-red)]')}>{label}</span>
      )}
      {error ? <span className="mt-0.5 block text-[12px] text-[var(--sys-red)]">{error}</span> : hint ? <span className="mt-0.5 block text-[12px] leading-snug text-muted">{hint}</span> : null}
    </span>
  )
  const inner = (
    <>
      {icon}
      {text}
      {value !== undefined && <span className="ml-auto shrink-0 truncate text-[13px] text-muted">{value}</span>}
      {children && !stack && <span className={cn('flex shrink-0 items-center justify-end', !fit && (wrap ? 'max-sm:w-full' : 'w-[48%]'), !fit && (wide ? 'sm:w-[min(420px,60%)]' : 'sm:w-[min(300px,50%)]'))}>{children}</span>}
      {(onClick && chevron !== false) || chevron ? <ChevronRight size={16} className="shrink-0 text-muted/70" /> : null}
    </>
  )
  const base = cn('pt-row relative flex min-h-[52px] items-center gap-3 px-4 py-2', !!icon && 'pt-row-icon', !stack && !!wrap && 'max-sm:flex-wrap')
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cn(base, 'w-full text-left transition-colors duration-150 hover:bg-[var(--pt-row-hover,var(--tint-1))] active:bg-[var(--tint-2)]')}>
        {inner}
      </button>
    )
  return (
    <div className={cn(base, stack && 'flex-col items-stretch gap-2 py-3')}>
      {stack ? (
        <>
          <span className="flex items-center gap-3">
            {icon}
            {text}
          </span>
          {children}
        </>
      ) : (
        inner
      )}
    </div>
  )
}

/** Floating save bar for settings pages; appears with the first unsaved change. */
export function SaveBar({ dirty, onDiscard, onSave, saveDisabled, saveLabel = 'Save' }: { dirty: boolean; onDiscard: () => void; onSave?: () => void; saveDisabled?: boolean; saveLabel?: string }) {
  return (
    <div className="pointer-events-none sticky bottom-4 z-20 -mt-2 flex justify-center" aria-hidden={!dirty || undefined}>
      <div className={cn('map-float flex items-center gap-1.5 rounded-full p-1.5 transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none', dirty ? 'pointer-events-auto translate-y-0 opacity-100' : 'translate-y-4 scale-95 opacity-0')}>
        <span className="flex items-center gap-2 px-3 text-[12.5px] font-medium text-muted">
          <span className={cn('size-1.5 rounded-full', dirty ? 'bg-[var(--sys-orange)]' : 'bg-[var(--sys-green)]')} />
          {dirty ? 'Unsaved changes' : 'All changes saved'}
        </span>
        <Button variant="plain" className="h-8 px-3.5 text-[12.5px]" disabled={!dirty} onClick={onDiscard}>
          Discard
        </Button>
        <Button type={onSave ? 'button' : 'submit'} className="h-8 px-4 text-[12.5px]" disabled={!dirty || saveDisabled} onClick={onSave}>
          {saveLabel}
        </Button>
      </div>
    </div>
  )
}

export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center gap-3 rounded-[14px] bg-[var(--tint-1)] px-3.5 py-3 text-left shadow-[inset_0_0_0_1px_var(--hair)] transition-colors hover:bg-[var(--tint-2)]">
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-medium">{label}</span>
        {hint && <span className="block text-[11.5px] text-muted">{hint}</span>}
      </span>
      <span className={cn('relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors duration-200', checked ? 'bg-[var(--sys-green)]' : 'bg-[var(--tint-3)]')}>
        <motion.span layout transition={spring} className={cn('absolute top-[2px] size-[22px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,.2)]', checked ? 'right-[2px]' : 'left-[2px]')} />
      </span>
    </button>
  )
}

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
}

/**
 * Right-edge sheet for details and forms. Slides in and leaves along the same path; the
 * page dims behind it. With `onSubmit` the sheet is a <form> and the footer holds its buttons.
 */
export function Sheet({
  open,
  onClose,
  title,
  sub,
  onSubmit,
  footer,
  width = 480,
  children,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  sub?: ReactNode
  onSubmit?: (e: FormEvent) => void
  footer?: ReactNode
  width?: number
  children: ReactNode
}) {
  useEscape(open, onClose)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => body.current?.querySelector<HTMLElement>('input:not([type=checkbox]),select,textarea')?.focus(), 80)
    return () => clearTimeout(t)
  }, [open])

  const Tag = onSubmit ? motion.form : motion.div
  // Rendered on <body>: inside a glass card or an animated section, `fixed` would be pinned to that card
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="scrim" className="fixed inset-0 z-40 bg-[var(--scrim)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <Tag
            key="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            onSubmit={
              onSubmit &&
              ((e: FormEvent) => {
                e.preventDefault()
                onSubmit(e)
              })
            }
            noValidate
            className="fixed inset-y-2 right-2 z-50 flex flex-col overflow-hidden rounded-[24px] bg-[var(--raised)] text-ink shadow-[var(--raised-shadow)]"
            style={{ width: `min(${width}px, calc(100vw - 16px))` }}
            initial={{ x: '110%' }}
            animate={{ x: 0 }}
            exit={{ x: '110%' }}
            transition={spring}
          >
            <header className="flex items-start gap-3 px-5 pb-3 pt-5">
              <div className="min-w-0 flex-1">
                <h2 className="text-[18px] font-semibold leading-tight tracking-[-0.01em]">{title}</h2>
                {sub && <div className="mt-1 text-[12.5px] text-muted">{sub}</div>}
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--tint-2)]">
                <X size={16} />
              </button>
            </header>
            <div ref={body} className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
              {children}
            </div>
            {footer && <footer className="flex gap-2 border-t border-[var(--hair)] px-5 py-4">{footer}</footer>}
          </Tag>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** In-app confirmation (never window.confirm). Grows from the centre like an alert. */
export function Confirm({
  open,
  title,
  body,
  confirmLabel,
  keepLabel = 'Keep it',
  danger,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean
  title: string
  body?: ReactNode
  confirmLabel: string
  keepLabel?: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
  children?: ReactNode
}) {
  useEscape(open, onClose)
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] grid place-items-center p-4">
          <motion.div className="absolute inset-0 bg-[var(--scrim)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-label={title}
            className="relative w-full max-w-[380px] rounded-[22px] bg-[var(--raised)] p-5 text-ink shadow-[var(--raised-shadow)]"
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ ...spring, duration: 0.3 }}
          >
            <h2 className="text-[16px] font-semibold">{title}</h2>
            {body && <div className="mt-1.5 text-[13px] text-muted">{body}</div>}
            {children}
            <div className="mt-5 flex gap-2">
              <Button variant="plain" className="flex-1" onClick={onClose}>
                {keepLabel}
              </Button>
              <Button
                variant={danger ? 'danger' : 'primary'}
                className="flex-1"
                onClick={() => {
                  onConfirm()
                  onClose()
                }}
              >
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** Label/value rows inside detail sheets. */
export function Rows({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="divide-y divide-[var(--hair)] rounded-[16px] bg-[var(--tint-1)] px-3.5 text-[13px]">
      {rows.map(([k, v], i) => (
        <div key={i} className="flex items-start gap-4 py-2.5">
          <dt className="w-[38%] shrink-0 text-muted">{k}</dt>
          <dd className="min-w-0 flex-1 text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 mt-5 flex items-center gap-2">
      <h3 className="caption text-[12px] font-semibold uppercase tracking-[0.04em] text-muted">{children}</h3>
      {right && <div className="ml-auto">{right}</div>}
    </div>
  )
}

/** Download rows as a CSV file. The export is recorded in the audit log first (Part 38.46). */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  void logExport(name.replace(/\.csv$/i, ''), Math.max(0, rows.length - 1))
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

/** First `step` rows, growing by `step` on "Show more"; resets when the list's identity key changes. */
// eslint-disable-next-line react-refresh/only-export-components
export function usePaged<T>(rows: T[], key: string, step = 25) {
  const [state, setState] = useState({ key, limit: step })
  const limit = state.key === key ? state.limit : step
  if (state.key !== key) setState({ key, limit: step })
  return {
    page: rows.slice(0, limit),
    more:
      rows.length > limit ? (
        <div className="flex justify-center pt-4">
          <Button variant="plain" onClick={() => setState({ key, limit: limit + step })}>
            Show more · {rows.length - limit} left
          </Button>
        </div>
      ) : null,
  }
}
