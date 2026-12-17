'use client';

import type { ReactNode } from 'react';

/**
 * Phones: the filter card is toggled by a <details>, so the tool list starts sooner.
 * It opens by itself when a filter is active. From md up, CSS hides the summary and always
 * shows the content, so the desktop page looks as before.
 */
export function A11yFilterDetails({ openWhenActive, summary, children }: { openWhenActive: boolean; summary: string; children: ReactNode }) {
  // Keep the form outside the disclosure so desktop keyboard access does
  // not depend on hydration or a matchMedia effect opening a closed details.
  return (
    <div className="mb-3 md:mb-8">
      <details className="a11y-filter-details md:hidden" open={openWhenActive}>
        <summary id="filter-toggle" aria-controls="assistive-filter-body" className="a11y-filter-summary scroll-mt-24 card !py-3 md:!py-6 cursor-pointer font-semibold text-ink focus-ring min-h-12 flex items-center justify-between gap-3">
          <span>{summary}</span>
          {/* Pixal: chevron that turns over when the filter is open. Decoration only. */}
          <svg
            aria-hidden="true"
            focusable="false"
            className="a11y-filter-chevron h-5 w-5 shrink-0"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 7.5l5 5 5-5" />
          </svg>
        </summary>
      </details>
      <div id="assistive-filter-body" tabIndex={-1} role="group" aria-label="Tool filters" className="a11y-filter-body scroll-mt-24 focus-ring mt-3 md:mt-0">{children}</div>
    </div>
  );
}
