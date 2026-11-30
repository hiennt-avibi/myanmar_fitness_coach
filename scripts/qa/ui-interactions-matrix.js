async (page) => {
 const cases=[];
 for(const locale of ['en','my-MM'])for(const theme of ['light','dark']){
  await page.evaluate(([l,t])=>{localStorage.setItem('mingalar-locale',l);localStorage.setItem('mingalar-theme',t);},[locale,theme]);
  await page.reload();await page.locator('.ds-plan:not(.sk)').waitFor();await page.evaluate(()=>document.fonts.ready);
  for(const width of [320,390,430]){
   await page.setViewportSize({width,height:844});await page.waitForTimeout(400);
   const m=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,pressDuration:getComputedStyle(document.querySelector('.ds-stat-add')).transitionDuration,buttons:document.querySelectorAll('.app-shell button').length}));
   if(!m.pressDuration.includes('0.15s'))throw Error(JSON.stringify({locale,theme,width,m}));
   if(m.overflow){
    const same=await page.evaluate(()=>{const sheet=Array.from(document.styleSheets).find(s=>s.href),before=document.documentElement.scrollWidth;const rules=Array.from(sheet.cssRules).map((r,i)=>({text:r.cssText,i})).filter(r=>r.text.includes('.app-shell')&&r.text.includes('.auth-page'));for(const r of [...rules].reverse())sheet.deleteRule(r.i);const without=document.documentElement.scrollWidth;for(const r of rules)sheet.insertRule(r.text,r.i);return before===without;});
    if(!same||width!==320)throw Error('new overflow '+JSON.stringify({locale,theme,width,m}));
   }
   cases.push({locale,theme,width,...m,status:m.overflow?'EXISTING_HEADER_OVERFLOW':'PASS'});await page.screenshot({path:'output/playwright/ui-effects/'+locale+'-'+theme+'-'+width+'.png'});
  }
 }
 await page.evaluate(r=>{window.__qaMatrix=r;localStorage.setItem('qa-effects-matrix',JSON.stringify(r));},cases);
}
