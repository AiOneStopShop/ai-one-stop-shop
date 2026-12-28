'use client';

import {GraceVoiceSettings,type VoiceSample} from './GraceVoiceSettings';
import {practiceFor} from '@/lib/grace-practice';
import { removableDevice, typedPreference, type VoicePreferences } from '@/lib/grace-dialogue';
import { ConversationPreview } from './ConversationPreview';
import { useEffect, useRef, useState } from 'react';
import { voiceChoices, startVoice, voiceFact, type VoiceView } from '@/lib/grace-voice';
import {rememberShelf,takeShelf} from '@/lib/grace-return';
import { GraceLibrary, SaveTool } from './GraceLibrary';
import { ToolCheck } from './ToolCheck';
import { planLabel, planCaution } from '@/lib/plan-evidence';
import { Mic, Play, Pause, Square } from 'lucide-react';
import Link from 'next/link';

import { sanitizeSearchQuery } from '@/lib/search-tools';

import { graceMatch, type Listing } from '@/lib/grace-match';
type Dictation = {
  start(): void;
  abort(): void;
  lang: string;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: () => void;
  onend: () => void;
};
// Use system dictation on iPhone and iPad, including desktop-mode iPadOS.
// Do not even access the browser speech constructors on these devices.
function usesAppleKeyboard() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1);
}

function voiceEngine() {
  if (usesAppleKeyboard()) return undefined;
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

export function GraceHero({preview=false}:{preview?:boolean}) {
  const sample=useRef<VoiceSample>(null);
  const [preferences,setPreferences]=useState<VoicePreferences>({uri:'',rate:0.92});
  const endVoice=useRef<ReturnType<typeof startVoice> | null>(null);
  const [conversation,setConversation]=useState<VoiceView|null>(null);
  const [voiceNotice,setVoiceNotice]=useState('');
  const panel=useRef<HTMLDivElement>(null);
  const [interactive,setInteractive]=useState(false);
  const voiceOpen=conversation!==null;
  useEffect(()=>()=>endVoice.current?.(),[]);
  useEffect(()=>{
    panel.current?.scrollIntoView({block:'start',behavior:'instant'});
  },[conversation?.example,conversation?.stage,conversation?.active,conversation?.compare,conversation?.confirm,conversation?.topic]);
  useEffect(()=>{
    const room=panel.current;
    if(!room)return;
    const guide=room.querySelector<HTMLElement>('.voice-guide');
    if(!guide)return;
    // Follow layout changes without fighting manual scrolling or Safari toolbar motion.
    let width=room.offsetWidth, font=getComputedStyle(document.documentElement).fontSize;
    let frame=0;
    const observer=new ResizeObserver(()=>{
      const nextFont=getComputedStyle(document.documentElement).fontSize;
      if(width===room.offsetWidth && font===nextFont)return;
      width=room.offsetWidth;
      font=nextFont;
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const target=room.querySelector('[role=alert], [data-testid=voice-example]') ?? room.querySelector('.grace-options [aria-current=true], .archive-volume[aria-current=true]')
          ?? room.querySelector('.archive-volume');
        if(!target)return;
        const style=getComputedStyle(guide);
        const inset=style.position==='sticky'?(parseFloat(style.top)||0)+guide.offsetHeight
          :parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
        const top=target.getBoundingClientRect().top;
        if(top<inset || top>window.innerHeight-96)
          window.scrollBy({top:top-inset-12,behavior:'instant'});
      });
    });
    observer.observe(room);
    observer.observe(guide);
    return ()=>{observer.disconnect();cancelAnimationFrame(frame)};
  },[voiceOpen]);
  function begin(){
    sample.current?.stop();
    const player=video.current;
    if(player){
      player.pause();
      if(player.currentTime>0)player.load();
    }
    stop();
    // Suspending text search must not discard work if permission is denied.
    pending.current?.abort();
    setStatus('');
    setAsking(false);
    setVoiceNotice('');
    endVoice.current=startVoice(setConversation,message=>{
      endVoice.current=null;
      setConversation(null);
      setVoiceNotice(message);
    },preferences);
  }
  useEffect(()=>{
    const target=panel.current?.querySelector('.archive-volume[aria-current=true], .grace-options [aria-current=true]');
    const shelf=target?.closest('[data-focused-pair=true]');
    const guide=panel.current?.querySelector('.voice-guide');
    if(shelf&&guide){
      const style=getComputedStyle(guide);
      const inset=(parseFloat(style.top)||0)+guide.getBoundingClientRect().height;
      if(shelf.getBoundingClientRect().height+inset+32<=window.innerHeight){
        shelf.scrollIntoView({block:'nearest',behavior:'instant'});
        return;
      }
    }
    target?.scrollIntoView({block:'nearest',behavior:'instant'});
  },[conversation?.speaking,conversation?.compare,conversation?.option,conversation?.topic]);
  const video = useRef<HTMLVideoElement>(null);
  const mic = useRef<Dictation | null>(null);
  const question = useRef<HTMLHeadingElement>(null);
  const [asking, setAsking] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [keyboardMic, setKeyboardMic] = useState(false);
  const [voice, setVoice] = useState(false);
  const [listening, setListening] = useState(false);
  const [query, setQuery] = useState('');
  const [choice, setChoice] = useState('');
  const deviceFilter=removableDevice(choice);
  const practice=practiceFor(choice);
  const pending = useRef<AbortController | null>(null);
  const catalog = useRef<Listing[] | null>(null);
  const resultsTitle = useRef<HTMLHeadingElement>(null);
  const [results, setResults] = useState<Listing[] | null>(null);
  const [selected,setSelected]=useState<string[]>([]);
  const restoring=useRef(false);
  function rememberResult(event:React.MouseEvent<HTMLAnchorElement>){
    if(!results||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    rememberShelf(event.currentTarget.pathname,{query,choice,results,visible,onlyFree,selected});
  }
  const [visible, setVisible] = useState(3);
  const [onlyFree, setOnlyFree] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const shelf=takeShelf();
    if(shelf){
      restoring.current=true;
      setAsking(true);
      setQuery(shelf.query);
      setChoice(shelf.choice);
      setResults(shelf.results);
      setVisible(shelf.visible);
      setOnlyFree(shelf.onlyFree);
      setSelected(shelf.selected);
    }
    setInteractive(true);
    setKeyboardMic(usesAppleKeyboard());
    setVoice(Boolean(voiceEngine()));
    return () => {
      pending.current?.abort();
      const active = mic.current;
      mic.current = null;
      active?.abort();
    };
  }, []);
  useEffect(() => { if (choice&&!restoring.current) question.current?.focus(); }, [choice]);

  function stop() {
    const active = mic.current;
    mic.current = null;
    active?.abort();
    setListening(false);
  }
  useEffect(() => { if(results){if(!restoring.current)resultsTitle.current?.focus();restoring.current=false} }, [results]);

  function clearMatches() {
    pending.current?.abort();
    takeShelf();
    setSelected([]);
    setResults(null);
    setVisible(3);
  }

  async function matchTools(freeOnly: boolean, input=choice) {
    stop();
    clearMatches();
    const request = new AbortController();
    pending.current = request;
    setStatus('Finding tools…');
    const timer = window.setTimeout(() => {
      if (request.signal.aborted) return;
      request.abort();
      setStatus('The catalog is taking too long. Try again or browse all tools.');
    }, 10000);
    try {
      if (!catalog.current) {
        const response = await fetch('/api/grace/catalog', { signal: request.signal, credentials: 'same-origin' });
        if (!response.ok) throw new Error();
        const list: Listing[] = await response.json();
        if (request.signal.aborted) return;
        if (!Array.isArray(list) || !list.length) throw new Error();
        catalog.current = list;
      }
      const { hits, freeOnly: applied, note } = graceMatch(catalog.current, typedPreference(input).task, freeOnly);
      setOnlyFree(applied);
      setResults(hits);
      setStatus(note);
    } catch {
      if (!request.signal.aborted) setStatus('The catalog is unavailable. Try again or browse all tools.');
    } finally { window.clearTimeout(timer); }
  }

  function edit(value: string) {
    stop();
    setChoice('');
    setStatus('');
    clearMatches();
    setQuery(value);
  }
  const resumeText=useRef(false);
  useEffect(()=>{
    if(!asking||!resumeText.current)return;
    resumeText.current=false;
    if(results)resultsTitle.current?.focus();
    else document.getElementById('home-search')?.focus();
  },[asking,results]);

  function toggleText(){
    sample.current?.stop();
    endVoice.current?.();
    setVoiceNotice('');
    if(asking){edit('');setAsking(false);return}
    // Transfer only normalized task and displayed results on a deliberate switch.
    // No transcript, confirmation, or My Library contents become a typed query.
    if(conversation?.task && conversation.task!=='My Library'){
      const {task,stage,hits,free,compare,active}=conversation;
      edit(task);
      if(stage===2){
        setChoice(task);
        setOnlyFree(free);
        setResults(hits);
        setVisible(Math.max(3,active+1,...(compare??[]).map(i=>i+1)));
        setSelected((compare??[]).map(i=>hits[i].slug));
      }
    }
    resumeText.current=true;
    setAsking(true);
  }
  function listen() {
    if (mic.current) { stop(); setStatus('Listening stopped.'); return; }
    const Engine = voiceEngine();
    if (!Engine) return;
    video.current?.pause();
    const fallback = 'Microphone unavailable or no speech detected. You can type your request.';
    try {
      const active = new Engine();
      active.lang = 'en-US';
      active.onresult = event => {
        if (active !== mic.current) return;
        const words = event.results[0]?.[0]?.transcript.trim();
        if (!words) return;
        edit(words.slice(0, 100));
        setStatus(words.length > 100 ? 'Only the first 100 characters fit. Review before searching.' : 'Check the words, then choose Search.');
        document.getElementById('home-search')?.focus();
      };
      active.onerror = active.onend = () => {
        if (active !== mic.current) return;
        mic.current = null;
        setListening(false);
        setStatus(fallback);
      };
      clearMatches();
      mic.current = active;
      setChoice('');
      setListening(true);
      setStatus('Listening…');
      active.start();
    } catch { stop(); setStatus(fallback); }
  }

  async function greet() {
    sample.current?.stop();
    endVoice.current?.();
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
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={(event) => {
            setPlaying(false);
            // Restore the smiling poster instead of holding the last speaking frame.
            event.currentTarget.load();
          }}>
          <track kind="captions" src="/grace.vtt" srcLang="en" label="English" default />
        </video>
        <span className="sr-only" id="grace-transcript">Hi, I’m Grace. Welcome to AI One Stop Shop. We help you find AI tools for everyday tasks. What can I help you find today?</span>
        {!voiceOpen&&<button type="button" disabled={!interactive} onClick={greet}>
          {playing ? <Pause aria-hidden size={16}/> : <Play aria-hidden size={16}/>}
          {playing ? 'Pause' : 'Hear Grace'}
        </button>}
      </div>
      <div className="grace-copy">
        <h2 id="grace-title">Meet <em>Grace,</em> your personal AI guide.</h2>
        <p>Not sure where to start? Grace will help you find the right AI tool, one conversation at a time.</p>
        <div className="grace-options">
          {conversation
            ? <button type="button" className="grace-mic" onClick={()=>endVoice.current?.('Voice stopped.')}>Stop voice</button>
            : <button type="button" className="grace-mic" disabled={!interactive} aria-describedby="voice-info" onClick={begin}><Mic aria-hidden size={18}/> Ask Grace</button>}
          <button type="button" disabled={!interactive} aria-expanded={asking} aria-controls="grace-ask"
            onClick={toggleText}>{asking ? 'Close search' : 'Type instead'}</button>
          <Link href="/tools">Browse all tools</Link>
        </div>
        <p className="mt-2 text-sm" id="voice-info">Ask Grace listens on this device after the tone. Offline English recognition is limited. Say “Give me more time” for longer pauses or “Speak more slowly” to change the pace. Try “I need a free tool to write an email on my iPhone.”</p>
        {preview&&!voiceOpen&&!asking&&!playing&&<>
          <GraceVoiceSettings ref={sample} value={preferences} onChange={setPreferences}/>
          <ConversationPreview/>
        </>}
        <div role="status">{voiceNotice}</div>
        {conversation && <div className="grace-question voice-room" ref={panel} data-testid="voice-panel">
          <div className="voice-guide" data-turn={conversation.state==='Listening…'?'listen':conversation.state==='Grace is speaking'?'speak':'wait'}>
            <span className="voice-portrait" aria-hidden="true" />
            <div><b>Grace</b><p role="status">{conversation.state}</p></div>
            <button type="button" onClick={()=>endVoice.current?.('Voice stopped.')}>End conversation</button>
          </div>
          <div className="voice-scene">
          {conversation.example&&<p className="voice-prompt" data-testid="voice-example">{conversation.example}</p>}
          {conversation.confirm&&<p className="voice-prompt" role="alert">{conversation.caption}</p>}
          {conversation.stage!==2 && <p className="voice-prompt">{conversation.caption}</p>}
          {conversation.task && <p className="mt-2">Your task · {conversation.task}</p>}
          {conversation.stage===2 && <>
            <h3 className="mt-3 font-semibold">{conversation.task==='My Library'?'Saved here':conversation.free?'Free tools only':'All matches'} · {conversation.compare?'Comparing matches '+(conversation.compare[0]+1)+' and '+(conversation.compare[1]+1):(conversation.active+1)+' of '+conversation.hits.length}</h3>
            {!conversation.example&&!conversation.confirm&&<p className="spoken-choices">Say
              {voiceChoices(conversation).map(choice=><span key={choice}>“{choice}”</span>)}
            </p>}
            {!conversation.compare && !conversation.confirm && conversation.hits[conversation.active+1] &&
              <p className="next-volume">Say “Next” for {conversation.hits[conversation.active+1].name}</p>}
            <ul className="archive-shelf list-none" data-focused-pair={!!conversation.compare && conversation.topic!=='overview'} role="list">
              {(conversation.compare?conversation.compare.map(i=>conversation.hits[i]):[conversation.hits[conversation.active]]).map((tool,i)=>
                <li key={tool.slug} className="archive-volume" data-speaking={conversation.state==='Grace is speaking' && i===conversation.speaking} aria-current={conversation.compare ? i===conversation.speaking : undefined}>
                  {conversation.compare&&<span className="voice-position">{i===0?'First':'Second'}</span>}
                  <strong className="volume-title">{tool.name}</strong>
                  {conversation.topic!=='overview'&&<p className="voice-fact">{voiceFact(tool,conversation.topic,conversation.deviceQuestion)}</p>}
                  {(!conversation.compare||conversation.topic==='overview')&&<>
                  <p>{tool.tagline}</p>
                  {conversation.topic!=='pricing'&&<p>{tool.pricing_summary || 'Price unconfirmed'}</p>}
                  {conversation.topic!=='devices'&&<p>{tool.platforms?.length?'Listed for '+tool.platforms.join(', '):'Device support unconfirmed'}</p>}
                  {conversation.topic!=='limits'&&<p>{planCaution(tool)}</p>}
                  {conversation.topic!=='limits'&&<ToolCheck slug={tool.slug}/>}
                  </>}
                </li>)}
            </ul>
          </>}
          {conversation.stage===2 && !conversation.confirm && !conversation.example && <>
            <p className="voice-commands">{conversation.compare?'Try “How much do they cost?” or “Compare privacy”. To choose one, say “The first one” or “The second one”.':'Try “What about privacy?”, “Does it support iPhone?” or “How much does it cost?”'}</p>
            {conversation.compare&&<p className="voice-commands">{conversation.task==='My Library'?'Say “Remove the first one” or “Remove the second one”.':'Say “Save the first one”, “Save the second one” or “Save both”.'} Grace will ask before changing My Library.</p>}
            {['privacy','training','deletion'].includes(conversation.topic)&&<p className="voice-commands">You can ask “Do they train on my data?” or “Can I delete my data?”</p>}
            {practiceFor(conversation.task)&&<p className="voice-commands">Try “Give me an example”.</p>}
            <p className="voice-commands">Ask “Do I need an account?” or “Do I need a credit card?”</p>
            {removableDevice(conversation.task)&&<p className="voice-commands">Say “Any device” to remove the device filter.</p>}
            <p className="voice-transcript">{conversation.caption}</p>
          </>}
          </div>
        </div>}
        <div id="grace-ask" hidden={!asking}>
        <form className="discovery-search" role="search" autoComplete="off"
          onSubmit={event => {
            event.preventDefault();
            stop();
            const words = query.trim();
            if (!sanitizeSearchQuery(words)) { setStatus('Please enter a task.'); return; }
            clearMatches();
            const match = tasks.find(([label]) => label.toLowerCase() === words.toLowerCase());
            const input=match?.[1] || words;
            setChoice(input);
            setStatus('');
            const {free}=typedPreference(input);
            if(free!==undefined)void matchTools(free,input);
          }}>
          <label htmlFor="home-search" className="font-semibold">What would you like to do?</label>
          {keyboardMic && <p id="grace-dictation" className="mt-2 text-base">
            Type your question or tap the microphone on your keyboard to dictate. Review your words before tapping Search.
          </p>}
          <div className="flex flex-wrap gap-2 mt-2">
            <input id="home-search" type="search" inputMode="search" enterKeyHint="search" required maxLength={100} autoComplete="off"
              spellCheck={false} autoCorrect="off" value={query} onChange={event => edit(event.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-green px-3 py-3 text-base"
              placeholder="Try “plan a lesson”" aria-describedby={keyboardMic ? 'grace-dictation grace-privacy' : 'grace-privacy'} />
            <button className="btn-primary" type="submit" disabled={!query.trim()}>Search</button>
          </div>
          <p id="grace-privacy" className="mt-2 text-sm leading-relaxed">
            {voice && 'Your browser may send audio to its speech service. '}
            Grace matches tools in your browser. Avoid personal details. <Link className="underline" href="/privacy">Privacy</Link>
          </p>
        </form>
        <div className="grace-options">
          {keyboardMic && <button type="button" aria-controls="home-search" className="grace-mic" aria-describedby="grace-dictation"
            onClick={() => {
              video.current?.pause();
              document.getElementById('home-search')?.focus();
            }}>
            <Mic aria-hidden size={18}/> Open keyboard
          </button>}
          {voice && <button type="button" className="grace-mic" aria-describedby="grace-privacy" onClick={listen} aria-pressed={listening}>
            {listening ? <Square aria-hidden size={17}/> : <Mic aria-hidden size={18}/>}
            {listening ? 'Stop' : 'Speak'}
          </button>}
        </div>
        {choice ? <div className="grace-question">
          <h2 tabIndex={-1} ref={question}>{results||typedPreference(choice).free!==undefined?'Price filter':'Do you need a free tool?'}</h2>
          <div className="grace-options">
            <button type="button" aria-pressed={results?onlyFree:undefined} onClick={() => matchTools(true)}>Free tools only</button>
            <button type="button" aria-pressed={results?!onlyFree:undefined} onClick={() => matchTools(false)}>Show all matches</button>
            {results&&deviceFilter&&<button type="button" onClick={()=>{
              setQuery(deviceFilter.query);
              setChoice(deviceFilter.query);
              void matchTools(onlyFree,deviceFilter.query);
            }}>Remove {deviceFilter.label} filter</button>}
            <button type="button" onClick={() => { edit(query); document.getElementById('home-search')?.focus(); }}>Edit request</button>
            <button type="button" onClick={() => { edit(''); document.getElementById('home-search')?.focus(); }}>Start over</button>
          </div>
          {results && <div className="mt-4 text-left">
            <h3 ref={resultsTitle} tabIndex={-1} className="text-xl">
              {results.length} {onlyFree ? 'free ' : ''}{results.length === 1 ? 'match' : 'matches'}
            </h3>

            {!!results.length&&practice&&<details key={choice} className="my-3">
              <summary className="cursor-pointer min-h-11 py-3 font-semibold focus-ring">Try a practice task</summary>
              <p>{practice}</p>
            </details>}
            {selected.length>0&&<div className="shelf-selection">
              <p role="status">{selected.map(id=>results.find(row=>row.slug===id)?.name).join(' and ')}
                {selected.length===1?' · Choose one more tool':''}</p>
              {selected.length===2&&<Link data-shelf-link="compare" prefetch={false} onClick={rememberResult}
                href={'/compare?tools='+selected.map(encodeURIComponent).join(',')}>Compare selected tools</Link>}
              <button type="button" onClick={()=>{setSelected([]);resultsTitle.current?.focus()}}>Clear selection</button>
            </div>}
            <ul className="archive-shelf list-none" role="list">
              {results.slice(0, visible).map(tool => <li key={tool.slug} className="archive-volume">
                <Link data-shelf-link="detail" onClick={rememberResult} prefetch={false} className="font-semibold underline" href={'/tools/' + encodeURIComponent(tool.slug)}>{tool.name}</Link>
                <span className="ml-2 text-sm">{planLabel(tool)}</span>
                <p className="text-base"><strong>Why it fits</strong> · {tool.tagline || tool.name}</p>
                <p className="text-sm">{tool.pricing_summary || 'Price not listed'} · {tool.pricing_summary && tool.last_verified_at ? 'Checked ' + tool.last_verified_at.slice(0, 10) : 'Check date unavailable'}</p>
                <p className="text-sm">{tool.platforms?.length ? 'Listed for ' + tool.platforms.join(', ') : 'Device support unconfirmed'}. {planCaution(tool)}</p>
                <ToolCheck slug={tool.slug} expanded/>
                <SaveTool item={tool}/>
                {results.length>1&&<label className="shelf-select">
                  <input type="checkbox" checked={selected.includes(tool.slug)}
                    disabled={selected.length===2&&!selected.includes(tool.slug)}
                    onChange={()=>setSelected(ids=>ids.includes(tool.slug)?ids.filter(id=>id!==tool.slug):[...ids,tool.slug].slice(0,2))}/>
                  Compare<span className="sr-only"> {tool.name}</span>
                </label>}
              </li>)}
            </ul>
            <div className="grace-options">
              {visible < results.length && <button type="button" onClick={() => setVisible(results.length)}>See all {results.length} matches</button>}
            </div>
          </div>}
        </div> : <div className="grace-options grace-picks" role="group" aria-label="Try an example">
          {tasks.map(([label, term]) => <button key={term} type="button" onClick={() => { edit(label); setChoice(term); }}>{label}</button>)}
        </div>}
        </div>
        {!conversation && <GraceLibrary/>}
        <details className="mt-4 text-left">
          <summary className="cursor-pointer py-3">Finding tools for a business?</summary>
          <ul role="list" className="space-y-3 underline">
            <li><Link href="/finder?situation=business">Help me choose a business tool</Link></li>
            <li><Link href="/guides/where-should-a-trades-business-start-with-ai">Tools for the trades</Link></li>
            <li><Link href="/guides/where-should-a-real-estate-agent-start-with-ai">Tools for real estate agents</Link></li>
          </ul>
        </details>
        <div role="status" aria-atomic="true">{status}</div>
      </div>
    </section>
  );
}
