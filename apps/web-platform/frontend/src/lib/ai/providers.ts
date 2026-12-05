import { fetchWithTimeout } from '@/lib/ai/request-client'

export type AiProvider =
  | 'groq'
  | 'gemini'
  | 'openrouter'
  | 'mistral'
  | 'cohere'
  | 'cerebras'
  | 'nvidia'
  | 'huggingface'
  | 'cloudflare'

export interface AiMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface GenerateOptions {
  messages: AiMessage[]
  maxTokens?: number
  provider?: AiProvider
  allowedProviders?: AiProvider[]
}

export interface AiGeneration {
  content: string
  provider: AiProvider
}

export interface AiProviderFailure {
  provider: AiProvider
  error: string
}

export class AIProviderError extends Error {
  constructor(public readonly failures: AiProviderFailure[]) {
    super('All configured AI providers failed')
    this.name = 'AIProviderError'
  }
}

const fallbackOrder: AiProvider[] = [
  'openrouter',
  'cohere',
  'cloudflare',
  'groq',
  'gemini',
]

const OPENROUTER_FREE_MODELS = [
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'google/gemma-4-31b-it:free',
  'openrouter/free',
]

const openAiCompatibleProviders: Partial<Record<AiProvider, { key: string; endpoint: string; model: string }>> = {
  groq: {
    key: 'GROQ_API_KEY',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    model: 'llama-3.1-8b-instant',
  },
  openrouter: {
    key: 'OPENROUTER_API_KEY',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    model: 'nvidia/nemotron-3-ultra-550b-a55b:free',
  },
  mistral: {
    key: 'MISTRAL_API_KEY',
    endpoint: 'https://api.mistral.ai/v1/chat/completions',
    model: 'mistral-small-latest',
  },
  cerebras: {
    key: 'CEREBRAS_API_KEY',
    endpoint: 'https://api.cerebras.ai/v1/chat/completions',
    model: 'gpt-oss-120b',
  },
  nvidia: {
    key: 'NVIDIA_API_KEY',
    endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions',
    model: 'meta/llama-3.1-8b-instruct',
  },
  huggingface: {
    key: 'HUGGINGFACE_API_KEY',
    endpoint: 'https://router.huggingface.co/v1/chat/completions',
    model: 'openai/gpt-oss-120b:fastest',
  },
}

const resilienceOrder: AiProvider[] = [
  'openrouter',
  'cohere',
  'cloudflare',
  'groq',
  'gemini',
]

// Free-tier routing prioritizes verified $0 providers (excluding paid/EOL providers from auto failover).
export const AI_PROVIDER_PROFILES = {
  chat: ['openrouter', 'cohere', 'cloudflare', 'groq', 'gemini'] as AiProvider[],
  korean: ['openrouter', 'cohere', 'cloudflare', 'gemini', 'groq'] as AiProvider[],
  relationshipWriting: ['openrouter', 'cohere', 'cloudflare', 'groq', 'gemini'] as AiProvider[],
  planning: ['openrouter', 'cohere', 'cloudflare', 'gemini', 'groq'] as AiProvider[],
  safetyReflection: ['openrouter', 'cohere', 'cloudflare', 'groq', 'gemini'] as AiProvider[],
  embeddingsOrReranking: ['cohere'] as AiProvider[],
} as const

export function extractAiJson(raw: string): string {
  const trimmed = raw.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const unwrapped = fenced ? fenced[1].trim() : trimmed
  if (unwrapped.startsWith('{') || unwrapped.startsWith('[')) {
    return unwrapped
  }
  const objIdx = unwrapped.indexOf('{')
  const arrIdx = unwrapped.indexOf('[')
  const start = objIdx === -1 ? arrIdx : arrIdx === -1 ? objIdx : Math.min(objIdx, arrIdx)
  if (start === -1) return unwrapped
  const closeChar = unwrapped[start] === '[' ? ']' : '}'
  const end = unwrapped.lastIndexOf(closeChar)
  return end > start ? unwrapped.slice(start, end + 1) : unwrapped
}

function getModel(provider: AiProvider, defaultModel: string) {
  return process.env[`AI_${provider.toUpperCase()}_MODEL`] || defaultModel
}

async function parseJson(response: Response): Promise<Record<string, unknown>> {
  return response.json() as Promise<Record<string, unknown>>
}

function getOpenAiContent(data: Record<string, unknown>): string | undefined {
  const choices = data.choices as Array<{ message?: { content?: string } }> | undefined
  return choices?.[0]?.message?.content
}

async function callOpenAiCompatible(
  provider: Exclude<AiProvider, 'gemini' | 'cohere' | 'cloudflare'>,
  messages: AiMessage[],
  maxTokens: number
): Promise<string> {
  const config = openAiCompatibleProviders[provider]
  if (!config || !process.env[config.key]) throw new Error(`${provider} is not configured`)

  const headers: Record<string, string> = {
    Authorization: `Bearer ${process.env[config.key]}`,
    'Content-Type': 'application/json',
  }
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = process.env.NEXT_PUBLIC_APP_URL || 'https://a-little-world-with-us.vercel.app'
    headers['X-Title'] = 'A Little World With Us'
    const configured = getModel('openrouter', config.model)
    const freeCandidates = Array.from(
      new Set([
        ...(configured.endsWith(':free') || configured === 'openrouter/free' ? [configured] : []),
        ...OPENROUTER_FREE_MODELS,
      ])
    )
    let lastError: Error | null = null
    for (const model of freeCandidates) {
      const response = await fetchWithTimeout(config.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ model, messages, max_tokens: maxTokens }),
      })
      if (!response.ok) {
        lastError = new Error(`openrouter request failed with ${response.status}`)
        continue
      }
      const content = getOpenAiContent(await parseJson(response))
      if (content) return content
      lastError = new Error('openrouter returned no content')
    }
    throw lastError ?? new Error('openrouter request failed')
  }

  const response = await fetchWithTimeout(config.endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ model: getModel(provider, config.model), messages, max_tokens: maxTokens }),
  })
  if (!response.ok) throw new Error(`${provider} request failed with ${response.status}`)
  const content = getOpenAiContent(await parseJson(response))
  if (!content) throw new Error(`${provider} returned no content`)
  return content
}

async function callGemini(messages: AiMessage[], maxTokens: number): Promise<string> {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new Error('gemini is not configured')
  const prompt = messages.map((message) => `${message.role}: ${message.content}`).join('\n\n')
  const model = getModel('gemini', 'gemini-2.5-flash')
  // Keep API keys out of URLs, which may be captured by request logs and traces.
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`
  const response = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': key,
    },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: maxTokens } }),
  })
  if (!response.ok) throw new Error(`gemini request failed with ${response.status}`)
  const data = await parseJson(response)
  const candidates = data.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined
  const content = candidates?.[0]?.content?.parts?.[0]?.text
  if (!content) throw new Error('gemini returned no content')
  return content
}

async function callCohere(messages: AiMessage[], maxTokens: number): Promise<string> {
  const key = process.env.COHERE_API_KEY
  if (!key) throw new Error('cohere is not configured')
  const response = await fetchWithTimeout('https://api.cohere.com/v2/chat', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: getModel('cohere', 'command-a-03-2025'), messages, max_tokens: maxTokens }),
  })
  if (!response.ok) throw new Error(`cohere request failed with ${response.status}`)
  const data = await parseJson(response)
  const message = data.message as { content?: Array<{ text?: string }> } | undefined
  const content = message?.content?.[0]?.text
  if (!content) throw new Error('cohere returned no content')
  return content
}

async function callCloudflare(messages: AiMessage[], maxTokens: number): Promise<string> {
  const key = process.env.CLOUDFLARE_API_TOKEN ?? process.env.CLOUDFLARE_API_KEY
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID
  if (!key || !accountId) throw new Error('cloudflare is not configured')
  const model = getModel('cloudflare', '@cf/meta/llama-3.1-8b-instruct')
  const response = await fetchWithTimeout(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, max_tokens: maxTokens }),
  })
  if (!response.ok) throw new Error(`cloudflare request failed with ${response.status}`)
  const data = await parseJson(response)
  const result = data.result as { response?: string } | undefined
  if (!result?.response) throw new Error('cloudflare returned no content')
  return result.response
}

async function callWithFallback(
  providers: AiProvider[],
  messages: AiMessage[],
  maxTokens: number
): Promise<AiGeneration> {
  const failures: AiProviderFailure[] = []
  for (const candidate of providers) {
    try {
      const content = candidate === 'gemini'
        ? await callGemini(messages, maxTokens)
        : candidate === 'cohere'
          ? await callCohere(messages, maxTokens)
          : candidate === 'cloudflare'
            ? await callCloudflare(messages, maxTokens)
            : await callOpenAiCompatible(candidate, messages, maxTokens)
      console.warn(`AI provider ${candidate} selected`)
      return { content, provider: candidate }
    } catch (error) {
      const timeoutMessage =
        error instanceof Error && error.name === 'AbortError' ? 'Request timed out' : null
      const message =
        timeoutMessage ??
        (error instanceof Error ? error.message : 'Unknown provider error')
      failures.push({ provider: candidate, error: message })
      console.warn(`AI provider ${candidate} unavailable`, message)
    }
  }

  throw new AIProviderError(failures)
}

export async function generateAiResponse({
  messages,
  maxTokens = 600,
  provider,
  allowedProviders,
}: GenerateOptions): Promise<AiGeneration> {
  const candidates = provider
    ? [provider, ...fallbackOrder.filter((candidate) => candidate !== provider)]
    : resilienceOrder
  const providers = allowedProviders
    ? [
        ...(provider && allowedProviders.includes(provider) ? [provider] : []),
        ...candidates.filter((candidate) => candidate !== provider && allowedProviders.includes(candidate)),
      ]
    : candidates

  if (!providers.length) {
    throw new AIProviderError([])
  }

  return callWithFallback(providers, messages, maxTokens)
}

export function isAiProvider(value: string | undefined): value is AiProvider {
  return value !== undefined && fallbackOrder.includes(value as AiProvider)
}
