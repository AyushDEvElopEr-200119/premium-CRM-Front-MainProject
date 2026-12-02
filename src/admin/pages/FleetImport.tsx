import { createPortal } from 'react-dom'
import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Download, FileSpreadsheet, Upload } from 'lucide-react'
import { spring } from '../../lib/motion'
import { cn } from '../../components/ui'
import { FLEET_IMPORTS, columnSamples, fleetRows, guessFleetMapping, parseCsv, type FleetImportKind, type ImportIssue, type ParsedSheet } from '../fleetImport'
import { useAdmin } from '../store'
import type { Rec } from '../types'
import { Button, SelectInput, downloadCsv } from '../ui'

const STEPS = ['Upload', 'Map columns', 'Result'] as const

type Outcome = { added: Rec[]; failed: { name: string; reason: string }[]; skipped: ImportIssue[] }

/** Sample file, column mapping, then upload. Used by every fleet list. */
export function FleetImport({ kind, open, onClose }: { kind: FleetImportKind; open: boolean; onClose: () => void }) {
  const { data, actions, session } = useAdmin()
  const spec = FLEET_IMPORTS[kind]
  const fileRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState(0)
  const [fileName, setFileName] = useState('')
  const [sheet, setSheet] = useState<ParsedSheet | null>(null)
  const [mapping, setMapping] = useState<string[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const ready = spec.required.every((field) => mapping.includes(field))

  function close() {
    if (busy) return
    setStep(0)
    setFileName('')
    setSheet(null)
    setMapping([])
    setError('')
    setOutcome(null)
    onClose()
  }

  async function readFile(file: File) {
    setError('')
    if (!/\.csv$/i.test(file.name) && file.type && !file.type.includes('csv') && file.type !== 'text/plain') {
      setError('Upload a CSV file. In Excel, use Save as CSV.')
      return
    }
    const text = await file.text()
    const parsed = parseCsv(text)
    if (!parsed || !parsed.rows.length) {
      setSheet(null)
      setError(parsed ? 'That file has headers but no rows.' : 'That file has no columns to map.')
      return
    }
    if (parsed.rows.length > 500) {
      setError('Import up to 500 rows at a time.')
      return
    }
    setFileName(file.name)
    setSheet(parsed)
    setMapping(guessFleetMapping(kind, parsed.headers))
  }

  async function insert() {
    if (!sheet) return
    if (!ready) {
      const missing = spec.fields.filter((field) => spec.required.includes(field.id) && !mapping.includes(field.id)).map((field) => field.label)
      setError(`Map ${missing.join(', ')} before importing.`)
      return
    }
    const built = fleetRows(kind, sheet, mapping, {
      signedIn: !!session?.apiId,
      classes: data.classes,
      operators: data.records.operators ?? [],
      makes: data.records.makes ?? [],
      prices: data.records.fleetPrices ?? [],
      events: data.records.events ?? [],
      vehicles: data.vehicles,
    })
    if (!built.ready.length && built.issues.length) {
      setOutcome({ added: [], failed: [], skipped: built.issues })
      setStep(2)
      return
    }
    setBusy(true)
    setError('')
    try {
      const saved = await actions.importFleet(kind, built.ready)
      setOutcome({ ...saved, skipped: built.issues })
      setStep(2)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The import could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const skipped = outcome ? outcome.skipped.concat(outcome.failed.map((item) => ({ row: 0, name: item.name, reason: item.reason }))) : []

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] grid place-items-center p-4">
          <motion.div className="absolute inset-0 bg-[var(--scrim)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={spec.title}
            className="relative flex max-h-[min(720px,calc(100vh-32px))] w-full max-w-[760px] flex-col overflow-hidden rounded-[22px] bg-[var(--raised)] text-ink shadow-[var(--raised-shadow)]"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ ...spring, duration: 0.28 }}
          >
            <div className="flex items-center gap-3 px-6 pt-5">
              {STEPS.map((label, index) => {
                const done = index < step
                const on = index === step
                return (
                  <div key={label} className="flex min-w-0 flex-1 items-center gap-3">
                    <div className={cn('grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold', on || done ? 'bg-[var(--sys-blue)] text-white' : 'bg-[var(--tint-2)] text-muted')}>
                      {done ? <Check size={15} /> : index + 1}
                    </div>
                    <span className={cn('truncate text-[13.5px] font-semibold', on || done ? 'text-ink' : 'text-muted')}>{label}</span>
                    {index < STEPS.length - 1 && <span className="h-px min-w-4 flex-1 bg-[var(--hair)]" />}
                  </div>
                )
              })}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {step === 0 && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-[16px] font-semibold">Upload a spreadsheet</h2>
                      <p className="mt-1 text-[13px] text-muted">Download the sample, fill it in, then upload the CSV.</p>
                    </div>
                    <Button variant="plain" onClick={() => downloadCsv(spec.file, spec.sample)}>
                      <Download size={15} /> Sample CSV
                    </Button>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault()
                      const file = event.dataTransfer.files[0]
                      if (file) void readFile(file)
                    }}
                    className="grid min-h-40 place-items-center rounded-[16px] bg-[var(--tint-1)] px-6 py-8 text-center ring-1 ring-dashed ring-[var(--hair)] hover:bg-[var(--tint-2)]"
                  >
                    <span>
                      <Upload size={22} className="mx-auto text-[var(--sys-blue)]" />
                      <span className="mt-2 block text-[14px] font-semibold">Drop a CSV here, or browse</span>
                      <span className="mt-1 block text-[12.5px] text-muted">{spec.hint}</span>
                    </span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      event.target.value = ''
                      if (file) void readFile(file)
                    }}
                  />
                  {sheet && (
                    <p className="flex items-center gap-2 text-[13px]">
                      <FileSpreadsheet size={15} className="text-[var(--sys-blue)]" />
                      <span className="font-semibold">{fileName}</span>
                      <span className="text-muted">{sheet.rows.length === 1 ? '1 row' : `${sheet.rows.length} rows`}</span>
                    </p>
                  )}
                </div>
              )}

              {step === 1 && sheet && (
                <div>
                  <h2 className="text-[16px] font-semibold">Map your columns</h2>
                  <p className="mt-1 text-[13px] text-muted">
                    {sheet.rows.length === 1 ? '1 row detected.' : `${sheet.rows.length} rows detected.`} Required: {spec.fields.filter((field) => spec.required.includes(field.id)).map((field) => field.label).join(', ')}.
                  </p>
                  <div className="mt-4 overflow-hidden rounded-[14px] ring-1 ring-[var(--hair)]">
                    <table className="w-full text-left text-[13px]">
                      <thead className="bg-[var(--tint-1)] text-[11px] font-semibold uppercase tracking-[0.04em] text-muted">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">CSV column</th>
                          <th className="px-3 py-2.5 font-semibold">Sample</th>
                          <th className="w-[220px] px-3 py-2.5 font-semibold">Field</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sheet.headers.map((header, index) => (
                          <tr key={`${header}-${index}`} className="border-t border-[var(--hair)]">
                            <td className="px-3 py-2.5 font-medium">{header || `Column ${index + 1}`}</td>
                            <td className="max-w-[240px] truncate px-3 py-2.5 text-muted">{columnSamples(sheet.rows, index) || '—'}</td>
                            <td className="px-3 py-2">
                              <SelectInput aria-label={`Field for ${header || `column ${index + 1}`}`} value={mapping[index] ?? ''} onChange={(event) => setMapping((current) => current.map((field, at) => (at === index ? event.target.value : field === event.target.value ? '' : field)))}>
                                <option value="">Don’t import</option>
                                {spec.fields.map((field) => (
                                  <option key={field.id} value={field.id}>{field.label}</option>
                                ))}
                              </SelectInput>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {step === 2 && outcome && (
                <div>
                  <h2 className="text-[16px] font-semibold">
                    {outcome.added.length === 1 ? `1 ${spec.noun} added` : `${outcome.added.length} ${spec.noun}s added`}
                    {skipped.length > 0 ? `, ${skipped.length} skipped` : ''}
                  </h2>
                  <p className="mt-1 text-[13px] text-muted">Imported rows are on this list now.</p>
                  {outcome.added.length > 0 && (
                    <ul className="mt-4 flex flex-col gap-1.5">
                      {outcome.added.map((row, index) => (
                        <li key={`${row.name}-${index}`} className="rounded-[12px] bg-[var(--tint-1)] px-3 py-2 text-[13px] font-semibold">{String(row.name ?? '')}</li>
                      ))}
                    </ul>
                  )}
                  {skipped.length > 0 && (
                    <ul className="mt-4 flex flex-col gap-1.5">
                      {skipped.map((item, index) => (
                        <li key={`${item.name}-${item.reason}-${index}`} className="rounded-[12px] bg-[color-mix(in_srgb,var(--sys-orange)_10%,transparent)] px-3 py-2 text-[13px]">
                          <span className="font-semibold">{item.name}</span>
                          <span className="text-muted">{item.row ? ` · row ${item.row}` : ''} · {item.reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {error && <p className="mt-3 text-[13px] text-[var(--sys-red)]">{error}</p>}
            </div>

            <footer className="flex items-center gap-2 border-t border-[var(--hair)] px-6 py-4">
              <Button variant="plain" onClick={step === 0 || step === 2 ? close : () => { setError(''); setStep(0) }} disabled={busy}>
                {step === 0 || step === 2 ? 'Close' : 'Back'}
              </Button>
              {step === 0 && (
                <Button className="ml-auto" disabled={!sheet} onClick={() => { setError(''); setStep(1) }}>
                  Continue
                </Button>
              )}
              {step === 1 && (
                <Button className="ml-auto" disabled={busy || !ready} onClick={() => void insert()}>
                  {busy ? 'Importing…' : 'Import'}
                </Button>
              )}
              {step === 2 && (
                <Button className="ml-auto" onClick={close}>Done</Button>
              )}
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
