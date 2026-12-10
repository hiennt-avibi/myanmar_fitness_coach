const {chromium}=require('C:/Users/admin/AppData/Local/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});const out='output/playwright/public-home';fs.mkdirSync(out,{recursive:true});const results=[];try{
for(const locale of ['en','my-MM'])for(const theme of ['light','dark'])for(const width of [320,390,1280]){
 const c=await b.newContext({viewport:{width,height:844},reducedMotion:'reduce'});const p=await c.newPage(),privateCalls=[],errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/\/api\/(fitness|training|game)\//.test(r.url())||r.url().includes('sign-in/anonymous'))privateCalls.push(r.url());});
 await p.addInitScript(({locale,theme})=>{localStorage.setItem('mingalar-locale',locale);localStorage.setItem('mingalar-theme',theme)},{locale,theme});
 await p.goto('http://localhost:3100');await p.locator('.public-price-card').first().waitFor();
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width} ${locale}`);
 await p.locator('.ds-plan button').click();await p.locator('.member-login').waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'login overflow');await p.screenshot({path:`${out}/login-${locale}-${theme}-${width}.png`});assert.equal(await p.locator('input[type=email]').count(),0);
 await p.locator('.public-back').click();await p.locator('.public-home').waitFor();
 const nav=width<768?p.locator('.mobile-nav button'):p.locator('.sidebar nav button');for(const i of [1,2,3,4]){await nav.nth(i).click();await p.locator('.member-login').waitFor();await nav.nth(0).click();await p.locator('.public-home').waitFor();}
 assert.deepEqual(privateCalls,[]);assert.deepEqual(errors,[]);await p.screenshot({path:`${out}/${locale}-${theme}-${width}.png`});results.push({locale,theme,width,privateCalls:0,overflow:false});await c.close();
}
const c=await b.newContext();const billing=await c.newPage();await billing.goto('http://localhost:3100/billing');await billing.locator('.ds-plans').waitFor();const r=await c.request.post('http://localhost:3100/api/auth/sign-in/anonymous',{data:{}});assert.equal(r.status(),403);const protectedR=await c.request.get('http://localhost:3100/api/fitness/bootstrap');assert.equal(protectedR.status(),401);await c.close();
fs.writeFileSync(`${out}/results.json`,JSON.stringify({status:'PASS',results,anonymousCreation:403,protectedBootstrap:401},null,2));console.log('PASS '+results.length+' public layouts, protected navigation, anonymous=403, bootstrap=401');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
