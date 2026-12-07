import { supabase } from '@/lib/supabase';
import { parseA11yNotes, type A11yNotes } from '@/lib/a11y-category';
import { A11Y_FIXTURE_CATEGORY_ID, A11Y_FIXTURE_TOOLS, isA11yPreviewFixtureEnabled } from '@/lib/a11y-preview-fixture';

/**
 * Reads `tools.a11y_notes` (migration 033). This is deliberately NOT in PUBLIC_TOOL_COLUMNS:
 * adding a column there before the migration is applied would break every tool query. These
 * helpers run as their own small query, and any error (column missing, network) just means
 * "no notes", so pages render exactly as before.
 */
export async function getA11yNotesForTools(ids: string[]): Promise<Map<string, A11yNotes>> {
  const result = new Map<string, A11yNotes>();
  const real = ids.filter((id) => id && !id.startsWith(A11Y_FIXTURE_CATEGORY_ID));
  if (isA11yPreviewFixtureEnabled()) {
    for (const tool of A11Y_FIXTURE_TOOLS) {
      if (ids.includes(tool.id) && tool.a11y_notes) result.set(tool.id, tool.a11y_notes);
    }
  }
  if (real.length === 0) return result;
  try {
    const { data, error } = await supabase.from('tools').select('id, a11y_notes').in('id', real);
    if (error || !Array.isArray(data)) return result;
    for (const row of data as any[]) {
      const notes = parseA11yNotes(row?.a11y_notes);
      if (notes) result.set(row.id, notes);
    }
  } catch {
    /* no notes */
  }
  return result;
}

export async function getA11yNotesForTool(id: string): Promise<A11yNotes | null> {
  return (await getA11yNotesForTools([id])).get(id) ?? null;
}
