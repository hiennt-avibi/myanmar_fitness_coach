async (page) => {
 if(new URL(page.url()).hostname !== 'localhost') throw Error('Local disposable review only');
 for(const locale of ['en','my-MM'])for(const theme of ['light','dark']) {
  await page.evaluate(([l,t])=>{localStorage.setItem('mingalar-locale',l);localStorage.setItem('mingalar-theme',t);},[locale,theme]);
  await page.reload();
  await page.locator('.ds-greeting').click();
  await page.locator('.player-media video').waitFor();
  for(const width of [320,390,1280]) {
   await page.setViewportSize({width,height:844});
   await page.evaluate(async()=>document.fonts.ready);
   const m=await page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return {overflow:document.documentElement.scrollWidth>innerWidth,top:r('.minimal-caption').bottom,video:r('.player-media').top,bottom:r('.progress-next').bottom,videoEnd:r('.player-media').bottom,next:r('.progress-next').top};});
   if(m.overflow||m.top>m.video||m.bottom>844||m.videoEnd>m.next)throw Error(JSON.stringify({locale,theme,width,m}));
   await page.screenshot({path:'output/playwright/player-modes/'+locale+'-'+theme+'-'+width+'.png'});
  }
 }
}
