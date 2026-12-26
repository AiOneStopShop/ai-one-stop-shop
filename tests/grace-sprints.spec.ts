import {test, expect} from '@playwright/test';
import {graceMatch} from '../lib/grace-match';
import {voiceFact} from '../lib/grace-voice';
import {planLabel} from '../lib/plan-evidence';

test('S1 | home offers separate voice and silent paths',async({request})=>{
  const r=await request.get('/');
  expect(r.status()).toBe(200);
  const html=await r.text();
  for(const label of ['Ask Grace','Type instead','Browse all tools'])expect(html).toContain(label);
  expect(r.headers()['permissions-policy']).toContain('microphone=(self)');
});
test('S2 | public catalog contains only public fields and stable IDs',async({request})=>{
  const r=await request.get('/api/grace/catalog');
  expect(r.status()).toBe(200);
  const rows=await r.json();
  expect(rows.length).toBeGreaterThan(1);
  expect(new Set(rows.map((t:{slug:string})=>t.slug)).size).toBe(rows.length);
  for(const tool of rows){
    expect(tool.slug).toBeTruthy();
    expect(Object.keys(tool).filter(k=>!['name','slug','tagline','pricing_summary','has_free_tier','platforms','features','last_verified_at'].includes(k))).toEqual([]);
  }
});
test('S3 | live catalog to constrained results to spoken pricing',async({request})=>{
  const rows=await (await request.get('/api/grace/catalog')).json();
  const {hits}=graceMatch(rows,'write an email',true);
  expect(hits.length).toBeGreaterThan(0);
  for(const tool of hits){
    expect(planLabel(tool)).toMatch(/^Free/);
    expect(voiceFact(tool,'pricing')).toBe(tool.pricing_summary);
  }
});
test('S4 | explore shelves and follow an actual listing',async({request})=>{
  for(const path of ['/categories','/guides','/tools']){
    const r=await request.get(path);
    expect(r.status()).toBe(200);
    const html=await r.text();
    expect(html).toContain('Explore the library');
    if(path==='/tools'){
      const link=html.match(/href="(\/tools\/[a-z0-9-]+)"/i)?.[1];
      expect(link).toBeTruthy();
      expect((await request.get(link!)).status()).toBe(200);
    }
  }
});
test('S5 | discover a guide from the index and verify its canonical',async({request})=>{
  const index=await (await request.get('/guides')).text();
  // Always exercise the email task and a real tool, regardless of index order.
  const path='/guides/write-an-email';
  expect(index).toContain('href="'+path+'"');
  const guide=await request.get(path);
  expect(guide.status()).toBe(200);
  const html=await guide.text();
  expect(html).toContain('rel="canonical"');
  expect(html).toContain(path);
  expect(html).toContain('href="/tools/grammarly"');
  expect((await request.get('/tools/grammarly')).status()).toBe(200);
});
test('S6 | return to entry after public trust pages and check microphone boundaries',async({request})=>{
  for(const path of ['/privacy','/disclosure','/how-we-rank','/']){
    const r=await request.get(path);
    expect(r.status()).toBe(200);
    expect(r.headers()['permissions-policy']).toContain(path==='/'?'microphone=(self)':'microphone=()');
  }
});
test('S4 browser | filtered list to tool and back restores context',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('cookieConsent','declined'));
  await page.goto('/tools?free=1');
  const link=page.locator('article h2 a').first();
  const title=await link.innerText();
  await link.click();
  await page.getByRole('button',{name:'Return to results'}).click();
  await expect(page).toHaveURL(/free=1/);
  await expect(page.locator('article h2 a').first()).toHaveText(title);
  await expect(page.locator('article h2 a').first()).toBeFocused();
});

test('S4 browser | silent results survive detail and comparison without storing a draft',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>localStorage.setItem('cookieConsent','declined'));
  const tools=['grammarly','jasper-ai','copy-ai','chatgpt-plus'].map((slug,i)=>({
    slug,name:'Writer '+i,tagline:'Email writing draftcanary',pricing_summary:'Free plan',
    has_free_tier:true,last_verified_at:'2026-12-01'
  }));
  await page.route('**/api/grace/catalog',route=>route.fulfill({json:tools}));
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).click();
  const input=page.locator('#home-search');
  await input.fill('email draftcanary');
  await input.press('Enter');
  await page.getByRole('button',{name:'Free tools only'}).click();
  await page.getByText('See all 4 matches').click();
  const cards=page.locator('#grace-ask .archive-volume');
  await cards.nth(3).getByRole('checkbox').check();
  const detail=cards.nth(3).locator('a').first();
  await detail.click();
  const back=page.getByRole('button',{name:'Return to results'});
  await back.click();
  await expect(detail).toBeFocused();
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(3).getByRole('checkbox')).toBeChecked();
  await cards.first().getByRole('checkbox').check();
  const compare=page.getByRole('link',{name:'Compare selected tools'});
  const href=await compare.getAttribute('href');
  await compare.click();
  await expect(page).toHaveURL(new URL(href!,page.url()).href);
  await back.click();
  await expect(compare).toBeFocused();
  await expect(input).toHaveValue('email draftcanary');
  await expect(page.getByText('4 free matches')).toBeVisible();
  expect(await page.evaluate(()=>JSON.stringify([history.state,sessionStorage,localStorage,location.href]))).not.toContain('draftcanary');
  await detail.click();
  await back.waitFor();
  await page.locator('header a[href="/"]').first().click();
  await expect(page.getByRole('button',{name:'Type instead'})).toBeVisible();
  await page.getByRole('button',{name:'Type instead'}).click();
  await expect(input).toHaveValue('');
  await page.getByRole('button',{name:'Close search'}).click();
  await page.getByRole('button',{name:'Type instead'}).click();
  await expect(input).toHaveValue('');
  await expect(cards).toHaveCount(0);
});


test('S5 | reading assistance shows eligible tools or a usable fallback without an empty list schema',async({request})=>{
  const index=await (await request.get('/guides')).text();
  expect(index).toContain('href="/guides/reading-help"');
  const guide=await request.get('/guides/reading-help');
  expect(guide.status()).toBe(200);
  const html=await guide.text();
  expect(html).toMatch(/rel="canonical" href="[^"]*\/guides\/reading-help"/);
  const catalog=await (await request.get('/api/grace/catalog')).json();
  const picks=['microsoft-immersive-reader','voice-dream-reader','speechify']
    .filter(slug=>catalog.some((row:{slug:string})=>row.slug===slug));
  if(picks.length){
    for(const slug of picks)expect(html).toContain('href="/tools/'+slug+'"');
    expect(html).not.toContain('data-testid="guide-no-picks"');
  }else{
    expect(html).toContain('data-testid="guide-no-picks"');
    expect(html).toContain('href="/tools"');
    expect(html).toContain('Return to Grace');
    expect(html).not.toContain('"@type":"ItemList"');
    expect((await request.get('/tools')).status()).toBe(200);
  }
});
