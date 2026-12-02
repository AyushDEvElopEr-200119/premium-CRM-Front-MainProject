import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ImagePlus, Images, X } from 'lucide-react'
import { useAdmin } from '../store'
import { BRAND_LABEL, isBrand, listMedia, mediaUrl, uploadMedia, type MediaFile } from '../cmsApi'
import { siteUrlFor } from '../cms/siteUrl'
import type { Brand, Val } from '../types'
import { Button, Sheet } from '../ui'

const MAX_BYTES = 5 * 1024 * 1024
const ACCEPT = 'image/png,image/jpeg,image/webp,image/avif'

/** A photo's address for showing it here: the website's own files come from the website. */
function shownAt(url: string, brand: Brand) {
  return url.startsWith('/images/') ? `${siteUrlFor(brand)}${url}` : url
}

/**
 * Photos of a record, from the brand's media library or uploaded here. Stored as one address per line,
 * in order (the first is the cover). `brand` is the record's brand when the header shows all brands.
 */
export function PhotosField({ value, onChange, max = 8, label, brand: own }: { value: string; onChange: (v: string) => void; max?: number; label: string; brand?: Val }) {
  const { brand: header, brands, session, notify } = useAdmin()
  const brand: Brand = isBrand(own) ? own : header !== 'all' ? header : (brands[0] ?? 'pt')
  const [library, setLibrary] = useState<MediaFile[] | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const photos = value.split('\n').map((x) => x.trim()).filter(Boolean)
  const full = photos.length >= max
  const write = (next: string[]) => onChange([...new Set(next)].slice(0, max).join('\n'))
  const add = (url: string) => write(max === 1 ? [url] : [...photos, url])

  useEffect(() => {
    if (!open) return
    let on = true
    listMedia(brand).then(
      (files) => on && setLibrary(files.filter((f) => f.mime.startsWith('image/'))),
      (e: unknown) => {
        if (!on) return
        setLibrary([])
        notify(e instanceof Error ? e.message : 'The media library couldn’t be loaded', 'error')
      },
    )
    return () => {
      on = false
    }
  }, [open, brand, notify])

  async function upload(files: FileList | null) {
    setBusy(true)
    const added: string[] = []
    for (const f of Array.from(files ?? []).slice(0, max)) {
      if (f.size > MAX_BYTES) {
        notify(`${f.name} is over 5 MB`, 'error')
        continue
      }
      try {
        added.push(mediaUrl(brand, (await uploadMedia(brand, f, label)).id))
      } catch (e) {
        notify(e instanceof Error ? e.message : `${f.name} couldn’t be uploaded`, 'error')
      }
    }
    setBusy(false)
    if (added.length) write(max === 1 ? added.slice(-1) : [...photos, ...added])
  }

  return (
    <div className="grid gap-2">
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {photos.map((url, i) => (
            <li key={url} className="group relative size-20 overflow-hidden rounded-[10px] bg-[var(--tint-2)] ring-1 ring-[var(--hair)]">
              <img src={shownAt(url, brand)} alt={`${label} ${i + 1}`} className="size-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 flex justify-center gap-0.5 bg-black/50 p-0.5">
                {i > 0 && <Tool label="Move earlier" onClick={() => write(photos.map((p, j) => (j === i - 1 ? url : j === i ? photos[i - 1] : p)))} icon={<ArrowLeft size={12} />} />}
                {i < photos.length - 1 && <Tool label="Move later" onClick={() => write(photos.map((p, j) => (j === i + 1 ? url : j === i ? photos[i + 1] : p)))} icon={<ArrowRight size={12} />} />}
                <Tool label="Remove photo" onClick={() => write(photos.filter((p) => p !== url))} icon={<X size={12} />} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {session?.apiId ? (
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept={ACCEPT} multiple={max > 1} hidden onChange={(e) => { void upload(e.target.files); e.target.value = '' }} />
          <Button type="button" variant="plain" className="h-9" disabled={busy || (full && max > 1)} onClick={() => input.current?.click()}>
            <ImagePlus size={14} /> {busy ? 'Uploading…' : max === 1 && full ? 'Replace' : 'Upload'}
          </Button>
          <Button type="button" variant="plain" className="h-9" disabled={full && max > 1} onClick={() => setOpen(true)}>
            <Images size={14} /> Media library
          </Button>
        </div>
      ) : (
        <p className="text-[11.5px] text-muted">Sign in with your staff account to add photos.</p>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Choose a photo" sub={`${BRAND_LABEL[brand]} media library`} width={640}>
        {!library && <p className="text-[13px] text-muted">Loading…</p>}
        {library && !library.length && <p className="text-[13px] text-muted">No photos yet. Upload one, or add them under WebCMS → Media Library.</p>}
        <div className="grid grid-cols-3 gap-2">
          {(library ?? []).map((f) => (
            <button key={f.id} type="button" onClick={() => { add(mediaUrl(brand, f.id)); setOpen(false) }} className="overflow-hidden rounded-[12px] ring-1 ring-[var(--hair)] hover:ring-2 hover:ring-[var(--sys-blue)]">
              <img src={mediaUrl(brand, f.id)} alt={f.alt || f.name} loading="lazy" className="aspect-square w-full object-cover" />
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}

function Tool({ label, icon, onClick }: { label: string; icon: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-5 place-items-center rounded text-white hover:bg-white/25">
      {icon}
    </button>
  )
}
