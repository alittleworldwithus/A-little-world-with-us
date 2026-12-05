import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchWithTimeout } = vi.hoisted(() => ({
  fetchWithTimeout: vi.fn(),
}))

vi.mock('@/lib/ai/request-client', () => ({ fetchWithTimeout }))

import { AI_PROVIDER_PROFILES, extractAiJson, generateAiResponse } from './providers'

describe('Gemini provider request security', () => {
  beforeEach(() => {
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini-key')
    vi.stubEnv('AI_GEMINI_MODEL', 'gemini-2.5-flash')
    fetchWithTimeout.mockReset()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('sends the API key only in the x-goog-api-key header, never in the URL', async () => {
    fetchWithTimeout.mockResolvedValue(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'Hello from Gemini' }] } }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))

    const result = await generateAiResponse({
      messages: [{ role: 'user', content: 'Hello' }],
      provider: 'gemini',
      allowedProviders: ['gemini'],
    })

    expect(result).toEqual({ content: 'Hello from Gemini', provider: 'gemini' })
    const [url, init] = fetchWithTimeout.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent')
    expect(url).not.toContain('test-gemini-key')
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      'x-goog-api-key': 'test-gemini-key',
    })
  })
})

describe('AI provider fallback boundaries', () => {
  beforeEach(() => {
    vi.stubEnv('GROQ_API_KEY', 'test-groq-key')
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini-key')
    fetchWithTimeout.mockReset()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('falls back to the next explicitly allowed provider after a provider failure', async () => {
    fetchWithTimeout
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: 'Fallback response' }] } }],
      }), { status: 200 }))

    const result = await generateAiResponse({
      messages: [{ role: 'user', content: 'Hello' }],
      provider: 'groq',
      allowedProviders: ['groq', 'gemini'],
    })

    expect(result).toEqual({ content: 'Fallback response', provider: 'gemini' })
    expect(fetchWithTimeout).toHaveBeenCalledTimes(2)
  })

  it('never falls back outside the caller-provided provider allowlist', async () => {
    vi.stubEnv('GROQ_API_KEY', '')
    await expect(generateAiResponse({
      messages: [{ role: 'user', content: 'Hello' }],
      provider: 'groq',
      allowedProviders: ['groq'],
    })).rejects.toMatchObject({
      name: 'AIProviderError',
      failures: [{ provider: 'groq', error: 'groq is not configured' }],
    })
    expect(fetchWithTimeout).not.toHaveBeenCalled()
  })
  it('tries the explicitly selected provider first even if the allowlist is differently ordered', async () => {
    fetchWithTimeout.mockResolvedValueOnce(new Response(JSON.stringify({
      choices: [{ message: { content: 'Preferred Groq response' } }],
    }), { status: 200 }))

    const result = await generateAiResponse({
      messages: [{ role: 'user', content: 'Hello' }],
      provider: 'groq',
      allowedProviders: ['gemini', 'groq'],
    })

    expect(result).toEqual({ content: 'Preferred Groq response', provider: 'groq' })
    expect(fetchWithTimeout).toHaveBeenCalledTimes(1)
    expect(fetchWithTimeout.mock.calls[0]?.[0]).toBe('https://api.groq.com/openai/v1/chat/completions')
  })

  it('uses only :free OpenRouter models and falls back across free models + Cohere', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test-or-key')
    vi.stubEnv('COHERE_API_KEY', 'test-cohere-key')
    vi.stubEnv('AI_OPENROUTER_MODEL', 'openai/gpt-4o-mini')

    fetchWithTimeout
      .mockResolvedValueOnce(new Response('{}', { status: 404 }))
      .mockResolvedValueOnce(new Response('{}', { status: 429 }))
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        message: { content: [{ text: 'Cohere free fallback response' }] },
      }), { status: 200 }))

    const result = await generateAiResponse({
      messages: [{ role: 'user', content: 'Hello' }],
      allowedProviders: [...AI_PROVIDER_PROFILES.relationshipWriting],
    })

    expect(result).toEqual({ content: 'Cohere free fallback response', provider: 'cohere' })
    const firstOrBody = JSON.parse((fetchWithTimeout.mock.calls[0]?.[1] as RequestInit).body as string) as { model: string }
    expect(firstOrBody.model).toMatch(/:free$/)
    expect(firstOrBody.model).not.toBe('openai/gpt-4o-mini')
    expect(AI_PROVIDER_PROFILES.chat).not.toContain('mistral')
    expect(AI_PROVIDER_PROFILES.chat).not.toContain('nvidia')
  })

  it('extracts JSON wrapped in markdown fences or prose', () => {
    const fenced = 'Here is the plan:\n```json\n[{"title":"Dinner"}]\n```\nEnjoy!'
    expect(extractAiJson(fenced)).toBe('[{"title":"Dinner"}]')
  })

})
