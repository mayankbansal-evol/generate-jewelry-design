'use client'

import { Brush, Check, Download, Expand, GitBranch, X } from 'lucide-react'
import { useState } from 'react'
import PlanQuestionBatch from '@/components/PlanQuestionBatch'
import { cn } from '@/lib/utils'
import type { ChatMessage, GeneratedImage, PlanAnswers } from '@/types'

interface MessageBubbleProps {
  message: ChatMessage
  activeImageId?: string | undefined
  isLatest?: boolean
  onChipClick?: (chip: string) => void
  onSelectImage?: (image: GeneratedImage) => void
  onMaskImage?: (image: GeneratedImage) => void
  onBranch?: (imageUrl: string, variantLabel?: string) => void
  onPlanSubmit?: (answers: PlanAnswers, compiledPrompt: string) => void
}

export default function MessageBubble({
  message,
  activeImageId,
  isLatest = false,
  onChipClick,
  onSelectImage,
  onMaskImage,
  onBranch,
  onPlanSubmit,
}: MessageBubbleProps) {
  const [lightboxImage, setLightboxImage] = useState<string | null>(null)

  if (message.role === 'user') {
    return (
      <div className="mb-5 flex justify-end animate-fade-up">
        <div className="max-w-[85%] rounded-[20px_20px_6px_20px] bg-foreground px-5 py-3 text-[15px] leading-relaxed text-background shadow-sm sm:max-w-[78%]">
          {message.content}
        </div>
      </div>
    )
  }

  if (message.isLoading) {
    const planLoading = message.phase === 'plan'
    return (
      <div className="mb-6 flex justify-start animate-fade-in">
        <div
          role="status"
          className="w-full space-y-3"
          aria-label={planLoading ? 'Preparing questions' : 'Creating designs'}
        >
          <div className="h-20 animate-pulse rounded-[20px_20px_20px_6px] bg-muted/70" />
          {!planLoading && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <div
                  key={index}
                  className="aspect-square animate-pulse rounded-2xl bg-muted/80"
                  style={{ animationDelay: `${index * 120}ms` }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  if (message.plan && onPlanSubmit) {
    if (message.plan.status === 'submitted') {
      return (
        <div className="mb-6 flex justify-start animate-fade-up">
          <div className="flex min-h-12 items-center gap-2 rounded-full border border-border bg-muted px-4 text-xs font-medium text-muted-foreground">
            <Check className="size-3.5 text-gold-dark" aria-hidden="true" />
            Design brief confirmed
          </div>
        </div>
      )
    }
    return (
      <div className="mb-7 w-full animate-fade-up">
        <PlanQuestionBatch batch={message.plan} onSubmit={onPlanSubmit} />
      </div>
    )
  }

  return (
    <>
      <div className="mb-7 flex justify-start animate-fade-up">
        <div className="flex w-full flex-col gap-3">
          {message.content && (
            <div className="rounded-[20px_20px_20px_6px] border border-border bg-card px-5 py-3.5 text-[15px] leading-relaxed text-foreground shadow-sm">
              {message.content}
            </div>
          )}

          {message.images && message.images.length > 0 && (
            <div
              className={cn(
                'grid gap-3',
                message.images.length === 1 ? 'max-w-sm grid-cols-1' : 'grid-cols-1 sm:grid-cols-3',
              )}
            >
              {message.images.map((image, index) => {
                const selected = image.id === activeImageId
                return (
                  <article
                    key={image.id}
                    className={cn(
                      'group relative overflow-hidden rounded-2xl border bg-muted shadow-sm transition-all duration-200',
                      selected
                        ? 'border-foreground ring-2 ring-foreground ring-offset-2 ring-offset-background'
                        : 'border-border hover:border-foreground/35 hover:shadow-lg',
                    )}
                  >
                    <div className="relative aspect-square overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={image.url}
                        alt={image.variantLabel || `Jewelry direction ${index + 1}`}
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.025] motion-reduce:transform-none"
                      />
                      <button
                        type="button"
                        aria-label={
                          selected
                            ? `${image.variantLabel ?? 'Design'} selected`
                            : `Select ${image.variantLabel ?? `design ${index + 1}`}`
                        }
                        onClick={() => onSelectImage?.(image)}
                        className="absolute inset-0 z-10 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/5" />
                      {selected && (
                        <div className="absolute left-3 top-3 z-20 flex items-center gap-1.5 rounded-full bg-foreground px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-background shadow-lg">
                          <Check className="size-3" aria-hidden="true" />
                          Current design
                        </div>
                      )}
                      <div className="absolute right-2.5 top-2.5 z-20 flex gap-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                        <button
                          type="button"
                          aria-label={`Expand ${image.variantLabel ?? 'design'}`}
                          onClick={() => setLightboxImage(image.url)}
                          className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-white/92 text-foreground shadow-md backdrop-blur-sm transition-colors hover:bg-white"
                        >
                          <Expand className="size-4" />
                        </button>
                        <a
                          href={image.url}
                          download={`evol-${image.id}.png`}
                          aria-label={`Download ${image.variantLabel ?? 'design'}`}
                          className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-white/92 text-foreground shadow-md backdrop-blur-sm transition-colors hover:bg-white"
                        >
                          <Download className="size-4" />
                        </a>
                      </div>
                    </div>
                    <div className="flex min-h-[62px] items-center justify-between gap-2 bg-card px-3.5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {image.variantLabel ?? 'Refined direction'}
                        </p>
                        <p className="mt-0.5 text-[10px] text-muted-foreground">
                          {selected ? 'Build from this image' : 'Select to continue'}
                        </p>
                      </div>
                      <div className="relative z-20 flex shrink-0 gap-1">
                        {selected && onMaskImage && (
                          <button
                            type="button"
                            aria-label="Select an area to edit"
                            title="Edit a selected area"
                            onClick={() => onMaskImage(image)}
                            className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                          >
                            <Brush className="size-4" />
                          </button>
                        )}
                        {onBranch && (
                          <button
                            type="button"
                            aria-label="Branch into a new chat"
                            title="Branch into a new chat"
                            onClick={() => onBranch(image.url, image.variantLabel)}
                            className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                          >
                            <GitBranch className="size-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          {isLatest &&
            message.chips &&
            message.chips.length > 0 &&
            onChipClick &&
            activeImageId && (
              <div className="flex flex-wrap gap-2 pt-1">
                {message.chips.map((chip) => (
                  <button
                    type="button"
                    key={`${message.id}-${chip}`}
                    onClick={() => onChipClick(chip)}
                    className="min-h-10 cursor-pointer rounded-full border border-border bg-card px-4 text-[13px] font-medium text-foreground/70 transition-colors hover:border-foreground/30 hover:bg-muted/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}
        </div>
      </div>

      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded design"
          className="fixed inset-0 z-[75] flex items-center justify-center p-6"
        >
          <button
            type="button"
            aria-label="Close expanded design"
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setLightboxImage(null)}
          />
          <div className="relative z-10 w-full max-w-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxImage}
              alt="Expanded jewelry design"
              className="w-full rounded-2xl shadow-2xl"
            />
            <button
              type="button"
              aria-label="Close expanded design"
              onClick={() => setLightboxImage(null)}
              className="absolute right-3 top-3 flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/90 text-foreground shadow-sm"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}
    </>
  )
}
