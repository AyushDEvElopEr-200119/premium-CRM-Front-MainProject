import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'framer-motion'
import { LocateFixed, MessageCircle, Minus, Navigation, Phone, Plane, Plus, X } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { useAdmin } from '../store'
import { Chip, Initials, SearchBox, Tabs, fmtTime } from '../ui'
import { cn } from '../../components/ui'

type Filter = 'all' | 'job' | 'free'
type State = 'Available' | 'On the way' | 'In progress' | 'Offline'

// Rough London on a 1000×620 canvas, for orientation
const W = 1000
const H = 620
const districts: [string, number, number][] = [
  ['WEMBLEY', 360, 170],
  ['KING’S CROSS', 540, 214],
  ['THE CITY', 604, 282],
  ['WESTMINSTER', 506, 316],
  ['CANARY WHARF', 704, 312],
  ['WIMBLEDON', 430, 488],
  ['RICHMOND', 292, 420],
  ['STRATFORD', 728, 236],
]
const airports: [string, number, number][] = [
  ['Heathrow', 128, 372],
  ['London City', 800, 352],
]
const parks: [number, number, number, number, number][] = [
  [470, 286, 30, 16, -8], // Hyde Park
  [512, 236, 20, 15, 0], // Regent's Park
  [508, 162, 30, 20, 10], // Hampstead Heath
  [304, 468, 40, 30, 15], // Richmond Park
  [736, 388, 18, 13, 0], // Greenwich Park
  [432, 520, 26, 16, -10], // Wimbledon Common
]
// A-roads radiating from the centre to the M25
const roads = [
  'M540 300 L 360 120 L 250 70',
  'M540 300 L 560 110 L 570 40',
  'M540 300 L 760 160 L 880 110',
  'M540 300 L 820 300 L 960 300',
  'M540 300 L 700 470 L 790 570',
  'M540 300 L 470 480 L 430 590',
  'M540 300 L 300 380 L 60 400',
  'M540 300 L 250 250 L 50 230',
]
const thames = 'M-700 470 C -400 430, -200 460, 20 430 C 160 370, 280 430, 400 372 S 530 300, 600 326 S 690 386, 760 330 S 880 292, 990 336 S 1300 380, 1700 350'

const hash = (n: number) => {
  const x = Math.sin(n * 9301 + 49297) * 233280
  return x - Math.floor(x)
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
// soft edge: the further past the bound, the less the map follows
const rubber = (over: number, dim = 160, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over))
// where a flick would come to rest (Apple's deceleration projection)
const project = (v: number, rate = 0.995) => ((v / 1000) * rate) / (1 - rate)

const tone: Record<State, string> = { Available: 'var(--sys-green)', 'On the way': 'var(--sys-orange)', 'In progress': 'var(--sys-blue)', Offline: 'var(--sys-gray)' }
const states = Object.keys(tone) as State[]
const floating = 'map-float rounded-[14px]'

/** Driver Live Locations: last reported positions on a live map, refreshed every few seconds. */
export default function LiveMapPage() {
  const { data } = useAdmin()
  const reduce = useReducedMotion()
  const [tick, setTick] = useState(0)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<number | null>(null)
  const [zoom, setZoom] = useState(1)
  const [fit, setFit] = useState(1)
  const home = useRef(1)

  const svg = useRef<SVGSVGElement>(null)
  const cam = useRef<SVGGElement>(null)
  const cx = useMotionValue(W / 2)
  const cy = useMotionValue(H / 2)
  const k = useMotionValue(1)
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; unit: number; moved: boolean; hist: [number, number, number][] } | null>(null)

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 4000)
    return () => clearInterval(t)
  }, [])

  // the camera writes straight to the SVG, so tracking stays 1:1 with the pointer
  useEffect(() => {
    const paint = () => {
      const s = k.get()
      cam.current?.setAttribute('transform', `translate(${W / 2 - cx.get() * s} ${H / 2 - cy.get() * s}) scale(${s})`)
      svg.current?.style.setProperty('--k', String(1 / s))
    }
    paint()
    const offs = [cx, cy, k].map((m) => m.on('change', paint))
    const offZoom = k.on('change', (s) => setZoom(Math.round(s * 100) / 100))
    return () => [...offs, offZoom].forEach((f) => f())
  }, [cx, cy, k])

  // the map is drawn with "slice", so a narrow screen sees less than the whole canvas
  const bounds = (x: number, y: number, s: number): [number, number] => {
    const r = svg.current?.getBoundingClientRect()
    const per = r ? Math.max(r.width / W, r.height / H) : 1
    const hw = r ? r.width / per / s / 2 : W / 2 / s
    const hh = r ? r.height / per / s / 2 : H / 2 / s
    return [hw * 2 >= W ? W / 2 : clamp(x, hw, W - hw), hh * 2 >= H ? H / 2 : clamp(y, hh, H - hh)]
  }
  // the zoom at which the whole of London fits the panel
  const fitZoom = () => {
    const r = svg.current?.getBoundingClientRect()
    if (!r?.width) return 1
    const per = Math.max(r.width / W, r.height / H)
    return Math.min(1, r.width / per / W, r.height / per / H)
  }
  const fly = (x: number, y: number, s: number, vel: [number, number] = [0, 0]) => {
    const ks = clamp(s, fitZoom(), 4)
    const [tx, ty] = bounds(x, y, ks)
    const t = reduce ? { duration: 0 } : { type: 'spring' as const, bounce: 0, duration: 0.55 }
    animate(k, ks, t)
    animate(cx, tx, { ...t, velocity: vel[0] })
    animate(cy, ty, { ...t, velocity: vel[1] })
  }

  // trackpad pinch zooms the map instead of the page
  useEffect(() => {
    const el = svg.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const s = clamp(k.get() * Math.exp(-e.deltaY * 0.01), fitZoom(), 4)
      const [x, y] = bounds(cx.get(), cy.get(), s)
      k.set(s)
      cx.set(x)
      cy.set(y)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  // start zoomed out to the whole map, and stay fitted as the panel resizes
  useEffect(() => {
    const el = svg.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const f = fitZoom()
      const was = home.current
      // phones start closer in, still showing Heathrow to London City
      home.current = el.clientWidth < 640 ? Math.min(1, f * 1.3) : f
      if (Math.abs(k.get() - was) < 0.01 || k.get() < f) {
        k.set(home.current)
        cx.set(W / 2)
        cy.set(H / 2)
      }
      setFit(f)
    })
    ro.observe(el)
    return () => ro.disconnect()
  })

  function down(e: RPointerEvent<SVGSVGElement>) {
    if (e.button !== 0) return
    const r = e.currentTarget.getBoundingClientRect()
    cx.stop()
    cy.stop()
    drag.current = { x: e.clientX, y: e.clientY, cx: cx.get(), cy: cy.get(), unit: 1 / Math.max(r.width / W, r.height / H), moved: false, hist: [[e.clientX, e.clientY, e.timeStamp]] }
  }
  function move(e: RPointerEvent<SVGSVGElement>) {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 5) return
      d.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    const s = k.get()
    const rx = d.cx - (dx * d.unit) / s
    const ry = d.cy - (dy * d.unit) / s
    const [bx, by] = bounds(rx, ry, s)
    cx.set(bx + rubber(rx - bx))
    cy.set(by + rubber(ry - by))
    d.hist = [...d.hist.filter((h) => e.timeStamp - h[2] < 100), [e.clientX, e.clientY, e.timeStamp]]
  }
  function up() {
    const d = drag.current
    if (!d?.moved) return
    const [a, b] = [d.hist[0], d.hist[d.hist.length - 1]]
    const dt = Math.max(b[2] - a[2], 1) / 1000
    const s = k.get()
    const vx = (-(b[0] - a[0]) / dt) * (d.unit / s)
    const vy = (-(b[1] - a[1]) / dt) * (d.unit / s)
    fly(cx.get() + project(vx), cy.get() + project(vy), s, [vx, vy])
    // let the click that ends a drag fall through without selecting anything
    setTimeout(() => (drag.current = null))
  }

  const now = Date.now()
  const drivers = data.drivers
    .filter((d) => d.status !== 'Suspended')
    .map((d) => {
      const job = data.bookings.find((b) => b.driverId === d.id && ['On the way', 'In progress'].includes(b.status))
      const next = data.bookings.filter((b) => b.driverId === d.id && ['Assigned', 'Confirmed'].includes(b.status) && new Date(b.pickupAt).getTime() > now).sort((a, b) => a.pickupAt.localeCompare(b.pickupAt))[0]
      const x = 150 + hash(d.id) * 700 + (job ? Math.sin(tick / 2 + d.id) * 14 : 0)
      const y = 130 + hash(d.id + 50) * 380 + (job ? Math.cos(tick / 2 + d.id) * 10 : 0)
      const v = data.vehicles.find((x) => x.id === d.vehicleId)
      const state: State = d.status === 'Off duty' ? 'Offline' : job ? (job.status as State) : 'Available'
      return { d, job, next, x, y, v, state }
    })
  const shown = drivers.filter((x) => filter === 'all' || (filter === 'job' ? !!x.job : x.state === 'Available'))
  const listed = shown.filter((x) => !query || `${x.d.name} ${x.v?.reg ?? ''} ${x.v?.make ?? ''} ${x.v?.model ?? ''}`.toLowerCase().includes(query.toLowerCase()))
  const groups = [
    { title: 'On a job', items: listed.filter((x) => x.job) },
    { title: 'Available', items: listed.filter((x) => x.state === 'Available') },
    { title: 'Off duty', items: listed.filter((x) => x.state === 'Offline') },
  ].filter((g) => g.items.length)
  const sel = shown.find((x) => x.d.id === picked)

  const pick = (id: number | null) => {
    setPicked(id)
    const t = shown.find((x) => x.d.id === id)
    if (t) fly(t.x, t.y, Math.max(k.get(), 2.2))
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPicked(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const count = (s: State) => drivers.filter((x) => x.state === s).length
  const mapH = 'h-[520px] xl:h-[min(72vh,680px)]'

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Reveal>
        <section className={cn('glass pt-map relative min-w-0 overflow-hidden rounded-[26px] p-0', mapH)}>
          <svg
            ref={svg}
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 block size-full cursor-grab touch-none select-none active:cursor-grabbing"
            role="img"
            aria-label="Map of London with driver positions"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          >
            <defs>
              <pattern id="map-streets" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(14)">
                <path d="M22 0H0V22" fill="none" stroke="var(--map-street)" strokeWidth="1.4" />
              </pattern>
              <clipPath id="map-urban">
                <ellipse cx="540" cy="306" rx="300" ry="196" />
              </clipPath>
              <filter id="pin-shadow" x="-50%" y="-50%" width="200%" height="200%">
                <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#000" floodOpacity="0.28" />
              </filter>
              {states.map((s) => (
                <linearGradient key={s} id={`pin-${s.replace(/\s/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={`color-mix(in srgb, ${tone[s]} 72%, #fff)`} />
                  <stop offset="1" stopColor={tone[s]} />
                </linearGradient>
              ))}
            </defs>

            <g ref={cam}>
              <rect x={-W} y={-H} width={W * 3} height={H * 3} fill="var(--map-land)" onClick={() => !drag.current && setPicked(null)} />
              <rect width={W} height={H} fill="url(#map-streets)" clipPath="url(#map-urban)" pointerEvents="none" />
              <g pointerEvents="none">
                {parks.map(([x, y, rx, ry, rot]) => (
                  <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${rot} ${x} ${y})`} fill="var(--map-park)" />
                ))}
                <path d={thames} fill="none" stroke="var(--map-water)" strokeWidth="18" strokeLinecap="round" />
                {roads.map((d) => (
                  <g key={d}>
                    <path d={d} fill="none" stroke="var(--map-road-casing)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
                    <path d={d} fill="none" stroke="var(--map-road)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                ))}
                {/* North/South Circular and the M25 */}
                <ellipse cx="530" cy="310" rx="250" ry="165" fill="none" stroke="var(--map-road-casing)" strokeWidth="7.5" />
                <ellipse cx="530" cy="310" rx="250" ry="165" fill="none" stroke="var(--map-road)" strokeWidth="5" />
                <ellipse cx="500" cy="318" rx="462" ry="282" fill="none" stroke="var(--map-motorway-casing)" strokeWidth="10" />
                <ellipse cx="500" cy="318" rx="462" ry="282" fill="none" stroke="var(--map-motorway)" strokeWidth="7" />

                {districts.map(([name, x, y]) => (
                  <text key={name} x={x} y={y} textAnchor="middle" className="map-label" style={{ fontSize: 'calc(11px * var(--k, 1))' }}>
                    {name}
                  </text>
                ))}
                {airports.map(([name, x, y]) => (
                  <g key={name} transform={`translate(${x} ${y})`}>
                    <g style={{ transform: 'scale(var(--k, 1))' }}>
                      <rect x="-10" y="-10" width="20" height="20" rx="6" fill="var(--sys-indigo)" />
                      <Plane x={-6} y={-6} width={12} height={12} color="#fff" strokeWidth={2.4} />
                      <text x="15" y="4" className="map-label" style={{ letterSpacing: 0, fontSize: 12 }}>
                        {name}
                      </text>
                    </g>
                  </g>
                ))}
              </g>

              {shown.map((x) => {
                const on = picked === x.d.id
                return (
                  <motion.g key={x.d.id} initial={false} animate={{ x: x.x, y: x.y }} transition={reduce ? { duration: 0 } : { duration: 3.6, ease: 'linear' }}>
                    <g style={{ transform: 'scale(var(--k, 1))' }}>
                      <g
                        role="button"
                        tabIndex={0}
                        aria-label={`${x.d.name}, ${x.state}`}
                        aria-pressed={on}
                        className="map-pin cursor-pointer outline-none"
                        style={{ transform: on ? 'scale(1.3)' : undefined }}
                        onClick={() => !drag.current?.moved && pick(on ? null : x.d.id)}
                        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick(on ? null : x.d.id))}
                      >
                        {x.job && <circle r="15" fill={tone[x.state]} className="map-pulse" />}
                        <circle r="16" fill="var(--map-pin-ring)" filter="url(#pin-shadow)" />
                        <circle r="13" fill={`url(#pin-${x.state.replace(/\s/g, '')})`} />
                        <text y="3.8" textAnchor="middle" fontSize="10" fontWeight={700} fill="#fff" pointerEvents="none">
                          {x.d.name
                            .split(' ')
                            .map((p) => p[0])
                            .join('')
                            .slice(0, 2)}
                        </text>
                        <g className={cn('map-pin-label', on && 'is-on')} pointerEvents="none">
                          <rect x={-(x.d.name.split(' ')[0].length * 3.4 + 9)} y="20" width={x.d.name.split(' ')[0].length * 6.8 + 18} height="18" rx="9" fill="var(--map-pin-ring)" filter="url(#pin-shadow)" />
                          <text y="32.5" textAnchor="middle" fontSize="10.5" fontWeight={600} fill="var(--ink)">
                            {x.d.name.split(' ')[0]}
                          </text>
                        </g>
                      </g>
                    </g>
                  </motion.g>
                )
              })}
            </g>
          </svg>

          {/* floating chrome, Apple Maps style */}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start gap-2">
            <div className={cn(floating, 'pointer-events-auto flex items-center gap-2.5 px-3 py-2')}>
              <span className="relative grid size-2.5 place-items-center">
                <span className="absolute size-2.5 rounded-full bg-[var(--sys-green)] motion-safe:animate-ping motion-safe:opacity-60" />
                <span className="relative size-2 rounded-full bg-[var(--sys-green)]" />
              </span>
              <span className="leading-tight">
                <span className="block text-[13px] font-semibold tracking-[-0.01em]">Live</span>
                <span className="block text-[11px] text-muted">Updated {fmtTime(new Date().toISOString())}</span>
              </span>
            </div>
            <div className={cn(floating, 'pointer-events-auto p-1')}>
              <Tabs
                id="live-filter"
                label="Driver filter"
                value={filter}
                onChange={(v) => {
                  setFilter(v)
                  setPicked(null)
                }}
                options={[
                  { value: 'all', label: `All ${drivers.length}` },
                  { value: 'job', label: `On a job ${drivers.filter((x) => x.job).length}` },
                  { value: 'free', label: `Available ${count('Available')}` },
                ]}
              />
            </div>
          </div>

          <div className="absolute right-3 top-[112px] flex flex-col gap-2 sm:top-3">
            <div className={cn(floating, 'flex flex-col overflow-hidden')}>
              <MapButton label="Zoom in" disabled={zoom >= 4} onClick={() => fly(cx.get(), cy.get(), k.get() * 1.5)}>
                <Plus size={17} />
              </MapButton>
              <span className="mx-2 h-px bg-[var(--hair)]" />
              <MapButton label="Zoom out" disabled={zoom <= fit + 0.01} onClick={() => fly(cx.get(), cy.get(), k.get() / 1.5)}>
                <Minus size={17} />
              </MapButton>
            </div>
            <div className={floating}>
              <MapButton
                label="Show all drivers"
                active={Math.abs(zoom - home.current) > 0.01}
                onClick={() => {
                  setPicked(null)
                  fly(W / 2, H / 2, home.current)
                }}
              >
                <LocateFixed size={17} />
              </MapButton>
            </div>
          </div>

          <div className={cn(floating, 'absolute bottom-3 left-3 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-[11.5px] font-medium', sel ? 'hidden' : 'flex')}>
            {states.map((s) => (
              <span key={s} className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: tone[s] }} />
                {s}
                <span className="tabular-nums text-muted">{count(s)}</span>
              </span>
            ))}
          </div>

          <AnimatePresence>
            {sel && (
              <motion.div
                key="card"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
                className="map-float absolute inset-x-3 bottom-3 rounded-[22px] p-4 sm:left-auto sm:w-[340px]"
              >
                <div className="flex items-start gap-3">
                  <Initials name={sel.d.name} size={46} color={tone[sel.state]} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-semibold tracking-[-0.015em]">{sel.d.name}</p>
                    <p className="truncate text-[12px] text-muted">{sel.v ? `${sel.v.make} ${sel.v.model} · ${sel.v.reg}` : 'No vehicle assigned'}</p>
                    <Chip color={tone[sel.state]} className="mt-1.5">
                      {sel.state}
                    </Chip>
                  </div>
                  <button type="button" aria-label="Close" onClick={() => setPicked(null)} className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--tint-2)] text-muted transition-colors hover:text-ink active:scale-95">
                    <X size={14} />
                  </button>
                </div>
                <div className="mt-3 rounded-[14px] bg-[var(--tint-1)] px-3 py-2.5 text-[12.5px]">
                  {sel.job ? (
                    <p className="flex items-center gap-2">
                      <Navigation size={13} className="shrink-0 text-[var(--sys-blue)]" />
                      <span className="min-w-0 truncate">
                        <span className="font-semibold">{sel.job.ref}</span> to {sel.job.dropoff.split(',')[0]}
                      </span>
                    </p>
                  ) : sel.next ? (
                    <p className="text-muted">
                      Next pickup <span className="font-semibold text-ink">{sel.next.ref}</span> at {fmtTime(sel.next.pickupAt)}
                    </p>
                  ) : (
                    <p className="text-muted">No upcoming jobs</p>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a href={`tel:${sel.d.phone.replace(/\s/g, '')}`} className="flex h-10 items-center justify-center gap-1.5 rounded-[12px] bg-[var(--sys-blue)] text-[13px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.2)] transition-transform active:scale-[0.97]">
                    <Phone size={14} /> Call
                  </a>
                  <a href="#/whatsapp" className="flex h-10 items-center justify-center gap-1.5 rounded-[12px] bg-[var(--tint-2)] text-[13px] font-semibold text-[var(--sys-green)] transition-transform active:scale-[0.97]">
                    <MessageCircle size={14} /> Message
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </Reveal>

      <Reveal delay={0.06} className="relative">
        <section className="glass flex min-w-0 flex-col overflow-hidden rounded-[26px] max-xl:max-h-[560px] xl:absolute xl:inset-0">
          <header className="px-5 pb-3 pt-5">
            <div className="flex items-baseline gap-2">
              <h3 className="text-[16px] font-semibold tracking-[-0.015em]">Drivers</h3>
              <span className="text-[12px] tabular-nums text-muted">{listed.length}</span>
            </div>
            <SearchBox value={query} onChange={setQuery} placeholder="Search name or reg" className="mt-3 !max-w-none" />
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            {groups.map((g) => (
              <div key={g.title} className="mb-3">
                <p className="sticky top-0 z-10 px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted bg-[var(--glass-bg)] backdrop-blur-xl">
                  {g.title} <span className="tabular-nums">· {g.items.length}</span>
                </p>
                <div className="flex flex-col gap-0.5">
                  {g.items.map((x) => {
                    const on = picked === x.d.id
                    return (
                      <button
                        key={x.d.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => pick(on ? null : x.d.id)}
                        className={cn('flex items-center gap-3 rounded-[14px] px-2.5 py-2 text-left transition-[background-color,transform] duration-150 active:scale-[0.99]', on ? 'bg-[color-mix(in_srgb,var(--sys-blue)_14%,transparent)]' : 'hover:bg-[var(--pt-row-hover,var(--tint-2))]')}
                      >
                        <span className="relative">
                          <Initials name={x.d.name} size={38} color="var(--sys-gray)" />
                          <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-[var(--raised)]" style={{ background: tone[x.state] }} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline gap-2">
                            <span className="truncate text-[13.5px] font-semibold tracking-[-0.005em]">{x.d.name}</span>
                            <span className="ml-auto shrink-0 text-[11px] font-medium" style={{ color: tone[x.state] }}>
                              {x.state}
                            </span>
                          </span>
                          <span className="block truncate text-[12px] text-muted">{x.v ? `${x.v.make} ${x.v.model} · ${x.v.reg}` : 'No vehicle'}</span>
                          {x.job ? (
                            <span className="mt-0.5 flex items-center gap-1 truncate text-[11.5px]">
                              <Navigation size={11} className="shrink-0 text-[var(--sys-blue)]" /> {x.job.ref} to {x.job.dropoff.split(',')[0]}
                            </span>
                          ) : x.next ? (
                            <span className="mt-0.5 block truncate text-[11.5px] text-muted">
                              Next {x.next.ref} at {fmtTime(x.next.pickupAt)}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
            {!groups.length && <p className="px-2 py-8 text-center text-[13px] text-muted">No drivers match.</p>}
          </div>
        </section>
      </Reveal>
    </div>
  )
}

function MapButton({ label, onClick, disabled, active, children }: { label: string; onClick: () => void; disabled?: boolean; active?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn('grid size-10 place-items-center transition-[color,transform] duration-100 active:scale-90 disabled:opacity-35', active ? 'text-[var(--sys-blue)]' : 'text-ink/80 hover:text-ink')}
    >
      {children}
    </button>
  )
}
