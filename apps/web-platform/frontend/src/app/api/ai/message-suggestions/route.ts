import { type NextRequest, NextResponse } from 'next/server'
import { isSameOriginRequest } from '@/lib/csrf'
import { z } from 'zod'
import {
  AI_COMPLETION_BUDGET,
  formatUntrustedSections,
  loadOptionalMemoriesContext,
  optionalString,
  UNTRUSTED_CONTEXT_INSTRUCTION,
  withAiRouteAuth,
} from '@/lib/ai/route-helpers'
import { AI_PROVIDER_PROFILES, extractAiJson, generateAiResponse } from '@/lib/ai/providers'
import { logAiUsage } from '@/lib/ai/usage-log'

// Validation schema
const messageSuggestionsSchema = z.object({
  context: optionalString(1000),
})

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    return await withAiRouteAuth(async (req, { userId, supabase }) => {

    // 3. Parse and validate request
    const body = await req.json()
    const validated = messageSuggestionsSchema.parse(body)
    const { coupleId, memoriesContext } = await loadOptionalMemoriesContext(
      supabase,
      userId,
      validated.context || 'message',
      4
    )

    const systemPrompt = `Generate 5 romantic message suggestions. Return JSON array of strings. Be sweet, thoughtful, and appropriate for the context. Return JSON only. ${UNTRUSTED_CONTEXT_INSTRUCTION}`
    const userPrompt = `Generate message suggestions based on:\n${formatUntrustedSections([
      ['Message Context', validated.context || 'a loving couple'],
      ['Permitted Relationship Memories', memoriesContext],
    ])}`

    const generated = await generateAiResponse({
      allowedProviders: AI_PROVIDER_PROFILES.relationshipWriting,
      maxTokens: AI_COMPLETION_BUDGET,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    })
    let suggestions: string[]
    try {
      suggestions = z.array(z.string()).parse(JSON.parse(extractAiJson(generated.content)))
    } catch (error) {
      console.error('Message suggestions AI response parsing failed:', error)
      return NextResponse.json({ error: 'AI service returned an invalid response.' }, { status: 502 })
    }

    void logAiUsage({
      userId,
      coupleId,
      endpoint: 'message-suggestions',
      provider: generated.provider,
      status: 'success',
      promptLength: systemPrompt.length + userPrompt.length,
      responseLength: generated.content.length,
    })

    return NextResponse.json({ suggestions })

    })(req)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.issues },
        { status: 400 }
      )
    }

    console.error('Message Suggestions error')
    return NextResponse.json({ error: 'Failed to generate suggestions' }, { status: 500 })
  }
}
