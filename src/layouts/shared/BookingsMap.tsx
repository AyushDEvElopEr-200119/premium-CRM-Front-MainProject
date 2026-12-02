import { useMemo, useState } from 'react'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import countries110 from 'world-atlas/countries-110m.json'
import { mapPins, num } from '../../data/ceo'
import { Card, CardHeader, Select, cn } from '../../components/ui'

const W = 460
const H = 250
const REVENUE_PER_BOOKING = 291

/** Where a pin's label sits so neighbouring pins never cover it. */
function labelPos(side: 'left' | 'right' | 'below' | undefined) {
  if (side === 'left') return { x: -14, y1: -22, y2: -8, anchor: 'end' as const }
  if (side === 'below') return { x: 0, y1: 12, y2: 26, anchor: 'middle' as const }
  return { x: 14, y1: -22, y2: -8, anchor: 'start' as const }
}

/**
 * World map with region pins. With `showRegions`, a summary strip under the map lists
 * every region; hovering either the strip or a pin highlights the pair.
 */
export default function BookingsMap({ showRegions = false }: { showRegions?: boolean }) {
  const [metric, setMetric] = useState('bookings')
  const [hover, setHover] = useState<string | null>(null)

  const { landPath, pins } = useMemo(() => {
    const topo = countries110 as unknown as Topology<{ countries: GeometryCollection }>
    const all = feature(topo, topo.objects.countries)
    // Drop Antarctica so the inhabited continents get the space.
    const land = { ...all, features: all.features.filter((f) => f.id !== '010') }
    const projection = geoNaturalEarth1().fitExtent(
      [
        [0, 24],
        [W, H],
      ],
      land,
    )
    const path = geoPath(projection)
    return {
      landPath: path(land) ?? '',
      pins: mapPins.map((p) => ({ ...p, xy: projection(p.coords) ?? [0, 0] })),
    }
  }, [])

  const total = mapPins.reduce((s, p) => s + p.value, 0)
  const fmt = (v: number) => (metric === 'revenue' ? `£${Math.round((v * REVENUE_PER_BOOKING) / 1000)}K` : num(v))

  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Global Bookings Map"
        right={
          <Select value={metric} onChange={(e) => setMetric(e.target.value)} aria-label="Map metric">
            <option value="bookings">Bookings</option>
            <option value="revenue">Revenue</option>
          </Select>
        }
      />
      <div className="relative mt-2 flex min-h-[200px] flex-1 items-center">
        {/* capped width keeps pin labels at a readable size on wide cards */}
        <svg viewBox={`0 0 ${W} ${H}`} className={cn('mx-auto h-full w-full max-w-[560px]', !showRegions && 'max-h-[300px]')}>
          <path d={landPath} style={{ fill: 'var(--map-land)' }} stroke="var(--surface)" strokeWidth={0.4} />
          {pins.map((p) => {
            const [x, y] = p.xy
            const isHover = hover === p.label
            const dim = hover !== null && !isHover
            const l = labelPos(p.side)
            return (
              <g
                key={p.label}
                transform={`translate(${x},${y})`}
                onMouseEnter={() => setHover(p.label)}
                onMouseLeave={() => setHover(null)}
                className="cursor-pointer transition-opacity duration-200"
                opacity={dim ? 0.35 : 1}
              >
                <circle r={isHover ? 22 : 16} style={{ fill: p.color, opacity: 0.18 }} className="transition-all" />
                <path
                  d="M0 0 C -9 -12 -11 -16 -11 -21 A 11 11 0 1 1 11 -21 C 11 -16 9 -12 0 0 Z"
                  style={{ fill: p.color }}
                  transform={isHover ? 'scale(1.15)' : undefined}
                />
                <circle cy={-21} r={4.5} fill="white" />
                <text x={l.x} y={l.y1} textAnchor={l.anchor} className="fill-[var(--muted)] text-[10px]">
                  {p.label}
                </text>
                <text x={l.x} y={l.y2} textAnchor={l.anchor} className="fill-[var(--ink)] text-[13px] font-semibold">
                  {fmt(p.value)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      {showRegions && (
        <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line pt-3">
          {[...mapPins]
            .sort((a, b) => b.value - a.value)
            .map((p) => (
              <li
                key={p.label}
                onMouseEnter={() => setHover(p.label)}
                onMouseLeave={() => setHover(null)}
                className={cn(
                  'flex cursor-default items-center gap-2 rounded-xl px-2 py-1.5 transition-colors',
                  hover === p.label ? 'bg-surface-2' : hover && 'opacity-50',
                )}
              >
                <span className="size-2 shrink-0 rounded-full" style={{ background: p.color }} />
                <span className="min-w-0 flex-1 truncate text-[11.5px] text-muted">{p.label}</span>
                <span className="text-[12px] font-semibold tabular-nums">{fmt(p.value)}</span>
                <span className="w-8 text-right text-[10.5px] tabular-nums text-muted">{Math.round((p.value / total) * 100)}%</span>
              </li>
            ))}
        </ul>
      )}
    </Card>
  )
}
