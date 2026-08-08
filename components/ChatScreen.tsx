'use client'

import { Brush, Check, GitBranch, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import MaskEditor from '@/components/MaskEditor'
import MessageBubble from '@/components/MessageBubble'
import PromptInput from '@/components/PromptInput'
import { getActiveConversation, getConversationImage, useJewelryStore } from '@/stores/jewelryStore'
import type {
  EditResponse,
  GenerateResponse,
  GeneratedImage,
  PlanAnswers,
  PlanQuestion,
} from '@/types'

function generateId(): string {
  return crypto.randomUUID()
}

async function responseError(response: Response, fallback: string): Promise<Error> {
  try {
    const body = (await response.json()) as { error?: unknown }
    return new Error(typeof body.error === 'string' ? body.error : fallback)
  } catch {
    return new Error(fallback)
  }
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
    setActiveImage,
    persistActiveConversation,
    openBranchModal,
  } = useJewelryStore()
  const activeConversation = useJewelryStore(getActiveConversation)
  const messages = useMemo(() => activeConversation?.messages ?? [], [activeConversation?.messages])
  const activeImage = getConversationImage(activeConversation, activeConversation?.activeImageId)
  const scrollRef = useRef<HTMLDivElement>(null)
  const triggeredConversationId = useRef<string | null>(null)
  const [maskEditorImage, setMaskEditorImage] = useState<GeneratedImage | null>(null)
  const [pendingMask, setPendingMask] = useState<{
    imageId: string
    dataUrl: string
  } | null>(null)

  const lastGenerationIndex = messages.reduce<number>(
    (latest, message, index) =>
      message.role === 'assistant' && !message.isLoading && message.images?.length ? index : latest,
    -1,
  )
  const hasGeneratedImages = messages.some((message) => Boolean(message.images?.length))
  const hasOpenPlan = messages.some(
    (message) => message.plan?.status === 'open' && message.role === 'assistant',
  )
  const needsCandidateSelection = hasGeneratedImages && !activeImage
  const lastMessageIsLoading = messages.at(-1)?.isLoading

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages.length, lastMessageIsLoading, activeConversation?.activeImageId])

  const finishWithError = useCallback(
    async (cause: unknown, fallback: string, phase: 'plan' | 'generation') => {
      const message = cause instanceof Error ? cause.message : fallback
      setError(message)
      updateLastAssistantMessage({
        isLoading: false,
        content: 'I could not complete that step. Please try again.',
        phase,
      })
      await persistActiveConversation()
    },
    [persistActiveConversation, setError, updateLastAssistantMessage],
  )

  const handleGenerate = useCallback(
    async (prompt: string) => {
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
      try {
        const response = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt }),
        })
        if (!response.ok) throw await responseError(response, 'Image generation failed')
        const result = (await response.json()) as GenerateResponse
        if (!Array.isArray(result.images) || result.images.length !== 3) {
          throw new Error('The generator did not return three design directions')
        }
        updateLastAssistantMessage({
          isLoading: false,
          content: result.text,
          images: result.images,
          chips: result.chips,
          phase: 'generation',
        })
        setCurrentParams(result.params)
        await persistActiveConversation()
      } catch (cause: unknown) {
        await finishWithError(cause, 'Image generation failed', 'generation')
      } finally {
        setIsGenerating(false)
      }
    },
    [
      addMessage,
      finishWithError,
      persistActiveConversation,
      setCurrentParams,
      setError,
      setIsGenerating,
      updateLastAssistantMessage,
    ],
  )

  const handlePlan = useCallback(
    async (prompt: string) => {
      setIsGenerating(true)
      setError(null)
      addMessage({
        id: generateId(),
        role: 'assistant',
        content: '',
        isLoading: true,
        phase: 'plan',
        timestamp: Date.now(),
      })
      try {
        const response = await fetch('/api/design-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt }),
        })
        if (!response.ok) throw await responseError(response, 'Plan Mode failed')
        const result = (await response.json()) as { summary: string; questions: PlanQuestion[] }
        if (typeof result.summary !== 'string' || !Array.isArray(result.questions)) {
          throw new Error('Plan Mode returned an invalid question batch')
        }
        updateLastAssistantMessage({
          isLoading: false,
          content: '',
          phase: 'plan',
          plan: { summary: result.summary, questions: result.questions, status: 'open' },
        })
        await persistActiveConversation()
      } catch (cause: unknown) {
        await finishWithError(cause, 'Plan Mode failed', 'plan')
      } finally {
        setIsGenerating(false)
      }
    },
    [
      addMessage,
      finishWithError,
      persistActiveConversation,
      setError,
      setIsGenerating,
      updateLastAssistantMessage,
    ],
  )

  const handleEdit = useCallback(
    async (changeRequest: string) => {
      if (!activeImage) {
        setError('Choose one of the three designs before asking for changes.')
        return
      }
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
      try {
        const maskDataUrl =
          pendingMask?.imageId === activeImage.id ? pendingMask.dataUrl : undefined
        const response = await fetch('/api/edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceImageUrl: activeImage.url,
            sourceImageId: activeImage.id,
            changeRequest,
            ...(maskDataUrl ? { maskDataUrl } : {}),
          }),
        })
        if (!response.ok) throw await responseError(response, 'Image edit failed')
        const result = (await response.json()) as EditResponse
        const nextImage = Array.isArray(result.images) ? result.images[0] : undefined
        if (!nextImage) throw new Error('The edit returned no image')
        updateLastAssistantMessage({
          isLoading: false,
          content: result.text,
          images: result.images,
          chips: result.chips,
          phase: 'generation',
        })
        setActiveImage(nextImage.id)
        setPendingMask(null)
        await persistActiveConversation()
      } catch (cause: unknown) {
        await finishWithError(cause, 'Image edit failed', 'generation')
      } finally {
        setIsGenerating(false)
      }
    },
    [
      activeImage,
      addMessage,
      finishWithError,
      pendingMask,
      persistActiveConversation,
      setActiveImage,
      setError,
      setIsGenerating,
      updateLastAssistantMessage,
    ],
  )

  const handlePlanSubmit = useCallback(
    (answers: PlanAnswers, compiledPrompt: string) => {
      if (isGenerating) return
      updateLastAssistantMessage({
        plan: {
          summary: messages.find((message) => message.plan?.status === 'open')?.plan?.summary ?? '',
          questions:
            messages.find((message) => message.plan?.status === 'open')?.plan?.questions ?? [],
          answers,
          status: 'submitted',
        },
      })
      addMessage({
        id: generateId(),
        role: 'user',
        content: 'These choices feel right. Show me three design directions.',
        timestamp: Date.now(),
      })
      void handleGenerate(compiledPrompt)
    },
    [addMessage, handleGenerate, isGenerating, messages, updateLastAssistantMessage],
  )

  const handleUserMessage = useCallback(
    (text: string) => {
      const prompt = text.trim()
      if (!prompt || isGenerating || !activeConversation) return
      if (hasOpenPlan) {
        setError('Complete the design choices above before continuing.')
        return
      }
      if (needsCandidateSelection) {
        setError('Choose one of the three designs before asking for changes.')
        return
      }
      addMessage({ id: generateId(), role: 'user', content: prompt, timestamp: Date.now() })
      if (activeImage) void handleEdit(prompt)
      else void handleGenerate(prompt)
    },
    [
      activeConversation,
      activeImage,
      addMessage,
      handleEdit,
      handleGenerate,
      hasOpenPlan,
      isGenerating,
      needsCandidateSelection,
      setError,
    ],
  )

  useEffect(() => {
    if (!activeConversation || triggeredConversationId.current === activeConversation.id) return
    triggeredConversationId.current = activeConversation.id
    const firstMessage = activeConversation.messages[0]
    if (activeConversation.messages.length !== 1 || firstMessage?.role !== 'user') return
    if (activeConversation.sourceImage) void handleEdit(firstMessage.content)
    else if (activeConversation.mode === 'plan') void handlePlan(firstMessage.content)
    else void handleGenerate(firstMessage.content)
  }, [activeConversation, handleEdit, handleGenerate, handlePlan])

  if (!activeConversation) return null

  const inputDisabled = isGenerating || hasOpenPlan || needsCandidateSelection
  const inputPlaceholder = hasOpenPlan
    ? 'Complete the design choices above to continue'
    : pendingMask
      ? 'Describe what should change inside the selected area...'
      : needsCandidateSelection
        ? 'Choose one design above to continue'
        : activeImage
          ? 'Describe the next change to this design...'
          : 'Describe your jewelry design...'

  return (
    <div className="flex h-full w-full flex-col">
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pb-4 pt-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-4xl flex-col">
          {activeConversation.sourceImage && (
            <div className="mb-6 flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 animate-fade-up">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeConversation.sourceImage.url}
                alt="Source jewelry design"
                className="size-14 shrink-0 rounded-xl border border-border object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <GitBranch className="size-3" />
                  New branch
                </div>
                <p className="text-[13px] text-foreground/70">
                  Building independently from{' '}
                  {activeConversation.sourceImage.variantLabel ?? 'the selected design'}
                </p>
              </div>
            </div>
          )}

          {messages.map((message, index) => (
            <MessageBubble
              key={message.id}
              message={message}
              activeImageId={activeConversation.activeImageId}
              isLatest={index === lastGenerationIndex}
              onPlanSubmit={handlePlanSubmit}
              onChipClick={handleUserMessage}
              onSelectImage={(image) => {
                if (isGenerating) return
                setActiveImage(image.id)
                if (pendingMask?.imageId !== image.id) setPendingMask(null)
                setError(null)
                void persistActiveConversation()
              }}
              onMaskImage={(image) => setMaskEditorImage(image)}
              onBranch={(url, label) => openBranchModal(url, label)}
            />
          ))}

          {error && (
            <div className="mb-4 flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-4 animate-fade-up">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-destructive">That step needs attention</p>
                <p className="mt-0.5 text-sm text-destructive/80">{error}</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => setError(null)}
                className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-destructive/60 hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="size-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-4xl shrink-0 px-4 py-4 sm:px-6">
        {needsCandidateSelection && (
          <div className="mb-2 flex min-h-11 items-center justify-center gap-2 rounded-full border border-foreground/12 bg-foreground/[0.04] px-4 text-xs font-medium text-foreground/70">
            <Check className="size-3.5 text-gold-dark" />
            Select one direction above. Every next edit will use only that image.
          </div>
        )}
        {pendingMask && (
          <div className="mb-2 flex min-h-11 items-center justify-between gap-3 rounded-full border border-foreground/15 bg-foreground/5 px-4 text-xs font-medium">
            <span className="flex items-center gap-2">
              <Brush className="size-3.5" />
              Precision selection attached to your next edit
            </span>
            <button
              type="button"
              onClick={() => setPendingMask(null)}
              className="cursor-pointer text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
          </div>
        )}
        <PromptInput
          onSubmit={(text) => handleUserMessage(text)}
          isLoading={inputDisabled}
          variant="chat"
          conversationMode={activeConversation.mode}
          placeholder={inputPlaceholder}
        />
      </div>

      {maskEditorImage && (
        <MaskEditor
          imageUrl={maskEditorImage.url}
          onCancel={() => setMaskEditorImage(null)}
          onApply={(dataUrl) => {
            setActiveImage(maskEditorImage.id)
            setPendingMask({ imageId: maskEditorImage.id, dataUrl })
            setMaskEditorImage(null)
          }}
        />
      )}
    </div>
  )
}
