// Personal tab (plan, day detail, edit plan, training schedule). Burmese is provisional until a fluent review.
const en = {
  title: 'Personal Plan', edit: 'Edit', planName: '4-Week {goal} Plan', weekOf: 'Week {w} of {m} · {d}/{t} done', weekOnly: 'Week {w} of {m}', change: 'Change', todayTag: 'Today', upcoming: 'Upcoming', doneTag: 'Done', lockedTag: 'Opens later',
  today: 'today', done: 'done', locked: 'opens later', startNow: 'Start now', again: 'Do it again', changeProgramme: 'Change programme',
  more: 'More ways to train', savedPlans: 'My saved plans', savedPlansHint: 'Plans you made or saved.',
  buildOwn: 'Build your own workout', buildOwnHint: 'Pick your own moves, sets and reps.',
  swapSheetHint: 'Same muscle group, fits {place}.', cancel: 'Cancel', noDays: 'No training days this week.',
  editTitle: 'Edit plan', editIntro: 'Change your goal, level, focus and workout length. Changes apply from today; finished days stay as they were.',
  goal: 'Goal', level: 'Fitness level', focus: 'Focus area', focusHint: 'Optional. Pick up to 3.', duration: 'Workout duration',
  durationHint: 'Each training day keeps its muscle focus.', changeDays: 'Change training days', daysSummary: '{days} · {n} workouts a week',
  saveChanges: 'Save changes', saved: 'Plan updated from today.',
  scheduleTitle: 'Training schedule', scheduleIntro: 'The only place for your training days. Your plan, streak and water goal follow it.',
  trainingDays: 'Training days', perWeek: 'workouts per week', restDays: 'rest days', timezone: 'Time zone',
  timezoneNote: 'Your plan, streak and reminders use Myanmar time.', daysRule: 'Pick 1 to 6 days. Keep at least one rest day.', save: 'Save', daysSaved: 'Training days saved.',
};
export type PersonalText = typeof en;
const my: PersonalText = {
  title: 'ကိုယ်ပိုင် အစီအစဉ်', edit: 'ပြင်မည်', planName: '၄ ပတ် {goal} အစီအစဉ်', weekOf: 'အပတ် {w} / {m} · {d}/{t} ပြီး', weekOnly: 'အပတ် {w} / {m}', change: 'ပြောင်းရန်', todayTag: 'ယနေ့', upcoming: 'လာမည်', doneTag: 'ပြီးပြီ', lockedTag: 'နောက်မှ ဖွင့်မည်',
  today: 'ယနေ့', done: 'ပြီးပြီ', locked: 'နောက်မှ ဖွင့်မည်', startNow: 'ယခု စမည်', again: 'ထပ်လုပ်မည်', changeProgramme: 'အစီအစဉ် ပြောင်းမည်',
  more: 'အခြား လေ့ကျင့်နည်းများ', savedPlans: 'သိမ်းထားသော အစီအစဉ်များ', savedPlansHint: 'သင်ပြုလုပ် သို့မဟုတ် သိမ်းထားသော အစီအစဉ်များ။',
  buildOwn: 'ကိုယ်ပိုင် workout ပြုလုပ်မည်', buildOwnHint: 'လှုပ်ရှားမှု၊ set နှင့် rep ကို ကိုယ်တိုင် ရွေးပါ။',
  swapSheetHint: 'ကြွက်သားအုပ်စု တူသည်၊ {place} တွင် လုပ်နိုင်သည်။', cancel: 'မလုပ်တော့ပါ', noDays: 'ဤအပတ်တွင် လေ့ကျင့်ရက် မရှိပါ။',
  editTitle: 'အစီအစဉ် ပြင်ရန်', editIntro: 'ပန်းတိုင်၊ အဆင့်၊ အာရုံစိုက်နေရာနှင့် လေ့ကျင့်ချိန်ကို ပြောင်းပါ။ ယနေ့မှစ၍ သက်ရောက်ပြီး ပြီးသွားသော ရက်များ မပြောင်းပါ။',
  goal: 'ပန်းတိုင်', level: 'ကြံ့ခိုင်မှု အဆင့်', focus: 'အာရုံစိုက်မည့် နေရာ', focusHint: 'မဖြစ်မနေ မဟုတ်ပါ။ ၃ ခုအထိ ရွေးနိုင်သည်။', duration: 'လေ့ကျင့်ချိန်',
  durationHint: 'လေ့ကျင့်ရက်တိုင်း ၎င်း၏ ကြွက်သား အာရုံကို ဆက်ထားသည်။', changeDays: 'လေ့ကျင့်ရက်များ ပြောင်းမည်', daysSummary: '{days} · တစ်ပတ် {n} ကြိမ်',
  saveChanges: 'ပြောင်းလဲမှုများ သိမ်းမည်', saved: 'ယနေ့မှစ၍ အစီအစဉ် ပြောင်းပြီးပါပြီ။',
  scheduleTitle: 'လေ့ကျင့်ရက် အချိန်ဇယား', scheduleIntro: 'လေ့ကျင့်ရက်များကို ဤနေရာတစ်ခုတည်းတွင် သတ်မှတ်ပါ။ အစီအစဉ်၊ streak နှင့် ရေသောက်ပန်းတိုင်တို့ လိုက်ပြောင်းသည်။',
  trainingDays: 'လေ့ကျင့်ရက်များ', perWeek: 'တစ်ပတ် လေ့ကျင့်ကြိမ်', restDays: 'အနားယူရက်', timezone: 'စံတော်ချိန်ဇုန်',
  timezoneNote: 'အစီအစဉ်၊ streak နှင့် သတိပေးချက်များသည် မြန်မာစံတော်ချိန်ကို သုံးသည်။', daysRule: '၁ ရက်မှ ၆ ရက်အထိ ရွေးပါ။ အနားယူရက် အနည်းဆုံး တစ်ရက် ထားပါ။', save: 'သိမ်းမည်', daysSaved: 'လေ့ကျင့်ရက်များ သိမ်းပြီးပါပြီ။',
};
export const personalUi = { en, my };
