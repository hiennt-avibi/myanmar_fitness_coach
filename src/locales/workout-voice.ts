// Spoken workout cues, music picker and start-bar labels. Burmese is provisional until reviewed by a fluent speaker.
export const workoutVoice = {
  en: {
    tapToBegin: 'Tap to begin', prev: 'Prev', takeRest: 'Take a rest', nextMovement: 'Next movement ({a}/{b})',
    startsIn: '{name} starts in',
    encourage:'Keep breathing. Maintain your pace.',
    volume:'Volume',
    go: 'Go!',
    switchSide: 'Switch sides',
    rest: 'Rest. Stretch and relax.',
    nextUp: 'Next: {name}',
    getReady: 'Get ready. Next: {name}',
    done: 'Workout complete. Great job!',
    music: 'Music',
    musicTitle: 'Background music',
    noMusic: 'No music',
    preview: 'Preview',
    ok: 'OK',
    musicDone: 'Done',
    credit: 'Music by Kevin MacLeod (incompetech.com), licensed CC BY 3.0.',
    tryThis: 'Try this',
    setTitle: 'Make it a set',
    setHint: '{n} exercises · about {min} min',
    startSet: 'Start set',
    voiceOn: 'Voice guide on',
    voiceOff: 'Voice guide off',
  },
  my: {
    tapToBegin: 'စတင်ရန် နှိပ်ပါ', prev: 'ယခင်', takeRest: 'ခဏ အနားယူပါ', nextMovement: 'နောက်လှုပ်ရှားမှု ({a}/{b})',
    encourage:'အသက်ကို ပုံမှန်ရှူပါ။',
    volume:'အသံအတိုးအကျယ်',
    startsIn: '{name} စတင်ပါမည်',
    go: 'စတင်ပါ',
    switchSide: 'ဘက်ပြောင်းပါ',
    rest: 'ခဏနားပါ။ ကြွက်သားဆန့်ပြီး အနားယူပါ။',
    nextUp: 'နောက်တစ်ခု {name}',
    getReady: 'အသင့်ပြင်ပါ။ နောက်တစ်ခု {name}',
    done: 'လေ့ကျင့်ခန်း ပြီးဆုံးပါပြီ။ အရမ်းတော်ပါတယ်။',
    music: 'ဂီတ',
    musicTitle: 'နောက်ခံ ဂီတ',
    noMusic: 'ဂီတ မဖွင့်ပါ',
    preview: 'နားထောင်ရန်',
    ok: 'OK',
    musicDone: 'ပြီးပါပြီ',
    credit: 'Music by Kevin MacLeod (incompetech.com), licensed CC BY 3.0.',
    tryThis: 'ဒီလေ့ကျင့်ခန်း စမ်းမည်',
    setTitle: 'အစုံလိုက် လေ့ကျင့်မည်',
    setHint: 'လေ့ကျင့်ခန်း {n} ခု · ခန့်မှန်း {min} မိနစ်',
    startSet: 'စတင်မည်',
    voiceOn: 'အသံလမ်းညွှန် ဖွင့်ထားသည်',
    voiceOff: 'အသံလမ်းညွှန် ပိတ်ထားသည်',
  },
} as const;
export type VoiceKey = keyof typeof workoutVoice.en;
export const voiceLine = (lang: 'en' | 'my', key: VoiceKey, vars: Record<string, string | number> = {}) =>
  Object.entries(vars).reduce<string>((s, [k, v]) => s.replaceAll(`{${k}}`, String(v)), workoutVoice[lang][key]);

// Home "today" strip: water + streak + week. Burmese provisional.
export const homeToday = {
  en: { water: 'Water', addGlass: '+250 ml', waterLow: 'Only {ml} ml of water so far today. Drink a glass now.', waterDone: 'Water goal reached today. Nice work!', streak: 'day streak', week: 'this week', today: 'Today' },
  my: { water: 'ရေ', addGlass: '+250 ml', waterLow: 'ယနေ့ ရေ {ml} မီလီလီတာသာ သောက်ရသေးသည်။ ယခု ရေတစ်ခွက် သောက်ပါ။', waterDone: 'ယနေ့ ရေသောက်ပန်းတိုင် ပြည့်ပါပြီ။ တော်ပါတယ်။', streak: 'ရက် ဆက်တိုက်', week: 'ဒီအပတ်', today: 'ယနေ့' },
} as const;

// AI coach note shown above suggested moves that fall outside the personal plan's limits. Burmese provisional.
export const coachWarn = {
  en: { outside: 'These moves are outside your plan (level or limits you set). Go slower, keep good form and stop if anything hurts.', harder: 'This move is harder than your current level. Try fewer reps first and stop if anything hurts.' },
  my: { outside: 'ဤလေ့ကျင့်ခန်းများသည် သင့်အစီအစဉ် (အဆင့် သို့မဟုတ် ကန့်သတ်ချက်) ပြင်ပ ဖြစ်သည်။ ဖြည်းဖြည်းလုပ်ပါ၊ ပုံစံမှန်ထားပါ၊ နာကျင်ပါက ချက်ချင်းရပ်ပါ။', harder: 'ဤလေ့ကျင့်ခန်းသည် သင့်လက်ရှိအဆင့်ထက် ခက်သည်။ အရေအတွက် နည်းနည်းဖြင့် စတင်ပြီး နာကျင်ပါက ရပ်ပါ။' },
} as const;

// AI coach load advice for gym moves (general guidance, not individual medical advice). Burmese provisional.
export const coachLoad = {
  en: { pick: 'Gym tip: pick a weight you can lift 12–15 times with clean form. If the last 2 reps feel easy, add 2.5 kg next set; if form breaks, go lighter.', suggested: 'Suggested {kg} kg' },
  my: { pick: 'Gym အကြံ: ပုံစံမှန်ဖြင့် ၁၂–၁၅ ကြိမ် ပြုလုပ်နိုင်သော အလေးချိန်ကို ရွေးပါ။ နောက်ဆုံး ၂ ကြိမ် ပေါ့နေပါက နောက်အကျော့တွင် ၂.၅ ကီလို တိုးပါ၊ ပုံစံပျက်ပါက လျှော့ပါ။', suggested: 'အကြံပြု {kg} ကီလို' },
} as const;

// Session length picker on workout intro screens + coach note when it is longer than the plan's safe start.
// "Workouts for you" choices on the intro screen (Burmese provisional)
export const freeChoice = {
  en: { level: 'Intensity', light: 'Light', medium: 'Medium', hard: 'Hard', shuffle: 'Change moves', shuffleDone: 'No more changes today', ai: 'Moves arranged by the AI coach', planOverlap: 'You already trained these muscles in your plan today. These are extra, different moves, so go easy.' },
  my: { level: 'ပြင်းအား', light: 'ပေါ့', medium: 'အလယ်အလတ်', hard: 'ပြင်း', shuffle: 'လေ့ကျင့်ခန်း ပြောင်းရန်', shuffleDone: 'ယနေ့ ထပ်ပြောင်း၍ မရတော့ပါ', ai: 'AI နည်းပြက စီစဉ်ပေးထားသည်', planOverlap: 'ယနေ့ သင့်အစီအစဉ်တွင် ဤကြွက်သားများကို လေ့ကျင့်ပြီးပါပြီ။ ဤသည်မှာ အပိုနှင့် မတူသော လေ့ကျင့်ခန်းများ ဖြစ်၍ ဖြည်းဖြည်း လုပ်ပါ။' },
} as const;

// Quick workout detail (v3 design w3/w4). Burmese provisional.
export const quickDetail = {
  en: { quick: 'Quick workout', setting: 'Duration · Intensity', change: 'Change', forLevel: 'Sets and reps for your fitness level.', sheetTitle: 'Duration & intensity', duration: 'Duration', apply: 'Apply', more: 'See {n} more moves', arranging: 'The AI coach is picking new moves…' },
  my: { quick: 'အမြန် လေ့ကျင့်ခန်း', setting: 'ကြာချိန် · ပြင်းအား', change: 'ပြောင်းရန်', forLevel: 'သင့်ကြံ့ခိုင်မှုအဆင့်အတွက် အစုံနှင့် အကြိမ်ရေ။', sheetTitle: 'ကြာချိန်နှင့် ပြင်းအား', duration: 'ကြာချိန်', apply: 'အတည်ပြုရန်', more: 'နောက်ထပ် လှုပ်ရှားမှု {n} ခု ကြည့်ရန်', arranging: 'AI နည်းပြက လှုပ်ရှားမှုအသစ်များ ရွေးနေပါသည်…' },
} as const;

export const lengthPick = {
  en: { label: 'Workout length', longer: 'Your plan starts shorter for now. This longer session follows the time you chose. Take extra breaks if you need them.' },
  my: { label: 'လေ့ကျင့်ချိန်', longer: 'သင့်အစီအစဉ်က ယခုအချိန်တွင် တိုတိုဖြင့် စတင်သည်။ ဤပိုရှည်သော အစီအစဉ်သည် သင်ရွေးသည့်အချိန်အတိုင်း ဖြစ်သည်။ လိုအပ်ပါက ပိုအနားယူပါ။' },
} as const;

// Countdown numbers as words, so a device voice never falls back to reading digits in another system language.
export const WORKOUT_COUNT_REVISION = 'words-20261113';
export const countWords = {
  en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
  my: ['သုည', 'တစ်', 'နှစ်', 'သုံး', 'လေး', 'ငါး', 'ခြောက်', 'ခုနစ်', 'ရှစ်', 'ကိုး', 'တစ်ဆယ်'],
} as const;

// One plan day per calendar day. Burmese provisional.
export const planLock = {
  en: { badge: 'Opens tomorrow', again: 'Train again', missed: 'You missed {n} plan day(s). Day {d} is still waiting for you, catch up today. You can do both the missed day and today.', locked: 'Great work today. Day {n} opens tomorrow so your body can recover. Free workouts are open anytime.', free: 'Free workouts' },
  my: { badge: 'မနက်ဖြန် ဖွင့်မည်', again: 'ထပ်လေ့ကျင့်မည်', missed: 'အစီအစဉ်နေ့ {n} ရက် လွတ်သွားပါပြီ။ နေ့ {d} က စောင့်နေဆဲပါ၊ ယနေ့ ပြန်လိုက်လုပ်ပါ။ လွတ်သွားသောနေ့နှင့် ယနေ့အတွက် နှစ်ခုလုံး လုပ်နိုင်ပါသည်။', locked: 'ယနေ့ အရမ်းတော်ပါတယ်။ ခန္ဓာကိုယ် ပြန်လည်နားနိုင်ရန် နေ့ {n} ကို မနက်ဖြန် ဖွင့်ပါမည်။ လွတ်လပ်သော လေ့ကျင့်ခန်းများကို အချိန်မရွေး လုပ်နိုင်ပါသည်။', free: 'လွတ်လပ်သော လေ့ကျင့်ခန်းများ' },
} as const;

// Safety note for users who reported heart, chest pain, dizziness or pregnancy (never a block). Burmese provisional.
export const healthNote = {
  en: 'You told us about a health condition. Train gently, keep talking pace, and stop right away if you feel chest pain, dizziness or shortness of breath. Check with your doctor about exercise.',
  my: 'သင် ကျန်းမာရေး အခြေအနေတစ်ခု ပြောထားပါသည်။ ဖြည်းဖြည်း လေ့ကျင့်ပါ၊ စကားပြောနိုင်သည့် အရှိန်ထားပါ၊ ရင်ဘတ်နာ၊ မူးဝေ သို့မဟုတ် အသက်ရှူကျပ်ပါက ချက်ချင်း ရပ်ပါ။ လေ့ကျင့်ခန်းအကြောင်း ဆရာဝန်နှင့် တိုင်ပင်ပါ။',
} as const;

// AI-coach congratulations with the confetti burst. Burmese provisional.
export const cheers = {
  en: { workout: 'Workout complete! Brilliant effort today, I am proud of you.', water: 'Water goal reached today! Your body thanks you.', week: 'Every session this week is done! Amazing consistency.', streak: '{n}-day streak! Keep the flame going.', close: 'Thanks, coach!', xp: '+{xp} XP' },
  my: { workout: 'လေ့ကျင့်မှု ပြီးဆုံးပါပြီ! ယနေ့ အရမ်းကြိုးစားခဲ့တယ်၊ ဂုဏ်ယူပါတယ်။', water: 'ယနေ့ ရေသောက်ပန်းတိုင် ပြည့်ပါပြီ! ခန္ဓာကိုယ်က ကျေးဇူးတင်နေပါတယ်။', week: 'ဒီအပတ် လေ့ကျင့်မှုအားလုံး ပြီးပါပြီ! အရမ်းတော်ပါတယ်။', streak: '{n} ရက် ဆက်တိုက်! မီးတောက်ကို ဆက်ထိန်းပါ။', close: 'ကျေးဇူးပါ နည်းပြ!', xp: '+{xp} XP' },
} as const;

// Welcome screen before onboarding. Burmese provisional.
export const welcome = {
  en: { hi: 'Mingalaba!', title: 'Your personal fitness coach', lead: 'Answer a few quick questions to get a workout plan that fits you.', go: 'Get started' },
  my: { hi: 'မင်္ဂလာပါ!', title: 'သင့်ကိုယ်ပိုင် ကြံ့ခိုင်ရေး နည်းပြ', lead: 'မေးခွန်း အနည်းငယ် ဖြေပြီး သင်နှင့် ကိုက်ညီသော လေ့ကျင့်ရေး အစီအစဉ် ရယူပါ။', go: 'စတင်မည်' },
} as const;

// PT plan-generation overlay. Burmese provisional.
export const planGen = {
  en: { firstTitle: "Building your plan", nextTitle: "Planning your next week", firstSay: "Hi! I am creating a training plan that fits you. This takes a moment.", nextSay: "Great week! I am using your results to plan next week.",
    prepare: "Reading your profile", thinking: "Choosing exercises and timing", checking: "Checking safety and length", saving: "Saving your plan", done: "Your plan is ready!", doneSay: "All set. Your new plan is ready, let us go!",
    failed: "Your plan is ready", failedSay: "I prepared your plan with our standard program. You can start now.", open: "See my plan", later: "Later" },
  my: { firstTitle: "သင့်အစီအစဉ် ပြင်ဆင်နေသည်", nextTitle: "နောက်အပတ် အစီအစဉ် ပြင်ဆင်နေသည်", firstSay: "မင်္ဂလာပါ! သင်နဲ့ ကိုက်ညီတဲ့ လေ့ကျင့်ရေး အစီအစဉ် ဖန်တီးနေပါတယ်။ ခဏစောင့်ပါ။", nextSay: "ဒီအပတ် အရမ်းတော်ပါတယ်! သင့်ရလဒ်တွေနဲ့ နောက်အပတ်ကို စီစဉ်နေပါတယ်။",
    prepare: "သင့်အချက်အလက် ဖတ်နေသည်", thinking: "လေ့ကျင့်ခန်းနှင့် အချိန် ရွေးနေသည်", checking: "ဘေးကင်းမှုနှင့် ကြာချိန် စစ်နေသည်", saving: "အစီအစဉ် သိမ်းနေသည်", done: "သင့်အစီအစဉ် အဆင်သင့်ပါ!", doneSay: "အားလုံး ပြီးပါပြီ။ အစီအစဉ်သစ် အဆင်သင့်ဖြစ်ပါပြီ။",
    failed: "သင့်အစီအစဉ် အဆင်သင့်ပါ", failedSay: "စံအစီအစဉ်ဖြင့် ပြင်ဆင်ပေးထားပါတယ်။ ယခု စတင်နိုင်ပါပြီ။", open: "အစီအစဉ် ကြည့်မည်", later: "နောက်မှ" },
} as const;
