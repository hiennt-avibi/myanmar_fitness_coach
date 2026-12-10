async (page) => {
 if(new URL(page.url()).hostname !== 'localhost') throw Error('Local disposable review only');
 await page.getByRole('checkbox',{name:'Gym · Phòng tập'}).uncheck();
 await page.getByRole('button',{name:'Lưu cấu hình'}).click();
 await page.getByText('Đã lưu. App áp dụng khi tải lại hoặc mở lại.').waitFor();
 await page.screenshot({path:'output/playwright/player-modes/cms-home-only.png'});
 const api=page.context().request;
 const boot=await (await api.get('http://localhost:3100/api/fitness/bootstrap')).json();
 if(boot.trainingModes.gym!==false)throw Error('home setting not applied');
 const denied=await api.post('http://localhost:3100/api/training/quick-plan',{data:{location:'gym',focus:'all',minutes:20}});if(denied.status()!==403)throw Error('gym preview bypass');
 await page.getByRole('checkbox',{name:'Home · Tập tại nhà'}).uncheck();
 if(await page.getByRole('button',{name:'Lưu cấu hình'}).isEnabled())throw Error('both off allowed');
 await page.getByRole('checkbox',{name:'Gym · Phòng tập'}).check();
 await page.getByRole('button',{name:'Lưu cấu hình'}).click();
 await page.getByText('Đã lưu. App áp dụng khi tải lại hoặc mở lại.').waitFor();
 const gym=await (await api.get('http://localhost:3100/api/fitness/bootstrap')).json();
 if(gym.profile.trainingLocation!=='gym'||gym.trainingModes.home!==false)throw Error('old home profile not adapted');
 await page.screenshot({path:'output/playwright/player-modes/cms-gym-only.png'});
 await page.getByRole('checkbox',{name:'Home · Tập tại nhà'}).check();
 await page.getByRole('button',{name:'Lưu cấu hình'}).click();
 await page.getByText('Đã lưu. App áp dụng khi tải lại hoặc mở lại.').waitFor();
}
