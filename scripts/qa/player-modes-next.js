async (page) => {
 if(new URL(page.url()).hostname !== 'localhost') throw Error('Local disposable review only');
 const button=page.locator('.progress-next');
 const before=await button.evaluate(e=>parseFloat(e.style.getPropertyValue('--next-p')));
 await page.locator('.player-bar button').last().click();
 await page.waitForTimeout(2500);
 const after=await button.evaluate(e=>parseFloat(e.style.getPropertyValue('--next-p')));
 await page.locator('.player-bar button').last().click();
 if(after<=before)throw Error('Next fill did not advance '+before+' -> '+after);
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:'output/playwright/player-modes/pink-next-running.png'});
}
