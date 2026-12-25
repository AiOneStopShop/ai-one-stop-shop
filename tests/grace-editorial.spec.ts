import {test,expect} from '@playwright/test';
import {graceMatch} from '../lib/grace-match';
import {planLabel} from '../lib/plan-evidence';
import {toolCheck} from '../lib/tool-checks';
import {voiceFact} from '../lib/grace-voice';
import {GUIDES} from '../lib/guides';

const row={slug:'mailmaestro',name:'MailMaestro',tagline:'Email writer',has_free_tier:true,pricing_summary:'Free plan',last_verified_at:'2026-12-01',platforms:['Web']};
const pool=[{...row,slug:'brevo',name:'Brevo',tagline:'Email marketing and writing'},row,
  {...row,slug:'lavender',name:'Lavender'},{...row,slug:'grammarly',name:'Grammarly',tagline:'Writing assistant',platforms:['iOS']}];
test('a full request matches the short one and keeps hard constraints',()=>{
  for(const phrase of ["I'm looking for an AI tool to help me write an email",'I’m looking for an AI tool to help me write an email','I am looking for an AI tool to help me write an email']){
    expect(graceMatch(pool,phrase,true).hits).toEqual(graceMatch(pool,'write an email',true).hits);
    expect(graceMatch(pool,phrase+' on my iPhone',true).hits.map(t=>t.slug)).toEqual(['grammarly']);
    expect(graceMatch(pool,phrase+' under $5',true).hits).toHaveLength(0);
  }
});
test('service ending is shown on the record and excluded from both recommendation modes',()=>{
  expect(planLabel(pool[2])).toBe('Service ending');
  expect(toolCheck('lavender')?.ending).toBe('2026-12-31');
  for(const free of [true,false]){
    const result=graceMatch(pool,'write an email',free).hits.map(t=>t.slug);
    expect(result).not.toContain('lavender');
    expect(result).toContain('mailmaestro');
    expect(result.at(-1)).toBe('brevo');
  }
});
test('spoken limits match sourced facts and unknown IDs stay unverified',()=>{
  expect(voiceFact(row,'limits')).toContain('three AI email requests');
  expect(toolCheck('tactiq')?.deletion).toContain('30 days');
  expect(toolCheck('fireflies-ai')?.training).toContain('meeting data');
  expect(toolCheck('constructor')).toBeUndefined();
});
for(const guide of GUIDES.filter(g=>g.comparePair)){
  test('guide journey '+guide.slug,async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(()=>localStorage.setItem('cookieConsent','declined'));
    await page.goto('/guides');
    await page.locator('main a[href="/guides/'+guide.slug+'"]').first().click();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',new RegExp('/guides/'+guide.slug+'$'));
    await expect(page.getByText(guide.problem[1],{exact:true})).toBeVisible();
    await expect(page.getByText(/Source check by ChatGPT/)).toContainText('December 23, 2026');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
}
test('unverified checklists explicitly disclose missing answers',async({page})=>{
  await page.goto('/tools/grammarly');
  const details=page.locator('details').filter({hasText:'Account and privacy checklist'});
  await details.locator('summary').click();
  await expect(details.locator('dd')).toHaveCount(5);
  await expect(details.locator('dd').first()).toHaveText('Unconfirmed');
});

test('dated free reviews yield to newer catalog evidence without backdating other tools',async()=>{
  const {reviewedPlan,confirmedFree}=await import('../lib/plan-evidence');
  for(const slug of ['duck-ai','gemini-notebook','microsoft-copilot','hubspot-campaign-assistant']){
    const item={...row,slug,pricing_summary:'Check price',has_free_tier:false};
    const plan=reviewedPlan(item);
    expect(confirmedFree(plan)).toBe(true);
    expect(plan.last_verified_at).toContain('2026-12-23');
    const newer={...item,last_verified_at:'2026-12-24',pricing_summary:'Paid only'};
    expect(reviewedPlan(newer)).toEqual(newer);
  }
  expect(reviewedPlan({...row,slug:'gamma'}).last_verified_at).toContain('2026-12-19');
  expect(GUIDES.find(g=>g.slug==='free-ai-tools')?.picks.map(t=>t.slug)).not.toContain('huggingchat');
});

test('mobile email recommendations use dated platform evidence without changing price dates',async({page,request})=>{
  const {reviewedPlan}=await import('../lib/plan-evidence');
  const generic={...row,slug:'generic',platforms:['Mobile']};
  const specific={...generic,slug:'grammarly'};
  const reviewed=reviewedPlan(specific);
  expect(reviewed.platforms).toEqual(['iOS','iPadOS','Android']);
  expect(specific.platforms).toEqual(['Mobile']);
  expect(reviewed.last_verified_at).toBe(specific.last_verified_at);
  expect(reviewedPlan(generic)).toEqual(generic);
  expect(reviewedPlan({...specific,platforms:['Web']}).platforms).toEqual(['Web']);
  const tools=await (await request.get('/api/grace/catalog')).json();
  const item=tools.find((t:typeof row)=>t.slug==='grammarly');
  expect(voiceFact(item,'devices')).toContain('iPhone support');
  expect(voiceFact(item,'limits')).toContain('100');
  for(const device of ['iphone','ipad','android']){
    const {hits}=graceMatch([item,generic],'write an email '+device,true);
    expect(hits.map(tool=>tool.slug)).toEqual(['grammarly']);
  }
  await page.goto('/tools/grammarly');
  await expect(page.getByRole('link',{name:'Mobile instructions'})).toHaveAttribute('href',/24086943816845/);
  await page.locator('details').filter({hasText:'Account and privacy checklist'}).locator('summary').click();
  await expect(page.getByText(/Full Access/).first()).toBeVisible();
  await expect(page.getByRole('link',{name:'Provider data terms'})).toHaveAttribute('href',/115000730091/);
});
