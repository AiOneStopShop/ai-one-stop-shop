# Accessibility & assistive AI category: how it works and how to launch it

Status: code only. Nothing here changes the live site until the category row exists in the database.

## What the code does

- **Own title.** `getCategoryPageCopy()` in `lib/a11y-category.ts` is the one place that decides a category page's
  title. Every category stays "Best {name} AI tools" except `accessibility-assistive-ai`, which is
  "Accessibility & assistive AI tools", is listed A to Z by default, shows no rank numbers and no sponsor spotlight.
- **Notes block.** Lexi-approved wording, word for word, in `lib/a11y-category.ts` (a test pins every string).
- **Need-based subcategories** (by need, never by diagnosis), stored as tags: `a11y-seeing-reading`,
  `a11y-hearing-captions`, `a11y-speech-communication`, `a11y-mobility-handsfree`, `a11y-focus-planning-learning`.
- **Filters** (all labelled, plain GET form, keyboard friendly): Works on (iPhone or iPad, Android, Windows, Mac, Web), Price, Works offline or on the device,
  Human help available as a backup. The last three use tags
  `a11y-offline`, `a11y-human-help`. Camera and microphone are separate data tags, `a11y-camera` and
  `a11y-microphone`, with no filter on the page for now. Add a tag only when the tool's own pages say so; a tool
  with no answer on a point does not match that filter.
- **Listing fields.** `tools.a11y_notes` (jsonb, migration 033). Shown on the tool page as "Accessibility notes", with
  the camera safety lines right under the tagline. Empty or missing fields are simply not shown.
- **Report block.** "Tell us what's wrong" with Lexi's lines. Address: `NEXT_PUBLIC_BARRIER_REPORT_EMAIL`, else
  `NEXT_PUBLIC_SITE_CONTACT_EMAIL`. With neither set it shows nothing in production.

## `a11y_notes` shape

All keys optional, all plain text: `who_recommends`, `checked`, `not_checked`, `privacy`, `known_limits`,
`human_help`, `ownership`, `price_read`, `testing_status`; `safety_lines` is an array of text (camera tools only).

## Seeing it before launch (no database changes)

The category is a row in `categories`, and a row shows on `/categories` and in the sitemap at once, so it is only
added on launch day. Until then the page would 404 on every preview. So, **on Vercel Preview deployments only**
(or locally with `A11Y_PREVIEW_FIXTURE=1`), a built-in sample is served at
`/category/accessibility-assistive-ai`, with five clearly labelled "Preview sample" listings. It:

- is never on when `VERCEL_ENV=production`;
- is only used when the database has no row for the category (after launch the real row wins);
- is not on `/categories`, the sitemap or the API, and is marked `noindex`.

## Launch day (needs approval; not part of this PR)

1. Apply `033_tool_accessibility_notes.sql` (rollback in `supabase/rollbacks/`).
2. Fill `a11y_notes` and the filter tags on the chosen listings from the reviewed drafts.
3. Set the barrier-report address; Secura reviews analytics and the report route.
4. Insert the `categories` row and the `tool_categories` links, then flip the chosen drafts to `published`.
5. Re-read prices, re-check the live tool count before quoting it, and have Lexi re-check the final copy.

## Fix round (Dec 7, 2026, commit f92652d)
- Neutral price pills in this category (no green), "Paid" means no free plan, camera/mic filter removed.
- Phones: filter card is a closed `<details>` that opens when a filter is active; need cards are a 2-column label-only grid.
- Results heading `<h2 id="results">` above the list; form and need links jump to it. Card titles are h3 in this category.
- "Works on: ..." line on each card. Launch check: `npm run check:a11y-launch`.
