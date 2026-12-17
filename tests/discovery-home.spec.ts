import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cookieConsent', 'declined'));
});

test('goal selection is shared and Finder receives the selected situation', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find AI for your real life.');
  const hero = page.getByRole('group', { name: 'Explore another goal' });
  const cards = page.getByRole('group', { name: 'Choose a goal' });
  await hero.getByRole('button', { name: 'Business' }).click();
  await expect(cards.getByRole('button', { name: /Run a business/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'Get recommendations' })).toHaveAttribute('href', '/finder?situation=business');
  await cards.getByRole('button', { name: /Get everyday help/ }).click();
  await expect(hero.getByRole('button', { name: 'Everyday' })).toHaveAttribute('aria-pressed', 'true');
  await cards.getByRole('button', { name: /Look for work/ }).focus();
  await page.keyboard.press('Enter');
  await expect(hero.getByRole('button', { name: 'Work' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Get recommendations' }).click();
  await expect(page).toHaveURL(/\/finder\?situation=work/);
  await expect(page.getByRole('radio', { name: /Writing:/ })).toBeChecked();
});

test('search submits the existing directory query', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('combobox', { name: /Search tools/ });
  await search.fill('Grammarly');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/\/tools\?q=Grammarly/);
});

test('mobile layout has no horizontal overflow; motion preference is respected', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Change 3D view' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.getByRole('button', { name: 'Change 3D view' }).click();
  await expect(page.getByRole('link', { name: 'Get recommendations' })).toBeVisible();
});

test('mobile suggestions leave the Search button usable', async ({page}) => {
  await page.setViewportSize({width: 375, height: 812});
  await page.goto('/');
  await page.getByRole('combobox', {name: /Search tools/}).fill('Grammarly');
  const list = page.getByRole('listbox', {name: 'Search suggestions'});
  await expect(list).toBeVisible();
  const submit = page.getByRole('button', {name: 'Search', exact: true});
  const button = await submit.boundingBox();
  const options = await list.boundingBox();
  expect(options!.y).toBeGreaterThanOrEqual(button!.y + button!.height);
  await submit.click();
  await expect(page).toHaveURL(/\/tools\?q=Grammarly/);
});
