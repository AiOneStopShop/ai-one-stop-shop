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
test('spoken task, every price prompt, results, comparison, return and stop with one activation',async({page})=>{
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
  expect(await page.evaluate(()=>(window as any).spoken)).toEqual(['What can I help you find today?','Which would you like? You can say','Free tools only','Show all matches','Edit request','Start over']);
  await answer('free tools only');
  await expect(panel.locator('h3')).toContainText('1 of 2');
  await answer('next');
  await expect(panel.locator('h3')).toContainText('2 of 2');
  await answer('compare those two');
  await expect(panel.locator('li')).toHaveCount(2);
  await expect(panel).not.toContainText('Paid');
  await answer('go back');
  await expect(panel.locator('h3')).toContainText('2 of 2');
  await answer('stop');
  await expect(panel).toHaveCount(0);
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
  await answer('start over');
  await expect(panel.locator('li')).toHaveCount(0);
});
