'use client';
import {useState,useEffect} from 'react';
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

export function SaveTool({item}:{item:Listing}){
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
    <summary className="cursor-pointer py-3">My Library ({ids.length})</summary>
    <p>Saved only in this browser. Anyone using this browser can see these tools.</p>
    {error?<p role="status">{error}</p>:!ids.length?<p>No saved tools yet.</p>:failed?<p>Close and reopen My Library to try again.</p>:!catalog?<p>Loading tools…</p>:
      <ul className="list-none p-0">{ids.map(id=>{
        const item=catalog.find(row=>row.slug===id);
        return <li key={id} className="flex flex-wrap gap-2 items-center justify-between py-2">
          {item?<Link prefetch={false} className="underline" href={'/tools/'+encodeURIComponent(item.slug)}>{item.name}</Link>:<span>Listing unavailable</span>}
          <button type="button" className="btn-secondary" aria-label={'Remove '+(item?.name||'unavailable listing')} onClick={()=>{
            try{setInLibrary(id,false)}catch{setError('Could not remove this tool.')}
          }}>Remove</button>
        </li>;
      })}</ul>}
  </details>;
}
