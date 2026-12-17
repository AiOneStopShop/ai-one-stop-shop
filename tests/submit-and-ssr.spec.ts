import { test, expect } from '@playwright/test';
import { getClientIP } from '../lib/client-ip';

test('rate-limit IP prefers Vercel, then real-ip, then first XFF hop, then request.ip', () => {
  expect(getClientIP({
    headers: new Headers({
      'x-vercel-forwarded-for': ' 203.0.113.1 ',
      'x-real-ip': '198.51.100.2',
      'x-forwarded-for': '192.0.2.1, 10.0.0.1',
    }),
    ip: '198.51.100.20',
  })).toBe('203.0.113.1');

  expect(getClientIP({
    headers: new Headers({
      'x-real-ip': '198.51.100.2',
      'x-forwarded-for': '192.0.2.1, 10.0.0.1',
    }),
  })).toBe('198.51.100.2');

  expect(getClientIP({
    headers: new Headers({ 'x-forwarded-for': ' 192.0.2.1, 10.0.0.1 ' }),
  })).toBe('192.0.2.1');

  expect(getClientIP({
    headers: new Headers(),
    ip: '198.51.100.20',
  })).toBe('198.51.100.20');

  expect(getClientIP({ headers: new Headers() })).toBe('0.0.0.0');
});

test('submit rejects a non-URL with 400 url_invalid', async ({ request }) => {
  const response = await request.post('/api/submit-tool', {
    data: {
      toolName: 'Example',
      websiteUrl: 'not-a-url',
      contactEmail: 'reviewer@example.com',
    },
  });

  expect(response.status()).toBe(400);
  const body = await response.json();
  expect(body.errors).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ field: 'websiteUrl', code: 'url_invalid' }),
    ])
  );
});

test('/tools server HTML includes published tool cards', async ({ request }) => {
  const response = await request.get('/tools');
  expect(response.ok()).toBeTruthy();
  const html = await response.text();
  const articles = html.match(/<article\b/g) || [];
  expect(articles.length).toBeGreaterThanOrEqual(1);
  expect(articles.length).toBeLessThanOrEqual(24);
  const grepCount = html.split('\n').filter((line) => line.includes('<article')).length;
  expect(grepCount).toBe(articles.length);
  expect(html).not.toContain('Loading tools…');
});

test('submission outage keeps entries and announces a retry without blaming the visitor', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('cookieConsent', 'declined'));
  await page.route('**/api/submit-tool', route => route.fulfill({
    status: 503, json: {error: 'temporarily_unavailable'},
  }));
  await page.goto('/submit');
  await page.locator('#toolName').fill('Example');
  await page.locator('#websiteUrl').fill('https://example.com');
  await page.locator('#contactEmail').fill('reviewer@example.com');
  const rights = page.locator('#rightsConfirmed');
  if (await rights.isVisible()) await rights.check();
  await page.getByRole('button', {name: 'Submit tool'}).click();
  const alert = page.getByRole('main').getByRole('alert');
  await expect(alert).toContainText('temporarily unavailable');
  await expect(alert).toBeFocused();
  await expect(page.locator('#toolName')).toHaveValue('Example');
});

test('before JavaScript starts, submission details cannot enter a URL', async ({browser, baseURL}) => {
  const context = await browser.newContext({javaScriptEnabled: false, baseURL});
  try {
    const page = await context.newPage();
    await page.goto('/submit');
    await expect(page.locator('form:has(#toolName)')).toHaveAttribute('method', 'post');
    await expect(page.locator('#contactEmail')).toBeDisabled();
    await expect(page.locator('form:has(#toolName) button[type=submit]')).toBeDisabled();
    await expect(page.locator('form noscript')).toBeVisible();
  } finally {
    await context.close();
  }
});
