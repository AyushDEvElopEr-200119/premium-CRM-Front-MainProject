import { useId, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { spring, springSnappy } from '../../lib/motion'

/** Smooth-ish line path through points (Catmull-Rom → cubic Bézier). */
export function smoothPath(points: [number, number][]) {
  if (points.length < 2) return ''
  let d = `M${points[0][0]},${points[0][1]}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`
  }
  return d
}

export function Sparkline({ data, color, height = 44 }: { data: number[]; color: string; height?: number }) {
  const id = useId()
  const w = 200
  const h = height
  const min = Math.min(...data)
  const max = Math.max(...data)
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 4 - ((v - min) / (max - min || 1)) * (h - 10)] as [number, number])
  const line = smoothPath(pts)
  const last = pts[pts.length - 1]

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full overflow-visible" style={{ height }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: color, stopOpacity: 0.28 }} />
          <stop offset="100%" style={{ stopColor: color, stopOpacity: 0 }} />
        </linearGradient>
        {/* Draw-in via a growing clip — pathLength dashes break under non-scaling-stroke */}
        <clipPath id={`${id}-clip`}>
          <motion.rect x={-4} y={-10} height={h + 20} initial={{ width: 0 }} animate={{ width: w + 8 }} transition={{ ...spring, duration: 0.9 }} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
        <path d={line} fill="none" style={{ stroke: color }} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
        <circle cx={last[0]} cy={last[1]} r={3} style={{ fill: color }} vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  )
}

export type DonutSegment = { label: string; value: number; color: string }

export function Donut({
  segments,
  size = 180,
  thickness = 26,
  gap = 2,
  active,
  onHover,
  children,
}: {
  segments: DonutSegment[]
  size?: number
  thickness?: number
  gap?: number
  active?: number | null
  onHover?: (index: number | null) => void
  children?: ReactNode
}) {
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  const total = segments.reduce((s, x) => s + x.value, 0)
  const lengths = segments.map((seg) => (seg.value / total) * c)
  const offsets = lengths.map((_, i) => lengths.slice(0, i).reduce((s, l) => s + l, 0))

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90">
        {segments.map((seg, i) => {
          const dash = Math.max(lengths[i] - gap, 0.1)
          return (
            <motion.circle
              key={seg.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              style={{ stroke: seg.color, cursor: onHover ? 'pointer' : undefined }}
              strokeWidth={active === i ? thickness + 6 : thickness}
              strokeDasharray={`${dash} ${c - dash}`}
              strokeDashoffset={-offsets[i]}
              initial={{ opacity: 0 }}
              animate={{ opacity: active == null || active === i ? 1 : 0.35 }}
              transition={{ ...springSnappy, delay: active == null ? i * 0.08 : 0 }}
              onMouseEnter={() => onHover?.(i)}
              onMouseLeave={() => onHover?.(null)}
            />
          )
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}
