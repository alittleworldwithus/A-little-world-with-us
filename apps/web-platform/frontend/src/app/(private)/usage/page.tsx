'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Zap,
} from 'lucide-react'

interface ProviderUsage {
  configured: boolean
  status: string
  tier?: string
  env_var?: string
  purpose?: string
  calls_today: number
  total_calls: number
  errors_today: number
  last_used: string | null
}

interface UsagePayload {
  project: string
  date: string
  logs_available?: boolean
  total_calls_today: number
  total_errors_today?: number
  daily_activity?: Array<{ date: string; count: number }>
  active_chains?: {
    chat_priority?: string[]
    rag_priority?: string[]
    korean_learning_priority?: string[]
  }
  providers: Record<string, ProviderUsage>
}

export default function UsagePage() {
  const [usage, setUsage] = useState<UsagePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadUsage = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/ai/usage', { cache: 'no-store' })
      const body = (await response.json()) as UsagePayload & { error?: string }
      if (!response.ok) {
        throw new Error(body.error || `Failed to load AI usage (${response.status})`)
      }
      setUsage(body)
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Unable to fetch AI telemetry')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadUsage()
  }, [loadUsage])

  const providerEntries = Object.entries(usage?.providers ?? {})
  const activeProviders = providerEntries.filter(([, meta]) => meta.configured)
  const total7dCalls = providerEntries.reduce((acc, [, meta]) => acc + (meta.total_calls || 0), 0)
  const totalErrorsToday = usage?.total_errors_today ?? providerEntries.reduce((acc, [, meta]) => acc + (meta.errors_today || 0), 0)
  const dailySeries = usage?.daily_activity ?? []
  const maxDaily = Math.max(1, ...dailySeries.map((d) => d.count))

  return (
    <div className="space-y-6 pb-12">
      <section className="rounded-panel border border-accent-1/20 bg-card p-6 shadow-sm backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-1/15 px-3 py-1 text-xs font-semibold text-accent-1 border border-accent-1/25">
                <Activity size={13} />
                FREE-TIER AI TELEMETRY
              </span>
              <span className="text-xs text-text-2">
                Supabase AI Usage Logs · Zero-Cost Failover Chain
              </span>
            </div>
            <h1 className="text-2xl font-bold text-text-1" style={{ fontFamily: 'var(--font-display)' }}>
              AI Provider Health & Usage Telemetry
            </h1>
            <p className="mt-1 text-xs text-text-2">
              Real server-side status for A Little World With Us · Billing capped at $0.00 Free Tier
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadUsage()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-accent-1/20 bg-card px-4 py-2.5 text-xs font-semibold text-text-1 hover:bg-soft-tint transition"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-accent-1' : 'text-accent-1'} />
            {loading ? 'Syncing...' : 'Refresh Telemetry'}
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-xs text-error">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-accent-1/15 bg-card p-5 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-2">
            INVOCATIONS TODAY
          </span>
          <p className="mt-2 text-3xl font-bold text-text-1">
            {usage ? usage.total_calls_today : '—'}
          </p>
          <p className="mt-1 text-xs text-text-2">
            {usage?.logs_available
              ? `${total7dCalls} logged across past 7 days`
              : 'Live Supabase logs synced on authenticated requests'}
          </p>
        </div>

        <div className="rounded-2xl border border-accent-1/15 bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-2">
              CONFIGURED FREE PROVIDERS
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-1/15 px-2 py-0.5 text-xs font-semibold text-accent-1">
              <Zap size={11} /> Free Plan
            </span>
          </div>
          <p className="mt-2 text-3xl font-bold text-accent-1">
            {usage ? `${activeProviders.length} / ${providerEntries.length}` : '—'}
          </p>
          <p className="mt-1 text-xs text-text-2 truncate">
            Priority: {usage?.active_chains?.chat_priority?.join(' → ') || 'openrouter → cohere → cloudflare'}
          </p>
        </div>

        <div className="rounded-2xl border border-accent-1/15 bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-2">
              PROVIDER ERRORS TODAY
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">
              <ShieldCheck size={11} /> {totalErrorsToday === 0 ? 'Healthy' : 'Degraded'}
            </span>
          </div>
          <p className={`mt-2 text-3xl font-bold ${totalErrorsToday > 0 ? 'text-warning' : 'text-success'}`}>
            {usage ? totalErrorsToday : '—'}
          </p>
          <p className="mt-1 text-xs text-text-2">
            Automatic zero-cost failover isolates failing upstreams
          </p>
        </div>
      </div>

      <section className="rounded-panel border border-accent-1/20 bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-accent-1">
              7-DAY AI CALL VOLUME
            </span>
            <h2 className="text-base font-bold text-text-1 mt-0.5">
              Verified `ai_usage_logs` Daily Activity
            </h2>
          </div>
          <span className="text-xs text-text-2">UTC Day Buckets</span>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4">
          {(dailySeries.length ? dailySeries : [{ date: usage?.date || 'Today', count: 0 }]).map((item) => {
            const pct = Math.max(6, Math.round((item.count / maxDaily) * 100))
            return (
              <div key={item.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="text-[11px] font-mono text-text-1">{item.count}</span>
                <div className="w-full max-w-[44px] flex-1 flex items-end">
                  <div
                    className="w-full rounded-t-lg bg-accent-1/80 transition-all"
                    style={{ height: `${item.count === 0 ? 6 : pct}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono text-text-2">{item.date.slice(5)}</span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="rounded-panel border border-accent-1/20 bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-accent-1">
              SERVER-SIDE PROVIDER REGISTRY
            </span>
            <h2 className="text-base font-bold text-text-1 mt-0.5">
              Zero-Cost Key & Endpoint Status (Secrets Redacted)
            </h2>
          </div>
          <span className="text-xs text-text-2">
            Secrets stay strictly server-side in environment variables
          </span>
        </div>

        <div className="space-y-3">
          {providerEntries.map(([name, meta]) => (
            <div
              key={name}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-1/15 bg-stat-bg p-4"
            >
              <div className="min-w-[220px]">
                <div className="flex items-center gap-2">
                  <KeyRound size={15} className="text-accent-1" />
                  <strong className="text-sm uppercase text-text-1">{name}</strong>
                  <span className="rounded bg-accent-1/10 px-2 py-0.5 text-[10px] font-semibold text-accent-1">
                    {meta.tier || 'Free Tier'}
                  </span>
                </div>
                <p className="text-xs text-text-2 mt-1">
                  <code className="rounded bg-accent-1/5 px-1 py-0.5 text-[11px]">{meta.env_var || `${name.toUpperCase()}_API_KEY`}</code>
                  {meta.purpose ? ` · ${meta.purpose}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                {meta.configured ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 font-semibold text-success">
                    <CheckCircle2 size={13} /> Configured (Masked)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 font-semibold text-warning">
                    Unconfigured
                  </span>
                )}
              </div>

              <div className="text-right min-w-[150px] text-xs">
                <p className="font-bold text-text-1">
                  {meta.calls_today} today · {meta.total_calls} total
                </p>
                <p className="text-[11px] text-text-2 mt-0.5">
                  {meta.errors_today} errors · {meta.last_used ? `Last used ${new Date(meta.last_used).toLocaleTimeString()}` : 'No calls in window'}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-panel border border-accent-1/20 bg-card p-5 shadow-sm">
          <h3 className="text-sm font-bold text-text-1 mb-4">
            Provider Usage Breakdown (7-Day Logged Share)
          </h3>
          <div className="space-y-3.5">
            {providerEntries.map(([name, meta]) => {
              const share = total7dCalls > 0 ? Math.round((meta.total_calls / total7dCalls) * 100) : 0
              return (
                <div key={name}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-text-2 uppercase">{name}</span>
                    <strong className="text-text-1">{meta.total_calls} calls ({share}%)</strong>
                  </div>
                  <div className="w-full h-2 rounded-full bg-soft-tint overflow-hidden">
                    <div
                      className="h-full rounded-full bg-accent-1"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="rounded-panel border border-accent-1/20 bg-card p-5 shadow-sm">
          <h3 className="text-sm font-bold text-text-1 mb-4">
            Active Zero-Cost Failover Routes
          </h3>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-accent-1/10 bg-stat-bg p-3">
              <div>
                <strong className="text-text-1">Relationship Chat & Reflections</strong>
                <p className="text-[11px] text-text-2 mt-0.5">
                  {(usage?.active_chains?.chat_priority ?? ['openrouter', 'cohere', 'cloudflare']).join(' → ')}
                </p>
              </div>
              <span className="font-bold text-success text-[11px]">● Free Tier</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-accent-1/10 bg-stat-bg p-3">
              <div>
                <strong className="text-text-1">Korean Tutor & Translation</strong>
                <p className="text-[11px] text-text-2 mt-0.5">
                  {(usage?.active_chains?.korean_learning_priority ?? ['openrouter', 'cohere', 'cloudflare']).join(' → ')}
                </p>
              </div>
              <span className="font-bold text-success text-[11px]">● Free Tier</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-accent-1/10 bg-stat-bg p-3">
              <div>
                <strong className="text-text-1">Companion Voice & Montage</strong>
                <p className="text-[11px] text-text-2 mt-0.5">
                  Browser Web Speech + Canvas WebM Export
                </p>
              </div>
              <span className="font-bold text-success text-[11px]">● $0.00 Local</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
