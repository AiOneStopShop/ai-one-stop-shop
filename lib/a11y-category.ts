/**
 * "Accessibility & assistive AI" category: page copy, need-based subcategories, filters and the
 * per-listing notes shape. Pure functions only (no database, no React), so tests can import it.
 *
 * Wording marked "Lexi" was approved by Lexi (legal wording review, Dec 7, 2026) and is used word
 * for word. Do not edit these strings without a new review. Sources: Dolly's category brief and
 * Lexi's review of the category drafts.
 *
 * Tags are the single source of truth for subcategories and the offline / human help
 * or microphone filters, so the category works with the existing `tools.tags` column. The
 * free-text listing notes live in `tools.a11y_notes` (migration 033) and are display-only.
 */

export const A11Y_CATEGORY_SLUG = 'accessibility-assistive-ai';

/* ---------- Lexi-approved copy (word for word) ---------- */

export const A11Y_TITLE = 'Accessibility & assistive AI tools';

/** Lexi's revised category description (Addendum 2, Dec 7, 2026; second sentence changed in her re-check, Dec 7, 2026). This constant is what the page shows; it does not come from the database row. */
export const A11Y_DESCRIPTION =
  "Find AI tools that people use for seeing, hearing, speaking, moving, focus, and learning. Where we have written them, each tool's page says what we checked, what we did not, and what the tool's own pages say about your voice, camera, or files. Where we can, each tool's page shows the date we read it, and details can change.";

/** Page line, approved as is by Lexi. */
export const A11Y_OVERLAY_LINE =
  'This category is about assistive AI tools people use. It does not list website overlay widgets.';

/** Lexi's short expectation-setting line (her "nice-to-have"). */
export const A11Y_STANDARD_LINE =
  'This page is about tools people use. It does not say whether any tool or website meets an accessibility standard.';

/** Lexi's camera-tool safety lines. Line 1 sits right under the tagline on a tool page. */
export const A11Y_SAFETY_LINE_1 =
  'These tools can make mistakes. Do not rely on them alone for medicine, doses, allergies, or anything where a mistake could hurt you. Check with another person, the printed label, or your pharmacist.';
export const A11Y_SAFETY_LINE_2 =
  'Do not use this tool to find your way or to spot obstacles. We have not reviewed it for that.';
/** Category page only (Lexi, Addendum 2): plural, because the page lists many tools. */
export const A11Y_SAFETY_LINE_2_PLURAL =
  'Do not use these tools to find your way or to spot obstacles. We have not reviewed them for that.';
/** Heading above the safety lines on single tool pages and cards only (Lexi approved). Never a badge. */
export const A11Y_SAFETY_HEADING = 'Before you use this tool';

/** Footer line, approved as is by Lexi. */
export const A11Y_WRONG_WORD_LINE = 'Is a word on this page wrong for you? Tell us.';

/** Lexi's line for next to the "Tell us" contact. */
export const A11Y_NO_MEDICAL_DETAILS_LINE =
  "Please don't send medical details. Tell us what's wrong on the page.";

/** Purpose line in the report block. Lexi's own wording (PR #44 addendum, Dec 7, 2026). */
export const A11Y_PURPOSE_LINE = 'We read what you send to review and fix this page. Your email goes to our contact inbox and is handled under our Privacy policy.';
/** The words inside the purpose line that link to /privacy. */
export const A11Y_PRIVACY_LINK_TEXT = 'Privacy policy';

/* ---------- Category page copy override ---------- */

export type CategoryPageCopy = {
  /** h1 on the category page. */
  heading: string;
  /** <title> text. */
  metaTitle: string;
  /** Description used on the page, in meta, and in structured data. */
  description: string | null;
  /** True when this category must not show rank numbers, "best" wording or relevance ordering. */
  unranked: boolean;
  /** True for the accessibility category (needs-based subcategories, notes block, filters). */
  accessibility: boolean;
};

type CategoryLike = { slug: string; name: string; description?: string | null };

/**
 * One place to decide a category page's title. Every category keeps "Best {name} AI tools"
 * except the ones listed here, which use their own plain title.
 */
export function getCategoryPageCopy(category: CategoryLike): CategoryPageCopy {
  if (category.slug === A11Y_CATEGORY_SLUG) {
    return {
      heading: A11Y_TITLE,
      metaTitle: A11Y_TITLE,
      description: A11Y_DESCRIPTION,
      unranked: true,
      accessibility: true,
    };
  }
  return {
    heading: `Best ${category.name} AI tools`,
    metaTitle: `Best ${category.name} AI Tools`,
    description: category.description || null,
    unranked: false,
    accessibility: false,
  };
}

/* ---------- Need-based subcategories (by need, never by diagnosis) ---------- */

export const A11Y_NEEDS = [
  { key: 'seeing-reading', tag: 'a11y-seeing-reading', label: 'Seeing and reading', covers: 'Camera description, reading print aloud, text-to-speech, reading support' },
  { key: 'hearing-captions', tag: 'a11y-hearing-captions', label: 'Hearing and captions', covers: 'Live captions, call captioning, meeting transcripts' },
  { key: 'speech-communication', tag: 'a11y-speech-communication', label: 'Speech and communication', covers: 'Speech tools for speech that voice assistants do not recognize well, speaking from typed text, voice banking' },
  { key: 'mobility-handsfree', tag: 'a11y-mobility-handsfree', label: 'Mobility and hands-free control', covers: 'Controlling a phone or computer by voice, head or face' },
  { key: 'focus-planning-learning', tag: 'a11y-focus-planning-learning', label: 'Focus, planning and learning', covers: 'Breaking tasks down, rewriting tone, visual planning, note-taking' },
] as const;
export type A11yNeedKey = (typeof A11Y_NEEDS)[number]['key'];

/** Subcategory labels for the tags a tool carries (a tool can sit in more than one). */
export function a11yNeedLabelsForTags(tags: readonly string[] | null | undefined): string[] {
  const set = new Set(tags || []);
  return A11Y_NEEDS.filter((need) => set.has(need.tag)).map((need) => need.label);
}

/* ---------- Filters ---------- */

/** Tags that drive the three yes/no filters. A tool is only tagged when its own pages say so. */
export const A11Y_TAG_OFFLINE = 'a11y-offline';
export const A11Y_TAG_HUMAN_HELP = 'a11y-human-help';
/**
 * Camera and microphone are tracked separately (a tool can need one and not the other). These are
 * data tags only: there is no camera or microphone filter on the page for now, because we have no
 * data for the "does not need" case (Dolly, PR #44 review).
 */
export const A11Y_TAG_CAMERA = 'a11y-camera';
export const A11Y_TAG_MICROPHONE = 'a11y-microphone';

/** Works-on choices and the platform values stored in `tools.platforms` that each one matches. */
export const A11Y_PLATFORMS = [
  { key: 'iphone', label: 'iPhone or iPad', values: ['iOS', 'iPadOS', 'iPhone', 'iPad'] },
  { key: 'android', label: 'Android', values: ['Android'] },
  { key: 'windows', label: 'Windows', values: ['Windows'] },
  { key: 'mac', label: 'Mac', values: ['Mac', 'macOS'] },
  { key: 'web', label: 'Web', values: ['Web'] },
] as const;
export type A11yPlatformKey = (typeof A11Y_PLATFORMS)[number]['key'];

export const A11Y_COSTS = [
  { key: 'free', label: 'Free' },
  { key: 'free-plan', label: 'Has a free plan' },
  { key: 'paid', label: 'Paid' },
] as const;
export type A11yCostKey = (typeof A11Y_COSTS)[number]['key'];

export type A11yFilters = {
  need: A11yNeedKey | null;
  platforms: A11yPlatformKey[];
  cost: A11yCostKey | null;
  offline: boolean;
  humanHelp: boolean;
};

export type SearchParamsLike = Record<string, string | string[] | undefined>;

function all(value: string | string[] | undefined): string[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

export function parseA11yFilters(params: SearchParamsLike): A11yFilters {
  const need = all(params.need)[0];
  const cost = all(params.cost)[0];
  const platformKeys = new Set(all(params.platform));
  return {
    need: A11Y_NEEDS.some((n) => n.key === need) ? (need as A11yNeedKey) : null,
    platforms: A11Y_PLATFORMS.filter((p) => platformKeys.has(p.key)).map((p) => p.key),
    cost: A11Y_COSTS.some((c) => c.key === cost) ? (cost as A11yCostKey) : null,
    offline: all(params.offline)[0] === '1',
    humanHelp: all(params.help)[0] === '1',
  };
}

export function hasActiveA11yFilters(f: A11yFilters): boolean {
  return Boolean(f.need || f.platforms.length || f.cost || f.offline || f.humanHelp);
}

/** Query string for a filter set (empty values left out), without sort or page. */
export function a11yFilterParams(f: A11yFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (f.need) params.set('need', f.need);
  for (const key of f.platforms) params.append('platform', key);
  if (f.cost) params.set('cost', f.cost);
  if (f.offline) params.set('offline', '1');
  if (f.humanHelp) params.set('help', '1');
  return params;
}

/** Tags a tool must carry to match (all of them). */
export function a11yRequiredTags(f: A11yFilters): string[] {
  const tags: string[] = [];
  if (f.need) tags.push(A11Y_NEEDS.find((n) => n.key === f.need)!.tag);
  if (f.offline) tags.push(A11Y_TAG_OFFLINE);
  if (f.humanHelp) tags.push(A11Y_TAG_HUMAN_HELP);
  return tags;
}

/** Platform values a tool may carry to match the chosen "works on" boxes (any one of them). */
export function a11yPlatformValues(f: A11yFilters): string[] {
  return A11Y_PLATFORMS.filter((p) => f.platforms.includes(p.key)).flatMap((p) => [...p.values]);
}

/** Same rules as the database query, for in-memory lists (the preview sample). */
export function matchesA11yFilters(
  tool: { tags?: string[] | null; platforms?: string[] | null; pricing_model?: string | null; has_free_tier?: boolean | null },
  f: A11yFilters,
): boolean {
  const tags = new Set(tool.tags || []);
  if (!a11yRequiredTags(f).every((tag) => tags.has(tag))) return false;
  if (f.platforms.length) {
    const wanted = new Set(a11yPlatformValues(f));
    if (!(tool.platforms || []).some((p) => wanted.has(p))) return false;
  }
  if (f.cost === 'free' && tool.pricing_model !== 'free') return false;
  if (f.cost === 'free-plan' && !tool.has_free_tier) return false;
  // "Paid" means no free plan at all: not a free tool, and no free tier.
  if (f.cost === 'paid' && (tool.pricing_model === 'free' || tool.has_free_tier)) return false;
  return true;
}

/**
 * Adds the filters to a Supabase query builder on `tools`. Kept here so the database path and
 * the in-memory path share one definition of each filter.
 */
export function applyA11yFiltersToQuery<Q extends { contains: (c: string, v: any) => Q; overlaps: (c: string, v: any) => Q; eq: (c: string, v: any) => Q; neq: (c: string, v: any) => Q }>(
  query: Q,
  f: A11yFilters,
): Q {
  let q = query;
  const tags = a11yRequiredTags(f);
  if (tags.length) q = q.contains('tags', tags);
  if (f.platforms.length) q = q.overlaps('platforms', a11yPlatformValues(f));
  if (f.cost === 'free') q = q.eq('pricing_model', 'free');
  if (f.cost === 'free-plan') q = q.eq('has_free_tier', true);
  // Same rule as matchesA11yFilters: pricing_model !== 'free' && !has_free_tier.
  // Caveat: SQL "<>" is not true for NULL, so a NULL pricing_model will not match "Paid" either way.
  if (f.cost === 'paid') q = q.neq('pricing_model', 'free').eq('has_free_tier', false);
  return q;
}

/**
 * "Works on: ..." line for a card, from the tool's stored platform values, listed as stored.
 * Desktop and Mobile are shown as written; they are never mapped to a system.
 */
export function a11yWorksOnText(platforms: readonly string[] | null | undefined): string {
  const list = (platforms || []).map((p) => String(p).trim()).filter(Boolean);
  return list.length ? `Works on: ${list.join(', ')}` : 'Works on: not published';
}

/* ---------- Per-listing notes (tools.a11y_notes) ---------- */

export type A11yNotes = {
  whoRecommends?: string;
  checked?: string;
  notChecked?: string;
  privacy?: string;
  knownLimits?: string;
  humanHelp?: string;
  ownership?: string;
  priceRead?: string;
  testingStatus?: string;
  /** Camera tools only. Line 1 shows under the tagline. */
  safetyLines?: string[];
};

const NOTE_FIELDS: Array<[keyof Omit<A11yNotes, 'safetyLines'>, string]> = [
  ['whoRecommends', 'who_recommends'],
  ['checked', 'checked'],
  ['notChecked', 'not_checked'],
  ['privacy', 'privacy'],
  ['knownLimits', 'known_limits'],
  ['humanHelp', 'human_help'],
  ['ownership', 'ownership'],
  ['priceRead', 'price_read'],
  ['testingStatus', 'testing_status'],
];

const MAX_FIELD = 2000;

/**
 * Turns the raw jsonb into notes, or null. Anything missing, empty or the wrong type is dropped,
 * so a half-filled or malformed value can never break a page, and a field we have no text for is
 * simply not shown (we never print a made-up "not published").
 */
export function parseA11yNotes(raw: unknown): A11yNotes | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const source = raw as Record<string, unknown>;
  const notes: A11yNotes = {};
  for (const [key, column] of NOTE_FIELDS) {
    const value = source[column];
    if (typeof value === 'string' && value.trim()) notes[key] = value.trim().slice(0, MAX_FIELD);
  }
  if (Array.isArray(source.safety_lines)) {
    const lines = source.safety_lines
      .filter((line): line is string => typeof line === 'string' && line.trim().length > 0)
      .map((line) => line.trim().slice(0, MAX_FIELD))
      .slice(0, 4);
    if (lines.length) notes.safetyLines = lines;
  }
  return Object.keys(notes).length ? notes : null;
}

/**
 * Results heading above the tool list (Quinn L-6): it must say how the list is ordered, and say
 * "A to Z" only when the list really is A to Z. `sort` is the page's sort value.
 */
export function a11yResultsHeading(total: number, filtered: boolean, sort: string): string {
  const tools = `${total} ${total === 1 ? 'tool' : 'tools'}`;
  if (filtered) return `${total} ${total === 1 ? 'tool matches' : 'tools match'} your filters`;
  if (sort === 'newest') return `${tools}, recently updated first`;
  if (sort === 'free') return `${tools}, free first`;
  return `${tools}, A to Z`;
}
