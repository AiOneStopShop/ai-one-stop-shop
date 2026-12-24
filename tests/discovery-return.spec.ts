import { test, expect } from '@playwright/test';
import { recommendFinderTools } from '../lib/finder-recommendations';
import type { CatalogTool } from '../lib/catalog-tools';

test.beforeEach(async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('cookieConsent', 'declined'));
});

for (const situation of ['work', 'business', 'everyday']) {
  test(`Finder restores ${situation} on Back and clears on Start over`, async ({page}) => {
    await page.goto('/finder?situation=' + situation);
    await page.getByLabel('Free only').check();
    await page.getByLabel(/Beginner -/).check();
    await page.getByRole('button', {name: 'Get recommendations'}).click();
    const first = page.getByRole('link', {name: 'View details'}).first();
    await expect(first).toBeVisible();
    const path = await first.getAttribute('href');
    await first.click();
    await expect(page).toHaveURL(url => url.pathname === path);
    await page.goBack();
    await expect(first).toHaveAttribute('href', path!);
    await page.getByText('Edit answers', {exact:true}).click();
    await expect(page.getByLabel('Free only')).toBeChecked();
    await expect(page.getByLabel(/Beginner -/)).toBeChecked();
    await page.getByRole('button', {name: 'Get recommendations'}).click();
    await page.getByText('Start over', {exact:true}).click();
    await page.reload();
    await expect(page.locator('main input:checked')).toHaveCount(0);
  });
}

test('zero budget keeps free tier context when comparing', async ({page}) => {
  await page.goto('/budget?budget=0');
  await expect(page.getByTestId('toolkit-slot').first()).toBeVisible();
  await expect(page.locator('[data-price-kind]:not([data-price-kind="free"]):not([data-price-kind="empty"])')).toHaveCount(0);
  // Fallback has only one verified match for the default jobs. Exercise two supported jobs too.
  if (await page.getByRole('link',{name:'Compare these tools'}).count()===0) {
    await page.goto('/budget?budget=0&goals=writing,coding');
  }
  await page.getByRole('link',{name:'Compare these tools'}).click();
  const prices = page.getByRole('row').filter({hasText:'Pricing'}).locator('td');
  await expect(prices.first()).toBeVisible();
  for (const cell of await prices.all()) await expect(cell).toContainText('Free');
});

test('everyday fit and experience use catalog evidence', () => {
  const now = Date.now();
  const tool = (slug:string, category:string, platform:string) => ({
    slug, id:slug, name:slug, tagline:null, description:null, website_url:'https://example.com', has_free_tier:true, is_sponsored:false, platforms:[platform], features:[], pricing_model:'free',
    source_url:'https://example.com', pricing_summary:'Free', last_verified_at:new Date(now).toISOString(),
    tool_categories:[{categories:{slug:category}}],
  } satisfies CatalogTool);
  const tools = [tool('designer','design','Web'),tool('api','chat-assistants','API'),tool('web','chat-assistants','Web')];
  expect(recommendFinderTools(tools,'other','free',now,'beginner').map(t=>t.slug)).toEqual(['web','api']);
  expect(recommendFinderTools(tools,'other','free',now,'advanced')[0].slug).toBe('api');
});

test('homepage remembers the chosen goal after Back', async ({page}) => {
  await page.goto('/');
  const goal = page.getByRole('button', {name:'Everyday', exact:true});
  await goal.click();
  await page.getByRole('link',{name:'Get recommendations'}).click();
  await expect(page).toHaveURL(/situation=everyday/);
  await page.goBack();
  await expect(goal).toHaveAttribute('aria-pressed','true');
});

test('sample navigation is confined to the fixture build', async ({page}) => {
  for (const path of ['/', '/categories']) {
    await page.goto(path);
    const sample = page.getByRole('link', {name:/preview with sample listings/i});
    if (process.env.A11Y_PREVIEW_FIXTURE === '1') {
      await expect(sample).toHaveAttribute('href','/category/accessibility-assistive-ai');
      await sample.click();
      await expect(page.getByRole('heading',{name:'Browse by need'})).toBeVisible();
    } else {
      await expect(sample).toHaveCount(0);
    }
  }
});
