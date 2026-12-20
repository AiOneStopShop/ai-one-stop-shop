import { expect, test } from '@playwright/test';

test('Grace keeps dictated and typed drafts out of site requests', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', req => {
    if ((req.url() + (req.postData() || '')).includes('draftcanary')) sent.push(req.method());
  });
  await page.addInitScript(() => {
    class MockSpeech {
      onresult?: (event: unknown) => void;
      start() { this.onresult?.({ results: [[{ transcript: 'draftcanary example' }]] }); }
      abort() {}
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: MockSpeech });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Type instead' }).click();
  await page.getByRole('button', { name: 'Speak', exact: true }).click();
  const input = page.locator('#home-search');
  await expect(input).toHaveValue('draftcanary example');
  await page.waitForTimeout(600); // Exceed the suggestion debounce.
  await input.fill('draftcanary revised');
  await page.waitForTimeout(600);
  await input.press('Enter');
  await expect(page.getByText('Do you need a free tool?')).toBeVisible();
  await page.getByRole('button', { name: 'Free tools only' }).click();
  await expect(page.getByRole('heading', {name: /free match/})).toBeVisible();
  expect(page.url()).not.toContain('draftcanary');
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, history.state]))).not.toContain('draftcanary');
  await page.getByRole('button', { name: 'Close search' }).click();
  await expect(input).toHaveValue('');
  expect(sent).toEqual([]);
});

test('catalog page two stays reachable without a query string', async ({ page }) => {
  await page.goto('/tools');
  const next = page.locator('a[rel="next"]').first();
  test.skip(await next.count() === 0, 'Requires at least two pages of catalog fixtures');
  await expect(next).toHaveAttribute('href', '/tools/page/2');
  await next.click();
  await expect(page).toHaveURL(/\/tools\/page\/2$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/tools\/page\/2$/);
  await expect(page.locator('a[rel="prev"]').first()).toHaveAttribute('href', '/tools');
});
