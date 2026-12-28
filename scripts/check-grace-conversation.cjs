// Run against a local preview with the WebKit browser installed. No human microphone.
// Install mespeak@2.0.2 in a temporary directory, then set NODE_PATH to its node_modules.
// PLAYWRIGHT_BASE_URL=http://127.0.0.1:3100 node scripts/check-grace-conversation.cjs
const assert=require('node:assert/strict');
const {webkit,devices}=require('@playwright/test');
const speech=require('mespeak');
speech.loadConfig(require('mespeak/src/mespeak_config.json'));
speech.loadVoice(require('mespeak/voices/en/en-us.json'));
const base=new URL(process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:3100');
assert.equal(base.hostname,'127.0.0.1');
assert.equal(base.protocol,'http:');

function samples(phrase,gap=45000){
  const frames=[];
  for(const part of phrase.split('|')){
    if(frames.length)frames.push(...Array(gap).fill(0));
    const wave=Buffer.from(speech.speak(part,{rawdata:'buffer',speed:155}));
    const hz=wave.readUInt32LE(24);
    assert.equal(wave.readUInt16LE(22),1);
    assert.equal(wave.readUInt16LE(34),16);
    for(let i=0;i<(wave.length-44)/2;i+=hz/16000)frames.push(wave.readInt16LE(44+2*Math.floor(i)));
  }
  return Buffer.from(new Int16Array(frames).buffer).toString('base64');
}

async function exercise(browser){
  const page=await browser.newPage({...devices['iPhone 13'],reducedMotion:'reduce',serviceWorkers:'block'});
  await page.route('**/*',route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
  const practice=process.argv.includes('--practice');
  const tools=practice?['noota','tactiq','paid'].map((slug,i)=>({
    name:['Noota','Tactiq','Paid'][i],slug,tagline:'Meeting summaries',platforms:[i===2?'Android':'Web'],
    has_free_tier:i!==2,pricing_summary:i===2?'$10/month':'Free plan',last_verified_at:'2026-12-26'
  })):['Alpha','Bravo','Paid','Web'].map((name,i)=>({name,slug:name.toLowerCase(),
    tagline:'Email writing',platforms:[i===3?'Web':'iOS'],has_free_tier:i!==2,
    pricing_summary:i===2?'$10/month':'Free plan',last_verified_at:'2026-12-20'}));
  await page.route(base.origin+'/api/grace/catalog',route=>route.fulfill({json:tools}));
  await page.addInitScript(()=>{
    localStorage.setItem('cookieConsent','declined');
    window.requests=0;
    window.lines=[];window.rates=[];
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{
      window.requests++;
      window.sourceContext=new AudioContext();
      await window.sourceContext.resume();
      window.sourceBus=window.sourceContext.createMediaStreamDestination();
      return window.sourceBus.stream;
    }}});
    Object.defineProperty(window,'speechSynthesis',{value:{
      speak(line){window.rates.push(line.rate);window.lines.push(line.text);setTimeout(()=>line.onend(),50)},cancel(){}
    }});
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
  });
  await page.goto(base.href);
  const panel=page.getByTestId('voice-panel');
  const listen=()=>panel.getByRole('status').filter({hasText:'Listening…'}).waitFor({timeout:15000});
  const saved=()=>page.evaluate(()=>localStorage.getItem('grace-library-v1'));
  async function say(phrase,gap=45000){
    await listen();
    console.log('Input',phrase);
    const before=await page.evaluate(encoded=>{
      const pcm=new Int16Array(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer);
      const ctx=window.sourceContext;
      const buffer=ctx.createBuffer(1,pcm.length,16000);
      const channel=buffer.getChannelData(0);
      for(let i=0;i<pcm.length;i++)channel[i]=pcm[i]/32768;
      const clip=ctx.createBufferSource();
      clip.buffer=buffer;
      clip.connect(window.sourceBus);
      clip.start(ctx.currentTime+0.35);
      return window.lines.length;
    },samples(phrase,gap));
    if(phrase==='end conversation'||phrase==='stop'){
      await panel.waitFor({state:'detached',timeout:12000});
      return;
    }
    await page.waitForFunction(n=>window.lines.length>n,before,{timeout:30000});
    await listen();
    console.log('Response',await page.evaluate(n=>window.lines.slice(n),before));
  }
  await page.getByRole('button',{name:'Ask Grace'}).click();
  if(process.argv.includes('--thinking')){
    await say('give me more time');
    assert.match(await panel.locator('.voice-prompt').innerText({timeout:1500}),/six seconds/);
    await say("i don't want to pay|on my iPhone|i need help writing an email",80000);
    assert.match(await panel.locator('h3').innerText({timeout:1500}),/Free tools only.*1 of 2/);
    assert.match(await panel.innerText(),/write an email iphone/);
    await say('compare costs');
    await say('speak more slowly');
    assert.deepEqual(await page.evaluate(()=>window.rates.slice(-2)),[0.82,0.82]);
    assert.deepEqual(await panel.locator('.volume-title').allTextContents(),['Alpha','Bravo']);
    await say('stop');
    assert.deepEqual(await page.evaluate(()=>[window.requests,window.sourceBus.stream.getTracks()[0].readyState]),[1,'ended']);
    assert.equal(await saved(),null);
    console.log('Passed synthetic WebKit thinking journey. Speech output simulated.');
    return;
  }
  if(practice){
    await say('summarize meeting notes|on my android|actually it needs to be free');
    assert.match(await panel.locator('.voice-prompt').innerText({timeout:1500}),/free match for Android.*any device/);
    await say('any device');
    assert.match(await panel.locator('h3').innerText({timeout:1500}),/Free tools only.*1 of 2/);
    await say('compare');
    const titles=()=>panel.locator('.volume-title').allTextContents();
    assert.deepEqual(await titles(),['Noota','Tactiq']);
    await say('do i need a credit card');
    const facts=await panel.locator('.voice-fact').allTextContents();
    assert.match(facts[0],/No card/);
    assert.match(facts[1],/No credit card/);
    await say('give me an example');
    assert.match(await panel.getByTestId('voice-example').innerText({timeout:1500}),/12 chairs/);
    await say('go back');
    assert.deepEqual(await titles(),['Noota','Tactiq']);
    assert.deepEqual(await panel.locator('.voice-fact').allTextContents(),facts);
    assert.equal(await saved(),null);
    await say('stop');
    assert.deepEqual(await page.evaluate(()=>[window.requests,window.sourceBus.stream.getTracks()[0].readyState]),[1,'ended']);
    console.log('Passed synthetic WebKit practice journey. Speech output simulated.');
    return;
  }
  await say("i'm looking for an ai tool to help me write an email|on my iPhone|and it needs to be free");
  assert.match(await panel.locator('h3').innerText({timeout:1500}),/Free tools only.*1 of 2/);
  await say('how much do they cost');
  const titles=()=>panel.locator('.volume-title').allTextContents();
  assert.deepEqual(await titles(),['Alpha','Bravo']);
  assert.deepEqual(await panel.locator('.voice-fact').allTextContents(),['Free plan','Free plan']);
  await say('save both');
  assert.match(await panel.getByRole('alert').innerText({timeout:1500}),/Save Alpha and Bravo/);
  assert.equal(await saved(),null);
  await say('yes please');
  assert.deepEqual(JSON.parse(await saved()),['alpha','bravo']);
  assert.deepEqual(await titles(),['Alpha','Bravo']);
  await say('the first one');
  // A misheard third must leave the pair intact. Exercise a spoken repair.
  if((await titles()).length===2){
    assert.deepEqual(await titles(),['Alpha','Bravo']);
    assert.match(await panel.locator('.voice-transcript').innerText(),/two tools here/);
    await say('tell me more about the first one');
  }
  assert.deepEqual(await titles(),['Alpha']);
  await say('stop');
  assert.deepEqual(await page.evaluate(()=>[window.requests,window.sourceBus.stream.getTracks()[0].readyState]),[1,'ended']);
  console.log('Passed synthetic WebKit journey. Speech output simulated.');
}

(async()=>{
  const browser=await webkit.launch();
  try{await exercise(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
