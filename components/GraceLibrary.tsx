'use client';
import {ToolCheck} from './ToolCheck';
import {planCaution,planLabel} from '@/lib/plan-evidence';
import {useState,useEffect,useRef} from 'react';
import Link from 'next/link';
import {libraryIds,setInLibrary} from '@/lib/grace-library';
import type {Listing} from '@/lib/grace-match';

function useLibrary(){
  const [ids,setIds]=useState<string[]>([]);
  const [error,setError]=useState('');
  useEffect(()=>{
    function sync(){
      try{setIds(libraryIds());setError('')}
      catch{setError('My Library is unavailable. Check your browser storage settings.')}
    }
    sync();
    window.addEventListener('storage',sync);
    window.addEventListener('grace-library',sync);
    return ()=>{
      window.removeEventListener('storage',sync);
      window.removeEventListener('grace-library',sync);
    };
  },[]);
  return {ids,error,setError};
}

export function SaveComparison({slugs}:{slugs:string[]}){
  const {ids,error,setError}=useLibrary();
  const complete=slugs.every(id=>ids.includes(id));
  const both=slugs.length===2;
  return <div className="mb-5 flex flex-wrap items-center gap-3">
    <button type="button" className="btn-secondary min-h-11" aria-describedby="comparison-storage"
      aria-disabled={complete} onClick={()=>{
        if(complete)return;
        try{setInLibrary(slugs,true)}
        catch{setError('Could not save these tools in this browser.')}
      }}>{both?'Save both':'Save all'} to My Library</button>
    <p id="comparison-storage" className="text-sm">Saved only in this browser. Anyone using it can see your saved tools.</p>
    <p aria-live="polite" aria-atomic="true" className="text-sm">{error||(complete?(both?'Both tools are in My Library.':'All tools are in My Library.'):'')}</p>
  </div>;
}

export function SaveTool({item}:{item:Pick<Listing,'name'|'slug'>}){
  const {ids,error,setError}=useLibrary();
  const saved=ids.includes(item.slug);
  return <>
    <button type="button" className="btn-secondary mt-2" aria-label={(saved?'Remove from My Library':'Save to My Library')+' · '+item.name}
      onClick={()=>{try{setInLibrary(item.slug,!saved)}catch{setError('Could not update My Library on this device.')}}}>
      {saved?'Remove from My Library':'Save to My Library'}
    </button>
    {error&&<p role="status">{error}</p>}
  </>;
}

export function GraceLibrary(){
  const {ids,error,setError}=useLibrary();
  const [open,setOpen]=useState(false);
  const [catalog,setCatalog]=useState<Listing[]|null>(null);
  const [failed,setFailed]=useState(false);
  const [selected,setSelected]=useState<string[]>([]);
  const [comparing,setComparing]=useState(false);
  const summary=useRef<HTMLElement>(null);
  const compareButton=useRef<HTMLButtonElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const pair=selected.flatMap(id=>{
    const tool=ids.includes(id)&&catalog?.find(row=>row.slug===id);
    return tool?[tool]:[];
  });
  useEffect(()=>{
    // Another tab may have removed a tool. Never bring back an old selection.
    setSelected(current=>current.filter(id=>ids.includes(id)));
  },[ids]);
  useEffect(()=>{
    if(!open){setSelected([]);setComparing(false);return}
    if(pair.length!==2)setComparing(false);
    else if(comparing)heading.current?.focus();
  },[open,comparing,pair.length]);
  useEffect(()=>{
    if(!open||!ids.length||catalog)return;
    const request=new AbortController();
    setFailed(false);
    fetch('/api/grace/catalog',{credentials:'same-origin',signal:request.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .then(rows=>{if(!Array.isArray(rows))throw Error();if(!request.signal.aborted)setCatalog(rows)})
      .catch(()=>{if(!request.signal.aborted)setFailed(true)});
    return ()=>request.abort();
  },[open,catalog,ids.length]);
  return <details className="mt-4 text-left" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary ref={summary} className="cursor-pointer py-3">My Library ({ids.length})</summary>
    <p>Saved only in this browser. Anyone using this browser can see these tools.</p>
    {error?<p role="status">{error}</p>:!ids.length?<p>No saved tools yet.</p>:failed?<p>Close and reopen My Library to try again.</p>:!catalog?<p>Loading tools…</p>:
      <><ul className="list-none p-0">{ids.map(id=>{
        const item=catalog.find(row=>row.slug===id);
        return <li key={id} className="flex flex-wrap gap-2 items-center justify-between py-2">
          {item?<Link prefetch={false} className="inline-flex min-h-11 items-center underline [overflow-wrap:anywhere]" href={'/tools/'+encodeURIComponent(item.slug)}>{item.name}</Link>:<span>Listing unavailable</span>}
          {item&&ids.length>1&&<label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" className="h-5 w-5" aria-label={'Compare '+item.name}
              checked={selected.includes(id)} disabled={pair.length===2&&!selected.includes(id)}
              onChange={event=>{
                setComparing(false);
                setSelected(event.target.checked?[...selected,id]:selected.filter(value=>value!==id));
              }}/>Compare
          </label>}
          <button type="button" className="btn-secondary" aria-label={'Remove '+(item?.name||'unavailable listing')} onClick={()=>{
            try{setInLibrary(id,false);summary.current?.focus()}catch{setError('Could not remove this tool.')}
          }}>Remove</button>
        </li>;
      })}</ul>
      {ids.length>1&&<p role="status" className="py-2">{pair.length===2?'Two tools selected.':pair.length?'Choose one more tool.':'Choose two tools to compare here.'}</p>}
      {pair.length===2&&<button type="button" ref={compareButton} className="btn-secondary min-h-11"
        aria-expanded={comparing} onClick={()=>setComparing(!comparing)}>Compare saved tools</button>}
      {comparing&&pair.length===2&&<section aria-labelledby="saved-comparison">
        <h3 id="saved-comparison" ref={heading} tabIndex={-1} className="mt-4 scroll-mt-32 font-semibold">Saved comparison</h3>
        <div className="archive-shelf">
          {pair.map(tool=><article key={tool.slug} className="archive-volume">
            <h4 className="text-xl font-semibold">{tool.name}</h4>
            <p>{tool.tagline}</p>
            <p><strong>{planLabel(tool)}</strong> · {tool.pricing_summary||'Check with the provider.'}</p>
            {tool.pricing_summary&&Number.isFinite(Date.parse(tool.last_verified_at||''))&&
              <p>Price checked {new Date(tool.last_verified_at!).toISOString().slice(0,10)}</p>}
            <p>{planCaution(tool)}</p>
            <p>{tool.platforms?.length?'Listed for '+tool.platforms.join(', '):'Device support unconfirmed'}</p>
            <ToolCheck slug={tool.slug} expanded/>
          </article>)}
        </div>
        <button type="button" className="btn-secondary min-h-11" onClick={()=>{
          setComparing(false);compareButton.current?.focus();
        }}>Close comparison</button>
      </section>}
      </>}
  </details>;
}
