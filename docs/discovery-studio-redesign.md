# Discovery Studio — phase 1 review

This branch integrates the owner's approved concept into the existing Next.js application. Production stays on main until an owner reviews and approves a future merge. The repository is public, so the branch itself is public; it is not the production deployment.

## What changed

- Homepage foundation, approved artwork optimized to WebP, responsive ivory/evergreen/terracotta design, CSS 3D goal tile, keyboard-accessible goal switches, example task, direct search and resource links.
- Home-only compact header; existing full mobile navigation, footer, cookie consent, analytics, JSON-LD, sponsorship separation and disclosures preserved. No new runtime dependencies.
- The existing Finder now uses published catalog records rather than hardcoded (sometimes paid) recommendations. Hard constraints are checked before ranking. Only recent records (checked within 180 days, with a source and nonempty summary) qualify. Free-only requires a catalog free flag or free model, and rejects trial language; paid suggestions use only unambiguous dollar/month summaries. Complex plans must be checked by the provider and are excluded as paid matches. Ranking uses primary category fit, cost, then slug. No commercial flags are used. Up to three matches, explicit no-match state and an edit-answers path.
- Search retains its directory query contract and existing autocomplete, adds a clear affordance and guards stale responses.

## Review checks

- At desktop and 390px, verify heading and studio composition, no horizontal overflow, readable navigation and focus rings.
- Change goals from the hero and cards, check pressed states and that the recommendation URL follows the selected goal. Test keyboard and reduced motion. Finder must preselect the expected task.
- Search by tool name and task; confirm full results, suggestions, Escape and clear.
- Test free-only versus paid, no matches, editing answers, and affiliate disclosures.
- Run `npm run type-check`, `npm run build`, the existing search and accessibility suites, and `npx playwright test tests/finder-recommendations.spec.ts tests/discovery-home.spec.ts` against a local or preview server. See `playwright.config.ts`.

## Deferred and data limitations

This is the first review increment, not the complete 16-prompt roadmap. The 3D interaction is currently CSS geometry over the approved static render, not an engine-rendered scene. The catalog has free-tier flags, dates, pricing summaries and sources, not fully verified structured plan limits, seat requirements, currencies, or difficulty scores. The matcher does not claim to verify these missing fields, and experience selection is not used in ranking yet. Provider confirmation remains needed; check current catalog evidence and live Supabase integration in staging before release. Concierge, optional voice, real-time scenes, richer comparison and demos follow in later increments.

## Rollback

Before merging, close the draft pull request or delete the development branch; no production rollback is necessary. After approval and merge, revert the redesign commit to restore the previous homepage and Finder.
