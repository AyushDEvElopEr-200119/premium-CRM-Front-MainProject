import { useCallback, useEffect, useRef, useState } from 'react'
import { Copy, FileText, ImagePlus, Trash2 } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { cn } from '../../components/ui'
import { useAdmin } from '../store'
import { BRAND_LABEL, deleteMedia, listMedia, mediaUrl, updateMediaAlt, uploadMedia, type MediaFile } from '../cmsApi'
import type { Brand } from '../types'
import { Button, Confirm, Input, Tabs } from '../ui'

const MAX = 5 * 1024 * 1024
const ACCEPT = 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/avif,application/pdf,video/mp4,video/webm'

/**
 * Media library of each brand, kept in that brand's database and served to its website
 * (Part 28.23). The header brand picks the library; with All Brands, choose one here.
 */
export default function MediaLibraryPage() {
  const { brand: header, brands, session, notify } = useAdmin()
  const [picked, setPicked] = useState<Brand>(brands[0] ?? 'pt')
  const brand: Brand = header === 'all' ? (brands.includes(picked) ? picked : (brands[0] ?? 'pt')) : header
  const [files, setFiles] = useState<MediaFile[] | null>(null)
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(0)
  const [del, setDel] = useState<MediaFile | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const live = !!session?.apiId

  const load = useCallback(() => {
    if (!live) return
    listMedia(brand)
      .then((rows) => {
        setFiles(rows)
        setError('')
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'The media library couldn’t be loaded'))
  }, [brand, live])
  useEffect(() => load(), [load])

  async function upload(list: FileList | null) {
    for (const f of Array.from(list ?? [])) {
      if (f.size > MAX) {
        notify(`${f.name} is over 5 MB`, 'error')
        continue
      }
      setBusy((n) => n + 1)
      try {
        await uploadMedia(brand, f)
        notify(`${f.name} uploaded`)
      } catch (e) {
        notify(e instanceof Error ? e.message : `${f.name} couldn’t be uploaded`, 'error')
      } finally {
        setBusy((n) => n - 1)
      }
    }
    load()
  }

  const total = (files ?? []).reduce((t, f) => t + f.size, 0)
  if (!live) return <p className="text-[13px] text-muted">Sign in with your staff account to use the media library. Files are kept on the server for each brand.</p>

  return (
    <Reveal>
      <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { void upload(e.target.files); e.target.value = '' }} />
      <div className="mb-3 flex flex-wrap items-end gap-3 px-1">
        <div>
          <p className="text-[20px] font-semibold tracking-[-0.02em]">
            {files?.length ?? 0} {files?.length === 1 ? 'file' : 'files'}
          </p>
          <p className="text-[12px] text-muted">
            {BRAND_LABEL[brand]} · {(total / 1024 / 1024).toFixed(1)} MB · images, PDFs and short videos up to 5 MB each
          </p>
        </div>
        {header === 'all' && brands.length > 1 && <Tabs id="media-brand" label="Brand" value={brand} onChange={setPicked} options={brands.map((b) => ({ value: b, label: BRAND_LABEL[b] }))} />}
        <Button className="ml-auto" disabled={busy > 0} onClick={() => input.current?.click()}>
          <ImagePlus size={15} /> {busy ? 'Uploading…' : 'Upload'}
        </Button>
      </div>
      {error && <p className="mb-3 rounded-[14px] bg-[color-mix(in_srgb,var(--sys-red)_12%,transparent)] p-3 text-[12.5px] text-[var(--sys-red)]">{error}</p>}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          void upload(e.dataTransfer.files)
        }}
        className={cn('glass grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-1.5 rounded-[24px] p-1.5 transition-shadow', over && 'ring-2 ring-[var(--sys-blue)]')}
      >
        {(files ?? []).map((f) => (
          <figure key={f.id} className="group relative overflow-hidden rounded-[16px] bg-[var(--tint-2)]">
            <div className="aspect-square">
              {f.mime.startsWith('image/') ? (
                <img src={mediaUrl(brand, f.id)} alt={f.alt || f.name} loading="lazy" className="size-full object-cover" />
              ) : f.mime.startsWith('video/') ? (
                <video src={mediaUrl(brand, f.id)} className="size-full object-cover" muted />
              ) : (
                <span className="grid size-full place-items-center text-muted">
                  <FileText size={32} />
                </span>
              )}
            </div>
            <figcaption className="p-2">
              <span className="block truncate text-[12px] font-semibold">{f.name}</span>
              <span className="block text-[11px] text-muted">{Math.round(f.size / 1024)} KB</span>
              <Input
                aria-label={`ALT text for ${f.name}`}
                className="mt-1 h-7 text-[11.5px]"
                placeholder={f.mime.startsWith('image/') ? 'ALT text (needed for SEO)' : 'Description'}
                defaultValue={f.alt}
                onBlur={(e) => {
                  const alt = e.target.value.trim()
                  if (alt !== f.alt) void updateMediaAlt(brand, f.id, alt).then(() => notify('ALT text saved'), () => notify('ALT text couldn’t be saved', 'error'))
                }}
              />
            </figcaption>
            <span className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
              <button type="button" aria-label="Copy link" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}${mediaUrl(brand, f.id)}`).then(() => notify('Link copied'), () => notify('Copy failed', 'error'))} className="grid size-7 place-items-center rounded-full bg-black/45 text-white backdrop-blur-md">
                <Copy size={13} />
              </button>
              <button type="button" aria-label="Delete" onClick={() => setDel(f)} className="grid size-7 place-items-center rounded-full bg-black/45 text-white backdrop-blur-md hover:bg-[var(--sys-red)]">
                <Trash2 size={13} />
              </button>
            </span>
          </figure>
        ))}
        <button type="button" onClick={() => input.current?.click()} className={cn('grid place-items-center rounded-[16px] border-[1.5px] border-dashed border-[var(--tint-3)] text-[12px] font-medium text-muted transition-colors hover:border-[var(--sys-blue)] hover:text-[var(--sys-blue)]', files?.length ? 'min-h-[170px]' : 'col-span-full h-64')}>
          <span className="flex flex-col items-center gap-2 px-4 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-[var(--tint-2)]">
              <ImagePlus size={20} />
            </span>
            {files?.length ? 'Drop files or click' : <><span className="text-[15px] font-semibold text-ink">No files yet</span>Drop logos, vehicle photos or blog images here, or click to upload</>}
          </span>
        </button>
      </div>
      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        title={`Delete ${del?.name}?`}
        body="Pages using it will show a broken image."
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          if (!del) return
          void deleteMedia(brand, del.id).then(
            () => {
              notify('File deleted')
              load()
            },
            (e: unknown) => notify(e instanceof Error ? e.message : 'Couldn’t delete', 'error'),
          )
        }}
      />
    </Reveal>
  )
}
