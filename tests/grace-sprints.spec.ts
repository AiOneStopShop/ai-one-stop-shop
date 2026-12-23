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
  const path=index.match(/href="(\/guides\/[a-z0-9-]+)"/i)?.[1];
  expect(path).toBeTruthy();
  const guide=await request.get(path!);
  expect(guide.status()).toBe(200);
  const html=await guide.text();
  expect(html).toContain('rel="canonical"');
  expect(html).toContain(path);
  expect(html).toContain('href="/tools/');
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
