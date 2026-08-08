'use client'

import { History, Plus } from 'lucide-react'
import Image from 'next/image'
import { useEffect } from 'react'
import BranchModal from '@/components/BranchModal'
import ChatScreen from '@/components/ChatScreen'
import HistoryDrawer from '@/components/HistoryDrawer'
import PromptInput from '@/components/PromptInput'
import { cn } from '@/lib/utils'
import { useJewelryStore } from '@/stores/jewelryStore'
import type { ConversationMode } from '@/types'

export default function JewelryBuilder() {
  const {
    view,
    drawerOpen,
    activeConversationId,
    setDrawerOpen,
    startNewConversation,
    reset,
    hydrate,
  } = useJewelryStore()

  useEffect(() => {
    hydrate()
  }, [hydrate])

  const isHome = view === 'home'
  const isChat = view === 'chat' && activeConversationId

  return (
    <main className="relative flex h-screen flex-col overflow-hidden bg-background">
      <HistoryDrawer />
      <BranchModal />

      {/* ── Signature gold aura (home only) ─────────────────────── */}
      {isHome && (
        <>
          <div className="aura" aria-hidden="true" />
          <div className="grain" aria-hidden="true" />
        </>
      )}

      {/* ── Header ──────────────────────────────────────────────── */}
      <header className="relative z-30 w-full shrink-0 px-5 pb-3 pt-5 sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <button
            type="button"
            onClick={() => reset()}
            aria-label="EVOL Jewels — home"
            className="cursor-pointer opacity-90 transition-opacity hover:opacity-100"
          >
            <Image
              src="/evol-logo.webp"
              alt="EVOL Jewels"
              width={74}
              height={29}
              className="object-contain"
              style={{ height: 'auto' }}
              priority
            />
          </button>

          <div className="flex items-center gap-1.5">
            {isChat && (
              <button
                type="button"
                onClick={() => reset()}
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card/70 px-3.5 text-[13px] font-medium text-foreground/70 backdrop-blur-sm transition-all duration-200 hover:border-gold/40 hover:text-foreground"
                title="Start a new design"
              >
                <Plus className="size-4" />
                New
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(!drawerOpen)}
              className={cn(
                'flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium backdrop-blur-sm transition-all duration-200',
                drawerOpen
                  ? 'border-transparent bg-foreground text-background'
                  : 'border-border bg-card/70 text-foreground/70 hover:border-gold/40 hover:text-foreground',
              )}
              title="History"
            >
              <History className="size-4" />
              History
            </button>
          </div>
        </div>
      </header>

      {/* ── Content ─────────────────────────────────────────────── */}
      <div className="relative z-10 flex-1 overflow-hidden">
        {isHome && (
          <div className="flex h-full flex-col items-center justify-center overflow-y-auto px-4 py-6 sm:px-6">
            <div className="flex w-full max-w-2xl flex-col items-center">
              {/* Headline */}
              <h1 className="animate-fade-up text-center text-[clamp(1.85rem,4.4vw,2.85rem)] font-medium leading-[1.12] tracking-tight text-foreground">
                What would you like to design?
              </h1>

              {/* Subheading */}
              <p
                className="animate-fade-up mt-4 max-w-md text-center text-[15px] leading-relaxed text-muted-foreground"
                style={{ animationDelay: '80ms' }}
              >
                Describe a piece and get three directions to refine into the one.
              </p>

              {/* Composer */}
              <div className="animate-rise mt-10 w-full" style={{ animationDelay: '160ms' }}>
                <PromptInput
                  onSubmit={(d, mode: ConversationMode) => startNewConversation(d, mode)}
                  isLoading={false}
                />
              </div>
            </div>
          </div>
        )}
        {isChat && <ChatScreen />}
      </div>
    </main>
  )
}
