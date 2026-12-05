import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const { authGetUser } = vi.hoisted(() => ({
  authGetUser: vi.fn(),
}))

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: { getUser: authGetUser },
  }),
}))

import { GET } from './route'

describe('GET /api/ai/usage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key')
    vi.stubEnv('OPENROUTER_API_KEY', 'test-or-key')
    vi.stubEnv('COHERE_API_KEY', 'test-cohere-key')
    authGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } })
  })

  it('returns 401 when unauthenticated', async () => {
    authGetUser.mockResolvedValueOnce({ data: { user: null } })
    const res = await GET(new NextRequest('http://localhost/api/ai/usage'))
    expect(res.status).toBe(401)
  })

  it('returns real free-tier chain and redacted provider status when authenticated', async () => {
    const res = await GET(new NextRequest('http://localhost/api/ai/usage'))
    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      active_chains: { chat_priority: string[] }
      providers: Record<string, { configured: boolean; tier: string }>
    }
    expect(body.active_chains.chat_priority[0]).toBe('openrouter')
    expect(body.active_chains.chat_priority).toContain('cohere')
    expect(body.active_chains.chat_priority).not.toContain('mistral')
    expect(body.providers.openrouter.configured).toBe(true)
    expect(body.providers.cohere.configured).toBe(true)
  })
})
