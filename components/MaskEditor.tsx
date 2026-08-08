'use client'

import { Brush, RotateCcw, X } from 'lucide-react'
import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface MaskEditorProps {
  imageUrl: string
  onCancel: () => void
  onApply: (maskDataUrl: string) => void
}

export default function MaskEditor({ imageUrl, onCancel, onApply }: MaskEditorProps) {
  const visibleRef = useRef<HTMLCanvasElement>(null)
  const maskRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const previousPoint = useRef<{ x: number; y: number } | null>(null)
  const [brushSize, setBrushSize] = useState(72)
  const [hasSelection, setHasSelection] = useState(false)

  const reset = () => {
    const visible = visibleRef.current
    const mask = maskRef.current
    if (!visible || !mask) return
    visible.getContext('2d')?.clearRect(0, 0, visible.width, visible.height)
    const maskContext = mask.getContext('2d')
    if (maskContext) {
      maskContext.globalCompositeOperation = 'source-over'
      maskContext.fillStyle = '#000000'
      maskContext.fillRect(0, 0, mask.width, mask.height)
    }
    setHasSelection(false)
  }

  useEffect(() => {
    const mask = maskRef.current
    const context = mask?.getContext('2d')
    if (!mask || !context) return
    context.fillStyle = '#000000'
    context.fillRect(0, 0, mask.width, mask.height)
  }, [])

  const pointFromEvent = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * event.currentTarget.width,
      y: ((event.clientY - rect.top) / rect.height) * event.currentTarget.height,
    }
  }

  const drawSegment = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const visible = visibleRef.current?.getContext('2d')
    const mask = maskRef.current?.getContext('2d')
    if (!visible || !mask) return
    visible.globalCompositeOperation = 'source-over'
    visible.strokeStyle = 'rgba(201,168,76,0.62)'
    mask.globalCompositeOperation = 'destination-out'
    mask.strokeStyle = '#000000'
    for (const context of [visible, mask]) {
      context.lineCap = 'round'
      context.lineJoin = 'round'
      context.lineWidth = brushSize
      context.beginPath()
      context.moveTo(from.x, from.y)
      context.lineTo(to.x, to.y)
      context.stroke()
    }
    setHasSelection(true)
  }

  const start = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = pointFromEvent(event)
    drawing.current = true
    previousPoint.current = point
    drawSegment(point, point)
  }

  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !previousPoint.current) return
    const next = pointFromEvent(event)
    drawSegment(previousPoint.current, next)
    previousPoint.current = next
  }

  const stop = () => {
    drawing.current = false
    previousPoint.current = null
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6">
      <button
        type="button"
        aria-label="Close selection editor"
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        onClick={onCancel}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="mask-editor-title"
        className="relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[24px] bg-background shadow-2xl lg:flex-row"
      >
        <div className="relative aspect-square min-h-0 flex-1 bg-[#ede9df]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="Selected jewelry design" className="size-full object-contain" />
          <canvas
            ref={visibleRef}
            width={1024}
            height={1024}
            aria-label="Paint the area to edit"
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={stop}
            onPointerCancel={stop}
            className="absolute inset-0 size-full cursor-crosshair touch-none"
          />
          <canvas ref={maskRef} width={1024} height={1024} className="hidden" />
        </div>

        <div className="flex w-full shrink-0 flex-col border-t border-border p-5 sm:p-6 lg:w-80 lg:border-l lg:border-t-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                <Brush className="size-3.5 text-gold-dark" aria-hidden="true" />
                Precision edit
              </p>
              <h2 id="mask-editor-title" className="text-xl font-semibold">
                Paint what should change
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close selection editor"
              onClick={onCancel}
              className="flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Brush over the exact stone, setting, or metal area you want the next instruction to
            affect.
          </p>

          <label className="mt-7 block text-xs font-semibold text-foreground/70">
            Brush size
            <input
              type="range"
              min="28"
              max="180"
              value={brushSize}
              onChange={(event) => setBrushSize(Number(event.target.value))}
              className="mt-3 w-full accent-foreground"
            />
          </label>

          <button
            type="button"
            onClick={reset}
            className="mt-4 flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted"
          >
            <RotateCcw className="size-4" />
            Clear selection
          </button>

          <div className="mt-auto grid grid-cols-2 gap-2 pt-7">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-11 cursor-pointer rounded-full border border-border text-sm font-semibold transition-colors hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!hasSelection}
              onClick={() => {
                const mask = maskRef.current
                if (mask) onApply(mask.toDataURL('image/png'))
              }}
              className={cn(
                'min-h-11 rounded-full text-sm font-semibold transition-opacity',
                hasSelection
                  ? 'cursor-pointer bg-foreground text-background hover:opacity-85'
                  : 'cursor-not-allowed bg-muted text-muted-foreground',
              )}
            >
              Use selection
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
