'use client';

import { useEffect, useState, type ReactNode } from 'react';

/**
 * Phones: the filter card sits inside a closed <details>, so the tool list starts sooner.
 * It opens by itself when a filter is active. From md up, CSS hides the summary and always
 * shows the content, so the desktop page looks as before.
 */
export function A11yFilterDetails({ openWhenActive, summary, children }: { openWhenActive: boolean; summary: string; children: ReactNode }) {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  const [open, setOpen] = useState(openWhenActive);
  useEffect(() => {
    setOpen(openWhenActive);
  }, [openWhenActive]);
  return (
    <details
      className="a11y-filter-details mb-8"
      open={open || isDesktop}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="a11y-filter-summary card cursor-pointer font-semibold text-ink focus-ring min-h-12 flex items-center justify-between gap-3">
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
      <div className="a11y-filter-body mt-3 md:mt-0">{children}</div>
    </details>
  );
}
