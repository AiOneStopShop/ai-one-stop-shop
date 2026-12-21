import { unstable_cache } from 'next/cache';
import { fallbackTools } from '@/lib/fallback-data';
import { cacheableRows, PUBLIC_DATA_REVALIDATE_SECONDS, PUBLISHED_CATALOG_CACHE_TAG, type QueryError } from '@/lib/public-cache';
import { sanitizeSearchQuery, searchTools } from '@/lib/search-tools';
import { supabase } from '@/lib/supabase';
import { A11Y_CATEGORY_SLUG, applyA11yFiltersToQuery, type A11yFilters } from '@/lib/a11y-category';
import { A11Y_FIXTURE_CATEGORY, isA11yPreviewFixtureEnabled } from '@/lib/a11y-preview-fixture';
import { applyFallbackTaxonomy, taxonomyFallbackCategories } from '@/lib/taxonomy-fallback';
import {
  CATALOG_PAGE_SIZE,
  normalizeCategorySlug,
  type CategorySort,
} from '@/lib/taxonomy';
import {
  computeFacets,
  facetsFromRows,
  platformGroup,
  type SearchFacets,
  type ToolSort,
} from '@/lib/search-facets';

export const TOOL_LIST_COLUMNS = [
  'id',
  'slug',
  'name',
  'tagline',
  'pricing_summary',
  'pricing_model',
  'has_free_tier',
  'last_verified_at',
  'updated_at',
  'editorial_score',
  'is_sponsored',
  'tags',
  'logo_url',
  'status',
].join(', ');

export type CatalogSearchOptions = {
  q?: string;
  /** Skip database typo correction ("Search instead for ..."). */
  exact?: boolean;
  category?: string | null;
  price?: string | null;
  freeOnly?: boolean;
  /** Platform facet group (see lib/search-facets.ts). */
  platform?: string | null;
  sort?: CategorySort | ToolSort;
  limit?: number;
  offset?: number;
};

function supabaseConfigured(): boolean {
  return process.env.NEXT_PUBLIC_CATALOG_REVIEW !== '1' && Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

const catalogReadCache = {
  revalidate: PUBLIC_DATA_REVALIDATE_SECONDS,
  tags: [PUBLISHED_CATALOG_CACHE_TAG],
};

export type NormalizedCatalogSearch = {
  q: string;
  category: string | null;
  price: string | null;
  freeOnly: boolean;
  platform: string | null;
  sort: NonNullable<CatalogSearchOptions['sort']>;
  exact: boolean;
  limit: number;
  offset: number;
};

/** Arguments the search data cache is keyed by. Equivalent inputs share one entry. */
export function normalizeCatalogSearch(options: CatalogSearchOptions = {}): NormalizedCatalogSearch {
  const sort = options.sort || 'relevance';
  return {
    q: sanitizeSearchQuery(options.q),
    category: normalizeCategorySlug(options.category),
    price: options.price && options.price !== 'all' ? options.price : null,
    freeOnly: Boolean(options.freeOnly),
    platform: options.platform && options.platform !== 'all' ? options.platform : null,
    sort,
    exact: Boolean(options.exact),
    limit: Math.min(Math.max(options.limit ?? CATALOG_PAGE_SIZE, 1), 50),
    offset: Math.max(options.offset ?? 0, 0),
  };
}

export type NormalizedFacetQuery = {
  q: string;
  category: string | null;
  price: string | null;
  freeOnly: boolean;
  platform: string | null;
  exact: boolean;
};

export function normalizeFacetQuery(options: CatalogSearchOptions = {}): NormalizedFacetQuery {
  const search = normalizeCatalogSearch(options);
  return {
    q: search.q,
    category: search.category,
    price: search.price,
    freeOnly: search.freeOnly,
    platform: search.platform,
    exact: search.exact,
  };
}

/** An empty first page of the unfiltered catalog means the read failed, not "no such tools". */
export function emptyCatalogIsFailure(args: NormalizedCatalogSearch): boolean {
  return !args.q && !args.category && !args.price && !args.freeOnly && !args.platform && args.offset === 0;
}

/** Throws on a Supabase error, and on an empty payload when that emptiness is a failure. */
export function searchToolsRowsForCache<T>(data: T[] | null, error: QueryError, args: NormalizedCatalogSearch): T[] {
  return cacheableRows(data, error, 'search_tools query failed', { allowEmpty: !emptyCatalogIsFailure(args) });
}

/** search_tool_facets() always returns a total row. An empty payload is a failed read. */
export function facetRowsForCache<T>(data: T[] | null, error: QueryError): T[] {
  return cacheableRows(data, error, 'search_tool_facets query failed');
}

export function categoryRowsForCache<T>(data: T[] | null, error: QueryError): T[] {
  return cacheableRows(data, error, 'categories query returned no rows');
}

export function suggestionPoolRowsForCache<T>(data: T[] | null, error: QueryError): T[] {
  return cacheableRows(data, error, 'suggestion pool returned no published tools');
}

function logSearchMiss(scope: string, error: unknown) {
  const message = error instanceof Error ? error.message : 'unknown';
  console.error(`[search] ${scope} unavailable: ${message}`);
}

export function toListTool(tool: any) {
  return {
    id: tool.id,
    slug: tool.slug,
    name: tool.name,
    tagline: tool.tagline ?? null,
    pricing_summary: tool.pricing_summary ?? null,
    pricing_model: tool.pricing_model ?? null,
    has_free_tier: Boolean(tool.has_free_tier),
    last_verified_at: tool.last_verified_at ?? null,
    updated_at: tool.updated_at ?? null,
    editorial_score: tool.editorial_score ?? null,
    is_sponsored: Boolean(tool.is_sponsored),
    tags: tool.tags || [],
    logo_url: tool.logo_url ?? null,
    status: tool.status,
    tool_categories: tool.tool_categories || [],
  };
}

export async function attachCategories(rows: any[]): Promise<any[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id).filter(Boolean);
  if (ids.length === 0) return rows.map(toListTool);

  const { data, error } = await supabase
    .from('tool_categories')
    .select('tool_id, is_primary, categories(id, slug, name, icon)')
    .in('tool_id', ids);

  // A failed join must not be cached as tools with no categories.
  if (error || !data) {
    const detail = error?.code || error?.message;
    throw new Error(detail ? `tool categories query failed: ${String(detail).slice(0, 180)}` : 'tool categories query failed');
  }

  const byTool = new Map<string, any[]>();
  for (const relation of data || []) {
    const list = byTool.get(relation.tool_id) || [];
    list.push(relation);
    byTool.set(relation.tool_id, list);
  }

  return rows.map((row) => toListTool({
    ...row,
    tool_categories: row.tool_categories || byTool.get(row.id) || [],
  }));
}

function sortTools(tools: any[], sort: CategorySort | undefined) {
  const copy = [...tools];
  if (sort === 'free') {
    copy.sort((a, b) => Number(Boolean(b.has_free_tier)) - Number(Boolean(a.has_free_tier)) || a.name.localeCompare(b.name));
  } else if (sort === 'newest') {
    copy.sort((a, b) => {
      const aDate = new Date(a.last_verified_at || a.updated_at || 0).getTime();
      const bDate = new Date(b.last_verified_at || b.updated_at || 0).getTime();
      return bDate - aDate || a.name.localeCompare(b.name);
    });
  } else {
    copy.sort((a, b) => (b.editorial_score ?? -1) - (a.editorial_score ?? -1) || a.name.localeCompare(b.name));
  }
  return copy;
}

function sortCatalog(tools: any[], sort: CatalogSearchOptions['sort'], hasQuery: boolean) {
  const copy = [...tools];
  const byName = (a: any, b: any) => (a.name || '').localeCompare(b.name || '');
  const time = (v: unknown) => (v ? new Date(String(v)).getTime() : 0);
  if (sort === 'name') return copy.sort(byName);
  if (sort === 'newest') return copy.sort((a, b) => time(b.created_at) - time(a.created_at) || byName(a, b));
  if (sort === 'verified') return copy.sort((a, b) => time(b.last_verified_at) - time(a.last_verified_at) || byName(a, b));
  if (sort === 'free') return copy.sort((a, b) => Number(Boolean(b.has_free_tier)) - Number(Boolean(a.has_free_tier)));
  return hasQuery ? copy : sortTools(copy, 'relevance');
}

async function searchPublishedInMemory(options: CatalogSearchOptions) {
  const { data } = await supabase
    .from('tools')
    .select(`${TOOL_LIST_COLUMNS}, tool_categories(is_primary, categories(id, slug, name, icon))`)
    .eq('status', 'published');

  const source = (data && data.length > 0)
    ? data
    : fallbackTools.filter((tool) => tool.status === 'published').map(applyFallbackTaxonomy);

  const matched = searchTools(source, {
    q: options.q,
    category: options.category || undefined,
    price: options.price || undefined,
    freeOnly: options.freeOnly,
  }).filter((tool: any) => !options.platform
    || (tool.platforms || []).some((p: string) => platformGroup(p) === options.platform));
  const sorted = sortCatalog(matched, options.sort, Boolean(options.q));
  const offset = Math.max(options.offset ?? 0, 0);
  const limit = Math.min(Math.max(options.limit ?? CATALOG_PAGE_SIZE, 1), 50);

  return {
    tools: sorted.slice(offset, offset + limit).map(toListTool),
    total: sorted.length,
    publishedCount: source.length,
    suggestionPool: source.map((tool: any) => ({ id: tool.id, slug: tool.slug, name: tool.name, tagline: tool.tagline })),
  };
}

function searchRpcArgs(args: NormalizedCatalogSearch) {
  return {
    q: args.q,
    category: args.category,
    price: args.price,
    free_only: args.freeOnly,
    limit: args.limit,
    offset: args.offset,
    // Optional args are only sent when used, so older function versions keep working.
    ...(args.exact ? { exact: true } : {}),
    ...(args.platform ? { platform: args.platform } : {}),
    ...(args.sort !== 'relevance' ? { sort: args.sort } : {}),
  };
}

async function fetchSearchTools(args: NormalizedCatalogSearch) {
  const { data, error } = await supabase.rpc('search_tools', searchRpcArgs(args));
  const rows = searchToolsRowsForCache(Array.isArray(data) ? data : null, error, args);
  const tools = await attachCategories(rows);
  return {
    tools,
    total: rows[0]?.result_total ?? rows.length,
    publishedCount: rows[0]?.result_total ?? rows.length,
    suggestionPool: tools,
    correctedQuery: (typeof rows[0]?.corrected_query === 'string' && rows[0].corrected_query) || null,
  };
}

const getCachedSearchTools = unstable_cache(
  fetchSearchTools,
  ['search-tools-rpc'],
  catalogReadCache,
);

export async function searchPublishedCatalog(options: CatalogSearchOptions = {}) {
  const args = normalizeCatalogSearch(options);

  if (supabaseConfigured()) {
    // One code path for browsing and searching: search_tools() (migration 028) ranks, filters,
    // sorts and paginates. A failed read throws inside the cache and falls through here.
    try {
      return await getCachedSearchTools(args);
    } catch (error) {
      logSearchMiss('search_tools', error);
      if (!args.q && !args.platform && (args.sort === 'relevance' || args.sort === 'free' || args.sort === 'newest')) {
        const listed = await listPublishedTools({
          category: args.category,
          price: args.price,
          freeOnly: args.freeOnly,
          sort: args.sort,
          limit: args.limit,
          offset: args.offset,
        });
        if (listed) return listed;
      }
    }
  }

  return searchPublishedInMemory(args);
}

export async function listPublishedTools(options: {
  category?: string | null;
  price?: string | null;
  freeOnly?: boolean;
  /** 'name' is A to Z; only used by categories that must not be ranked. */
  sort?: CategorySort | 'name';
  /** Accessibility category filters (need, works on, price, offline, human help, camera or mic). */
  a11y?: A11yFilters;
  limit?: number;
  offset?: number;
}) {
  const category = normalizeCategorySlug(options.category);
  const limit = Math.min(Math.max(options.limit ?? CATALOG_PAGE_SIZE, 1), 50);
  const offset = Math.max(options.offset ?? 0, 0);

  const categoryRow = category ? await getCategoryBySlug(category) : null;
  const join = categoryRow
    ? `${TOOL_LIST_COLUMNS}, tool_categories!inner(is_primary, category_id, categories(id, slug, name, icon))`
    : `${TOOL_LIST_COLUMNS}, tool_categories(is_primary, category_id, categories(id, slug, name, icon))`;

  let query = supabase
    .from('tools')
    .select(join, { count: 'exact' })
    .eq('status', 'published');

  if (categoryRow) {
    query = query.eq('tool_categories.category_id', categoryRow.id);
  }
  if (options.freeOnly) query = query.eq('has_free_tier', true);
  if (options.price) query = query.eq('pricing_model', options.price);
  if (options.a11y) query = applyA11yFiltersToQuery(query, options.a11y);

  if (options.sort === 'name') {
    query = query.order('name');
  } else if (options.sort === 'newest') {
    query = query.order('last_verified_at', { ascending: false, nullsFirst: false }).order('updated_at', { ascending: false });
  } else if (options.sort === 'free') {
    query = query.order('has_free_tier', { ascending: false }).order('name');
  } else {
    query = query.order('editorial_score', { ascending: false, nullsFirst: false }).order('name');
  }

  const { data, count, error } = await query.range(offset, offset + limit - 1);
  if (error || !data) return null;

  return {
    tools: data.map(toListTool),
    total: count ?? data.length,
    publishedCount: count ?? data.length,
    suggestionPool: data.map((tool: any) => ({ id: tool.id, slug: tool.slug, name: tool.name, tagline: tool.tagline })),
  };
}

function publishedSuggestionFallback() {
  return fallbackTools.filter((tool) => tool.status === 'published');
}

function suggestionPoolQuery() {
  return supabase
    .from('tools')
    .select('id, slug, name, status, tagline')
    .eq('status', 'published');
}

async function fetchSuggestionPool() {
  const { data, error } = await suggestionPoolQuery();
  return suggestionPoolRowsForCache(data, error);
}

const getCachedSuggestionPool = unstable_cache(
  fetchSuggestionPool,
  ['published-suggestion-pool'],
  catalogReadCache,
);

export async function getPublishedSuggestionPool() {
  if (!supabaseConfigured()) {
    const { data } = await suggestionPoolQuery();
    if (data && data.length > 0) return data;
    return publishedSuggestionFallback();
  }
  try {
    return await getCachedSuggestionPool();
  } catch (error) {
    logSearchMiss('suggestion pool', error);
    return publishedSuggestionFallback();
  }
}

function categoriesQuery() {
  return supabase
    .from('categories')
    .select('id, slug, name, description, icon, sort_order')
    .order('sort_order');
}

async function fetchCategories() {
  const { data, error } = await categoriesQuery();
  return categoryRowsForCache(data, error);
}

const getCachedCategories = unstable_cache(
  fetchCategories,
  ['published-categories'],
  catalogReadCache,
);

export async function getCategories() {
  if (!supabaseConfigured()) {
    const { data } = await categoriesQuery();
    if (data && data.length > 0) return data;
    return taxonomyFallbackCategories();
  }
  try {
    return await getCachedCategories();
  } catch (error) {
    logSearchMiss('categories', error);
    return taxonomyFallbackCategories();
  }
}

export async function getCategoryBySlug(slug: string) {
  const normalized = normalizeCategorySlug(slug) || slug;
  const { data } = await supabase
    .from('categories')
    .select('id, slug, name, description, icon, sort_order')
    .eq('slug', normalized)
    .maybeSingle();

  if (data) return data;
  const fallback = taxonomyFallbackCategories().find((category) => category.slug === normalized);
  if (fallback) return fallback;
  // Preview-only sample for the accessibility category while its database row does not exist yet.
  // Never on production. See lib/a11y-preview-fixture.ts.
  if (normalized === A11Y_CATEGORY_SLUG && isA11yPreviewFixtureEnabled()) return A11Y_FIXTURE_CATEGORY;
  return null;
}

function offlineFacets(args: NormalizedFacetQuery): SearchFacets {
  const pool = fallbackTools.filter((tool) => tool.status === 'published').map(applyFallbackTaxonomy);
  const matched = args.q ? searchTools(pool, { q: args.q }) : pool;
  return computeFacets(
    matched as any[],
    { category: args.category || 'all', price: args.price || 'all', free: args.freeOnly, platform: args.platform || 'all' },
    taxonomyFallbackCategories().map((c: any) => ({ slug: c.slug, name: c.name })),
  );
}

async function fetchSearchFacets(args: NormalizedFacetQuery): Promise<SearchFacets> {
  const { data, error } = await supabase.rpc('search_tool_facets', {
    q: args.q,
    category: args.category,
    price: args.price,
    free_only: args.freeOnly,
    platform: args.platform,
    exact: args.exact,
  });
  return facetsFromRows(facetRowsForCache(Array.isArray(data) ? data : null, error));
}

const getCachedSearchFacets = unstable_cache(
  fetchSearchFacets,
  ['search-tool-facets'],
  catalogReadCache,
);

/** Live facet counts for the current query and filters (search_tool_facets, migration 028). */
export async function getSearchFacets(options: CatalogSearchOptions = {}): Promise<SearchFacets | null> {
  const args = normalizeFacetQuery(options);

  if (supabaseConfigured()) {
    try {
      return await getCachedSearchFacets(args);
    } catch (error) {
      // Migration 028 not applied yet, or the read failed: hide counts rather than show wrong ones.
      logSearchMiss('facets', error);
      return null;
    }
  }

  return offlineFacets(args);
}
