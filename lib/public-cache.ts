/** Shared tags for the public catalog data cache. Hourly, matching the route `revalidate` exports. */
export const PUBLIC_DATA_REVALIDATE_SECONDS = 60 * 60;

export const PUBLISHED_CATALOG_CACHE_TAG = 'published-catalog-tools';
export const AFFILIATE_GO_SLUGS_CACHE_TAG = 'active-affiliate-go-slugs';

export type QueryError = { message?: string; code?: string; details?: string | null } | null;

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
 *
 * Pass `{ allowEmpty: true }` when an empty list is a real answer (a search
 * that matched nothing). Leave it off when empty means the read failed.
 */
export function cacheableRows<T>(
  data: T[] | null,
  error: QueryError,
  failure: string,
  options?: { allowEmpty?: boolean },
): T[] {
  if (error || data == null || (data.length === 0 && !options?.allowEmpty)) {
    throw new Error(failureDetail(error, failure));
  }
  return data;
}

/**
 * PostgREST `.single()` when the result is zero rows.
 * The same code is used for multiple rows; that case is a real error and must throw.
 * `maybeSingle()` reports zero rows as `data: null` and `error: null` instead.
 */
export function isMissingRowError(error: QueryError): boolean {
  if (error?.code !== 'PGRST116') return false;
  const details = `${error.details || ''} ${error.message || ''}`;
  return /0 rows/i.test(details);
}

/**
 * One row from a tool or affiliate-link read.
 * No row is null, so the page can call `notFound()`. A Supabase or network
 * error, including HTTP 402, throws so Next renders a 5xx instead of caching a 404.
 */
export function toolFromQuery<T>(data: T | null, error: QueryError, failure = 'tool query failed'): T | null {
  if (error && !isMissingRowError(error)) {
    throw new Error(failureDetail(error, failure));
  }
  return data ?? null;
}

/** A rejected fetch (as opposed to a Supabase `{ error }` payload) is also a failed read. */
export function rethrowQueryFailure(cause: unknown, failure: string): never {
  const message = cause instanceof Error ? cause.message : 'network error';
  throw new Error(failureDetail({ message }, failure));
}
