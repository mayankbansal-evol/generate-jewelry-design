import { type NextRequest, NextResponse } from 'next/server'
import { interpretGenerationPrompt } from '@/lib/agent/jewelryAgent'
import { generateOpenAIImages } from '@/lib/image/openaiImages'
import { buildSemanticVariants, buildVariantImagePrompt } from '@/lib/prompts/imageGeneration'

export const maxDuration = 120

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { prompt?: unknown }
    if (typeof body.prompt !== 'string' || !body.prompt.trim()) {
      return NextResponse.json({ error: 'A generation prompt is required' }, { status: 400 })
    }

    const brief = await interpretGenerationPrompt(body.prompt.trim())
    const variants = buildSemanticVariants(brief.params)
    const images = await generateOpenAIImages(
      variants.map((variant) => ({
        variantLabel: variant.label,
        prompt: buildVariantImagePrompt(variant.params, variant.photographyStyle),
      })),
    )

    return NextResponse.json({
      text: `${brief.text} Choose one direction to continue.`,
      images: images.map((image, index) => ({
        ...image,
        params: variants[index]?.params ?? brief.params,
      })),
      params: brief.params,
      chips: brief.chips,
    })
  } catch (error: unknown) {
    console.error('[/api/generate] Error:', error)
    const message = error instanceof Error ? error.message : 'Image generation failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
