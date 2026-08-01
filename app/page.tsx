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
    <main className="h-screen bg-background flex flex-col overflow-hidden">
      <HistoryDrawer />
      <BranchModal />

      {/* ── Header ──────────────────────────────────────────────── */}
      <header className="w-full shrink-0 z-30 px-5 sm:px-8 pt-6 pb-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          {/* Left: logo */}
          <Image
            src="/evol-logo.webp"
            alt="EVOL Jewels"
            width={68}
            height={27}
            className="object-contain"
            priority
          />

          {/* Right: actions */}
          <div className="flex items-center gap-1">
            {isChat && (
              <button
                type="button"
                onClick={() => reset()}
                className="h-8 px-3 rounded-lg flex items-center gap-1.5 text-[12px] font-medium tracking-wide text-foreground/40 hover:text-foreground hover:bg-foreground/5 transition-all duration-150 cursor-pointer"
                title="Start new"
              >
                <Plus className="w-[13px] h-[13px]" />
                New
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(!drawerOpen)}
              className={cn(
                'h-8 px-3 rounded-lg flex items-center gap-1.5 text-[12px] font-medium tracking-wide transition-all duration-150 cursor-pointer',
                drawerOpen
                  ? 'bg-foreground text-background'
                  : 'text-foreground/40 hover:text-foreground hover:bg-foreground/5',
              )}
              title="History"
            >
              <History className="w-[13px] h-[13px]" />
              History
            </button>
          </div>
        </div>
      </header>

      {/* ── Content ────────────────────────────────────────────── */}
      <div className="flex-1 overflow-hidden relative">
        {isHome && (
          <div className="h-full flex items-center justify-center px-4 sm:px-6">
            <PromptInput
              onSubmit={(d, mode: ConversationMode) => startNewConversation(d, mode)}
              isLoading={false}
            />
          </div>
        )}
        {isChat && <ChatScreen />}
      </div>
    </main>
  )
}
