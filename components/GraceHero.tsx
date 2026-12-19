'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, Play, Pause, Square } from 'lucide-react';
import Link from 'next/link';
import { ToolSearchForm } from './ToolSearchForm';

type Dictation = {
  start(): void;
  abort(): void;
  lang: string;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: () => void;
  onend: () => void;
};
function voiceEngine() {
  const browser = window as Window & {
    SpeechRecognition?: new () => Dictation;
    webkitSpeechRecognition?: new () => Dictation;
  };
  return browser.SpeechRecognition || browser.webkitSpeechRecognition;
}

const tasks = [
  ['Plan a lesson', 'lesson planning'],
  ['Write an email', 'email writing'],
  ['Make a picture', 'image generation'],
] as const;

export function GraceHero() {
  const video = useRef<HTMLVideoElement>(null);
  const mic = useRef<Dictation | null>(null);
  const question = useRef<HTMLHeadingElement>(null);
  const [asking, setAsking] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [voice, setVoice] = useState(false);
  const [listening, setListening] = useState(false);
  const [query, setQuery] = useState('');
  const [choice, setChoice] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    setVoice(Boolean(voiceEngine()));
    return () => {
      const active = mic.current;
      mic.current = null;
      active?.abort();
    };
  }, []);
  useEffect(() => { if (choice) question.current?.focus(); }, [choice]);

  function stop() {
    const active = mic.current;
    mic.current = null;
    active?.abort();
    setListening(false);
  }
  function edit(value: string) {
    stop();
    setChoice('');
    setStatus('');
    setQuery(value);
  }
  function listen() {
    if (mic.current) { stop(); setStatus('Listening stopped.'); return; }
    const Engine = voiceEngine();
    if (!Engine) return;
    video.current?.pause();
    const fallback = 'I couldn’t hear that. Try again or type your request.';
    try {
      const active = new Engine();
      active.lang = 'en-US';
      active.onresult = event => {
        if (active !== mic.current) return;
        const words = event.results[0]?.[0]?.transcript.trim();
        if (!words) return;
        edit(words);
        setStatus('Check the words, then choose Search.');
        document.getElementById('home-search')?.focus();
      };
      active.onerror = active.onend = () => {
        if (active !== mic.current) return;
        mic.current = null;
        setListening(false);
        setStatus(fallback);
      };
      mic.current = active;
      setChoice('');
      setListening(true);
      setStatus('Listening…');
      active.start();
    } catch { stop(); setStatus(fallback); }
  }

  async function greet() {
    const player = video.current;
    if (!player) return;
    stop();
    setStatus('');
    if (!player.paused) { player.pause(); return; }
    try { await player.play(); }
    catch { setStatus('The greeting couldn’t play. You can still search below.'); }
  }

  return (
    <section className="grace discovery-wrap" aria-labelledby="grace-title">
      <div className="grace-film">
        <video ref={video} playsInline preload="none" poster="/grace.webp" src="/grace-intro.mp4"
          width="870" height="563" aria-label="Grace’s greeting" aria-describedby="grace-transcript"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}>
          <track kind="captions" src="/grace.vtt" srcLang="en" label="English" default />
        </video>
        <span className="sr-only" id="grace-transcript">Hi, I’m Grace. Welcome to AI One Stop Shop. We help you find AI tools for everyday tasks. What can I help you find today?</span>
        <button type="button" onClick={greet}>
          {playing ? <Pause aria-hidden size={16}/> : <Play aria-hidden size={16}/>}
          {playing ? 'Pause' : 'Hear Grace'}
        </button>
      </div>
      <div className="grace-copy">
        <h2 id="grace-title">Meet <em>Grace,</em> your personal AI guide.</h2>
        <p>Not sure where to start? Grace will help you find the right AI tool, one conversation at a time.</p>
        <div className="grace-options">
          <button type="button" className="grace-mic" aria-expanded={asking} aria-controls="grace-ask"
            onClick={() => { stop(); setAsking(!asking); }}>{asking ? 'Close search' : 'Ask Grace'}</button>
          <Link href="/tools">Browse all tools</Link>
        </div>
        <div id="grace-ask" hidden={!asking}>
        <ToolSearchForm id="home-search" shortcut={false} value={query} onQueryChange={edit}
          placeholder="Try “plan a lesson”" className="discovery-search"
          onSearchSubmit={event => {
            stop();
            const words = query.trim();
            const match = tasks.find(([label]) => label.toLowerCase() === words.toLowerCase());
            if (match || words.split(/\s+/).length > 1) {
              event.preventDefault();
              setChoice(match?.[1] || words);
              question.current?.focus();
            }
          }} />
        <div className="grace-options">
          {voice && <button type="button" className="grace-mic" onClick={listen} aria-pressed={listening}>
            {listening ? <Square aria-hidden size={17}/> : <Mic aria-hidden size={18}/>}
            {listening ? 'Stop' : 'Speak'}
          </button>}
        </div>
        {choice ? <div className="grace-question">
          <h2 tabIndex={-1} ref={question}>Do you need a free tool?</h2>
          <div className="grace-options">
            <Link href={'/tools?q=' + encodeURIComponent(choice) + '&free=1'}>Free tools only</Link>
            <Link href={'/tools?q=' + encodeURIComponent(choice)}>Show all matches</Link>
          </div>
        </div> : <div className="grace-options grace-picks" role="group" aria-label="Try an example">
          {tasks.map(([label, term]) => <button key={term} type="button" onClick={() => { edit(label); setChoice(term); }}>{label}</button>)}
        </div>}
        </div>
        <div role="status">{status}</div>
      </div>
    </section>
  );
}
