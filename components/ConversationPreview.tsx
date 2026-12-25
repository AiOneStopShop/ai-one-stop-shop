'use client';

import {useState,useRef} from 'react';
import {requestTurn,type PendingPreferences} from '@/lib/grace-dialogue';
import {graceMatch, type Listing} from '@/lib/grace-match';

// Preview only. No provider, credentials, microphone, speech synthesis or uploads.
// Exercise the transcript boundary without forwarding a visitor's words.
export function ConversationPreview(){
  const pending=useRef<PendingPreferences>({});
  const [open,setOpen]=useState(false);
  const [task,setTask]=useState('');
  const [free,setFree]=useState(false);
  const [items,setItems]=useState<Listing[]>([]);
  const [busy,setBusy]=useState(false);
  const [reply,setReply]=useState('What are you working on?');
  async function respond(input:string){
    const request=requestTurn(input,task,pending.current);
    if(/[$€£]|\d+\s*(dollars?|usd)|\b(under|below|less than|at most)\s*\d/i.test(input)){
      setItems([]);
      setReply('I can’t verify that spending limit. I can check for a free plan instead.');
      return;
    }
    if(!request.task && (request.device||request.free||request.paid)){
      pending.current=request.pending;
      setReply(request.prompt);
      return;
    }
    if(!request.task){
      setReply('I need a little more detail. What do you want the tool to help you do? This demo understands email, lessons, pictures, reading aloud and meeting notes.');
      return;
    }
    const onlyFree=request.free || (!request.paid&&free);
    setBusy(true);
    try{
      const response=await fetch('/api/grace/catalog',{credentials:'same-origin'});
      if(!response.ok)throw Error();
      const {hits}=graceMatch(await response.json(),request.task,onlyFree);
      pending.current={};
      setTask(request.task);
      setFree(onlyFree);
      setItems(hits.slice(0,3));
      setReply(!hits.length?'I couldn’t verify a match for that combination. What would you like to change?':
        'To help you '+request.task+', I’d start with '+hits[0].name+'. '+(onlyFree?'I’ve kept only tools with a free plan.':'Would a free plan help, or is there a device you need to use?'));
    }catch{setReply('I couldn’t reach the catalog. Please try again.')}
    finally{setBusy(false)}
  }
  return <details className="mt-4">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">Preview a more natural conversation</summary>
    <p>Online voice would share speech with a provider. It’s switched off. This simulation uses text on this device and never opens your microphone.</p>
    {!open?<button type="button" className="btn-secondary mt-3 min-h-11" onClick={()=>setOpen(true)}>Try the simulation</button>:
      <div className="mt-3 rounded-2xl bg-cream-2 p-4">
        <p role="status" className="mb-3">{busy?'Checking the catalog…':reply}</p>
        {items.map(item=><p className="mb-2" key={item.slug}><strong>{item.name}</strong> · {item.pricing_summary||'Price unconfirmed'}</p>)}
        <form autoComplete="off" onSubmit={e=>{
          e.preventDefault();
          const field=e.currentTarget.querySelector('input')!;
          if(!busy&&field.value.trim()){void respond(field.value);field.value=''}
        }}>
          <label>Your words<input className="block w-full rounded-lg border p-3 text-base" maxLength={500} disabled={busy}/></label>
          <button className="btn-primary mt-3 min-h-11" disabled={busy}>Continue</button>
          <button type="button" className="ml-3 min-h-11 underline" disabled={busy} onClick={()=>{
            pending.current={};setOpen(false);setItems([]);setTask('');setFree(false);setReply('What are you working on?');
          }}>End simulation</button>
        </form>
      </div>}
  </details>
}
