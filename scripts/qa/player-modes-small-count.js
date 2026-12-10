async (page) => {
 if(new URL(page.url()).hostname !== 'localhost') throw Error('Local disposable review only');
 const r=await page.context().request.post('http://localhost:3100/api/auth/sign-in/email',{data:{email:'player-modes-local@example.test',password:'Disposable-player-2026'}});if(!r.ok())throw Error('local signin '+r.status());
 await page.evaluate(async()=>{localStorage.setItem('mingalar-locale','en');localStorage.setItem('mingalar-theme','light');for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())await caches.delete(k);});
 await page.reload();
 await page.locator('.ds-greeting').click();
 await page.locator('.minimal-count').waitFor();
 for(const width of [320,390,430]) {
  await page.setViewportSize({width,height:844});
  const m=await page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return {count:r('.minimal-count').toJSON(),caption:r('.minimal-caption').toJSON(),media:r('.player-media').toJSON(),next:r('.progress-next').toJSON(),font:getComputedStyle(document.querySelector('.minimal-count')).fontSize,overflow:document.documentElement.scrollWidth>innerWidth};});
  if(m.font!=='32px'||m.count.left>32||m.count.bottom>m.media.top||m.next.bottom>844||m.overflow)throw Error(JSON.stringify(m));
  await page.screenshot({path:'output/playwright/player-modes/mobile-small-count-'+width+'.png'});
 }
}
