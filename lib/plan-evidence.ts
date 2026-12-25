import {toolCheck} from './tool-checks';
// Corrections for published records awaiting catalog reconciliation. Newer checks win.
type Plan = {slug:string; platforms?:readonly string[]|null; pricing_summary?:string|null; has_free_tier?:boolean|null; last_verified_at?:string|null};
const checked = '2026-12-19T00:00:00Z';
const reviewDay='2026-12-23T00:00:00Z';
const reviews: Record<string, [string, boolean, string, string?]> = {
  descript:['Free plan for recording, editing and mixing audio and video. Check export and AI limits before starting.',true,'https://www.descript.com/pricing','2026-12-24T00:00:00Z'],
  'gemini-notebook':['Free plan with standard usage limits. Paid Google AI plans raise those limits.',true,'https://support.google.com/gemininotebook/answer/17670842',reviewDay],
  'microsoft-copilot':['Free version for personal use. Some features require signing in. Check work subscriptions separately.',true,'https://support.microsoft.com/en-us/microsoft-365-copilot/what-s-the-difference-between-microsoft-copilot-free-and-copilot-in-microsoft-365.',reviewDay],
  'duck-ai':['Free plan with a daily usage limit. Subscribers have higher limits.',true,'https://safe.duckduckgo.com/duckduckgo-help-pages/duckai/usage-limits',reviewDay],
  'hubspot-campaign-assistant':['Free plan for campaign drafts. HubSpot’s separate Campaign Agent has different terms.',true,'https://www.hubspot.com/campaign-assistant',reviewDay],

  'github-copilot': ['Free plan includes up to 2,000 completions per month.',true,'https://github.com/features/copilot/plans'],
  'bolt-new': ['Free plan with 300,000 tokens per day and 1 million per month. Published sites display Bolt branding.',true,'https://bolt.new/pricing'],
  'v0-by-vercel': ['Free plan with up to seven messages per day.',true,'https://v0.app/pricing'],
  '10web': ['AI Builder has a free project with 15 one-time credits. Starter costs $168 per year ($14/month equivalent). Check hosting and domain limits.', true, 'https://10web.io/pricing-platform/'],
  gamma: ['Free plan with up to 10 slides per prompt. Larger projects may require an upgrade.',true,'https://gamma.app/pricing'],
  lavender: ['Free Basic plan with five email analyses and five personalizations per month.',true,'https://lavender.ai/coach'],
  'copy-ai': ['Chat costs $29 monthly or $288 per year ($24/month equivalent). An ongoing free plan is unconfirmed.', false,'https://www.copy.ai/prices'],
};

export function reviewedPlan<T extends Plan>(tool:T) {
  // Only refine a generic Mobile tag where the provider names the platforms.
  // Keep the price timestamp separate from the dated device evidence.
  const mobile=toolCheck(tool.slug)?.mobile;
  if(mobile && tool.platforms?.includes('Mobile')){
    const platforms=tool.platforms.flatMap(p=>p==='Mobile'?mobile.platforms:[p]);
    tool={...tool,platforms:Array.from(new Set(platforms))};
  }
  if (tool.slug === 'grammarly' && tool.pricing_summary === '$12/month' && Date.parse(tool.last_verified_at || '') < Date.parse(checked)) {
    return {...tool,pricing_summary:'Free plan available. Check usage limits before upgrading.',has_free_tier:true,
      pricing_model:'freemium',source_url:'https://www.grammarly.com/plans',last_verified_at:checked};
  }
  const entry = Object.prototype.hasOwnProperty.call(reviews,tool.slug) ? reviews[tool.slug] : null;
  if (!entry) return tool;
  const reviewedAt=entry[3] ?? checked;
  if (Date.parse(tool.last_verified_at || '') >= Date.parse(reviewedAt)) return tool;
  const [pricing_summary,has_free_tier,source_url] = entry;
  return {...tool, pricing_summary,has_free_tier,source_url,last_verified_at:reviewedAt,
    pricing_model:has_free_tier ? 'freemium' : 'subscription'};
}

export function confirmedFree(tool:Plan) {
  const terms = tool.pricing_summary?.trim();
  if (!tool.has_free_tier || !terms || !Number.isFinite(Date.parse(tool.last_verified_at || ''))) return false;
  if (/not available for free|free for \d+ days|free to try|free download|add.on with free trial|no free|not free|free trial only/i.test(terms)) return false;
  return /\bfree (?:basic |starter )?(?:plan|tier|version|project)|^free(?:$|[.,;:]| and open source| forever| for personal use| with limits)|\bopen.source and free\b|\$0(?:\.00)?(?![\d.])/i.test(terms)
    && (!/trial/i.test(terms) || /free (?:basic |starter )?(?:plan|tier|version)/i.test(terms));
}

export function planCaution(tool:Plan) {
  const check=toolCheck(tool.slug);
  if(check?.ending)return check.note;
  const terms=tool.pricing_summary || '';
  if (!terms) return 'Pricing is unconfirmed. Check the provider before signing up.';
  if (/one.time credits/i.test(terms)) return 'The starting credits do not renew.';
  if (/add.on|optional extra/i.test(terms)) return 'The AI feature may cost extra even if the account is free.';
  if (/trial/i.test(terms) && !confirmedFree(tool)) return 'A trial can expire. Check when billing starts.';
  if (/annual|yearly|per year/i.test(terms)) return 'Check the amount due today. Annual billing can require a full year up front.';
  if (/self.host|own hardware/i.test(terms)) return 'Allow for hardware and hosting costs.';
  if (/included in|included with/i.test(terms)) return 'You may need a separate product or subscription.';
  if (confirmedFree(tool)) return 'Check the free usage limits for your task.';
  return 'Confirm the total and renewal terms with the provider.';
}

export function guidePlan<T extends Plan>(tool: T, freeOnly: boolean) {
  const plan = reviewedPlan(tool);
  if (confirmedFree(plan)) return plan;
  if (freeOnly) return null;
  return plan.has_free_tier ? { ...plan, has_free_tier: null } : plan;
}

// Classify only terms supported by the listing. An isolated "free" flag is insufficient.
export function planLabel(tool:Plan){
  if(toolCheck(tool.slug)?.ending)return 'Service ending';
  const terms=tool.pricing_summary?.trim();
  if(!terms || !Number.isFinite(Date.parse(tool.last_verified_at||'')))return 'Pricing unverified';
  if(confirmedFree(tool)){
    if(/^free[.!]?$/i.test(terms))return 'Free';
    return /limit|credits?|per month|per day|per week|one.time/i.test(terms)?'Free with limits':'Free plan';
  }
  if(/\b(?:free trial|trial only|day trial)\b/i.test(terms) && !/no free trial/i.test(terms))return 'Trial';
  if(/\bincluded (in|with)\b/i.test(terms))return 'Included with another plan';
  if(/\bcontact (sales|us|provider)\b/i.test(terms))return 'Contact provider';
  if(!tool.has_free_tier && /[$€£]\s*[1-9]/.test(terms) && !/\bfree\b/i.test(terms))return 'Paid';
  return 'Pricing unverified';
}
