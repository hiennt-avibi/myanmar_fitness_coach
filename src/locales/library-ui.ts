// Labels for the Exercise library, its filters and search (reference demo screens workoutsLib, searchEx, libEmpty).
// Burmese strings are provisional until a fluent reviewer approves them.
const en = {
  title: 'Exercise library', back: 'Back', searchOpen: 'Search exercises', searchPh: 'Search exercises', close: 'Close',
  count: '{n} exercises', count1: '1 exercise', filters: 'Filters', level: 'Level', apply: 'Apply',
  levelMine: 'Up to {l}', levelAll: 'All levels', aboveLevel: 'above your level',
  seeAll: 'See all exercises ({n})', focusAreas: 'Focus areas', equipment: 'Equipment',
  noResults: 'No exercises match. Try another filter.', noSearch: 'No exercises match', noSearchHint: 'Check the spelling or try a different word.',
  clearFilters: 'Clear filters', clearSearch: 'Clear search',
  areas: { all: 'All', chest: 'Chest', back: 'Back', legs: 'Legs', core: 'Core', shoulders: 'Shoulders', glutes: 'Glutes', arms: 'Arms', mobility: 'Mobility' },
  levels: { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' },
};
const my: typeof en = {
  title: 'လေ့ကျင့်ခန်း စာကြည့်တိုက်', back: 'နောက်သို့', searchOpen: 'လေ့ကျင့်ခန်း ရှာရန်', searchPh: 'လေ့ကျင့်ခန်း ရှာရန်', close: 'ပိတ်ရန်',
  count: 'လေ့ကျင့်ခန်း {n} ခု', count1: 'လေ့ကျင့်ခန်း ၁ ခု', filters: 'စစ်ထုတ်ရန်', level: 'အဆင့်', apply: 'သုံးမည်',
  levelMine: '{l} အထိ', levelAll: 'အဆင့်အားလုံး', aboveLevel: 'သင့်အဆင့်ထက် မြင့်သည်',
  seeAll: 'လေ့ကျင့်ခန်း အားလုံးကြည့်ရန် ({n})', focusAreas: 'အာရုံစိုက်ရန် ခန္ဓာကိုယ်အစိတ်အပိုင်း', equipment: 'ကိရိယာ',
  noResults: 'ကိုက်ညီသော လေ့ကျင့်ခန်း မရှိပါ။ အခြား စစ်ထုတ်မှု စမ်းကြည့်ပါ။', noSearch: 'ကိုက်ညီသော လေ့ကျင့်ခန်း မရှိပါ', noSearchHint: 'စာလုံးပေါင်း စစ်ကြည့်ပါ သို့မဟုတ် အခြားစကားလုံး စမ်းကြည့်ပါ။',
  clearFilters: 'စစ်ထုတ်မှု ရှင်းရန်', clearSearch: 'ရှာဖွေမှု ရှင်းရန်',
  areas: { all: 'အားလုံး', chest: 'ရင်ဘတ်', back: 'ကျော', legs: 'ခြေထောက်', core: 'ဗိုက်သား', shoulders: 'ပခုံး', glutes: 'တင်ပါး', arms: 'လက်မောင်း', mobility: 'လှုပ်ရှားနိုင်မှု' },
  levels: { beginner: 'အစပြု', intermediate: 'အလယ်အလတ်', advanced: 'အဆင့်မြင့်' },
};
export const libraryUi = { en, my } as const;
export type LibraryArea = keyof typeof en.areas;
