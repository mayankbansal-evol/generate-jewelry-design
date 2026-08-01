'use client'

import { Download, Expand, GitBranch, X } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import type { ChatMessage } from '@/types'

interface MessageBubbleProps {
  message: ChatMessage
  isLatest?: boolean
  onChipClick?: (chip: string) => void
  onBranch?: (imageUrl: string, variantLabel?: string) => void
}

export default function MessageBubble({
  message,
  isLatest = false,
  onChipClick,
  onBranch,
}: MessageBubbleProps) {
  const isUser = message.role === 'user'
  const [lightboxImage, setLightboxImage] = useState<string | null>(null)

  // ── Loading shimmer for assistant ─────────────────────────────
  if (!isUser && message.isLoading) {
    // Q&A phase: text-only shimmer (no image grid)
    if (message.phase === 'qa') {
      return (
        <div className="flex justify-start mb-6 animate-fade-in">
          <div className="rounded-[20px_20px_20px_6px] px-5 py-4 bg-muted/60 overflow-hidden relative w-64">
            <div
              className="h-3.5 w-4/5 rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--foreground) 6%, transparent) 50%, transparent 100%)',
                backgroundSize: '200% 100%',
                animation: 'shimmer 1.6s ease-in-out infinite',
              }}
            />
            <div
              className="h-3.5 w-3/5 rounded-full mt-2"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--foreground) 6%, transparent) 50%, transparent 100%)',
                backgroundSize: '200% 100%',
                animation: 'shimmer 1.6s ease-in-out infinite 0.2s',
              }}
            />
          </div>
        </div>
      )
    }

    // Generation phase: full shimmer with image grid
    return (
      <div className="flex justify-start mb-6 animate-fade-in">
        <div className="w-full flex flex-col gap-3">
          {/* Text shimmer */}
          <div className="rounded-[20px_20px_20px_6px] px-5 py-4 bg-muted/60 overflow-hidden relative">
            <div
              className="h-4 w-3/4 rounded-full bg-foreground/8"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--foreground) 6%, transparent) 50%, transparent 100%)',
                backgroundSize: '200% 100%',
                animation: 'shimmer 1.6s ease-in-out infinite',
              }}
            />
            <div
              className="h-4 w-1/2 rounded-full mt-2.5"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--foreground) 6%, transparent) 50%, transparent 100%)',
                backgroundSize: '200% 100%',
                animation: 'shimmer 1.6s ease-in-out infinite 0.2s',
              }}
            />
          </div>

          {/* Image shimmer — 3-col grid */}
          <div className="grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="relative aspect-square overflow-hidden rounded-xl"
                style={{
                  background:
                    'linear-gradient(90deg, var(--muted) 0%, color-mix(in srgb, var(--foreground) 5%, var(--muted)) 50%, var(--muted) 100%)',
                  backgroundSize: '200% 100%',
                  animation: `shimmer 1.6s ease-in-out infinite ${i * 0.12}s`,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    )
  }

  // ── User message ──────────────────────────────────────────────
  if (isUser) {
    return (
      <div className="flex justify-end mb-5 animate-fade-up">
        <div
          className={cn(
            'max-w-[78%] px-5 py-3 text-[15px] leading-relaxed',
            'bg-foreground text-background',
            'rounded-[20px_20px_6px_20px]',
            'shadow-[0_1px_3px_rgba(0,0,0,0.08)]',
          )}
        >
          {message.content}
        </div>
      </div>
    )
  }

  const isQA = message.phase === 'qa'

  // ── Assistant message ─────────────────────────────────────────
  return (
    <>
      <div className="flex justify-start mb-6 animate-fade-up">
        <div className={cn('flex flex-col gap-3', isQA ? 'max-w-[78%]' : 'w-full')}>
          {/* Text bubble */}
          {message.content && (
            <div
              className={cn(
                'px-5 py-3.5 text-[15px] leading-relaxed',
                'bg-card border border-border text-foreground',
                'rounded-[20px_20px_20px_6px]',
                'shadow-[0_1px_3px_rgba(0,0,0,0.04)]',
              )}
            >
              {message.content}
            </div>
          )}

          {/* Image grid — only for generation phase */}
          {!isQA && message.images && message.images.length > 0 && (
            <div
              className={cn(
                'gap-2.5',
                message.images.length === 1
                  ? 'flex'
                  : message.images.length === 2
                    ? 'grid grid-cols-2'
                    : 'grid grid-cols-3',
              )}
            >
              {message.images.map((img, i) => (
                <div
                  key={`${message.id}-${img.variantLabel ?? img.url.slice(-32)}`}
                  className={cn(
                    'group/img relative aspect-square overflow-hidden rounded-xl border border-border bg-muted cursor-pointer transition-all duration-200 hover:border-foreground/30 hover:shadow-md',
                    message.images?.length === 1 && 'w-64',
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.variantLabel || `Design ${i + 1}`}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover/img:scale-105"
                  />
                  <button
                    type="button"
                    aria-label={`Open ${img.variantLabel ?? `design ${i + 1}`}`}
                    className="absolute inset-0 z-10"
                    onClick={() => setLightboxImage(img.url)}
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover/img:bg-black/10 transition-colors duration-200" />
                  <div className="absolute z-20 top-2 right-2 flex gap-1.5 opacity-0 group-hover/img:opacity-100 transition-opacity duration-200">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setLightboxImage(img.url)
                      }}
                      className="w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-sm hover:bg-white transition-colors cursor-pointer"
                      title="Expand"
                    >
                      <Expand className="w-3.5 h-3.5 text-foreground" />
                    </button>
                    <a
                      href={img.url}
                      download={`evol-design-${i + 1}.png`}
                      onClick={(e) => e.stopPropagation()}
                      className="w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-sm hover:bg-white transition-colors cursor-pointer"
                      title="Download"
                    >
                      <Download className="w-3.5 h-3.5 text-foreground" />
                    </a>
                    {onBranch && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onBranch(img.url, img.variantLabel)
                        }}
                        className="w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-sm hover:bg-white transition-colors cursor-pointer"
                        title="Branch: edit this design"
                      >
                        <GitBranch className="w-3.5 h-3.5 text-foreground" />
                      </button>
                    )}
                  </div>
                  {img.variantLabel && (
                    <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/85 backdrop-blur-sm text-foreground/80 shadow-sm opacity-0 group-hover/img:opacity-100 transition-opacity duration-200">
                      {img.variantLabel}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Chips — only on the latest generation-phase assistant message */}
          {!isQA && isLatest && message.chips && message.chips.length > 0 && onChipClick && (
            <div className="flex flex-wrap gap-2 pt-0.5">
              {message.chips.map((chip) => (
                <button
                  type="button"
                  key={`${message.id}-${chip}`}
                  onClick={() => onChipClick(chip)}
                  className={cn(
                    'h-8 px-4 rounded-full text-[13px] font-medium',
                    'border border-border bg-card text-foreground/70',
                    'hover:border-foreground/30 hover:text-foreground hover:bg-muted/50',
                    'transition-all duration-150 cursor-pointer active:scale-[0.97]',
                  )}
                >
                  {chip}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded design"
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
        >
          <button
            type="button"
            aria-label="Close expanded design"
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setLightboxImage(null)}
          />
          <div className="relative z-10 max-w-2xl w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxImage}
              alt="Expanded design"
              className="w-full rounded-2xl shadow-2xl"
            />
            <div className="absolute top-3 right-3 flex gap-2">
              <a
                href={lightboxImage}
                download="evol-design.png"
                className="w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-sm hover:bg-white transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-foreground" />
              </a>
              <button
                type="button"
                aria-label="Close expanded design"
                onClick={() => setLightboxImage(null)}
                className="w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-sm hover:bg-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 text-foreground" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
