import { test, expect, devices } from '@playwright/test';

for (const mode of ['iPhone','iPad desktop mode']) {
  test(mode + ' uses keyboard input without initializing browser speech',async({browser})=>{
    const page = await browser.newPage({
      ...devices['iPhone 13'],
      ...(mode==='iPhone'?{}:{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'}),
    });
    try {
      await page.addInitScript((ipad)=>{
        localStorage.setItem('cookieConsent','declined');
        if (ipad) {
          Object.defineProperty(navigator,'platform',{value:'MacIntel'});
          Object.defineProperty(navigator,'maxTouchPoints',{value:5});
        }
        for (const key of ['SpeechRecognition','webkitSpeechRecognition']) {
          Object.defineProperty(window,key,{configurable:true,get(){
            sessionStorage.setItem('speech-access','yes');
            throw Error('Browser speech must not be touched');
          }});
        }
      },mode!=='iPhone');
      await page.goto('/');
      await page.getByRole('button',{name:'Type instead'}).tap();
      await expect(page.getByRole('button',{name:'Speak',exact:true})).toHaveCount(0);
      const input=page.locator('#home-search');
      await page.getByRole('button',{name:'Open keyboard'}).tap();
      await expect(input).toBeFocused();
      await input.fill('Write an email');
      await input.press('Enter');
      await page.getByText('Free tools only',{exact:true}).tap();
      await expect(page.locator('#grace-ask h3')).toBeVisible();
      await page.evaluate(()=>window.scrollTo(0,0));
      await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(0);
      await page.getByText('Close search',{exact:true}).tap();
      await page.getByRole('button',{name:'Type instead'}).tap();
      await expect(input).toHaveValue('');
      expect(await page.evaluate(()=>sessionStorage.getItem('speech-access'))).toBeNull();
    } finally { await page.close(); }
  });
}
