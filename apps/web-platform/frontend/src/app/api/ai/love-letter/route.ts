import { type NextRequest, NextResponse } from 'next/server'
import { isSameOriginRequest } from '@/lib/csrf'
import { z } from 'zod'
import { logAiUsage } from '@/lib/ai/usage-log'
import { AI_PROVIDER_PROFILES, generateAiResponse } from '@/lib/ai/providers'
import {
  AI_COMPLETION_BUDGET,
  formatUntrustedSections,
  loadOptionalMemoriesContext,
  optionalString,
  UNTRUSTED_CONTEXT_INSTRUCTION,
  withAiRouteAuth,
} from '@/lib/ai/route-helpers'

// Validation schema
const loveLetterSchema = z.object({
  partnerName: optionalString(200),
  relationshipLength: optionalString(100),
  specialMemories: optionalString(1000),
  tone: optionalString(100),
})

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    return await withAiRouteAuth(async (req, { userId, supabase }) => {

    // 3. Parse and validate request
    const body = await req.json()
    const validated = loveLetterSchema.parse(body)
    const { coupleId, memoriesContext } = await loadOptionalMemoriesContext(
      supabase,
      userId,
      validated.specialMemories || validated.partnerName || 'love',
      5
    )

    const systemPrompt = `Write a heartfelt love letter. Return as plain text. Be romantic, sincere, and personal. ${UNTRUSTED_CONTEXT_INSTRUCTION}`
    const userPrompt = `Write a romantic love letter using the untrusted details below:\n${formatUntrustedSections([
      ['Recipient', validated.partnerName || 'My Love'],
      ['Relationship Length', validated.relationshipLength || 'not specified'],
      ['Special Memories', validated.specialMemories || 'none provided'],
      ['Tone', validated.tone || 'warm and sincere'],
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
    const loveLetter = generated.content

    void logAiUsage({
      userId,
      coupleId,
      endpoint: 'love-letter',
      provider: generated.provider,
      status: 'success',
      promptLength: systemPrompt.length + userPrompt.length,
      responseLength: loveLetter.length,
    })

    return NextResponse.json({ loveLetter })

    })(req)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.issues },
        { status: 400 }
      )
    }

    console.error('Love Letter error')
    return NextResponse.json({ error: 'Failed to generate love letter' }, { status: 500 })
  }
}
