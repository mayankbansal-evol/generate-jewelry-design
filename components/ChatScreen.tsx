'use client'

import { GitBranch } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import MessageBubble from '@/components/MessageBubble'
import PromptInput from '@/components/PromptInput'
import { getActiveConversation, useJewelryStore } from '@/stores/jewelryStore'
import type { ChatMessage, GeneratedImage, JewelryParams } from '@/types'

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export default function ChatScreen() {
  const {
    isGenerating,
    setIsGenerating,
    error,
    setError,
    addMessage,
    updateLastAssistantMessage,
    setCurrentParams,
    persistActiveConversation,
    openBranchModal,
  } = useJewelryStore()

  const activeConversation = useJewelryStore(getActiveConversation)
  const scrollRef = useRef<HTMLDivElement>(null)
  const hasTriggeredInitial = useRef(false)

  const messages = useMemo(() => activeConversation?.messages ?? [], [activeConversation?.messages])
  const lastMessageIsLoading = messages.at(-1)?.isLoading

  // Index of the last non-loading generation-phase assistant message (for chips)
  const lastGenerationIdx = messages.reduce<number>(
    (acc, m, i) => (m.role === 'assistant' && !m.isLoading && m.phase === 'generation' ? i : acc),
    -1,
  )

  // ── Auto-scroll on new messages ───────────────────────────────
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages.length, lastMessageIsLoading])

  // ── Trigger initial message on conversation load ──────────────
  useEffect(() => {
    if (!activeConversation || hasTriggeredInitial.current) return
    hasTriggeredInitial.current = true

    // Branched conversations: auto-trigger edit if first message exists from modal
    const firstMessage = activeConversation.messages[0]

    if (activeConversation.sourceImage) {
      if (activeConversation.messages.length === 1 && firstMessage?.role === 'user') {
        handleEdit(firstMessage.content)
      }
      return
    }

    if (activeConversation.messages.length === 1 && firstMessage?.role === 'user') {
      const firstPrompt = firstMessage.content
      if (activeConversation.mode === 'design') {
        handleDesignChat(firstPrompt, [])
      } else {
        handleGenerate(firstPrompt)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConversation?.id])

  // ── Generate images (Fast Mode + final step of Design Mode) ──
  const handleGenerate = useCallback(
    async (prompt: string, finalPrompt?: string) => {
      setIsGenerating(true)
      setError(null)

      addMessage({
        id: generateId(),
        role: 'assistant',
        content: '',
        isLoading: true,
        phase: 'generation',
        timestamp: Date.now(),
      })

      // Build chat history for context (Fast Mode follow-ups)
      const chatHistory = messages
        .filter((m) => !m.isLoading && m.content)
        .map((m) => ({ role: m.role, content: m.content }))

      try {
        const body = finalPrompt
          ? { finalPrompt }
          : { prompt, chatHistory: chatHistory.length > 1 ? chatHistory : undefined }

        const res = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        if (!res.ok) {
          const data = await res.json()
          throw new Error(data.error ?? 'Generation failed')
        }
        const { text, images, params, chips } = (await res.json()) as {
          text: string
          images: GeneratedImage[]
          params: JewelryParams
          chips: string[]
        }
        updateLastAssistantMessage({
          isLoading: false,
          content: text,
          images,
          chips,
          phase: 'generation',
        })
        setCurrentParams(params)
        await persistActiveConversation()
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Image generation failed')
        updateLastAssistantMessage({
          isLoading: false,
          content: 'Sorry, something went wrong. Please try again.',
          phase: 'generation',
        })
        await persistActiveConversation()
      } finally {
        setIsGenerating(false)
      }
    },
    [
      messages,
      setIsGenerating,
      setError,
      addMessage,
      updateLastAssistantMessage,
      setCurrentParams,
      persistActiveConversation,
    ],
  )

  // ── Design Mode: Q&A loop ─────────────────────────────────────
  const handleDesignChat = useCallback(
    async (userMessage: string, priorMessages: ChatMessage[]) => {
      setIsGenerating(true)
      setError(null)

      // Optimistic Q&A loading bubble
      addMessage({
        id: generateId(),
        role: 'assistant',
        content: '',
        isLoading: true,
        phase: 'qa',
        timestamp: Date.now(),
      })

      // Only pass Q&A phase messages as history (skip generation-phase image messages)
      const qaHistory = priorMessages
        .filter((m) => !m.isLoading && m.content && m.phase !== 'generation')
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

      try {
        const res = await fetch('/api/design-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: qaHistory, userMessage }),
        })
        if (!res.ok) {
          const data = await res.json()
          throw new Error(data.error ?? 'Design chat failed')
        }

        const result = (await res.json()) as {
          type: 'question' | 'ready'
          content: string
          finalPrompt?: string
        }

        if (result.type === 'question') {
          // Still gathering info — show the question as a Q&A bubble
          updateLastAssistantMessage({ isLoading: false, content: result.content, phase: 'qa' })
          await persistActiveConversation()
          setIsGenerating(false)
        } else {
          // Model is satisfied — show transition message then generate
          updateLastAssistantMessage({ isLoading: false, content: result.content, phase: 'qa' })
          await persistActiveConversation()
          setIsGenerating(false)
          // Kick off image generation with the assembled finalPrompt
          await handleGenerate('', result.finalPrompt)
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Design chat failed')
        updateLastAssistantMessage({
          isLoading: false,
          content: 'Sorry, something went wrong. Please try again.',
          phase: 'qa',
        })
        await persistActiveConversation()
        setIsGenerating(false)
      }
    },
    [
      setIsGenerating,
      setError,
      addMessage,
      updateLastAssistantMessage,
      persistActiveConversation,
      handleGenerate,
    ],
  )

  // ── Edit an existing image (branched conversations) ───────────
  const handleEdit = useCallback(
    async (changeRequest: string) => {
      if (!activeConversation?.sourceImage) return
      setIsGenerating(true)
      setError(null)

      addMessage({
        id: generateId(),
        role: 'assistant',
        content: '',
        isLoading: true,
        phase: 'generation',
        timestamp: Date.now(),
      })

      const chatHistory = messages
        .filter((m) => !m.isLoading && m.content)
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

      try {
        const res = await fetch('/api/edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceImageUrl: activeConversation.sourceImage.url,
            changeRequest,
            chatHistory: chatHistory.length > 0 ? chatHistory : undefined,
          }),
        })
        if (!res.ok) {
          const data = await res.json()
          throw new Error(data.error ?? 'Edit failed')
        }
        const { text, images, chips } = (await res.json()) as {
          text: string
          images: { url: string; variantLabel?: string }[]
          chips: string[]
        }
        updateLastAssistantMessage({
          isLoading: false,
          content: text,
          images,
          chips,
          phase: 'generation',
        })
        await persistActiveConversation()
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Edit failed')
        updateLastAssistantMessage({
          isLoading: false,
          content: 'Sorry, something went wrong. Please try again.',
          phase: 'generation',
        })
        await persistActiveConversation()
      } finally {
        setIsGenerating(false)
      }
    },
    [
      activeConversation,
      messages,
      setIsGenerating,
      setError,
      addMessage,
      updateLastAssistantMessage,
      persistActiveConversation,
    ],
  )

  // ── Handle user submitting a message in chat ──────────────────
  const handleUserMessage = useCallback(
    (text: string) => {
      if (!text.trim() || isGenerating || !activeConversation) return

      const userMsg: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: text.trim(),
        timestamp: Date.now(),
      }
      addMessage(userMsg)

      const allMessages = [...messages, userMsg]

      // Branched conversations always use the edit flow
      if (activeConversation.sourceImage) {
        handleEdit(text.trim())
      } else if (activeConversation.mode === 'design') {
        handleDesignChat(text.trim(), allMessages)
      } else {
        handleGenerate(text.trim())
      }
    },
    [
      isGenerating,
      activeConversation,
      messages,
      addMessage,
      handleDesignChat,
      handleGenerate,
      handleEdit,
    ],
  )

  if (!activeConversation) return null

  return (
    <div className="flex flex-col h-full w-full">
      {/* ── Messages ─────────────────────────────────────────────── */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 pt-6 pb-4">
        <div className="w-full max-w-3xl mx-auto flex flex-col">
          {/* Source image banner — branched conversations */}
          {activeConversation.sourceImage && (
            <div className="flex items-center gap-3 mb-6 px-4 py-3 rounded-xl border border-border bg-card animate-fade-up">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeConversation.sourceImage.url}
                alt="Source design"
                className="w-14 h-14 rounded-lg object-cover border border-border shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground mb-0.5">
                  <GitBranch className="w-3 h-3" />
                  Branched from {activeConversation.sourceImage.variantLabel || 'design'}
                </div>
                <p className="text-[13px] text-foreground/70">
                  Describe what you&apos;d like to change
                </p>
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isLatest={i === lastGenerationIdx}
              onChipClick={(chip) => {
                if (!isGenerating) handleUserMessage(chip)
              }}
              onBranch={(url, label) => openBranchModal(url, label)}
            />
          ))}

          {/* Error banner */}
          {error && (
            <div className="animate-fade-up mb-4 flex items-start gap-3 bg-destructive/5 border border-destructive/20 rounded-xl p-4">
              <div className="flex-1 min-w-0">
                <p className="text-destructive font-semibold text-sm">Something went wrong</p>
                <p className="text-destructive/80 text-sm mt-0.5">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-destructive/50 hover:text-destructive transition-colors cursor-pointer shrink-0 text-sm"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Input ────────────────────────────────────────────────── */}
      <div className="shrink-0 px-4 sm:px-6 py-4 max-w-3xl w-full mx-auto">
        <PromptInput
          onSubmit={handleUserMessage}
          isLoading={isGenerating}
          variant="chat"
          conversationMode={activeConversation.mode}
          placeholder={
            activeConversation.sourceImage
              ? 'What would you like to change about this design...'
              : 'What more changes do you want...'
          }
        />
      </div>
    </div>
  )
}
