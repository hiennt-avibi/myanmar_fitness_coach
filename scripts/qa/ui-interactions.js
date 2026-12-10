async (page) => {
 if(new URL(page.url()).hostname!=='localhost')throw Error('Disposable local review only');
 const result={appearance:await page.evaluate(()=>window.__qaAppearance),press:[],water:{},modal:{}};
 for(const selector of ['.ds-stat.streak','.ds-stat.week','.ds-stat-main','.ds-cat']){
  const control=page.locator(selector).first();
  await control.dispatchEvent('pointerdown',{pointerId:71,isPrimary:true,button:0,pointerType:'touch',clientX:120,clientY:300});
  await page.waitForTimeout(180);
  const surface=selector==='.ds-stat-main'?page.locator('.ds-stat.water'):control;
  if(!await surface.evaluate(e=>e.hasAttribute('data-ui-pressed')&&parseFloat(getComputedStyle(e).scale)<1))throw Error('no press '+selector);
  await control.dispatchEvent('pointermove',{pointerId:71,isPrimary:true,pointerType:'touch',clientX:140,clientY:300});
  if(await surface.getAttribute('data-ui-pressed')!==null)throw Error('scroll did not cancel '+selector);
  result.press.push(selector);
 }
 const before=await page.locator('.ds-stat.water strong').textContent();
 await page.route('**/api/training/water',async route=>{if(route.request().method()==='POST'){await new Promise(r=>setTimeout(r,350));}await route.continue();});
 await page.getByRole('button',{name:'Water +250 ml'}).click();
 if(!await page.locator('.ds-stat-add').isDisabled())throw Error('water not busy');
 if(await page.locator('.water.splash').count())throw Error('success shown before saved');
 await page.waitForFunction(()=>document.querySelector('.water.splash'));
 const confirm=await page.locator('.ds-stat.water .ds-ring').evaluate(e=>getComputedStyle(e).animationName);
 if(confirm!=='ds-value-confirm')throw Error('missing water confirmation '+confirm);
 await page.waitForFunction(()=>!document.querySelector('.water.splash'));
 const after=await page.locator('.ds-stat.water strong').textContent();if(after===before)throw Error('water number did not update');
 await page.unroute('**/api/training/water');
 await page.route('**/api/training/water',route=>route.request().method()==='POST'?route.fulfill({status:503,json:{error:'REQUEST_FAILED'}}):route.continue());
 await page.getByRole('button',{name:'Water +250 ml'}).click();await page.waitForTimeout(150);
 if(await page.locator('.water.splash').count()||await page.locator('.ds-stat.water strong').textContent()!==after)throw Error('failed water write celebrated');
 await page.unroute('**/api/training/water');result.water={saved:'PASS',failedWrite:'PASS',before,after};
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.locator('.ds-stat.streak').dispatchEvent('pointerdown',{pointerId:72,isPrimary:true,button:0,pointerType:'touch',clientX:120,clientY:300});
 if(await page.locator('[data-ui-pressed]').count())throw Error('reduced motion pressed effect');
 result.reducedMotion='PASS';await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('.ds-greeting').click();await page.getByRole('button',{name:'Music',exact:true}).click();await page.locator('.dialog[open]').waitFor();
 await page.getByRole('button',{name:'Close',exact:true}).click();await page.locator('.dialog').waitFor({state:'detached'});
 result.modal.pointerClose='PASS';
 await page.getByRole('button',{name:'Music',exact:true}).click();await page.keyboard.press('Escape');await page.locator('.dialog').waitFor({state:'detached'});result.modal.escape='PASS';
 await page.evaluate(r=>window.__qaEffects=r,result);
}
