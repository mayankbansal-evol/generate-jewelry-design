'use client'

import { ArrowRight, Check, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import type { PlanAnswers, PlanQuestionBatch as PlanQuestionBatchType } from '@/types'

interface PlanQuestionBatchProps {
  batch: PlanQuestionBatchType
  disabled?: boolean
  onSubmit: (answers: PlanAnswers, compiledPrompt: string) => void
}

const OTHER_ID = '__other__'

export default function PlanQuestionBatch({
  batch,
  disabled = false,
  onSubmit,
}: PlanQuestionBatchProps) {
  const [answers, setAnswers] = useState<PlanAnswers>(batch.answers ?? {})
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({})

  const complete = useMemo(
    () =>
      batch.questions.every((question) => {
        const selected = answers[question.id] ?? []
        if (selected.length === 0) return false
        return !selected.includes(OTHER_ID) || Boolean(customAnswers[question.id]?.trim())
      }),
    [answers, batch.questions, customAnswers],
  )

  const choose = (questionId: string, optionId: string, allowMultiple: boolean) => {
    setAnswers((current) => {
      const selected = current[questionId] ?? []
      const next = allowMultiple
        ? selected.includes(optionId)
          ? selected.filter((id) => id !== optionId)
          : [...selected, optionId]
        : [optionId]
      return { ...current, [questionId]: next }
    })
  }

  const submit = () => {
    if (!complete || disabled) return
    const normalized: PlanAnswers = {}
    const lines = batch.questions.map((question) => {
      const labels = (answers[question.id] ?? []).map((optionId) => {
        if (optionId === OTHER_ID) return customAnswers[question.id]?.trim() ?? ''
        return question.options.find((option) => option.id === optionId)?.label ?? optionId
      })
      normalized[question.id] = labels
      return `${question.question}: ${labels.join(', ')}`
    })
    onSubmit(normalized, `${batch.summary}\n${lines.join('\n')}`)
  }

  return (
    <section className="overflow-hidden rounded-[24px] border border-foreground/10 bg-card shadow-[0_18px_60px_rgba(22,18,10,0.08)]">
      <div className="border-b border-border bg-[linear-gradient(135deg,rgba(201,168,76,0.14),rgba(255,255,255,0)_65%)] px-5 py-5 sm:px-6">
        <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-dark">
          <Sparkles className="size-3.5" aria-hidden="true" />
          Plan your direction
        </div>
        <p className="max-w-2xl text-sm leading-6 text-foreground/75">{batch.summary}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          Make the key choices together. You can always refine them after the first render.
        </p>
      </div>

      <div className="divide-y divide-border">
        {batch.questions.map((question, questionIndex) => {
          const selected = answers[question.id] ?? []
          return (
            <fieldset key={question.id} disabled={disabled} className="px-5 py-5 sm:px-6">
              <legend className="flex w-full gap-3 text-sm font-semibold text-foreground">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] text-background">
                  {questionIndex + 1}
                </span>
                <span>
                  {question.question}
                  {question.allowMultiple && (
                    <span className="ml-2 text-[11px] font-normal text-muted-foreground">
                      Choose any that fit
                    </span>
                  )}
                </span>
              </legend>
              {question.helpText && (
                <p className="ml-9 mt-1 text-xs leading-5 text-muted-foreground">
                  {question.helpText}
                </p>
              )}
              <div className="ml-0 mt-4 grid gap-2 sm:ml-9 sm:grid-cols-2">
                {question.options.map((option) => {
                  const isSelected = selected.includes(option.id)
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => choose(question.id, option.id, question.allowMultiple)}
                      className={cn(
                        'min-h-14 cursor-pointer rounded-xl border px-3.5 py-3 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground',
                        isSelected
                          ? 'border-foreground bg-foreground text-background'
                          : 'border-border bg-background hover:border-foreground/35 hover:bg-muted/40',
                      )}
                    >
                      <span className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                        <span>{option.label}</span>
                        {isSelected ? (
                          <Check className="size-4" aria-hidden="true" />
                        ) : option.recommended ? (
                          <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[9px] uppercase tracking-wider text-gold-dark">
                            Recommended
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={cn(
                          'mt-1 block text-[11px] leading-4',
                          isSelected ? 'text-background/70' : 'text-muted-foreground',
                        )}
                      >
                        {option.description}
                      </span>
                    </button>
                  )
                })}
                <button
                  type="button"
                  aria-pressed={selected.includes(OTHER_ID)}
                  onClick={() => choose(question.id, OTHER_ID, question.allowMultiple)}
                  className={cn(
                    'min-h-14 cursor-pointer rounded-xl border px-3.5 py-3 text-left text-[13px] font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground',
                    selected.includes(OTHER_ID)
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-dashed border-border bg-background hover:border-foreground/35',
                  )}
                >
                  Something else
                </button>
              </div>
              {selected.includes(OTHER_ID) && (
                <label className="ml-0 mt-3 block sm:ml-9">
                  <span className="sr-only">Your answer for {question.question}</span>
                  <input
                    value={customAnswers[question.id] ?? ''}
                    onChange={(event) =>
                      setCustomAnswers((current) => ({
                        ...current,
                        [question.id]: event.target.value,
                      }))
                    }
                    placeholder="Type your own preference"
                    className="h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm outline-none transition-shadow focus:border-foreground/40 focus:ring-4 focus:ring-foreground/5"
                  />
                </label>
              )}
            </fieldset>
          )
        })}
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-border bg-muted/25 px-5 py-4 sm:px-6">
        <span className="text-xs text-muted-foreground">
          {complete ? 'Your brief is ready.' : 'Answer each question to continue.'}
        </span>
        <button
          type="button"
          disabled={!complete || disabled}
          onClick={submit}
          className={cn(
            'flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground',
            complete && !disabled
              ? 'cursor-pointer bg-foreground text-background hover:opacity-85'
              : 'cursor-not-allowed bg-muted text-muted-foreground',
          )}
        >
          Generate three directions
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}
