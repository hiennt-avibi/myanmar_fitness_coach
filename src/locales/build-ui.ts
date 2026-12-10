// Build a workout (My programmes > Build a workout) and the saved-programme card. Burmese is provisional until a fluent review.
const en = {
  title: 'Build a workout', back: 'Back to My programmes',
  sets: 'Sets', reps: 'Reps', weight: 'Weight ({u})', remove: 'Remove', removeNamed: 'Remove {name}',
  addFromLibrary: 'Add exercise from the library', empty: 'Add at least one exercise.',
  choice: 'What to do with this workout', startNow: 'Start now', saveAs: 'Save as programme',
  name: 'Name', defaultName: 'My routine', workoutName: 'My workout', trainingDays: 'Training days',
  daysNote: 'Uses your training days from Training schedule. 4 weeks.', saveProgramme: 'Save programme', start: 'Start', starting: 'Starting',
  saved: 'Programme saved.', builtBy: 'Built by you · {n} exercises', builtBy1: 'Built by you · 1 exercise', useThis: 'Use this',
  libraryTitle: 'Add exercise', libraryBack: 'Back to Build a workout', search: 'Search exercises', noMatch: 'No exercise matches.', loading: 'Loading exercises',
  badSets: 'Sets: whole number from 1 to 8.', badReps: 'Reps: whole number from 1 to 50.', badWeight: 'Weight: 0 to {max} {u}.', badName: 'Name: 2 to 60 characters.',
  tooMany: 'You can keep up to {n} programmes. Remove one in My programmes first.', failed: 'Could not complete that. Try again.',
  remove1: 'Delete', removeProgramme: 'Delete {name}', removed: 'Programme deleted.', confirmDelete: 'Delete this programme? Workouts you already did stay in History.',
};
export type BuildText = typeof en;
const my: BuildText = {
  title: 'လေ့ကျင့်ခန်း ကိုယ်တိုင်ဖန်တီးရန်', back: 'ကျွန်ုပ်၏ အစီအစဉ်များသို့ ပြန်ရန်',
  sets: 'Sets', reps: 'Reps', weight: 'အလေးချိန် ({u})', remove: 'ဖယ်ရှားမည်', removeNamed: '{name} ကို ဖယ်ရှားမည်',
  addFromLibrary: 'စာကြည့်တိုက်မှ လေ့ကျင့်ခန်း ထည့်မည်', empty: 'လေ့ကျင့်ခန်း အနည်းဆုံး တစ်ခု ထည့်ပါ။',
  choice: 'ဤလေ့ကျင့်ခန်းကို ဘာလုပ်မလဲ', startNow: 'ယခု စမည်', saveAs: 'အစီအစဉ်အဖြစ် သိမ်းမည်',
  name: 'အမည်', defaultName: 'ကျွန်ုပ်၏ လေ့ကျင့်မှု', workoutName: 'ကျွန်ုပ်၏ လေ့ကျင့်ခန်း', trainingDays: 'လေ့ကျင့်ရက်များ',
  daysNote: 'လေ့ကျင့်ရက် အချိန်ဇယားမှ သင့်လေ့ကျင့်ရက်များကို သုံးသည်။ ၄ ပတ်။', saveProgramme: 'အစီအစဉ် သိမ်းမည်', start: 'စမည်', starting: 'စတင်နေသည်',
  saved: 'အစီအစဉ် သိမ်းပြီးပါပြီ။', builtBy: 'သင်ကိုယ်တိုင် ဖန်တီးသည် · လေ့ကျင့်ခန်း {n} ခု', builtBy1: 'သင်ကိုယ်တိုင် ဖန်တီးသည် · လေ့ကျင့်ခန်း ၁ ခု', useThis: 'ဤအစီအစဉ် သုံးမည်',
  libraryTitle: 'လေ့ကျင့်ခန်း ထည့်ရန်', libraryBack: 'လေ့ကျင့်ခန်း ဖန်တီးရာသို့ ပြန်ရန်', search: 'လေ့ကျင့်ခန်း ရှာရန်', noMatch: 'ကိုက်ညီသော လေ့ကျင့်ခန်း မရှိပါ။', loading: 'လေ့ကျင့်ခန်းများ ဖွင့်နေသည်',
  badSets: 'Sets: ၁ မှ ၈ အထိ ကိန်းပြည့်။', badReps: 'Reps: ၁ မှ ၅၀ အထိ ကိန်းပြည့်။', badWeight: 'အလေးချိန်: ၀ မှ {max} {u}။', badName: 'အမည်: စာလုံး ၂ လုံးမှ ၆၀ အထိ။',
  tooMany: 'အစီအစဉ် {n} ခုအထိ သိမ်းနိုင်သည်။ ကျွန်ုပ်၏ အစီအစဉ်များတွင် တစ်ခု အရင်ဖျက်ပါ။', failed: 'မအောင်မြင်ပါ။ ထပ်ကြိုးစားပါ။',
  remove1: 'ဖျက်မည်', removeProgramme: '{name} ကို ဖျက်မည်', removed: 'အစီအစဉ် ဖျက်ပြီးပါပြီ။', confirmDelete: 'ဤအစီအစဉ်ကို ဖျက်မလား။ ပြီးခဲ့သော လေ့ကျင့်မှုများသည် မှတ်တမ်းတွင် ကျန်ရစ်မည်။',
};
export const buildUi = { en, my };
