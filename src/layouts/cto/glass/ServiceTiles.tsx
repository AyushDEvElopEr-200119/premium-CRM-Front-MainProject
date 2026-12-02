import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Handshake, Headset, IdCard, Megaphone, Users, X, type LucideIcon } from 'lucide-react'
import { brands, type BrandId } from '../../../data/ceo'
import { applications } from '../../../data/cto'
import { cn } from '../../../components/ui'
import { spring } from '../../../lib/motion'
import Widget, { AppIcon } from '../../glass/Widget'
import BrandLogo from '../../shared/BrandLogo'

const groupIcons: Record<string, LucideIcon> = { crm: Users, hrms: IdCard, marketing: Megaphone, support: Headset, affiliate: Handshake }
const dot = { Online: 'var(--sys-green)', Degraded: 'var(--sys-orange)', Down: 'var(--sys-red)' }
const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${n} ms`)

function Glyph({ app, size }: { app: (typeof applications)[number]; size: number }) {
  if (app.brand !== 'all') return <BrandLogo id={app.brand} size={size} className="!rounded-[9px]" />
  const Icon = groupIcons[app.icon]
  return (
    <AppIcon color="var(--sys-blue)" size={size}>
      <Icon size={size * 0.5} />
    </AppIcon>
  )
}

/**
 * Control Center–style tiles. A tile grows into its detail card (shared layout), and the card
 * folds back into the same tile — enter and exit share one path.
 */
export default function ServiceTiles({ brand }: { brand: BrandId }) {
  const [open, setOpen] = useState<string | null>(null)
  const apps = applications.filter((a) => brand === 'all' || a.brand === brand || a.brand === 'all')
  const sel = applications.find((a) => a.name === open)

  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open])

  return (
    <Widget title="Applications" caption={`${apps.filter((a) => a.status === 'Online').length} of ${apps.length} online`} className="relative h-full">
      <div className="grid grid-cols-2 gap-2">
        {apps.map((a) => (
          <motion.button
            key={a.name}
            layoutId={`svc-${a.name}`}
            type="button"
            onClick={() => setOpen(a.name)}
            transition={spring}
            style={{ borderRadius: 18 }}
            className="flex min-w-0 flex-col gap-2.5 bg-[var(--tint-2)] p-3 text-left hover:bg-[var(--tint-3)]"
          >
            <motion.span layout="position" className="flex items-center justify-between">
              <Glyph app={a} size={28} />
              <span className="size-2 rounded-full" style={{ background: dot[a.status], boxShadow: `0 0 8px ${dot[a.status]}` }} />
            </motion.span>
            <motion.span layout="position" className="min-w-0">
              <span className="block truncate text-[12.5px] font-semibold">{a.name.replace(/\.(co\.uk|com)$/, '')}</span>
              <span className={cn('caption block text-[11px] tabular-nums', a.status === 'Online' ? 'text-muted' : 'text-[var(--sys-orange)]')}>
                {a.status === 'Online' ? ms(a.responseMs) : `${a.status} · ${ms(a.responseMs)}`}
              </span>
            </motion.span>
          </motion.button>
        ))}
      </div>

      <AnimatePresence>
        {sel && (
          <>
            <motion.div
              key="scrim"
              className="absolute inset-0 rounded-[26px] bg-[var(--scrim)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(null)}
            />
            <motion.div
              key="card"
              layoutId={`svc-${sel.name}`}
              transition={spring}
              style={{ borderRadius: 22 }}
              role="dialog"
              aria-label={sel.name}
              className="absolute inset-x-3 top-3 z-10 flex flex-col gap-4 bg-[var(--raised)] p-5 shadow-[var(--raised-shadow)]"
            >
              <motion.div layout="position" className="flex items-center gap-3">
                <Glyph app={sel} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-semibold tracking-[-0.01em]">{sel.name}</p>
                  <p className="caption text-[12px] text-muted">{sel.brand === 'all' ? 'Shared across all brands' : brands.find((b) => b.id === sel.brand)!.name}</p>
                </div>
                <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="grid size-8 place-items-center rounded-full bg-[var(--tint-3)] text-muted hover:text-ink">
                  <X size={15} />
                </button>
              </motion.div>
              <motion.dl
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { delay: 0.12 } }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                className="grid grid-cols-2 gap-2"
              >
                {[
                  ['Status', sel.status, dot[sel.status]],
                  ['Environment', sel.env, undefined],
                  ['Uptime (31d)', `${sel.uptime.toFixed(2)}%`, undefined],
                  ['Response', ms(sel.responseMs), sel.responseMs >= 1000 ? 'var(--sys-red)' : undefined],
                ].map(([k, v, c]) => (
                  <div key={k} className="rounded-[14px] bg-[var(--tint-2)] p-3">
                    <dt className="caption text-[11px] text-muted">{k}</dt>
                    <dd className="mt-0.5 text-[17px] font-semibold tabular-nums" style={{ color: c }}>
                      {v}
                    </dd>
                  </div>
                ))}
              </motion.dl>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </Widget>
  )
}
