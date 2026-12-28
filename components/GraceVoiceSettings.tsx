'use client';

import {forwardRef,useCallback,useEffect,useImperativeHandle,useRef,useState} from 'react';
import {localEnglish,preferredVoice,type VoicePreferences} from '@/lib/grace-dialogue';

type Props={value:VoicePreferences;onChange:(next:VoicePreferences)=>void};
export type VoiceSample={stop:()=>void};
const sample='Take your time. What would you like help with today?';

// Do not enumerate installed voices until the visitor opens the settings.
export const GraceVoiceSettings=forwardRef<VoiceSample,Props>(function GraceVoiceSettings({value,onChange},ref){
  const [open,setOpen]=useState(false);
  const [voices,setVoices]=useState<SpeechSynthesisVoice[]>([]);
  const [playing,setPlaying]=useState(false);
  const [error,setError]=useState('');
  const current=useRef<SpeechSynthesisUtterance|null>(null);
  const stop=useCallback(()=>{
    if(!current.current)return;
    current.current=null;
    setPlaying(false);
    window.speechSynthesis?.cancel();
  },[]);
  useImperativeHandle(ref,()=>({stop}),[stop]);
  useEffect(()=>{
    if(!open)return;
    const synth=window.speechSynthesis;
    const update=()=>setVoices(localEnglish(synth?.getVoices?.()??[]));
    const hide=()=>{if(document.hidden)stop()};
    update();
    synth?.addEventListener?.('voiceschanged',update);
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',stop);
    return ()=>{
      synth?.removeEventListener?.('voiceschanged',update);
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',stop);
      stop();
    };
  },[open,stop]);
  const voice=preferredVoice(voices,value.uri);
  function change(next:VoicePreferences){stop();setError('');onChange(next)}
  function play(){
    if(playing){stop();return}
    if(!voice)return;
    setError('');
    try{
      const line=new SpeechSynthesisUtterance(sample);
      current.current=line;
      line.voice=voice;
      line.lang=voice.lang;
      line.rate=value.rate;
      line.onend=()=>{if(current.current===line){current.current=null;setPlaying(false)}};
      line.onerror=()=>{if(current.current===line){
        current.current=null;setPlaying(false);setError('The sample couldn’t play. Try another voice.');
      }};
      setPlaying(true);
      window.speechSynthesis.speak(line);
    }catch{stop();setError('Voice samples are unavailable on this device.')}
  }
  return <details className="mt-3 text-left" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary className="cursor-pointer min-h-11 py-3 font-semibold">Voice and pace</summary>
    {open&&<div className="grid min-w-0 gap-3 rounded-xl bg-cream-2 p-3">
      <p>Choose how Ask Grace sounds on this page. The recorded greeting stays the same. Samples never use your microphone.</p>
      {voices.length>0?<label className="min-w-0">Installed voice
        <select className="block min-h-11 w-full rounded-lg border p-2 text-base" value={value.uri}
          onChange={e=>change({...value,uri:e.target.value})}>
          <option value="">Automatic</option>
          {value.uri&&!voice&&<option value={value.uri} disabled>Unavailable</option>}
          {voices.map(v=><option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
        </select>
      </label>:<p>No installed English voices are available to sample yet.</p>}
      {value.uri&&!voice&&<button className="btn-secondary min-h-11" type="button" onClick={()=>change({...value,uri:''})}>Use automatic voice</button>}
      <label className="min-w-0">Speaking pace
        <select className="block min-h-11 w-full rounded-lg border p-2 text-base" value={value.rate}
          onChange={e=>change({...value,rate:Number(e.target.value)})}>
          <option value="0.82">Slower</option><option value="0.92">Relaxed</option><option value="1">Standard</option>
        </select>
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="h-5 w-5 shrink-0" checked={!!value.extraTime}
          onChange={e=>change({...value,extraTime:e.target.checked})}/>
        Give me more time to think
      </label>
      <p>Pause for up to six seconds while explaining. Short navigation commands still get a quick response.</p>
      {voice&&<><p>“{sample}”</p>
        <button className="btn-secondary min-h-11" type="button" onClick={play}>{playing?'Stop sample':'Hear sample'}</button>
      </>}
      <p role="status">{error}</p>
    </div>}
  </details>;
});
