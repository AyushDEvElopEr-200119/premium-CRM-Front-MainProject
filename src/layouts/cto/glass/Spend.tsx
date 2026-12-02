import { useState } from 'react'
import { motion } from 'framer-motion'
import { AppWindow, Ellipsis, Plug, Server, ShieldCheck, Sparkles, type LucideIcon } from 'lucide-react'
import { money } from '../../../data/ceo'
import { costCategories, itBudget, itCosts, monthTotal, type CostKey } from '../../../data/cto'
import { SegmentedControl, cn } from '../../../components/ui'
import { AnimatedNumber } from '../../../components/motion'
import { spring, springSnappy } from '../../../lib/motion'
import Widget, { AppIcon } from '../../glass/Widget'

const catIcon: Record<CostKey, LucideIcon> = { hosting: Server, api: Plug, software: AppWindow, security: ShieldCheck, others: Ellipsis }
const longMonth: Record<string, string> = { May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October' }

function Change({ pct }: { pct: number }) {
  // spend going down is good
  return <span className={cn('text-[11.5px] font-semibold tabular-nums', pct <= 0 ? 'text-[var(--sys-green)]' : 'text-[var(--sys-red)]')}>{`${pct > 0 ? '+' : ''}${pct}%`}</span>
}

/** Wallet-style spend: month tabs drive the total, budget meter, per-category rows and one insight. */
export default function Spend() {
  const [sel, setSel] = useState(String(itCosts.length - 1))
  const i = Number(sel)
  const m = itCosts[i]
  const prev = i > 0 ? itCosts[i - 1] : null
  const total = monthTotal(i)
  const used = total / itBudget
  const pct = (a: number, b: number) => Math.round(((a - b) / b) * 100)

  // biggest absolute move vs the previous month
  const mover = prev
    ? costCategories
        .map((c) => ({ ...c, diff: m.values[c.key] - prev.values[c.key], pct: pct(m.values[c.key], prev.values[c.key]) }))
        .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0]
    : null

  return (
    <Widget title="IT Spend" caption="Hosting, APIs, software and security" className="h-full">
      <SegmentedControl
        ariaLabel="Month"
        layoutId="cto-spend-month"
        className="w-full bg-[var(--tint-2)] p-0.5"
        thumbClassName="bg-[var(--thumb)] shadow-[var(--thumb-shadow)]"
        activeTextClassName="text-ink"
        itemClassName="h-7 flex-1 justify-center px-0 text-[12px]"
        value={sel}
        onChange={setSel}
        options={itCosts.map((x, k) => ({ value: String(k), label: x.month }))}
      />

      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="caption text-[12px] font-semibold text-muted">{longMonth[m.month]} total</p>
          <AnimatedNumber value={total} format={money} className="display block text-[34px] font-bold tabular-nums" />
        </div>
        {prev && (
          <p className="caption pb-1.5 text-right text-[12px] text-muted">
            <Change pct={pct(total, monthTotal(i - 1))} />
            <span className="block">vs {longMonth[prev.month]}</span>
          </p>
        )}
      </div>

      <div className="mt-3">
        <div className="relative h-2.5 overflow-hidden rounded-full bg-[var(--tint-2)]">
          <motion.div
            className="h-full rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(used, 1) * 100}%` }}
            style={{ backgroundColor: used > 1 ? 'var(--sys-red)' : used > 0.9 ? 'var(--sys-orange)' : 'var(--sys-green)', transition: 'background-color 300ms ease-out' }}
            transition={spring}
          />
        </div>
        <p className="caption mt-1.5 flex justify-between text-[11.5px] text-muted">
          <span>
            <span className="font-semibold text-ink">{Math.round(used * 100)}%</span> of {money(itBudget)} budget
          </span>
          <span>{used <= 1 ? `${money(itBudget - total)} left` : `${money(total - itBudget)} over`}</span>
        </p>
      </div>

      <ul className="mb-4 mt-5 flex flex-1 flex-col justify-around">
        {costCategories.map((c) => {
          const Icon = catIcon[c.key]
          const v = m.values[c.key]
          const hist = itCosts.map((x) => x.values[c.key])
          const hi = Math.max(...hist)
          return (
            <li key={c.key} className="flex items-center gap-3 border-b border-[var(--hair)] py-2.5 last:border-0">
              <AppIcon color={c.color} size={30}>
                <Icon size={15} />
              </AppIcon>
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[13px] font-semibold">{c.label}</span>
                  <AnimatedNumber value={v} format={money} className="shrink-0 text-[13px] font-semibold tabular-nums" />
                </p>
                <p className="caption flex items-center justify-between gap-2 text-[11.5px] text-muted">
                  <span>{Math.round((v / total) * 100)}% of spend</span>
                  {prev && <Change pct={pct(v, prev.values[c.key])} />}
                </p>
              </div>
              <div className="flex h-8 w-[54px] shrink-0 items-end gap-[3px]" aria-hidden>
                {hist.map((h, k) => (
                  <motion.span
                    key={k}
                    className="flex-1 rounded-[2px]"
                    style={{ background: c.color }}
                    initial={{ height: 0 }}
                    animate={{ height: `${(h / hi) * 100}%`, opacity: k === i ? 1 : 0.3 }}
                    transition={springSnappy}
                  />
                ))}
              </div>
            </li>
          )
        })}
      </ul>

      {mover && prev && (
        <motion.div
          key={sel}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
          className="mt-auto flex gap-3 rounded-[16px] bg-[var(--tint-1)] p-3.5"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--sys-purple)]/20 text-[var(--sys-purple-ink)]">
            <Sparkles size={14} />
          </span>
          <p className="text-[12.5px] leading-snug text-ink/90">
            <span className="font-semibold">{mover.short}</span> {mover.diff <= 0 ? 'fell' : 'rose'} by{' '}
            <span className={cn('font-semibold', mover.diff <= 0 ? 'text-[var(--sys-green)]' : 'text-[var(--sys-red)]')}>{money(Math.abs(mover.diff))}</span> ({Math.abs(mover.pct)}%) from{' '}
            {longMonth[prev.month]}, the biggest change of any category.
          </p>
        </motion.div>
      )}
    </Widget>
  )
}
