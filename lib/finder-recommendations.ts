import type { CatalogTool } from './catalog-tools';

export type FinderUseCase = 'coding' | 'writing' | 'design' | 'productivity' | 'other';
export type FinderBudget = 'free' | 'low' | 'medium' | 'high';
export const FINDER_USE_CASES: FinderUseCase[] = ['coding', 'writing', 'design', 'productivity', 'other'];
export const FINDER_BUDGETS: FinderBudget[] = ['free', 'low', 'medium', 'high'];
export type FinderRecommendation = {
  id: string; name: string; slug: string; why: string; price: string;
  checked: string; source: string; limitation: string; firstTask: string;
};
type Level = 'beginner' | 'intermediate' | 'advanced';
export type FinderRecommendations = Partial<Record<`${FinderUseCase}:${FinderBudget}`, Record<Level, FinderRecommendation[]>>>;

const MAX_AGE_DAYS = 180;
const categories: Record<FinderUseCase, string[]> = {
  coding: ['coding', 'developer-tools'],
  writing: ['writing', 'content', 'marketing', 'email', 'chat-assistants'],
  design: ['design', 'image', 'image-generation', 'graphic-design', 'slides'],
  productivity: ['productivity', 'business', 'workflow-automation', 'automation', 'agents-automation', 'research-notes', 'chat-assistants'],
  other: ['chat-assistants', 'education'],
};
const firstTasks: Record<FinderUseCase, string> = {
  coding: 'Ask for help explaining or reviewing a small piece of sample code.',
  writing: 'Try drafting or improving a short, non-sensitive paragraph.',
  design: 'Try creating a simple visual from a short description.',
  productivity: 'Try turning a small list of tasks into an organized plan.',
  other: 'Try a simple everyday task using fictional information.',
};

// Only exact USD monthly summaries are accepted as paid plans. Complex pricing,
// trials, annual commitments, per-seat and usage pricing need structured plan data.
function eligiblePrice(tool: CatalogTool, budget: FinderBudget): { price: string; limitation: string; cost: number } | null {
  const summary = tool.pricing_summary?.trim() || '';
  const model = tool.pricing_model?.toLowerCase();
  if (!summary || /\btrial\b|credit card|limited time|\bintroductory\b/i.test(summary)) return null;
  if (model === 'free' || tool.has_free_tier === true) {
    return {
      price: model === 'free' ? 'Listed as free' : 'Free tier listed',
      limitation: 'Free-tier limits and eligibility may vary. Confirm that your task is included before signing up.',
      cost: 0,
    };
  }
  if (budget === 'free' || !['subscription', 'freemium'].includes(model || '')) return null;
  const match = summary.match(/^\$(\d+(?:\.\d{1,2})?)\s*(?:\/\s*(?:month|mo)|per month)$/i);
  if (!match) return null;
  const cost = Number(match[1]);
  const max = budget === 'low' ? 15 : budget === 'medium' ? 30 : Infinity;
  if (!Number.isFinite(cost) || cost > max) return null;
  return { price: summary, limitation: 'Confirm the billing interval, taxes, seat requirements and any limits with the provider.', cost };
}

function validSource(tool: CatalogTool): string | null {
  try {
    const url = new URL(tool.source_url || '');
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch { return null; }
}

export function recommendFinderTools(tools: CatalogTool[], useCase: FinderUseCase, budget: FinderBudget, now = Date.now(), level: Level = 'intermediate', situation = ''): FinderRecommendation[] {
  const candidates = tools.flatMap(tool => {
    const source = validSource(tool);
    const checked = Date.parse(tool.last_verified_at || '');
    if (!source || !Number.isFinite(checked) || checked > now || now - checked > MAX_AGE_DAYS * 86_400_000) return [];
    const pricing = eligiblePrice(tool, budget);
    if (!pricing) return [];
    const toolCategories = tool.tool_categories || [];
    const matches = toolCategories.filter(relation => relation.categories?.slug && categories[useCase].includes(relation.categories.slug));
    // Prioritize the actual task over the tool's primary directory listing.
    const priority = useCase === 'other' ? ['chat-assistants', 'education']
      : useCase === 'writing' ? ['writing', 'email', 'chat-assistants']
      : useCase === 'productivity' ? ['productivity', 'business', 'research-notes'] : [];
    // A passing mention of an assistant in marketing copy isn't evidence of general chat.
    if (useCase === 'other' && toolCategories.some(item => item.is_primary) &&
        !matches.some(item => item.is_primary)) return [];
    const preferred = matches.find(relation => priority.includes(relation.categories?.slug || ''));
    const matching = preferred || matches.find(relation => relation.is_primary) || matches[0];
    if (!matching) return [];
    const platforms = (tool.platforms || []).join(' ');
    const easyAccess = /web|mobile|android|ios/i.test(platforms);
    const advancedFeatures = /\bapi\b|integration|automation/i.test([platforms, ...(tool.features || [])].join(' '));
    const fit = level === 'beginner' ? easyAccess : level === 'advanced' && advancedFeatures;
    const specializedCopy = useCase === 'writing' && toolCategories.some(item => item.categories?.slug === 'marketing');
    // Role-specific assistants (e.g. classroom tools) are often indexed as chat.
    // Require the headline to describe a relevant capability before boosting it.
    const headline = tool.tagline || '';
    const generalChat = /\bai chat\b|assistant for chat|ai assistant across/i.test(headline)
      && !/teacher|lesson|coding|multi-model|self-hosted|marketing|developer|classroom/i.test(headline);
    const writing = /writing assistant|writing support|grammar|proofread|assistant for chat, writing/i.test(headline);
    const email = /email writer|email replies|reply to emails|draft emails/i.test(headline);
    const draft = /writing assistant|assistant for chat, writing|rephrasing/i.test(headline);
    const taskFit = useCase === 'other' ? Number(generalChat)
      : useCase === 'writing' ? (situation === 'business' && email ? 3 : draft ? 2 : Number(writing)) : 0;
    const category = matching.categories?.name || matching.categories?.slug || 'your task';
    return [{
      score: 8 * taskFit + (preferred ? 4 : 0) - (specializedCopy ? 4 : 0) + (fit ? 2 : 0) + (matching.is_primary ? 1 : 0),
      cost: pricing.cost,
      result: {
        id: tool.id, name: tool.name, slug: tool.slug,
        why: `Listed in ${category}. ${tool.tagline || 'See the tool details to check whether it fits your task.'}`,
        price: pricing.price,
        checked: new Date(checked).toISOString().slice(0, 10),
        source,
        limitation: pricing.limitation,
        firstTask: firstTasks[useCase],
      },
    }];
  });
  // Deterministic task and experience fit then cost then slug; no sponsored or affiliate fields.
  return candidates.sort((a, b) => b.score - a.score || a.cost - b.cost || a.result.slug.localeCompare(b.result.slug))
    .filter((candidate, index, sorted) => sorted.findIndex(other => other.result.id === candidate.result.id) === index)
    .slice(0, 3).map(candidate => candidate.result);
}

export function buildFinderRecommendations(tools: CatalogTool[], situation = ''): FinderRecommendations {
  const results: FinderRecommendations = {};
  const now = Date.now();
  for (const useCase of FINDER_USE_CASES) {
    for (const budget of FINDER_BUDGETS) {
      results[`${useCase}:${budget}`] = {
        beginner: recommendFinderTools(tools, useCase, budget, now, 'beginner', situation),
        intermediate: recommendFinderTools(tools, useCase, budget, now, 'intermediate', situation),
        advanced: recommendFinderTools(tools, useCase, budget, now, 'advanced', situation),
      };
    }
  }
  return results;
}
