import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bold, Code2, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Pilcrow, Quote, Redo2, RemoveFormatting, Table2, Undo2, X } from 'lucide-react'
import { useAdmin } from '../store'
import { isBrand, listMedia, mediaUrl, uploadMedia, type MediaFile } from '../cmsApi'
import { siteUrlFor } from '../cms/siteUrl'
import type { Brand, Val } from '../types'
import { Button, Input, Sheet, TextArea } from '../ui'

/** What an article keeps. The API cleans it again before the website shows it. */
const TAGS: Record<string, string[]> = {
  P: [], BR: [], HR: [], STRONG: [], B: [], EM: [], I: [], U: [], S: [], SUB: [], SUP: [], BLOCKQUOTE: [], PRE: [], CODE: [],
  H2: [], H3: [], H4: [], UL: [], OL: [], LI: [], FIGURE: [], FIGCAPTION: [],
  A: ['href', 'title', 'target'], IMG: ['src', 'alt'],
  TABLE: [], THEAD: [], TBODY: [], TR: [], TH: ['colspan', 'rowspan'], TD: ['colspan', 'rowspan'],
}
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE', 'NOSCRIPT', 'TITLE', 'META', 'LINK', 'FORM', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA'])
const SAFE_LINK = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i

/** Pasted or typed HTML with only article markup: Word and web page styling falls away. */
export function tidyHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const walk = (parent: Node) => {
    for (const node of [...parent.childNodes]) {
      if (node.nodeType === Node.COMMENT_NODE) node.remove()
      if (node.nodeType !== Node.ELEMENT_NODE) continue
      const el = node as Element
      if (DROP.has(el.tagName)) {
        el.remove()
        continue
      }
      walk(el)
      let tag = el.tagName
      if (tag === 'H1') tag = 'H2'
      if (tag === 'H5' || tag === 'H6') tag = 'H4'
      if (tag === 'DIV' && !el.querySelector('p,div,h2,h3,h4,ul,ol,table,figure,blockquote')) tag = 'P'
      const allowed = TAGS[tag]
      if (!allowed) {
        el.replaceWith(...el.childNodes)
        continue
      }
      const clean = doc.createElement(tag)
      for (const name of allowed) {
        const value = el.getAttribute(name)?.trim()
        if (!value) continue
        if (name === 'href' && !SAFE_LINK.test(value)) continue
        if (name === 'src' && !/^(https?:\/\/|\/(?!\/))/i.test(value)) continue
        clean.setAttribute(name, value)
      }
      if (tag === 'IMG' && !clean.getAttribute('src')) {
        el.remove()
        continue
      }
      clean.append(...el.childNodes)
      el.replaceWith(clean)
    }
  }
  walk(doc.body)
  return doc.body.innerHTML.replace(/\u00a0/g, ' ').replace(/<p>(\s|<br>)*<\/p>/g, '').trim()
}

/** The website's own photos load from the website while editing, and are saved by their path. */
const toEdit = (html: string, site: string) => (site ? html.replace(/(<img\b[^>]*\bsrc=")(\/images\/)/gi, `$1${site}$2`) : html)
const toSave = (html: string, site: string) => (site ? html.split(`src="${site}/images/`).join('src="/images/') : html)

/** An article: headings, lists, links, photos and tables, with the HTML one click away. */
export function RichTextField({ value, onChange, label, brand: own, invalid }: { value: string; onChange: (v: string) => void; label: string; brand?: Val; invalid?: boolean }) {
  const { brand: header, brands, notify } = useAdmin()
  const brand: Brand = isBrand(own) ? own : header !== 'all' ? header : (brands[0] ?? 'pt')
  const site = siteUrlFor(brand)
  const box = useRef<HTMLDivElement>(null)
  const last = useRef('')
  const range = useRef<Range | null>(null)
  const [source, setSource] = useState(false)
  const [link, setLink] = useState<{ url: string; text: string } | null>(null)
  const [photos, setPhotos] = useState<MediaFile[] | 'loading' | null>(null)
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  // Show a value set from outside, without moving the cursor while typing
  useEffect(() => {
    if (!box.current || value === last.current) return
    box.current.innerHTML = toEdit(tidyHtml(value), site)
    last.current = value
  }, [value, site, source])

  const emit = () => {
    if (!box.current) return
    const html = toSave(tidyHtml(box.current.innerHTML), site)
    last.current = html
    onChange(html)
  }
  const keep = () => {
    const sel = window.getSelection()
    if (sel?.rangeCount && box.current?.contains(sel.anchorNode)) range.current = sel.getRangeAt(0).cloneRange()
  }
  const restore = () => {
    box.current?.focus()
    const sel = window.getSelection()
    if (!sel || !range.current) return
    sel.removeAllRanges()
    sel.addRange(range.current)
  }
  // execCommand is old but still the only built-in way to edit with undo
  const run = (command: string, arg?: string) => {
    restore()
    document.execCommand(command, false, arg)
    emit()
    keep()
  }
  const insert = (html: string) => run('insertHTML', toEdit(html, site))
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

  const setLinkNow = () => {
    if (!link) return
    const url = link.url.trim()
    if (!url) run('unlink')
    else if (!SAFE_LINK.test(url)) return notify('Start the link with https:// or /', 'error')
    else insert(`<a href="${esc(url)}"${/^https?:/i.test(url) ? ' target="_blank"' : ''}>${esc(link.text.trim() || url)}</a>`)
    setLink(null)
  }
  const openPhotos = () => {
    keep()
    setPhotos('loading')
    listMedia(brand).then(
      (files) => setPhotos(files.filter((f) => f.mime.startsWith('image/'))),
      (e: unknown) => {
        setPhotos([])
        notify(e instanceof Error ? e.message : 'The media library couldn’t be loaded', 'error')
      },
    )
  }
  const addPhoto = (url: string, alt: string) => {
    setPhotos(null)
    insert(`<figure><img src="${esc(url)}" alt="${esc(alt)}"></figure><p><br></p>`)
  }
  const upload = async (files: FileList | null) => {
    const f = files?.[0]
    if (!f) return
    if (f.size > 5 * 1024 * 1024) return notify(`${f.name} is over 5 MB`, 'error')
    setBusy(true)
    try {
      addPhoto(mediaUrl(brand, (await uploadMedia(brand, f, label)).id), f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' '))
    } catch (e) {
      notify(e instanceof Error ? e.message : `${f.name} couldn’t be uploaded`, 'error')
    } finally {
      setBusy(false)
    }
  }

  const tool = (name: string, icon: ReactNode, act: () => void) => (
    <button key={name} type="button" title={name} aria-label={name} onMouseDown={(e) => e.preventDefault()} onClick={act} className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-[var(--tint-2)] hover:text-[var(--accent)]">
      {icon}
    </button>
  )
  const words = value.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length

  return (
    <div className={`overflow-hidden rounded-xl ring-1 ${invalid ? 'ring-[var(--sys-red)]' : 'ring-[var(--hair)]'}`}>
      <div role="toolbar" aria-label={`${label} tools`} className="flex flex-wrap items-center gap-0.5 border-b border-[var(--hair)] p-1.5">
        {!source && [
          tool('Paragraph', <Pilcrow size={16} />, () => run('formatBlock', 'P')),
          tool('Heading', <Heading2 size={16} />, () => run('formatBlock', 'H2')),
          tool('Small heading', <Heading3 size={16} />, () => run('formatBlock', 'H3')),
          tool('Bold', <Bold size={16} />, () => run('bold')),
          tool('Italic', <Italic size={16} />, () => run('italic')),
          tool('Bullets', <List size={16} />, () => run('insertUnorderedList')),
          tool('Numbers', <ListOrdered size={16} />, () => run('insertOrderedList')),
          tool('Quote', <Quote size={16} />, () => run('formatBlock', 'BLOCKQUOTE')),
          tool('Link', <Link2 size={16} />, () => {
            keep()
            const at = range.current?.commonAncestorContainer
            const a = (at instanceof Element ? at : at?.parentElement)?.closest('a')
            setLink({ url: a?.getAttribute('href') ?? '', text: a?.textContent ?? range.current?.toString() ?? '' })
            if (a && range.current) range.current.selectNode(a)
          }),
          tool('Photo', <ImagePlus size={16} />, openPhotos),
          tool('Table', <Table2 size={16} />, () => {
            keep()
            insert('<figure><table><thead><tr><th>Heading</th><th>Heading</th></tr></thead><tbody><tr><td>Text</td><td>Text</td></tr><tr><td>Text</td><td>Text</td></tr></tbody></table></figure><p><br></p>')
          }),
          tool('Clear formatting', <RemoveFormatting size={16} />, () => run('removeFormat')),
          tool('Undo', <Undo2 size={16} />, () => run('undo')),
          tool('Redo', <Redo2 size={16} />, () => run('redo')),
        ]}
        <span className="ml-auto flex items-center gap-2 pr-1 text-[11.5px] text-muted">
          {words.toLocaleString('en-GB')} words
          <Button variant="plain" className="h-7 px-2.5 text-[12px]" onClick={() => { last.current = ''; setSource(!source) }}><Code2 size={14} /> {source ? 'Editor' : 'HTML'}</Button>
        </span>
      </div>
      {source ? (
        <TextArea aria-label={`${label} HTML`} value={value} rows={18} onChange={(e) => onChange(e.target.value)} onBlur={() => onChange(tidyHtml(value))} className="font-mono text-[12.5px]" />
      ) : (
        <div
          ref={box}
          role="textbox"
          aria-multiline="true"
          aria-label={label}
          contentEditable
          suppressContentEditableWarning
          spellCheck
          onInput={emit}
          onKeyUp={keep}
          onMouseUp={keep}
          onBlur={() => {
            keep()
            emit()
          }}
          onPaste={(e) => {
            e.preventDefault()
            const html = e.clipboardData.getData('text/html')
            const text = e.clipboardData.getData('text/plain')
            document.execCommand('insertHTML', false, html ? tidyHtml(html) : text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join(''))
            emit()
          }}
          className="max-h-[520px] min-h-[260px] overflow-y-auto px-4 py-3 text-[14.5px] leading-[1.65] outline-none [&_a]:text-[var(--accent)] [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--hair)] [&_blockquote]:pl-3 [&_h2]:mb-1 [&_h2]:mt-5 [&_h2]:text-[19px] [&_h2]:font-semibold [&_h3]:mb-1 [&_h3]:mt-4 [&_h3]:text-[16px] [&_h3]:font-semibold [&_img]:my-2 [&_img]:max-h-[260px] [&_img]:rounded-lg [&_li]:ml-5 [&_ol]:list-decimal [&_p]:my-2 [&_table]:my-2 [&_table]:border-collapse [&_td]:border [&_td]:border-[var(--hair)] [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-[var(--hair)] [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_ul]:list-disc"
        />
      )}
      {link && (
        // Not a form: the editor sits inside the record's own form
        <div
          className="flex flex-wrap items-center gap-2 border-t border-[var(--hair)] p-2"
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            setLinkNow()
          }}
        >
          <div className="min-w-[160px] flex-1"><Input aria-label="Link words" placeholder="Words" value={link.text} onChange={(e) => setLink({ ...link, text: e.target.value })} /></div>
          <div className="min-w-[200px] flex-[2]"><Input aria-label="Link address" placeholder="https:// or /page" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} autoFocus /></div>
          <Button onClick={setLinkNow}>Set link</Button>
          <Button variant="plain" onClick={() => setLink(null)} aria-label="Close"><X size={14} /></Button>
        </div>
      )}
      <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden onChange={(e) => { void upload(e.target.files); e.target.value = '' }} />
      <Sheet open={photos !== null} onClose={() => setPhotos(null)} title="Add a photo">
        <Button disabled={busy} onClick={() => file.current?.click()}><ImagePlus size={15} /> {busy ? 'Uploading…' : 'Upload a photo'}</Button>
        {photos === 'loading' ? <p className="mt-3 text-[13px] text-muted">Loading the media library…</p> : null}
        {Array.isArray(photos) && (photos.length ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {photos.map((p) => <button key={p.id} type="button" onClick={() => addPhoto(mediaUrl(brand, p.id), p.alt || p.name)} className="overflow-hidden rounded-lg ring-1 ring-[var(--hair)]"><img src={mediaUrl(brand, p.id)} alt={p.alt || p.name} className="aspect-video w-full object-cover" /></button>)}
          </div>
        ) : <p className="mt-3 text-[13px] text-muted">No photos in the media library yet.</p>)}
      </Sheet>
    </div>
  )
}
