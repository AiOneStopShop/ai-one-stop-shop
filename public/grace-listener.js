// Dedicated worker. Only accept audio from the active turn.
var Module = {
  locateFile: file => '/grace-audio/' + file,
  print() {}, printErr() {},
  onRuntimeInitialized: initialize
};
importScripts('/grace-audio/commands.js','/grace-audio/pocketsphinx.js');
// Pause-separated clauses get their own acoustic context. Never join commands,
// confirmations or unknown words to a request. Keep the full utterance as fallback.
function clauses(audio){
  const parts=[];
  let start=0,quiet=0;
  for(let i=0;i+320<=audio.length;i+=320){
    let power=0;
    for(let j=i;j<i+320;j++)power+=audio[j]*audio[j];
    if(power/320<10000){quiet+=320;continue}
    if(quiet>=16000 && i-quiet>start){
      parts.push(audio.subarray(start,i-quiet+4800));
      start=i-3200;
    }
    quiet=0;
  }
  parts.push(audio.subarray(start));
  return parts;
}
function initialize(){
  const M=Module;
  const config=new M.Config();
  const recognizer=new M.Recognizer(config);
  config.delete();
  const words=new M.VectorWords();
  for(const word of self.graceWords.words) words.push_back(word);
  function check(result){if(result!==M.ReturnType.SUCCESS) throw Error('Speech model unavailable')}
  check(recognizer.addWords(words));
  words.delete();
  const searches=self.graceWords.groups.map((group,stage)=>{
    const states=new Map([['',0]]);
    const transitions=new M.VectorTransitions();
    for(const phrase of group){
      let key='';
      for(const word of phrase.split(' ')){
        const from=states.get(key);
        key+=' '+word;
        if(!states.has(key)){
          states.set(key,states.size+1);
          transitions.push_back({from,to:states.get(key),word,logp:0});
        }
      }
      transitions.push_back({from:states.get(key),to:1,word:'',logp:0});
    }
    if(stage<3 && self.graceWords.roots){
      // Only requests can have trailing filters. Commands and confirmations stay isolated.
      function suffix(label,phrases,after=1){
        const start=states.size+1;
        states.set(label,start);
        const joined=states.size+1;
        states.set(label+' and',joined);
        transitions.push_back({from:start,to:joined,word:'and',logp:0});
        transitions.push_back({from:start,to:joined,word:'actually',logp:0});
        for(const phrase of phrases){
          let key=label;
          for(const word of phrase.split(' ')){
            const from=states.get(key);
            key+=' '+word;
            if(!states.has(key)){
              states.set(key,states.size+1);
              transitions.push_back({from,to:states.get(key),word,logp:0});
              if(from===start)transitions.push_back({from:joined,to:states.get(key),word,logp:0});
            }
          }
          transitions.push_back({from:states.get(key),to:1,word:'',logp:0});
          if(after!==1)transitions.push_back({from:states.get(key),to:after,word:'',logp:0});
        }
        return start;
      }
      const {devices,budgets,roots}=self.graceWords;
      const device=suffix('device',devices,suffix('lastBudget',budgets));
      const budget=suffix('budget',budgets,suffix('lastDevice',devices));
      for(const phrase of new Set(roots)){
        const from=states.get(' '+phrase);
        if(from)for(const to of [device,budget]) transitions.push_back({from,to,word:'',logp:0});
      }
    }
    const ids=new M.Integers();
    check(recognizer.addGrammar(ids,{start:0,end:1,numStates:states.size+1,transitions}));
    const id=ids.get(0);
    ids.delete(); transitions.delete();
    return id;
  });
  const samples=new M.AudioBuffer();
  for(let i=0;i<1024;i++) samples.push_back(0);
  self.onmessage=({data})=>{
    function decode(stage,input){
      check(recognizer.switchSearch(searches[stage]));
      check(recognizer.start());
      for(let start=0;start<input.length;start+=1024){
        for(let j=0;j<1024;j++) samples.set(j,input[start+j]||0);
        check(recognizer.process(samples));
      }
      check(recognizer.stop());
      return recognizer.getHyp().trim();
    }
    const {stage,audio}=data;
    const parts=stage===3?[]:clauses(audio);
    if(searches[5]!==undefined && (parts.length===2||parts.length===3)){
      const {roots,devices,budgets}=self.graceWords;
      const phrases=[];
      let hasTask=false;
      for(const part of parts){
        // A preference can come first. Once the job is known, narrow the
        // remaining clauses to filters only. Never concatenate two commands.
        const phrase=decode(hasTask?5:0,part).replace(/^and /,'');
        if(phrase==='end conversation'||phrase.startsWith('stop')){
          self.postMessage({text:'stop'});
          return;
        }
        const value=phrase.replace(/^actually /,'');
        if(!hasTask&&roots.includes(phrase))hasTask=true;
        else if(!devices.includes(value)&&!budgets.includes(value))break;
        phrases.push(phrase);
      }
      if(hasTask&&phrases.length===parts.length){
        self.postMessage({text:phrases.join(' ')});
        return;
      }
    }
    // Match the controls grammar only for a brief response. A long explanation
    // must never be forced through the short navigation vocabulary first.
    const shortControl=stage===2 && audio.length<16000*1.35 && searches[5]!==undefined;
    const control=shortControl?decode(4,audio):'';
    self.postMessage({text:control||decode(stage,audio)});
  };
  self.postMessage({ready:true});
}
