'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, Building2, Check, Coins, House, RotateCw, Scale, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ToolSearchForm } from './ToolSearchForm';

const GOALS = {
  work: {
    name: 'Work', title: 'Look for work', description: 'CVs, cover letters and interview prep',
    caption: 'Get ready to apply', task: 'Tailor a CV to a job listing.',
    tip: 'Start with a draft and ask for suggestions on which skills to highlight.', Icon: BriefcaseBusiness,
  },
  business: {
    name: 'Business', title: 'Run a business', description: 'Posts, planning and customer emails',
    caption: 'Make business easier', task: 'Draft a friendly reply to a customer question.',
    tip: 'Give the tool your key points and ask for a short, helpful reply.', Icon: Building2,
  },
  everyday: {
    name: 'Everyday', title: 'Get everyday help', description: 'Home, family and learning something new',
    caption: 'Simplify everyday tasks', task: 'Plan three dinners from ingredients you already have.',
    tip: 'List what is in the fridge and ask for simple dinner ideas.', Icon: House,
  },
} as const;
type Goal = keyof typeof GOALS;
const GOAL_KEYS = Object.keys(GOALS) as Goal[];
const VIEWS = [[0, 0], [-12, -7], [12, 6]] as const;

export function HomeDiscovery({ toolsCount }: { toolsCount: number }) {
  const [goal, updateGoal] = useState<Goal>('work');
  useEffect(() => {
    const saved = new URLSearchParams(window.location.search).get('goal') as Goal;
    if (GOAL_KEYS.includes(saved)) updateGoal(saved);
  }, []);
  function setGoal(next: Goal) {
    updateGoal(next);
    const url = new URL(window.location.href);
    url.searchParams.set('goal', next);
    window.history.replaceState(null, '', url);
  }
  const [view, setView] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const current = GOALS[goal];
  const SceneIcon = current.Icon;

  const positionScene = (x: number, y: number) => {
    stage.current?.style.setProperty('--tilt-x', x + 'deg');
    stage.current?.style.setProperty('--tilt-y', y + 'deg');
  };
  const turn = () => {
    const next = (view + 1) % VIEWS.length;
    setView(next);
    positionScene(VIEWS[next][0], VIEWS[next][1]);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    positionScene(((event.clientX - rect.left) / rect.width - .5) * 20, ((event.clientY - rect.top) / rect.height - .5) * 14);
  };

  return (
    <>
      <section className="discovery-hero discovery-wrap" aria-labelledby="discovery-title">
        <div className="discovery-copy">
          <p className="discovery-kicker"><Sparkles size={18} aria-hidden="true" /> A beginner-friendly AI tool directory</p>
          <h1 id="discovery-title">Find AI for your <em>real life.</em></h1>
          <p className="discovery-lead">Tell us what you want to do. We’ll help you find a tool that fits your task, your experience and your budget.</p>
          <div className="discovery-actions">
            <a className="discovery-button discovery-primary" href="#finder">Find my tools <ArrowRight size={20} aria-hidden="true" /></a>
            <Link className="discovery-button discovery-text" href="/tools">Browse tools <ArrowUpRight size={17} aria-hidden="true" /></Link>
          </div>
          <p className="discovery-reassurance">Free to explore · No account needed</p>
          <div className="discovery-search">
            <ToolSearchForm id="home-search" shortcut={false} />
          </div>
        </div>
        <div className="discovery-studio" data-goal={goal}>
          <div className="discovery-studio-top">
            <span><i aria-hidden="true" /> Explore by goal</span>
            <button type="button" className="discovery-turn" onClick={turn} aria-label="Change 3D view" title="Change 3D view"><RotateCw size={20} aria-hidden="true" /></button>
          </div>
          <div className="discovery-stage" ref={stage} onPointerMove={move} onPointerLeave={() => positionScene(VIEWS[view][0], VIEWS[view][1])} aria-hidden="true">
            <Image src="/discovery-art.webp" alt="" fill priority sizes="(max-width: 850px) 92vw, 600px" className="discovery-art" />
            <div className="discovery-art-shade" />
            <div className="discovery-tile">
              <div className="discovery-tile-back" /><div className="discovery-tile-side" />
              <div className="discovery-tile-face"><SceneIcon aria-hidden="true" /></div>
            </div>
          </div>
          <div className="discovery-studio-bottom">
            <p className="discovery-caption">{current.caption}</p>
            <p className="discovery-caption-detail">{current.description}</p>
            <div className="discovery-switch" role="group" aria-label="Explore another goal">
              {GOAL_KEYS.map(key => <button key={key} type="button" aria-pressed={goal === key} onClick={() => setGoal(key)}>{GOALS[key].name}</button>)}
            </div>
          </div>
        </div>
      </section>
      <div className="discovery-trust">
        <div className="discovery-wrap discovery-trust-inner">
          <span><Coins aria-hidden="true" /> Prices with checked dates</span>
          <Link href="/compare"><Scale aria-hidden="true" /> Compare tools side by side</Link>
          <Link href="/disclosure"><Check aria-hidden="true" /> How paid links work</Link>
        </div>
      </div>
      <section id="finder" className="discovery-wrap discovery-section" aria-labelledby="discovery-finder-title">
        <div className="discovery-section-head">
          <h2 id="discovery-finder-title">What do you want to do?</h2>
          <p>Pick a goal to see a first task you can try, then get personalized tool suggestions.</p>
        </div>
        <div className="discovery-goals" role="group" aria-label="Choose a goal">
          {GOAL_KEYS.map(key => {
            const item = GOALS[key];
            return (
              <button key={key} type="button" data-goal={key} className="discovery-goal" aria-pressed={goal === key} onClick={() => setGoal(key)}>
                <span className="discovery-goal-top">
                  <span className="discovery-goal-icon"><item.Icon size={28} aria-hidden="true" /></span>
                  <span className="discovery-check"><Check size={17} aria-hidden="true" /></span>
                </span>
                <strong>{item.title}</strong><span>{item.description}</span>
              </button>
            );
          })}
        </div>
        <div className="discovery-next">
          <div aria-live="polite" aria-atomic="true">
            <p className="discovery-kicker">A first task to try</p>
            <h3>{current.task}</h3><p>{current.tip}</p>
          </div>
          <Link className="discovery-button discovery-primary" href={`/finder?situation=${goal}`}>Get recommendations <ArrowRight size={20} aria-hidden="true" /></Link>
        </div>
        <noscript><p className="mt-4">Choose a starting point: <Link href="/finder?situation=work">Work</Link> · <Link href="/finder?situation=business">Business</Link> · <Link href="/finder?situation=everyday">Everyday life</Link></p></noscript>
      </section>
      <section id="explore" className="discovery-explore discovery-section" aria-labelledby="discovery-explore-title">
        <div className="discovery-wrap discovery-explore-grid">
          <div>
            <h2 id="discovery-explore-title">Find your next favorite tool.</h2>
            <p className="discovery-lead">Browse by category or go straight to the full directory to search by name and find free options.</p>
            <Link className="discovery-button discovery-primary" href="/tools">Browse {toolsCount > 0 ? `all ${toolsCount} tools` : 'all tools'} <ArrowRight size={20} aria-hidden="true" /></Link>
          </div>
          <div className="discovery-resources">
            <Link href="/guides/free-ai-tools"><span className="discovery-resource-icon mint"><Coins aria-hidden="true" /></span><span><strong>Start with free tools</strong><small>Explore the free AI tools guide</small></span><ArrowUpRight aria-hidden="true" /></Link>
            <Link href="/compare"><span className="discovery-resource-icon lilac"><Scale aria-hidden="true" /></span><span><strong>Compare your options</strong><small>Look at tools side by side</small></span><ArrowUpRight aria-hidden="true" /></Link>
            <Link href="/budget"><span className="discovery-resource-icon peach"><Coins aria-hidden="true" /></span><span><strong>Plan your AI budget</strong><small>See what your tools could cost together</small></span><ArrowUpRight aria-hidden="true" /></Link>
            <Link href="/guides"><span className="discovery-resource-icon sage"><Sparkles aria-hidden="true" /></span><span><strong>Learn at your own pace</strong><small>Practical guides to getting started</small></span><ArrowUpRight aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
