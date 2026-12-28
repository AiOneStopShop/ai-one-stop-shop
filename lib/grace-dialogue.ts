// Prefer conversational English voices installed locally. Never request a remote voice.
export type VoicePreferences={uri:string;rate:number;extraTime?:boolean};
export function localEnglish(voices:SpeechSynthesisVoice[]){
  return voices.filter(v=>v.localService && /^en[-_]/i.test(v.lang));
}
export function preferredVoice(voices: SpeechSynthesisVoice[],uri='') {
  const names = ['Ava','Allison','Samantha','Joanna','Serena','Karen','Moira'];
  const available=localEnglish(voices);
  if(uri)return available.find(v=>v.voiceURI===uri);
  // Prefer a higher-quality installed variant across the entire shortlist.
  for(const pool of [available.filter(v=>/premium|enhanced|natural/i.test(v.name)),available]){
    for(const name of names){
      const choice=pool.find(v=>v.name.toLowerCase().includes(name.toLowerCase()));
      if(choice)return choice;
    }
  }
  return available.find(v=>v.default) ?? available[0];
}

// Only pass supported task and filter fields into the catalog. No raw transcript storage.
function readClause(text:string) {
  const topic=/\be-?mails?|reply to a client|respond to a customer\b/.test(text)?'write an email':
    /\b(?:lesson|classroom activity|teaching plan)/.test(text)?'plan a lesson':
    /\b(?:meeting|call notes|recap a call)/.test(text)?'summarize meeting notes':
    /\b(read.*aloud|listen to a page)\b/.test(text)?'read aloud':
    /\b(picture|image|illustration)\b/.test(text)?'create an image':'';
  const device=text.match(/\b(iphone|ipad|android|windows|mac)\b/)?.[0];
  const paid=/\b(all matches|either is fine|paid is fine|include paid|doesn.t have to be free|not free)\b/.test(text);
  const free=!paid && /\b(free|no cost|no budget|can't pay|can't spend anything|without paying|don.t want to pay|zero cost)\b/.test(text);
  return {topic,device,free,paid,anyDevice:/\bany device\b/.test(text)};
}

// Corrections replace only the part the visitor changed. A budget correction
// must not erase the task or the device mentioned before the pause.
export function interpretRequest(input:string,previous=''){
  const prior=previous==='My Library'?'':previous;
  const platform=/ (iphone|ipad|android|windows|mac)$/;
  let topic='',device:string|undefined,anyDevice=false,free=false,paid=false;
  for(const part of input.toLowerCase().replace(/’/g,"'").split(/\b(?:actually|instead of that|scratch that|i meant)\b/)){
    const clause=readClause(part);
    if(clause.topic)topic=clause.topic;
    if(clause.device||clause.anyDevice){
      anyDevice=clause.anyDevice;
      device=anyDevice?undefined:clause.device;
    }
    if(clause.free||clause.paid){free=clause.free;paid=clause.paid}
  }
  const base=topic||prior.replace(platform,'');
  const filter=anyDevice?'':device||prior.match(platform)?.[1];
  const task=base&&filter?base+' '+filter:base;
  return {task,topic,device,anyDevice,free,paid};
}

// Only offer a one-click reset for a single, explicitly named platform.
// Preserve the visitor's other terms, including numeric spending limits.
export function removableDevice(input:string){
  const pattern=/\b(?:(?:on|for|using)\s+)?(?:my\s+)?(iphone|ios|ipad|ipados|android|windows|mac|macos)\b/gi;
  const matches=Array.from(input.matchAll(pattern));
  if(matches.length!==1)return;
  const query=input.replace(pattern,' ').replace(/\s+/g,' ').trim();
  const platform=matches[0][1].toLowerCase();
  const aliases:Record<string,string>={ios:'iOS',ipados:'iPadOS',macos:'macOS'};
  if(query)return {query,label:aliases[platform]||deviceLabel(platform)};
}

// Keep only recognized constraints while waiting for a task. Never store the wording.
export type PendingPreferences={device?:string,free?:boolean};
export function requestTurn(input:string,previous:string,pending:PendingPreferences){
  const request=interpretRequest(input,previous);
  const free=request.free?true:request.paid?false:pending.free;
  const device=request.anyDevice?undefined:request.device??pending.device;
  if(!request.task){
    const choices=[free===true?'a free plan':free===false?'free or paid tools':'',device?deviceLabel(device):''].filter(Boolean);
    return {...request,pending:{device,free},prompt:choices.length?
      'I’ll keep '+choices.join(' and ')+' in mind. What would you like to do?':'What would you like to get done?'};
  }
  const task=!request.device&&device?request.task+' '+device:request.task;
  return {...request,task,free:free===true,paid:free===false,device,pending:{},prompt:''};
}

export function deviceLabel(value:string){
  const names:Record<string,string>={iphone:'iPhone',ipad:'iPad',android:'Android',windows:'Windows',mac:'Mac'};
  return names[value]??value;
}

// Normalize conversational lead-ins and price preferences. Keep the rest of a typed search, including platform,
// accessibility, subject and numeric spending limits, for the full catalog matcher.
export function typedPreference(input:string){
  let free:boolean|undefined;
  const task=input
    .replace(/^(?:i['’]m looking for something that can(?: help me)?|i need a tool that can|can you help me)\s+/i,'')
    .replace(/\bi need help writing an email\b/gi,'write an email')
    .replace(/\b(?:reply to a client|respond to a customer)\b/gi,'write an email')
    .replace(/\brecap a call\b/gi,'summarize meeting notes')
    .replace(/\b(?:and\s+)?(?:(?:it needs to be |for )?free(?: tools? only| plan)?|doesn['’]t have to be free|paid is fine|include paid|without paying|i don['’]t want to pay|no cost|zero cost)\b/gi,phrase=>{
    free=!/paid|have to be free/i.test(phrase);
    return ' ';
  }).replace(/\s+/g,' ').trim();
  return {task,free};
}
