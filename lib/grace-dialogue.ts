// Prefer conversational English voices installed locally. Never request a remote voice.
export function preferredVoice(voices: SpeechSynthesisVoice[]) {
  const names = ['Ava','Allison','Samantha','Joanna','Serena','Karen','Moira'];
  const available = voices.filter(v => v.localService && /^en[-_]/i.test(v.lang));
  for (const name of names) {
    const matches = available.filter(v => v.name.toLowerCase().includes(name.toLowerCase()));
    const choice = matches.find(v=>/premium|enhanced|natural/i.test(v.name)) ?? matches[0];
    if(choice)return choice;
  }
  return available.find(v=>v.default) ?? available[0];
}

// Only pass supported task and filter fields into the catalog. No raw transcript storage.
export function interpretRequest(input:string, previous='') {
  const text=input.toLowerCase().replace(/[’]/g,"'").split(/\b(?:actually|instead of that|scratch that|i meant)\b/).pop()!.trim();
  const topic=/\be-?mails?|reply to a client|respond to a customer\b/.test(text)?'write an email':
    /\b(?:lesson|classroom activity|teaching plan)/.test(text)?'plan a lesson':
    /\b(?:meeting|call notes|recap a call)/.test(text)?'summarize meeting notes':
    /\b(read.*aloud|listen to a page)\b/.test(text)?'read aloud':
    /\b(picture|image|illustration)\b/.test(text)?'create an image':'';
  const device=text.match(/\b(iphone|ipad|android|windows|mac)\b/)?.[0];
  const paid=/\b(all matches|either is fine|paid is fine|include paid|doesn.t have to be free|not free)\b/.test(text);
  const free=!paid && /\b(free|no cost|no budget|can't pay|can't spend anything|without paying|don.t want to pay|zero cost)\b/.test(text);
  const prior=previous==='My Library'?'':previous;
  const priorDevice=prior.match(/ (iphone|ipad|android|windows|mac)$/)?.[0]??'';
  const base=topic?topic+priorDevice:prior;
  const task=device&&base?base.replace(/\s+(iphone|ipad|android|windows|mac)$/,'')+' '+device:base;
  return {task,topic,device,free,paid};
}
