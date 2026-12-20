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
