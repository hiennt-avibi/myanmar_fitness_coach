// Personal tab (plan, day detail, edit plan, training schedule). Burmese is provisional until a fluent review.
const en = {
  title: 'Personal Plan', edit: 'Edit', planName: '4-Week {goal} Plan', weekOf: 'Week {w} of {m} · {d}/{t} done', weekOnly: 'Week {w} of {m}', change: 'Change', todayTag: 'Today', upcoming: 'Upcoming', doneTag: 'Done', lockedTag: 'Opens later',
  today: 'today', done: 'done', locked: 'opens later', startNow: 'Start now', again: 'Repeat workout', backPlan: 'Back to plan', doneNote: 'Done. Finished days stay as they were.',
  finishPrevious: 'Finish Day {n} first',
  myProgrammes: 'My programmes', buildWorkout: 'Build a workout', programNote: 'One programme is active at a time. Today and Your plan follow it.', backToPlan: 'Back to Your plan', activeProgramme: 'Active programme', otherProgrammes: 'Other programmes', active: 'Active', useThis: 'Use this', viewThisWeek: 'View this week',
  gymNotice: 'New-to-gym uses gym machines, so your training place will switch to Gym.', gymSwitch: 'Switch to Gym', dayPush: 'Push', dayPull: 'Pull',
  swapSheetHint: 'Same muscle group, fits {place}.', swapDone: 'Done', noDays: 'No training days this week.',
  editTitle: 'Edit plan', editIntro: 'Change your goal, level, focus and workout length. Changes apply from today; finished days stay as they were.',
  goal: 'Goal', level: 'Fitness level', focus: 'Focus area', focusHint: 'Optional. Pick up to 3.', duration: 'Workout duration',
  durationHint: 'Each training day keeps its muscle focus.', changeDays: 'Change training days', daysSummary: '{days} · {n} workouts a week',
  saveChanges: 'Save changes', saved: 'Plan updated from today.',
  scheduleTitle: 'Training schedule', scheduleIntro: 'The only place for your training days. Your plan, streak and water goal follow it.',
  trainingDays: 'Training days', perWeek: 'workouts per week', restDays: 'rest days', timezone: 'Time zone',
  timezoneNote: 'Your plan, streak and reminders use Myanmar time.', daysRule: 'Pick 1 to 6 days. Keep at least one rest day.', pickOneDay: 'Pick at least one day.', keepRestDay: 'Keep at least one rest day.', save: 'Save', daysSaved: 'Training days saved.',
};
export type PersonalText = typeof en;
const my: PersonalText = {
  title: 'ကိုယ်ပိုင် အစီအစဉ်', edit: 'ပြင်မည်', planName: '၄ ပတ် {goal} အစီအစဉ်', weekOf: 'အပတ် {w} / {m} · {d}/{t} ပြီး', weekOnly: 'အပတ် {w} / {m}', change: 'ပြောင်းရန်', todayTag: 'ယနေ့', upcoming: 'လာမည်', doneTag: 'ပြီးပြီ', lockedTag: 'နောက်မှ ဖွင့်မည်',
  today: 'ယနေ့', done: 'ပြီးပြီ', locked: 'နောက်မှ ဖွင့်မည်', startNow: 'ယခု စမည်', again: 'ထပ်လုပ်မည်', backPlan: 'အစီအစဉ်သို့ ပြန်ရန်', doneNote: 'ပြီးပါပြီ။ ပြီးသွားသော ရက်များ မပြောင်းပါ။',
  finishPrevious: 'နေ့ {n} ကို အရင် ပြီးအောင်လုပ်ပါ',
  myProgrammes: 'ကျွန်ုပ်၏ အစီအစဉ်များ', buildWorkout: 'လေ့ကျင့်ခန်း ကိုယ်တိုင်ဖန်တီးရန်', programNote: 'တစ်ကြိမ်တွင် အစီအစဉ်တစ်ခုသာ အသုံးပြုသည်။ ယနေ့နှင့် သင့်အစီအစဉ်က ၎င်းကို လိုက်နာသည်။', backToPlan: 'သင့်အစီအစဉ်သို့ ပြန်ရန်', activeProgramme: 'အသုံးပြုနေသော အစီအစဉ်', otherProgrammes: 'အစီအစဉ် အခြားများ', active: 'အသုံးပြုနေသည်', useThis: 'ဤအစီအစဉ် သုံးမည်', viewThisWeek: 'ဤအပတ် ကြည့်မည်',
  gymNotice: 'Gym အသစ်သည် စက်များဖြင့် လေ့ကျင့်သောကြောင့် လေ့ကျင့်မည့်နေရာကို Gym သို့ ပြောင်းပါမည်။', gymSwitch: 'Gym သို့ ပြောင်းမည်', dayPush: 'Push', dayPull: 'Pull',
  swapSheetHint: 'ကြွက်သားအုပ်စု တူသည်၊ {place} တွင် လုပ်နိုင်သည်။', swapDone: 'ပြီးပါပြီ', noDays: 'ဤအပတ်တွင် လေ့ကျင့်ရက် မရှိပါ။',
  editTitle: 'အစီအစဉ် ပြင်ရန်', editIntro: 'ပန်းတိုင်၊ အဆင့်၊ အာရုံစိုက်နေရာနှင့် လေ့ကျင့်ချိန်ကို ပြောင်းပါ။ ယနေ့မှစ၍ သက်ရောက်ပြီး ပြီးသွားသော ရက်များ မပြောင်းပါ။',
  goal: 'ပန်းတိုင်', level: 'ကြံ့ခိုင်မှု အဆင့်', focus: 'အာရုံစိုက်မည့် နေရာ', focusHint: 'မဖြစ်မနေ မဟုတ်ပါ။ ၃ ခုအထိ ရွေးနိုင်သည်။', duration: 'လေ့ကျင့်ချိန်',
  durationHint: 'လေ့ကျင့်ရက်တိုင်း ၎င်း၏ ကြွက်သား အာရုံကို ဆက်ထားသည်။', changeDays: 'လေ့ကျင့်ရက်များ ပြောင်းမည်', daysSummary: '{days} · တစ်ပတ် {n} ကြိမ်',
  saveChanges: 'ပြောင်းလဲမှုများ သိမ်းမည်', saved: 'ယနေ့မှစ၍ အစီအစဉ် ပြောင်းပြီးပါပြီ။',
  scheduleTitle: 'လေ့ကျင့်ရက် အချိန်ဇယား', scheduleIntro: 'လေ့ကျင့်ရက်များကို ဤနေရာတစ်ခုတည်းတွင် သတ်မှတ်ပါ။ အစီအစဉ်၊ streak နှင့် ရေသောက်ပန်းတိုင်တို့ လိုက်ပြောင်းသည်။',
  trainingDays: 'လေ့ကျင့်ရက်များ', perWeek: 'တစ်ပတ် လေ့ကျင့်ကြိမ်', restDays: 'အနားယူရက်', timezone: 'စံတော်ချိန်ဇုန်',
  timezoneNote: 'အစီအစဉ်၊ streak နှင့် သတိပေးချက်များသည် မြန်မာစံတော်ချိန်ကို သုံးသည်။', daysRule: '၁ ရက်မှ ၆ ရက်အထိ ရွေးပါ။ အနားယူရက် အနည်းဆုံး တစ်ရက် ထားပါ။', save: 'သိမ်းမည်', pickOneDay: 'အနည်းဆုံး တစ်ရက် ရွေးပါ။', keepRestDay: 'အနားယူရက် အနည်းဆုံး တစ်ရက် ထားပါ။', daysSaved: 'လေ့ကျင့်ရက်များ သိမ်းပြီးပါပြီ။',
};
export const personalUi = { en, my };
