import { createPortal } from 'react-dom'
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Download, FileSpreadsheet, Upload } from 'lucide-react'
import { spring } from '../../lib/motion'
import { cn } from '../../components/ui'
import { columnSamples, parseCsv, type ParsedSheet } from '../leadImport'
import { Button, Input, SelectInput, downloadCsv } from '../ui'
import { LANGUAGE_SAMPLE, applyLanguageMapping, guessLanguageMapping, mergeLanguageFile, type LanguageBook } from './brandConfig'

const LANG = /^[a-z]{2}(-[A-Z]{2})?$/

/** Sample file, then map each column to the phrase key or a language. */
export function LanguageImport({ open, book, onClose, onMerge }: { open: boolean; book: LanguageBook; onClose: () => void; onMerge: (book: LanguageBook, note: string) => void }) {
  const [step, setStep] = useState(0)
  const [fileName, setFileName] = useState('')
  const [sheet, setSheet] = useState<ParsedSheet | null>(null)
  const [mapping, setMapping] = useState<string[]>([])
  const [custom, setCustom] = useState<string[]>([])
  const [error, setError] = useState('')

  function close() {
    setStep(0)
    setFileName('')
    setSheet(null)
    setMapping([])
    setCustom([])
    setError('')
    onClose()
  }

  function resolved(index: number) {
    return mapping[index] === 'custom' ? custom[index]?.trim() ?? '' : mapping[index] ?? ''
  }

  async function readFile(file: File) {
    setError('')
    const text = await file.text()
    if (file.name.toLowerCase().endsWith('.json') || text.trim().startsWith('{')) {
      const merged = mergeLanguageFile(book, file.name, text)
      if (merged.error) {
        setError(merged.error)
        return
      }
      onMerge(merged.book, 'Phrases merged. Empty cells in the file were left as they are.')
      close()
      return
    }
    const parsed = parseCsv(text)
    if (!parsed || !parsed.rows.length) {
      setSheet(null)
      setError(parsed ? 'That file has headers but no rows.' : 'That file has no columns to map.')
      return
    }
    if (parsed.rows.length > 500) {
      setError('Import up to 500 phrases at a time.')
      return
    }
    setFileName(file.name)
    setSheet(parsed)
    setMapping(guessLanguageMapping(parsed.headers, book))
    setCustom(parsed.headers.map(() => ''))
  }

  function apply() {
    if (!sheet) return
    const fields = sheet.headers.map((_, index) => resolved(index))
    const merged = applyLanguageMapping(book, sheet.headers, sheet.rows, fields)
    if (merged.error) {
      setError(merged.error)
      return
    }
    onMerge(merged.book, merged.count === 1 ? '1 phrase merged. Save settings to keep it.' : `${merged.count} phrases merged. Save settings to keep them.`)
    close()
  }

  const choices = [...book.list.map((item) => item.code), ...(sheet?.headers.map((header) => header.trim()).filter((header) => LANG.test(header)) ?? [])]
  const codes = [...new Set(choices)]
  const ready = mapping.some((_, index) => resolved(index) === 'key') && mapping.some((_, index) => LANG.test(resolved(index)))

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] grid place-items-center p-4">
          <motion.div className="absolute inset-0 bg-[var(--scrim)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Upload phrases"
            className="relative flex max-h-[min(720px,calc(100vh-32px))] w-full max-w-[760px] flex-col overflow-hidden rounded-[22px] bg-[var(--raised)] text-ink shadow-[var(--raised-shadow)]"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ ...spring, duration: 0.28 }}
          >
            <div className="flex items-center gap-3 px-6 pt-5">
              {['Upload', 'Map columns'].map((label, index) => (
                <div key={label} className="flex min-w-0 flex-1 items-center gap-3">
                  <div className={cn('grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold', index <= step ? 'bg-[var(--sys-blue)] text-white' : 'bg-[var(--tint-2)] text-muted')}>
                    {index < step ? <Check size={15} /> : index + 1}
                  </div>
                  <span className={cn('truncate text-[13.5px] font-semibold', index <= step ? 'text-ink' : 'text-muted')}>{label}</span>
                  {index === 0 && <span className="h-px min-w-4 flex-1 bg-[var(--hair)]" />}
                </div>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {step === 0 && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-[16px] font-semibold">Upload phrases</h2>
                      <p className="mt-1 text-[13px] text-muted">Download the sample, fill it in, then map each column to a language. JSON can be uploaded as it is.</p>
                    </div>
                    <Button variant="plain" onClick={() => downloadCsv('language-phrases-sample.csv', LANGUAGE_SAMPLE)}>
                      <Download size={15} /> Sample CSV
                    </Button>
                  </div>
                  <label
                    className="grid min-h-40 cursor-pointer place-items-center rounded-[16px] bg-[var(--tint-1)] px-6 py-8 text-center ring-1 ring-dashed ring-[var(--hair)] hover:bg-[var(--tint-2)]"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault()
                      const file = event.dataTransfer.files[0]
                      if (file) void readFile(file)
                    }}
                  >
                    <span>
                      <Upload size={22} className="mx-auto text-[var(--sys-blue)]" />
                      <span className="mt-2 block text-[14px] font-semibold">Drop a CSV or JSON here, or browse</span>
                      <span className="mt-1 block text-[12.5px] text-muted">The first column is usually the phrase key. Other columns are languages, such as en-GB and fr-FR.</span>
                    </span>
                    <input
                      type="file"
                      accept=".csv,.json,text/csv,application/json"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        event.target.value = ''
                        if (file) void readFile(file)
                      }}
                    />
                  </label>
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
                  <p className="mt-1 text-[13px] text-muted">Choose which column is the phrase key, and which language each other column fills. A new code such as fr-FR is added to this brand.</p>
                  <div className="mt-4 overflow-hidden rounded-[14px] ring-1 ring-[var(--hair)]">
                    <table className="w-full text-left text-[13px]">
                      <thead className="bg-[var(--tint-1)] text-[11px] font-semibold uppercase tracking-[0.04em] text-muted">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">CSV column</th>
                          <th className="px-3 py-2.5 font-semibold">Sample</th>
                          <th className="w-[240px] px-3 py-2.5 font-semibold">Maps to</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sheet.headers.map((header, index) => (
                          <tr key={`${header}-${index}`} className="border-t border-[var(--hair)]">
                            <td className="px-3 py-2.5 font-medium">{header || `Column ${index + 1}`}</td>
                            <td className="max-w-[220px] truncate px-3 py-2.5 text-muted">{columnSamples(sheet.rows, index) || '—'}</td>
                            <td className="px-3 py-2">
                              <SelectInput aria-label={`Map ${header || `column ${index + 1}`}`} value={mapping[index] ?? ''} onChange={(event) => {
                                const value = event.target.value
                                setMapping((current) => current.map((field, at) => (at === index ? value : value && value !== 'custom' && field === value ? '' : field)))
                              }}>
                                <option value="">Don’t import</option>
                                <option value="key">Phrase key</option>
                                {codes.map((code) => <option key={code} value={code}>{code}</option>)}
                                <option value="custom">Other language code</option>
                              </SelectInput>
                              {mapping[index] === 'custom' && (
                                <Input aria-label={`Language code for ${header || `column ${index + 1}`}`} placeholder="fr-FR" value={custom[index] ?? ''} onChange={(event) => setCustom((current) => current.map((code, at) => (at === index ? event.target.value : code)))} className="mt-2 h-9" />
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {error && <p className="mt-3 text-[13px] text-[var(--sys-red)]">{error}</p>}
            </div>
            <footer className="flex items-center gap-2 border-t border-[var(--hair)] px-6 py-4">
              <Button variant="plain" onClick={step === 0 ? close : () => { setError(''); setStep(0) }}>{step === 0 ? 'Close' : 'Back'}</Button>
              {step === 0 && <Button className="ml-auto" disabled={!sheet} onClick={() => { setError(''); setStep(1) }}>Continue</Button>}
              {step === 1 && <Button className="ml-auto" disabled={!ready} onClick={apply}>Merge phrases</Button>}
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
