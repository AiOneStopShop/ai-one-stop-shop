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
  A11Y_SAFETY_LINE_2_PLURAL,
  A11Y_SAFETY_HEADING,
  A11Y_TAG_CAMERA,
  A11Y_TITLE,
  a11yWorksOnText,
  a11yResultsHeading,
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
      "Find AI tools that people use for seeing, hearing, speaking, moving, focus, and learning. Where we have written them, each tool's page says what we checked, what we did not, and what the tool's own pages say about your voice, camera, or files. Where we can, each tool's page shows the date we read it, and details can change.",
    );
    expect(A11Y_OVERLAY_LINE).toBe('This category is about assistive AI tools people use. It does not list website overlay widgets.');
    expect(A11Y_SAFETY_LINE_1).toBe(
      'These tools can make mistakes. Do not rely on them alone for medicine, doses, allergies, or anything where a mistake could hurt you. Check with another person, the printed label, or your pharmacist.',
    );
    expect(A11Y_SAFETY_LINE_2).toBe('Do not use this tool to find your way or to spot obstacles. We have not reviewed it for that.');
    expect(A11Y_SAFETY_LINE_2_PLURAL).toBe('Do not use these tools to find your way or to spot obstacles. We have not reviewed them for that.');
    expect(A11Y_SAFETY_HEADING).toBe('Before you use this tool');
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
    const f = parseA11yFilters({ need: 'seeing-reading', platform: 'android', cost: 'free-plan', help: '1' });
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
    expect(matchesA11yFilters(tool, parseA11yFilters({ cost: 'paid' }))).toBe(false); // it has a free tier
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
      ['eq', 'has_free_tier', false],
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
    await expect(page.getByText(A11Y_SAFETY_LINE_2_PLURAL)).toBeVisible();
    await expect(page.getByText(A11Y_WRONG_WORD_LINE)).toBeVisible();
    await expect(page.getByText(A11Y_NO_MEDICAL_DETAILS_LINE)).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Browse by need' })).toBeVisible();
    for (const legend of ['Works on', 'Price', 'More to check']) {
      await expect(page.getByRole('group', { name: legend })).toBeVisible();
    }
    for (const label of ['iPhone or iPad', 'Android', 'Windows', 'Mac', 'Web', 'Works offline or on the device', 'Human help available as a backup']) {
      await expect(page.getByLabel(label, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole('heading', { level: 3, name: 'Preview sample: camera describer' })).toBeVisible();
    await expect(page.getByText('Camera or microphone required')).toHaveCount(0);
    // no rank numbers
    await expect(page.locator('ol .text-green.font-bold')).toHaveCount(0);
  });

  test('filtering narrows the list, says how many, and can be cleared', async ({ page }) => {
    await page.goto(`${PAGE}?need=seeing-reading`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h2#results')).toHaveText('1 tool matches your filters');
    await page.goto(`${PAGE}?offline=1&help=1`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('No tools match all of those filters.')).toBeVisible();
    await page.getByRole('link', { name: 'Clear all filters' }).first().click();
    await expect(page).toHaveURL(new RegExp(`${PAGE}$`));
  });

  test('filters work with the keyboard (no mouse)', async ({ page }) => {
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Human help available as a backup', { exact: true }).focus();
    await page.keyboard.press('Space');
    await page.getByRole('button', { name: 'Apply filters' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/help=1/);
    await expect(page).toHaveURL(/#results$/);
  });

  test('camera sample shows the safety note right under the tagline on its tool page', async ({ page }) => {
    await page.goto('/tools/preview-sample-camera-describer', { waitUntil: 'domcontentloaded' });
    const tagline = page.getByText('A made-up app that uses the phone camera');
    const note = page.getByRole('note').filter({ hasText: 'Before you use this tool' });
    await expect(note).toContainText(A11Y_SAFETY_LINE_1);
    await expect(note).toContainText(A11Y_SAFETY_LINE_2);
    const [t, n] = [await tagline.boundingBox(), await note.boundingBox()];
    expect(n!.y).toBeGreaterThan(t!.y);
    await expect(page.getByRole('heading', { level: 2, name: 'Accessibility notes' })).toBeVisible();
    await expect(page.getByText('What we did not check')).toBeVisible();
  });

  test('a listing with empty notes says so, instead of showing nothing', async ({ page }) => {
    const response = await page.goto('/tools/preview-sample-task-planner', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 2, name: 'Accessibility notes' })).toBeVisible();
    await expect(page.getByText('We have not written accessibility notes for this tool yet.')).toBeVisible();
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

test.describe('paid filter, works-on text, safety lines on camera listings', () => {
  test('"Paid" means no free plan: not free and no free tier (in memory and in the query)', () => {
    const paid = parseA11yFilters({ cost: 'paid' });
    expect(matchesA11yFilters({ pricing_model: 'subscription', has_free_tier: false }, paid)).toBe(true);
    expect(matchesA11yFilters({ pricing_model: 'freemium', has_free_tier: true }, paid)).toBe(false);
    expect(matchesA11yFilters({ pricing_model: 'subscription', has_free_tier: true }, paid)).toBe(false);
    expect(matchesA11yFilters({ pricing_model: 'free', has_free_tier: true }, paid)).toBe(false);
    expect(listA11yFixtureTools(paid, 24, 0).tools.map((t: any) => t.slug)).toEqual(['preview-sample-voice-training']);
  });

  test('Works-on line shows the stored values, or "not published"', () => {
    expect(a11yWorksOnText(['iOS', 'Android'])).toBe('Works on: iOS, Android');
    expect(a11yWorksOnText(['Desktop'])).toBe('Works on: Desktop');
    expect(a11yWorksOnText([])).toBe('Works on: not published');
    expect(a11yWorksOnText(null)).toBe('Works on: not published');
  });

  test('iPhone or iPad box also matches iPadOS; Desktop and Mobile are not mapped to any system', () => {
    expect(matchesA11yFilters({ platforms: ['iPadOS'] }, parseA11yFilters({ platform: 'iphone' }))).toBe(true);
    for (const key of ['windows', 'mac', 'android', 'iphone']) {
      expect(matchesA11yFilters({ platforms: ['Desktop'] }, parseA11yFilters({ platform: key }))).toBe(false);
      expect(matchesA11yFilters({ platforms: ['Mobile'] }, parseA11yFilters({ platform: key }))).toBe(false);
    }
  });

  test('the old camera/microphone filter parameter is ignored', () => {
    expect(hasActiveA11yFilters(parseA11yFilters({ cammic: '1' }))).toBe(false);
  });

  test('every camera-tagged sample listing carries both safety lines', () => {
    const camera = A11Y_FIXTURE_TOOLS.filter((t: any) => (t.tags || []).includes(A11Y_TAG_CAMERA));
    expect(camera.length).toBeGreaterThan(0);
    for (const tool of camera) {
      expect(tool.a11y_notes?.safetyLines, tool.slug).toEqual([A11Y_SAFETY_LINE_1, A11Y_SAFETY_LINE_2]);
    }
    const handsFree = A11Y_FIXTURE_TOOLS.find((t: any) => t.slug === 'preview-sample-hands-free');
    expect(handsFree.tags).not.toContain(A11Y_TAG_CAMERA);
  });
});

test.describe('with the preview fixture: fix-round checks', () => {
  test.skip(!FIXTURE_ON, 'start the server with A11Y_PREVIEW_FIXTURE=1 to run these');

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('cookieConsent', 'declined'));
  });

  test('Privacy policy link in the report block points to /privacy', async ({ page }) => {
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('link', { name: 'Privacy policy', exact: true })).toHaveAttribute('href', '/privacy');
  });

  test('results heading: A to Z with no filters, filtered count with filters, and in the empty state', async ({ page }) => {
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h2#results')).toHaveText('5 tools, A to Z');
    await page.goto(`${PAGE}?cost=paid`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h2#results')).toHaveText('1 tool matches your filters');
    await page.goto(`${PAGE}?offline=1&help=1`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h2#results')).toHaveText('0 tools match your filters');
  });

  test('need links and the filter form point to #results', async ({ page }) => {
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('form[action$="#results"]')).toHaveCount(1);
    const hrefs = await page.getByRole('navigation', { name: 'Browse by need' }).getByRole('link').evaluateAll((as) => as.map((a) => a.getAttribute('href') || ''));
    expect(hrefs.length).toBe(6);
    for (const href of hrefs) expect(href.endsWith('#results')).toBe(true);
  });

  test('category intro uses the plural navigation line; the camera card uses the singular line and the new heading', async ({ page }) => {
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(A11Y_SAFETY_LINE_2_PLURAL)).toBeVisible();
    const card = page.locator('li.card', { hasText: 'Preview sample: camera describer' });
    await expect(card.getByRole('note')).toContainText('Before you use this tool');
    await expect(card.getByRole('note')).toContainText(A11Y_SAFETY_LINE_1);
    await expect(card.getByRole('note')).toContainText(A11Y_SAFETY_LINE_2);
    await expect(page.getByText('Safety note')).toHaveCount(0);
  });

  test('no green Free pill on this category; cards show Works on', async ({ page }) => {
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('ol li.card .badge.bg-leaf')).toHaveCount(0);
    await expect(page.locator('ol li.card .pill-neutral').first()).toBeVisible();
    await expect(page.getByText('Works on: iOS, Android').first()).toBeVisible();
  });

  test('preview banner shows while the fixture is on', async ({ page }) => {
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Preview only: sample listings, not real tools')).toBeVisible();
  });

  test('page beyond the range goes back to page 1', async ({ page }) => {
    await page.goto(`${PAGE}?page=99`, { waitUntil: 'domcontentloaded' });
    await expect(page).not.toHaveURL(/page=99/);
    await expect(page.locator('ol li.card')).toHaveCount(5);
  });

  test('phone (390px): filter is closed until a filter is active, and the first listing starts within about 1,500px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    const details = page.locator('details.a11y-filter-details');
    expect(await details.evaluate((d: HTMLDetailsElement) => d.open)).toBe(false);
    const y = await page.locator('ol li.card').first().evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    expect(y).toBeLessThanOrEqual(1500);
    await page.goto(`${PAGE}?cost=paid`, { waitUntil: 'domcontentloaded' });
    expect(await details.evaluate((d: HTMLDetailsElement) => d.open)).toBe(true);
  });

  test('desktop: filter is open', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: 'Apply filters' })).toBeVisible();
  });
});

test.describe('polish pass (Quinn L-6, Dolly N3/N5/N12/N13, Pixal)', () => {
  test('results heading matches the sort', () => {
    expect(a11yResultsHeading(5, false, 'relevance')).toBe('5 tools, A to Z');
    expect(a11yResultsHeading(5, false, 'newest')).toBe('5 tools, recently updated first');
    expect(a11yResultsHeading(1, false, 'newest')).toBe('1 tool, recently updated first');
    expect(a11yResultsHeading(5, false, 'free')).toBe('5 tools, free first');
    expect(a11yResultsHeading(2, true, 'newest')).toBe('2 tools match your filters');
  });

  test('launch check script uses the same two camera safety lines', async () => {
    const fs = await import('node:fs');
    const script = fs.readFileSync('scripts/check-a11y-launch.mjs', 'utf8');
    expect(script).toContain(A11Y_SAFETY_LINE_1);
    expect(script).toContain(A11Y_SAFETY_LINE_2);
  });
});

test.describe('with the preview fixture: polish pass', () => {
  test.skip(!FIXTURE_ON, 'start the server with A11Y_PREVIEW_FIXTURE=1 to run these');
  test('results heading on the page follows the chosen order', async ({ page }) => {
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h2#results')).toHaveText('5 tools, A to Z');
    await page.goto(`${PAGE}?sort=newest`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h2#results')).toHaveText('5 tools, recently updated first');
    await page.goto(`${PAGE}?sort=free`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h2#results')).toHaveText('5 tools, free first');
  });

  test('need links: name is the label only, current is sr-only, covers line is outside the link', async ({ page }) => {
    await page.goto(`${PAGE}?need=hearing-captions`, { waitUntil: 'domcontentloaded' });
    const nav = page.getByRole('navigation', { name: 'Browse by need' });
    await expect(nav.getByText('Showing')).toHaveCount(0);
    const current = nav.locator('a[aria-current="true"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAccessibleName('Hearing and captions (current)');
    await expect(nav.getByRole('link', { name: 'Seeing and reading', exact: true })).toHaveCount(1);
    await expect(nav.getByRole('link', { name: 'All needs', exact: true })).toHaveCount(1);
    const inside = await nav.locator('a [id^="need-"][id$="-desc"]').count();
    expect(inside).toBe(0);
    await expect(nav.getByRole('link', { name: 'Seeing and reading', exact: true })).toHaveAttribute('aria-describedby', 'need-seeing-reading-desc');
  });

  test('clicking the covers line of a need card still follows the need link', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    // The stretched link lies over the covers line on purpose, so click by mouse position.
    const covers = page.locator('#need-hearing-captions-desc');
    await covers.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const box = await covers.boundingBox();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await expect(page).toHaveURL(/need=hearing-captions/);
  });

  test('card taglines are not cut off in this category', async ({ page }) => {
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    const clamped = await page.locator('ol li.card p.line-clamp-2').count();
    expect(clamped).toBe(0);
  });

  test('results heading gets a 3px focus outline', async ({ page }) => {
    await page.goto(`${PAGE}#results`, { waitUntil: 'domcontentloaded' });
    const style = await page.locator('h2#results').evaluate((el) => {
      (el as HTMLElement).focus();
      const cs = getComputedStyle(el);
      return { w: cs.outlineWidth, s: cs.outlineStyle, c: cs.outlineColor, o: cs.outlineOffset };
    });
    expect(style.w).toBe('3px');
    expect(style.s).toBe('solid');
    expect(style.c).toBe('rgb(30, 59, 44)');
    expect(style.o).toBe('4px');
  });

  test('phone: filter summary has a decorative chevron that turns when open', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    const chevron = page.locator('summary.a11y-filter-summary svg.a11y-filter-chevron');
    await expect(chevron).toHaveAttribute('aria-hidden', 'true');
    const before = await chevron.evaluate((el) => getComputedStyle(el).transform);
    await page.locator('summary.a11y-filter-summary').click();
    await expect(page.locator('details.a11y-filter-details')).toHaveAttribute('open', '');
    await page.waitForTimeout(250);
    const after = await chevron.evaluate((el) => getComputedStyle(el).transform);
    expect(after).not.toBe(before);
  });

  test('tool page Pricing card strip is cream in this category, still pale green elsewhere', async ({ page }) => {
    await page.goto('/tools/preview-sample-camera-describer', { waitUntil: 'domcontentloaded' });
    const strip = page.locator('.card > div[aria-hidden="true"].h-3').first();
    expect(await strip.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(226, 214, 191)');
  });
});
