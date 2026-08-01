import { type NextRequest, NextResponse } from 'next/server'
import OpenAI from 'openai'
import { buildSemanticVariants, buildVariantImagePrompt } from '@/lib/prompts/imageGeneration'
import { buildRefinementMessages } from '@/lib/prompts/refine'
import type { JewelryParams } from '@/types'

export const maxDuration = 60

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

interface ChatHistoryEntry {
  role: string
  content: string
}

export async function POST(req: NextRequest) {
  try {
    const {
      currentParams,
      chatHistory,
      userMessage,
    }: {
      currentParams: JewelryParams
      chatHistory: ChatHistoryEntry[]
      userMessage: string
    } = await req.json()

    console.log('[refine] currentParams:', JSON.stringify(currentParams, null, 2))
    console.log('[refine] userMessage:', userMessage)

    if (!currentParams || !userMessage) {
      return NextResponse.json({ error: 'Missing currentParams or userMessage' }, { status: 400 })
    }

    // Step 1: Ask GPT-4o-mini to interpret the delta and produce updated params
    const messages = buildRefinementMessages(
      currentParams as unknown as Record<string, unknown>,
      chatHistory ?? [],
      userMessage,
    )

    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages,
      temperature: 0.7,
      max_tokens: 600,
    })

    const rawContent = completion.choices[0]?.message?.content ?? ''

    const jsonMatch = rawContent.match(/```json\n([\s\S]*?)\n```/)
    if (!jsonMatch) {
      throw new Error('Invalid response format from refinement model')
    }

    const jsonPayload = jsonMatch[1]
    if (!jsonPayload) {
      throw new Error('Invalid response format from refinement model')
    }
    const parsed = JSON.parse(jsonPayload) as {
      text: string
      params: JewelryParams
      chips: string[]
    }
    console.log('[refine] refined params:', JSON.stringify(parsed.params, null, 2))

    // Step 2: Generate 3 semantic variants with the updated params
    const variants = buildSemanticVariants(parsed.params)

    const results = await Promise.all(
      variants.map(async (variant) => {
        const basePrompt = buildVariantImagePrompt(variant.params, variant.photographyStyle)
        console.log(`[refine] prompt [${variant.label}]:`, basePrompt)
        const response = await client.images.generate({
          model: 'gpt-image-1.5',
          prompt: basePrompt,
          n: 1,
          size: '1024x1024',
          quality: 'high',
        })
        return { response, variant }
      }),
    )

    const images = results.map(({ response, variant }) => {
      const imgData = response.data?.[0]
      if (!imgData) {
        return { url: '', variantLabel: variant.label, params: variant.params }
      }
      const url = imgData.b64_json
        ? `data:image/png;base64,${imgData.b64_json}`
        : (imgData.url ?? '')
      return {
        url,
        ...(imgData.revised_prompt ? { revisedPrompt: imgData.revised_prompt } : {}),
        variantLabel: variant.label,
        params: variant.params,
      }
    })

    return NextResponse.json({
      text: parsed.text,
      params: parsed.params,
      chips: parsed.chips ?? [],
      images,
    })
  } catch (err: unknown) {
    console.error('[/api/refine] Error:', err)
    const message = err instanceof Error ? err.message : 'Refinement failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

// ── Build prompt for a single variant ────────────────────────────
