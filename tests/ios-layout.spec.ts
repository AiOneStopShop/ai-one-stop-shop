import {test,expect,devices} from '@playwright/test';

test.use({...devices['iPhone 13'],defaultBrowserType:undefined,reducedMotion:'reduce'});
for (const [width,height] of [[320,568],[390,844],[844,390]]) {
  test('menu, consent and keyboard remain reachable '+width,async({page})=>{
    await page.setViewportSize({width,height});
    await page.goto('/');
    const toggle=page.getByRole('button',{name:'Open menu'});
    await expect(toggle).toBeVisible();
    const box=await toggle.boundingBox();
    expect(Math.min(box!.width,box!.height)).toBeGreaterThanOrEqual(44);
    await toggle.tap();
    const menu=page.locator('#mobile-menu');
    await expect(menu).toBeVisible();
    const last=menu.getByRole('link').last();
    await last.focus();
    await expect(last).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(toggle).toBeFocused();
    const decline=page.getByRole('button',{name:'No thanks'});
    await decline.tap();
    await expect(page.locator('.cookie-banner')).toBeHidden();
    await page.getByRole('button',{name:'Type instead'}).tap();
    await expect(page.locator('#home-search')).toHaveAttribute('enterkeyhint','search');
    await expect(page.locator('html')).toHaveCSS('scroll-behavior','auto');
    expect(await page.locator('meta[name=viewport]').getAttribute('content')).not.toMatch(/maximum-scale|user-scalable=no/);
  });
}
for(const path of ['/','/tools','/compare','/guides','/guides/reading-help','/tools/grammarly','/privacy','/finder','/budget','/submit','/categories','/personas','/pricing']){
  test('iOS reflow '+path,async({page})=>{
    await page.addInitScript(()=>localStorage.setItem('cookieConsent','declined'));
    const response=await page.goto(path);
    expect(response?.status()).toBe(200);
    for(const [width,height,scale] of [[390,844,100],[844,390,100],[390,844,200],[320,568,200]]){
      await page.setViewportSize({width,height});
      await page.evaluate(s=>document.documentElement.style.fontSize=s+'%',scale);
      await page.evaluate(async()=>{await document.fonts.ready; await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
      expect.soft(await page.evaluate(()=>document.documentElement.scrollWidth),width+' at '+scale+'%').toBeLessThanOrEqual(width);
    }
  });
}

test('large text leaves both silent comparison actions unobstructed',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('cookieConsent','declined'));
  const tools=['Brevo','MailMaestro'].map(name=>({slug:name.toLowerCase(),name,tagline:'Email writing',
    pricing_summary:'Free plan',has_free_tier:true,last_verified_at:'2026-12-01'}));
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:tools}));
  await page.goto('/');
  await page.getByRole('button',{name:'Type instead'}).tap();
  await page.locator('#home-search').fill('email');
  await page.locator('#home-search').press('Enter');
  await page.getByRole('button',{name:'Free tools only'}).tap();
  const boxes=page.locator('.shelf-select input');
  await boxes.first().check();
  await boxes.last().check();
  for(const [width,height] of [[320,568],[390,844]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>document.documentElement.style.fontSize='200%');
    const selection=page.locator('.shelf-selection');
    await expect(selection).toHaveCSS('position','static');
    await expect.poll(()=>page.evaluate(()=>window.innerWidth)).toBe(width);
    await selection.evaluate(async el=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      el.scrollIntoView({block:'center',behavior:'instant'});
    });
    await expect(page.locator('header')).not.toBeInViewport();
    for(const type of ['a','button']){
      const action=selection.locator(type);
      await expect(action).toBeInViewport({ratio:0.98});
      await action.tap({trial:true});
    }
  }
});
