import { reviewedPlan } from '@/lib/plan-evidence';
import { NextResponse } from 'next/server';
import { fallbackTools } from '@/lib/fallback-data';
import { supabase } from '@/lib/supabase';

// A single public resource for all requests. Never accept a visitor's query here.
export const revalidate = 900;

type Row = {
  slug: string; name: string; tagline?: string | null; has_free_tier?: boolean | null; pricing_summary?: string | null; last_verified_at?: string | null; platforms?: string[] | null; features?: string[] | null;
};

export async function GET() {
  const rows: Row[] = [];
  const configured = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (configured && process.env.NEXT_PUBLIC_CATALOG_REVIEW !== '1') {
    for (let start = 0; ; start += 500) {
      const { data, error } = await supabase.from('tools')
        .select('slug,name,tagline,has_free_tier,pricing_summary,last_verified_at,platforms,features')
        .eq('status', 'published').order('slug').range(start, start + 499);
      if (error || !data) return NextResponse.json([], { status: 503, headers: { 'Cache-Control': 'no-store' } });
      rows.push(...data);
      if (data.length < 500) break;
    }
  } else if (process.env.VERCEL_ENV !== 'production') {
    rows.push(...fallbackTools.filter(tool => tool.status === 'published'));
  }
  return NextResponse.json(rows.map(reviewedPlan).map(({ slug, name, tagline, has_free_tier, pricing_summary, last_verified_at, platforms, features }) => ({
    slug, name, pricing_summary, last_verified_at, platforms, features, tagline: tagline || '', has_free_tier: has_free_tier === true,
  })));
}
