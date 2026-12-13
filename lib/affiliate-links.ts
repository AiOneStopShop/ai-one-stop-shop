import { unstable_cache } from 'next/cache';
import { AFFILIATE_GO_SLUGS_CACHE_TAG, PUBLIC_DATA_REVALIDATE_SECONDS, type QueryError } from '@/lib/public-cache';
import { supabase } from '@/lib/supabase';

export type AffiliateGoMap = Record<string, string>;

type AffiliateTool = { slug?: string | null };
type AffiliateRow = {
  go_slug?: string | null;
  tools?: AffiliateTool | AffiliateTool[] | null;
};

function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * A successful read may be an empty map (no active links) and is safe to cache.
 * A transport error or a null payload throws so unstable_cache does not store it.
 */
export function affiliateGoMapFromRows(data: AffiliateRow[] | null, error: QueryError): AffiliateGoMap {
  if (error || !data) {
    const detail = error?.code || error?.message;
    throw new Error(detail ? `affiliate links unavailable: ${String(detail).slice(0, 180)}` : 'affiliate links unavailable');
  }

  const byToolSlug: AffiliateGoMap = {};
  for (const row of data) {
    const tool = Array.isArray(row.tools) ? row.tools[0] : row.tools;
    const toolSlug = tool?.slug;
    if (toolSlug && row.go_slug) {
      byToolSlug[toolSlug] = row.go_slug;
    }
  }
  return byToolSlug;
}

async function fetchActiveAffiliateGoSlugs(): Promise<AffiliateGoMap> {
  const { data, error } = await supabase
    .from('affiliate_links')
    .select('go_slug, is_active, tools!inner(slug, status)')
    .eq('is_active', true)
    .eq('tools.status', 'published');

  return affiliateGoMapFromRows(data as AffiliateRow[] | null, error);
}

const getCachedActiveAffiliateGoSlugs = unstable_cache(
  fetchActiveAffiliateGoSlugs,
  ['active-affiliate-go-slugs'],
  { revalidate: PUBLIC_DATA_REVALIDATE_SECONDS, tags: [AFFILIATE_GO_SLUGS_CACHE_TAG] },
);

export async function getActiveAffiliateGoSlugs(): Promise<AffiliateGoMap> {
  if (!supabaseConfigured()) return {};
  try {
    return await getCachedActiveAffiliateGoSlugs();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown';
    console.error(`[affiliates] go slugs unavailable: ${message}`);
    return {};
  }
}

export function toolHasAffiliate(affiliates: AffiliateGoMap, toolSlug: string): boolean {
  return Boolean(affiliates[toolSlug]);
}

export function visitHref(affiliates: AffiliateGoMap, toolSlug: string): string {
  return `/go/${affiliates[toolSlug] || toolSlug}`;
}
