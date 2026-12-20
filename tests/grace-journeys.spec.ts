import { test, expect } from '@playwright/test';
import { beforeSend } from '../components/SiteAnalytics';

test('analytics rechecks consent and removes the search and fragment before transmission',()=>{
  let choice='accepted';
  const original=Object.getOwnPropertyDescriptor(globalThis,'window');
  Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:{getItem:()=>choice}}});
  try {
    const event={type:'pageview' as const,url:'https://www.aionestop.shop/tools?q=private-example#fragment'};
    expect(beforeSend(event)?.url).toBe('https://www.aionestop.shop/tools');
    expect(beforeSend({...event,url:'https://www.aionestop.shop/admin/tools'})).toBeNull();
    choice='declined';
    expect(beforeSend(event)).toBeNull();
  } finally {
    if(original) Object.defineProperty(globalThis,'window',original);
    else Reflect.deleteProperty(globalThis,'window');
  }
});

test.use({hasTouch:true,isMobile:true,reducedMotion:'reduce'});
for(const width of [320,390,768,1280]){
  test('touch navigation and visible actions at '+width,async({page})=>{
    await page.addInitScript(()=>localStorage.setItem('cookieConsent','declined'));
    await page.setViewportSize({width,height:844});
    await page.goto('/tools?free=1');
    await expect(page.locator('main [role=status]').filter({hasText:/Showing/}).first()).toBeVisible();
    const clipped=await page.locator('main button, main a, main select').evaluateAll(nodes=>
      nodes.filter(node=>{
        const rect=node.getBoundingClientRect();
        return rect.width>2 && rect.height>2 && (rect.left < -1 || rect.right > innerWidth+1);
      }).map(node=>node.textContent?.trim()).slice(0,10)
    );
    expect(clipped).toEqual([]);
    if(width<1024){
      await page.getByRole('button',{name:/^Filters/}).first().tap();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('button',{name:'Close filters'}).tap();
    }
    const link=page.locator('article h2 a').nth(3);
    const href=await link.getAttribute('href');
    await link.evaluate(l=>l.scrollIntoView({block:'center'}));
    const y=await page.evaluate(()=>scrollY);
    await link.tap();
    await expect(page).toHaveURL(new RegExp(href+'$'));
    await page.goBack();
    await expect(page).toHaveURL(/\/tools\?free=1$/);
    await expect(page.getByRole('button',{name:'Remove Free plan'})).toBeVisible();
    await expect(link).toBeInViewport();
    await expect.poll(()=>page.evaluate(()=>scrollY)).toBeCloseTo(y,-1);
    await page.getByRole('button',{name:'Clear filters',exact:true}).tap();
    await expect(page).toHaveURL(/\/tools$/);
  });
}
