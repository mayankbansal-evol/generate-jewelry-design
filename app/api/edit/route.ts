import { type NextRequest, NextResponse } from 'next/server'
import OpenAI, { toFile } from 'openai'
import { IMAGE_MODEL, VISION_MODEL } from '@/lib/models'

export const maxDuration = 120

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

// ── Vision prompt: read image + merge changes ─────────────────────
const VISION_PROMPT = `
You are a jewelry design analyst for Evol Jewels, a lab-grown diamond brand.

You will be given an image of a jewelry piece and a customer's change request.
Your job is to:
1. Read the existing design from the image in full detail (type, metal, finish, gemstone, setting, style, proportions, any distinctive elements)
2. Apply ONLY the requested changes — preserve everything else exactly
3. Output a complete, precise description of the FINAL desired design for photorealistic image editing

BRAND RULES:
- Metal must be: White Gold, Yellow Gold, Rose Gold, or Silver

OUTPUT — respond ONLY with this JSON in a code fence, no other text:

\`\`\`json
{
  "text": "<1-2 sentence warm response acknowledging what you're changing and what's being preserved>",
  "editPrompt": "<2-3 sentence exhaustive description of the final jewelry piece — include: type, metal color and finish, gemstone type/cut/size/setting, band/chain details, overall style, and any distinctive design elements. Written as a complete picture of the final result, not as instructions>",
  "chips": ["<suggestion 1>", "<suggestion 2>", "<suggestion 3>"]
}
\`\`\`

CHIP SUGGESTIONS: 3 short (3-5 words) further refinement ideas based on the updated design.
`

interface HistoryEntry {
  role: 'user' | 'assistant'
  content: string
}

export async function POST(req: NextRequest) {
  try {
    const {
      sourceImageUrl,
      changeRequest,
      chatHistory,
    }: {
      sourceImageUrl: string
      changeRequest: string
      chatHistory?: HistoryEntry[]
    } = await req.json()

    if (!sourceImageUrl || !changeRequest) {
      return NextResponse.json(
        { error: 'Missing sourceImageUrl or changeRequest' },
        { status: 400 },
      )
    }

    // ── Step 1: Get base64 of the source image ─────────────────
    let imageBase64: string
    if (sourceImageUrl.startsWith('data:')) {
      const encodedImage = sourceImageUrl.split(',', 2)[1]
      if (!encodedImage) {
        return NextResponse.json({ error: 'Invalid source image data URL' }, { status: 400 })
      }
      imageBase64 = encodedImage
    } else {
      const fetched = await fetch(sourceImageUrl)
      const buffer = await fetched.arrayBuffer()
      imageBase64 = Buffer.from(buffer).toString('base64')
    }

    // ── Step 2: Vision read — analyze image + merge delta ──────
    const visionMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: VISION_PROMPT },
    ]

    // Include prior conversation turns for cumulative change context
    if (chatHistory && chatHistory.length > 0) {
      for (const msg of chatHistory) {
        visionMessages.push({ role: msg.role, content: msg.content })
      }
    }

    // Final user turn: image + change request
    visionMessages.push({
      role: 'user',
      content: [
        {
          type: 'image_url',
          image_url: { url: `data:image/png;base64,${imageBase64}`, detail: 'high' },
        },
        { type: 'text', text: changeRequest },
      ],
    })

    const visionCompletion = await client.chat.completions.create({
      model: VISION_MODEL,
      messages: visionMessages,
      max_tokens: 600,
    })

    const rawContent = visionCompletion.choices[0]?.message?.content ?? ''
    const jsonMatch = rawContent.match(/```json\n([\s\S]*?)\n```/)

    let text = 'Applying your changes...'
    let editPrompt = changeRequest
    let chips = ['Try different metal', 'Add more detail', 'Simplify the design']

    const jsonPayload = jsonMatch?.[1]
    if (jsonPayload) {
      try {
        const parsed = JSON.parse(jsonPayload)
        text = parsed.text || text
        editPrompt = parsed.editPrompt || editPrompt
        chips = parsed.chips || chips
        console.log('[edit] changeRequest:', changeRequest)
        console.log('[edit] editPrompt:', editPrompt)
      } catch {
        // Use defaults
      }
    }

    // ── Step 3: Edit the image with the merged prompt ──────────
    const imageBuffer = Buffer.from(imageBase64, 'base64')
    const imageFile = await toFile(imageBuffer, 'source.png', { type: 'image/png' })

    const finalEditPrompt = `Professional jewelry photography. ${editPrompt} Clean studio photography, isolated on pure white background, soft diffused lighting, 8K ultra-sharp.`
    console.log('[edit] final image prompt:', finalEditPrompt)

    const editResult = await client.images.edit({
      model: IMAGE_MODEL,
      image: imageFile,
      prompt: finalEditPrompt,
      n: 1,
      size: '1024x1024',
    })

    const imgData = editResult.data?.[0]
    if (!imgData) {
      throw new Error('No image returned from edit')
    }

    const url = imgData.b64_json ? `data:image/png;base64,${imgData.b64_json}` : (imgData.url ?? '')

    const images = [
      {
        url,
        ...(imgData.revised_prompt ? { revisedPrompt: imgData.revised_prompt } : {}),
        variantLabel: 'Edited',
      },
    ]

    return NextResponse.json({ text, images, chips })
  } catch (err: unknown) {
    console.error('[/api/edit] Error:', err)
    const message = err instanceof Error ? err.message : 'Edit failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
