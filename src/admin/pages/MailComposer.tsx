import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Bold, Italic, Link2, List, ListOrdered, Paperclip, Underline, X } from 'lucide-react'
import { cn } from '../../components/ui'
import type { Rec } from '../types'

export type MailFile = { name: string; mime: string; size: number; data: string }

export type MailComposerHandle = {
  /** Recipients include an address still being typed, and the body is read from the editor. */
  snapshot: () => { to: string; cc: string; bcc: string; body: string }
}

const MAX_FILES = 8
const MAX_FILE_BYTES = 900_000
const MAX_PAYLOAD = 1_500_000

const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'P', 'DIV', 'UL', 'OL', 'LI', 'A', 'BLOCKQUOTE'])

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] ?? ch)
}

export function safeHref(value: string) {
  const href = value.trim()
  if (!/^(https?:\/\/|mailto:)/i.test(href) || /[\s"<>]/.test(href)) return ''
  try {
    const url = new URL(href)
    if (url.protocol !== 'http:' && url.protocol !== 'https:' && url.protocol !== 'mailto:') return ''
    return url.href
  } catch {
    return ''
  }
}

/** Keeps the marks a mail client would keep. Everything else is unwrapped to text. */
export function sanitizeMailHtml(input: string) {
  const doc = new DOMParser().parseFromString(input, 'text/html')
  const out = document.createElement('div')

  const append = (parent: HTMLElement, node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      parent.appendChild(document.createTextNode(node.textContent ?? ''))
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return
    const el = node as HTMLElement
    const tag = el.tagName
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'IMG') return
    if (tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4' || tag === 'H5' || tag === 'H6') {
      const line = document.createElement('p')
      const strong = document.createElement('b')
      for (const child of [...el.childNodes]) append(strong, child)
      line.appendChild(strong)
      parent.appendChild(line)
      return
    }
    if (!ALLOWED.has(tag)) {
      for (const child of [...el.childNodes]) append(parent, child)
      return
    }
    const name = tag === 'STRONG' ? 'b' : tag === 'EM' ? 'i' : tag === 'STRIKE' ? 's' : tag.toLowerCase()
    if (name === 'a') {
      const href = safeHref(el.getAttribute('href') ?? '')
      if (!href) {
        for (const child of [...el.childNodes]) append(parent, child)
        return
      }
      const link = document.createElement('a')
      link.setAttribute('href', href)
      link.setAttribute('rel', 'noreferrer')
      link.setAttribute('target', '_blank')
      for (const child of [...el.childNodes]) append(link, child)
      parent.appendChild(link)
      return
    }
    const next = document.createElement(name)
    for (const child of [...el.childNodes]) append(next, child)
    parent.appendChild(next)
  }

  for (const child of [...doc.body.childNodes]) append(out, child)
  return out.innerHTML
}

export function mailPlain(input: string) {
  const html = /<[a-z][\s\S]*>/i.test(input) ? sanitizeMailHtml(input) : input
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return (doc.body.textContent ?? '').replace(/\u00a0/g, ' ').trim()
}

export function mailHtml(input: string) {
  const html = sanitizeMailHtml(input)
  return mailPlain(html) ? html : ''
}

function splitAddresses(value: string) {
  return value.split(/[,;\n]+/).map((item) => item.trim()).filter(Boolean)
}

function joinAddresses(chips: string[], draft: string) {
  const next = [...chips]
  const pending = draft.trim().replace(/[,;]+$/, '').trim()
  if (pending && !next.some((item) => item.toLowerCase() === pending.toLowerCase())) next.push(pending)
  return next.join(', ')
}

export function formatFileSize(size: number) {
  if (!size) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

export function parseMailFiles(row: Rec): MailFile[] {
  const raw = String(row.attachments ?? '')
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed)) {
        return parsed.flatMap((item) => {
          if (!item || typeof item !== 'object') return []
          const file = item as Partial<MailFile>
          if (!file.name || !file.data) return []
          return [{ name: String(file.name), mime: String(file.mime || 'file'), size: Number(file.size) || 0, data: String(file.data) }]
        })
      }
    } catch {
      return []
    }
  }
  const data = String(row.fileData ?? '')
  const name = String(row.fileName ?? '')
  if (name && data.startsWith('data:')) return [{ name, mime: String(row.fileMime || 'file'), size: Number(row.fileSize) || 0, data }]
  return []
}

function readFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read that file'))
    reader.readAsDataURL(file)
  })
}

function AddressLine({ label, value, draft, onDraft, onChange, placeholder, trailing }: { label: string; value: string; draft: string; onDraft: (value: string) => void; onChange: (value: string) => void; placeholder: string; trailing?: ReactNode }) {
  const chips = splitAddresses(value)

  function write(next: string[], nextDraft = '') {
    onChange(next.join(', '))
    onDraft(nextDraft)
  }

  function commit(raw: string) {
    const parts = splitAddresses(raw)
    if (!parts.length) return write(chips)
    const next = [...chips]
    for (const part of parts) {
      if (!next.some((item) => item.toLowerCase() === part.toLowerCase())) next.push(part)
    }
    write(next)
  }

  function onKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',' || event.key === ';') {
      event.preventDefault()
      commit(draft)
    } else if (event.key === 'Backspace' && !draft && chips.length) {
      write(chips.slice(0, -1))
    }
  }

  return (
    <div className="flex min-h-11 items-start gap-2 border-b border-[var(--hair)] px-3 py-1.5">
      <span className="mt-1.5 w-16 shrink-0 text-[12.5px] font-medium text-muted">{label}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {chips.map((address) => (
          <span key={address} className="inline-flex h-7 max-w-full items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--sys-blue)_12%,transparent)] pl-2.5 pr-1 text-[12.5px] font-medium text-[var(--sys-blue-ink)]">
            <span className="truncate">{address}</span>
            <button type="button" aria-label={`Remove ${address}`} onMouseDown={(event) => event.preventDefault()} onClick={() => write(chips.filter((item) => item !== address))} className="grid size-5 shrink-0 place-items-center rounded-full hover:bg-[color-mix(in_srgb,var(--sys-blue)_16%,transparent)]">
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          aria-label={label}
          value={draft}
          placeholder={chips.length ? '' : placeholder}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => (/[,;]/.test(event.target.value) ? commit(event.target.value) : onDraft(event.target.value))}
          onKeyDown={onKey}
          onBlur={() => commit(draft)}
          onPaste={(event) => {
            const text = event.clipboardData.getData('text')
            if (!/[,;\n]/.test(text)) return
            event.preventDefault()
            commit(text)
          }}
          className="h-7 min-w-[8rem] flex-1 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-muted/60"
        />
      </div>
      {trailing}
    </div>
  )
}

function MarkButton({ label, pressed, onArm, onPress, children }: { label: string; pressed?: boolean; onArm: () => void; onPress: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      onMouseDown={(event) => {
        event.preventDefault()
        onArm()
      }}
      onClick={onPress}
      className={cn('grid size-8 place-items-center rounded-[8px] text-muted hover:bg-[var(--tint-2)] hover:text-ink', pressed && 'bg-[var(--tint-3)] text-ink')}
    >
      {children}
    </button>
  )
}

type Props = {
  to: string
  cc: string
  bcc: string
  subject: string
  body: string
  files: MailFile[]
  onTo: (value: string) => void
  onCc: (value: string) => void
  onBcc: (value: string) => void
  onSubject: (value: string) => void
  onBody: (value: string) => void
  onFiles: (files: MailFile[]) => void
  onWarn: (message: string) => void
}

export const MailComposer = forwardRef<MailComposerHandle, Props>(function MailComposer({ to, cc, bcc, subject, body, files, onTo, onCc, onBcc, onSubject, onBody, onFiles, onWarn }, ref) {
  const editor = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const range = useRef<Range | null>(null)
  const [toDraft, setToDraft] = useState('')
  const [ccDraft, setCcDraft] = useState('')
  const [bccDraft, setBccDraft] = useState('')
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [over, setOver] = useState(false)
  const [marks, setMarks] = useState({ bold: false, italic: false, underline: false, ul: false, ol: false })
  const plain = mailPlain(body)

  useImperativeHandle(ref, () => ({
    snapshot: () => ({
      to: joinAddresses(splitAddresses(to), toDraft),
      cc: joinAddresses(splitAddresses(cc), ccDraft),
      bcc: joinAddresses(splitAddresses(bcc), bccDraft),
      body: mailHtml(editor.current?.innerHTML ?? body),
    }),
  }))

  useEffect(() => {
    const el = editor.current
    if (!el || document.activeElement === el) return
    if ((el.innerHTML || '') !== (body || '')) el.innerHTML = body || ''
  }, [body])

  function publish() {
    onBody(mailHtml(editor.current?.innerHTML ?? ''))
    refreshMarks()
  }

  function captureRange() {
    const sel = window.getSelection()
    const node = sel?.anchorNode
    if (!sel || !sel.rangeCount || !node || !editor.current?.contains(node)) return
    range.current = sel.getRangeAt(0).cloneRange()
  }

  function restoreRange() {
    const saved = range.current
    const sel = window.getSelection()
    if (!saved || !sel) return
    sel.removeAllRanges()
    sel.addRange(saved)
  }

  function refreshMarks() {
    const node = window.getSelection()?.anchorNode
    if (!node || !editor.current?.contains(node)) return
    try {
      const next = {
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
      }
      setMarks((current) => (current.bold === next.bold && current.italic === next.italic && current.underline === next.underline && current.ul === next.ul && current.ol === next.ol ? current : next))
    } catch {
      // The selection is not inside an editable field yet.
    }
  }

  function run(command: string) {
    editor.current?.focus()
    restoreRange()
    document.execCommand(command)
    publish()
  }

  function applyLink(event: FormEvent) {
    event.preventDefault()
    const raw = linkUrl.trim()
    const href = safeHref(raw.includes(':') ? raw : `https://${raw}`)
    if (!href) {
      onWarn('Use a web or email link.')
      return
    }
    const selected = range.current && !range.current.collapsed ? range.current.toString() : ''
    editor.current?.focus()
    restoreRange()
    document.execCommand('insertHTML', false, `<a href="${href}">${escapeHtml(selected || href.replace(/^mailto:/i, ''))}</a>`)
    setLinkOpen(false)
    setLinkUrl('')
    publish()
  }

  async function addFiles(list: FileList | File[]) {
    const incoming = [...list]
    if (!incoming.length) return
    const next = [...files]
    for (const file of incoming) {
      if (next.length >= MAX_FILES) {
        onWarn('Attach up to 8 files.')
        break
      }
      if (file.size > MAX_FILE_BYTES) {
        onWarn(`${file.name} is over 1 MB.`)
        continue
      }
      if (next.some((item) => item.name === file.name && item.size === file.size)) continue
      try {
        const data = await readFile(file)
        const candidate = [...next, { name: file.name, mime: file.type || 'application/octet-stream', size: file.size, data }]
        if (JSON.stringify(candidate).length > MAX_PAYLOAD) {
          onWarn('Those files are too large to keep with the lead.')
          break
        }
        next.push({ name: file.name, mime: file.type || 'application/octet-stream', size: file.size, data })
      } catch {
        onWarn(`Could not read ${file.name}.`)
      }
    }
    onFiles(next)
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setOver(false)
    if (event.dataTransfer.files.length) void addFiles(event.dataTransfer.files)
  }

  return (
    <div
      className={cn('relative overflow-hidden rounded-[18px] bg-[var(--tint-1)] shadow-[inset_0_0_0_1px_var(--hair)]', over && 'shadow-[inset_0_0_0_1.5px_var(--sys-blue)]')}
      onDragEnter={(event) => {
        event.preventDefault()
        if ([...event.dataTransfer.types].includes('Files')) setOver(true)
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
        setOver(false)
      }}
      onDrop={onDrop}
    >
      <AddressLine label="To" value={to} draft={toDraft} onDraft={setToDraft} onChange={onTo} placeholder="Name or email" />
      <AddressLine label="Cc" value={cc} draft={ccDraft} onDraft={setCcDraft} onChange={onCc} placeholder="Copy to" />
      <AddressLine label="Bcc" value={bcc} draft={bccDraft} onDraft={setBccDraft} onChange={onBcc} placeholder="Blind copy" />
      <label className="flex min-h-11 items-center gap-2 border-b border-[var(--hair)] px-3">
        <span className="w-16 shrink-0 text-[12.5px] font-medium text-muted">Subject</span>
        <input
          aria-label="Subject"
          value={subject}
          maxLength={200}
          placeholder="Subject"
          onChange={(event) => onSubject(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            editor.current?.focus()
          }}
          className="h-11 min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted/60"
        />
      </label>
      <div className="relative">
        {!plain && <span className="pointer-events-none absolute left-3 top-3 text-[15px] text-muted/60">Write the email</span>}
        <div
          ref={editor}
          role="textbox"
          aria-multiline="true"
          aria-label="Body"
          contentEditable
          spellCheck
          suppressContentEditableWarning
          onInput={publish}
          onKeyUp={refreshMarks}
          onMouseUp={() => {
            captureRange()
            refreshMarks()
          }}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
              event.preventDefault()
              captureRange()
              setLinkOpen(true)
            }
          }}
          onPaste={(event) => {
            event.preventDefault()
            const html = event.clipboardData.getData('text/html')
            const text = event.clipboardData.getData('text/plain')
            document.execCommand('insertHTML', false, html ? sanitizeMailHtml(html) : escapeHtml(text).replace(/\n/g, '<br>'))
            publish()
          }}
          className="max-h-80 min-h-40 overflow-y-auto whitespace-pre-wrap break-words px-3 py-3 text-[15px] leading-[1.55] tracking-[-0.011em] text-ink outline-none [&_a]:text-[var(--sys-blue)] [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--hair)] [&_blockquote]:pl-3 [&_div]:min-h-[1.4em] [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:min-h-[1.4em] [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5"
        />
      </div>
      {files.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-3 pb-2">
          {files.map((file, index) => (
            <span key={`${file.name}-${index}`} className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-[var(--tint-2)] pl-2.5 pr-1 text-[12.5px] font-medium text-ink">
              <Paperclip size={12} className="shrink-0 text-muted" />
              <span className="max-w-44 truncate">{file.name}</span>
              <span className="text-muted">{formatFileSize(file.size)}</span>
              <button type="button" aria-label={`Remove ${file.name}`} onClick={() => onFiles(files.filter((_, item) => item !== index))} className="grid size-5 shrink-0 place-items-center rounded-full text-muted hover:bg-[var(--tint-3)] hover:text-ink">
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      {linkOpen && (
        <form onSubmit={applyLink} className="flex items-center gap-2 border-t border-[var(--hair)] px-3 py-2">
          <input
            autoFocus
            aria-label="Link address"
            value={linkUrl}
            placeholder="https:// or email address"
            onChange={(event) => setLinkUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              event.preventDefault()
              setLinkOpen(false)
            }}
            className="h-8 min-w-0 flex-1 rounded-[9px] bg-[var(--tint-2)] px-2.5 text-[13px] text-ink outline-none ring-1 ring-inset ring-[var(--hair)] focus:ring-[var(--sys-blue)]"
          />
          <button type="submit" className="h-8 shrink-0 rounded-full bg-[var(--sys-blue)] px-3 text-[12.5px] font-semibold text-white">Add link</button>
          <button type="button" onClick={() => setLinkOpen(false)} className="h-8 shrink-0 rounded-full px-2 text-[12.5px] font-medium text-muted hover:text-ink">Cancel</button>
        </form>
      )}
      <div role="toolbar" aria-label="Formatting" className="flex items-center gap-0.5 border-t border-[var(--hair)] px-2 py-1.5">
        <MarkButton label="Bold" pressed={marks.bold} onArm={captureRange} onPress={() => run('bold')}><Bold size={15} /></MarkButton>
        <MarkButton label="Italic" pressed={marks.italic} onArm={captureRange} onPress={() => run('italic')}><Italic size={15} /></MarkButton>
        <MarkButton label="Underline" pressed={marks.underline} onArm={captureRange} onPress={() => run('underline')}><Underline size={15} /></MarkButton>
        <span className="mx-1 h-4 w-px bg-[var(--hair)]" />
        <MarkButton label="Bulleted list" pressed={marks.ul} onArm={captureRange} onPress={() => run('insertUnorderedList')}><List size={15} /></MarkButton>
        <MarkButton label="Numbered list" pressed={marks.ol} onArm={captureRange} onPress={() => run('insertOrderedList')}><ListOrdered size={15} /></MarkButton>
        <span className="mx-1 h-4 w-px bg-[var(--hair)]" />
        <MarkButton
          label="Link"
          pressed={linkOpen}
          onArm={captureRange}
          onPress={() => {
            const node = range.current?.commonAncestorContainer
            const el = node instanceof Element ? node : node?.parentElement
            if (el?.closest('a')) {
              editor.current?.focus()
              restoreRange()
              document.execCommand('unlink')
              publish()
              return
            }
            setLinkOpen((open) => !open)
          }}
        >
          <Link2 size={15} />
        </MarkButton>
        <span className="flex-1" />
        <input ref={fileRef} type="file" multiple className="hidden" onChange={(event) => { if (event.target.files?.length) void addFiles(event.target.files); event.target.value = '' }} />
        <button type="button" aria-label="Attach a file" title="Attach a file" onClick={() => fileRef.current?.click()} className="grid size-8 place-items-center rounded-[8px] text-muted hover:bg-[var(--tint-2)] hover:text-ink">
          <Paperclip size={15} />
        </button>
      </div>
      {over && <div className="pointer-events-none absolute inset-0 grid place-items-center bg-[color-mix(in_srgb,var(--sys-blue)_10%,transparent)] text-[13px] font-semibold text-[var(--sys-blue-ink)]">Drop to attach</div>}
    </div>
  )
})

export function MailRead({ body }: { body: string }) {
  const value = body.trim()
  if (!value) return null
  if (!/<\/?[a-z][\s\S]*>/i.test(value)) return <p className="mt-2 whitespace-pre-wrap text-[13.5px] leading-6">{value}</p>
  return (
    <div
      className="mt-2 text-[13.5px] leading-6 text-ink [&_a]:font-medium [&_a]:text-[var(--sys-blue)] [&_a]:underline [&_blockquote]:my-1 [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--hair)] [&_blockquote]:pl-3 [&_div]:min-h-[1.35em] [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:min-h-[1.35em] [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5"
      dangerouslySetInnerHTML={{ __html: sanitizeMailHtml(value) }}
    />
  )
}

export function LoggedEmail({ row, fallbackTo }: { row: Rec; fallbackTo: string }) {
  const files = parseMailFiles(row)
  const cc = String(row.cc ?? '').trim()
  const bcc = String(row.bcc ?? '').trim()
  return (
    <div className="text-[13.5px]">
      <p className="font-semibold">{String(row.title || 'Email')}</p>
      <p className="mt-1 text-[12px] leading-5 text-muted">To {String(row.assignee || fallbackTo || '—')}</p>
      {cc ? <p className="text-[12px] leading-5 text-muted">Cc {cc}</p> : null}
      {bcc ? <p className="text-[12px] leading-5 text-muted">Bcc {bcc}</p> : null}
      <MailRead body={String(row.body ?? '')} />
      {files.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {files.map((file, index) => (
            <a key={`${file.name}-${index}`} href={file.data.startsWith('data:') ? file.data : undefined} download={file.name} className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-[var(--tint-2)] px-2.5 text-[12px] font-medium text-ink">
              <Paperclip size={12} className="shrink-0 text-muted" />
              <span className="max-w-44 truncate">{file.name}</span>
              {file.size ? <span className="text-muted">{formatFileSize(file.size)}</span> : null}
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
