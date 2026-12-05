import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  let userId: string | null = null
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json({ error: 'Auth not configured' }, { status: 500 })
    }

    const supabase = createServerClient(
      supabaseUrl,
      supabaseAnonKey,
      { cookies: { getAll: () => req.cookies.getAll(), setAll: () => {} } }
    )
    const { data: { user: cookieUser } } = await supabase.auth.getUser()
    const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
    const tokenClient = bearer
      ? createClient(supabaseUrl, supabaseAnonKey)
      : null
    const { data: { user: tokenUser } } = tokenClient && bearer
      ? await tokenClient.auth.getUser(bearer)
      : { data: { user: null } }
    const user = cookieUser ?? tokenUser
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    userId = user.id
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const env = process.env
  const isSet = (v?: string) => Boolean(v?.trim() && !v.startsWith('your_'))

  const providersConfig: Record<string, { configured: boolean; tier: string; envVar: string; purpose: string }> = {
    openrouter: {
      configured: isSet(env.OPENROUTER_API_KEY),
      tier: 'OpenRouter (:free Tier · $0.00)',
      envVar: 'OPENROUTER_API_KEY',
      purpose: 'Primary zero-cost chat, reflections & storytelling (:free models)',
    },
    cohere: {
      configured: isSet(env.COHERE_API_KEY),
      tier: 'Cohere Free Tier (command-a / command-r · $0.00)',
      envVar: 'COHERE_API_KEY',
      purpose: 'Relationship writing, multilingual reflections & reranking',
    },
    cloudflare: {
      configured: Boolean((isSet(env.CLOUDFLARE_API_TOKEN) || isSet(env.CLOUDFLARE_API_KEY)) && isSet(env.CLOUDFLARE_ACCOUNT_ID)),
      tier: 'Cloudflare Workers AI Free Tier (@cf/meta/llama-3.1-8b-instruct)',
      envVar: 'CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID',
      purpose: 'Edge-accelerated free-tier failover inference',
    },
    groq: {
      configured: isSet(env.GROQ_API_KEY),
      tier: 'Groq LPU Free Tier (llama-3.1-8b / whisper · $0.00)',
      envVar: 'GROQ_API_KEY',
      purpose: 'Fast chat & Whisper voice transcription fallback',
    },
    gemini: {
      configured: isSet(env.GEMINI_API_KEY),
      tier: 'Google Gemini API (Free Tier when enabled)',
      envVar: 'GEMINI_API_KEY',
      purpose: 'Korean exercises & optional multimodal fallback',
    },
    voyage: {
      configured: isSet(env.VOYAGE_API_KEY),
      tier: 'Voyage Embeddings Free Tier',
      envVar: 'VOYAGE_API_KEY',
      purpose: 'Memory vector indexing',
    },
  }

  const todayIso = new Date().toISOString().substring(0, 10)
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setUTCHours(0, 0, 0, 0)
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6)

  const dailyBuckets: Record<string, number> = {}
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(sevenDaysAgo)
    d.setUTCDate(sevenDaysAgo.getUTCDate() + i)
    dailyBuckets[d.toISOString().substring(0, 10)] = 0
  }

  const counts: Record<string, { today: number; total: number; errorsToday: number; lastUsed: string | null }> = {}
  for (const prov of Object.keys(providersConfig)) {
    counts[prov] = { today: 0, total: 0, errorsToday: 0, lastUsed: null }
  }

  let logsAvailable = false
  let totalCallsToday = 0
  let totalErrorsToday = 0

  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY
  if (supabaseUrl && serviceRoleKey && userId) {
    try {
      const admin = createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
      const { data: rows, error } = await admin
        .from('ai_usage_logs')
        .select('provider, status, created_at')
        .eq('user_id', userId)
        .gte('created_at', sevenDaysAgo.toISOString())
        .order('created_at', { ascending: false })
        .limit(1000)

      if (!error && Array.isArray(rows)) {
        logsAvailable = true
        for (const row of rows as Array<{ provider?: string; status?: string; created_at?: string }>) {
          const prov = (row.provider || '').toLowerCase()
          const day = (row.created_at || '').substring(0, 10)
          if (day in dailyBuckets) {
            dailyBuckets[day] += 1
          }
          if (!counts[prov]) {
            counts[prov] = { today: 0, total: 0, errorsToday: 0, lastUsed: null }
          }
          counts[prov].total += 1
          if (!counts[prov].lastUsed && row.created_at) {
            counts[prov].lastUsed = row.created_at
          }
          if (day === todayIso) {
            counts[prov].today += 1
            totalCallsToday += 1
            if (row.status && row.status !== 'success') {
              counts[prov].errorsToday += 1
              totalErrorsToday += 1
            }
          }
        }
      }
    } catch {
      logsAvailable = false
    }
  }

  const providers: Record<string, {
    configured: boolean
    status: string
    tier: string
    env_var: string
    purpose: string
    calls_today: number
    total_calls: number
    errors_today: number
    last_used: string | null
  }> = {}

  for (const [prov, meta] of Object.entries(providersConfig)) {
    const stat = counts[prov] ?? { today: 0, total: 0, errorsToday: 0, lastUsed: null }
    providers[prov] = {
      configured: meta.configured,
      status: meta.configured ? 'active' : 'unconfigured',
      tier: meta.tier,
      env_var: meta.envVar,
      purpose: meta.purpose,
      calls_today: stat.today,
      total_calls: stat.total,
      errors_today: stat.errorsToday,
      last_used: stat.lastUsed,
    }
  }

  const summary = {
    project: 'A-Little-World-With-Us',
    timestamp: new Date().toISOString(),
    date: todayIso,
    logs_available: logsAvailable,
    total_calls_today: totalCallsToday,
    total_errors_today: totalErrorsToday,
    daily_activity: Object.entries(dailyBuckets).map(([date, count]) => ({ date, count })),
    active_chains: {
      chat_priority: ['openrouter', 'cohere', 'cloudflare', 'groq', 'gemini'],
      rag_priority: ['voyage', 'cohere'],
      korean_learning_priority: ['openrouter', 'cohere', 'cloudflare', 'gemini', 'groq'],
    },
    providers,
  }

  return NextResponse.json(summary)
}
