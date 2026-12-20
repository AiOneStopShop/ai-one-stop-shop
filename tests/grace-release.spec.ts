import { expect, test } from '@playwright/test';
import { graceMatch } from '../lib/grace-match';
import { generateToolSchema } from '../lib/json-ld';
import type { Tool } from '../types/database';

const tools = [
  {slug:'a',name:'Letter',tagline:'Beginner email writing',has_free_tier:true,pricing_summary:'Free plan',last_verified_at:'2026-12-01'},
  {slug:'b',name:'Desk',tagline:'Email writing',has_free_tier:false},
  {slug:'c',name:'Reader',tagline:'Reading aloud with highlighting',has_free_tier:true,pricing_summary:'Free plan',last_verified_at:'2026-12-01'},
  {slug:'d',name:'Art',tagline:'Image generation',has_free_tier:false},
];
for (const [q,free,want] of [
  ['beginner email',false,'a'],['email',true,'a'],['free email',false,'a'],
  ['email',false,'ab'],['reading aloud',true,'c'],['highlighting',false,'c'],
  ['image generation',true,''],['image generation',false,'d'],['help',false,''],['help me',false,''],
  ['email under $5',false,''],['email highlighting',false,''],['xyzzy',true,''],
] as const) test('Grace constraints '+q+' free='+free,()=>{
  expect(graceMatch(tools,q,free).hits.map(t=>t.slug).sort().join('')).toBe(want);
});

for (const [model,summary,free,offer] of [
  ['free','Free',true,true],['freemium','Free plan',true,true],
  ['subscription','7 day free trial',true,false],['contact','Free consultation',true,false],
  ['subscription','$10 per month',false,false],['freemium','Free trial',true,false],
  ['freemium','',true,false],
] as const) test('pricing '+model+' '+summary,()=>{
  const tool = {platforms:[],source_url:'https://example.org/pricing',last_verified_at:'2026-12-01',
    pricing_summary:summary,pricing_model:model,has_free_tier:free} as unknown as Tool;
  expect(Boolean(generateToolSchema(tool,[]).offers)).toBe(offer);
  expect(generateToolSchema({...tool,last_verified_at:null},[]).offers).toBeUndefined();
});

for (const width of [320,390,768,1280]) test('browse and reset at '+width,async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.addInitScript(()=>localStorage.setItem('cookieConsent','declined'));
  await page.goto('/tools?free=1');
  const chip=page.getByRole('button',{name:'Remove Free plan'});
  await expect(chip).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await chip.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/tools$/);
  await expect(chip).toHaveCount(0);
});

test('Grace keeps filters through expansion and clears on restart',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('cookieConsent','declined'));
  await page.route('**/api/grace/catalog',route=>route.fulfill({json:Array.from({length:6},(_,i)=>({...tools[0],name:'Writer '+i,slug:'writer-'+i,has_free_tier:i!==5}))}));
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  await page.locator('#home-search').fill('email');
  await page.locator('#home-search').press('Enter');
  await page.getByText('Free tools only',{exact:true}).click();
  await expect(page.locator('#grace-ask li a[href^="/tools/"]')).toHaveCount(3);
  await page.getByText('See all 5 matches').click();
  await expect(page.locator('#grace-ask li a[href^="/tools/"]')).toHaveCount(5);
  await page.getByText('Start over',{exact:true}).click();
  await expect(page.locator('#home-search')).toHaveValue('');
  await expect(page.locator('#home-search')).toBeFocused();
});

test('unavailable catalog leaves independent browsing available',async({page})=>{
  await page.route('**/api/grace/catalog',route=>route.fulfill({status:503,json:[]}));
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  await page.getByText('Plan a lesson',{exact:true}).click();
  await page.getByText('Show all matches',{exact:true}).click();
  await expect(page.getByText(/catalog is unavailable/)).toBeVisible();
  await expect(page.locator('.grace a[href="/tools"]')).toBeVisible();
});

test('greeting restores the smiling poster on end and stays paused until requested', async ({page})=>{
  await page.goto('/');
  const video = page.locator('.grace video');
  await expect(video).toHaveAttribute('poster','/grace.webp');
  await expect(video).toHaveJSProperty('paused',true);
  await expect(video.locator('track[kind=captions]')).toHaveAttribute('src','/grace.vtt');
  await video.evaluate(v => {
    const player = v as HTMLVideoElement;
    const load = player.load.bind(player);
    player.load = () => { player.dataset.restored = 'yes'; load(); };
    player.dispatchEvent(new Event('pause'));
  });
  await expect(video).not.toHaveAttribute('data-restored','yes');
  await video.dispatchEvent('ended');
  await expect(video).toHaveAttribute('data-restored','yes');
  await expect(video).toHaveJSProperty('paused',true);
});

test('search rejects oversized suggestions and drops legacy logging requests',async({request})=>{
  const res=await request.get('/api/search/suggest?q='+'a'.repeat(101));
  expect(res.status()).toBe(400);
  expect(await res.json()).toEqual({q:'',total:0,suggestions:[]});
  expect((await request.post('/api/search/log',{data:{q:'sample'}})).status()).toBe(204);
});

test('denying speech leaves the keyboard usable',async({page})=>{
  await page.addInitScript(()=>{
    class DenySpeech {
      onerror?:()=>void;
      start(){ this.onerror?.(); }
      abort(){}
    }
    Object.defineProperty(window,'SpeechRecognition',{value:DenySpeech});
  });
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  await page.getByRole('button',{name:'Speak',exact:true}).click();
  await expect(page.getByText(/Microphone unavailable/)).toBeVisible();
  await page.locator('#home-search').fill('writing');
  await page.locator('#home-search').press('Enter');
  await expect(page.getByText('Do you need a free tool?')).toBeVisible();
});

test('readers precede voice synthesis and trial-only offers stay out of free matches',()=>{
  const items = [
    {...tools[0],name:'Audio',tagline:'Text-to-speech API'},
    {...tools[0],name:'Reader',tagline:'Read-aloud for documents'},
    {...tools[0],name:'Writer',pricing_summary:'Free trial for 7 days'},
  ];
  expect(graceMatch(items,'reading aloud',false).hits[0].name).toBe('Reader');
  expect(graceMatch(items,'email',true).hits).toEqual([]);
});

test('platform and assistive requests require explicit support',()=>{
  const items = [
    {...tools[0],platforms:['Android']},
    {...tools[1],platforms:['iOS']},
    {...tools[2],platforms:['iOS'],tagline:'Read-aloud with VoiceOver support'},
    {...tools[3],platforms:['iOS'],tagline:'Studio voiceovers'},
  ];
  expect(graceMatch(items,'Write an email on my iPhone.',true).hits).toEqual([]);
  expect(graceMatch(items,'email on iPhone',false).hits).toEqual([items[1]]);
  expect(graceMatch([{...items[0],name:'Voice',tagline:'Make a synthetic copy of your voice'}],'write an email',false).hits).toEqual([]);
  expect(graceMatch(items,'email on Android',true).hits).toEqual([items[0]]);
  expect(graceMatch(items,'reading aloud on my iPhone',true).hits).toEqual([items[2]]);
  expect(graceMatch(items,'Apple VoiceOver support',false).hits).toEqual([items[2]]);
  expect(graceMatch(items,'VoiceOver for Windows',false).hits).toEqual([]);
});

test('a slow request offers recovery and closing it prevents a stale timeout',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('cookieConsent','declined'));
  await page.clock.install();
  await page.route('**/api/grace/catalog',() => { /* Simulate an unreachable catalog. */ });
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  await page.getByText('Plan a lesson',{exact:true}).click();
  const free = page.getByText('Free tools only',{exact:true});
  await free.click();
  await expect(page.getByText('Finding tools…')).toBeVisible();
  await page.clock.fastForward(11000);
  await expect(page.getByText(/taking too long/)).toBeVisible();
  await free.click();
  await page.getByText('Start over',{exact:true}).click();
  await page.clock.fastForward(11000);
  await expect(page.getByText(/taking too long/)).toHaveCount(0);
  await expect(page.locator('#home-search')).toHaveValue('');
});

test('keyboard users can revise the task before making a budget choice',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  await page.locator('#home-search').fill('Read aloud on my iPhone');
  await page.locator('#home-search').press('Enter');
  await expect(page.getByText('Do you need a free tool?')).toBeFocused();
  await page.getByText('Edit request',{exact:true}).press('Enter');
  await expect(page.locator('#home-search')).toBeFocused();
  await expect(page.locator('#home-search')).toHaveValue('Read aloud on my iPhone');
  await expect(page.getByText('Do you need a free tool?')).toHaveCount(0);
});

for (const width of [320,390,1280]) test('library results fit and respect reduced motion at '+width,async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('cookieConsent','declined'));
  await page.route('**/api/grace/catalog',route=>route.fulfill({json:[tools[0]]}));
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  await page.locator('#home-search').fill('email');
  await page.locator('#home-search').press('Enter');
  await page.getByText('Free tools only',{exact:true}).click();
  const volume=page.locator('.archive-volume').first();
  await expect(volume).toBeVisible();
  await expect(volume).toHaveCSS('animation-name','none');
  const link=volume.getByRole('link',{name:'Letter'});
  await link.focus();
  await expect(link).toBeFocused();
  await expect(volume).toHaveCSS('transform','none');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await expect(volume).toHaveCSS('animation-name','archive-arrive');
});
