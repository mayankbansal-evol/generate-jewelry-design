"use client"

import { useEffect } from "react"
import { useJewelryStore } from "@/stores/jewelryStore"
import PromptInput from "@/components/PromptInput"
import ChatScreen from "@/components/ChatScreen"
import HistoryDrawer from "@/components/HistoryDrawer"
import Image from "next/image"
import { cn } from "@/lib/utils"
import { History, Plus } from "lucide-react"
import type { ConversationMode } from "@/types"
import BranchModal from "@/components/BranchModal"

export default function JewelryBuilder() {
  const {
    view,
    isHydrated,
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

  const isHome = view === "home"
  const isChat = view === "chat" && activeConversationId

  if (!isHydrated) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Image src="/evol-logo.webp" alt="EVOL Jewels" width={80} height={32} className="object-contain opacity-30" priority />
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className="w-1.5 h-1.5 rounded-full bg-foreground/20"
                style={{ animation: "bounce-dot 1.2s ease-in-out infinite", animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
        </div>
      </main>
    )
  }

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
                onClick={() => reset()}
                className="h-8 px-3 rounded-lg flex items-center gap-1.5 text-[12px] font-medium tracking-wide text-foreground/40 hover:text-foreground hover:bg-foreground/5 transition-all duration-150 cursor-pointer"
                title="Start new"
              >
                <Plus className="w-[13px] h-[13px]" />
                New
              </button>
            )}
            <button
              onClick={() => setDrawerOpen(!drawerOpen)}
              className={cn(
                "h-8 px-3 rounded-lg flex items-center gap-1.5 text-[12px] font-medium tracking-wide transition-all duration-150 cursor-pointer",
                drawerOpen
                  ? "bg-foreground text-background"
                  : "text-foreground/40 hover:text-foreground hover:bg-foreground/5",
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
            <PromptInput onSubmit={(d, mode: ConversationMode) => startNewConversation(d, mode)} isLoading={false} />
          </div>
        )}
        {isChat && <ChatScreen />}
      </div>
    </main>
  )
}
