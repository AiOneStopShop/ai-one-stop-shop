/** Shared tags for the public catalog data cache. Hourly, matching the route `revalidate` exports. */
export const PUBLIC_DATA_REVALIDATE_SECONDS = 60 * 60;

export const PUBLISHED_CATALOG_CACHE_TAG = 'published-catalog-tools';
export const AFFILIATE_GO_SLUGS_CACHE_TAG = 'active-affiliate-go-slugs';

export type QueryError = { message?: string; code?: string } | null;

function failureDetail(error: QueryError, fallback: string): string {
  if (!error) return fallback;
  const code = error.code ? String(error.code) : '';
  const message = (error.message || '').slice(0, 180);
  return [fallback, code, message].filter(Boolean).join(': ');
}

/**
 * Rows safe to store in the Next.js data cache.
 * `unstable_cache` persists only a returned value. Throwing on a transport
 * error (including HTTP 402) or an empty catalog skips the cache, so a bad
 * read cannot stick until the revalidate window ends.
 */
export function cacheableRows<T>(data: T[] | null, error: QueryError, failure: string): T[] {
  if (error || !data || data.length === 0) {
    throw new Error(failureDetail(error, failure));
  }
  return data;
}
