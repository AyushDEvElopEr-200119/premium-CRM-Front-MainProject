import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { animate, motion, useMotionValue, type PanInfo } from 'framer-motion'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { brands, money, num, type BrandId } from '../../data/ceo'
import { IconButton, Trend, cn } from '../../components/ui'
import { nearest, project, spring } from '../../lib/motion'
import BrandLogo from '../shared/BrandLogo'
import Widget from './Widget'

const GAP = 16

/**
 * Draggable brand cards. 1:1 tracking with rubber-banding at the ends; on release the
 * momentum is projected to pick a snap point and the release velocity is handed to the
 * spring (slight bounce only because a flick preceded it). Interruptible at any time.
 */
export default function BrandCarousel({ brand, onBrand }: { brand: BrandId; onBrand: (b: BrandId) => void }) {
  const viewport = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const [cardW, setCardW] = useState(360)
  const [bounds, setBounds] = useState({ min: 0 })
  const [index, setIndex] = useState(0)
  const dragged = useRef(false)

  useLayoutEffect(() => {
    const el = viewport.current
    if (!el) return
    const measure = () => {
      const vw = el.clientWidth
      const w = Math.min(420, Math.max(260, vw < 700 ? vw * 0.82 : (vw - GAP * 2) / 3))
      setCardW(w)
      setBounds({ min: Math.min(0, vw - (w * brands.length + GAP * (brands.length - 1))) })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const snaps = brands.map((_, i) => Math.max(-i * (cardW + GAP), bounds.min))

  const goTo = (i: number, velocity = 0) => {
    const clamped = Math.max(0, Math.min(brands.length - 1, i))
    setIndex(clamped)
    animate(x, snaps[clamped], { ...spring, bounce: velocity ? 0.2 : 0, velocity })
  }

  // Selecting a brand elsewhere (toolbar) brings its card into view.
  useEffect(() => {
    const i = brands.findIndex((b) => b.id === brand)
    if (i >= 0) goTo(i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brand, cardW])

  function onDragEnd(_: unknown, info: PanInfo) {
    const target = nearest(snaps, x.get() + project(info.velocity.x))
    goTo(snaps.indexOf(target), info.velocity.x)
    setTimeout(() => (dragged.current = false), 0)
  }

  const scrollable = bounds.min < 0

  return (
    <Widget
      title="Brand Performance"
      caption="Drag or flick to browse · tap a card to focus the dashboard"
      right={
        scrollable && (
          <>
            <IconButton className="bg-[var(--tint-2)] disabled:opacity-30" aria-label="Previous brand" disabled={index === 0} onClick={() => goTo(index - 1)}>
              <ChevronLeft size={16} />
            </IconButton>
            <IconButton
              className="bg-[var(--tint-2)] disabled:opacity-30"
              aria-label="Next brand"
              disabled={snaps[index] === bounds.min}
              onClick={() => goTo(index + 1)}
            >
              <ChevronRight size={16} />
            </IconButton>
          </>
        )
      }
    >
      <div ref={viewport} className="-mx-1 overflow-hidden px-1">
        <motion.div
          className={cn('flex touch-pan-y', scrollable && 'cursor-grab active:cursor-grabbing')}
          style={{ x, gap: GAP }}
          drag={scrollable ? 'x' : false}
          dragConstraints={{ left: bounds.min, right: 0 }}
          dragElastic={0.18}
          dragMomentum={false}
          onDragStart={() => (dragged.current = true)}
          onDragEnd={onDragEnd}
        >
          {brands.map((b) => {
            const selected = brand === b.id
            return (
              <article
                key={b.id}
                className="relative h-[300px] shrink-0 overflow-hidden rounded-[22px] bg-[#1c1c1e]"
                style={{ width: cardW, boxShadow: selected ? `0 0 0 2px ${b.color}` : undefined }}
              >
                <img src={b.image} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/10 to-black/85" />
                <div className="relative flex h-full flex-col p-4">
                  <div className="flex items-center gap-2.5">
                    <BrandLogo id={b.id} size={34} />
                    <div className="min-w-0 text-white">
                      <p className="truncate text-[14px] font-semibold tracking-[-0.01em]">{b.site}</p>
                      <p className="caption text-[11.5px] font-medium text-white/75">{b.tagline}</p>
                    </div>
                  </div>
                  <div className="mt-auto grid grid-cols-[1.3fr_1fr_1fr] gap-2 text-white">
                    {[
                      { l: 'Revenue', v: money(b.revenue), t: b.trend.revenue },
                      { l: 'Bookings', v: num(b.bookings), t: b.trend.bookings },
                      { l: 'Customers', v: num(b.customers), t: b.trend.customers },
                    ].map((s) => (
                      <div key={s.l} className="min-w-0">
                        <p className="caption text-[11px] font-medium text-white/70">{s.l}</p>
                        <p className="truncate text-[16px] font-semibold tabular-nums tracking-[-0.01em]">{s.v}</p>
                        <Trend value={s.t} className="text-[11px]" />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => !dragged.current && onBrand(selected ? 'all' : b.id)}
                    className="mt-3 flex h-9 items-center justify-center gap-1.5 rounded-full bg-white/20 text-[12.5px] font-semibold text-white backdrop-blur-md hover:bg-white/30"
                  >
                    {selected ? 'Show all brands' : 'Focus on this brand'} <ArrowRight size={14} />
                  </button>
                </div>
              </article>
            )
          })}
        </motion.div>
      </div>
      {scrollable && (
        <div className="mt-3 flex justify-center gap-1.5" role="tablist" aria-label="Brand cards">
          {brands.map((b, i) => (
            <button
              key={b.id}
              type="button"
              role="tab"
              aria-selected={index === i}
              aria-label={b.name}
              onClick={() => goTo(i)}
              className={cn('h-1.5 rounded-full transition-all duration-300', index === i ? 'w-5 bg-ink' : 'w-1.5 bg-[var(--tint-line)]')}
            />
          ))}
        </div>
      )}
    </Widget>
  )
}
