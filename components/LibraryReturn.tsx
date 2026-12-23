'use client';
import {useEffect,useRef,useState} from 'react';
import {leaveShelf,takeShelf} from '@/lib/grace-return';
import {usePathname,useRouter} from 'next/navigation';

// One in-memory bookmark per tab. Never copy a query or speech transcript into storage.
export function LibraryReturn(){
  const path=usePathname();
  const router=useRouter();
  const bookmark=useRef<{target:string;origin:string;position:number;focus:string}|null>(null);
  const [back,setBack]=useState(false);
  useEffect(()=>{
    leaveShelf(path);
    const mark=bookmark.current;
    setBack(mark?.target===path);
    let frame=0;
    if(mark && path!==mark.target){
      bookmark.current=null;
      if(path===mark.origin){
        frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{
          const scope=mark.origin==='/'?document.getElementById('grace-ask'):document.getElementById('main');
          const source=Array.from(scope?.querySelectorAll<HTMLElement>('a,button')||[]).find(el=>
            el instanceof HTMLAnchorElement?el.pathname===mark.focus:el.textContent===mark.focus);
          source?.focus({preventScroll:true});
          window.scrollTo({top:mark.position,behavior:'instant'});
        })});
      }
    }
    function remember(e:MouseEvent){
      if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!(e.target instanceof Element))return;
      const link=e.target.closest('a');
      if(link instanceof HTMLAnchorElement && link.origin===location.origin && link.target!=='_blank' && link.pathname==='/' && path!=='/'){
        bookmark.current=null;
        takeShelf();
        return;
      }
      if(path!=='/'&&!/^\/(tools(\/page\/\d+)?|categories|category\/[^/]+|guides(\/[^/]+)?)$/.test(path))return;
      const el=e.target.closest('main a,main button');
      if(!el || (path==='/'&&!el.hasAttribute('data-shelf-link')))return;
      const anchor=el instanceof HTMLAnchorElement?el:null;
      if(anchor&&(anchor.origin!==location.origin||anchor.target==='_blank'))return;
      const target=anchor?.pathname ?? (el.hasAttribute('data-open-comparison')?'/compare':'');
      if(!/^\/(tools\/[^/]+|compare|guides\/[^/]+|category\/[^/]+)$/.test(target))return;
      bookmark.current={target,origin:path,position:window.scrollY,focus:anchor?.pathname||el.textContent||''};
    }
    document.addEventListener('click',remember,true);
    return ()=>{document.removeEventListener('click',remember,true);cancelAnimationFrame(frame)};
  },[path]);
  return back && bookmark.current?.target===path?<div className="container-max">
    <button type="button" className="library-back focus-ring" onClick={()=>router.back()}>← Return to results</button>
  </div>:null;
}
