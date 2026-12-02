import { useState } from 'react'
import { motion } from 'framer-motion'
import { num, type BrandId } from '../../data/ceo'
import { leadSources, stageCount } from '../../data/sales'
import { spring } from '../../lib/motion'
import { Icon } from '../shared/icons'
import Widget from './Widget'

// Distinct iOS system colors so neighbouring tiles never share a hue.
const tileColor: Record<string, string> = {
  Website: '#0a84ff',
  WhatsApp: '#30d158',
  Email: '#bf5af2',
  'Phone / IVR': '#ff9f0a',
  'Meta Ads': '#5e5ce6',
  'Travel Agents': '#64d2ff',
  Corporate: '#ff375f',
}

type Item = { label: string; pct: number; icon: string }
type Rect = { x: number; y: number; w: number; h: number }

/** Binary-split treemap: halve the items by weight and cut the rect along its longer side. */
function layout(items: Item[], r: Rect): (Item & Rect)[] {
  if (items.length === 1) return [{ ...items[0], ...r }]
  const total = items.reduce((s, i) => s + i.pct, 0)
  let acc = 0
  let split = 1
  for (let i = 0; i < items.length - 1; i++) {
    acc += items[i].pct
    split = i + 1
    if (acc >= total / 2) break
  }
  const a = items.slice(0, split)
  const b = items.slice(split)
  const fa = a.reduce((s, i) => s + i.pct, 0) / total
  return r.w >= r.h
    ? [...layout(a, { ...r, w: r.w * fa }), ...layout(b, { ...r, x: r.x + r.w * fa, w: r.w * (1 - fa) })]
    : [...layout(a, { ...r, h: r.h * fa }), ...layout(b, { ...r, y: r.y + r.h * fa, h: r.h * (1 - fa) })]
}

/** Lead sources as a treemap — area is share of leads. Hover a tile to read its count. */
export default function SourcesTreemap({ brand }: { brand: BrandId }) {
  const [focus, setFocus] = useState<string | null>(null)
  const leads = stageCount('new', brand)
  const tiles = layout(leadSources, { x: 0, y: 0, w: 100, h: 100 })

  return (
    <Widget title="Lead Sources" caption="Where this month’s leads came from">
      <div className="relative min-h-[300px] flex-1">
        {tiles.map((t, i) => {
          const color = tileColor[t.label]
          const area = t.w * t.h
          const big = area > 900
          const small = area < 600 // icon + % only
          const tiny = area < 250 // % only, centred
          return (
            <motion.div
              key={t.label}
              className="absolute p-[3px]"
              style={{ left: `${t.x}%`, top: `${t.y}%`, width: `${t.w}%`, height: `${t.h}%` }}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: focus && focus !== t.label ? 0.45 : 1, scale: 1 }}
              transition={{ ...spring, delay: i * 0.04 }}
              onPointerEnter={() => setFocus(t.label)}
              onPointerLeave={() => setFocus(null)}
            >
              <div
                className={`relative flex size-full flex-col justify-between overflow-hidden rounded-[14px] text-white ${tiny ? 'p-1' : 'p-2.5'}`}
                style={{ background: `linear-gradient(140deg, ${color}, color-mix(in srgb, ${color} 55%, #000))` }}
                title={`${t.label}: ${t.pct}% · ${num((leads * t.pct) / 100)} leads`}
              >
                <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/30" />
                {!tiny && (
                  <span className="flex items-center gap-1.5 text-[12px] font-semibold">
                    <Icon name={t.icon} size={14} />
                    {!small && <span className="truncate">{t.label}</span>}
                  </span>
                )}
                <div className={tiny ? 'm-auto text-center' : ''}>
                  <p className={big ? 'display text-[30px] font-bold' : tiny ? 'text-[12px] font-bold leading-none' : 'text-[15px] font-bold'}>{t.pct}%</p>
                  {!small && (
                    <p className="text-[11px] font-medium text-white/80 tabular-nums">
                      {focus === t.label || big ? `${num((leads * t.pct) / 100)} leads` : ''}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          )
        })}
      </div>
      {/* the two smallest tiles only show a %, so name them here too */}
      <p className="caption mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-muted">
        {leadSources.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5">
            <span className="size-2 rounded-[3px]" style={{ background: tileColor[s.label] }} />
            {s.label}
          </span>
        ))}
      </p>
    </Widget>
  )
}
