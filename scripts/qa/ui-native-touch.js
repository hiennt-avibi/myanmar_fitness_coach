async (page) => {
 const context=await page.context().browser().newContext({storageState:await page.context().storageState(),viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const p=await context.newPage();await p.goto('http://localhost:3100');await p.evaluate(()=>{localStorage.setItem('mingalar-locale','en');localStorage.setItem('mingalar-theme','light');});await p.reload();await p.locator('.ds-plan:not(.sk)').waitFor();
 const cdp=await context.newCDPSession(p);
 const card=p.locator('.ds-stat.streak');await card.scrollIntoViewIfNeeded();const b=await card.boundingBox();
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});await p.waitForTimeout(180);
 if(!await card.evaluate(e=>e.hasAttribute('data-ui-pressed')&&parseFloat(getComputedStyle(e).scale)<1))throw Error('native touch has no feedback');
 await p.screenshot({path:'output/playwright/ui-effects/native-touch-streak.png'});await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
 await p.locator('.ds-rail').scrollIntoViewIfNeeded();const rail=await p.locator('.ds-rail').boundingBox();const start=240,y=rail.y+rail.height/2;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start,y}]});
 for(let n=1;n<=8;n++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start-24*n,y}]});await p.waitForTimeout(25);}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(450);
 const scroll=await p.locator('.ds-rail').evaluate(e=>e.scrollLeft);
 if(scroll<=0||await p.locator('[data-ui-pressed]').count()||!await p.locator('.ds-today').count())throw Error('native swipe failed/clicked card');
 await page.evaluate(r=>window.__qaTouch=r,{press:'PASS',cancel:'PASS',nativeRailSwipe:'PASS',scrollLeft:scroll});await context.close();
}
