// Dedicated worker. Only accept audio from the active turn.
var Module = {
  locateFile: file => '/grace-audio/' + file,
  print() {}, printErr() {},
  onRuntimeInitialized: initialize
};
importScripts('/grace-audio/commands.js','/grace-audio/pocketsphinx.js');
function initialize(){
  const M=Module;
  const recognizer=new M.Recognizer(new M.Config());
  const words=new M.VectorWords();
  for(const word of self.graceWords.words) words.push_back(word);
  function check(result){if(result!==M.ReturnType.SUCCESS) throw Error('Speech model unavailable')}
  check(recognizer.addWords(words));
  const searches=self.graceWords.groups.map(group=>{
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
    const ids=new M.Integers();
    check(recognizer.addGrammar(ids,{start:0,end:1,numStates:states.size+1,transitions}));
    const id=ids.get(0);
    ids.delete(); transitions.delete();
    return id;
  });
  const samples=new M.AudioBuffer();
  for(let i=0;i<1024;i++) samples.push_back(0);
  self.onmessage=({data})=>{
    function decode(stage){
      check(recognizer.switchSearch(searches[stage]));
      check(recognizer.start());
      const input=data.audio;
      for(let start=0;start<input.length;start+=1024){
        for(let j=0;j<1024;j++) samples.set(j,input[start+j]||0);
        check(recognizer.process(samples));
      }
      check(recognizer.stop());
      return recognizer.getHyp().trim();
    }
    // Keep short controls in their original search. Retry requests on a separate grammar.
    const text=decode(data.stage);
    self.postMessage({text:!text&&data.stage===2?decode(4):text});
  };
  self.postMessage({ready:true});
}
