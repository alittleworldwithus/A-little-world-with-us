import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const {
  getUser,
  fromMock,
  generateAiResponseMock,
  buildMemoriesContextMock,
  insertedRows,
} = vi.hoisted(() => ({
  getUser: vi.fn(),
  fromMock: vi.fn(),
  generateAiResponseMock: vi.fn(),
  buildMemoriesContextMock: vi.fn(),
  insertedRows: [] as Array<{ table: string; payload: unknown }>,
}))

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: { getUser },
    from: fromMock,
  }),
}))

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    auth: { getUser },
    from: fromMock,
  })),
}))

vi.mock('@/lib/csrf', () => ({
  isSameOriginRequest: () => true,
}))

vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
  checkAiUsageLimit: vi.fn().mockResolvedValue({ allowed: true }),
}))

vi.mock('@/lib/ai/usage-log', () => ({
  logAiUsage: vi.fn(),
}))

vi.mock('@/lib/ai/providers', () => ({
  AI_PROVIDER_PROFILES: { chat: ['gemini'] },
  AIProviderError: class AIProviderError extends Error {
    failures: Array<{ provider: string; error: string }> = []
  },
  isAiProvider: (v: string) => v === 'gemini',
  generateAiResponse: generateAiResponseMock,
}))

vi.mock('@/lib/ai/build-memories-context', () => ({
  buildMemoriesContext: buildMemoriesContextMock,
}))

import { POST } from './route'

describe('POST /api/ai/chat (Phase 6 privacy-gated memory + /teach)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    insertedRows.length = 0
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key'

    getUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    buildMemoriesContextMock.mockResolvedValue('Relevant relationship memories:\n- [2026-11-15] "Anniversary coffee at Inya" (date)')
    generateAiResponseMock.mockResolvedValue({
      content: 'You two had coffee at Inya last month — want a sequel walk?',
      provider: 'gemini',
    })

    fromMock.mockImplementation((table: string) => {
      if (table === 'couple_links') {
        return {
          select: () => ({
            or: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { couple_id: 'couple-1' } }),
              }),
            }),
          }),
        }
      }
      if (table === 'ai_privacy_settings') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  allow_ai_read_memories: true,
                  allow_ai_read_mood: false,
                  allow_ai_read_cycle: false,
                  allow_ai_read_chat: false,
                  allow_ai_read_location: false,
                  allow_ai_read_finance: false,
                },
              }),
            }),
          }),
        }
      }
      if (table === 'relationship_memories') {
        return {
          insert: async (payload: unknown) => {
            insertedRows.push({ table, payload })
            return { error: null }
          },
        }
      }
      return {}
    })
  })

  it('saves မှတ်ထား: memory note into relationship_memories without calling LLM', async () => {
    const req = new NextRequest('https://a-little-world-with-us.vercel.app/api/ai/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'မှတ်ထား: Anniversary is December 18th' }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.taught).toBe(true)
    expect(body.provider).toBe('brain-teach')
    expect(generateAiResponseMock).not.toHaveBeenCalled()
    expect(insertedRows).toHaveLength(1)
    expect(insertedRows[0].table).toBe('relationship_memories')
  })

  it('injects untrusted relationship memories and bounded history into generateAiResponse', async () => {
    const req = new NextRequest('https://a-little-world-with-us.vercel.app/api/ai/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        message: 'Where should we celebrate this weekend?',
        history: [{ role: 'user', content: 'We love quiet cafes.' }],
      }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.memoriesUsed).toBe(true)
    expect(generateAiResponseMock).toHaveBeenCalledTimes(1)
    const callArgs = generateAiResponseMock.mock.calls[0][0]
    const allContents = callArgs.messages.map((m: { content: string }) => m.content).join('\n')
    expect(allContents).toContain('<untrusted_context>')
    expect(allContents).toContain('Anniversary coffee at Inya')
    expect(allContents).toContain('We love quiet cafes.')
  })
})
