import { NextResponse } from 'next/server'
import { isSameOriginRequest } from '@/lib/csrf'
import type { NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { z } from 'zod'
import { AI_PROVIDER_PROFILES, generateAiResponse } from '@/lib/ai/providers'
import {
  enforceAiQuota,
  formatUntrustedSections,
  UNTRUSTED_CONTEXT_INSTRUCTION,
} from '@/lib/ai/route-helpers'
import { logAiUsage } from '@/lib/ai/usage-log'

const inputSchema = z.object({
  occasion: z.string().trim().min(1).max(80),
  interests: z.string().trim().min(1).max(500),
  budget: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(500).optional(),
})

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => request.cookies.getAll(), setAll: () => {} } }
    )
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const quotaError = await enforceAiQuota(user.id, 'ai-surprise', 5)
    if (quotaError) return quotaError

    const input = inputSchema.parse(await request.json())
    const systemPrompt = `Suggest thoughtful, realistic surprise ideas for a couple. Use only the details supplied by the user. Return five concise options with a title, why it fits, approximate cost in MMK, and one first step. Never claim to know private facts. Reply in the same language as the user; use Myanmar language by default. ${UNTRUSTED_CONTEXT_INSTRUCTION}`
    const userPrompt = formatUntrustedSections([
      ['Occasion', input.occasion],
      ['Interests', input.interests],
      ['Budget', input.budget || 'not specified'],
      ['Optional notes', input.notes || 'none'],
    ])
    // The user supplied these details directly; privacy scopes govern stored context, not explicit prompts.
    const generated = await generateAiResponse({
      maxTokens: 550,
      allowedProviders: AI_PROVIDER_PROFILES.planning,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    })
    void logAiUsage({
      userId: user.id,
      endpoint: 'surprise',
      provider: generated.provider,
      status: 'success',
      promptLength: systemPrompt.length + userPrompt.length,
      responseLength: generated.content.length,
    })
    return NextResponse.json({ ideas: generated.content, provider: generated.provider })
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: 'Please provide an occasion and at least one interest.' }, { status: 400 })
    console.error('AI surprise error:', error)
    return NextResponse.json({ error: 'AI surprise ideas are unavailable.' }, { status: 503 })
  }
}
