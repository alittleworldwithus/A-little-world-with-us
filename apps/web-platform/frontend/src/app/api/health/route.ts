import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
  const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  const isSupabaseConfigured = Boolean(supabaseUrl);
  let supabaseReachable = false;

  if (isSupabaseConfigured) {
    try {
      const headers: Record<string, string> = {};
      if (supabaseAnonKey) {
        headers.apikey = supabaseAnonKey;
      }
      const response = await fetch(`${supabaseUrl}/auth/v1/health`, {
        method: 'GET',
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(3000),
      });
      supabaseReachable = response.ok;
    } catch {
      supabaseReachable = false;
    }
  }

  const healthy = isSupabaseConfigured && supabaseReachable;

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      service: 'a-little-world-with-us',
      timestamp: new Date().toISOString(),
      database_configured: isSupabaseConfigured,
      supabase_reachable: supabaseReachable,
    },
    { status: healthy ? 200 : 503 }
  );
}
