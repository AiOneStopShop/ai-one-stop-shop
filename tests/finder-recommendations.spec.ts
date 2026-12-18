import { expect, test } from '@playwright/test';
import { recommendFinderTools } from '../lib/finder-recommendations';
import type { CatalogTool } from '../lib/catalog-tools';

const now = Date.parse('2026-12-16T00:00:00Z');
const base: CatalogTool = {
  id: 'base', slug: 'base', name: 'Sample editor', tagline: 'Writing help', description: null,
  website_url: 'https://example.com', source_url: 'https://example.com/pricing',
  pricing_summary: 'Free', pricing_model: 'free', has_free_tier: true,
  features: [], last_verified_at: '2026-12-01T00:00:00Z', is_sponsored: false,
  tool_categories: [{ is_primary: true, categories: { slug: 'writing', name: 'Writing' } }],
};

function tool(slug: string, override: Partial<CatalogTool> = {}): CatalogTool {
  return { ...base, id: slug, slug, name: slug, ...override };
}

test('free only excludes paid tools, trials, missing and stale evidence', () => {
  const rows = [
    tool('free'),
    tool('paid', { pricing_summary: '$20/month', pricing_model: 'subscription', has_free_tier: false }),
    tool('trial', { pricing_summary: '7-day free trial', pricing_model: 'subscription' }),
    tool('missing', { source_url: null }),
    tool('old', { last_verified_at: '2025-01-01' }),
    tool('unknown', { pricing_summary: null }),
  ];
  expect(recommendFinderTools(rows, 'writing', 'free', now).map(x => x.slug)).toEqual(['free']);
});

test('hard budget excludes expensive, annual and ambiguous paid plans; no paid fallback', () => {
  const rows = [
    tool('low', { pricing_summary: '$12/month', pricing_model: 'subscription', has_free_tier: false }),
    tool('high', { pricing_summary: '$25/month', pricing_model: 'subscription', has_free_tier: false }),
    tool('annual', { pricing_summary: '$9/month billed annually', pricing_model: 'subscription', has_free_tier: false }),
    tool('unknown', { pricing_summary: 'Contact sales', pricing_model: 'subscription', has_free_tier: false }),
  ];
  expect(recommendFinderTools(rows, 'writing', 'low', now).map(x => x.slug)).toEqual(['low']);
  expect(recommendFinderTools(rows, 'writing', 'free', now)).toEqual([]);
});

test('sponsorship cannot alter deterministic result order; category fit is required', () => {
  const rows = [tool('beta'), tool('alpha'), tool('gamma'), tool('wrong', { tool_categories: [{ is_primary: true, categories: { slug: 'music' } }] })];
  const first = recommendFinderTools(rows, 'writing', 'free', now);
  expect(first.map(x => x.slug)).toEqual(['alpha', 'beta', 'gamma']);
  expect(recommendFinderTools(rows.map(x => ({ ...x, is_sponsored: !x.is_sponsored })), 'writing', 'free', now)).toEqual(first);
});
