import { toolFromQuery, type QueryError } from '@/lib/public-cache';

type SlugStatus = { slug?: string | null; status?: string | null };

/**
 * Decide what a tool page should render.
 * Throws on a Supabase or network error (including HTTP 402) so the page and
 * `generateMetadata` do not call `notFound()` for an outage.
 * Returns null only when the read succeeded and nothing matched: no row, no
 * preview sample, and no curated fallback. The page calls `notFound()` for that.
 */
export function resolveToolPage<T extends SlugStatus>(
  slug: string,
  data: T | null,
  error: QueryError,
  options: { fallbacks?: readonly T[]; preview?: T | null } = {},
): T | null {
  const row = toolFromQuery(data, error);
  if (row) return row;
  if (options.preview) return options.preview;
  return options.fallbacks?.find((tool) => tool.slug === slug && tool.status === 'published') ?? null;
}
