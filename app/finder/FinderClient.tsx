'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { PageIntro } from '@/components/PageIntro';
import { PaidVisitLink } from '@/components/PaidVisitLink';
import type { AffiliateGoMap } from '@/lib/affiliate-links';
import { toolHasAffiliate } from '@/lib/affiliate-links';
import { FINDER_USE_CASES, FINDER_BUDGETS, type FinderRecommendations } from '@/lib/finder-recommendations';

type UseCase = 'coding' | 'writing' | 'design' | 'productivity' | 'other';
type Budget = 'free' | 'low' | 'medium' | 'high';
type Experience = 'beginner' | 'intermediate' | 'advanced';

const SITUATION_USE_CASE: Record<string, UseCase> = { work: 'writing', business: 'writing', everyday: 'other' };

export default function FinderClient({
  affiliates = {},
  initialSituation = '',
  recommendationsByAnswer = {},
}: {
  affiliates?: AffiliateGoMap;
  initialSituation?: string;
  recommendationsByAnswer?: FinderRecommendations;
}) {
  const [useCase, setUseCase] = useState<UseCase | ''>(SITUATION_USE_CASE[initialSituation] || '');
  const [situation, setSituation] = useState(initialSituation);
  const [budget, setBudget] = useState<Budget | ''>('');
  const [experience, setExperience] = useState<Experience | ''>('');
  const [answersReady, setAnswersReady] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [focusFirstQuestion, setFocusFirstQuestion] = useState(false);
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null);
  const firstQuestionRef = useRef<HTMLFieldSetElement>(null);

  // Home page cards link here with ?situation=work|business|everyday; start from a sensible first answer.
  useEffect(() => {
    // Restore the history entry before accepting a new choice.
    setAnswersReady(true);
    const next = new URLSearchParams(window.location.search).get('situation') || '';
    if (next && SITUATION_USE_CASE[next]) {
      setUseCase((current) => current || SITUATION_USE_CASE[next]);
    }
    setSituation(next);
    // Restore only fixed choices from this history entry. No persistent visitor profile.
    const saved = new URLSearchParams(window.location.hash.slice(1));
    const task = saved.get('task') as UseCase;
    const limit = saved.get('budget') as Budget;
    const level = saved.get('level');
    if (FINDER_USE_CASES.includes(task) && FINDER_BUDGETS.includes(limit) &&
        (level === 'beginner' || level === 'intermediate' || level === 'advanced')) {
      setUseCase(task);
      setBudget(limit);
      setExperience(level);
      setShowResults(saved.get('view') === 'results');
    }
  }, []);

  useEffect(() => {
    if (showResults) {
      resultsHeadingRef.current?.focus();
    } else if (focusFirstQuestion) {
      firstQuestionRef.current?.focus();
      setFocusFirstQuestion(false);
    }
  }, [showResults, focusFirstQuestion]);

  function saveView(view: 'results' | 'edit' | 'reset') {
    const url = new URL(window.location.href);
    url.hash = view === 'reset' ? '' : new URLSearchParams({ task: useCase, budget, level: experience, view }).toString();
    if (view === 'reset') url.searchParams.delete('situation');
    window.history.replaceState(null, '', url);
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (useCase && budget && experience) {
      saveView('results');
      setShowResults(true);
      // Aggregate count only: the three answers (fixed choices) and a result-count bucket.
      try {
        const payload = JSON.stringify({ event: 'finder', useCase, budget, experience, count: getRecommendations().length });
        if (navigator.sendBeacon) {
          navigator.sendBeacon('/api/stats', new Blob([payload], { type: 'application/json' }));
        } else {
          void fetch('/api/stats', { method: 'POST', body: payload, keepalive: true, headers: { 'Content-Type': 'application/json' } });
        }
      } catch {
        /* counting is best effort */
      }
    }
  };

  const reset = () => {
    saveView('reset');
    setSituation('');
    setUseCase('');
    setBudget('');
    setExperience('');
    setShowResults(false);
    setFocusFirstQuestion(true);
  };

  const getRecommendations = () => useCase && budget
    ? recommendationsByAnswer[`${useCase}:${budget}`]?.[experience || 'intermediate'] || []
    : [];

  const editAnswers = () => {
    saveView('edit');
    setShowResults(false);
    setFocusFirstQuestion(true);
  };

  const starter = situation === 'everyday' && useCase === 'other'
    ? 'Ask for three dinner ideas using a short list of ingredients. Check the suggestions yourself.'
    : situation === 'work' && useCase === 'writing'
      ? 'Use a fictional CV and a job listing to draft a short skills summary.'
      : situation === 'business' && useCase === 'writing'
        ? 'Draft a friendly reply to a sample customer question, without personal details.'
        : null;
  const recommendations = showResults ? getRecommendations() : [];

  const useCaseOptions = [
    { value: 'writing', label: 'Writing: CVs, emails, posts' },
    { value: 'productivity', label: 'Planning and organizing' },
    { value: 'design', label: 'Design: flyers, images, social posts' },
    { value: 'coding', label: 'Coding and building apps' },
    { value: 'other', label: 'Everyday questions and exploring' },
  ] as const;

  return (
    <div className="scroll-mt-16">
      <PageIntro
        title="Find your starting point"
        accent="notebook"
        lead="Three quick questions. We'll suggest up to three tools to try first, and you stay in charge of every choice."
      />
      <section className="py-10 md:py-14">
        <div className="container-max max-w-2xl">
          {situation === 'business' && (
            <nav aria-label="Business guides" className="mb-6">
              <ul role="list" className="flex flex-col gap-1 list-none m-0 p-0">
                <li>
                  <Link href="/guides/where-should-a-trades-business-start-with-ai" className="inline-flex items-center min-h-[44px] text-green underline underline-offset-2 focus-ring rounded">
                    Run a trades business? See where to start with AI
                  </Link>
                </li>
                <li>
                  <Link href="/guides/where-should-a-real-estate-agent-start-with-ai" className="inline-flex items-center min-h-[44px] text-green underline underline-offset-2 focus-ring rounded">
                    Sell homes? See where an agent should start
                  </Link>
                </li>
              </ul>
            </nav>
          )}
          {!showResults ? (
            <form onSubmit={handleSubmit} className="card !p-6 md:!p-8 space-y-8">
              <fieldset disabled={!answersReady} ref={firstQuestionRef} tabIndex={-1} className="border-0 p-0 m-0 focus:outline-none">
                <legend className="block font-fraunces font-bold text-green text-[1.35rem] mb-3">
                  What will you mainly use it for? <span className="text-red-600" aria-hidden="true">*</span>
                </legend>
                <div className="space-y-2">
                  {useCaseOptions.map(option => (
                    <label key={option.value} className="flex items-center gap-3 p-3 min-h-[52px] border-[1.5px] border-line rounded-xl bg-white cursor-pointer hover:border-green transition-colors has-[:checked]:border-green has-[:checked]:bg-leaf has-[:checked]:shadow-[0_0_0_1px_#1E3B2C] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-green-2 has-[:focus-visible]:outline-offset-2">
                      <input
                        type="radio"
                        name="useCase"
                        value={option.value}
                        checked={useCase === option.value}
                        onChange={(e) => setUseCase(e.target.value as UseCase)}
                        className="w-5 h-5 accent-[#1E3B2C] shrink-0"
                        required
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset disabled={!answersReady} className="border-0 p-0 m-0">
                <legend className="block font-fraunces font-bold text-green text-[1.35rem] mb-3">
                  What's your budget? <span className="text-red-600" aria-hidden="true">*</span>
                </legend>
                <div className="space-y-2">
                  {[
                    { value: 'free', label: 'Free only' },
                    { value: 'low', label: 'Up to $15/month' },
                    { value: 'medium', label: '$15-30/month' },
                    { value: 'high', label: '$30+ per month' },
                  ].map(option => (
                    <label key={option.value} className="flex items-center gap-3 p-3 min-h-[52px] border-[1.5px] border-line rounded-xl bg-white cursor-pointer hover:border-green transition-colors has-[:checked]:border-green has-[:checked]:bg-leaf has-[:checked]:shadow-[0_0_0_1px_#1E3B2C] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-green-2 has-[:focus-visible]:outline-offset-2">
                      <input
                        type="radio"
                        name="budget"
                        value={option.value}
                        checked={budget === option.value}
                        onChange={(e) => setBudget(e.target.value as Budget)}
                        className="w-5 h-5 accent-[#1E3B2C] shrink-0"
                        required
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset disabled={!answersReady} className="border-0 p-0 m-0">
                <legend className="block font-fraunces font-bold text-green text-[1.35rem] mb-3">
                  How would you describe your experience with AI tools? <span className="text-red-600" aria-hidden="true">*</span>
                </legend>
                <div className="space-y-2">
                  {[
                    { value: 'beginner', label: 'Beginner - Just starting out' },
                    { value: 'intermediate', label: "Intermediate - I've used a few" },
                    { value: 'advanced', label: "Advanced - I'm very familiar with AI tools" },
                  ].map(option => (
                    <label key={option.value} className="flex items-center gap-3 p-3 min-h-[52px] border-[1.5px] border-line rounded-xl bg-white cursor-pointer hover:border-green transition-colors has-[:checked]:border-green has-[:checked]:bg-leaf has-[:checked]:shadow-[0_0_0_1px_#1E3B2C] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-green-2 has-[:focus-visible]:outline-offset-2">
                      <input
                        type="radio"
                        name="experience"
                        value={option.value}
                        checked={experience === option.value}
                        onChange={(e) => setExperience(e.target.value as Experience)}
                        className="w-5 h-5 accent-[#1E3B2C] shrink-0"
                        required
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <button disabled={!answersReady} type="submit" className="btn-primary w-full">
                Get recommendations
              </button>
            </form>
          ) : (
            <div>
              <div className="note mb-8">
                <h2
                  ref={resultsHeadingRef}
                  tabIndex={-1}
                  className="heading-2 mb-2 focus:outline-none"
                >
                  Based on your answers:
                </h2>
                <p className="text-soft">
                  {useCase === 'coding' && "You're looking for coding tools"}
                  {useCase === 'writing' && "You're looking for writing tools"}
                  {useCase === 'design' && "You're looking for design tools"}
                  {useCase === 'productivity' && "You're looking for productivity tools"}
                  {useCase === 'other' && "You're exploring AI tools"}
                  {' · '}
                  {budget === 'free' && 'Free only'}
                  {budget === 'low' && 'Up to $15/month'}
                  {budget === 'medium' && '$15-30/month'}
                  {budget === 'high' && '$30+/month'}
                  {' · '}
                  {experience === 'beginner' && 'Beginner level'}
                  {experience === 'intermediate' && 'Intermediate level'}
                  {experience === 'advanced' && 'Advanced user'}
                </p>
              </div>

              <h2 className="heading-2 mb-3">Our recommendations:</h2>
              <p className="text-soft mb-6">Matches are based on the catalog’s categories and listed pricing. For beginners we favor web and mobile options. For advanced users we favor tools with APIs or integrations. Check setup and free-plan limits with the provider.</p>
              {recommendations.length === 0 && (
                <div className="note mb-6">
                  <h3 className="heading-3 mb-2">No verified matches for these answers</h3>
                  <p>We don’t want to suggest a tool outside your budget. Try editing the task or budget, or browse the directory with your free-only filter intact.</p>
                  <Link href={budget === 'free' ? '/tools?free=1' : '/tools'} className="inline-flex min-h-[44px] items-center underline">Browse matching directory options</Link>
                </div>
              )}

              <ol className="space-y-6 mb-8 list-none p-0">
                {recommendations.map((rec, index) => (
                  <li key={rec.slug} className="card">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-full bg-leaf text-green font-fraunces font-bold grid place-items-center" aria-hidden="true">
                          {index + 1}
                        </span>
                        <h3 className="heading-3">{rec.name}</h3>
                      </div>
                    </div>
                    <p className="text-soft mb-3">{rec.why}</p>
                    <p className="font-bold text-green">{rec.price}</p>
                    <p className="text-sm text-soft mb-4">Catalog checked {rec.checked} · <a href={rec.source} target="_blank" rel="noopener noreferrer">Listed source</a></p>
                    <p className="mb-2"><strong>What to check:</strong> {rec.limitation}</p>
                    <p className="mb-4"><strong>Try first:</strong> {starter || rec.firstTask}</p>
                    <div className="flex flex-wrap gap-3 items-start">
                      <PaidVisitLink
                        slug={rec.slug}
                        name={rec.name}
                        paid={toolHasAffiliate(affiliates, rec.slug)}
                        goSlug={affiliates[rec.slug]}
                      />
                      <Link
                        href={`/tools/${rec.slug}`}
                        className="btn-secondary inline-block"
                      >
                        View details
                      </Link>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="flex gap-4 flex-wrap">
                <button
                  type="button"
                  onClick={editAnswers}
                  className="btn-secondary"
                >
                  Edit answers
                </button>
                <button type="button" onClick={reset} className="btn-secondary">Start over</button>
                <Link href={budget === 'free' ? '/tools?free=1' : '/tools'} className="btn-secondary">
                  Browse tools
                </Link>
              </div>
            </div>
          )}

          <div className="mt-8 note text-sm">
            <strong>Note:</strong> These are general recommendations based on common use cases. Always check the full tool details to make sure it fits your specific needs.
          </div>
        </div>
      </section>
    </div>
  );
}
