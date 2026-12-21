import { test, expect } from '@playwright/test';
import { normalizeComparisonSlugs, comparisonRowsForCache } from '../lib/compare-catalog';
import { rethrowQueryFailure, toolFromQuery } from '../lib/public-cache';
import {
  categoryRowsForCache,
  emptyCatalogIsFailure,
  facetRowsForCache,
  normalizeCatalogSearch,
  normalizeFacetQuery,
  searchToolsRowsForCache,
  suggestionPoolRowsForCache,
} from '../lib/search-catalog';
import { resolveToolPage } from '../lib/tool-lookup';

const PAYMENT_REQUIRED = { code: '402', message: 'Payment Required' };
const grammarly = { slug: 'grammarly', name: 'Grammarly', status: 'published' };

/**
 * `unstable_cache` stores only a returned value. Helpers the cached functions
 * call throw on a failed read, so the assignment below never runs.
 */
function cacheReturned<T>(store: Map<string, T>, key: string, read: () => T): T {
  const value = read();
  store.set(key, value);
  return value;
}

test('tool page returns notFound only for a true missing row', () => {
  expect(resolveToolPage('grammarly', grammarly, null)).toEqual(grammarly);
  expect(toolFromQuery(grammarly, null)).toEqual(grammarly);

  // No row and no error: the page calls notFound() when this returns null.
  expect(resolveToolPage('not-a-tool', null, null)).toBeNull();
  expect(resolveToolPage('not-a-tool', null, {
    code: 'PGRST116',
    message: 'JSON object requested, multiple (or no) rows returned',
    details: 'The result contains 0 rows',
  })).toBeNull();
  // Several rows is not a missing tool. Throw so it is not cached as a 404.
  expect(() => resolveToolPage('grammarly', null, {
    code: 'PGRST116',
    message: 'JSON object requested, multiple (or no) rows returned',
    details: 'Results contain 2 rows',
  })).toThrow(/PGRST116/);

  // A curated fallback slug is not a 404 when the read succeeded and found nothing.
  expect(resolveToolPage('grammarly', null, null, { fallbacks: [grammarly] })).toEqual(grammarly);

  const preview = { slug: 'preview-sample-reader', name: 'Preview sample', status: 'published' };
  expect(resolveToolPage('preview-sample-reader', null, null, { preview })).toEqual(preview);

  // A Supabase or network error throws, including when a fallback slug matches,
  // so the page does not call notFound() and Next does not cache a 404.
  expect(() => resolveToolPage('grammarly', null, PAYMENT_REQUIRED, {
    fallbacks: [grammarly],
    preview,
  })).toThrow(/402/);
  expect(() => toolFromQuery(null, { message: 'TypeError: fetch failed' }, 'tool query failed')).toThrow(/fetch failed/);
  expect(() => rethrowQueryFailure(new Error('socket hang up'), 'tool query failed')).toThrow(/socket hang up/);
  expect(() => toolFromQuery(null, PAYMENT_REQUIRED, 'affiliate link query failed')).toThrow(/402/);
  expect(toolFromQuery(null, null, 'affiliate link query failed')).toBeNull();
});

test('cached search and compare helpers do not cache errors', () => {
  const store = new Map<string, unknown>();
  const filtered = normalizeCatalogSearch({ q: 'zzzzqqq', category: 'all', price: 'all', platform: 'all' });
  const browse = normalizeCatalogSearch({});

  expect(filtered).toEqual(normalizeCatalogSearch({ q: 'zzzzqqq' }));
  expect(emptyCatalogIsFailure(filtered)).toBe(false);
  expect(emptyCatalogIsFailure(browse)).toBe(true);
  expect(normalizeFacetQuery({ q: 'Video', exact: true, freeOnly: true })).toEqual({
    q: 'video',
    category: null,
    price: null,
    freeOnly: true,
    platform: null,
    exact: true,
  });
  expect(normalizeComparisonSlugs([' cursor ', 'cursor', '', 'claude-pro'])).toEqual(['cursor', 'claude-pro']);

  const facetRow = [{ facet: 'total', value: 'all', label: 'All results', tool_count: 3 }];
  expect(cacheReturned(store, 'search-hit', () => searchToolsRowsForCache([grammarly], null, filtered))).toEqual([grammarly]);
  expect(cacheReturned(store, 'search-empty', () => searchToolsRowsForCache([], null, filtered))).toEqual([]);
  expect(cacheReturned(store, 'facets-hit', () => facetRowsForCache(facetRow, null))).toEqual(facetRow);
  expect(cacheReturned(store, 'categories-hit', () => categoryRowsForCache([{ slug: 'writing' }], null))).toEqual([{ slug: 'writing' }]);
  expect(cacheReturned(store, 'pool-hit', () => suggestionPoolRowsForCache([grammarly], null))).toEqual([grammarly]);
  expect(cacheReturned(store, 'compare-hit', () => comparisonRowsForCache([grammarly], null))).toEqual([grammarly]);

  const failures: Array<[string, () => unknown]> = [
    ['search-402', () => searchToolsRowsForCache(null, PAYMENT_REQUIRED, filtered)],
    ['search-browse-empty', () => searchToolsRowsForCache([], null, browse)],
    ['facets-402', () => facetRowsForCache(null, PAYMENT_REQUIRED)],
    ['facets-empty', () => facetRowsForCache([], null)],
    ['categories-402', () => categoryRowsForCache(null, { message: 'fetch failed' })],
    ['categories-empty', () => categoryRowsForCache([], null)],
    ['pool-402', () => suggestionPoolRowsForCache(null, PAYMENT_REQUIRED)],
    ['pool-empty', () => suggestionPoolRowsForCache([], null)],
    ['compare-402', () => comparisonRowsForCache(null, PAYMENT_REQUIRED)],
    ['compare-empty', () => comparisonRowsForCache([], null)],
  ];

  for (const [key, read] of failures) {
    expect(() => cacheReturned(store, key, read), key).toThrow();
    expect(store.has(key), key).toBe(false);
  }

  expect(store.has('search-hit')).toBe(true);
  expect(store.has('search-empty')).toBe(true);
  expect(store.has('compare-hit')).toBe(true);
});
