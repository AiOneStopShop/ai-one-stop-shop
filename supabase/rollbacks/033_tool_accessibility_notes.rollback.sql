-- Rollback for 033. Drops the column and its data. Export it first if you want to keep the text.
-- The site keeps working without the column (lib/a11y-notes.ts treats an error as "no notes").
ALTER TABLE public.tools DROP CONSTRAINT IF EXISTS tools_a11y_notes_is_object;
ALTER TABLE public.tools DROP COLUMN IF EXISTS a11y_notes;
NOTIFY pgrst, 'reload schema';
