import { test, expect } from '@playwright/test';
import { affiliateGoMapFromRows } from '../lib/affiliate-links';
import { cacheableRows } from '../lib/public-cache';

const CDN_VALUE = 'max-age=300, stale-while-revalidate=3600';
const CDN_ROUTES = ['/category/:slug', '/budget', '/personas/:slug', '/tools', '/compare', '/finder'];

function headerMatches(source: string, pathname: string): boolean {
  // Same options Next uses for headers in buildCustomRoute (strict, case-insensitive).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { pathToRegexp } = require('next/dist/compiled/path-to-regexp') as {
    pathToRegexp: (
      path: string,
      keys: unknown[],
      options: { strict: boolean; sensitive: boolean; delimiter: string },
    ) => { test: (value: string) => boolean };
  };
  return pathToRegexp(source, [], { strict: true, sensitive: false, delimiter: '/' }).test(pathname);
}

test('catalog rows are not cacheable when the read fails or comes back empty', () => {
  expect(() => cacheableRows(null, { code: '402', message: 'Payment Required' }, 'catalog query returned no published tools')).toThrow(/402/);
  expect(() => cacheableRows(null, null, 'catalog query returned no published tools')).toThrow(/no published tools/);
  expect(() => cacheableRows([], null, 'catalog query returned no published tools')).toThrow(/no published tools/);
  const rows = [{ slug: 'grammarly' }];
  expect(cacheableRows(rows, null, 'catalog query returned no published tools')).toBe(rows);
});

test('affiliate map throws on errors and caches a successful empty read', () => {
  expect(() => affiliateGoMapFromRows(null, { message: 'fetch failed' })).toThrow(/unavailable/);
  expect(() => affiliateGoMapFromRows(null, null)).toThrow(/unavailable/);
  expect(affiliateGoMapFromRows([], null)).toEqual({});
  expect(affiliateGoMapFromRows([
    { go_slug: 'grammarly-go', tools: { slug: 'grammarly' } },
    { go_slug: 'jasper-go', tools: [{ slug: 'jasper' }] },
    { go_slug: null, tools: { slug: 'skipped' } },
  ], null)).toEqual({ grammarly: 'grammarly-go', jasper: 'jasper-go' });
});

test('CDN cache headers cover public catalog routes and skip admin, api, and go', async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const config = require('../next.config.js');
  const groups: { source: string; headers: { key: string; value: string }[] }[] = await config.headers();
  const cdn = groups.filter((group) =>
    group.headers.some((header) => header.key === 'Vercel-CDN-Cache-Control')
  );

  expect(cdn.map((group) => group.source)).toEqual(CDN_ROUTES);
  for (const group of cdn) {
    expect(group.headers).toEqual([{ key: 'Vercel-CDN-Cache-Control', value: CDN_VALUE }]);
  }

  const sources = groups.map((group) => group.source);
  expect(sources.some((source) => source.includes('admin') || source.includes('/api') || source.includes('/go'))).toBe(false);

  expect(headerMatches('/tools', '/tools')).toBe(true);
  expect(headerMatches('/tools', '/tools/grammarly')).toBe(false);
  expect(headerMatches('/budget', '/budget')).toBe(true);
  expect(headerMatches('/budget', '/budget/extra')).toBe(false);
  expect(headerMatches('/compare', '/compare')).toBe(true);
  expect(headerMatches('/finder', '/finder')).toBe(true);
  expect(headerMatches('/personas/:slug', '/personas/sarah')).toBe(true);
  expect(headerMatches('/personas/:slug', '/personas')).toBe(false);
  expect(headerMatches('/personas/:slug', '/personas/sarah/edit')).toBe(false);
  expect(headerMatches('/category/:slug', '/category/writing')).toBe(true);
});
