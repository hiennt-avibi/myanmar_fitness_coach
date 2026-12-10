// Packages / credits UI (Burmese is provisional until a fluent review).
import type { CreditAction, FeatureKey } from '@/shared/billing';

type Text = {
  publicTitle: string; publicBody: string; signIn: string; loadFailed: string; retry: string; viewPrices: string;
  total: string; free: string; yourPlan: string; until: string; title: string; subtitle: string;
  credits: string; creditsShort: (n: number) => string; creditsLeft: string; freeToday: (n: number, of: number) => string; freeOnce: (n: number) => string; freeLeft: (n: number, of: number) => string; fromPackage: string; fromTopup: string;
  perDay: string; perPeriod: (days: number) => string; day: (n: number) => string; renews: string; oneTime: string;
  compare: string; choose: string; recommended: string; topups: string; topupHint: string; creditRule: string; alwaysFree: string;
  cta: (name: string, price: string) => string; ctaBoth: (price: string) => string; ctaNone: string; demo: string;
  locked: string; seePlans: string; lockedBody: string; noCredits: string; noCreditsBody: string; coachExpired: (name: string, date: string) => string; coachNoCredits: string; coachNoCreditsOnce: string; upgradePlan: string; coachEnding: (name: string, date: string) => string; buyCredits: string; renew: string; daysLeft: (n: number) => string; endsOn: (date: string) => string; freeDaily: (n: number) => string; myPlan: string; costLine: (n: number) => string;
  planRow: string; planBasic: (n: number) => string; planFull: string; basicPlanTag: (n: number) => string;
  congratsTitle: (name: string) => string; congratsCoach: string; congratsUntil: (d: string) => string; congratsCredits: (n: string) => string; congratsUnlocked: string; congratsStart: string; congratsLater: string; buyFailed: string;
  confirmTitle: string; confirmPay: string; confirmBody: (credits: string, days: string, renew: string) => string; confirmBtn: string; back: string; history: string; historyEmpty: string; granted: string;
  prizeBanner: (pool: string) => string; prizeTitle: string; prizeSub: string; prizeYou: (rank: number, xp: string) => string; prizeJoin: string; prizeRules: string; prizeRule: { workout: string; water: string; streak7: string; monthlyPackage: string }; prizeResets: (d: string) => string; prizeEmpty: string; xp: string; premiumMove: string;
  features: Record<FeatureKey, string>; actions: Record<CreditAction, string>; freeItems: string[]; close: string;
};
export const plansUi: Record<'en' | 'my', Text> = {
  en: {
    publicTitle: 'Explore plans before signing in',
    publicBody: 'You can view prices and choose a plan or extra credits without signing in. Sign in when you are ready to continue.',
    signIn: 'Sign in to continue', loadFailed: 'Prices could not be loaded. Please try again.', retry: 'Try again', viewPrices: 'Back to plans & prices',
    total: 'Total selected',
    free: 'Free', yourPlan: 'Your plan', until: 'Until', title: 'Plans & credits', subtitle: 'Workouts are free every day. AI coach actions use credits.',
    credits: 'AI credits', creditsShort: n => `${n}`, creditsLeft: 'Credits left', freeToday: (n, of) => `${n} of ${of} free today`, freeOnce: n => `${n} free credits to start`, freeLeft: (n, of) => `${n} of ${of} free left`, fromPackage: 'Package', fromTopup: 'Extra',
    perDay: '/ day', perPeriod: d => d === 1 ? 'per day' : `for ${d} days`, day: n => n === 1 ? '1 day' : `${n} days`, renews: 'Renews automatically', oneTime: 'One payment',
    compare: 'What each package includes', choose: 'Choose a package', recommended: 'Best value', topups: 'Need more credits?', topupHint: 'Buy on demand, no commitment.',
    creditRule: '1 credit = 1 AI coach action: a coach reply, a plan update or a progress review.', alwaysFree: 'Always free',
    cta: (name, price) => `Choose ${name} · ${price}`, ctaBoth: price => `Pay ${price}`, ctaNone: 'Choose a package or credits', demo: 'Mytel payment opens at launch. This is a preview.',
    locked: 'Premium', seePlans: 'See plans', lockedBody: 'Your package does not include this. Choose a package that does.',
    noCredits: 'Out of AI credits', noCreditsBody: 'Free credits come back tomorrow, or choose a package for more.',
    coachExpired: (name, date) => `Your ${name} package ended on ${date}. Renew it to get its credits and features back.`,
    coachNoCredits: 'You have used all your AI credits. Buy more credits to keep using AI; free credits come back tomorrow.',
    coachNoCreditsOnce: 'You have used all your AI credits. Buy more credits or upgrade your plan to keep using AI.', upgradePlan: 'Upgrade plan',
    coachEnding: (name, date) => `Your ${name} package ends on ${date}. Unused package credits end with it, so renew to keep going.`,
    buyCredits: 'Buy credits', renew: 'Renew package', daysLeft: n => n === 1 ? '1 day left' : `${n} days left`, endsOn: date => `Ends ${date}`,
    freeDaily: n => `${n} free credits every day`, myPlan: 'My plan', costLine: n => n === 1 ? 'Uses 1 credit' : `Uses ${n} credits`,
    planRow: 'Workout plan', planBasic: n => `Basic · ${n} moves`, planFull: 'Full', basicPlanTag: n => `Basic plan · ${n} moves a day`,
    congratsTitle: n => `Welcome to ${n}!`, congratsCoach: 'Great choice! I have your new plan ready. Let’s train a little stronger every day.', congratsUntil: d => `Active until ${d}`, congratsCredits: n => `+${n} AI credits`, congratsUnlocked: 'Now unlocked', congratsStart: 'Start training', congratsLater: 'Close', buyFailed: 'Could not activate the package. Please try again.',
    confirmTitle: 'Confirm with Mytel', confirmPay: 'Paid from your Mytel balance. No card, no OTP.', confirmBody: (c, d, r) => `${c} AI credits · ${d} · ${r}`, confirmBtn: 'Confirm', back: 'Back', history: 'Credit history', historyEmpty: 'No credit use yet.', granted: 'Package',
    prizeBanner: p => `Paid subscribers join the monthly cash prize: ${p}`, prizeTitle: 'Monthly prize', prizeSub: 'The 5 paid subscribers with the most XP this month win cash.', prizeYou: (r, x) => `You are #${r} · ${x} XP`, prizeJoin: 'Choose a package to join', prizeRules: 'How to earn XP', prizeRule: { workout: 'Each completed workout (once a day)', water: 'Daily water goal reached', streak7: 'Each 7-day workout streak', monthlyPackage: 'Monthly package bonus' }, prizeResets: d => `Board resets on ${d}`, prizeEmpty: 'No subscribers on the board yet.', xp: 'XP', premiumMove: 'Premium move',
    features: { gym: 'Gym workouts, gym plan and New to the gym', ai_coach: 'AI coach chat', ai_plan: 'AI weekly plan updates', progress_review: 'AI weekly progress review', workout_groups: 'All “Workouts for you” groups', workout_options: 'Change moves, Light / Hard', progress_charts: 'Detailed progress charts', custom_workout: 'Build your own workout', meal_ai: 'AI meal photo and food log', full_library: 'Full exercise library (Premium moves)', full_workout: 'All 6 moves in every free workout' },
    actions: { ai_coach: 'Coach reply', ai_plan: 'Plan update', progress_review: 'Progress review', meal_photo: 'Meal photo', food_parse: 'Food log by text', sets_parse: 'Sets by text', workout_pick: 'AI workout pick' },
    freeItems: ['Workouts and videos', 'Burmese voice countdown', 'Water, streaks and badges'], close: 'Close',
  },
  my: {
    publicTitle: 'အကောင့်မဝင်ဘဲ အစီအစဉ်များကို ကြည့်ပါ',
    publicBody: 'အကောင့်မဝင်ဘဲ ဈေးနှုန်းများကြည့်ပြီး အစီအစဉ် သို့မဟုတ် ခရက်ဒစ် ရွေးနိုင်ပါသည်။ ဆက်လုပ်ရန် အကောင့်ဝင်ပါ။',
    signIn: 'ဆက်လုပ်ရန် အကောင့်ဝင်ပါ', loadFailed: 'ဈေးနှုန်းများ မဖွင့်နိုင်ပါ။ ထပ်စမ်းကြည့်ပါ။', retry: 'ထပ်စမ်းရန်', viewPrices: 'အစီအစဉ်နှင့် ဈေးနှုန်းများသို့ ပြန်သွားရန်',
    total: 'ရွေးချယ်ထားသည့် စုစုပေါင်းကျသင့်ငွေ',
    free: 'အခမဲ့', yourPlan: 'သင့်အစီအစဉ်', until: 'အထိ', title: 'အစီအစဉ်နှင့် ခရက်ဒစ်', subtitle: 'လေ့ကျင့်ခန်းများ နေ့တိုင်း အခမဲ့။ AI နည်းပြ လုပ်ဆောင်ချက်များတွင် ခရက်ဒစ် သုံးသည်။',
    credits: 'AI ခရက်ဒစ်', creditsShort: n => `${n}`, creditsLeft: 'ကျန်ခရက်ဒစ်', freeToday: (n, of) => `ယနေ့ အခမဲ့ ${of} အနက် ${n}`, freeOnce: n => `စတင်ရန် အခမဲ့ ခရက်ဒစ် ${n}`, freeLeft: (n, of) => `အခမဲ့ ${of} အနက် ${n} ကျန်`, fromPackage: 'အစီအစဉ်', fromTopup: 'အပို',
    perDay: '/ ရက်', perPeriod: d => d === 1 ? 'တစ်ရက်လျှင်' : `${d} ရက်အတွက်`, day: n => `${n} ရက်`, renews: 'အလိုအလျောက် သက်တမ်းတိုး', oneTime: 'တစ်ကြိမ် ပေးချေ',
    compare: 'အစီအစဉ်တစ်ခုစီတွင် ပါဝင်သည်များ', choose: 'အစီအစဉ် ရွေးပါ', recommended: 'အတန်ဆုံး', topups: 'ခရက်ဒစ် ထပ်လိုပါသလား', topupHint: 'လိုသလောက် ဝယ်ပါ၊ ကတိမလိုပါ။',
    creditRule: 'ခရက်ဒစ် ၁ = AI နည်းပြ လုပ်ဆောင်ချက် ၁ ကြိမ်: နည်းပြ အဖြေ၊ အစီအစဉ် အပ်ဒိတ် သို့မဟုတ် တိုးတက်မှု သုံးသပ်ချက်။', alwaysFree: 'အမြဲ အခမဲ့',
    cta: (name, price) => `${name} ရွေးမည် · ${price}`, ctaBoth: price => `${price} ပေးချေမည်`, ctaNone: 'အစီအစဉ် သို့မဟုတ် ခရက်ဒစ် ရွေးပါ', demo: 'Mytel ငွေပေးချေမှုကို စတင်ချိန်တွင် ဖွင့်ပါမည်။ ယခုက နမူနာသာ ဖြစ်သည်။',
    locked: 'Premium', seePlans: 'အစီအစဉ်များ ကြည့်ရန်', lockedBody: 'သင့်အစီအစဉ်တွင် ဤအရာ မပါဝင်ပါ။ ပါဝင်သော အစီအစဉ်ကို ရွေးပါ။',
    noCredits: 'AI ခရက်ဒစ် ကုန်သွားပါပြီ', noCreditsBody: 'အခမဲ့ ခရက်ဒစ် မနက်ဖြန် ပြန်ရမည်၊ သို့မဟုတ် ပိုရရန် အစီအစဉ် ရွေးပါ။',
    coachExpired: (name, date) => `သင့် ${name} အစီအစဉ် ${date} တွင် ကုန်ဆုံးသွားပါပြီ။ ခရက်ဒစ်နှင့် လုပ်ဆောင်ချက်များ ပြန်ရရန် သက်တမ်းတိုးပါ။`,
    coachNoCredits: 'AI ခရက်ဒစ် အားလုံး သုံးပြီးပါပြီ။ AI ဆက်သုံးရန် ခရက်ဒစ် ထပ်ဝယ်ပါ။ အခမဲ့ ခရက်ဒစ် မနက်ဖြန် ပြန်ရမည်။',
    coachNoCreditsOnce: 'AI ခရက်ဒစ် အားလုံး သုံးပြီးပါပြီ။ AI ဆက်သုံးရန် ခရက်ဒစ် ထပ်ဝယ်ပါ သို့မဟုတ် အစီအစဉ် မြှင့်တင်ပါ။', upgradePlan: 'အစီအစဉ် မြှင့်ရန်',
    coachEnding: (name, date) => `သင့် ${name} အစီအစဉ် ${date} တွင် ကုန်ဆုံးမည်။ မသုံးရသေးသော ခရက်ဒစ်လည်း ကုန်ဆုံးမည်ဖြစ်၍ သက်တမ်းတိုးပါ။`,
    buyCredits: 'ခရက်ဒစ် ဝယ်ရန်', renew: 'သက်တမ်းတိုးရန်', daysLeft: n => `${n} ရက် ကျန်သည်`, endsOn: date => `${date} တွင် ကုန်ဆုံးမည်`,
    freeDaily: n => `နေ့စဉ် အခမဲ့ ခရက်ဒစ် ${n}`, myPlan: 'ကျွန်ုပ်၏ အစီအစဉ်', costLine: n => `ခရက်ဒစ် ${n} သုံးမည်`,
    planRow: 'လေ့ကျင့်ရေး အစီအစဉ်', planBasic: n => `အခြေခံ · ${n} ခု`, planFull: 'အပြည့်', basicPlanTag: n => `အခြေခံ အစီအစဉ် · တစ်ရက် ${n} ခု`,
    congratsTitle: n => `${n} မှ ကြိုဆိုပါတယ်!`, congratsCoach: 'ရွေးချယ်မှု ကောင်းပါတယ်! အစီအစဉ်အသစ် အသင့်ဖြစ်ပါပြီ။ နေ့တိုင်း နည်းနည်းစီ ပိုသန်မာအောင် လေ့ကျင့်ကြရအောင်။', congratsUntil: d => `${d} အထိ အသုံးပြုနိုင်`, congratsCredits: n => `AI ခရက်ဒစ် +${n}`, congratsUnlocked: 'ယခု ဖွင့်ပြီး', congratsStart: 'လေ့ကျင့်မှု စမည်', congratsLater: 'ပိတ်ရန်', buyFailed: 'အစီအစဉ် ဖွင့်၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။',
    confirmTitle: 'Mytel ဖြင့် အတည်ပြုရန်', confirmPay: 'Mytel လက်ကျန်ငွေမှ ပေးချေမည်။ ကတ်၊ OTP မလိုပါ။', confirmBody: (c, d, r) => `AI ခရက်ဒစ် ${c} · ${d} · ${r}`, confirmBtn: 'အတည်ပြုမည်', back: 'နောက်သို့', history: 'ခရက်ဒစ် မှတ်တမ်း', historyEmpty: 'ခရက်ဒစ် မသုံးရသေးပါ။', granted: 'အစီအစဉ်',
    prizeBanner: p => `ငွေပေးသုံးစွဲသူများ လစဉ် ငွေသားဆုတွင် ပါဝင်နိုင်သည်: ${p}`, prizeTitle: 'လစဉ် ဆုငွေ', prizeSub: 'ယခုလ XP အများဆုံး ငွေပေးသုံးစွဲသူ ၅ ဦး ငွေသားဆု ရမည်။', prizeYou: (r, x) => `သင် အဆင့် ${r} · ${x} XP`, prizeJoin: 'ပါဝင်ရန် အစီအစဉ် ရွေးပါ', prizeRules: 'XP ရယူနည်း', prizeRule: { workout: 'လေ့ကျင့်မှု တစ်ကြိမ်ပြီးတိုင်း (တစ်ရက် တစ်ကြိမ်)', water: 'နေ့စဉ် ရေပမာဏ ပြည့်မီ', streak7: '၇ ရက် ဆက်တိုက် လေ့ကျင့်တိုင်း', monthlyPackage: 'လစဉ် အစီအစဉ် ဆုကြေး' }, prizeResets: d => `${d} တွင် ပြန်စမည်`, prizeEmpty: 'စာရင်းတွင် မရှိသေးပါ။', xp: 'XP', premiumMove: 'Premium လေ့ကျင့်ခန်း',
    features: { gym: 'Gym လေ့ကျင့်ခန်း၊ Gym အစီအစဉ်နှင့် Gym အသစ်', ai_coach: 'AI နည်းပြနှင့် စကားပြော', ai_plan: 'AI အပတ်စဉ် အစီအစဉ် အပ်ဒိတ်', progress_review: 'AI အပတ်စဉ် တိုးတက်မှု သုံးသပ်ချက်', workout_groups: '“သင့်အတွက်” အုပ်စုအားလုံး', workout_options: 'လေ့ကျင့်ခန်း ပြောင်းခြင်း၊ ပေါ့ / ပြင်း', progress_charts: 'အသေးစိတ် တိုးတက်မှု ဇယားများ', custom_workout: 'ကိုယ်ပိုင် လေ့ကျင့်ခန်း ဖန်တီးခြင်း', meal_ai: 'AI အစားအစာ ဓာတ်ပုံနှင့် မှတ်တမ်း', full_library: 'လေ့ကျင့်ခန်း စာကြည့်တိုက် အပြည့် (Premium)', full_workout: 'လေ့ကျင့်ခန်းတိုင်းတွင် လှုပ်ရှားမှု 6 ခု အပြည့်' },
    actions: { ai_coach: 'နည်းပြ အဖြေ', ai_plan: 'အစီအစဉ် အပ်ဒိတ်', progress_review: 'တိုးတက်မှု သုံးသပ်ချက်', meal_photo: 'အစားအစာ ဓာတ်ပုံ', food_parse: 'စာဖြင့် အစားအစာ မှတ်တမ်း', sets_parse: 'စာဖြင့် set မှတ်တမ်း', workout_pick: 'AI လေ့ကျင့်ခန်း ရွေးချယ်ခြင်း' },
    freeItems: ['လေ့ကျင့်ခန်းနှင့် ဗီဒီယို', 'မြန်မာ အသံ ရေတွက်ခြင်း', 'ရေ၊ ဆက်တိုက်ရက်နှင့် တံဆိပ်များ'], close: 'ပိတ်ရန်',
  },
};
