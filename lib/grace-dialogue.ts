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
  const text=input.toLowerCase().replace(/[’]/g,"'");
  const topic=/\be-?mails?\b/.test(text)?'write an email':
    /\blesson/.test(text)?'plan a lesson':
    /\bmeeting/.test(text)?'summarize meeting notes':
    /\b(read.*aloud|listen to a page)\b/.test(text)?'read aloud':
    /\b(picture|image)\b/.test(text)?'create an image':'';
  const device=text.match(/\b(iphone|ipad|android|windows|mac)\b/)?.[0];
  const paid=/\b(all matches|either is fine|paid is fine|include paid|doesn.t have to be free|not free)\b/.test(text);
  const free=!paid && /\b(free|no cost|without paying|don.t want to pay|zero cost)\b/.test(text);
  const base=topic || (previous==='My Library'?'':previous);
  const task=device&&base?base.replace(/\s+(iphone|ipad|android|windows|mac)$/,'')+' '+device:base;
  return {task,topic,device,free,paid};
}
