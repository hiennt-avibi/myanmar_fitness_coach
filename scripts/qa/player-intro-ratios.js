async (page) => {
 if(new URL(page.url()).hostname!=='localhost')throw Error('Disposable localhost only');
 const base='D:/workout_fitness/myanmar-fitness-coach/output/playwright/player-intro/';
 await page.route('**/api/training/tts/status',r=>r.fulfill({json:{en:true,my:false}}));
 await page.route('**/api/training/tts/prepare',r=>r.fulfill({json:{ready:12,total:12,generated:0,failed:0}}));
 await page.route('**/api/training/tts/cue?*',r=>r.fulfill({path:base+(r.request().url().includes('kind=count')?'count':'voice')+'.wav',contentType:'audio/wav'}));
 await page.addInitScript(()=>{
  window.__qaAudio=[];
  const Native=window.Audio;
  window.Audio=function(...args){const a=new Native(...args);window.__qaAudio.push(a);return a;};
 });
 const api=page.context().request;
 const post=async(p,data)=>{const r=await api.post('http://localhost:3100'+p,{data,headers:{Origin:'http://localhost:3100'}});if(!r.ok())throw Error(p+' '+r.status());return r.json();};
 await post('/api/auth/sign-in/email',{email:'player-modes-local@example.test',password:'Disposable-player-2026'});
 const boot=await(await api.get('http://localhost:3100/api/fitness/bootstrap')).json();
 if(boot.activeSession){const s=await(await api.get('http://localhost:3100/api/training/sessions/'+boot.activeSession.id)).json();await post('/api/training/sessions/'+s.id+'/action',{actionId:crypto.randomUUID(),revision:s.revision,kind:'abandon',confirm:true,reason:'other'});}
 await post('/api/training/free',{name:'Intro ratio QA',location:'home',exercises:[{exerciseId:'vid-side-steps',sets:2,reps:30,restSeconds:10,timed:true},{exerciseId:'vid-v-step',sets:2,reps:30,restSeconds:10,timed:true}]});
 await page.evaluate(async()=>{localStorage.setItem('mingalar-locale','en');localStorage.setItem('mingalar-theme','light');localStorage.setItem('mingalar-music','pump');localStorage.setItem('mingalar-voice','on');for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())await caches.delete(k);});
 await page.setViewportSize({width:390,height:844});await page.reload();
 await page.locator('.ds-greeting').click();await page.getByRole('button',{name:'Tap to begin',exact:true}).waitFor();
 const before=await page.locator('.minimal-count').textContent();await page.waitForTimeout(1500);
 if(await page.locator('.minimal-count').textContent()!==before)throw Error('timer advanced before tap');
 if(!(await page.locator('.player-media video').evaluate(e=>e.paused)))throw Error('video plays before tap');
 await page.screenshot({path:base+'tap-to-begin.png'});
 await page.getByRole('button',{name:'Tap to begin',exact:true}).click();
 const samples=[];
 for(let i=0;i<60;i++){
  const s=await page.evaluate(()=>({phase:document.querySelector('.minimal-player').className,volume:window.__qaAudio.find(a=>a.src.includes('/audio/music/'))?.volume}));samples.push(s);
  if(s.phase.includes('phase-work')&&s.volume>0.5)break;
  await page.waitForTimeout(250);
 }
 if(!samples.some(s=>s.phase.includes('phase-ready'))||!samples.some(s=>s.phase.includes('phase-work')&&s.volume>0.5))throw Error('never reached work/full music '+JSON.stringify(samples.slice(-3)));
 if(samples.some(s=>s.phase.includes('phase-ready')&&s.volume>0.19))throw Error('music went loud during intro');
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 const result={gate:'PASS',quietIntro:'PASS',readySamples:samples.filter(s=>s.phase.includes('phase-ready')).length,ratios:[]};
 for(const ratio of ['5x4','4x5']){
  await page.route('**/media/video/vid-side-steps.mp4',r=>r.fulfill({path:base+'video-'+ratio+'.mp4',contentType:'video/mp4'}));
  await page.reload();await page.locator('.ds-greeting').click();await page.getByRole('button',{name:'Tap to begin',exact:true}).click();await page.getByRole('button',{name:'Pause',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.player-media video')?.videoWidth>0);
  for(const width of [320,390,430]){
   await page.setViewportSize({width,height:844});
   const m=await page.evaluate(()=>{const v=document.querySelector('.player-media video'),r=s=>document.querySelector(s).getBoundingClientRect();return {w:v.videoWidth,h:v.videoHeight,fit:getComputedStyle(v).objectFit,overflow:document.documentElement.scrollWidth>innerWidth,count:r('.minimal-caption').bottom,video:r('.player-media').top,videoEnd:r('.player-media').bottom,next:r('.progress-next').top,nextEnd:r('.progress-next').bottom};});
   const expected=ratio==='5x4'?1.25:0.8;
   if(Math.abs(m.w/m.h-expected)>0.01||m.fit!=='contain'||m.overflow||m.count>m.video||m.videoEnd>m.next||m.nextEnd>844)throw Error(JSON.stringify({ratio,width,m}));
   result.ratios.push({ratio,width,...m});await page.screenshot({path:base+'mobile-'+ratio+'-'+width+'.png'});
  }
  await page.unroute('**/media/video/vid-side-steps.mp4');
 }
 await page.evaluate(r=>window.__qaResult=r,result);
}

