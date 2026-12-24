import {toolCheck} from './tool-checks';
import { confirmedFree } from './plan-evidence';
import { searchTools } from './search-tools';

export type Listing = {
  slug: string; name: string; tagline: string; has_free_tier: boolean;
  pricing_summary?: string | null; last_verified_at?: string | null;
  platforms?: string[] | null; features?: string[] | null;
};

const devices = [
  {pattern: /\b(?:iphone|ios)\b/gi, platforms: ['ios']},
  {pattern: /\bipad(?:os)?\b/gi, platforms: ['ipados']},
  {pattern: /\bandroid\b/gi, platforms: ['android']},
  {pattern: /\bwindows\b/gi, platforms: ['windows']},
  {pattern: /\bmac(?:os)?\b/gi, platforms: ['mac','macos']},
];

function readingFit(item: Listing) {
  const text = item.name + ' ' + item.tagline;
  if (/read[ -]aloud|reader|listen(?:er)? for (documents|pdfs)/i.test(text)) return 2;
  return /web pages|books|documents|reading/i.test(text) ? 1 : 0;
}

export function graceMatch(items: Listing[], input: string, free: boolean) {
  const freeOnly = free || /\b(free|no cost|zero cost)\b/i.test(input);
  if (/[$€£]|\d+\s*(dollars?|usd)|\b(under|below|less than|at most)\s*\d/i.test(input))
    return {freeOnly, hits: [], note: 'I can’t verify a spending limit. Try a task and choose Free tools only.'};
  let task = input.trim().replace(/^(?:i(?:['’]m| am) looking for|i(?:['’]d| would) like|can you help me|please find me)\s+/i,'')
    .replace(/\b(no cost|zero cost|free)\b/gi,' ').replace(/[?.!,]/g,' ').trim();
  let pool = items.filter(item=>!toolCheck(item.slug)?.ending && (!freeOnly || confirmedFree(item)));

  // Only accept platforms explicitly listed by the catalog. "Mobile" alone is insufficient.
  for (const {pattern, platforms} of devices) {
    if (!task.match(pattern)) continue;
    pool = pool.filter(item => item.platforms?.some(p => platforms.includes(p.toLowerCase())));
    task = task.replace(pattern, ' ');
  }

  // Generic synonyms such as "copy" also describe cloning, not just email writing.
  if (/\be-?mails?\b/i.test(task)) {
    // Grammarly's provider documents email drafting separately from its general listing.
    pool=pool.map(item=>item.slug==='grammarly'?{...item,features:[...(item.features||[]),'Email writing and drafting']}:item);
    pool = pool.filter(item => /\b(e-?mails?|inbox|outlook|gmail)\b/i.test(
      [item.name, item.tagline, ...(item.features || [])].join(' ')));
    task = task.replace(/\be-mails?\b/gi, 'email');
  }
  const readAloud = /\b(read(?:ing)?[ -]aloud|text[ -]to[ -]speech)\b/i;
  const reading = readAloud.test(task);
  const voiceOver = /\bvoiceover\b/i.test(task);
  if (voiceOver) {
    // Apple's screen reader is distinct from creating voiceovers.
    pool = pool.filter(item => /\bVoiceOver\b/.test([item.tagline, ...(item.features || [])].join(' ')));
    task = task.replace(/\b(?:apple|voiceover|support|compatible)\b/gi, ' ');
  }
  if (reading) {
    const wantsReader = /\bread(?:ing)?[ -]aloud\b/i.test(task);
    pool = pool.filter(item => (!wantsReader || readingFit(item) > 0 || /\breading aloud\b/i.test(item.tagline)) && readAloud.test([item.name, item.tagline, ...(item.features || [])].join(' ')))
      .sort((a,b) => readingFit(b) - readingFit(a));
    task = task.replace(readAloud, ' ');
  }
  task = task.replace(/\b(on|my|for|with|a|an|the|using|to|me|help|i|need|want|app|apps|tools?|ai)\b/gi,' ')
    .replace(/\s+/g,' ').trim();
  if (!reading && !voiceOver && (!task || /^(something|anything|best|beginner|beginners|easy|simple)$/i.test(task)))
    return {freeOnly, hits: [], note: 'What would you like to do? Try a task like writing an email.'};
  // Require evidence for both meeting support and summarization.
  if (/^(?:summari[zs]e (?:meeting notes|meetings?)|meeting summar(?:y|ies))$/i.test(task)) {
    const hits=pool.filter(item=>{
      const evidence=[item.tagline,...(item.features||[])].join(' ');
      return /\bmeetings?\b/i.test(evidence) && /\bsummari(?:es|[zs](?:es?|ing|ed))\b|\bsummary\b/i.test(evidence);
    });
    return {freeOnly,hits,note:hits.length?'':'No confirmed meeting summary tools match these choices.'};
  }
  const hits = task ? searchTools(pool, {q: task, freeOnly, requireAll:true}) : pool;
  if(/\be-?mails?\b/i.test(task)&&!/(campaign|marketing|newsletter|bulk)/i.test(task)){
    const campaign=(item:Listing)=>Number(/campaign|marketing|newsletter|bulk/i.test(item.tagline));
    hits.sort((a,b)=>campaign(a)-campaign(b));
  }
  return {freeOnly, hits, note: hits.length ? '' : 'No confirmed matches. Try a shorter task or browse all tools.'};
}
