import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs';
const root='node_modules/pocketsphinx.js/';
const read=file=>readFileSync(root+file,'utf8');
const dest='public/grace-audio/';
mkdirSync(dest,{recursive:true});
// Replace dynamic Emscripten wrappers with closures. Never enable JS eval.
const engine=read('webapp/js/pocketsphinx.js')
  .replace(/return\(new Function\("body".*?\)\)\(body\)/,'return function(){"use strict";return body.apply(this,arguments)}')
  .replace('return(new Function("dynCall","rawFunction",body))(dynCall,rawFunction)','return function(...args){return dynCall(rawFunction,...args)}');
const bindings=engine.replace(/var argsList="";var argsListWired="";.*?return invokerFunction}/,`
  return function(...args) {
    if(args.length!==argCount-2) throwBindingError(humanName);
    const stack=needsDestructorStack?[]:null;
    const types=argTypes.slice(isClassMethodFunc?1:2);
    const values=isClassMethodFunc?[this,...args]:args;
    const wired=types.map((type,i)=>type.toWireType(stack,values[i]));
    const result=cppInvokerFunc(cppTargetFunc,...wired);
    if(stack)runDestructors(stack);
    else types.forEach((type,i)=>type.destructorFunction?.(wired[i]));
    if(returns)return argTypes[0].fromWireType(result);
  };
}`);
if(bindings.includes('new Function')||bindings.includes('new_(Function')||bindings===engine) throw Error('Review changed voice bindings');
writeFileSync(dest+'pocketsphinx.js',bindings);
copyFileSync(root+'webapp/js/pocketsphinx.wasm',dest+'pocketsphinx.wasm');
writeFileSync(dest+'licenses.txt',[read('README.md').split('# 9. License').pop(),read('pocketsphinx/LICENSE'),read('sphinxbase/LICENSE')].join('\n'));
const commands=['end conversation','stop','stop listening','edit request','start over','repeat'];
const pace=['give me more time','speak more slowly','slow down','normal speed','normal pauses'];
const tasks=['reply to a client','respond to a customer','recap a call','write an email','write email','writing an email','draft an email','plan a lesson','lesson planning','make a picture','create an image','read aloud','read a page aloud','summarize meeting notes','summarize my meeting notes','summarize a meeting','meeting summary'];
const prefixes=['','can you help me ',"i'm looking for something that can help me ",'i need a tool that can ','help me ','i want to ','i need to ','i need a tool to ','i need an ai tool to ','i am looking for an ai tool to help me ',"i'm looking for an ai tool to help me ","i'm looking for a tool to "];
const library=['show my library','show my saved tools'];
const pairActions=['remove the first one','remove the second one','save both','save both tools','save the first one','save the second one','the first one','the second one','skip to the third tool','choose the first one','choose the second one'];
const followUps=[...pairActions,'give me an example','show me an example','how do i get started','do i need an account','do i need to sign up','do i need a credit card','do i need a payment card','does it support iphone','does it support android','does it support ipad','what about privacy','compare privacy','do they train on my data','can i delete my data','how much does it cost','what does it cost','how much do they cost','compare costs','compare prices','what are the limits','does it work on my phone','does it work on my iphone','does it work on my android','does it work on my ipad','save this tool','save that one','remove this tool'];
const phrases=[[...prefixes.flatMap(p=>tasks.map(t=>p+t)),...library],['free','free only','free tools only','show all matches','all matches'],['first','second','third','next','next one','show me the next one','previous','go back','compare','compare those two','compare the first two','details','tell me more','tell me more about the first one','tell me more about the second one','show me something else','free tools only','show all matches',...library,...followUps],['yes','yes please','no','cancel']];
// Natural alternatives for the offline recognizer. Keep confirmations restricted.
const preferences=['any device','actually any device','actually it needs to be free','actually include paid','actually on my iphone','actually on my android','actually on my ipad','on my ipad','for free','it needs to be free','free please','i would prefer something free',"i don't want to pay",'something free','paid is fine','include paid','either is fine','on my iphone','it needs to work on my iphone','on my android'];
const requests=tasks.flatMap(task=>['i need a free tool to '+task,'help me '+task+' for free',task+' on my iphone','i want to '+task+' without paying']);
requests.push('i need help writing an email for work','i need help writing an email','i need something free to help me write an email','i need to write an email to a customer','i need to write a professional email','i want to write an email to a client','i need help with an email');
phrases[0].push(...requests,...preferences,'free','free tools only');
// A full request can be continued with a device, a budget, or both in either order.
// Share suffix paths in the worker instead of enumerating thousands of sentences.
const roots=[...prefixes.flatMap(p=>tasks.map(t=>p+t)),...requests];
const devices=['on my iphone','on my android','on my ipad','it needs to work on my iphone'];
const budgets=['for free','free tools only','it needs to be free',"i don't want to pay",'without paying','paid is fine'];
phrases[1].push(...preferences,...roots);
// Short controls use a small vocabulary. Use the larger grammar for full sentences.
phrases.push([...phrases[2],'any device','actually any device']);
phrases[2].push(...preferences,...roots);
phrases.push([...devices,...budgets].flatMap(filter=>[filter,'and '+filter,'actually '+filter]));
const dict=new Map(read('pocketsphinx/model/en-us/cmudict-en-us.dict').split('\n').map(line=>[line.split(' ')[0],line.slice(line.indexOf(' ')+1).trim()]));
dict.set('read','R IY D');
dict.set('ai','EY AY');
dict.set('iphone','AY F OW N');
const groups=phrases.map((g,i)=>[...new Set([...g,...commands,...(i===5?[]:pace)])]);
const words=[...new Set([...groups.flat(),...devices,...budgets,'and'].join(' ').split(' '))].map(w=>{
 if(!dict.get(w)) throw Error(w);
 return [w,dict.get(w)];
});
// The model dictionary has two pronunciations for “prices”.
words.push(['prices(2)',dict.get('prices(2)')]);
// Accept the rounded vowel in “stop” as well as the dictionary's AA.
words.push(['stop(2)','S T AO P']);
writeFileSync(dest+'commands.js','self.graceWords='+JSON.stringify({words,groups,roots,devices,budgets})+';');
