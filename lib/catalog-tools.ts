import { unstable_cache } from 'next/cache';
import { fallbackTools } from '@/lib/fallback-data';
import { cacheableRows, PUBLIC_DATA_REVALIDATE_SECONDS, PUBLISHED_CATALOG_CACHE_TAG } from '@/lib/public-cache';
import { supabase } from '@/lib/supabase';
import { applyFallbackTaxonomy } from '@/lib/taxonomy-fallback';

export type CatalogTool = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  website_url: string;
  pricing_summary: string | null;
  pricing_model: string | null;
  has_free_tier: boolean;
  features: string[];
  last_verified_at: string | null;
  source_url?: string | null;
  platforms?: string[];
  is_sponsored: boolean;
  tool_categories?: Array<{
    is_primary?: boolean;
    categories?: { slug?: string; name?: string } | null;
  }>;
};

const CATALOG_FIELDS = `
  id,
  slug,
  name,
  tagline,
  description,
  website_url,
  pricing_summary,
  pricing_model,
  has_free_tier,
  features,
  last_verified_at,
  source_url,
  platforms,
  is_sponsored,
  created_at, updated_at, editorial_score, tags, logo_url,
  status,
  tool_categories(
    is_primary,
    categories(slug, name)
  )
`;

const CATALOG_CAP = 2000;

function supabaseConfigured(): boolean {
  return process.env.NEXT_PUBLIC_CATALOG_REVIEW !== '1' && Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function categorySlugsOf(tool: CatalogTool): string[] {
  const slugs = new Set<string>();
  for (const relation of tool.tool_categories || []) {
    if (relation?.categories?.slug) slugs.add(relation.categories.slug);
  }
  return Array.from(slugs);
}

export function primaryCategorySlug(tool: CatalogTool): string | null {
  const primary = (tool.tool_categories || []).find((relation) => relation?.is_primary);
  return primary?.categories?.slug || tool.tool_categories?.[0]?.categories?.slug || null;
}

export function publishedFallbackTools(): CatalogTool[] {
  return fallbackTools
    .filter((tool) => tool.status === 'published')
    .map((tool) => applyFallbackTaxonomy(tool)) as CatalogTool[];
}

export type PublishedToolName = { slug: string; name: string };

export function publishedFallbackToolNames(): PublishedToolName[] {
  return fallbackTools
    .filter((tool) => tool.status === 'published')
    .map((tool) => ({ slug: tool.slug, name: tool.name }));
}

const catalogCache = {
  revalidate: PUBLIC_DATA_REVALIDATE_SECONDS,
  tags: [PUBLISHED_CATALOG_CACHE_TAG],
};

// Throw on failure or zero rows so unstable_cache does not store them.
// Callers catch and serve the local fallback, and the next request tries again.
async function fetchPublishedCatalogTools(): Promise<CatalogTool[]> {
  const { data, error } = await supabase
    .from('tools')
    .select(CATALOG_FIELDS)
    .eq('status', 'published')
    .order('updated_at', { ascending: false })
    .limit(CATALOG_CAP);

  return cacheableRows(data, error, 'catalog query returned no published tools') as CatalogTool[];
}

async function fetchPublishedToolNames(): Promise<PublishedToolName[]> {
  const { data, error } = await supabase
    .from('tools')
    .select('slug, name')
    .eq('status', 'published')
    .order('name')
    .limit(1000);

  return cacheableRows(data, error, 'catalog names query returned no published tools') as PublishedToolName[];
}

const getCachedPublishedCatalogTools = unstable_cache(
  fetchPublishedCatalogTools,
  ['published-catalog-tools'],
  catalogCache,
);

const getCachedPublishedToolNames = unstable_cache(
  fetchPublishedToolNames,
  ['published-tool-names'],
  catalogCache,
);

function logCatalogMiss(scope: string, error: unknown) {
  const message = error instanceof Error ? error.message : 'unknown';
  console.error(`[catalog] ${scope} unavailable: ${message}`);
}

export async function getPublishedCatalogTools(): Promise<CatalogTool[]> {
  if (!supabaseConfigured()) return publishedFallbackTools();
  try {
    return await getCachedPublishedCatalogTools();
  } catch (error) {
    logCatalogMiss('published tools', error);
    return publishedFallbackTools();
  }
}

export async function getPublishedToolNames(): Promise<PublishedToolName[]> {
  if (!supabaseConfigured()) return publishedFallbackToolNames();
  try {
    return await getCachedPublishedToolNames();
  } catch (error) {
    logCatalogMiss('tool names', error);
    return publishedFallbackToolNames();
  }
}
