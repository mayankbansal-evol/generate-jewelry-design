'use client'

import { ArrowRight, ChevronDown, Mic, MicOff } from 'lucide-react'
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

const QUICK_PICKS = ['Ring', 'Bracelet', 'Necklace', 'Earrings', 'Anklet', 'Brooch']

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
    setValue(`I want to design a ${label.toLowerCase()}`)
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

  return (
    <div
      className={cn('w-full flex flex-col', isChat ? 'gap-0' : 'animate-fade-up max-w-2xl gap-5')}
    >
      {/* Heading — home only */}
      {!isChat && (
        <p className="text-center text-foreground text-2xl font-bold tracking-wide">
          What kind of jewelry do you want?
        </p>
      )}

      {/* Input card */}
      <div
        className={cn(
          'w-full rounded-2xl border-2 bg-card shadow-sm transition-all duration-200',
          isListening
            ? 'border-foreground/40 shadow-[0_0_0_4px_color-mix(in_srgb,var(--foreground)_8%,transparent)]'
            : value.length > 0
              ? 'border-foreground/25 shadow-[0_0_0_4px_color-mix(in_srgb,var(--foreground)_5%,transparent)]'
              : 'border-border',
        )}
      >
        {/* Textarea + action buttons row */}
        <div className="px-5 pt-5 pb-3 flex items-end gap-3">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              placeholder ??
              (isChat ? 'What more changes do you want...' : 'Describe your jewelry design...')
            }
            rows={isChat ? 1 : 2}
            disabled={isLoading}
            className="flex-1 resize-none bg-transparent outline-none text-foreground text-base placeholder:text-muted-foreground/50 leading-relaxed min-h-[28px] max-h-48 overflow-y-auto disabled:cursor-not-allowed disabled:opacity-70"
          />

          {/* Voice + Submit buttons */}
          <div className="flex items-center gap-2 shrink-0 pb-0.5">
            {/* Mic button */}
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
                'w-10 h-10 rounded-full flex items-center justify-center border transition-all duration-200 cursor-pointer',
                (!browserSupportsVoice || isLoading) && 'opacity-40',
                isListening
                  ? 'bg-foreground text-background border-foreground shadow-sm animate-pulse'
                  : 'bg-transparent border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground',
              )}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            {/* Submit button */}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canSubmit}
              aria-label="Generate designs"
              title="Generate designs"
              className={cn(
                'w-10 h-10 rounded-full flex items-center justify-center border transition-all duration-150 cursor-pointer',
                canSubmit
                  ? 'bg-foreground text-background border-foreground hover:opacity-80 shadow-sm active:scale-95'
                  : 'bg-muted text-muted-foreground border-border cursor-not-allowed',
              )}
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode badge — chat only, read-only */}
        {isChat && conversationMode && (
          <div className="border-t border-border px-4 py-2 flex items-center justify-end">
            <span
              className={cn(
                'text-[11px] font-medium px-2 py-0.5 rounded-md',
                conversationMode === 'plan'
                  ? 'bg-foreground/10 text-foreground/70'
                  : 'text-muted-foreground/50',
              )}
            >
              {conversationMode === 'plan' ? 'Plan Mode' : 'Fast Mode'}
            </span>
          </div>
        )}

        {/* Divider + mode selector + chips row — home only */}
        {!isChat && (
          <div className="border-t border-border px-4 py-3 flex items-center gap-2 flex-wrap">
            {/* Mode selector — first in row */}
            <div className="relative shrink-0">
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as ConversationMode)}
                className={cn(
                  'appearance-none min-h-11 pl-3 pr-8 rounded-xl text-xs font-medium border cursor-pointer outline-none transition-all duration-150 focus-visible:ring-2 focus-visible:ring-foreground/30',
                  mode === 'plan'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-transparent text-foreground/60 border-border hover:border-foreground/30 hover:text-foreground',
                )}
              >
                <option value="fast">Fast Mode</option>
                <option value="plan">Plan Mode</option>
              </select>
              <ChevronDown
                className={cn(
                  'pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3',
                  mode === 'plan' ? 'text-background' : 'text-foreground/40',
                )}
              />
            </div>
            {/* Divider */}
            <span className="w-px h-4 bg-border shrink-0" />
            {QUICK_PICKS.map((label) => {
              const active = value.toLowerCase().includes(label.toLowerCase())
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => handleChipClick(label)}
                  className={cn(
                    'min-h-11 px-4 rounded-full text-xs font-medium border transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground',
                    active
                      ? 'bg-foreground/10 border-foreground/40 text-foreground'
                      : 'bg-transparent border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Voice status hint */}
      {isListening && (
        <p className="animate-fade-in text-center text-xs text-muted-foreground">
          Listening... speak your design idea
        </p>
      )}
    </div>
  )
}
