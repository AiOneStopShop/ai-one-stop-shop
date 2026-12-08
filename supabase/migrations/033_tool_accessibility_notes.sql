-- 033: public listing notes for the "Accessibility & assistive AI" category.
--
-- Adds ONE nullable column, public.tools.a11y_notes (jsonb object), and lets the public site read it.
-- Nothing is written to any row by this migration, and it does not create the category row.
-- Rows with a NULL value render exactly as they do today.
--
-- Shape (all keys optional, all values plain text; see lib/a11y-category.ts parseA11yNotes):
--   who_recommends, checked, not_checked, privacy, known_limits, human_help,
--   ownership, price_read, testing_status   -> text
--   safety_lines                            -> array of text (camera tools only)
--
-- Why a new column: review_notes is admin-only and must stay that way (migration 025), and the
-- public listing needs these fields in the same order on every tool. Subcategories and the offline,
-- human help and camera or microphone filters use the existing `tags` column instead.
--
-- Column-level grants (see 025): new columns are NOT readable by anon/authenticated until granted.
-- The site reads this column in its own try/catch (lib/a11y-notes.ts), so the code works whether
-- or not this migration has been applied yet.
--
-- Rollback: supabase/rollbacks/033_tool_accessibility_notes.rollback.sql
-- No explicit BEGIN/COMMIT: the Supabase migration runner wraps each file in a transaction.

ALTER TABLE public.tools
  ADD COLUMN IF NOT EXISTS a11y_notes jsonb;

ALTER TABLE public.tools
  DROP CONSTRAINT IF EXISTS tools_a11y_notes_is_object;
ALTER TABLE public.tools
  ADD CONSTRAINT tools_a11y_notes_is_object
  CHECK (a11y_notes IS NULL OR pg_catalog.jsonb_typeof(a11y_notes) = 'object');

COMMENT ON COLUMN public.tools.a11y_notes IS
  'Public, plain-text listing notes for accessibility listings (checked, not checked, privacy, limits, human help, safety lines). Rendered by the site. Never put private notes here; use review_notes for that.';

GRANT SELECT (a11y_notes) ON TABLE public.tools TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
