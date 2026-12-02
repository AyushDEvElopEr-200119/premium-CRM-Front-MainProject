import { useEffect, useRef, useState } from 'react'
import { Eraser } from 'lucide-react'

/**
 * Draw a signature with a mouse, pen or finger. `onChange` gets a PNG data URL (kept small enough
 * to send), or '' when the pad is empty.
 */
export function SignaturePad({ onChange, dark = false }: { onChange: (dataUrl: string) => void; dark?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [empty, setEmpty] = useState(true)

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    el.width = el.clientWidth * ratio
    el.height = el.clientHeight * ratio
    const ctx = el.getContext('2d')
    if (!ctx) return
    ctx.scale(ratio, ratio)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 2.2
    ctx.strokeStyle = dark ? '#f5f5f7' : '#111827'
  }, [dark])

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  /** The drawing in dark ink on a transparent background, at most 600 px wide. */
  function exportPng() {
    const el = canvas.current
    if (!el) return ''
    const width = Math.min(600, el.clientWidth)
    const height = Math.round((width / el.clientWidth) * el.clientHeight)
    const out = document.createElement('canvas')
    out.width = width
    out.height = height
    const ctx = out.getContext('2d')
    if (!ctx) return ''
    ctx.drawImage(el, 0, 0, width, height)
    if (dark) {
      // Stored signatures are dark ink, whatever the screen theme
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = '#111827'
      ctx.fillRect(0, 0, width, height)
    }
    return out.toDataURL('image/png')
  }

  function clear() {
    const el = canvas.current
    el?.getContext('2d')?.clearRect(0, 0, el.width, el.height)
    setEmpty(true)
    onChange('')
  }

  return (
    <div className="relative">
      <canvas
        ref={canvas}
        aria-label="Signature. Draw with your mouse, pen or finger."
        className="block h-[150px] w-full touch-none cursor-crosshair rounded-[14px] bg-[var(--tint-1)] shadow-[inset_0_0_0_1px_var(--hair)]"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drawing.current = true
          last.current = point(e)
        }}
        onPointerMove={(e) => {
          if (!drawing.current || !last.current) return
          const ctx = e.currentTarget.getContext('2d')
          const p = point(e)
          if (!ctx) return
          ctx.beginPath()
          ctx.moveTo(last.current.x, last.current.y)
          ctx.lineTo(p.x, p.y)
          ctx.stroke()
          last.current = p
          if (empty) setEmpty(false)
        }}
        onPointerUp={() => {
          if (!drawing.current) return
          drawing.current = false
          last.current = null
          if (!empty) onChange(exportPng())
        }}
      />
      {empty ? (
        <span className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[13px] text-muted">Sign here</span>
      ) : (
        <button type="button" onClick={clear} className="absolute right-2 top-2 inline-flex h-7 items-center gap-1 rounded-full bg-[var(--raised)] px-2.5 text-[12px] shadow-[0_0_0_1px_var(--hair)]">
          <Eraser size={12} /> Clear
        </button>
      )}
      <span className="pointer-events-none absolute bottom-7 left-4 right-4 border-b border-dashed border-[var(--hair-strong,var(--hair))]" />
    </div>
  )
}
