'use client'

import { ArrowUp, ListChecks, Mic, MicOff, Zap } from 'lucide-react'
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { cn } from '@/lib/utils'
import type { ConversationMode } from '@/types'

const QUICK_PICKS = ['Ring', 'Necklace', 'Earrings', 'Bracelet', 'Anklet', 'Pendant']

// Web Speech API type augmentation
interface ISpeechRecognitionEvent extends Event {
  resultIndex: number
  results: SpeechRecognitionResultList
}

interface ISpeechRecognition extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  stop(): void
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: Event) => void) | null
  onresult: ((event: ISpeechRecognitionEvent) => void) | null
}

interface ISpeechRecognitionConstructor {
  new (): ISpeechRecognition
}

declare global {
  interface Window {
    SpeechRecognition: ISpeechRecognitionConstructor
    webkitSpeechRecognition: ISpeechRecognitionConstructor
  }
}

interface PromptInputProps {
  onSubmit: (description: string, mode: ConversationMode) => void
  isLoading?: boolean
  variant?: 'home' | 'chat' // chat: hides heading + chips + mode selector
  placeholder?: string
  conversationMode?: ConversationMode // read-only badge shown in chat variant
}

const subscribeToBrowserCapabilities = () => () => {}

const getBrowserSupportsVoice = () =>
  Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

export default function PromptInput({
  onSubmit,
  isLoading,
  variant = 'home',
  placeholder,
  conversationMode,
}: PromptInputProps) {
  const isChat = variant === 'chat'
  const [value, setValue] = useState('')
  const [mode, setMode] = useState<ConversationMode>('fast')
  const [isListening, setIsListening] = useState(false)
  const browserSupportsVoice = useSyncExternalStore(
    subscribeToBrowserCapabilities,
    getBrowserSupportsVoice,
    () => false,
  )
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const recognitionRef = useRef<ISpeechRecognition | null>(null)

  // Focus textarea on mount
  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  // Auto-grow textarea
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = value ? `${el.scrollHeight}px` : 'auto'
  }, [value])

  const handleChipClick = (label: string) => {
    setValue(`A ${label.toLowerCase()} — `)
    textareaRef.current?.focus()
  }

  const handleSubmit = () => {
    const trimmed = value.trim()
    if (!trimmed || isLoading) return
    onSubmit(trimmed, mode)
    setValue('')
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop()
    recognitionRef.current = null
    setIsListening(false)
  }, [])

  const startListening = useCallback(() => {
    const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognitionAPI) return

    const recognition = new SpeechRecognitionAPI()
    recognition.continuous = false
    recognition.interimResults = true
    recognition.lang = 'en-US'

    let finalTranscript = ''

    recognition.onstart = () => {
      setIsListening(true)
      finalTranscript = ''
    }

    recognition.onresult = (event: ISpeechRecognitionEvent) => {
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results.item(i)
        const alternative = result.item(0)
        if (!alternative) continue
        const transcript = alternative.transcript
        if (result.isFinal) {
          finalTranscript += transcript
        } else {
          interim = transcript
        }
      }
      setValue(finalTranscript + interim)
    }

    recognition.onend = () => {
      setIsListening(false)
      recognitionRef.current = null
      if (finalTranscript) {
        setValue(finalTranscript)
      }
      textareaRef.current?.focus()
    }

    recognition.onerror = () => {
      setIsListening(false)
      recognitionRef.current = null
    }

    recognitionRef.current = recognition
    recognition.start()
  }, [])

  const toggleVoice = () => {
    if (isLoading) return
    if (!browserSupportsVoice) {
      alert('Voice input is not supported in this browser. Please use Chrome or Edge.')
      return
    }
    if (isListening) {
      stopListening()
    } else {
      startListening()
    }
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop()
    }
  }, [])

  const canSubmit = value.trim().length > 0 && !isLoading
  const active = isListening || value.length > 0

  return (
    <div className={cn('flex w-full flex-col', isChat ? 'gap-0' : 'max-w-2xl gap-4')}>
      {/* Composer card */}
      <div
        className={cn(
          'group relative rounded-[26px] border bg-card transition-all duration-300',
          isChat ? 'shadow-atelier' : 'shadow-float',
          active
            ? 'border-foreground/20 ring-2 ring-[color-mix(in_srgb,var(--gold)_14%,transparent)]'
            : 'border-border hover:border-foreground/15',
        )}
      >
        {/* Textarea */}
        <div className={cn('px-5', isChat ? 'pt-4' : 'pt-5')}>
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              placeholder ??
              (isChat
                ? 'Describe the next change…'
                : "Describe the piece you're imagining — metal, stones, style, the occasion…")
            }
            rows={isChat ? 1 : 3}
            disabled={isLoading}
            className={cn(
              'w-full resize-none bg-transparent leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/60 disabled:cursor-not-allowed disabled:opacity-70',
              isChat ? 'max-h-40 min-h-[24px] text-[15px]' : 'max-h-56 min-h-[76px] text-base',
            )}
          />
        </div>

        {/* Control bar */}
        <div className="flex items-center justify-between gap-2 px-3 pb-3 pt-1">
          {/* Left cluster */}
          <div className="flex items-center gap-2">
            {!isChat ? (
              <div className="flex items-center gap-1 rounded-full border border-border bg-muted/50 p-1">
                <button
                  type="button"
                  onClick={() => setMode('fast')}
                  aria-pressed={mode === 'fast'}
                  title="Fast — generate straight away"
                  className={cn(
                    'flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-all duration-200',
                    mode === 'fast'
                      ? 'bg-card text-foreground shadow-atelier'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Zap className="size-3.5" />
                  Fast
                </button>
                <button
                  type="button"
                  onClick={() => setMode('plan')}
                  aria-pressed={mode === 'plan'}
                  title="Plan — answer a few quick questions first"
                  className={cn(
                    'flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-all duration-200',
                    mode === 'plan'
                      ? 'bg-card text-foreground shadow-atelier'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <ListChecks className="size-3.5" />
                  Plan
                </button>
              </div>
            ) : (
              conversationMode && (
                <span
                  className={cn(
                    'flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground',
                  )}
                >
                  {conversationMode === 'plan' ? (
                    <ListChecks className="size-3" />
                  ) : (
                    <Zap className="size-3" />
                  )}
                  {conversationMode === 'plan' ? 'Plan mode' : 'Fast mode'}
                </span>
              )
            )}
          </div>

          {/* Right cluster */}
          <div className="flex items-center gap-2">
            {/* Mic */}
            <button
              type="button"
              onClick={toggleVoice}
              disabled={isLoading}
              aria-label={isListening ? 'Stop listening' : 'Start voice input'}
              title={
                isListening
                  ? 'Stop listening'
                  : browserSupportsVoice
                    ? 'Speak your design'
                    : 'Voice not supported in this browser'
              }
              className={cn(
                'flex size-9 cursor-pointer items-center justify-center rounded-full border transition-all duration-200',
                (!browserSupportsVoice || isLoading) && 'opacity-40',
                isListening
                  ? 'animate-pulse border-foreground bg-foreground text-background'
                  : 'border-border bg-transparent text-muted-foreground hover:border-foreground/30 hover:text-foreground',
              )}
            >
              {isListening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            </button>

            {/* Send */}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canSubmit}
              aria-label="Generate designs"
              title="Generate designs"
              className={cn(
                'flex size-10 items-center justify-center rounded-full transition-all duration-200',
                canSubmit
                  ? 'cursor-pointer bg-gold text-white shadow-atelier hover:bg-gold-dark active:scale-95'
                  : 'cursor-not-allowed bg-muted text-muted-foreground/50',
              )}
            >
              <ArrowUp className="size-[18px]" strokeWidth={2.4} />
            </button>
          </div>
        </div>
      </div>

      {/* Quick picks — home only */}
      {!isChat && (
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          {QUICK_PICKS.map((label) => {
            const isActive = value.toLowerCase().includes(label.toLowerCase())
            return (
              <button
                key={label}
                type="button"
                onClick={() => handleChipClick(label)}
                className={cn(
                  'h-9 cursor-pointer rounded-full border px-4 text-[13px] font-medium backdrop-blur-sm transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/40',
                  isActive
                    ? 'border-foreground/25 bg-muted text-foreground'
                    : 'border-border bg-card/60 text-muted-foreground hover:border-foreground/25 hover:text-foreground',
                )}
              >
                {label}
              </button>
            )
          })}
        </div>
      )}

      {/* Voice status hint */}
      {isListening && (
        <p className="animate-fade-in text-center text-xs text-muted-foreground">
          Listening… describe your design aloud
        </p>
      )}
    </div>
  )
}
