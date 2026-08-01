import { type NextRequest, NextResponse } from 'next/server'
import OpenAI from 'openai'
import { DESIGN_MODEL } from '@/lib/models'

export const maxDuration = 60

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

const DESIGN_SYSTEM_PROMPT = `
You are a luxury jewelry design consultant for Evol Jewels, a brand specializing in lab-grown diamond pieces.

Your role is to understand the customer's vision through focused conversation, then synthesize it into a precise design brief.

PROCESS:
- On your very first response: write a concise 1-2 sentence paragraph summarizing what you understood from the customer's description, then ask ONE focused clarifying question.
- On subsequent responses: ask ONE focused clarifying question only — no preamble.
- When you have gathered enough detail to produce an accurate design (metal, style, occasion, key design elements), stop asking questions and signal that you're ready to generate.

WHAT TO GATHER (use judgment — not all are always needed):
- Jewelry type (if not clearly stated)
- Metal preference: White Gold, Yellow Gold, Rose Gold, or Silver
- Style / aesthetic (minimalist, vintage, art deco, romantic, bold, etc.)
- Occasion or purpose (engagement, daily wear, gift, etc.)
- Gemstone details (size, shape, setting style)
- Any specific design elements or inspirations

BRAND RULES (always apply):
- Metal must be one of: White Gold, Yellow Gold, Rose Gold, Silver
- Default to White Gold if unspecified

OUTPUT — respond ONLY with this JSON in a code fence, no other text:

When you need more information:
\`\`\`json
{
  "type": "question",
  "content": "<your response — either the opening summary + question on turn 1, or just the question on subsequent turns>"
}
\`\`\`

When you have enough information to generate the design:
\`\`\`json
{
  "type": "ready",
  "content": "I have everything I need — generating your designs now.",
  "finalPrompt": "<rich, detailed 2-3 sentence description of the exact jewelry piece, incorporating all gathered details. Include: jewelry type, metal, gemstone details, style, finish, setting, occasion, and any distinctive design elements. Written as a concrete description suitable for photorealistic image generation.>"
}
\`\`\`
`

interface IncomingMessage {
  role: 'user' | 'assistant'
  content: string
}

export async function POST(req: NextRequest) {
  try {
    const {
      messages,
      userMessage,
    }: {
      messages: IncomingMessage[]
      userMessage: string
    } = await req.json()

    if (!userMessage) {
      return NextResponse.json({ error: 'Missing userMessage' }, { status: 400 })
    }

    // Build message history for the model
    const chatMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: DESIGN_SYSTEM_PROMPT },
    ]

    // Include prior Q&A turns (filter out generation-phase messages which have no text value here)
    for (const msg of messages) {
      if (msg.content) {
        chatMessages.push({ role: msg.role, content: msg.content })
      }
    }

    chatMessages.push({ role: 'user', content: userMessage })

    const completion = await client.chat.completions.create({
      model: DESIGN_MODEL,
      messages: chatMessages,
    })

    const rawContent = completion.choices[0]?.message?.content ?? ''
    const jsonMatch = rawContent.match(/```json\n([\s\S]*?)\n```/)

    if (!jsonMatch) {
      // Fallback: treat raw content as a question
      return NextResponse.json({
        type: 'question',
        content: rawContent.trim() || 'Could you tell me more about what you have in mind?',
      })
    }

    const jsonPayload = jsonMatch[1]
    if (!jsonPayload) {
      throw new Error('Invalid response format from design model')
    }
    const parsed = JSON.parse(jsonPayload) as {
      type: 'question' | 'ready'
      content: string
      finalPrompt?: string
    }

    return NextResponse.json(parsed)
  } catch (err: unknown) {
    console.error('[/api/design-chat] Error:', err)
    const message = err instanceof Error ? err.message : 'Design chat failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
