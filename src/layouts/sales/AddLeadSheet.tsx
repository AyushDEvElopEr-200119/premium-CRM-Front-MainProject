import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { brands } from '../../data/ceo'
import { serviceTypes, sourceNames, team, type Lead, type LeadSource } from '../../data/sales'
import { cn } from '../../components/ui'
import { spring } from '../../lib/motion'

type Draft = { name: string; brand: Lead['brand']; phone: string; email: string; source: LeadSource; service: string; assignee: string }
const empty: Draft = { name: '', brand: 'pt', phone: '', email: '', source: 'Website', service: serviceTypes[0], assignee: '' }

function validate(d: Draft) {
  const errors: Partial<Record<keyof Draft, string>> = {}
  if (!d.name.trim()) errors.name = 'Enter a name or company'
  if (!d.phone.trim() && !d.email.trim()) errors.email = 'Add a phone number or an email'
  if (d.email.trim() && !/^\S+@\S+\.\S+$/.test(d.email.trim())) errors.email = 'That email doesn’t look right'
  return errors
}

const field = 'h-10 w-full rounded-xl bg-surface-2 px-3 text-[13px] outline-none ring-1 ring-transparent focus:ring-[var(--accent)]'

/**
 * Side sheet for a new lead. Slides in from the right edge and leaves the same way;
 * the page behind dims (modal task). Validation is inline, shown once a field is touched.
 */
export default function AddLeadSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (lead: Omit<Lead, 'id'>) => void }) {
  const [d, setD] = useState<Draft>(empty)
  const [touched, setTouched] = useState<Partial<Record<keyof Draft, boolean>>>({})
  const first = useRef<HTMLInputElement>(null)
  const errors = validate(d)

  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => first.current?.focus(), 60)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))
  const show = (k: keyof Draft) => touched[k] && errors[k]

  function submit(e: FormEvent) {
    e.preventDefault()
    setTouched({ name: true, email: true, phone: true })
    if (Object.keys(errors).length) return
    const now = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    onAdd({
      date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`,
      name: d.name.trim(),
      brand: d.brand,
      phone: d.phone.trim(),
      email: d.email.trim(),
      source: d.source,
      service: d.service,
      status: 'New',
      assignee: d.assignee || null,
      nextAction: d.assignee ? 'First contact' : 'Assign owner',
      nextWhen: 'Today',
    })
    onClose()
  }

  // Rendered on <body> so a glass parent can't trap the fixed sheet inside its own box
  return createPortal(
    // reset the form once the sheet has fully left, so it never visibly clears mid-exit
    <AnimatePresence
      onExitComplete={() => {
        setD(empty)
        setTouched({})
      }}
    >
      {open && (
        <>
          <motion.div
            key="scrim"
            className="fixed inset-0 z-40 bg-black/35"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.form
            key="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-lead-title"
            onSubmit={submit}
            className="card fixed inset-y-2 right-2 z-50 flex w-[min(420px,calc(100vw-16px))] flex-col overflow-y-auto p-5"
            initial={{ x: '110%' }}
            animate={{ x: 0 }}
            exit={{ x: '110%' }}
            transition={spring}
          >
            <div className="flex items-center justify-between">
              <h2 id="add-lead-title" className="text-[18px] font-semibold tracking-tight">
                Add lead
              </h2>
              <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-full bg-surface-2">
                <X size={16} />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-4 text-[12.5px]">
              <label className="flex flex-col gap-1.5">
                <span className="font-medium">Name or company</span>
                <input
                  ref={first}
                  className={cn(field, show('name') && 'ring-[var(--down)]')}
                  value={d.name}
                  onChange={(e) => set('name', e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                  placeholder="e.g. Sarah Khan"
                  aria-invalid={!!show('name')}
                />
                {show('name') && <span className="text-[11.5px] text-down">{errors.name}</span>}
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="font-medium">Phone</span>
                  <input className={field} value={d.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+44 7700 900123" inputMode="tel" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-medium">Email</span>
                  <input
                    className={cn(field, show('email') && 'ring-[var(--down)]')}
                    value={d.email}
                    onChange={(e) => set('email', e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                    placeholder="name@company.com"
                    inputMode="email"
                    aria-invalid={!!show('email')}
                  />
                </label>
              </div>
              {show('email') && <span className="-mt-2 text-[11.5px] text-down">{errors.email}</span>}
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="font-medium">Brand</span>
                  <select className={field} value={d.brand} onChange={(e) => set('brand', e.target.value as Lead['brand'])}>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-medium">Source</span>
                  <select className={field} value={d.source} onChange={(e) => set('source', e.target.value as LeadSource)}>
                    {sourceNames.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-medium">Service</span>
                  <select className={field} value={d.service} onChange={(e) => set('service', e.target.value)}>
                    {serviceTypes.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-medium">Assign to</span>
                  <select className={field} value={d.assignee} onChange={(e) => set('assignee', e.target.value)}>
                    <option value="">Unassigned</option>
                    {team.map((t) => (
                      <option key={t.name}>{t.name}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="mt-auto flex gap-2 pt-6">
              <button type="button" onClick={onClose} className="h-10 flex-1 rounded-full bg-surface-2 text-[13px] font-semibold">
                Cancel
              </button>
              <button type="submit" className="pill-active h-10 flex-1 rounded-full text-[13px] font-semibold">
                Add lead
              </button>
            </div>
          </motion.form>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}
