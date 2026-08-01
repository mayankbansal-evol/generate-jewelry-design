import { type NextRequest, NextResponse } from 'next/server'
import { interpretEditPrompt } from '@/lib/agent/jewelryAgent'
import { editOpenAIImage, parseImageDataUrl } from '@/lib/image/openaiImages'

export const maxDuration = 120

interface EditRequestBody {
  sourceImageUrl?: unknown
  sourceImageId?: unknown
  changeRequest?: unknown
  maskDataUrl?: unknown
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as EditRequestBody
    if (
      typeof body.sourceImageUrl !== 'string' ||
      typeof body.sourceImageId !== 'string' ||
      typeof body.changeRequest !== 'string' ||
      !body.changeRequest.trim()
    ) {
      return NextResponse.json(
        { error: 'A selected source image and latest change request are required' },
        { status: 400 },
      )
    }
    if (body.maskDataUrl !== undefined && typeof body.maskDataUrl !== 'string') {
      return NextResponse.json({ error: 'The edit mask is invalid' }, { status: 400 })
    }

    const source = parseImageDataUrl(body.sourceImageUrl)
    const brief = await interpretEditPrompt(
      { type: 'image', data: source.data, mimeType: source.mimeType },
      body.changeRequest.trim(),
    )
    const finalPrompt = [
      brief.editPrompt,
      'Preserve all unmentioned design details and the original composition.',
      'Photorealistic luxury jewelry product photography with accurate materials and crisp stone facets.',
    ].join(' ')
    const image = await editOpenAIImage({
      sourceDataUrl: body.sourceImageUrl,
      ...(typeof body.maskDataUrl === 'string' ? { maskDataUrl: body.maskDataUrl } : {}),
      prompt: finalPrompt,
      parentImageId: body.sourceImageId,
    })

    return NextResponse.json({ text: brief.text, images: [image], chips: brief.chips })
  } catch (error: unknown) {
    console.error('[/api/edit] Error:', error)
    const message = error instanceof Error ? error.message : 'Image edit failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
