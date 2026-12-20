import {expect,test} from '@playwright/test';
import {guidePlan,confirmedFree,reviewedPlan,planCaution} from '../lib/plan-evidence';
import {graceMatch} from '../lib/grace-match';

const row={slug:'sample',name:'Sample',tagline:'Email writing',pricing_summary:'Free plan',last_verified_at:'2026-12-01',has_free_tier:true};
for (const terms of ['Free trial','Ad-free subscription','Free support','Free to try','Free for 14 days','Free download','No free plan','Contact sales','$49/month','Free plan. AI writing is an add-on with free trial','']) {
 test('exclude ambiguous free claim '+terms,()=>{
   const item={...row,pricing_summary:terms};
   expect(confirmedFree(item)).toBe(false);
   expect(graceMatch([item],'email',true).hits).toHaveLength(0);
 });
}
test('checked prices and dates take priority over older claims',()=>{
  expect(confirmedFree({...row,last_verified_at:null})).toBe(false);
  expect(confirmedFree({...row,has_free_tier:false})).toBe(false);
  const newer={...row,slug:'gamma',last_verified_at:'2026-12-20'};
  expect(reviewedPlan(newer)).toEqual(newer);
  expect(confirmedFree(reviewedPlan({...row,slug:'copy-ai'}))).toBe(false);
  for(const slug of ['10web','gamma','lavender'])expect(confirmedFree(reviewedPlan({...row,slug,has_free_tier:false}))).toBe(true);
  expect(planCaution(reviewedPlan({...row,slug:'10web'}))).toContain('do not renew');
});
test('published corrections appear together in directory, comparison and detail',async({page})=>{
  await page.goto('/tools/copy-ai');
  await expect(page.getByText(/Chat costs/).first()).toBeVisible();
  await expect(page.getByText('Free tier available',{exact:true})).toHaveCount(0);
  await page.goto('/compare?tools=copy-ai,jasper-ai');
  await expect(page.getByRole('rowheader',{name:'Platforms'})).toBeVisible();
  await expect(page.getByText(/Chat costs/).first()).toBeVisible();
  await page.goto('/tools?free=1&q=copy.ai');
  await expect(page.locator('article a[href="/tools/copy-ai"]')).toHaveCount(0);
});

test('reading requests exclude developer voice APIs and beginner alone asks for a task',()=>{
  const api={...row,tagline:'Text-to-speech API for developers'};
  const reader={...row,name:'Reader',tagline:'Text-to-speech listener for documents'};
  expect(graceMatch([api,reader],'reading aloud',true).hits).toEqual([reader]);
  expect(graceMatch([{...row,tagline:'Beginner editing'}],'beginner',false).hits).toEqual([]);
});

test('guides use the same free-plan evidence as Grace',()=>{
  for (const pricing_summary of ['Free trial', '$15/month', 'Contact sales']) {
    const tool={...row,pricing_summary};
    expect(guidePlan(tool,true)).toBeNull();
    expect(guidePlan(tool,false)?.has_free_tier).toBeNull();
  }
  expect(guidePlan({...row,last_verified_at:null},true)).toBeNull();
  expect(guidePlan(row,true)).toEqual(row);
  expect(guidePlan({...row,slug:'copy-ai'},true)).toBeNull();
});

test('the classroom exercise stays on the teacher guide',async()=>{
  const {getGuide}=await import('../lib/guides');
  expect(getGuide('best-ai-tools-for-teachers')?.problem.join(' ')).toContain('fictional class');
  expect(getGuide('reading-help')?.problem.join(' ')).not.toContain('fictional class');
});

test('meeting summaries require both capabilities and retain device and price constraints',()=>{
  const rows=[
    {...row,tagline:'Summarises meetings',platforms:['iOS']},
    {...row,tagline:'Meeting notes'},
    {...row,tagline:'Email summaries'},
    {...row,tagline:'Meeting summaries',has_free_tier:false},
  ];
  for(const query of ['summarize meeting notes','meeting summary','summarize my meeting notes on iPhone']){
    expect(graceMatch(rows,query,true).hits).toEqual([rows[0]]);
  }
  expect(graceMatch(rows,'summarize meeting notes on Android',true).hits).toEqual([]);
});
test('plan badges distinguish a trial, free limits, paid terms and missing evidence',async()=>{
  const {planLabel}=await import('../lib/plan-evidence');
  expect(planLabel({...row,pricing_summary:'Free trial only'})).toBe('Trial');
  expect(planLabel({...row,pricing_summary:'Free plan with limited messages'})).toBe('Free with limits');
  expect(planLabel({...row,has_free_tier:false,pricing_summary:'$12/mo'})).toBe('Paid');
  expect(planLabel({...row,last_verified_at:null})).toBe('Pricing unverified');
});
