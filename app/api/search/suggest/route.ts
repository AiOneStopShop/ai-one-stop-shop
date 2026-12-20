import { apiMemoryBurst, apiRateLimit, isUpstashConfigured } from '@/lib/rate-limit';
import { getClientKey } from '@/lib/client-ip';
import { NextRequest, NextResponse } from 'next/server';
import { searchPublishedCatalog } from '@/lib/search-catalog';
import { sanitizeSearchQuery } from '@/lib/search-tools';

export const runtime = 'nodejs';

const SUGGEST_LIMIT = 6;

/** Instant suggestions for the search combobox. Read-only, private, no logging. */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get('q') || '';
  const empty = (status: number) => NextResponse.json({ q: '', total: 0, suggestions: [] },
    { status, headers: { 'Cache-Control': 'private, no-store' } });
  if (raw.length > 100 || request.url.length > 2048) return empty(400);
  const q = sanitizeSearchQuery(raw);
  if (q.length < 2) {
    return NextResponse.json({ q, total: 0, suggestions: [] }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }

  try {
    const limiter = isUpstashConfigured ? apiRateLimit : apiMemoryBurst;
    if (!(await limiter.limit('suggest:' + getClientKey(request))).success) return empty(429);
    const result = await searchPublishedCatalog({ q, limit: SUGGEST_LIMIT });
    const suggestions = (result.tools as Array<{ slug?: string; name?: string; tagline?: string | null }>)
      .filter((tool) => tool.slug && tool.name)
      .slice(0, SUGGEST_LIMIT)
      .map((tool) => ({ slug: tool.slug, name: tool.name, tagline: tool.tagline ?? '' }));
    return NextResponse.json({ q, total: result.total ?? suggestions.length, suggestions }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch {
    return NextResponse.json({ q, total: 0, suggestions: [] }, { status: 200, headers: { "Cache-Control": "private, no-store" } });
  }
}
