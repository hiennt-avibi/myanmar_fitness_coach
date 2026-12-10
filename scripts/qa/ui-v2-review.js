// Local preview review, using the existing Playwright installation and a disposable account.
// node scripts/qa/ui-v2-review.js <playwright-core-directory> <chrome.exe>
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.argv[2]);
const origin = 'http://127.0.0.1:3218';
const output = path.resolve('output/playwright/ui-v2-review');
fs.mkdirSync(output, {recursive:true});
(async()=>{
  const browser = await chromium.launch({executablePath:process.argv[3],headless:true});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const page = await context.newPage();page.setDefaultTimeout(30000);
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const login=await context.request.post(origin+'/api/auth/sign-in/email',{data:{email:'ui-review@example.test',password:'LocalUi-Review-2026'}});
    assert.equal(login.status(),200);
    console.log('Signed into local review account');
    const bootstrap=await context.request.get(origin+'/api/fitness/bootstrap');
    console.log(JSON.stringify({bootstrap:bootstrap.status(),onboarded:(await bootstrap.json()).profile?.onboarded}));
    await page.goto(origin);await page.locator('.mobile-nav button').first().waitFor();
    await page.request.post(origin+'/api/training/plan/ai-job/seen',{data:{}});
    await page.reload();await page.locator('.ds-plan-body').waitFor();console.log('Today ready');
    const results=[];
    for(const locale of ['my-MM','en'])for(const theme of ['light','dark'])for(const width of [320,390,1440]){
      await page.setViewportSize({width,height:900});
      await page.evaluate(theme=>{localStorage.setItem('mingalar-theme',theme);document.documentElement.dataset.theme=theme},theme);
      if(await page.locator('html').getAttribute('lang')!==locale)await page.locator('.topbar .language-switch').click();
      const nav=()=>page.locator(width>=1000?'.sidebar nav button':'.mobile-nav button');
      for(const [index,screen] of ['today','personal','workouts','progress','me'].entries()){
        console.log(JSON.stringify({checking:screen,locale,theme,width}));
        await nav().nth(index).click();
        await page.locator(['.ds-today','.mf-ps','.ds-workouts','.ds-journey','.ds-me'][index]).waitFor();
        await page.waitForTimeout(250);
        const check=await page.evaluate(()=>({width:innerWidth,documentWidth:document.documentElement.scrollWidth,theme:document.documentElement.dataset.theme,locale:document.documentElement.lang,fonts:document.fonts.check('16px "Noto Sans Myanmar"')}));
        if(check.documentWidth>width){
          console.log(JSON.stringify(await page.evaluate(()=>[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+.5}).map(e=>({tag:e.tagName,class:e.className,right:e.getBoundingClientRect().right,text:e.textContent.slice(0,65)})).slice(-12))));
          await page.screenshot({path:path.join(output,'overflow.png'),fullPage:true,animations:'disabled'});
        }
        assert.ok(check.documentWidth<=width,`${screen} ${locale} ${theme} ${width}: horizontal overflow ${check.documentWidth}`);
        const file=`${locale}-${theme}-${width}-${screen}.png`;
        await page.screenshot({path:path.join(output,file),fullPage:true,animations:'disabled',timeout:30000});
        results.push({screen,...check,file});
      }
      console.log(JSON.stringify({locale,theme,width,screens:'PASS'}));
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('.mobile-nav button').nth(2).click();
    await page.locator('.ds-search input').fill('no-matching-exercise-123');
    await page.locator('.ds-empty button').click();
    assert.equal(await page.locator('.ds-search input').inputValue(),'');
    await page.locator('.ds-filter-fields select').first().selectOption('barbell');
    assert.ok(await page.locator('.media-card').count()>0);
    await page.locator('.ds-segmented button').first().click();
    assert.equal(await page.locator('.ds-filter-fields select').first().inputValue(),'all');
    await page.locator('.ds-chips[role="radiogroup"] button').last().click();
    const previewRequest=page.waitForRequest(r=>r.url().includes('/api/training/quick-plan')&&r.method()==='POST');
    await page.locator('.ds-quick button').first().click();
    const body=(await previewRequest).postDataJSON();
    assert.equal(body.location,'home');assert.equal(body.minutes,15);assert.equal(body.intensity,'hard');
    await page.locator('.wi-exercises li').first().waitFor();
    assert.ok(await page.locator('.ds-note').count()<=1);
    await page.screenshot({path:path.join(output,'home-advanced-15-intro.png'),fullPage:true});
    await page.locator('.workout-intro>.icon-button').click();
    // API failures must show a retry action, not an apparently empty catalog.
    await page.route('**/api/training/exercises',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"TEMPORARY"}'}));
    await page.reload();await page.locator('.mobile-nav button').nth(2).click();
    await page.locator('.ds-empty[role="alert"]').waitFor();
    await page.unroute('**/api/training/exercises');await page.locator('.ds-empty[role="alert"] button').click();
    await page.locator('.media-card').first().waitFor();
    assert.equal(errors.length,0,errors.join('\n'));
    fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({status:'PASS',matrix:results,flows:['search-empty-reset','equipment-filter','place-resets-equipment','home-location-propagation','advanced-intensity-propagation','15-minute-choice','single-intro-note','library-failure-and-retry'],pageErrors:errors},null,2));
    fs.writeFileSync(path.join(output,'index.html'),`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mingalar Fit · UI review</title><style>body{font:16px/1.7 system-ui;margin:32px auto;padding:0 20px;max-width:1200px;background:#f6f7f9;color:#1c1f24}h1,h2{line-height:1.3}a{color:#c2410c}.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:20px}.gallery img{width:100%;max-height:700px;object-fit:contain;object-position:top;background:white;border:1px solid #e4e6ea;border-radius:16px}table{width:100%;border-collapse:collapse}td,th{text-align:left;border-bottom:1px solid #e4e6ea;padding:10px}small{color:#5f6b7a}</style><h1>Mingalar Fit · Bản review UI/UX</h1><p>26/11/2026 · Bản local với tài khoản mẫu · 48 màn hình kiểm tra tràn ngang và 8 luồng thao tác PASS.</p><p>Today → Workouts → Progress → Me. Danh mục theo vùng cơ thể, tìm/lọc bài và một khung hướng dẫn trên màn giới thiệu.</p><div class="gallery">${['today','workouts','progress','me'].map(screen=>`<article><h2>${screen}</h2><a href="my-MM-light-390-${screen}.png"><img loading="lazy" alt="${screen}, Myanmar, 390 px" src="my-MM-light-390-${screen}.png"></a></article>`).join('')}</div><h2>Toàn bộ ảnh kiểm tra</h2><table><thead><tr><th>Màn hình</th><th>Ngôn ngữ</th><th>Giao diện</th><th>Chiều rộng</th><th>Ảnh</th></tr></thead><tbody>${results.map(r=>`<tr><td>${r.screen}</td><td>${r.locale}</td><td>${r.theme}</td><td>${r.width}px</td><td><a href="${r.file}">Mở ảnh</a></td></tr>`).join('')}</tbody></table><p><a href="results.json">Kết quả máy đọc</a> · <a href="home-advanced-15-intro.png">Giới thiệu buổi tập 15 phút</a></p><small>Kiểm tra trình duyệt desktop mô phỏng mobile; chưa thay thế kiểm thử trên điện thoại thật hoặc duyệt tiếng Myanmar bởi người bản ngữ.</small></html>`);
    console.log('PASS: layout matrix and functional checks.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
