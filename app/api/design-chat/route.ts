import { type NextRequest, NextResponse } from 'next/server'
import { createPlanQuestions } from '@/lib/agent/jewelryAgent'

export const maxDuration = 60

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { prompt?: unknown }
    if (typeof body.prompt !== 'string' || !body.prompt.trim()) {
      return NextResponse.json({ error: 'A design prompt is required' }, { status: 400 })
    }

    const result = await createPlanQuestions(body.prompt.trim())
    return NextResponse.json(result)
  } catch (error: unknown) {
    console.error('[/api/design-chat] Error:', error)
    const message = error instanceof Error ? error.message : 'Plan Mode failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
