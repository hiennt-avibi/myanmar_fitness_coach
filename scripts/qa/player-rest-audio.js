async (page) => {
 await page.evaluate(async()=>{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())await caches.delete(k);});
 await page.reload();await page.locator('.ds-greeting').click();await page.getByRole('button',{name:'Tap to begin',exact:true}).click();
 await page.waitForTimeout(2200);await page.getByRole('button',{name:'Next',exact:true}).click();await page.locator('.rest-skip').waitFor();
 const volumes=[];
 for(let i=0;i<16;i++){volumes.push(await page.evaluate(()=>window.__qaAudio.find(a=>a.src.includes('/audio/music/'))?.volume));await page.waitForTimeout(250);}
 if(volumes.some(v=>v>0.19))throw Error('Rest intro got loud '+JSON.stringify(volumes));
 await page.getByRole('button',{name:'Skip rest',exact:true}).click();await page.waitForTimeout(2000);
 const full=await page.evaluate(()=>window.__qaAudio.find(a=>a.src.includes('/audio/music/'))?.volume);
 if(full<0.5)throw Error('music stayed low after next exercise began '+full);
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 await page.evaluate(r=>window.__qaRestResult=r,{result:'PASS',volumes,workVolume:full});
}
