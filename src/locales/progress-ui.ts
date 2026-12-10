// Progress tab v3 (history, session detail, streak & badges). Burmese strings are provisional until a fluent reviewer approves them.
const en = {
  title: 'Progress', thisWeek: 'This week', weekLine: '{done} of {goal} workouts · {sets} sets',
  weekStreak: '{n}-week streak', streakSub: '{done}/{goal} this week · badges', openStreak: 'Open streak and badges',
  last12: 'Last 12 weeks', less: 'Less', more: 'More', dayCount: '{day}: {n} workouts', heatmapLabel: '{n} workouts in the last 12 weeks',
  history: 'History', empty: 'No finished workouts yet. Finished sessions will appear here.', workout: 'Workout',
  min: 'min', sets: 'sets', exercises: 'exercises', felt: 'felt: {v}', back: 'Back', loadError: 'Could not load your history. Try again.', retry: 'Try again',
  streakTitle: 'Streak & badges', zoneToday: 'Time zone: {tz} · {day} = Today', restNote: 'Planned rest days never break your streak.',
  changeDays: 'Change training days', sec: 's', nextDay: 'Next training day: {day}',
  badges: 'Badges', startNote: 'Complete a workout this week to start your streak.',
  weekAria: 'This week, {done} of {goal} workouts done', dayDone: 'training day, done', dayMissed: 'training day, missed',
  dayPlanned: 'training day, not done yet', dayRest: 'rest day', dayProtected: 'training day, protected',
};
const my: Record<keyof typeof en, string> = {
  title: 'တိုးတက်မှု', thisWeek: 'ဤအပတ်', weekLine: 'လေ့ကျင့်မှု {goal} ကြိမ်အနက် {done} ကြိမ် · {sets} sets',
  weekStreak: '{n} ပတ် ဆက်တိုက်', streakSub: 'ဤအပတ် {done}/{goal} · တံဆိပ်များ', openStreak: 'ဆက်တိုက်မှတ်တမ်းနှင့် တံဆိပ်များ ဖွင့်ရန်',
  last12: 'နောက်ဆုံး ၁၂ ပတ်', less: 'နည်း', more: 'များ', dayCount: '{day}: လေ့ကျင့်မှု {n} ကြိမ်', heatmapLabel: 'နောက်ဆုံး ၁၂ ပတ်တွင် လေ့ကျင့်မှု {n} ကြိမ်',
  history: 'မှတ်တမ်း', empty: 'ပြီးဆုံးသော လေ့ကျင့်မှု မရှိသေးပါ။ ပြီးဆုံးသည့် session များ ဤနေရာတွင် ပေါ်လာမည်။', workout: 'လေ့ကျင့်မှု',
  min: 'မိနစ်', sets: 'sets', exercises: 'လေ့ကျင့်ခန်း', felt: 'ခံစားချက်: {v}', back: 'နောက်သို့', loadError: 'မှတ်တမ်း မဖွင့်နိုင်ပါ။ ထပ်စမ်းပါ။', retry: 'ထပ်စမ်းရန်',
  streakTitle: 'ဆက်တိုက်မှတ်တမ်းနှင့် တံဆိပ်များ', zoneToday: 'အချိန်ဇုန်: {tz} · {day} = ယနေ့', restNote: 'စီစဉ်ထားသော အနားယူရက်များက ဆက်တိုက်မှတ်တမ်းကို မပျက်စေပါ။',
  changeDays: 'လေ့ကျင့်ရက်များ ပြောင်းရန်', sec: 'စက္ကန့်', nextDay: 'နောက်လေ့ကျင့်ရက်: {day}',
  badges: 'တံဆိပ်များ', startNote: 'ဆက်တိုက်မှတ်တမ်း စတင်ရန် ဤအပတ်တွင် လေ့ကျင့်မှု တစ်ခု ပြီးဆုံးပါ။',
  weekAria: 'ဤအပတ်၊ လေ့ကျင့်မှု {goal} ကြိမ်အနက် {done} ကြိမ် ပြီးပြီ', dayDone: 'လေ့ကျင့်ရက်၊ ပြီးပြီ', dayMissed: 'လေ့ကျင့်ရက်၊ လွတ်သွားသည်',
  dayPlanned: 'လေ့ကျင့်ရက်၊ မပြီးသေးပါ', dayRest: 'အနားယူရက်', dayProtected: 'လေ့ကျင့်ရက်၊ ကာကွယ်ထားသည်',
};
export const progressUi = { en, my };
