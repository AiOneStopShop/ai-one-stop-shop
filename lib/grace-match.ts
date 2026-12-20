import { searchTools } from './search-tools';

export type Listing = {
  slug: string; name: string; tagline: string; has_free_tier: boolean;
  pricing_summary?: string | null; last_verified_at?: string | null;
  platforms?: string[] | null; features?: string[] | null;
};

export function graceMatch(items: Listing[], input: string, free: boolean) {
  const freeOnly = free || /\b(free|no cost|zero cost)\b/i.test(input);
  // Prices are prose. Never infer that a tool meets a numeric spending cap.
  if (/[$€£]|\d+\s*(dollars?|usd)|\b(under|below|less than|at most)\s*\d/i.test(input))
    return {freeOnly, hits: [], note: 'I can’t verify a spending limit. Try a task and choose Free tools only.'};
  const q = input.replace(/\b(no cost|zero cost)\b/gi,' ').trim();
  if (!q || /^(ai|help|something|anything|tools?|best|free|apps?)[ ?.]*$/i.test(q))
    return {freeOnly, hits: [], note: 'What would you like to do? Try a task like writing an email.'};
  const readAloud = /\b(read(?:ing)?[ -]aloud|text[ -]to[ -]speech)\b/i;
  const eligible = freeOnly ? items.filter(item => {
    if (!item.has_free_tier) return false;
    const terms = item.pricing_summary || '';
    return !/trial/i.test(terms) || /\bfree (?:basic |starter )?(?:plan|tier|version)|\$0\b/i.test(terms);
  }) : items;
  const readingFit = (item: Listing) => {
    const text = item.name + ' ' + item.tagline;
    if (/read[ -]aloud|reader|listen(?:er)? for (documents|pdfs)/i.test(text)) return 2;
    return /web pages|books|documents|reading/i.test(text) ? 1 : 0;
  };
  const pool = readAloud.test(q) ? eligible.filter(item =>
    readAloud.test([item.name, item.tagline, ...(item.features || [])].join(' '))).sort((a,b) => readingFit(b) - readingFit(a)) : eligible;
  const task = q.replace(readAloud, '').replace(/[?.!]+$/, '').trim();
  const hits = readAloud.test(q) && /^(free)?$/i.test(task) ? pool :
    searchTools(pool, {q: task, freeOnly, requireAll:true});
  return {freeOnly, hits, note: hits.length ? '' : 'No confirmed matches. Try a shorter task or browse all tools.'};
}
