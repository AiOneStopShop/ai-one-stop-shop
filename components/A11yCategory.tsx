import Link from 'next/link';
import {
  A11Y_CATEGORY_SLUG,
  A11Y_COSTS,
  A11Y_NEEDS,
  A11Y_NO_MEDICAL_DETAILS_LINE,
  A11Y_OVERLAY_LINE,
  A11Y_PRIVACY_LINK_TEXT,
  A11Y_PLATFORMS,
  A11Y_PURPOSE_LINE,
  A11Y_SAFETY_LINE_1,
  A11Y_SAFETY_LINE_2_PLURAL,
  A11Y_SAFETY_HEADING,
  A11Y_STANDARD_LINE,
  A11Y_WRONG_WORD_LINE,
  a11yFilterParams,
  hasActiveA11yFilters,
  type A11yFilters,
  type A11yNotes,
} from '@/lib/a11y-category';
import { getBarrierReportEmail } from '@/lib/site-config';
import { A11yFilterDetails } from '@/components/A11yFilterDetails';

/** Shown only while the preview sample is on (never once the real category row exists). */
export function A11yPreviewBanner() {
  return (
    <p
      role="note"
      className="mb-2 md:mb-6 rounded-xl px-4 py-2 md:py-3 font-medium"
      style={{ backgroundColor: '#F4EAD6', color: '#22201B', border: '1px solid #B8360F' }}
    >
      {process.env.NEXT_PUBLIC_CATALOG_REVIEW === '1'
        ? 'Preview only. These listings are under review. We checked documentation, not the products in use.'
        : 'Preview only: sample listings, not real tools'}
    </p>
  );
}

/** Page lines and camera safety lines at the top of the category page. */
export function A11yCategoryNotes() {
  return (
    <section aria-labelledby="a11y-notes-heading" className="note mb-3 md:mb-8 !p-3 md:!p-6">
      <h2 id="a11y-notes-heading" className="heading-3 mb-3">About this category</h2>
      <p className="mb-2">{A11Y_OVERLAY_LINE}</p>
      <p className="mb-4">{A11Y_STANDARD_LINE}</p>
      <h3 className="font-semibold mb-2">If a tool uses your camera</h3>
      <p className="mb-2">{A11Y_SAFETY_LINE_1}</p>
      <p>{A11Y_SAFETY_LINE_2_PLURAL}</p>
    </section>
  );
}

/**
 * "Tell us what's wrong" block. Needs a contact address to be honest: with none set it shows
 * nothing in production, and a clear placeholder on previews and local runs so it is not missed.
 */
export function A11yReportBlock({ page, headingId = 'a11y-report-heading' }: { page: string; headingId?: string }) {
  const email = getBarrierReportEmail();
  const isProduction = process.env.VERCEL_ENV === 'production';
  if (!email && isProduction) return null;
  const subject = `Barrier or wrong information: ${page}`;
  return (
    <section aria-labelledby={headingId} className="note mt-12">
      <h2 id={headingId} className="heading-3 mb-3">Tell us what&apos;s wrong</h2>
      <p className="mb-2">{A11Y_WRONG_WORD_LINE}</p>
      {email ? (
        <p className="mb-2">
          <a
            href={`mailto:${email}?subject=${encodeURIComponent(subject)}`}
            className="text-green font-medium underline underline-offset-4 focus-ring rounded inline-flex items-center min-h-11"
          >
            Email us about a barrier or wrong information ({email})
          </a>
        </p>
      ) : (
        <p className="mb-2 font-medium">
          Preview only: the report address is not set yet. It must be set before this page goes live.
        </p>
      )}
      <p className="mb-1">{A11Y_NO_MEDICAL_DETAILS_LINE}</p>
      <p>
        {(() => {
          // Lexi's line ends "... under our Privacy policy." Link those two words to /privacy.
          const at = A11Y_PURPOSE_LINE.lastIndexOf(A11Y_PRIVACY_LINK_TEXT);
          if (at < 0) return A11Y_PURPOSE_LINE;
          return (
            <>
              {A11Y_PURPOSE_LINE.slice(0, at)}
              <Link href="/privacy" className="text-green underline underline-offset-4 focus-ring rounded">
                {A11Y_PRIVACY_LINK_TEXT}
              </Link>
              {A11Y_PURPOSE_LINE.slice(at + A11Y_PRIVACY_LINK_TEXT.length)}
            </>
          );
        })()}
      </p>
    </section>
  );
}

/** Camera-tool safety lines. Plain text block, never a "safe" badge. */
export function A11ySafetyNote({ lines }: { lines: string[] }) {
  const shown = lines;
  if (shown.length === 0) return null;
  return (
    <div role="note" className="border-l-4 border-orange-ink bg-cream-2 rounded-r-xl p-3 mb-4 text-ink">
      <p className="font-semibold">{A11Y_SAFETY_HEADING}</p>
      {shown.map((line) => (
        <p key={line} className="mt-1">{line}</p>
      ))}
    </div>
  );
}

const NOTE_ROWS: Array<[keyof A11yNotes, string]> = [
  ['whoRecommends', 'Who recommends it, and where'],
  ['checked', 'What we checked'],
  ['notChecked', 'What we did not check'],
  ['testingStatus', 'Testing status'],
  ['privacy', 'Privacy: camera, microphone, files'],
  ['knownLimits', 'Known limits'],
  ['humanHelp', 'Human help available'],
  ['ownership', 'Who makes it'],
  ['priceRead', 'Price last read'],
];

/** Same fields in the same order on every listing, so screen reader users can scan. */
export function A11yListingNotes({ notes }: { notes: A11yNotes }) {
  const rows = NOTE_ROWS.filter(([key]) => typeof notes[key] === 'string' && notes[key]);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="a11y-listing-notes-heading" className="mb-8">
      <h2 id="a11y-listing-notes-heading" className="heading-3 mb-4">Accessibility notes</h2>
      <dl className="space-y-4">
        {rows.map(([key, label]) => (
          <div key={key}>
            <dt className="font-semibold text-ink">{label}</dt>
            <dd className="mt-1 text-ink">{notes[key] as string}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function needHref(filters: A11yFilters, need: string | null, sort: string) {
  const params = a11yFilterParams({ ...filters, need: need as any });
  if (sort !== 'relevance') params.set('sort', sort);
  const qs = params.toString();
  return `${qs ? `/category/${A11Y_CATEGORY_SLUG}?${qs}` : `/category/${A11Y_CATEGORY_SLUG}`}#results`;
}

/** Dolly N13: the current need is announced as "(current)" to screen readers only; the visible cue is the thicker border (aria-current stays). */
function needCurrentSrText(filters: A11yFilters, key: string | null) {
  return filters.need === key ? <span className="sr-only"> (current)</span> : null;
}

/**
 * Browse by need: links, not a diagnosis menu. On phones it is a compact two-column grid of
 * short labels; from md up the "covers" line shows too. The link name is only the label, and the
 * "covers" line is its description.
 */
export function A11yNeedNav({ filters, sort }: { filters: A11yFilters; sort: string }) {
  const card = 'card block min-h-11 h-full focus-ring hover:border-green aria-[current=true]:border-green aria-[current=true]:border-2 !px-3 !py-2 md:!p-6';
  const needCard = 'card relative min-h-11 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-green hover:border-green has-[[aria-current=true]]:border-green has-[[aria-current=true]]:border-2 !px-3 !py-2 md:!p-6';
  return (
    <nav aria-labelledby="a11y-needs-heading" className="mb-3 md:mb-8">
      <h2 id="a11y-needs-heading" className="heading-3 mb-3">Browse by need</h2>
      <ul className="grid grid-cols-2 gap-2 md:gap-3 md:grid-cols-2 lg:grid-cols-3 list-none p-0">
        <li className="flex">
          <Link
            href={needHref(filters, null, sort)}
            aria-current={filters.need === null ? 'true' : undefined}
            className={`${card} h-auto flex-1`}
          >
            <span className="font-semibold text-ink underline underline-offset-4">All needs</span>
            {needCurrentSrText(filters, null)}
          </Link>
        </li>
        {A11Y_NEEDS.map((need) => (
          <li key={need.key} className="flex">
            {/* Dolly N3: the "covers" line sits outside the link, so the link's name is the label only.
                aria-describedby still reads the line as the link's description. The stretched ::after
                keeps the whole card clickable with a mouse. */}
            <div className={`${needCard} flex h-auto flex-1 flex-col`}>
              <Link
                href={needHref(filters, need.key, sort)}
                aria-current={filters.need === need.key ? 'true' : undefined}
                aria-describedby={`need-${need.key}-desc`}
                className="a11y-need-link focus-ring rounded w-fit"
              >
                <span className="font-semibold text-ink underline underline-offset-4">{need.label}</span>
                {needCurrentSrText(filters, need.key)}
              </Link>
              <span id={`need-${need.key}-desc`} className="text-sm text-soft hidden md:block mt-1">{need.covers}</span>
            </div>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Count of active filter choices (need, each Works-on box, price, offline, human help). */
export function countActiveA11yFilters(f: A11yFilters): number {
  return (f.need ? 1 : 0) + f.platforms.length + (f.cost ? 1 : 0) + (f.offline ? 1 : 0) + (f.humanHelp ? 1 : 0);
}

/** Filters. A plain GET form, so it works with the keyboard and without JavaScript. */
export function A11yFilterForm({
  filters,
  sort,
}: {
  filters: A11yFilters;
  sort: string;
}) {
  const active = hasActiveA11yFilters(filters);
  const count = countActiveA11yFilters(filters);
  const summary = count === 0
    ? 'Filter these tools (no filters applied)'
    : `Filter these tools (${count} ${count === 1 ? 'filter' : 'filters'} applied)`;
  const legend = 'block text-base font-semibold text-ink mb-2';
  return (
    <A11yFilterDetails openWhenActive={active} summary={summary}>
    <form
      method="get"
      action={`/category/${A11Y_CATEGORY_SLUG}#results`}
      aria-labelledby="a11y-filters-heading"
      className="card a11y-filter"
    >
      <h2 id="a11y-filters-heading" className="heading-3 mb-1">Filter these tools</h2>
      <p className="text-sm text-soft mb-4">
        Filters only match what a tool&apos;s own pages say. A tool with no answer on a point does not match that filter.
      </p>
      {filters.need ? <input type="hidden" name="need" value={filters.need} /> : null}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <fieldset className="min-w-0">
          <legend className={legend}>Works on</legend>
          <p className="text-sm text-soft mb-2">
            Tools that only say &quot;desktop&quot; or &quot;mobile&quot;, with no system named, do not match these boxes.
          </p>
          <div className="space-y-1">
            {A11Y_PLATFORMS.map((p) => (
              <label key={p.key} className="flex items-center gap-3 min-h-11">
                <input type="checkbox" name="platform" value={p.key} defaultChecked={filters.platforms.includes(p.key)} className="h-5 w-5 focus-ring" />
                {p.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="min-w-0">
          <legend className={legend}>Price</legend>
          <div className="space-y-1">
            <label className="flex items-center gap-3 min-h-11">
              <input type="radio" name="cost" value="" defaultChecked={filters.cost === null} className="h-5 w-5 focus-ring" />
              Any price
            </label>
            {A11Y_COSTS.map((c) => (
              <label key={c.key} className="flex items-center gap-3 min-h-11">
                <input type="radio" name="cost" value={c.key} defaultChecked={filters.cost === c.key} className="h-5 w-5 focus-ring" />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="min-w-0">
          <legend className={legend}>More to check</legend>
          <div className="space-y-1">
            <label className="flex items-center gap-3 min-h-11">
              <input type="checkbox" name="offline" value="1" defaultChecked={filters.offline} className="h-5 w-5 focus-ring" />
              Works offline or on the device
            </label>
            <label className="flex items-center gap-3 min-h-11">
              <input type="checkbox" name="help" value="1" defaultChecked={filters.humanHelp} className="h-5 w-5 focus-ring" />
              Human help available as a backup
            </label>
          </div>
        </fieldset>
      </div>
      <div className="mt-4 max-w-xs">
        <label htmlFor="a11y-sort" className={`${legend}`}>Order</label>
        <select id="a11y-sort" name="sort" defaultValue={sort} className="w-full px-3 py-2 border border-soft rounded-xl focus-ring bg-white min-h-12">
          <option value="relevance">Name (A to Z)</option>
          <option value="free">Free first</option>
          <option value="newest">Recently updated</option>
        </select>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button type="submit" className="btn-primary w-fit">Apply filters</button>
        {active || sort !== 'relevance' ? (
          <Link href={`/category/${A11Y_CATEGORY_SLUG}`} className="text-green font-medium underline underline-offset-4 min-h-11 inline-flex items-center focus-ring rounded">
            Clear all filters
          </Link>
        ) : null}
      </div>
    </form>
    </A11yFilterDetails>
  );
}
