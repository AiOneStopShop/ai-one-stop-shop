#!/usr/bin/env node
/**
 * Launch-day check for the "Accessibility & assistive AI" category (not part of the normal build).
 * READ-ONLY: it never writes to the database.
 *
 * 1. Contact address. The "Tell us what's wrong" block disappears on production when no contact
 *    address is set, so a launch must fail loudly if neither NEXT_PUBLIC_BARRIER_REPORT_EMAIL nor
 *    NEXT_PUBLIC_SITE_CONTACT_EMAIL is set.
 * 2. Camera safety lines. Every published or draft tool in this category that is tagged
 *    `a11y-camera` must carry both Lexi camera safety lines in `tools.a11y_notes.safety_lines`:
 *      line 1: "These tools can make mistakes. Do not rely on them alone for medicine, ..."
 *      line 2: "Do not use this tool to find your way or to spot obstacles. ..."
 *    "In this category" means the tag `accessibility-assistive-ai` is on the tool, or the tool is
 *    linked to the `accessibility-assistive-ai` category row. The 4 live tools planned for this
 *    category (goblin-tools, otter-ai, speechify, talon) are checked too, even before they get the
 *    category tag, and are listed as such.
 *
 * Run on launch day:  npm run check:a11y-launch
 * Required read-only database check: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (reads
 * only published rows), or SUPABASE_SERVICE_ROLE_KEY to also read draft rows. Without a key, the
 * launch check cannot verify the real listings and fails.
 * Exit code 1 = do not launch.
 */
import { createClient } from '@supabase/supabase-js';

const CATEGORY = 'accessibility-assistive-ai';
const CAMERA_TAG = 'a11y-camera';
const PLANNED_LIVE = ['goblin-tools', 'otter-ai', 'speechify', 'talon'];

// Kept word for word with lib/a11y-category.ts (pinned by tests/a11y-category.spec.ts).
export const SAFETY_LINE_1 =
  'These tools can make mistakes. Do not rely on them alone for medicine, doses, allergies, or anything where a mistake could hurt you. Check with another person, the printed label, or your pharmacist.';
export const SAFETY_LINE_2 =
  'Do not use this tool to find your way or to spot obstacles. We have not reviewed it for that.';

let failed = false;

const barrier = (process.env.NEXT_PUBLIC_BARRIER_REPORT_EMAIL || '').trim();
const contact = (process.env.NEXT_PUBLIC_SITE_CONTACT_EMAIL || '').trim();

if (!barrier && !contact) {
  console.error(
    'FAIL: neither NEXT_PUBLIC_BARRIER_REPORT_EMAIL nor NEXT_PUBLIC_SITE_CONTACT_EMAIL is set. ' +
      'The "Tell us what\'s wrong" block would not show on production. Set one before launch.',
  );
  failed = true;
} else {
  console.log(`OK: a contact address is set for the "Tell us what's wrong" block (${barrier ? 'barrier-report' : 'site contact'} address).`);
}

const norm = (s) => String(s).replace(/\s+/g, ' ').trim();

export function cameraSafetyStatus(row) {
  const lines = Array.isArray(row?.a11y_notes?.safety_lines) ? row.a11y_notes.safety_lines.map(norm) : [];
  const has1 = lines.includes(norm(SAFETY_LINE_1));
  const has2 = lines.includes(norm(SAFETY_LINE_2));
  if (has1 && has2) return { ok: true, detail: 'both safety lines present' };
  const missing = [!has1 && 'line 1', !has2 && 'line 2'].filter(Boolean).join(' and ');
  return { ok: false, detail: `missing ${missing}` };
}

async function checkCameraSafetyLines() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = service || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.error('FAIL: cannot verify published listings and camera safety without a Supabase connection.');
    failed = true;
    return;
  }
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const scope = service ? 'published and draft rows' : 'published rows only (no service key, drafts not read)';

  // Is migration 033 applied?
  const probe = await supabase.from('tools').select('a11y_notes').limit(1);
  const hasNotesColumn = !probe.error;

  const { data: cat, error: categoryError } = await supabase.from('categories').select('id').eq('slug', CATEGORY).maybeSingle();
  if (categoryError || !cat?.id) {
    console.error('FAIL: the assistive category is missing or unreadable.');
    failed = true;
    return;
  }
  const { data: links, error: linkError } = await supabase.from('tool_categories').select('tool_id').eq('category_id', cat.id);
  if (linkError || !links?.length) {
    console.error('FAIL: no readable links to assistive tools.');
    failed = true;
    return;
  }
  const linkedIds = links.map((link) => link.tool_id);

  const columns = `id, slug, status, tags${hasNotesColumn ? ', a11y_notes' : ''}`;
  const { data: rows, error } = await supabase
    .from('tools')
    .select(columns)
    .in('status', ['published', 'draft']);
  if (error) {
    console.error(`FAIL: could not read tools (${error.message}).`);
    failed = true;
    return;
  }

  const published = rows.filter(row => row.status === 'published' && linkedIds.includes(row.id));
  for (const slug of PLANNED_LIVE) {
    if (!published.some(row => row.slug === slug)) {
      console.error(`FAIL: ${slug} must be published and linked to the category to appear in the directory.`);
      failed = true;
    }
  }
  if (published.some(row => row.slug.startsWith('preview-sample-'))) {
    console.error('FAIL: preview samples cannot be published in the assistive category.');
    failed = true;
  }
  const inCategory = (r) => (r.tags || []).includes(CATEGORY) || linkedIds.includes(r.id) || PLANNED_LIVE.includes(r.slug);
  const camera = (rows || []).filter((r) => inCategory(r) && (r.tags || []).includes(CAMERA_TAG));
  const categoryRows = (rows || []).filter(inCategory);

  console.log(`Camera safety-line check (${scope}). a11y_notes column: ${hasNotesColumn ? 'present' : 'MISSING (migration 033 not applied)'}.`);
  console.log(`Tools in or planned for this category: ${categoryRows.length}. Of those, tagged ${CAMERA_TAG}: ${camera.length}.`);
  if (!hasNotesColumn && categoryRows.length > 0) {
    console.log('NOTE: without a11y_notes, the site shows no safety lines on any listing, so no camera tool can pass yet.');
  }
  console.log('  List of every tool in or planned for this category:');
  for (const r of categoryRows.sort((a, b) => a.status.localeCompare(b.status) || a.slug.localeCompare(b.slug))) {
    const isCamera = (r.tags || []).includes(CAMERA_TAG);
    const planned = PLANNED_LIVE.includes(r.slug) && !(r.tags || []).includes(CATEGORY) ? ' [planned live tool, not tagged with the category yet]' : '';
    if (!isCamera) {
      console.log(`  --    ${r.slug} (${r.status})${planned}: not tagged ${CAMERA_TAG}`);
      continue;
    }
    const s = hasNotesColumn ? cameraSafetyStatus(r) : { ok: false, detail: 'missing both safety lines (no a11y_notes column)' };
    console.log(`  ${s.ok ? 'PASS' : 'FAIL'}  ${r.slug} (${r.status})${planned}: tagged ${CAMERA_TAG}, ${s.detail}`);
    if (!s.ok) failed = true;
  }
  if (camera.length === 0) {
    console.log(`  No tool in this category is tagged ${CAMERA_TAG} yet. Tag the camera tools before launch, or this check cannot protect them.`);
  }
}

await checkCameraSafetyLines();
process.exit(failed ? 1 : 0);
