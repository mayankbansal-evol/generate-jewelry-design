'use client'

import { ArrowRight, ChevronDown, GitBranch, X } from 'lucide-react'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { useJewelryStore } from '@/stores/jewelryStore'
import type { ConversationMode } from '@/types'

export default function BranchModal() {
  const { pendingBranchImage, closeBranchModal, startBranchedConversation } = useJewelryStore()

  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState<ConversationMode>('fast')
  const [focused, setFocused] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-grow textarea
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [prompt])

  if (!pendingBranchImage) return null

  const canSubmit = prompt.trim().length > 0

  const handleClose = () => {
    setPrompt('')
    setMode('fast')
    closeBranchModal()
  }

  const handleSubmit = () => {
    if (!canSubmit) return
    startBranchedConversation(
      pendingBranchImage.url,
      pendingBranchImage.variantLabel,
      mode,
      prompt.trim(),
    )
    setPrompt('')
    setMode('fast')
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 animate-fade-in">
      <button
        type="button"
        aria-label="Close branch dialog"
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={handleClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="branch-dialog-title"
        className="relative z-10 bg-background rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col sm:flex-row animate-fade-up"
      >
        {/* ── Left: image preview ───────────────────────────────── */}
        <div className="sm:w-[45%] aspect-square relative bg-muted shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pendingBranchImage.url}
            alt={pendingBranchImage.variantLabel || 'Design'}
            className="w-full h-full object-cover"
          />
          {pendingBranchImage.variantLabel && (
            <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/85 backdrop-blur-sm text-foreground/80 shadow-sm">
              {pendingBranchImage.variantLabel}
            </div>
          )}
        </div>

        {/* ── Right: form ───────────────────────────────────────── */}
        <div className="flex-1 flex flex-col p-5 sm:p-6 gap-4 relative">
          {/* Close button */}
          <button
            type="button"
            aria-label="Close branch dialog"
            onClick={handleClose}
            className="absolute top-4 right-4 w-7 h-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header */}
          <div>
            <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground mb-1.5">
              <GitBranch className="w-3.5 h-3.5" />
              Branch from this design
            </div>
            <h2
              id="branch-dialog-title"
              className="text-[15px] font-semibold text-foreground leading-snug pr-8"
            >
              What would you like to change?
            </h2>
          </div>

          {/* Textarea */}
          <div
            className={cn(
              'rounded-xl border bg-card px-4 py-3 transition-all duration-150',
              focused
                ? 'border-foreground/25 shadow-[0_0_0_3px_color-mix(in_srgb,var(--foreground)_5%,transparent)]'
                : 'border-border',
            )}
          >
            <textarea
              ref={textareaRef}
              autoFocus
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="Describe what you'd like to change..."
              rows={3}
              className="w-full resize-none bg-transparent outline-none text-foreground text-sm placeholder:text-muted-foreground/50 leading-relaxed min-h-[72px] max-h-40 overflow-y-auto"
            />
          </div>

          {/* Mode selector */}
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-muted-foreground shrink-0">Mode</span>
            <div className="relative">
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as ConversationMode)}
                className={cn(
                  'appearance-none h-8 pl-3 pr-7 rounded-lg text-[12px] font-medium border cursor-pointer outline-none transition-all duration-150',
                  mode === 'design'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-transparent text-foreground/60 border-border hover:border-foreground/30 hover:text-foreground',
                )}
              >
                <option value="fast">Fast Mode</option>
                <option value="design">Design Mode</option>
              </select>
              <ChevronDown
                className={cn(
                  'pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3',
                  mode === 'design' ? 'text-background' : 'text-foreground/40',
                )}
              />
            </div>
          </div>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              className="h-9 px-4 rounded-xl text-[13px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-all duration-150 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canSubmit}
              className={cn(
                'h-9 px-4 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition-all duration-150',
                canSubmit
                  ? 'bg-foreground text-background hover:opacity-80 cursor-pointer active:scale-95 shadow-sm'
                  : 'bg-muted text-muted-foreground cursor-not-allowed',
              )}
            >
              Start
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
