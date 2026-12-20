import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { GUIDES, getGuide } from '../lib/guides';
import {
  freePlanLabel,
  guideAnswer,
  guideFaq,
  guideTaskRows,
  lastReviewedIso,
  priceCheckRange,
  priceCheckRangeLabel,
  faqAnswerText,
  faqAnswerSchemaText,
  GUIDE_DISCLOSURE,
  llmsGuidesSection,
  priceFrom,
  type GuideEntry,
} from '../lib/guide-content';
import { generateFaqSchema, generateGuidePageSchema, safeJsonLd } from '../lib/json-ld';

const BASE = 'https://www.aionestop.shop';
const teachers = getGuide('best-ai-tools-for-teachers')!;

function entries(): GuideEntry[] {
  const tools: Record<string, GuideEntry['tool']> = {
    magicschool: { slug: 'magicschool', name: 'MagicSchool', tagline: null, pricing_summary: 'Free forever for teachers; Plus $12.99/mo', has_free_tier: true, last_verified_at: '2026-10-20T00:00:00Z' },
    'brisk-teaching': { slug: 'brisk-teaching', name: 'Brisk Teaching', tagline: null, pricing_summary: 'Free for teachers ($0)', has_free_tier: true, last_verified_at: '2026-10-26T14:35:02Z' },
    khanmigo: { slug: 'khanmigo', name: 'Khanmigo', tagline: null, pricing_summary: null, has_free_tier: null, last_verified_at: 'not a date' },
    grammarly: { slug: 'grammarly', name: 'Grammarly', tagline: null, pricing_summary: 'Pro $12/mo', has_free_tier: false, last_verified_at: null },
  };
  return teachers.picks.filter((p) => tools[p.slug]).map((pick) => ({ pick, tool: tools[pick.slug] }));
}

test('every guide pick has a task and teachers guide includes the classroom tools', () => {
  for (const guide of GUIDES) {
    expect(guide.topic.length).toBeGreaterThan(0);
    for (const pick of guide.picks) {
      expect(pick.task.trim().length, `${guide.slug}/${pick.slug}`).toBeGreaterThan(0);
      expect(pick.why).not.toMatch(/\$\d/); // prices come from the catalog, never the copy
    }
    expect(new Set(guide.picks.map((p) => p.slug)).size).toBe(guide.picks.length);
  }
  const slugs = teachers.picks.map((p) => p.slug);
  for (const slug of ['magicschool', 'brisk-teaching', 'eduaide', 'diffit', 'curipod']) expect(slugs).toContain(slug);
  expect(teachers.note).toMatch(/approved tools/);
});

test('answer block names the top picks and last reviewed is the newest valid date', () => {
  const list = entries();
  const answer = guideAnswer(teachers, list)!;
  expect(answer).toContain('MagicSchool');
  expect(answer).toContain('Brisk Teaching');
  expect(answer).toContain('Khanmigo');
  expect(answer).not.toContain('Grammarly');
  expect(answer).toContain('2 of the 4 picks list a free plan');
  expect(lastReviewedIso(list)).toBe('2026-10-26');
  expect(lastReviewedIso([])).toBeNull();
  expect(priceCheckRange(list)).toEqual({ oldest: '2026-10-20', newest: '2026-10-26' });
  expect(priceCheckRangeLabel(list)).toBe('Oct 20, 2026\u2013Oct 26, 2026');
  expect(guideAnswer(teachers, [])).toBeNull();
});

test('task table uses catalog prices and free-plan flags', () => {
  const rows = guideTaskRows(entries());
  expect(rows[0]).toMatchObject({ name: 'MagicSchool', freePlan: 'Yes', price: 'Free forever for teachers' });
  expect(rows.find((r) => r.slug === 'khanmigo')).toMatchObject({ freePlan: 'Not listed', price: 'See pricing page' });
  expect(rows.find((r) => r.slug === 'grammarly')).toMatchObject({ freePlan: 'No', price: 'Pro $12/mo' });
  expect(priceFrom('  ')).toBe('See pricing page');
  expect(freePlanLabel(true)).toBe('Yes');
});

test('FAQ has 3-5 entries that only restate stored facts, and valid FAQPage JSON-LD', () => {
  const faq = guideFaq(teachers, entries());
  expect(faq.length).toBeGreaterThanOrEqual(3);
  expect(faq.length).toBeLessThanOrEqual(5);
  const text = faq.map((f) => `${f.question} ${f.answer}`).join(' ');
  expect(text).toContain('Free forever for teachers; Plus $12.99/mo');
  expect(text).toContain('last checked between Oct 20, 2026 and Oct 26, 2026');
  expect(text).toContain('when we last checked');
  expect(text).toContain(GUIDE_DISCLOSURE);
  expect(text).not.toMatch(/never/i);
  expect(text).toMatch(/student names/);
  expect(text).not.toMatch(/we tested|users|rated|\d+(\.\d+)? stars|#1/i);

  const schema = generateFaqSchema(faq);
  const parsed = JSON.parse(safeJsonLd(schema));
  expect(parsed['@type']).toBe('FAQPage');
  expect(parsed.mainEntity).toHaveLength(faq.length);
  for (const q of parsed.mainEntity) {
    expect(q['@type']).toBe('Question');
    expect(q.acceptedAnswer['@type']).toBe('Answer');
    expect(q.acceptedAnswer.text.length).toBeGreaterThan(0);
  }
  expect(guideFaq(teachers, [])).toEqual([]);
});

test('guide page schema carries dateModified only when known', () => {
  const withDate = generateGuidePageSchema({ slug: teachers.slug, title: teachers.title, description: 'd', dateModified: '2026-10-26' });
  expect(withDate).toMatchObject({ '@type': 'CollectionPage', dateModified: '2026-10-26' });
  expect(withDate.url).toMatch(/\/guides\/best-ai-tools-for-teachers$/);
  const without = generateGuidePageSchema({ slug: teachers.slug, title: teachers.title, description: 'd', dateModified: null });
  expect('dateModified' in without).toBe(false);
});

test('llms.txt guides section lists the index and every guide', () => {
  const section = llmsGuidesSection(GUIDES, `${BASE}/`);
  expect(section.startsWith('## Guides')).toBe(true);
  expect(section).toContain(`${BASE}/guides\n`);
  for (const guide of GUIDES) {
    expect(section).toContain(`- ${guide.title}: ${BASE}/guides/${guide.slug} - ${guide.metaDescription}`);
  }
  const extra = llmsGuidesSection([...GUIDES, { ...GUIDES[0], slug: 'future-guide', title: 'Future guide' }], BASE);
  expect(extra).toContain(`- Future guide: ${BASE}/guides/future-guide`);
});

test('FAQ JSON-LD answer text equals the visible FAQ text', () => {
  const faq = guideFaq(teachers, entries());
  const parsed = JSON.parse(safeJsonLd(generateFaqSchema(faq.map((f) => ({ question: f.question, answer: faqAnswerSchemaText(f, BASE) })))));
  faq.forEach((item, i) => {
    expect(parsed.mainEntity[i].name).toBe(item.question);
    const stripped = parsed.mainEntity[i].acceptedAnswer.text.replace(/<[^>]+>/g, '');
    expect(stripped).toBe(faqAnswerText(item));
  });
  const how = parsed.mainEntity.find((q: { name: string }) => q.name === 'How did you choose these tools?');
  expect(how.acceptedAnswer.text).toContain(`<a href="${BASE}/disclosure">How we make money</a>`);
});

test('trades and real estate start guides use only fitting published jobs', () => {
  const trades = getGuide('where-should-a-trades-business-start-with-ai')!;
  const agent = getGuide('where-should-a-real-estate-agent-start-with-ai')!;
  expect(trades.title).toBe('Where should a trades business start with AI?');
  expect(agent.title).toBe('Where should a real estate agent start with AI?');
  expect(trades.picks.map((pick) => pick.slug)).toEqual([
    'goodcall',
    'jobber',
    'nicejob',
    'smith-ai-receptionist',
  ]);
  expect(agent.picks.map((pick) => pick.slug)).toEqual([
    'listing-ai',
    'goodcall',
    'nicejob',
    'smith-ai-receptionist',
  ]);

  const blob = JSON.stringify([trades, agent]);
  expect(blob).not.toMatch(/housecall|servicetitan|podium|\bhandy\b|buddy|kati|katica|bartolec|sarah chen|marcus johnson|emily rodriguez/i);
  expect(blob).not.toMatch(/\$\d/);
  expect(blob).not.toMatch(/cleaning/i);

  const jobber = trades.picks.find((pick) => pick.slug === 'jobber')!;
  expect(jobber.task).toMatch(/quotes, invoices, and scheduling/i);
  expect(jobber.why).toMatch(/field-service software/i);
  expect(jobber.why).toMatch(/Jobber also offers optional AI tools\. Some, like the AI Receptionist, cost extra on Core\. You can send quotes and invoices without them\./);
  expect(jobber.why).not.toMatch(/included if you want them later/i);
  expect(jobber.why).not.toMatch(/AI-only/i);
  expect(jobber.why).not.toMatch(/\$\d/);
  expect(jobber.task).not.toMatch(/call|phone|receptionist/i);

  const recordingNote = 'If you use an AI phone agent, set the greeting to tell callers they are talking with an AI and that the call is recorded. Some states, including Washington and California, require everyone on a call to agree before it is recorded. This is general information, not tax, legal, licensing, or insurance advice.';
  expect(trades.note).toBe('We don\u2019t list a tool for social posts for a trades business yet. ' + recordingNote);
  expect(agent.note).toBe('We don\u2019t list a tool for offers or contracts yet. ' + recordingNote);

  const goodcallTrades = trades.picks.find((pick) => pick.slug === 'goodcall')!;
  const goodcallAgent = agent.picks.find((pick) => pick.slug === 'goodcall')!;
  expect(goodcallTrades.why).toBe('Let an AI phone agent answer when you cannot pick up. You set the greeting, the questions, and who a caller can be transferred to. Goodcall says callers are told they are speaking with an AI assistant. Every call is recorded, so you can review it afterward. Keep the AI and recording notice in your greeting. You decide what it is allowed to do.');
  expect(goodcallAgent.why).toBe('Let an AI phone agent answer while you are in a showing or a meeting. You set the greeting, the questions, and who a caller can be transferred to. Goodcall says callers are told they are speaking with an AI assistant. Calls are recorded, so keep the AI and recording notice in your greeting. You decide what it is allowed to do.');

  const reviewAsk = 'Ask every customer, not only the happy ones, and don\u2019t offer a reward for a good review.';
  const nicejobTrades = trades.picks.find((pick) => pick.slug === 'nicejob')!;
  const nicejobAgent = agent.picks.find((pick) => pick.slug === 'nicejob')!;
  expect(nicejobTrades.why).toBe('Ask the customer for a review by text or email after the job. NiceJob sends those requests. Optional AI replies, on the Pro plan, can draft a response. Turn on approval mode so you read and approve each reply before it posts. Without it, replies post on their own. ' + reviewAsk);
  expect(nicejobAgent.why).toBe('Ask the customer for a review by text or email after you help a client. NiceJob sends those requests. Optional AI replies, on the Pro plan, can draft a response. Turn on approval mode so you read and approve each reply before it posts. Without it, replies post on their own. ' + reviewAsk);

  const smith = 'Use this when a call may need a person to step in. Smith.ai answers the call and asks questions so you know what the caller needs. You can train it and try it before it takes live calls. If a call needs a person, it can be transferred to a live receptionist. Some live-agent help is a per-call add-on, so check what your plan includes. You set the greeting callers hear. Use it to tell callers they are talking with an AI and that the call is recorded.';
  expect(trades.picks.find((pick) => pick.slug === 'smith-ai-receptionist')!.why).toBe(smith);
  expect(agent.picks.find((pick) => pick.slug === 'smith-ai-receptionist')!.why).toBe(smith);
  expect(agent.picks.find((pick) => pick.slug === 'listing-ai')!.why).toBe('Draft the listing description and a social post for one listing, then read both before you publish. Describe the home, not the kind of buyer it suits, and check every fact. You are still responsible for a fair, accurate listing. ListingAI can also virtually stage the listing photos. If you use staged photos, label them the way your MLS and state require. You approve what goes out.');
  expect(trades.problem.join(' ')).toMatch(/oneTomorrow/);
  expect(agent.problem.join(' ')).toMatch(/oneTomorrow/);
  expect(trades.extraFaq?.[0].answer).toMatch(/not tax, legal, licensing, or insurance advice/i);
  expect(agent.related.map((link) => link.href)).toContain(`/guides/${trades.slug}`);
  expect(trades.related.map((link) => link.href)).toContain(`/guides/${agent.slug}`);

  const priced = guideFaq(
    trades,
    trades.picks.map((pick) => ({
      pick,
      tool: {
        slug: pick.slug,
        name: pick.slug,
        tagline: null,
        pricing_summary: 'Catalog price for ' + pick.slug,
        has_free_tier: false,
        last_verified_at: '2026-11-29T00:00:00Z',
      },
    }))
  );
  expect(priced.length).toBeLessThanOrEqual(5);
  expect(priced.map((item) => item.answer).join(' ')).toContain('Catalog price for jobber');
  expect(priced.map((item) => item.answer).join(' ')).toMatch(/not tax, legal, licensing, or insurance advice/);

  expect(readFileSync('app/page.tsx', 'utf8')).toContain('<GraceHero');
  const home = readFileSync('components/GraceHero.tsx', 'utf8');
  const finder = readFileSync('app/finder/FinderClient.tsx', 'utf8');
  const claire = readFileSync('app/personas/[slug]/page.tsx', 'utf8');
  for (const source of [home, finder]) {
    expect(source).toContain('/guides/where-should-a-trades-business-start-with-ai');
    expect(source).toContain('/guides/where-should-a-real-estate-agent-start-with-ai');
  }
  expect(claire).toContain("persona.slug === 'claire'");
  expect(claire).toContain('/guides/where-should-a-trades-business-start-with-ai');
  expect(home).toContain('href="/finder?situation=business"');
  expect(finder).toContain("{situation === 'business' && (");
  expect(finder).not.toContain("{useCase === 'productivity' && (");
  expect(blob).not.toMatch(/\d+ of the \d+ picks/);

  const page = readFileSync('app/guides/[slug]/page.tsx', 'utf8');
  expect(page).toContain('role="list"');
  expect(page).toContain('<ol role={phoneFirst ? \'list\' : undefined} className="space-y-6 list-none m-0 p-0">');
  expect(page.slice(page.indexOf('Our picks'))).not.toContain('role="list"');
  expect(home).toContain('role="list"');
  expect(finder).toContain('role="list"');
  expect(page).toContain("Why it&apos;s here:");
  expect(page).toContain('className="text-green hover:underline focus-ring rounded"');
  expect(page).toContain('className="inline-flex items-center gap-1 mt-3 text-green font-medium hover:underline focus-ring rounded"');
  expect(page).toContain('Prices are the first plan listed in our catalog.');
  expect(page).toContain('The price is left off this list. The full price is on each pick card below.');
  expect(page).not.toContain('opening of the catalog summary');
  expect(page).not.toMatch(/phoneFirst \? \(/);
  const existingCard = page.slice(page.indexOf("Why it&apos;s here:"));
  expect(existingCard).not.toContain('min-h-[44px]');
});

test('free-plan count is computed from live has_free_tier flags', () => {
  const trades = getGuide('where-should-a-trades-business-start-with-ai')!;
  const rows = (flags: Array<boolean | null>) =>
    trades.picks.map((pick, index) => ({
      pick,
      tool: {
        slug: pick.slug,
        name: pick.slug,
        tagline: null,
        pricing_summary: 'Catalog price for ' + pick.slug,
        has_free_tier: flags[index],
        last_verified_at: '2026-11-29T00:00:00Z',
      },
    }));

  const none = guideAnswer(trades, rows([false, false, false, false]))!;
  expect(none).not.toMatch(/\d+ of the \d+ picks/);
  expect(none).not.toMatch(/free plan/i);

  const one = guideAnswer(trades, rows([false, false, false, true]))!;
  expect(one).toContain('1 of the 4 picks lists a free plan on its pricing page');
  expect(one).not.toContain('their pricing page');
  expect(one).not.toContain('2 of the 4');
  expect(one).not.toContain('3 of the 4');

  const two = guideAnswer(trades, rows([true, false, false, true]))!;
  expect(two).toContain('2 of the 4 picks list a free plan on their pricing page');

  const three = guideAnswer(trades, rows([true, false, true, true]))!;
  expect(three).toContain('3 of the 4 picks list a free plan on their pricing page');

  const guideSource = readFileSync('lib/guides.ts', 'utf8');
  const answerSource = readFileSync('lib/guide-content.ts', 'utf8');
  expect(guideSource).not.toMatch(/\d+ of the \d+ picks/);
  expect(answerSource).toContain('tool.has_free_tier === true');
  expect(answerSource).not.toMatch(/goodcall/i);
});

test('guide copy has no unverified claims flagged in legal review', () => {
  const copy = teachers.picks.map((p) => p.why).join(' ');
  expect(copy).not.toMatch(/small team of working teachers|ready to print|Weekly/);
});

test('pick by task stacks on a phone and stays a table on a wide screen', async ({ page }) => {
  test.skip(!process.env.PLAYWRIGHT_BASE_URL, 'needs a running server');
  const guides = ['/guides/best-ai-tools-for-teachers', '/guides/ai-tools-under-20-a-month'];

  for (const path of guides) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    const stack = page.getByTestId('guide-task-stack');
    const table = page.getByTestId('guide-task-table');
    await expect(stack).toBeVisible();
    await expect(stack).toHaveAttribute('aria-labelledby', 'pick-by-task');
    await expect(page.locator('#pick-by-task')).toHaveText('Pick by task');
    await expect(table).toBeHidden();

    const items = stack.locator('li');
    const rows = table.locator('tbody tr');
    const count = await items.count();
    expect(count).toBeGreaterThan(0);
    expect(await rows.count()).toBe(count);

    for (let i = 0; i < count; i++) {
      const item = items.nth(i);
      const row = rows.nth(i);
      const task = (await row.locator('td').nth(0).textContent())?.trim() ?? '';
      const name = (await row.locator('th[scope="row"]').textContent())?.trim() ?? '';
      const free = (await row.locator('td').nth(1).textContent())?.trim() ?? '';
      const price = (await row.locator('td').nth(2).textContent())?.trim() ?? '';
      const href = await row.locator('th[scope="row"] a').getAttribute('href');
      await expect(item).toContainText(task);
      const link = item.getByRole('link', { name, exact: true });
      await expect(link).toHaveAttribute('href', href!);
      expect(href).toMatch(/^\/tools\//);
      const box = await link.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      await expect(item).toContainText(`Free plan: ${free}`);
      const shown = `${task}\n${name}\nFree plan: ${free}`;
      if (price && !shown.includes(price)) {
        expect(await item.innerText()).not.toContain(price);
      }
    }

    const narrowNote = page.getByText('The price is left off this list. The full price is on each pick card below.');
    const wideNote = page.getByText('Prices are the first plan listed in our catalog. Full pricing is in each pick below.');
    await expect(narrowNote).toBeVisible();
    await expect(wideNote).toBeHidden();

    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(table).toBeVisible();
    await expect(stack).toBeHidden();
    await expect(table.locator('caption')).toContainText('with free plan and starting price');
    await expect(table.locator('thead th[scope="col"]')).toHaveCount(4);
    await expect(table.locator('tbody th[scope="row"]')).toHaveCount(count);
    await expect(wideNote).toBeVisible();
    await expect(narrowNote).toBeHidden();
  }
});

test('visible guide FAQ matches FAQPage JSON-LD on the rendered page', async ({ page }) => {
  test.skip(!process.env.PLAYWRIGHT_BASE_URL, 'needs a running server');
  await page.goto('/guides/best-ai-tools-for-teachers');
  const visible = (await page.getByTestId('guide-faq').locator('[data-testid="guide-faq-answer"]').allTextContents()).map((t) => t.trim());
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const faqLd = blocks.map((b) => JSON.parse(b)).find((b) => b['@type'] === 'FAQPage');
  expect(faqLd.mainEntity.map((q: any) => q.acceptedAnswer.text.replace(/<[^>]+>/g, ''))).toEqual(visible);
});
