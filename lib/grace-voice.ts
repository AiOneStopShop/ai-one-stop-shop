import {graceMatch,type Listing} from './grace-match';
import {toolCheck} from './tool-checks';
import {planCaution} from './plan-evidence';

export const options=['Free tools only','Show all matches','Edit request','Start over'];
export type VoiceView={
  task:string; caption:string; state:string; stage:number; active:number;
  hits:Listing[]; free:boolean; compare:[number,number]|null; previous:number|null; speaking:number; option:number;
};
export const initialVoice:VoiceView={task:'',caption:'',state:'Preparing voice…',stage:0,active:0,hits:[],free:false,compare:null,previous:null,speaking:0,option:-1};
const opening='What can I help you find today?';
const controls='Say next, details, compare, go back, repeat, or stop.';
const tasks=['write an email','write email','writing an email','draft an email','plan a lesson','lesson planning','make a picture','create an image','read aloud','read a page aloud','summarize meeting notes','summarize my meeting notes','summarize a meeting','meeting summary'];

export function startVoice(render:(view:VoiceView)=>void,done:(message:string)=>void){
  let view={...initialVoice},closed=false,misses=0;
  let context:AudioContext|undefined,stream:MediaStream|undefined,worker:Worker|undefined,node:AudioWorkletNode|undefined;
  let timer=0, ready=false, prompted=false, catalog:Listing[]|undefined;
  const abort=new AbortController();
  const synth=window.speechSynthesis;
  function update(patch:Partial<VoiceView>){
    if(!closed){view={...view,...patch};render(view)}
  }
  function close(message=''){
    if(closed)return;
    closed=true;
    clearTimeout(timer);
    abort.abort();
    worker?.terminate();
    node?.disconnect();
    stream?.getTracks().forEach(t=>t.stop());
    void context?.close().catch(()=>{});
    synth?.cancel();
    document.removeEventListener('visibilitychange',hide);
    window.removeEventListener('pagehide',leave);
    done(message);
  }
  const leave=()=>close('Voice stopped when you left the page.');
  const hide=()=>{if(document.hidden)leave()};
  const failure=()=>close('Voice is unavailable. Check microphone access and audio, then try Ask Grace again or choose Type instead.');
  function watch(ms:number){clearTimeout(timer);timer=window.setTimeout(failure,ms)}
  function listen(){
    if(closed)return;
    if(!ready){update({state:'Waiting for microphone and speech model…'});watch(30000);return}
    // Indicate the response window even when the visitor isn't looking.
    if(context?.createOscillator){
      const tone=context.createOscillator(), gain=context.createGain(), now=context.currentTime;
      tone.frequency.value=660;
      gain.gain.setValueAtTime(0,now);
      gain.gain.linearRampToValueAtTime(0.045,now+0.012);
      gain.gain.linearRampToValueAtTime(0,now+0.09);
      tone.connect(gain).connect(context.destination);
      tone.start(now);tone.stop(now+0.1);
    }
    update({state:'Listening…',option:-1});
    node!.port.postMessage('listen');
    watch(14000);
  }
  function say(text:string,next:()=>void=listen){
    if(closed)return;
    update({caption:text,state:'Grace is speaking'});
    const line=new SpeechSynthesisUtterance(text);
    line.lang='en-US';line.rate=0.9;
    line.onerror=failure;
    line.onend=()=>{if(!closed)next()};
    watch(45000);
    synth.speak(line);
  }
  function choices(i=0){
    if(i===options.length){listen();return}
    update({option:i});
    say(options[i],()=>choices(i+1));
  }
  function ask(){
    update({stage:1,hits:[],compare:null,previous:null,speaking:0,option:-1});
    say('Which would you like? You can say',()=>choices());
  }
  function describe(item:Listing){
    return [item.name,item.tagline,item.pricing_summary?.split(';')[0] || 'Price unconfirmed',toolCheck(item.slug)?.note ?? planCaution(item)].join('. ');
  }
  function show(prefix=''){
    const {hits,active,compare}=view;
    if(!compare){say(prefix+describe(hits[active])+' '+controls);return}
    update({speaking:0});
    say(prefix+describe(hits[compare[0]]),()=>{
      update({speaking:1});
      say(describe(hits[compare[1]])+' Say go back, repeat, or stop.');
    });
  }
  async function find(free:boolean){
    update({state:'Finding tools…',option:-1});
    watch(12000);
    try{
      if(!catalog){
        const response=await fetch('/api/grace/catalog',{credentials:'same-origin',signal:abort.signal});
        if(!response.ok)throw Error();
        catalog=await response.json();
        if(!Array.isArray(catalog)||!catalog.length)throw Error();
      }
      if(closed)return;
      const match=graceMatch(catalog,view.task,free);
      update({free:match.freeOnly,hits:match.hits,active:0,compare:null,previous:null,speaking:0});
      if(!match.hits.length){say('I couldn’t confirm a match with that choice.',ask);return}
      update({stage:2});
      show((free?'Free tools only. ':'All matches. ' )+'Here’s the first match. ');
    }catch{if(!closed)close('The catalog is unavailable. Try Ask Grace again later.')}
  }
  function handle(words:string){
    if(closed)return;
    if(!words){
      if(++misses>=2){close('Listening paused. Choose Ask Grace to restart.');return}
      say('I missed that. Please try again.');return;
    }
    misses=0;
    if(words.startsWith('stop')){close('Voice stopped.');return}
    if(words==='start over'||words==='edit request'){
      update({...initialVoice});
      say(words==='start over'?opening:'What would you like to do instead?');return;
    }
    if(view.stage===0){
      const task=tasks.find(t=>words.endsWith(t));
      if(!task){say(opening);return}
      update({task:task.includes('email')?'write an email':task==='read a page aloud'?'read aloud':task});
      ask();return;
    }
    if(words.startsWith('free')||words.endsWith('all matches')){void find(words.startsWith('free'));return}
    if(view.stage===1){ask();return}
    if(words==='repeat'){show();return}
    if(words==='details'||words==='tell me more'){
      const tool=view.hits[view.active];
      update({compare:null,speaking:0});
      say([tool.name,tool.pricing_summary||'Price unconfirmed',tool.platforms?.length?'Listed for '+tool.platforms.join(', '):'Device support unconfirmed',toolCheck(tool.slug)?.note ?? planCaution(tool)].join('. '));
      return;
    }
    if(words.startsWith('compare')){
      if(view.hits.length<2){say('I found only one match. Say details or start over.');return}
      const pair:[number,number]=words==='compare the first two' ? [0,1]
        : view.compare ?? (view.previous===null ? [0,1] : [view.previous,view.active]);
      update({compare:pair});
      show('Comparing '+view.hits[pair[0]].name+' and '+view.hits[pair[1]].name+'. ');
      return;
    }
    const back=/back|previous/.test(words);
    if(back && !view.compare && !view.active){ask();return}
    let active=view.active;
    if(back && !view.compare)active--;
    if(/next|something else/.test(words))active++;
    if(words.includes('first'))active=0;
    if(words==='second')active=1;
    if(words==='third')active=2;
    if(active>=view.hits.length){say('There are no more matches. Say go back or start over.');return}
    update({previous:active===view.active?view.previous:view.active,active,compare:null,speaking:0});show();
  }
  async function setup(){
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',leave);
    context=new AudioContext();
    const resume=context.resume();
    worker=new Worker('/grace-listener.js');
    worker.onerror=failure;
    let initialized=false;
    worker.onmessage=e=>{
      if(closed)return;
      if(e.data.ready){initialized=true;connect();return}
      handle(e.data.text);
    };
    function connect(){
      if(closed||!initialized||!node||ready)return;
      ready=true;
      if(prompted)listen();
    }
    if(!navigator.mediaDevices?.getUserMedia||!context.audioWorklet||!synth)throw Error();
    const permission=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).then(s=>{
      if(closed){s.getTracks().forEach(t=>t.stop());return}
      stream=s;
      s.getTracks().forEach(t=>t.onended=failure);
    });
    const worklet=context.audioWorklet.addModule('/grace-capture.js');
    say(opening,()=>{prompted=true;listen()});
    await Promise.all([permission,worklet,resume]);
    if(closed||!stream)return;
    node=new AudioWorkletNode(context,'grace-capture');
    node.port.onmessage=({data})=>{
      if(closed)return;
      update({state:'Checking your answer…'});
      watch(10000);
      if(!data.length){handle('');return}
      worker!.postMessage({stage:view.stage,audio:data},[data.buffer]);
    };
    context.createMediaStreamSource(stream).connect(node);
    node.connect(context.destination);
    connect();
  }
  render(view);
  void setup().catch(failure);
  return close;
}
