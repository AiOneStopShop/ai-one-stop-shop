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
  await expect(panel.locator('li strong')).toHaveText(['Bravo','Charlie']);
  await answer('first');
  await expect(panel.locator('li strong')).toHaveText('Bravo');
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
