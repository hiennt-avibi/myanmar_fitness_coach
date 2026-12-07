async(page)=>{
 if(new URL(page.url()).hostname!=='localhost')throw Error('Disposable local review only');
 const errors=[];page.on('pageerror',e=>errors.push(e.name));
 const login=await page.context().request.post('http://localhost:3100/api/auth/sign-in/email',{data:{email:'player-modes-local@example.test',password:'Disposable-player-2026'}});if(!login.ok())throw Error('Local login failed '+login.status());
 const results=[];
 for(const locale of ['en','my-MM'])for(const theme of ['light','dark']){
  await page.evaluate(([l,t])=>{localStorage.setItem('mingalar-locale',l);localStorage.setItem('mingalar-theme',t);},[locale,theme]);await page.reload();await page.locator('.ds-today').waitFor();
  for(const width of [320,390,1280]){
   await page.setViewportSize({width,height:844});await page.waitForTimeout(1300);
   const state=await page.evaluate(()=>({icons:document.querySelectorAll('.app-icon').length,overflow:document.documentElement.scrollWidth>innerWidth,navIcons:document.querySelectorAll('.mobile-nav .app-icon').length,plane:getComputedStyle(document.querySelector('.mobile-nav .active .icon-plane')).fillOpacity}));
   if(state.icons<10||state.navIcons!==4||state.plane!=='0.3'||(state.overflow&&width!==320))throw Error(JSON.stringify(state));
   results.push({locale,theme,width,...state,status:state.overflow?'EXISTING_HEADER_OVERFLOW':'PASS'});
   await page.screenshot({path:`output/playwright/icon-review/${locale}-${theme}-${width}.png`});
  }
 }
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'no-preference'});
 const card=page.locator('.ds-stat.streak');await card.click({trial:true});const b=await card.boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.waitForTimeout(300);
 if(!await card.locator('.icon-core').evaluate(e=>getComputedStyle(e).transform!=='none'))throw Error('Flame core missing press');await page.mouse.move(1,1);await page.mouse.up();
 await page.emulateMedia({reducedMotion:'reduce'});await card.evaluate(e=>e.setAttribute('data-ui-pressed',''));if(!await card.locator('.icon-core').evaluate(e=>getComputedStyle(e).transform==='none'))throw Error('Reduced motion');await card.evaluate(e=>e.removeAttribute('data-ui-pressed'));await page.emulateMedia({reducedMotion:'no-preference'});
 for(const n of [1,2,3,4,0]){await page.locator('.mobile-nav button').nth(n).click();await page.waitForTimeout(700);if(!await page.locator('.mobile-nav button').nth(n).evaluate(e=>e.classList.contains('active')))throw Error('Navigation');}
 if(errors.length)throw Error(JSON.stringify(errors));await page.evaluate(r=>window.__iconReview=r,{results,press:'PASS',reducedMotion:'PASS',navigation:'PASS',pageErrors:errors});
}
