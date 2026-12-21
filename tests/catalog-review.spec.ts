import {test, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import reviews from '../lib/assistive-review.json';
import {A11Y_SAFETY_LINE_1, A11Y_SAFETY_LINE_2} from '../lib/a11y-category';

test.skip(process.env.CATALOG_REVIEW_TEST !== '1', 'Isolated redesign preview only');

test.beforeEach(async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('cookieConsent', 'declined'));
});

test('catalog preview exposes the published copy and separate assistive reviews', async ({page}) => {
  test.setTimeout(120000);
  await page.goto('/');
  await expect(page.getByText(/Browse all 695 tools/)).toBeVisible();
  await page.getByRole('link',{name:/under review.*assistive/i}).click();
  await expect(page.locator('ol li.card')).toHaveCount(reviews.length);
  const problems = await new AxeBuilder({page}).analyze();
  expect(problems.violations.filter(v=>['critical','serious'].includes(v.impact || '')).map(v=>v.id)).toEqual([]);
  const links = await page.getByRole('link',{name:/View details:/}).evaluateAll(list=>list.map(a=>a.getAttribute('href')));
  for (const row of reviews) {
    const path = '/tools/preview-sample-' + row.slug;
    expect(links).toContain(path);
    await page.goto(path);
    await expect(page.getByRole('heading',{level:1})).toHaveText(row.name);
    await expect(page.locator('main dl dt')).toHaveCount(9);
    await expect(page.getByRole('link',{name:/Read the review source/})).toHaveAttribute('href',row.source);
    if(row.tags.includes('a11y-camera')) {
      await expect(page.getByText(A11Y_SAFETY_LINE_1,{exact:true})).toBeVisible();
      await expect(page.getByText(A11Y_SAFETY_LINE_2,{exact:true})).toBeVisible();
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test('preview validation is announced without storing a suggestion', async ({page}) => {
  await page.goto('/submit');
  const button = page.getByRole('button',{name:'Check preview form'});
  await expect(button).toBeVisible();
  await page.locator('#toolName').fill('Example');
  await page.locator('#websiteUrl').fill('https://example.invalid');
  await page.locator('#contactEmail').fill('reviewer@example.invalid');
  const rights = page.locator('#rightsConfirmed');
  if(await rights.isVisible()) await rights.check();
  const reply = page.waitForResponse(r=>r.url().endsWith('/api/submit-tool'));
  await button.click();
  expect(await (await reply).json()).toEqual({preview:true,validated:true,saved:false});
  await expect(page.getByRole('heading',{name:'Preview check passed'})).toBeFocused();
});
