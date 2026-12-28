import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('cookieConsent','declined');
    const w=window as any;
    w.spoken=[];w.released=0;w.requests=0;
    Object.defineProperty(window,'speechSynthesis',{value:{
      speak(line:any){w.spoken.push(line.text);setTimeout(()=>line.onend(),50)},cancel(){}
    }});
    w.SpeechSynthesisUtterance=class {constructor(public text:string){}};
    const track={stop(){w.released++}};
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{
      w.requests++;if(w.denied) throw Error();return {getTracks:()=>[track]};
    }}});
    w.AudioContext=class{
      audioWorklet={addModule:async()=>{}};
      resume(){} close(){return Promise.resolve()} createMediaStreamSource(){return {connect(){}}}
    };
    w.AudioWorkletNode=class{
      port={postMessage(){}};connect(){} disconnect(){}
    };
    w.NativeWorker=w.Worker;
    w.Worker=class{
      onmessage:any;
      constructor(){w.answer=(text:string)=>this.onmessage({data:{text}});setTimeout(()=>this.onmessage({data:{ready:true}}),10)}
      terminate(){}
    };
  });
});
test('spoken task, conversational follow-up, results, comparison, return and stop with one activation',async({page})=>{
  const tools=['Alpha','Bravo','Paid'].map((name,i)=>({slug:name,name,tagline:'Email writing',pricing_summary:i===2?'$10':'Free plan',has_free_tier:i!==2,last_verified_at:'2026-12-01'}));
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:tools}));
  await page.goto('/');
  await page.getByRole('button',{name:'Ask Grace'}).click();
  const panel=page.getByTestId('voice-panel');
  const answer=async(text:string)=>{
    await expect(panel.getByRole('status')).toHaveText('Listening…');
    await page.evaluate(t=>(window as any).answer(t),text);
  };
  await answer("i'm looking for an ai tool to help me write an email");
  await expect(panel.getByRole('status')).toHaveText('Listening…');
  await expect(panel.locator('.voice-prompt')).toHaveText('Would you like a free option, or are you open to paid tools too? You can also change your request.');
  await expect(page.getByRole('button',{name:'Hear Grace'})).toHaveCount(0);
  await expect(panel.locator('.voice-guide')).toHaveAttribute('data-turn','listen');
  expect(await page.evaluate(()=>(window as any).spoken)).toEqual(['What can I help you find today?','Would you like a free option, or are you open to paid tools too? You can also change your request.']);
  await answer('free tools only');
  await expect(panel.locator('h3')).toContainText('1 of 2');
  await expect(panel.locator('.next-volume')).toContainText('Bravo');
  await answer('next');
  await expect(panel.locator('h3')).toContainText('2 of 2');
  await expect(panel.locator('.next-volume')).toHaveCount(0);
  await answer('compare those two');
  await expect(panel.locator('li')).toHaveCount(2);
  await expect(panel).not.toContainText('Paid');
  await answer('go back');
  await expect(panel.locator('h3')).toContainText('2 of 2');
  await answer('stop');
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Hear Grace'})).toBeVisible();
  expect(await page.evaluate(()=>(window as any).released)).toBe(1);
});
test('silent search never requests audio and denial requires a voluntary switch',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  expect(await page.evaluate(()=>{const w=window as any;w.denied=true;return [w.requests,w.spoken.length]})).toEqual([0,0]);
  await page.getByRole('button',{name:'Ask Grace'}).click();
  await expect(page.getByText(/Voice is unavailable/)).toBeVisible();
  await expect(page.locator('#home-search')).toBeHidden();
  await page.getByRole('button',{name:'Type instead'}).click();
  await expect(page.locator('#home-search')).toBeVisible();
});
test('leaving the page releases the microphone and ignores late answers',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Ask Grace'}).click();
  await expect(page.getByTestId('voice-panel').getByRole('status')).toHaveText('Listening…');
  await page.evaluate(()=>{
    window.dispatchEvent(new Event('pagehide'));
    (window as any).answer('write an email');
  });
  await expect(page.getByTestId('voice-panel')).toHaveCount(0);
  expect(await page.evaluate(()=>(window as any).released)).toBe(1);
});
test('the real local speech model initializes in its worker',async({page})=>{
  await page.goto('/');
  expect(await page.evaluate(()=>new Promise<boolean>(resolve=>{
    const worker:Worker=new (window as any).NativeWorker('/grace-listener.js');
    worker.onmessage=e=>{worker.terminate();resolve(e.data.ready===true)};
    worker.onerror=()=>{worker.terminate();resolve(false)};
  }))).toBe(true);
});
test('spoken comparison tracks the last distinct pair and returns to the selected result',async({page})=>{
  const tools=['Alpha','Bravo','Charlie'].map(name=>({slug:name,name,tagline:'Meeting summaries',pricing_summary:'Free plan',has_free_tier:true,last_verified_at:'2026-12-01'}));
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:tools}));
  await page.goto('/');
  await page.getByRole('button',{name:'Ask Grace'}).click();
  const panel=page.getByTestId('voice-panel');
  async function answer(text:string){
    await expect(panel.getByRole('status')).toHaveText('Listening…');
    await page.evaluate(t=>(window as any).answer(t),text);
  }
  for(const phrase of ['summarize meeting notes','free tools only','next','next','repeat','compare those two'])await answer(phrase);
  await expect(panel.locator('li strong')).toHaveText(['Bravo','Charlie']);
  await expect(panel.locator('li[aria-current=true] strong')).toHaveText('Charlie');
  await answer('go back');
  await expect(panel.locator('li strong')).toHaveText('Charlie');
  await answer('compare the first two');
  await expect(panel.locator('li strong')).toHaveText(['Alpha','Bravo']);
  await answer('go back');
  await expect(panel.locator('li strong')).toHaveText('Charlie');
  await answer('compare those two');
  await expect(panel.locator('.voice-position')).toHaveText(['First','Second']);
  await answer('third');
  await expect(panel.locator('.voice-transcript')).toContainText('tell me more about the first one');
  await expect(panel.locator('li strong')).toHaveText(['Bravo','Charlie']);
  await answer('first');
  await expect(panel.locator('li strong')).toHaveText('Bravo');
  await answer('third');
  await expect(panel.locator('li strong')).toHaveText('Bravo');
  await expect(panel.locator('.voice-transcript')).toContainText('skip to the third tool');
  await answer('skip to the third tool');
  await expect(panel.locator('li strong')).toHaveText('Charlie');
  await answer('choose the first one');
  await expect(panel.locator('li strong')).toHaveText('Alpha');
  await answer('start over');
  await expect(panel.locator('li')).toHaveCount(0);
});

test('voice follow-ups preserve both tools and saving requires confirmation',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const tools=['Alpha','Bravo'].map((name,i)=>({name,slug:name.toLowerCase(),tagline:'Email writing',pricing_summary:'Free plan with five credits',has_free_tier:true,last_verified_at:'2026-12-01',platforms:i?['iOS']:['Web']}));
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:tools}));
  await page.goto('/');
  const panel=page.getByTestId('voice-panel');
  const answer=async(text:string)=>{
    await expect(panel.getByRole('status')).toHaveText('Listening…');
    await page.evaluate(t=>(window as any).answer(t),text);
  };
  const saved=()=>page.evaluate(()=>localStorage.getItem('grace-library-v1'));
  await page.getByRole('button',{name:'Ask Grace'}).click();
  for(const phrase of ['write an email','free tools only','next','compare those two','compare prices','does it work on my iphone'])await answer(phrase);
  await expect(panel.getByRole('status')).toHaveText('Listening…');
  const lines=await page.evaluate(()=>(window as any).spoken.join(' '));
  expect(lines).toContain('Alpha. I can’t confirm iPhone support');
  expect(lines).toContain('Bravo. The listing includes iPhone support');
  await expect(panel.locator('li')).toHaveCount(2);
  await expect(panel.locator('.voice-fact')).toHaveText(['I can’t confirm iPhone support. Listed for Web.','The listing includes iPhone support. Listed for iOS.']);
  await answer('what are the limits');
  await expect(panel.locator('.voice-fact')).toHaveText(['Free plan with five credits','Free plan with five credits']);
  const current=panel.locator('.archive-volume[aria-current=true]');
  await page.setViewportSize({width:320,height:568});
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  await expect(current).toBeInViewport();
  await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
  await page.setViewportSize({width:844,height:390});
  await expect(current).toBeInViewport();
  await answer('go back');
  await answer('save this tool');
  await expect(panel.getByRole('alert')).toContainText('Save Bravo');
  expect(await saved()).toBeNull();
  await answer('no');
  expect(await saved()).toBeNull();
  await answer('save this tool');
  await answer('yes');
  expect(await saved()).toBe('["bravo"]');
  await answer('stop');
  await page.reload();
  await page.getByRole('button',{name:'Ask Grace'}).click();
  await answer('show my library');
  await expect(panel.locator('li strong')).toHaveText('Bravo');
  await answer('remove this tool');
  expect(await saved()).toBe('["bravo"]');
  await answer('yes');
  expect(await saved()).toBeNull();
  await answer('stop');
});
test('silent library survives reload and can be emptied without audio',async({page})=>{
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:[{slug:'alpha',name:'Alpha',tagline:'Email writing',has_free_tier:true,pricing_summary:'Free plan',last_verified_at:'2026-12-01'}]}));
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  await page.getByText('Write an email',{exact:true}).click();
  await page.getByText('Free tools only',{exact:true}).click();
  await page.getByRole('button',{name:/Save to My Library/}).click();
  await page.reload();
  await page.getByText('My Library (1)',{exact:true}).click();
  await expect(page.getByRole('link',{name:'Alpha'})).toBeVisible();
  await page.getByRole('button',{name:'Remove Alpha'}).click();
  await expect(page.getByText('My Library (0)',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).spoken.length])).toEqual([0,0]);
});

test('empty free filter and missed replies recover without a tap or a blank card',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  const paid={name:'Post',slug:'post',tagline:'Email writing',pricing_summary:'$10',has_free_tier:false,last_verified_at:'2026-12-01'};
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:[paid]}));
  await page.goto('/');
  const panel=page.getByTestId('voice-panel');
  async function answer(text:string){
    await expect(panel.getByRole('status')).toHaveText('Listening…');
    await page.evaluate(t=>(window as any).answer(t),text);
  }
  await page.getByRole('button',{name:'Ask Grace'}).click();
  await answer('write an email');
  await answer('show all matches');
  await expect(panel.locator('.volume-title')).toHaveText('Post');
  await answer('free tools only');
  await expect(panel.getByRole('status')).toHaveText('Listening…');
  await expect(panel.locator('.archive-volume')).toHaveCount(0);
  await expect(panel.locator('.grace-options li')).toHaveCount(0);
  await answer('show all matches');
  await answer('save this tool');
  await answer('');
  await expect(panel.getByRole('alert')).toContainText('Say yes or no');
  await answer('no');
  expect(await page.evaluate(()=>localStorage.getItem('grace-library-v1'))).toBeNull();
  await answer('');
  await answer('');
  await expect(panel).toHaveCount(0);
  expect(await page.evaluate(()=>(window as any).released)).toBe(1);
  expect(errors).toEqual([]);
});

test('spoken price comparison opens directly and either position can be explored hands free',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const tools=['Alpha','Bravo','Charlie'].map((name,i)=>({slug:name,name,tagline:'Email writing',pricing_summary:'Free plan with '+(i+1)+' credits',has_free_tier:true,last_verified_at:'2026-12-01'}));
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:tools}));
  await page.goto('/');
  await page.getByRole('button',{name:'Ask Grace'}).click();
  const panel=page.getByTestId('voice-panel');
  async function say(text:string){
    await expect(panel.getByRole('status')).toHaveText('Listening…');
    await page.evaluate(t=>(window as any).answer(t),text);
  }
  for(const phrase of ['write an email','free tools only','next','next'])await say(phrase);
  await expect(panel.locator('.spoken-choices')).toContainText('Previous');
  await expect(panel.locator('.spoken-choices')).not.toContainText('Next');
  await say('compare prices');
  await expect(panel.locator('.voice-fact')).toHaveText(tools.slice(1).map(t=>t.pricing_summary));
  await expect(panel.getByRole('status')).toHaveText('Listening…');
  await expect(panel.locator('.volume-title').first()).toBeInViewport();
  await expect(panel.locator('.voice-fact').last()).toBeInViewport();
  await expect.poll(()=>panel.evaluate(room=>{
    const header=room.querySelector('.voice-guide')!.getBoundingClientRect();
    return room.querySelector('.volume-title')!.getBoundingClientRect().top>=header.bottom;
  })).toBe(true);
  await say('tell me more about the second one');
  await expect(panel.locator('.volume-title')).toHaveText('Charlie');
  await say('tell me more about the first one');
  await expect(panel.locator('.volume-title')).toHaveText('Alpha');
  await say('stop');
  await expect(panel).toHaveCount(0);
});

test('a complete task with a price preference skips the menu and allows a change of direction',async({page})=>{
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:['Email writing','Lesson planning'].map((tagline,i)=>({
    name:i?'Teacher':'Writer',slug:i?'teacher':'writer',tagline,has_free_tier:true,pricing_summary:'Free plan',last_verified_at:'2026-12-01'
  }))}));
  await page.goto('/');
  await page.getByRole('button',{name:'Ask Grace'}).click();
  const panel=page.getByTestId('voice-panel');
  for(const [phrase,name] of [['i need a free tool to write an email','Writer'],['plan a lesson','Teacher']]){
    await expect(panel.getByRole('status')).toHaveText('Listening…');
    await page.evaluate(t=>(window as any).answer(t),phrase);
    await expect(panel.locator('.volume-title')).toHaveText(name);
    await expect(panel.locator('.grace-options')).toHaveCount(0);
  }
});

test('spoken library returns to the same pair, active book, topic and free filter',async({page})=>{
  const tools=['Alpha','Bravo','Charlie'].map(name=>({slug:name.toLowerCase(),name,tagline:'Email writing',
    has_free_tier:true,pricing_summary:'Free plan',last_verified_at:'2026-12-01'}));
  await page.route('**/api/grace/catalog',route=>route.fulfill({json:tools}));
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('grace-library-v1','["alpha"]'));
  const room=page.getByTestId('voice-panel');
  const speak=async(...phrases:string[])=>{
    for(const phrase of phrases){
      await expect(room.getByRole('status')).toHaveText('Listening…');
      await page.evaluate(t=>(window as any).answer(t),phrase);
    }
  };
  await page.getByRole('button',{name:'Ask Grace'}).click();
  await speak('write an email','free tools only','next','next','compare prices','show my library');
  await expect(room.locator('.volume-title')).toHaveText('Alpha');
  await speak('go back');
  await expect(room.locator('.volume-title')).toHaveText(['Bravo','Charlie']);
  await expect(room.locator('.voice-fact')).toHaveText(['Free plan','Free plan']);
  await expect(room.locator('h3')).toContainText('Free tools only');
  await speak('go back');
  await expect(room.locator('.volume-title')).toHaveText('Charlie');
  await speak('show my library','remove this tool','yes');
  await expect(room.locator('.volume-title')).toHaveText('Charlie');
  await speak('stop');
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).released])).toEqual([1,1]);
});

test('silent saved comparison keeps choices private and clears removed entries',async({page})=>{
  const tools=['Alpha','Bravo','Charlie'].map((name,i)=>({slug:'privatecase'+i,name,
    pricing_summary:i?'Free plan':null,has_free_tier:!!i,last_verified_at:'2026-12-01'}));
  const sent:string[]=[];
  page.on('request',r=>{if((r.url()+(r.postData()||'')).includes('privatecase'))sent.push(r.method())});
  await page.route('**/api/grace/catalog',route=>route.fulfill({json:tools}));
  await page.setViewportSize({width:320,height:568});
  await page.goto('/');
  await page.evaluate(()=>{
    document.documentElement.style.fontSize='200%';
    localStorage.setItem('grace-library-v1','["privatecase0","privatecase1","privatecase2"]');
    window.dispatchEvent(new Event('grace-library'));
  });
  await page.getByText('My Library (3)',{exact:true}).click();
  await page.getByLabel('Compare Bravo').check();
  await page.getByLabel('Compare Alpha').check();
  await expect(page.getByLabel('Compare Charlie')).toBeDisabled();
  await page.getByRole('button',{name:'Compare saved tools'}).click();
  const pair=page.getByRole('region',{name:'Saved comparison'});
  await expect(pair.locator('h4')).toHaveText(['Bravo','Alpha']);
  await expect(pair).toContainText('Pricing unverified');
  await expect(pair).toContainText('Free plan');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Close comparison'}).press('Enter');
  await expect(page.getByRole('button',{name:'Compare saved tools'})).toBeFocused();
  await page.getByRole('button',{name:'Compare saved tools'}).click();
  await page.getByRole('button',{name:'Remove Bravo'}).click();
  await expect(pair).toHaveCount(0);
  await expect(page.getByLabel('Compare Charlie')).toBeEnabled();
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).spoken.length,location.search])).toEqual([0,0,'']);
  expect(sent).toEqual([]);
});

test('budget before task survives a device refinement, no match and correction',async({page})=>{
  const tools=['iOS','Android','Web'].map((platform,i)=>({
    name:platform+' Writer',slug:'writer'+i,tagline:'Email writing',platforms:[platform],
    pricing_summary:i===1?'$9/month':'Free plan',has_free_tier:i!==1,last_verified_at:'2026-12-19'
  }));
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:tools}));
  await page.goto('/');
  const room=page.getByTestId('voice-panel');
  const say=async(phrase:string)=>{
    await expect(room.getByRole('status')).toHaveText('Listening…');
    await page.evaluate(t=>(window as any).answer(t),phrase);
  };
  await page.getByRole('button',{name:'Ask Grace'}).click();
  await say('something free');
  await expect(room.locator('.voice-prompt')).toContainText('free plan');
  await say('on my android');
  await say('write an email');
  await expect(room.locator('.voice-prompt')).toContainText(/free.*Android/);
  await expect(room.locator('.volume-title')).toHaveCount(0);
  await say('repeat');
  await expect(room.locator('.voice-prompt')).toContainText(/free.*Android/);
  await say('');
  await expect(room.locator('.voice-prompt')).toContainText(/free.*Android/);
  await say('on my iphone');
  await expect(room.locator('.volume-title')).toHaveText('iOS Writer');
  await expect(room.locator('h3')).toContainText('Free tools only');
  await say('start over');
  await say('write an email');
  await expect(room.locator('.voice-prompt')).toContainText('Would you like a free option');
  await say('paid is fine');
  await expect(room.locator('h3')).toContainText('1 of 3');
  await say('stop');
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).released])).toEqual([1,1]);
});

test('explicit price in silent search goes straight to results and can be changed',async({page})=>{
  const tools=['FreeWriter','PaidWriter','Other'].map((name,i)=>({
    name,slug:'writer'+i,tagline:'Email writing',platforms:[i===2?'Android':'iOS'],
    pricing_summary:i===1?'$9/month':'Free plan',has_free_tier:i!==1,last_verified_at:'2026-12-19'
  }));
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:tools}));
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  const input=page.locator('#home-search');
  for(const phrase of ['I need a free tool to write an email on my iPhone','write an email on my iPhone without paying']){
    await input.fill(phrase);
    await input.press('Enter');
    await expect(page.getByRole('heading',{name:'1 free match',exact:true})).toBeFocused();
    await expect(page.getByText('Do you need a free tool?')).toHaveCount(0);
    await expect(page.getByRole('button',{name:'Free tools only',pressed:true})).toBeVisible();
    await expect(page.locator('.archive-volume a[data-shelf-link]')).toHaveText(['FreeWriter']);
    await page.getByRole('button',{name:'Show all matches'}).click();
    await expect(page.locator('.archive-volume a[data-shelf-link]')).toHaveText(['FreeWriter','PaidWriter']);
    await expect(page.getByRole('button',{name:'Show all matches',pressed:true})).toBeVisible();
    await expect(input).toHaveValue(phrase);
  }
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).spoken.length,location.search])).toEqual([0,0,'']);
});

test('device before the task in the opt-in text rehearsal keeps the constraint',async({page})=>{
  test.skip(process.env.VERCEL_ENV!=='preview','Preview only');
  const tools=['Android','iOS'].map((name,i)=>({slug:'writer'+i,name,platforms:[name],tagline:'Email writing',
    pricing_summary:'Free plan',has_free_tier:true,last_verified_at:'2026-12-19'}));
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:tools}));
  await page.goto('/');
  await page.getByText('Preview a more natural conversation').click();
  await page.getByRole('button',{name:'Try the simulation'}).click();
  const input=page.getByLabel('Your words');
  await input.fill('It needs to work on my iPhone');
  await input.press('Enter');
  await input.fill('Help me write an email');
  await input.press('Enter');
  await expect(page.getByText(/I’d start with iOS/)).toBeVisible();
  await expect(page.getByText('Android',{exact:true})).toHaveCount(0);
  await input.fill('under $5');
  await input.press('Enter');
  await expect(page.getByText(/can’t verify that spending limit/)).toBeVisible();
  await expect(page.getByText('iOS',{exact:true})).toHaveCount(0);
  await input.fill('free please');
  await input.press('Enter');
  await expect(page.getByText(/I’d start with iOS/)).toBeVisible();
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).spoken.length])).toEqual([0,0]);
});

test('installed voice sample stays optional, local and consistent through a conversation',async({page})=>{
  await page.addInitScript(()=>{
    const w=window as any,s=w.speechSynthesis;
    const voice=(name:string,localService:boolean)=>({name,lang:'en-US',voiceURI:name,localService});
    s.getVoices=()=>[voice('Cloud',false),voice('Ava',true),voice('Samantha Enhanced',true)];
    w.lines=[];w.stops=0;
    s.speak=(line:any)=>{
      w.lines.push([line.text,line.voice?.name,line.rate]);
      if(w.requests)setTimeout(()=>line.onend(),40);
    };
    s.cancel=()=>w.stops++;
  });
  await page.goto('/');
  await page.getByText('Voice and pace',{exact:true}).click({timeout:3500});
  const select=page.getByRole('combobox',{name:'Installed voice',exact:true});
  await expect(select.locator('option')).toHaveCount(3);
  await expect(select).not.toContainText('Cloud');
  await select.selectOption({label:'Samantha Enhanced (en-US)'});
  await page.getByRole('combobox',{name:'Speaking pace',exact:true}).selectOption('0.82');
  await page.getByRole('button',{name:'Hear sample'}).click();
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).lines.length])).toEqual([0,1]);
  await page.getByRole('button',{name:'Type instead'}).click();
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).stops])).toEqual([0,1]);
  await page.getByRole('button',{name:'Ask Grace'}).click();
  const panel=page.getByTestId('voice-panel');
  await expect(panel.getByRole('status')).toHaveText('Listening…');
  await page.evaluate(()=>(window as any).answer('write an email'));
  await expect(panel.getByRole('status')).toHaveText('Listening…');
  const lines=await page.evaluate(()=>(window as any).lines);
  expect(lines).toHaveLength(3);
  for(const line of lines)expect(line.slice(1)).toEqual(['Samantha Enhanced',0.82]);
  expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,location.href]))).not.toContain('Samantha');
  await page.evaluate(()=>(window as any).answer('stop'));
  await expect(panel).toHaveCount(0);
});

const privacyTools=['Alpha','Bravo'].map((name,i)=>({slug:i?'no-evidence':'fireflies-ai',name,
  tagline:'Meeting summary',pricing_summary:'Free plan',has_free_tier:true,last_verified_at:'2026-12-20'}));

test('privacy questions follow both books by voice without losing the pair',async({page})=>{
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:privacyTools}));
  await page.goto('/');
  const panel=page.getByTestId('voice-panel');
  const say=async(phrase:string)=>{
    await expect(panel.getByRole('status')).toHaveText('Listening…');
    await page.evaluate(t=>(window as any).answer(t),phrase);
    await expect(panel.getByRole('status')).toHaveText('Listening…');
  };
  await page.getByRole('button',{name:'Ask Grace'}).click();
  await say('i need a free tool to summarize a meeting');
  await say('next');
  await say('compare privacy');
  await expect(panel.locator('.voice-fact')).toHaveText([/vendors do not retain/,/can’t confirm/]);
  await say('do they train on my data');
  await expect(panel.locator('.voice-fact')).toHaveText([/does not train/,/can’t confirm/]);
  await say('can i delete my data');
  await expect(panel.locator('.voice-fact')).toHaveText([/delete meeting data/,/can’t confirm/]);
  for(const fact of await panel.locator('.voice-fact').allTextContents()){
    expect(await page.evaluate(()=>(window as any).spoken.join(' '))).toContain(fact);
  }
  await say('second');
  await expect(panel.locator('.volume-title')).toHaveText('Bravo');
  await say('what about privacy');
  await expect(panel.locator('.voice-fact')).toContainText('can’t confirm');
  await page.evaluate(()=>(window as any).answer('stop'));
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).released])).toEqual([1,1]);
});

test('saved privacy checklists stay in the silent comparison',async({page})=>{
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:privacyTools}));
  await page.addInitScript(()=>localStorage.setItem('grace-library-v1','["fireflies-ai","no-evidence"]'));
  await page.setViewportSize({width:320,height:640});
  await page.goto('/');
  await page.getByText('My Library (2)',{exact:true}).click();
  for(const name of ['Alpha','Bravo'])await page.getByLabel('Compare '+name).check();
  await page.getByRole('button',{name:'Compare saved tools'}).click();
  const region=page.getByRole('region',{name:'Saved comparison'});
  const checks=region.locator('summary');
  await expect(checks).toHaveCount(2);
  for(const check of await checks.all())await check.press('Enter');
  await expect(region.locator('article').first()).toContainText('does not train');
  await expect(region.locator('article').last().locator('dd')).toHaveText(Array(5).fill('Unconfirmed'));
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).spoken.length,document.documentElement.scrollWidth])).toEqual([0,0,320]);
});

test('phone follow-up uses the stated device and questions never change the pair',async({page})=>{
  const tools=['Writer','Draft'].map((name,i)=>({name,slug:'tool'+i,tagline:'Email writing',platforms:i?['Android','iPadOS']:['Android'],has_free_tier:true,pricing_summary:'Free plan',last_verified_at:'2026-12-20'}));
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:tools}));
  await page.goto('/');
  await page.getByRole('button',{name:'Ask Grace'}).click();
  const panel=page.getByTestId('voice-panel');
  const say=async(text:string)=>{
    await expect(panel.getByRole('status')).toHaveText('Listening…');
    await page.evaluate(t=>(window as any).answer(t),text);
    await expect(panel.getByRole('status')).toHaveText('Listening…');
  };
  await say('on my android');
  await say('write an email');
  await say('compare');
  const original=await panel.locator('.volume-title').allTextContents();
  expect(original).toEqual(['Writer','Draft']);
  await say('does it work on my phone');
  const facts=panel.locator('.voice-fact');
  await expect(facts).toHaveText([/includes Android support/,/includes Android support/]);
  await say('does it work on my ipad');
  await expect(facts).toHaveText([/can’t confirm iPad support/,/includes iPad support/]);
  await say('does it work on my iphone');
  await expect(facts).toHaveText([/can’t confirm iPhone support/,/can’t confirm iPhone support/]);
  await say('does it support iphone');
  await expect(facts).toHaveText([/can’t confirm iPhone support/,/can’t confirm iPhone support/]);
  await say('does it support ipad');
  await expect(facts).toHaveText([/can’t confirm iPad support/,/includes iPad support/]);
  await say('does it work on my android');
  await expect(facts).toHaveText([/includes Android support/,/includes Android support/]);
  for(const fact of await facts.allTextContents())expect(await page.evaluate(()=>(window as any).spoken.join(' '))).toContain(fact);
  await expect(panel.locator('.volume-title')).toHaveText(original);
});

test('losing a chosen voice never opens the microphone or silently switches voices',async({page})=>{
  await page.addInitScript(()=>{
    const w=window as any;
    w.speechSynthesis.getVoices=()=>[{name:'Ava',lang:'en-US',voiceURI:'local',localService:!w.lost}];
  });
  await page.goto('/');
  await page.getByText('Voice and pace',{exact:true}).click();
  await page.getByRole('combobox',{name:'Installed voice'}).selectOption('local');
  await page.evaluate(()=>(window as any).lost=true);
  await page.getByRole('button',{name:'Ask Grace'}).click();
  await expect(page.getByText(/chosen voice is unavailable/)).toBeVisible();
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).spoken.length])).toEqual([0,0]);
});

test('client reply with a budget and device stays equivalent in voice and silent browsing',async({page})=>{
  const tools=['iOS','Android','iOS'].map((platform,i)=>({name:['Mobile','Other','Paid'][i],
    slug:'writer'+i,tagline:'Email writing',platforms:[platform],has_free_tier:i!==2,
    pricing_summary:i===2?'$10/month':'Free plan',last_verified_at:'2026-12-20'}));
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:tools}));
  await page.setViewportSize({width:320,height:680});
  await page.goto('/');
  const phrase='I need to reply to a client on my iPhone and it needs to be free';
  await page.getByRole('button',{name:'Type instead'}).click();
  const input=page.locator('#home-search');
  await input.fill(phrase);
  await input.press('Enter');
  await expect(page.locator('.archive-volume a[data-shelf-link]')).toHaveText(['Mobile']);
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).spoken.length])).toEqual([0,0]);
  await page.getByRole('button',{name:'Ask Grace'}).click();
  const panel=page.getByTestId('voice-panel');
  await expect(panel.getByRole('status')).toHaveText('Listening…');
  await page.evaluate(t=>(window as any).answer(t),phrase.toLowerCase());
  await expect(panel.locator('.volume-title')).toHaveText('Mobile');
  await expect(panel.locator('h3')).toContainText('Free tools only');
  await expect(panel.getByRole('status')).toHaveText('Listening…');
  const lines=await page.evaluate(()=>(window as any).spoken);
  expect(lines).toHaveLength(2);
  expect(lines[1]).toContain('iPhone');
  await page.evaluate(()=>(window as any).answer('include paid'));
  await expect(panel.locator('h3')).toContainText('1 of 2');
  for(const phrase of ['how much do they cost','compare costs']){
    await expect(panel.getByRole('status')).toHaveText('Listening…');
    await page.evaluate(t=>(window as any).answer(t),phrase);
    await expect(panel.locator('.voice-fact')).toHaveText(['Free plan','$10/month']);
    await expect(panel.getByRole('status')).toHaveText('Listening…');
    expect(await page.evaluate(()=>(window as any).spoken.slice(-1)[0])).toContain('$10/month');
  }
  await page.evaluate(()=>(window as any).answer('end conversation'));
  await expect(panel).toHaveCount(0);
});

test('spoken pair actions preserve the displayed order and require a fresh confirmation',async({page})=>{
  const tools=['Alpha','Bravo','Charlie'].map(name=>({name,slug:name.toLowerCase(),
    tagline:'Email writing',has_free_tier:true,pricing_summary:'Free plan',last_verified_at:'2026-12-20'}));
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:tools}));
  await page.setViewportSize({width:320,height:568});
  await page.goto('/');
  const room=page.getByTestId('voice-panel');
  const saved=()=>page.evaluate(()=>localStorage.getItem('grace-library-v1'));
  async function say(...phrases:string[]){
    for(const s of phrases){
      await expect(room.getByRole('status')).toHaveText('Listening…');
      await page.evaluate(t=>(window as any).answer(t),s);
    }
  }
  await page.getByRole('button',{name:'Ask Grace'}).click();
  await say('write an email','free tools only','next','next','compare costs');
  const pair=room.locator('.volume-title');
  await expect(pair).toHaveText(['Bravo','Charlie']);
  await say('save this tool','the first one');
  const prompt=room.getByRole('alert');
  await expect(prompt).toContainText('Save Bravo in this browser?');
  await expect(prompt).toBeInViewport();
  await say('no','save the first one');
  await expect(prompt).toContainText('Save Bravo in this browser?');
  await say('no','save both','repeat');
  await expect(prompt).toContainText('Save Bravo and Charlie');
  expect(await saved()).toBeNull();
  await say('yes');
  expect(await saved()).toBe('["bravo","charlie"]');
  await expect(pair).toHaveText(['Bravo','Charlie']);
  await expect(room.locator('.voice-fact')).toHaveText(['Free plan','Free plan']);
  await say('show my library','compare','remove the second one','yes');
  await expect(pair).toHaveText('Bravo');
  expect(await saved()).toBe('["bravo"]');
  await say('go back');
  await expect(pair).toHaveText(['Bravo','Charlie']);
  await say('save the second one');
  await expect(prompt).toContainText('Save Charlie in this browser?');
  await say('end conversation');
  await expect(room).toHaveCount(0);
  expect(await saved()).toBe('["bravo"]');
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).released])).toEqual([1,1]);
});

test('silent comparison saves in order, handles blocked storage and supports keyboard removal',async({page})=>{
  await page.setViewportSize({width:320,height:640});
  await page.goto('/compare?tools=grammarly,jasper-ai');
  const save=page.getByRole('button',{name:'Save both to My Library'});
  const saved=()=>page.evaluate(()=>localStorage.getItem('grace-library-v1'));
  await expect(save).toBeVisible();
  await page.evaluate(()=>{
    document.documentElement.style.fontSize='200%';
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k==='grace-library-v1'){Storage.prototype.setItem=original;throw Error('blocked')}
      return original.call(this,k,v);
    };
  });
  await save.press('Enter');
  expect(await saved()).toBeNull();
  await expect(page.getByText('Could not save these tools in this browser.')).toBeVisible();
  await save.press('Enter');
  expect(await saved()).toBe('["grammarly","jasper-ai"]');
  await expect(page.getByText('Both tools are in My Library.')).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:/Remove from My Library.*Grammarly/}).press('Enter');
  expect(await saved()).toBe('["jasper-ai"]');
  await expect(save).toBeEnabled();
  await save.press('Enter');
  expect(await saved()).toBe('["jasper-ai","grammarly"]');
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).spoken.length,document.documentElement.scrollWidth])).toEqual([0,0,320]);
});

const meetingShelf=['noota','tactiq','paid'].map((slug,i)=>({
  slug,name:['Noota','Tactiq','Paid'][i],tagline:'Meeting summaries',platforms:[i===2?'Android':'Web'],
  has_free_tier:i!==2,pricing_summary:i===2?'$12/month':'Free plan',last_verified_at:'2026-12-26'
}));
async function meetingConversation(page:import('@playwright/test').Page){
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:meetingShelf}));
  await page.setViewportSize({width:320,height:640});
  await page.goto('/');
  await page.getByRole('button',{name:'Ask Grace'}).click();
  const room=page.getByTestId('voice-panel');
  async function say(text:string){
    await expect(room.getByRole('status')).toHaveText('Listening…');
    await page.evaluate(t=>(window as any).answer(t),text);
    if(text!=='stop')await expect(room.getByRole('status')).toHaveText('Listening…');
  }
  return {room,say};
}
test('drop a device restriction by voice without dropping the free plan',async({page})=>{
  const {room,say}=await meetingConversation(page);
  await say('i need a free tool to summarize a meeting on my android');
  await expect(room.locator('.voice-prompt')).toContainText('any device');
  await say('any device');
  await expect(room.locator('h3')).toContainText('Free tools only · 1 of 2');
  await say('on my android');
  await expect(room.locator('.voice-prompt')).toContainText('free match for Android');
  await say('include paid');
  await expect(room.locator('.volume-title')).toHaveText('Paid');
  await say('any device');
  await expect(room.locator('h3')).toContainText('All matches · 1 of 3');
  await say('stop');
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).released])).toEqual([1,1]);
});
test('silent device restriction can be removed by keyboard and keeps budget',async({page})=>{
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:meetingShelf}));
  await page.setViewportSize({width:320,height:640});
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  const input=page.locator('#home-search');
  await input.fill('Summarize meeting notes on my Android for free');
  await input.press('Enter');
  await expect(page.getByRole('heading',{name:'0 free matches'})).toBeVisible();
  await page.getByRole('button',{name:'Remove Android filter'}).press('Enter');
  await expect(page.getByRole('heading',{name:'2 free matches'})).toBeFocused();
  await expect(input).toHaveValue('Summarize meeting notes for free');
  await expect(page.locator('.archive-volume [data-shelf-link]')).toHaveText(['Noota','Tactiq']);
  const facts=page.locator('.archive-volume').first();
  await facts.locator('summary').press('Enter');
  await expect(facts).toContainText('No card for the free plan.');
  await expect(facts.locator('time')).toHaveText('2026-12-23');
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).spoken.length,document.documentElement.scrollWidth])).toEqual([0,0,320]);
});
test('spoken checklist keeps the pair and distinguishes dated evidence from unknowns',async({page})=>{
  const {room,say}=await meetingConversation(page);
  await say('summarize meeting notes for free');
  await say('compare');
  await say('do i need an account');
  const facts=room.locator('.voice-fact');
  await expect(facts).toHaveText([/sign-up.*December 23, 2026/,/can’t confirm/]);
  await say('do i need a credit card');
  await expect(facts).toHaveText([/No card.*December 23/,/No credit card.*December 23/]);
  const spoken=await page.evaluate(()=>(window as any).spoken.slice(-2));
  for(const [i,fact] of (await facts.allTextContents()).entries())expect(spoken[i]).toContain(fact);
  await say('repeat');
  await expect(room.locator('.volume-title')).toHaveText(['Noota','Tactiq']);
  await say('the second one');
  await expect(room.locator('.volume-title')).toHaveText('Tactiq');
  await say('stop');
});
test('spoken repair keeps the task and changes only the corrected preference',async({page})=>{
  const {room,say}=await meetingConversation(page);
  await say('summarize meeting notes on my android actually it needs to be free');
  await expect(room.locator('.voice-prompt')).toContainText('free match for Android');
  await say('actually any device');
  await expect(room.locator('h3')).toContainText('Free tools only · 1 of 2');
  await say('stop');
});

test('a spoken example can repeat and return to the same price comparison',async({page})=>{
  const {room,say}=await meetingConversation(page);
  await say('summarize meeting notes for free');
  await say('compare costs');
  const titles=room.locator('.volume-title');
  const original=await titles.allTextContents();
  await say('give me an example');
  const example=room.getByTestId('voice-example');
  await expect(example).toContainText('12 chairs');
  await expect(example).toBeInViewport();
  const sample=await example.innerText();
  await say('repeat');
  expect(await page.evaluate(()=>(window as any).spoken.slice(-2))).toEqual([sample,sample]);
  await say('go back');
  await expect(example).toHaveCount(0);
  await expect(titles).toHaveText(original);
  await expect(room.locator('.voice-fact')).toHaveText(['Free plan','Free plan']);
  await say('stop');
});

test('silent example opens with Enter, keeps the query and never talks',async({page})=>{
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:meetingShelf}));
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  const input=page.locator('#home-search');
  await input.fill('Summarize meeting notes for free');
  await input.press('Enter');
  const sample=page.locator('details').filter({hasText:'Try a practice task'});
  await sample.locator('summary').press('Enter');
  await expect(sample.locator('p')).toContainText('12 chairs');
  await expect(input).toHaveValue('Summarize meeting notes for free');
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).spoken.length])).toEqual([0,0]);
});

test('denied activation keeps silent work only for an explicit return',async({page})=>{
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:meetingShelf}));
  await page.goto('/');
  const type=page.getByRole('button',{name:'Type instead'});
  await type.click();
  const input=page.locator('#home-search');
  const task='Summarize meeting notes for free';
  await input.fill(task);
  await input.press('Enter');
  await page.getByRole('checkbox',{name:'Compare Tactiq'}).check();
  await page.getByRole('checkbox',{name:'Compare Noota'}).check();
  await page.evaluate(()=>{(window as any).denied=true});
  await page.getByRole('button',{name:'Ask Grace'}).click();
  await expect(page.getByText(/Voice is unavailable/)).toBeVisible();
  await expect(input).toBeHidden();
  await type.press('Enter');
  await expect(input).toHaveValue(task);
  await expect(page.getByRole('heading',{name:'2 free matches'})).toBeFocused();
  await expect(page.getByRole('link',{name:'Compare selected tools'})).toHaveAttribute('href','/compare?tools=tactiq,noota');
  expect(await page.evaluate(()=>JSON.stringify([location.href,localStorage,sessionStorage]))).not.toContain(task);
  await page.getByRole('button',{name:'Close search'}).click();
  await type.click();
  await expect(input).toHaveValue('');
});

test('voluntary text switch carries the visible pair and budget without confirming a save',async({page})=>{
  const {room,say}=await meetingConversation(page);
  await say('summarize meeting notes for free');
  await say('compare costs');
  await say('save both');
  await expect(room.getByRole('alert')).toBeVisible();
  await page.getByRole('button',{name:'Type instead'}).press('Enter');
  await expect(room).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'2 free matches'})).toBeFocused();
  await expect(page.getByRole('link',{name:'Compare selected tools'})).toHaveAttribute('href','/compare?tools=noota,tactiq');
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).released,localStorage.getItem('grace-library-v1')])).toEqual([1,1,null]);
});

test('hands-free pace changes preserve the active comparison and never confirm a save',async({page})=>{
  await page.addInitScript(()=>{
    const w=window as any;
    w.rates=[];w.modes=[];
    w.speechSynthesis.speak=(line:any)=>{w.rates.push(line.rate);setTimeout(()=>line.onend(),30)};
    w.AudioWorkletNode=class{port={postMessage:(m:string)=>w.modes.push(m)};connect(){}disconnect(){}};
  });
  const {room,say}=await meetingConversation(page);
  await say('give me more time');
  expect(await page.evaluate(()=>(window as any).modes.at(-1))).toBe('explain-long');
  await say('summarize meeting notes for free');
  await say('compare costs');
  await say('speak more slowly');
  expect(await page.evaluate(()=>(window as any).rates.slice(-2))).toEqual([0.82,0.82]);
  await expect(room.locator('.voice-fact')).toHaveText(['Free plan','Free plan']);
  await say('normal speed');
  expect(await page.evaluate(()=>(window as any).rates.slice(-2))).toEqual([1,1]);
  await say('save both');
  await say('speak more slowly');
  await expect(room.getByRole('alert')).toContainText('Say yes or no');
  expect(await page.evaluate(()=>localStorage.getItem('grace-library-v1'))).toBeNull();
  await say('no');
  await say('stop');
});

test('network-only synthesis does not start a voice session',async({page})=>{
  await page.addInitScript(()=>{(window as any).speechSynthesis.getVoices=()=>[{name:'Cloud',localService:false,lang:'en-US'}]});
  await page.goto('/');
  await page.getByRole('button',{name:'Ask Grace'}).click();
  await expect(page.getByText(/installed English voice is needed/)).toBeVisible();
  expect(await page.evaluate(()=>[(window as any).requests,(window as any).spoken.length])).toEqual([0,0]);
});
