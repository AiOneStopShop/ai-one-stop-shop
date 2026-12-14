import { unstable_cache } from 'next/cache';
import { fallbackTools } from '@/lib/fallback-data';
import { orderBySlug } from '@/lib/compare-tools';
import { cacheableRows, PUBLIC_DATA_REVALIDATE_SECONDS, PUBLISHED_CATALOG_CACHE_TAG, type QueryError } from '@/lib/public-cache';
import { supabase } from '@/lib/supabase';
import { PUBLIC_TOOL_COLUMNS } from '@/lib/tool-columns';

const catalogReadCache = {
  revalidate: PUBLIC_DATA_REVALIDATE_SECONDS,
  tags: [PUBLISHED_CATALOG_CACHE_TAG],
};

function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** Stable cache key: trimmed, non-empty, de-duplicated, original order kept. */
export function normalizeComparisonSlugs(slugs: string[]): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const slug of slugs) {
    const trimmed = slug.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    ordered.push(trimmed);
  }
  return ordered;
}

/**
 * Rows safe to store for `/compare?tools=`.
 * An error or an empty payload throws so `unstable_cache` does not store it.
 * Callers then use the curated fallback. A non-empty read is cached.
 */
export function comparisonRowsForCache<T>(data: T[] | null, error: QueryError): T[] {
  return cacheableRows(data, error, 'compare query returned no published tools');
}

const COMPARISON_COLUMNS = `
  ${PUBLIC_TOOL_COLUMNS},
  tool_categories(
    is_primary,
    categories(*)
  )
`;

function comparisonQuery(slugs: string[]) {
  return supabase
    .from('tools')
    .select(COMPARISON_COLUMNS)
    .in('slug', slugs)
    .eq('status', 'published');
}

function fallbackComparison(slugs: string[]) {
  return orderBySlug(
    fallbackTools.filter((tool) => slugs.includes(tool.slug) && tool.status === 'published'),
    slugs,
  );
}

type ComparisonTool = { slug: string; status: string };

async function fetchComparisonTools(slugs: string[]) {
  const { data, error } = await comparisonQuery(slugs);
  const rows = comparisonRowsForCache(data as ComparisonTool[] | null, error);
  const filtered = rows.filter((tool) => slugs.includes(tool.slug) && tool.status === 'published');
  if (filtered.length === 0) {
    throw new Error('compare query returned no published tools');
  }
  return orderBySlug(filtered, slugs);
}

const getCachedComparisonTools = unstable_cache(
  fetchComparisonTools,
  ['compare-tools'],
  catalogReadCache,
);

export async function getToolsForComparison(slugs: string[]) {
  const normalized = normalizeComparisonSlugs(slugs);
  if (normalized.length === 0) return [];

  try {
    if (supabaseConfigured()) {
      try {
        return await getCachedComparisonTools(normalized);
      } catch (error) {
        console.error('Supabase error in compare:', error);
      }
    } else {
      const { data, error } = await comparisonQuery(normalized);
      if (!error && data) {
        const filtered = data.filter((tool: { slug: string; status: string }) =>
          normalized.includes(tool.slug) && tool.status === 'published'
        );
        if (filtered.length > 0) return orderBySlug(filtered, normalized);
      }
    }

    return fallbackComparison(normalized);
  } catch (error) {
    console.error('Exception in getToolsForComparison:', error);
    return [];
  }
}
