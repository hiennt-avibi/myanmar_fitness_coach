// Disposable localhost only. Reuses the installed Playwright/Chrome, with no production/provider access.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.argv[2]);
const origin = 'http://127.0.0.1:3218', output = path.resolve('output/playwright/cms-review');
const label = `Local QA shared inventory ${Date.now()}`, exerciseLabel = label.replace('inventory','chest');
fs.mkdirSync(output,{recursive:true});
(async()=>{
  const browser = await chromium.launch({executablePath:process.argv[3],headless:true});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844}}), page = await context.newPage();
    page.setDefaultTimeout(30000); const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/admin');
    await page.getByLabel('Tên đăng nhập').fill('local-review');await page.getByLabel('Mật khẩu').fill('Local-Cms-Review-2026');
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await page.locator('.ds-cms-grid .ds-video-card').first().waitFor();
    await page.getByLabel('Tìm video').fill('arm');
    const layouts=[];
    async function capture(screen,locale,width,theme){
      await page.setViewportSize({width,height:844});
      await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;localStorage.setItem('mingalar-theme',theme)},theme);
      const bounds=await page.evaluate(()=>({width:innerWidth,documentWidth:document.documentElement.scrollWidth}));
      if(bounds.documentWidth>width)console.log(await page.evaluate(()=>[...document.querySelectorAll('body *')].map(e=>({tag:e.tagName,cls:e.className,right:e.getBoundingClientRect().right})).filter(e=>e.right>innerWidth+.5).slice(-15)));
      assert.ok(bounds.documentWidth<=width,JSON.stringify({screen,locale,theme,...bounds}));
      const file=`${screen}-${locale}-${theme}-${width}.png`;
      if(screen==='cms-editor')await page.locator('dialog[open]').last().evaluate(e=>{e.scrollTop=0});
      await page.screenshot({path:path.join(output,file),fullPage:screen!=='cms-editor',animations:'disabled',timeout:30000});
      layouts.push({screen,locale,theme,...bounds,file});
    }
    for(const width of [320,390,1440])for(const theme of ['light','dark'])await capture('cms','vi',width,theme);
    console.log('PASS: CMS layout matrix');
    await page.setViewportSize({width:390,height:844});
    await page.getByRole('button',{name:'Thêm video',exact:true}).click();
    let dialog=page.locator('dialog[open]').last();
    await dialog.getByLabel('Tên video',{exact:true}).fill(label);
    await dialog.getByRole('button',{name:'Bài tập chưa có trong kho?'}).click();
    let exercise=page.locator('dialog[open]').last();
    await exercise.locator('[name=name]').fill(exerciseLabel);
    await exercise.locator('[name=instructions]').fill('Controlled movement. Local QA fixture only.');
    await exercise.getByRole('button',{name:'Tạo bài tập',exact:true}).click();
    await page.waitForFunction(()=>document.querySelectorAll('dialog[open]').length===1);
    dialog=page.locator('dialog[open]').last();
    const uploadResponse=page.waitForResponse(r=>r.url().endsWith('/api/admin/media/upload'));
    await dialog.locator('input[type=file]').first().setInputFiles(path.resolve('public/media/video/vid-arm-circles.mp4'));
    const upload=await uploadResponse;assert.equal(upload.status(),200);
    await page.waitForFunction(()=>document.querySelector('video.ds-cms-player')?.getAttribute('src')?.startsWith('/api/media/'));
    const media={url:await dialog.getByLabel('Hoặc đường dẫn video').inputValue()};
    await page.waitForFunction(()=>document.querySelector('video.ds-cms-player')?.readyState>=1);
    assert.equal(await dialog.getByLabel('PT (dành cho giai đoạn sau)').count(),1);
    await capture('cms-editor','vi',390,'light');
    await dialog.getByRole('button',{name:'Lưu video',exact:true}).click();
    await page.locator('dialog[open]').waitFor({state:'detached'});
    await page.getByLabel('Tìm video').fill(label);
    await page.locator('.ds-video-card').first().waitFor();
    assert.equal(await page.locator('.ds-video-card .ds-status').innerText(),'Bản nháp');
    await page.getByRole('button',{name:'Xem / chỉnh sửa',exact:true}).click();
    dialog=page.locator('dialog[open]').last();
    await dialog.getByLabel('Trạng thái').selectOption('published');
    await dialog.locator('input[type=checkbox]').check();
    await dialog.getByRole('button',{name:'Lưu và xuất bản',exact:true}).click();
    await page.locator('dialog[open]').waitFor({state:'detached'});
    const contents=await (await context.request.get(origin+'/api/admin/catalog')).json();
    const clip=contents.videos.find(v=>v.title===label&&v.url===media.url);assert.ok(clip);assert.equal(clip.trainerId,null);
    assert.equal(clip.status,'published');
    const range=await context.request.get(origin+media.url,{headers:{range:'bytes=0-15'}});assert.equal(range.status(),206);
    assert.equal((await range.body()).length,16);
    console.log('PASS: upload, draft, publish and byte ranges');
    const login=await context.request.post(origin+'/api/auth/sign-in/email',{headers:{origin},data:{email:'ui-review@example.test',password:'LocalUi-Review-2026'}});assert.equal(login.status(),200);
    let library=await (await context.request.get(origin+'/api/training/exercises')).json();assert.ok(library.some(e=>e.id===clip.exerciseId&&e.videoUrl===media.url));
    await page.goto(origin);await page.locator('.mobile-nav button').nth(1).waitFor();
    await page.request.post(origin+'/api/training/plan/ai-job/seen',{data:{}});await page.reload();
    await page.locator('.mobile-nav button').nth(1).click();await page.locator('.ds-workouts').waitFor();
    assert.equal(await page.locator('.ds-library-disclosure').getAttribute('open'),null);assert.equal(await page.locator('.ds-advanced-disclosure').getAttribute('open'),null);
    const fonts=await page.evaluate(async()=>{
      await document.fonts.load('400 16px "Noto Sans Myanmar"','မြန်မာ');
      await document.fonts.load('600 16px "Open Sans"','Workouts');
      return {myanmar:document.fonts.check('400 16px "Noto Sans Myanmar"','မြန်မာ'),body:document.fonts.check('600 16px "Open Sans"','Workouts')};
    });assert.ok(fonts.myanmar&&fonts.body);
    for(const locale of ['en','my-MM']){
      if(await page.locator('html').getAttribute('lang')!==locale)await page.locator('.topbar .language-switch').click();
      for(const width of [320,390,1440])for(const theme of ['light','dark'])await capture('workouts',locale,width,theme);
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('.ds-segmented button').first().click();
    await page.locator('.ds-library-disclosure summary').click();
    await page.locator('.ds-search input').fill(exerciseLabel);
    await page.locator(`[data-exercise="${clip.exerciseId}"]`).waitFor();
    await page.emulateMedia({reducedMotion:'reduce'});
    const reduced=await page.locator('.ds-cat').first().evaluate(e=>({animation:getComputedStyle(e).animationName,transition:getComputedStyle(e).transitionDuration}));
    assert.equal(reduced.animation,'none');assert.equal(reduced.transition,'0s');
    await page.emulateMedia({reducedMotion:'no-preference'});
    const duration=await page.locator('.ds-area').first().evaluate(e=>getComputedStyle(e).animationDuration);assert.equal(duration,'0.25s');
    // Archive via the actual confirmation dialog, then revisit the already signed-in app.
    await page.goto(origin+'/admin');await page.getByLabel('Tìm video').fill(label);
    await page.locator('.ds-video-card').first().waitFor();
    await page.getByRole('button',{name:`Ẩn ${label}`,exact:true}).click();
    await page.locator('dialog[open]').getByRole('button',{name:'Ẩn video',exact:true}).click();
    await page.locator('dialog[open]').waitFor({state:'detached'});
    library=await (await context.request.get(origin+'/api/training/exercises')).json();assert.ok(!library.some(e=>e.id===clip.exerciseId));
    assert.equal(errors.length,0,errors.join('\n'));
    const results={status:'PASS',layouts,fonts,flows:['CMS login','create exercise','stream upload and real playback metadata','save draft','publish shared recording','public byte-range playback','published recording in application library','advanced tools collapsed by default','font loading','reduced motion','archive confirmation and app removal'],pageErrors:errors};
    fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));
    fs.writeFileSync(path.join(output,'index.html'),`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mingalar Fit · CMS review</title><style>body{font:16px/1.7 system-ui;max-width:1100px;margin:32px auto;padding:16px;background:#f6f7f9;color:#1c1f24}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:24px}img{width:100%;max-height:750px;object-fit:contain;object-position:top}a{color:#c2410c}</style><h1>Mingalar Fit · Kho chung và trải nghiệm đơn giản</h1><p>Bản local · ${layouts.length} trường hợp layout · ${results.flows.length} luồng PASS. Không deploy production.</p><section>${['workouts-en-light-390.png','workouts-my-MM-dark-390.png','cms-vi-light-390.png','cms-editor-vi-light-390.png'].map(file=>`<article><a href="${file}"><img alt="${file}" src="${file}"></a></article>`).join('')}</section><p><a href="results.json">Kết quả kiểm tra</a></p></html>`);
    console.log(JSON.stringify({status:'PASS',layouts:layouts.length,flows:results.flows.length,fonts}));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
