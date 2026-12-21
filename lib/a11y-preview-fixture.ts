/**
 * Preview-only sample data for the "Accessibility & assistive AI" category.
 *
 * Why this exists: the category is a row in the `categories` table, and a row there shows on
 * /categories and in the sitemap the moment it exists. So the row is only added on launch day.
 * Until then the page would 404 on every preview. This fixture lets reviewers see the page on a
 * Vercel Preview (or locally with A11Y_PREVIEW_FIXTURE=1) without touching the database.
 *
 * Safety rules:
 *  - Never enabled when VERCEL_ENV is "production".
 *  - Only used when the database has no row for the category. After launch the real row wins.
 *  - Preview navigation labels samples explicitly. Never add them to the catalog, sitemap or API.
 *  - Sample tools are clearly named "Preview sample" and contain no real vendor claims.
 */
import {
  A11Y_CATEGORY_SLUG,
  A11Y_SAFETY_LINE_1,
  A11Y_SAFETY_LINE_2,
  A11Y_TAG_CAMERA,
  A11Y_TAG_MICROPHONE,
  A11Y_TAG_HUMAN_HELP,
  A11Y_TAG_OFFLINE,
  A11Y_DESCRIPTION,
  A11Y_TITLE,
  matchesA11yFilters,
  parseA11yNotes,
  type A11yFilters,
} from '@/lib/a11y-category';

export const A11Y_FIXTURE_CATEGORY_ID = 'preview-fixture-accessibility-assistive-ai';
export const A11Y_FIXTURE_SLUG_PREFIX = 'preview-sample-';

export function isA11yPreviewFixtureEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.VERCEL_ENV === 'production') return false;
  return env.VERCEL_ENV === 'preview' || env.A11Y_PREVIEW_FIXTURE === '1';
}

export const A11Y_FIXTURE_CATEGORY = {
  id: A11Y_FIXTURE_CATEGORY_ID,
  slug: A11Y_CATEGORY_SLUG,
  name: 'Accessibility & assistive AI',
  description: A11Y_DESCRIPTION,
  icon: '',
  sort_order: 999,
};

const SAMPLE = 'Preview sample text. Not a real listing and not a claim about any real tool.';

function sampleNotes(extra: Record<string, unknown> = {}) {
  return parseA11yNotes({
    who_recommends: SAMPLE,
    checked: SAMPLE,
    not_checked: SAMPLE,
    privacy: SAMPLE,
    known_limits: SAMPLE,
    human_help: SAMPLE,
    price_read: 'Preview sample date',
    ...extra,
  });
}

function sample(slugSuffix: string, name: string, tagline: string, fields: Record<string, unknown>) {
  return {
    id: `${A11Y_FIXTURE_CATEGORY_ID}-${slugSuffix}`,
    slug: `${A11Y_FIXTURE_SLUG_PREFIX}${slugSuffix}`,
    name,
    tagline,
    description: 'This is a made-up listing so reviewers can check the page layout. It describes no real product.',
    website_url: null,
    pricing_summary: 'Preview sample price',
    status: 'published',
    is_sponsored: false,
    editorial_score: null,
    last_verified_at: null,
    updated_at: null,
    created_at: null,
    logo_url: null,
    features: [] as string[],
    source_url: null,
    _preview_fixture: true,
    ...fields,
  } as any;
}

const samples: any[] = [
  sample('camera-describer', 'Preview sample: camera describer', 'A made-up app that uses the phone camera', {
    pricing_model: 'free',
    has_free_tier: true,
    platforms: ['iOS', 'Android'],
    tags: [A11Y_CATEGORY_SLUG, 'a11y-seeing-reading', A11Y_TAG_CAMERA, A11Y_TAG_HUMAN_HELP],
    a11y_notes: sampleNotes({ safety_lines: [A11Y_SAFETY_LINE_1, A11Y_SAFETY_LINE_2] }),
  }),
  sample('live-captions', 'Preview sample: live captions', 'A made-up captioning tool for meetings', {
    pricing_model: 'freemium',
    has_free_tier: true,
    platforms: ['Web', 'Windows', 'Mac'],
    tags: [A11Y_CATEGORY_SLUG, 'a11y-hearing-captions', A11Y_TAG_MICROPHONE],
    a11y_notes: sampleNotes(),
  }),
  sample('voice-training', 'Preview sample: speech trained on your voice', 'A made-up speech tool', {
    pricing_model: 'subscription',
    has_free_tier: false,
    platforms: ['iOS', 'Web'],
    tags: [A11Y_CATEGORY_SLUG, 'a11y-speech-communication', 'a11y-hearing-captions', A11Y_TAG_MICROPHONE],
    a11y_notes: sampleNotes(),
  }),
  sample('hands-free', 'Preview sample: hands-free control', 'A made-up voice and head control tool', {
    pricing_model: 'free',
    has_free_tier: true,
    platforms: ['Windows'],
    tags: [A11Y_CATEGORY_SLUG, 'a11y-mobility-handsfree', A11Y_TAG_OFFLINE],
    a11y_notes: sampleNotes(),
  }),
  sample('task-planner', 'Preview sample: task planner', 'A made-up planner that breaks tasks into steps', {
    pricing_model: 'subscription',
    has_free_tier: true,
    platforms: ['iOS', 'Android', 'Web'],
    tags: [A11Y_CATEGORY_SLUG, 'a11y-focus-planning-learning'],
    // Deliberately no notes: shows how a listing looks when the fields are still empty.
    a11y_notes: null,
  }),
];

// Keep public-source review cards separate from the synthetic test fixtures.
export const A11Y_FIXTURE_TOOLS: any[] = process.env.NEXT_PUBLIC_CATALOG_REVIEW === '1'
  ? (require('./assistive-review.json') as typeof import('./assistive-review.json')).map(row => {
      const camera = row.tags.includes(A11Y_TAG_CAMERA);
      const notes = parseA11yNotes({
        who_recommends: 'Included for review based on the linked source. No endorsement is implied.',
        checked: row.task,
        not_checked: 'We did not test this product with assistive devices or audit its data practices.',
        testing_status: 'Documentation review only, December 16, 2026.',
        ownership: row.maker,
        privacy: row.privacy,
        known_limits: row.limits,
        human_help: row.help || 'We could not verify a live person as a backup for this task.',
        price_read: 'Reviewed December 16, 2026. ' + row.price,
        safety_lines: camera ? [A11Y_SAFETY_LINE_1, A11Y_SAFETY_LINE_2] : [],
      });
      return sample(row.slug, row.name, row.task, {
        description: row.limits, source_url: row.source, platforms: row.platforms,
        pricing_summary: row.price, pricing_model: row.pricing_model, has_free_tier: row.has_free_tier,
        tags: [A11Y_CATEGORY_SLUG, ...row.tags], a11y_notes: notes,
      });
    })
  : samples;

export function getA11yFixtureTool(slug: string) {
  return A11Y_FIXTURE_TOOLS.find((tool) => tool.slug === slug) || null;
}

/** Fixture rows shaped like a tool-with-category result, in A to Z order, after filters. */
export function listA11yFixtureTools(filters: A11yFilters, limit: number, offset: number) {
  const matched = A11Y_FIXTURE_TOOLS.filter((tool) => matchesA11yFilters(tool, filters))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));
  const category = { id: A11Y_FIXTURE_CATEGORY_ID, slug: A11Y_CATEGORY_SLUG, name: A11Y_TITLE, icon: '' };
  return {
    tools: matched.slice(offset, offset + limit).map((tool) => ({
      ...tool,
      tool_categories: [{ is_primary: true, categories: category }],
    })),
    total: matched.length,
    publishedCount: matched.length,
    suggestionPool: [],
  };
}
