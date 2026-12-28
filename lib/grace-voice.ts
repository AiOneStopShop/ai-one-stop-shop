import {practiceFor} from './grace-practice';
import {requestTurn, deviceLabel, type PendingPreferences, type VoicePreferences, preferredVoice} from './grace-dialogue';
import {graceMatch,type Listing} from './grace-match';
import {toolCheck} from './tool-checks';
import {libraryIds,setInLibrary} from './grace-library';
import {planCaution} from './plan-evidence';

type LibraryChange={action:'save'|'remove',items:Listing[]};
export type VoiceView={
  example?:string; confirm:LibraryChange|null; topic:'overview'|'pricing'|'devices'|'limits'|'privacy'|'training'|'deletion'|'account'|'payment';
  deviceQuestion?:string; task:string; caption:string; state:string; stage:number; active:number;
  hits:Listing[]; free:boolean; compare:[number,number]|null; previous:number|null; speaking:number; option:number;
};
export const initialVoice:VoiceView={confirm:null,topic:'overview',task:'',caption:'',state:'Preparing voice…',stage:0,active:0,hits:[],free:false,compare:null,previous:null,speaking:0,option:-1};
const opening='What can I help you find today?';
export function voiceChoices(view:VoiceView){
  if(view.compare)return ['The first one','The second one',view.task==='My Library'?'Compare costs':'Save both','Go back'];
  const moves=view.active+1<view.hits.length?['Next']:view.active?['Previous']:[];
  if(view.hits.length>1)moves.push('Compare');
  else moves.push('Details');
  if(view.task==='My Library')return [...moves,'Remove this tool','Go back'];
  return [...moves,'Save this tool'];
}

export function voiceFact(item:Listing,topic:VoiceView['topic'],device='iphone'){
    if(topic==='account'||topic==='payment'){
      const check=toolCheck(item.slug);
      const fact=check?.[topic];
      if(!check||!fact)return topic==='account'?'I can’t confirm whether you need an account.':'I can’t confirm whether you need a payment card.';
      const date=new Date(check.date).toLocaleDateString('en-US',{dateStyle:'long',timeZone:'UTC'});
      return fact+' Checked '+date+'.';
    }
    if(topic==='privacy'||topic==='training'||topic==='deletion'){
      const check=toolCheck(item.slug);
      const unknown={privacy:'how this tool uses your data',training:'whether this tool trains AI on your data',deletion:'how to delete your data'};
      return check?.[topic]??'I can’t confirm '+unknown[topic]+'. Check the provider’s terms before sharing private information.';
    }
    if(topic==='pricing')return (item.pricing_summary||'Price unconfirmed.');
    if(topic==='devices'){
      const listed=item.platforms?.length?'Listed for '+item.platforms.join(', ')+'.':'Device support unconfirmed.';
      if(device==='phone'){
        const phones=item.platforms?.filter(p=>/^(ios|iphone|android)$/i.test(p)).map(p=>/^ios$/i.test(p)?'iPhone':p);
        return phones?.length?'The listing includes '+phones.join(' and ')+' support.':'I can’t confirm phone support. '+listed;
      }
      const label=deviceLabel(device);
      const match=device==='ipad'?/^(ipad|ipados)$/i:device==='android'?/^android$/i:/^(ios|iphone)$/i;
      const supported=item.platforms?.some(p=>match.test(p));
      return (supported?'The listing includes '+label+' support.':'I can’t confirm '+label+' support.')+' '+listed;
    }
    if(topic==='limits')return (toolCheck(item.slug)?.note ??
      (item.pricing_summary?.match(/[^;]*(?:credits|limits|personalizations|per month)[^;]*/i)?.[0] || 'I can’t confirm a specific usage limit. Check the provider before signing up.'));

    return '';
}

export function startVoice(render:(view:VoiceView)=>void,done:(message:string)=>void,preferences:VoicePreferences={uri:'',rate:0.92}){
  // This snapshot lives only inside the current microphone session.
  let rate=preferences.rate,extraTime=!!preferences.extraTime;
  let beforeLibrary:VoiceView|undefined;
  let pending:PendingPreferences={};
  let awaitingSide:LibraryChange['action']|undefined;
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
    beforeLibrary=undefined;
    pending={};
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
  const localVoiceRequired='An installed English voice is needed. Check your device voices or choose Type instead.';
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
    const explaining=view.stage<2;
    const mode=explaining?'explain':'listen';
    node!.port.postMessage(extraTime&&!view.confirm?mode+'-long':mode);
    watch(explaining?50000:25000);
  }
  function say(text:string,next:()=>void=listen){
    if(closed)return;
    update({caption:text,state:'Grace is speaking'});
    const line=new SpeechSynthesisUtterance(text);
    const voices=synth.getVoices?.()??[];
    const voice=preferredVoice(voices,preferences.uri);
    if(preferences.uri&&!voice){close('Your chosen voice is unavailable. Select another voice in Voice and pace.');return}
    if(!voice&&voices.length){close(localVoiceRequired);return}
    if(voice)line.voice=voice;
    line.lang=voice?.lang??'en-US';line.rate=rate;
    line.onerror=failure;
    line.onend=()=>{if(!closed)next()};
    watch(45000);
    synth.speak(line);
  }
  function ask(){
    update({stage:1,hits:[],compare:null,previous:null,speaking:0,option:-1});
    say('Would you like a free option, or are you open to paid tools too? You can also change your request.');
  }
  function describe(item:Listing){
    const answer=voiceFact(item,view.topic,view.deviceQuestion);
    if(answer)return item.name+'. '+answer;
    return [item.name,item.tagline,item.pricing_summary?.split(';')[0] || 'Price unconfirmed',toolCheck(item.slug)?.note ?? planCaution(item)].join('. ');
  }
  function show(prefix=''){
    const {hits,active,compare}=view;
    if(!compare){
      const choices=voiceChoices(view);
      const controls=' Say '+choices.slice(0,-1).join(', ')+', or '+choices.at(-1)+'.';
      const hint=prefix && practiceFor(view.task)?' You can also say, give me an example.':'';
      say(prefix+describe(hits[active])+(view.topic==='overview'?controls+hint:''));return;
    }
    update({speaking:0});
    say(prefix+describe(hits[compare[0]]),()=>{
      update({speaking:1});
      const action=view.task==='My Library'?'compare costs':'save both';
      say(describe(hits[compare[1]])+' You can say the first one, the second one, '+action+', or go back.');
    });
  }
  function leaveLibrary(prefix=''){
    const prior=beforeLibrary;
    beforeLibrary=undefined;
    if(prior){
      update(prior);
      show(prefix+'Back to your search. ');
    }else{
      update({...initialVoice});
      say(prefix+opening);
    }
  }
  async function find(free:boolean,library=false){
    let ids:string[]=[];
    if(library){
      try{ids=libraryIds()}catch{say('My Library is unavailable on this device.');return}
      if(!ids.length){say('My Library is empty. Try another request.');return}
    }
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
      if(library){
        const byId=new Map(catalog.map(item=>[item.slug,item]));
        const saved=ids.map(id=>byId.get(id)).filter((item):item is Listing=>!!item);
        if(!saved.length){say('No saved listings are available right now.');return}
        pending={};
        if(view.task!=='My Library')beforeLibrary=view.stage===2?view:undefined;
        update({...initialVoice,stage:2,task:'My Library',hits:saved});
        show('Here is your library. ');return;
      }
      beforeLibrary=undefined;
      const match=graceMatch(catalog,view.task,free);
      update({stage:match.hits.length?2:1,topic:'overview',free:match.freeOnly,hits:match.hits,active:0,compare:null,previous:null,speaking:0});
      if(!match.hits.length){
        const device=view.task.match(/ (iphone|ipad|android|windows|mac)$/)?.[1];
        const filters=(free?'free ':'')+'match'+(device?' for '+deviceLabel(device):'');
        const recovery=device?'Say “any device” to remove just that filter. ':'';
        say('I couldn’t confirm a '+filters+'. '+recovery+(free?'You can say “include paid” or change your request.':'What would you like to change?'));
        return;
      }
      const device=view.task.match(/ (iphone|ipad|android|windows|mac)$/)?.[1];
      const context=device?' for '+deviceLabel(device):'';
      show((free?'Free tools only':'All matches')+context+'. Here’s the first match. ');
    }catch{if(!closed)close('The catalog is unavailable. Try Ask Grace again later.')}
  }
  function confirmChange(change:LibraryChange){
    const names=change.items.map(item=>item.name).join(' and ');
    update({confirm:change});
    say((change.action==='save'?'Save '+names+' in this browser? Anyone using it can see saved tools.':'Remove '+names+' from My Library?')+' Say yes or no.');
  }
  function changeLibrary(words:string){
    const save=words.startsWith('save');
    const pair=view.compare;
    const both=words.startsWith('save both');
    const side=words.includes('first')?0:words.includes('second')?1:null;
    if(!pair && (both||side!==null)){
      say('Compare two tools first, or say '+(save?'save':'remove')+' this tool.');return;
    }
    if(pair && !both && side===null){
      awaitingSide=save?'save':'remove';
      say('Which one would you like to '+awaitingSide+'? The first one or the second one?');return;
    }
    // Freeze the displayed targets until the visitor confirms. Do not change the active book.
    const indices=pair&&both?pair:[pair&&side!==null?pair[side]:view.active];
    const items=indices.map(index=>view.hits[index]);
    try{
      const ids=libraryIds();
      if(items.every(item=>ids.includes(item.slug)===save)){
        say(save?(both?'Both are already in My Library.':'Already in My Library.'):'This tool is not saved.');return;
      }
    }catch{say('My Library is unavailable on this device.');return}
    confirmChange({action:save?'save':'remove',items});
  }
  function handle(words:string){
    if(closed)return;
    // Pacing is session-local. Keep the visitor on the same book or question.
    // A pacing request can never serve as consent to a pending library change.
    const thinking=words==='give me more time'||words==='normal pauses';
    if(thinking||words==='slow down'||words==='speak more slowly'||words==='normal speed'){
      misses=0;
      if(thinking)extraTime=words==='give me more time';
      else rate=words==='normal speed'?1:0.82;
      if(view.confirm){confirmChange(view.confirm);return}
      if(view.example||awaitingSide){say(view.caption);return}
      const cue=thinking?(extraTime?'Take your time. You can pause for six seconds while explaining. ':'I’ll use shorter pauses. '):'';
      if(view.stage===2){show(cue);return}
      const prompt=view.caption.replace(/^(?:Take your time. You can pause for six seconds while explaining. |I’ll use shorter pauses. )/,'');
      say(cue+prompt);return;
    }
    if(view.example){
      if(words==='repeat'){say(view.example);return}
      update({example:undefined});
      if(words==='go back'){show();return}
    }
    if(!words){
      if(++misses>=2){close('Listening paused. Choose Ask Grace to restart.');return}
      if(view.confirm){confirmChange(view.confirm);return}
      if(awaitingSide){say(view.caption);return}
      if(view.stage===1){say(view.caption);return}
      if(view.stage===0){say('I missed that. Try saying, write an email, or plan a lesson.');return}
      say(view.compare?'I missed that. Say the first one, the second one, or go back.':'I missed that. Say repeat, next, or stop.');return;
    }
    misses=0;
    // A bare ordinal can answer a clarification, but can never authorize a write.
    const selection=words.match(/^(?:choose )?the (first|second) one$/);
    const skipToThird=words==='skip to the third tool';
    if(skipToThird)words='third';
    if(selection)words=selection[1];
    if(awaitingSide && view.compare){
      if(words==='repeat'){say(view.caption);return}
      if(words==='first'||words==='second')words=awaitingSide+' the '+words+' one';
    }
    awaitingSide=undefined;
    if(words==='end conversation'||words.startsWith('stop')){close('Voice stopped.');return}
    if(words==='start over'||words==='edit request'){
      beforeLibrary=undefined;
      pending={};
      update({...initialVoice});
      say(words==='start over'?opening:'What would you like to do instead?');return;
    }
    if(view.confirm){
      if(words==='repeat'){confirmChange(view.confirm);return}
      const {action,items}=view.confirm;
      const [item]=items;
      update({confirm:null});
      if(!/^yes( please)?$/.test(words)){say('No change made.');return}
      try{setInLibrary(items.map(tool=>tool.slug),action==='save')}
      catch{say('I couldn’t update My Library on this device.');return}
      if(action==='remove'&&view.task==='My Library'){
        const hits=view.hits.filter(t=>t.slug!==item.slug);
        if(!hits.length){leaveLibrary('Removed. My Library is empty. ');return}
        const remaining=view.compare?.find(index=>view.hits[index].slug!==item.slug);
        const active=remaining===undefined?Math.min(view.active,hits.length-1):hits.indexOf(view.hits[remaining]);
        update({hits,active,compare:null,previous:null,speaking:0,topic:'overview'});
        show('Removed. ');return;
      }
      if(items.length===2){say('Both tools are saved in this browser.');return}
      say(action==='save'?item.name+' is saved on this device.':item.name+' was removed from My Library.');return;
    }
    if(words==='show my library'||words==='show my saved tools'){
      if(view.task==='My Library'){show('You’re in My Library. ');return}
      void find(false,true);return;
    }
    if(words==='repeat' && view.stage===0){say(view.caption);return}
    const request=requestTurn(words,view.task,pending);
    pending=request.pending;
    if(!request.task && view.stage===0){say(request.prompt);return}
    const newTask=request.topic && request.task!==view.task;
    const compatibility=/^does it (work|support)\b/.test(words);
    const changingDevice=(request.device && !compatibility)||request.anyDevice;
    if(request.task && (request.free||request.paid||newTask||changingDevice)){
      const keepFree=!request.paid && (request.free || view.free);
      update({task:request.task,compare:null,previous:null,active:0});
      if(request.free||request.paid||changingDevice||view.stage>0){void find(keepFree);return}
      ask();return;
    }
    if(view.task==='My Library' && (request.free||request.paid)){say('Say start over to search the full catalog.');return}
    if(view.stage===1){say(view.caption);return}
    if(words==='repeat'){show();return}
    if(words==='give me an example'||words==='show me an example'||words==='how do i get started'){
      const sample=practiceFor(view.task);
      const example=sample?sample+' Say repeat or go back.':'For a practice task, start a search first. Say go back or start over.';
      update({example});
      say(example);return;
    }
    if(/^(save|remove) /.test(words)){changeLibrary(words);return}
    const compareCost=['compare prices','compare costs','how much do they cost'].includes(words);
    if((compareCost||words==='compare privacy')&&!view.compare){
      if(view.hits.length<2){update({topic:words==='compare privacy'?'privacy':'pricing'});show('I found only one match. ');return}
      update({compare:view.previous===null?[0,1]:[view.previous,view.active]});
    }
    if(/account|sign up|credit card|payment card/.test(words)){
      update({topic:words.includes('card')?'payment':'account'});
      show();return;
    }
    if(/privacy|train on my data|delete my data/.test(words)){
      update({topic:words.includes('privacy')?'privacy':words.includes('delete')?'deletion':'training'});
      show();return;
    }
    if(compatibility){
      // A compatibility question is about the current books, not a new search.
      const deviceQuestion=request.device??view.task.match(/ (iphone|android)$/)?.[1]??'phone';
      update({topic:'devices',deviceQuestion});
      show();return;
    }
    if(/cost|prices|limits/.test(words)){
      update({topic:words.includes('limits')?'limits':'pricing'});
      show();return;
    }
    if(view.compare && words==='third'){
      say('There are two tools here. Try saying, tell me more about the first one, or tell me more about the second one.');return;
    }
    // The offline model can hear a clipped “first” as “third”. Keep the
    // displayed result until the visitor supplies a distinct longer phrase.
    if(words==='third' && !skipToThird){
      say(view.hits.length>=3?'I’m not sure which tool you meant. Try saying, the first one, or skip to the third tool.':
        'I couldn’t tell which tool you meant. Try the first one.');return;
    }
    const pair=view.compare;
    if(pair && (words.includes('first')&&!words.startsWith('compare') || words.includes('second'))){
      const side=words.includes('second')?1:0;
      update({active:pair[side],previous:pair[1-side],compare:null,speaking:0,topic:'overview'});
      if(words==='first'||words==='second'){show();return}
    }
    update({topic:'overview'});
    if(words.startsWith('tell me more about the ')&&!pair){
      const index=words.includes('second')?1:0;
      if(!view.hits[index]){say('There is only one match. Say details or start over.');return}
      if(index!==view.active)update({previous:view.active,active:index});
    }
    if(words==='details'||words.startsWith('tell me more')){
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
    if(back && !view.compare && view.task==='My Library' && (words==='go back'||!view.active)){
      leaveLibrary();return;
    }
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
    const voices=synth?.getVoices?.()??[];
    if(!preferences.uri&&voices.length&&!preferredVoice(voices)){close(localVoiceRequired);return}
    if(preferences.uri&&!preferredVoice(voices,preferences.uri)){
      close('Your chosen voice is unavailable. Select another voice in Voice and pace.');
      return;
    }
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
      if(data.tooLong){say('I need a little help narrowing that down. What’s the main thing you’d like to do?');return}
      if(!data.length){handle('');return}
      worker!.postMessage({stage:view.confirm?3:view.stage,audio:data},[data.buffer]);
    };
    context.createMediaStreamSource(stream).connect(node);
    node.connect(context.destination);
    connect();
  }
  render(view);
  void setup().catch(failure);
  return close;
}
