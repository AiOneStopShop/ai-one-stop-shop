import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  A11Y_CATEGORY_SLUG,
  A11Y_DESCRIPTION,
  A11Y_NEEDS,
  A11Y_NO_MEDICAL_DETAILS_LINE,
  A11Y_OVERLAY_LINE,
  A11Y_PURPOSE_LINE,
  A11Y_PRIVACY_LINK_TEXT,
  A11Y_STANDARD_LINE,
  A11Y_SAFETY_LINE_1,
  A11Y_SAFETY_LINE_2,
  A11Y_TITLE,
  A11Y_WRONG_WORD_LINE,
  a11yFilterParams,
  a11yNeedLabelsForTags,
  applyA11yFiltersToQuery,
  getCategoryPageCopy,
  hasActiveA11yFilters,
  matchesA11yFilters,
  parseA11yFilters,
  parseA11yNotes,
} from '../lib/a11y-category';
import {
  A11Y_FIXTURE_TOOLS,
  isA11yPreviewFixtureEnabled,
  listA11yFixtureTools,
} from '../lib/a11y-preview-fixture';

/* ---------- pure logic (no server needed) ---------- */

test.describe('category page copy', () => {
  test('other categories keep "Best {name} AI tools"', () => {
    const copy = getCategoryPageCopy({ slug: 'writing', name: 'Writing', description: 'Draft and edit' });
    expect(copy.heading).toBe('Best Writing AI tools');
    expect(copy.metaTitle).toBe('Best Writing AI Tools');
    expect(copy.description).toBe('Draft and edit');
    expect(copy.unranked).toBe(false);
    expect(copy.accessibility).toBe(false);
  });

  test('accessibility uses its own plain title, never "best"', () => {
    const copy = getCategoryPageCopy({ slug: A11Y_CATEGORY_SLUG, name: 'Accessibility & assistive AI' });
    expect(copy.heading).toBe('Accessibility & assistive AI tools');
    expect(copy.metaTitle).toBe(A11Y_TITLE);
    expect(copy.unranked).toBe(true);
    for (const text of [copy.heading, copy.metaTitle, copy.description ?? '', A11Y_STANDARD_LINE, A11Y_OVERLAY_LINE]) {
      expect(text.toLowerCase()).not.toContain('best');
    }
  });

  test('Lexi-approved strings are unchanged', () => {
    expect(A11Y_DESCRIPTION).toBe(
      "Find AI tools that people use for seeing, hearing, speaking, moving, focus, and learning. Each listing says what we checked, what we did not, and what the tool's own pages say about your voice, camera, or files. We show the date we read each page, and details can change.",
    );
    expect(A11Y_OVERLAY_LINE).toBe('This category is about assistive AI tools people use. It does not list website overlay widgets.');
    expect(A11Y_SAFETY_LINE_1).toBe(
      'These tools can make mistakes. Do not rely on them alone for medicine, doses, allergies, or anything where a mistake could hurt you. Check with another person, the printed label, or your pharmacist.',
    );
    expect(A11Y_SAFETY_LINE_2).toBe('Do not use this tool to find your way or to spot obstacles. We have not reviewed it for that.');
    expect(A11Y_WRONG_WORD_LINE).toBe('Is a word on this page wrong for you? Tell us.');
    expect(A11Y_NO_MEDICAL_DETAILS_LINE).toBe("Please don't send medical details. Tell us what's wrong on the page.");
    expect(A11Y_STANDARD_LINE).toBe('This page is about tools people use. It does not say whether any tool or website meets an accessibility standard.');
    expect(A11Y_PURPOSE_LINE).toBe('We read what you send to review and fix this page. Your email goes to our contact inbox and is handled under our Privacy policy.');
    expect(A11Y_PURPOSE_LINE).toContain(A11Y_PRIVACY_LINK_TEXT);
  });
});

test.describe('filters', () => {
  test('parse ignores unknown values and never offers a diagnosis filter', () => {
    const f = parseA11yFilters({ need: 'adhd', cost: 'lots', platform: ['iphone', 'bogus', 'web'], offline: '1' });
    expect(f.need).toBeNull();
    expect(f.cost).toBeNull();
    expect(f.platforms).toEqual(['iphone', 'web']);
    expect(f.offline).toBe(true);
    expect(f.humanHelp).toBe(false);
    expect(A11Y_NEEDS.map((n) => n.label.toLowerCase()).join(' ')).not.toMatch(/adhd|autis|dyslex|blind people|deaf people/);
  });

  test('round trip through the query string', () => {
    const f = parseA11yFilters({ need: 'seeing-reading', platform: 'android', cost: 'free-plan', help: '1', cammic: '1' });
    expect(parseA11yFilters(Object.fromEntries(new URLSearchParams(a11yFilterParams(f))))).toEqual(f);
    expect(hasActiveA11yFilters(f)).toBe(true);
    expect(hasActiveA11yFilters(parseA11yFilters({}))).toBe(false);
  });

  test('in-memory matching: need, platform, price, yes/no tags', () => {
    const tool = { tags: ['a11y-seeing-reading', 'a11y-camera-mic'], platforms: ['iOS', 'Web'], pricing_model: 'freemium', has_free_tier: true };
    expect(matchesA11yFilters(tool, parseA11yFilters({}))).toBe(true);
    expect(matchesA11yFilters(tool, parseA11yFilters({ need: 'seeing-reading' }))).toBe(true);
    expect(matchesA11yFilters(tool, parseA11yFilters({ need: 'hearing-captions' }))).toBe(false);
    expect(matchesA11yFilters(tool, parseA11yFilters({ platform: ['iphone'] }))).toBe(true);
    expect(matchesA11yFilters(tool, parseA11yFilters({ platform: ['windows', 'mac'] }))).toBe(false);
    expect(matchesA11yFilters(tool, parseA11yFilters({ cost: 'free-plan' }))).toBe(true);
    expect(matchesA11yFilters(tool, parseA11yFilters({ cost: 'free' }))).toBe(false);
    expect(matchesA11yFilters(tool, parseA11yFilters({ cost: 'paid' }))).toBe(true);
    expect(matchesA11yFilters(tool, parseA11yFilters({ cammic: '1' }))).toBe(true);
    // A tool with no answer on a point does not match that filter.
    expect(matchesA11yFilters(tool, parseA11yFilters({ offline: '1' }))).toBe(false);
    expect(matchesA11yFilters(tool, parseA11yFilters({ help: '1' }))).toBe(false);
  });

  test('database query builder gets the same filters', () => {
    const calls: Array<[string, ...unknown[]]> = [];
    const q: any = {};
    for (const m of ['contains', 'overlaps', 'eq', 'neq']) q[m] = (...args: unknown[]) => (calls.push([m, ...args]), q);
    applyA11yFiltersToQuery(q, parseA11yFilters({ need: 'hearing-captions', platform: ['mac'], cost: 'paid', offline: '1' }));
    expect(calls).toEqual([
      ['contains', 'tags', ['a11y-hearing-captions', 'a11y-offline']],
      ['overlaps', 'platforms', ['Mac', 'macOS']],
      ['neq', 'pricing_model', 'free'],
    ]);
    calls.length = 0;
    applyA11yFiltersToQuery(q, parseA11yFilters({}));
    expect(calls).toEqual([]);
  });

  test('subcategory labels come from tags and a tool can have several', () => {
    expect(a11yNeedLabelsForTags(['a11y-hearing-captions', 'a11y-speech-communication', 'other'])).toEqual([
      'Hearing and captions',
      'Speech and communication',
    ]);
    expect(a11yNeedLabelsForTags(null)).toEqual([]);
  });
});

test.describe('listing notes degrade safely', () => {
  test('empty or malformed values give null, never a throw', () => {
    for (const bad of [null, undefined, '', 'text', 42, [], {}, { privacy: '' }, { privacy: 5 }, { safety_lines: 'x' }, { safety_lines: [1, null] }]) {
      expect(parseA11yNotes(bad)).toBeNull();
    }
  });

  test('keeps only the text fields it has, trimmed', () => {
    expect(parseA11yNotes({ privacy: '  Uses your camera.  ', checked: 'Read Dec 7, 2026', junk: 'x', not_checked: '' })).toEqual({
      privacy: 'Uses your camera.',
      checked: 'Read Dec 7, 2026',
    });
    expect(parseA11yNotes({ safety_lines: [A11Y_SAFETY_LINE_1, '', A11Y_SAFETY_LINE_2] })?.safetyLines).toEqual([A11Y_SAFETY_LINE_1, A11Y_SAFETY_LINE_2]);
  });
});

test.describe('preview fixture is preview-only', () => {
  test('off on production, even if the flag is set', () => {
    expect(isA11yPreviewFixtureEnabled({ VERCEL_ENV: 'production', A11Y_PREVIEW_FIXTURE: '1' })).toBe(false);
    expect(isA11yPreviewFixtureEnabled({ VERCEL_ENV: 'production' })).toBe(false);
  });
  test('off by default locally, on for Vercel previews or the explicit flag', () => {
    expect(isA11yPreviewFixtureEnabled({})).toBe(false);
    expect(isA11yPreviewFixtureEnabled({ VERCEL_ENV: 'preview' })).toBe(true);
    expect(isA11yPreviewFixtureEnabled({ A11Y_PREVIEW_FIXTURE: '1' })).toBe(true);
  });
  test('sample tools are clearly labelled and include one with empty notes', () => {
    expect(A11Y_FIXTURE_TOOLS.every((t) => t.name.startsWith('Preview sample'))).toBe(true);
    expect(A11Y_FIXTURE_TOOLS.some((t) => t.a11y_notes === null)).toBe(true);
    expect(listA11yFixtureTools(parseA11yFilters({ cammic: '1' }), 24, 0).total).toBe(4);
    expect(listA11yFixtureTools(parseA11yFilters({ need: 'focus-planning-learning' }), 24, 0).total).toBe(1);
    expect(listA11yFixtureTools(parseA11yFilters({ offline: '1', help: '1' }), 24, 0).total).toBe(0);
  });
});

/* ---------- pages (need a running server) ---------- */

const FIXTURE_ON = process.env.A11Y_PREVIEW_FIXTURE === '1';
const PAGE = `/category/${A11Y_CATEGORY_SLUG}`;

test.describe('without the preview fixture (what production does)', () => {
  test.skip(FIXTURE_ON, 'run against a server started without A11Y_PREVIEW_FIXTURE');

  test('the category 404s until its database row exists', async ({ request }) => {
    expect((await request.get(PAGE)).status()).toBe(404);
    expect((await request.get('/tools/preview-sample-camera-describer')).status()).toBe(404);
  });

  test('not listed on /categories or in the sitemap', async ({ request }) => {
    expect(await (await request.get('/categories')).text()).not.toContain(A11Y_CATEGORY_SLUG);
    expect(await (await request.get('/sitemap.xml')).text()).not.toContain(A11Y_CATEGORY_SLUG);
  });

  test('other categories keep their "Best ... AI tools" title', async ({ page }) => {
    await page.goto('/category/writing', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Best Writing AI tools');
    await expect(page).toHaveTitle(/Best Writing AI Tools/);
  });
});

test.describe('with the preview fixture', () => {
  test.skip(!FIXTURE_ON, 'start the server with A11Y_PREVIEW_FIXTURE=1 to run these');

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('cookieConsent', 'declined'));
  });

  test('plain title, one h1, notes block, needs, filters, report block', async ({ page }) => {
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveTitle(/Accessibility & assistive AI tools/);
    await expect(page).not.toHaveTitle(/best/i);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accessibility & assistive AI tools');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.getByText(A11Y_OVERLAY_LINE)).toBeVisible();
    await expect(page.getByText(A11Y_STANDARD_LINE)).toBeVisible();
    await expect(page.getByText(A11Y_SAFETY_LINE_1).first()).toBeVisible();
    await expect(page.getByText(A11Y_SAFETY_LINE_2)).toBeVisible();
    await expect(page.getByText(A11Y_WRONG_WORD_LINE)).toBeVisible();
    await expect(page.getByText(A11Y_NO_MEDICAL_DETAILS_LINE)).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Browse by need' })).toBeVisible();
    for (const legend of ['Works on', 'Price', 'More to check']) {
      await expect(page.getByRole('group', { name: legend })).toBeVisible();
    }
    for (const label of ['iPhone', 'Android', 'Windows', 'Mac', 'Web', 'Works offline or on the device', 'Human help available as a backup', 'Camera or microphone required']) {
      await expect(page.getByLabel(label, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole('heading', { level: 2, name: 'Preview sample: camera describer' })).toBeVisible();
    // no rank numbers
    await expect(page.locator('ol .text-green.font-bold')).toHaveCount(0);
  });

  test('filtering narrows the list, says how many, and can be cleared', async ({ page }) => {
    await page.goto(`${PAGE}?need=seeing-reading`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#a11y-result-count')).toHaveText('1 tool matches your filters.');
    await page.goto(`${PAGE}?offline=1&help=1`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('No tools match all of those filters.')).toBeVisible();
    await page.getByRole('link', { name: 'Clear all filters' }).first().click();
    await expect(page).toHaveURL(new RegExp(`${PAGE}$`));
  });

  test('filters work with the keyboard (no mouse)', async ({ page }) => {
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Camera or microphone required', { exact: true }).focus();
    await page.keyboard.press('Space');
    await page.getByRole('button', { name: 'Apply filters' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/cammic=1/);
  });

  test('camera sample shows the safety note right under the tagline on its tool page', async ({ page }) => {
    await page.goto('/tools/preview-sample-camera-describer', { waitUntil: 'domcontentloaded' });
    const tagline = page.getByText('A made-up app that uses the phone camera');
    const note = page.getByRole('note');
    await expect(note).toContainText(A11Y_SAFETY_LINE_1);
    await expect(note).toContainText(A11Y_SAFETY_LINE_2);
    const [t, n] = [await tagline.boundingBox(), await note.boundingBox()];
    expect(n!.y).toBeGreaterThan(t!.y);
    await expect(page.getByRole('heading', { level: 2, name: 'Accessibility notes' })).toBeVisible();
    await expect(page.getByText('What we did not check')).toBeVisible();
  });

  test('a listing with empty notes still renders and shows no empty notes block', async ({ page }) => {
    const response = await page.goto('/tools/preview-sample-task-planner', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 2, name: 'Accessibility notes' })).toHaveCount(0);
    await expect(page.getByRole('note')).toHaveCount(0);
  });

  for (const route of [PAGE, `${PAGE}?need=hearing-captions&platform=web`, `${PAGE}?offline=1&help=1`, '/tools/preview-sample-camera-describer', '/tools/preview-sample-task-planner']) {
    test(`axe: no serious or critical issues on ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious, serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes)`).join('\n')).toEqual([]);
    });
  }

  test('no horizontal scroll at 320px wide', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
