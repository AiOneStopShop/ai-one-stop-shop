#!/usr/bin/env node
/**
 * Launch-day check for the "Accessibility & assistive AI" category (not part of the normal build).
 *
 * The "Tell us what's wrong" block disappears on production when no contact address is set, so
 * a launch must fail loudly if neither NEXT_PUBLIC_BARRIER_REPORT_EMAIL nor
 * NEXT_PUBLIC_SITE_CONTACT_EMAIL is set.
 *
 * Run on launch day:  npm run check:a11y-launch
 * Exit code 1 = do not launch.
 */
const barrier = (process.env.NEXT_PUBLIC_BARRIER_REPORT_EMAIL || '').trim();
const contact = (process.env.NEXT_PUBLIC_SITE_CONTACT_EMAIL || '').trim();

if (!barrier && !contact) {
  console.error(
    'FAIL: neither NEXT_PUBLIC_BARRIER_REPORT_EMAIL nor NEXT_PUBLIC_SITE_CONTACT_EMAIL is set. ' +
      'The "Tell us what\'s wrong" block would not show on production. Set one before launch.',
  );
  process.exit(1);
}
console.log(`OK: a contact address is set for the "Tell us what's wrong" block (${barrier ? 'barrier-report' : 'site contact'} address).`);
