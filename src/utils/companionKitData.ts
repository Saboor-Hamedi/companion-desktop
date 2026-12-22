/**
 * @file src/utils/companionKitData.ts
 * Curated kid-friendly visual themes and verified Islamic & Arabic learning
 * datasets for `window.CompanionKit`. Bundled 100% offline so Code Studio games
 * and quizzes never hallucinate Arabic letters, Duas, or clashing color palettes.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */

export type CompanionThemeId =
  | 'mint-garden'
  | 'lantern-night'
  | 'desert-gold'
  | 'sky-meadow'
  | 'paper-study';

export interface CompanionThemeTokens {
  id: CompanionThemeId;
  label: string;
  bg: string;
  bgGrad: string;
  surface: string;
  surfaceSoft: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  accentInk: string;
  success: string;
  warn: string;
  danger: string;
  shadow: string;
}

export const COMPANION_THEMES: Record<CompanionThemeId, CompanionThemeTokens> = {
  'mint-garden': {
    id: 'mint-garden',
    label: 'Mint Garden',
    bg: '#ecfdf5',
    bgGrad: 'linear-gradient(160deg, #ecfdf5 0%, #d1fae5 55%, #fef9c3 100%)',
    surface: 'rgba(255, 255, 255, 0.94)',
    surfaceSoft: 'rgba(15, 157, 138, 0.08)',
    border: 'rgba(15, 157, 138, 0.22)',
    text: '#0f2922',
    muted: '#476b60',
    accent: '#0f9d8a',
    accent2: '#f5b82e',
    accentInk: '#ffffff',
    success: '#059669',
    warn: '#d97706',
    danger: '#dc2626',
    shadow: '0 14px 36px rgba(15, 41, 34, 0.12)',
  },
  'lantern-night': {
    id: 'lantern-night',
    label: 'Lantern Night',
    bg: '#0b132b',
    bgGrad: 'linear-gradient(160deg, #0b132b 0%, #132544 55%, #163a4a 100%)',
    surface: 'rgba(18, 32, 58, 0.94)',
    surfaceSoft: 'rgba(245, 184, 46, 0.12)',
    border: 'rgba(148, 197, 214, 0.22)',
    text: '#f8fafc',
    muted: '#94b3c8',
    accent: '#f5b82e',
    accent2: '#14b8a6',
    accentInk: '#0b132b',
    success: '#34d399',
    warn: '#fbbf24',
    danger: '#f87171',
    shadow: '0 18px 42px rgba(2, 6, 23, 0.45)',
  },
  'desert-gold': {
    id: 'desert-gold',
    label: 'Desert Gold',
    bg: '#fffbeb',
    bgGrad: 'linear-gradient(160deg, #fffbeb 0%, #fef3c7 55%, #fde68a 100%)',
    surface: 'rgba(255, 253, 246, 0.95)',
    surfaceSoft: 'rgba(217, 119, 6, 0.09)',
    border: 'rgba(180, 83, 9, 0.2)',
    text: '#3b240b',
    muted: '#7c5832',
    accent: '#d97706',
    accent2: '#0f9d8a',
    accentInk: '#ffffff',
    success: '#059669',
    warn: '#b45309',
    danger: '#dc2626',
    shadow: '0 14px 36px rgba(59, 36, 11, 0.12)',
  },
  'sky-meadow': {
    id: 'sky-meadow',
    label: 'Sky Meadow',
    bg: '#f0f9ff',
    bgGrad: 'linear-gradient(165deg, #e0f2fe 0%, #f0f9ff 52%, #dcfce7 100%)',
    surface: 'rgba(255, 255, 255, 0.95)',
    surfaceSoft: 'rgba(14, 165, 233, 0.09)',
    border: 'rgba(14, 165, 233, 0.22)',
    text: '#0c2340',
    muted: '#47627d',
    accent: '#0284c7',
    accent2: '#10b981',
    accentInk: '#ffffff',
    success: '#10b981',
    warn: '#f59e0b',
    danger: '#ef4444',
    shadow: '0 14px 34px rgba(12, 35, 64, 0.12)',
  },
  'paper-study': {
    id: 'paper-study',
    label: 'Paper Study',
    bg: '#faf8f3',
    bgGrad: 'linear-gradient(180deg, #faf8f3 0%, #f3efe4 100%)',
    surface: '#ffffff',
    surfaceSoft: 'rgba(15, 23, 42, 0.04)',
    border: 'rgba(15, 23, 42, 0.12)',
    text: '#1c1917',
    muted: '#57534e',
    accent: '#0f9d8a',
    accent2: '#f59e0b',
    accentInk: '#ffffff',
    success: '#059669',
    warn: '#d97706',
    danger: '#dc2626',
    shadow: '0 12px 30px rgba(28, 25, 23, 0.08)',
  },
};

export interface HijaiyahLetter {
  char: string;
  name: string;
  sound: string;
  fatha: string;
  kasra: string;
  damma: string;
  word: string;
  meaning: string;
}

/** All 28 verified Arabic (Hijaiyah) letters with harakat forms and kid-friendly words. */
export const HIJAIYAH_LETTERS: readonly HijaiyahLetter[] = [
  { char: 'ا', name: 'Alif', sound: 'a', fatha: 'أَ', kasra: 'إِ', damma: 'أُ', word: 'أَسَد', meaning: 'Lion' },
  { char: 'ب', name: 'Ba', sound: 'b', fatha: 'بَ', kasra: 'بِ', damma: 'بُ', word: 'بَيْت', meaning: 'House' },
  { char: 'ت', name: 'Ta', sound: 't', fatha: 'تَ', kasra: 'تِ', damma: 'تُ', word: 'تَمْر', meaning: 'Date fruit' },
  { char: 'ث', name: 'Tha', sound: 'th', fatha: 'ثَ', kasra: 'ثِ', damma: 'ثُ', word: 'ثَعْلَب', meaning: 'Fox' },
  { char: 'ج', name: 'Jim', sound: 'j', fatha: 'جَ', kasra: 'جِ', damma: 'جُ', word: 'جَمَل', meaning: 'Camel' },
  { char: 'ح', name: 'Ha', sound: 'h', fatha: 'حَ', kasra: 'حِ', damma: 'حُ', word: 'حُوت', meaning: 'Whale' },
  { char: 'خ', name: 'Kha', sound: 'kh', fatha: 'خَ', kasra: 'خِ', damma: 'خُ', word: 'خُبْز', meaning: 'Bread' },
  { char: 'د', name: 'Dal', sound: 'd', fatha: 'دَ', kasra: 'دِ', damma: 'دُ', word: 'دِيك', meaning: 'Rooster' },
  { char: 'ذ', name: 'Dhal', sound: 'dh', fatha: 'ذَ', kasra: 'ذِ', damma: 'ذُ', word: 'ذَهَب', meaning: 'Gold' },
  { char: 'ر', name: 'Ra', sound: 'r', fatha: 'رَ', kasra: 'رِ', damma: 'رُ', word: 'رُمَّان', meaning: 'Pomegranate' },
  { char: 'ز', name: 'Zay', sound: 'z', fatha: 'زَ', kasra: 'زِ', damma: 'زُ', word: 'زَهْرَة', meaning: 'Flower' },
  { char: 'س', name: 'Sin', sound: 's', fatha: 'سَ', kasra: 'سِ', damma: 'سُ', word: 'سَمَك', meaning: 'Fish' },
  { char: 'ش', name: 'Shin', sound: 'sh', fatha: 'شَ', kasra: 'شِ', damma: 'شُ', word: 'شَمْس', meaning: 'Sun' },
  { char: 'ص', name: 'Sad', sound: 's (heavy)', fatha: 'صَ', kasra: 'صِ', damma: 'صُ', word: 'صَقْر', meaning: 'Falcon' },
  { char: 'ض', name: 'Dad', sound: 'd (heavy)', fatha: 'ضَ', kasra: 'ضِ', damma: 'ضُ', word: 'ضِفْدَع', meaning: 'Frog' },
  { char: 'ط', name: 'Ta (heavy)', sound: 't (heavy)', fatha: 'طَ', kasra: 'طِ', damma: 'طُ', word: 'طَائِر', meaning: 'Bird' },
  { char: 'ظ', name: 'Za (heavy)', sound: 'z (heavy)', fatha: 'ظَ', kasra: 'ظِ', damma: 'ظُ', word: 'ظَبْي', meaning: 'Gazelle' },
  { char: 'ع', name: 'Ayn', sound: 'a (deep)', fatha: 'عَ', kasra: 'عِ', damma: 'عُ', word: 'عَسَل', meaning: 'Honey' },
  { char: 'غ', name: 'Ghayn', sound: 'gh', fatha: 'غَ', kasra: 'غِ', damma: 'غُ', word: 'غَيْم', meaning: 'Cloud' },
  { char: 'ف', name: 'Fa', sound: 'f', fatha: 'فَ', kasra: 'فِ', damma: 'فُ', word: 'فِيل', meaning: 'Elephant' },
  { char: 'ق', name: 'Qaf', sound: 'q', fatha: 'قَ', kasra: 'قِ', damma: 'قُ', word: 'قَمَر', meaning: 'Moon' },
  { char: 'ك', name: 'Kaf', sound: 'k', fatha: 'كَ', kasra: 'كِ', damma: 'كُ', word: 'كِتَاب', meaning: 'Book' },
  { char: 'ل', name: 'Lam', sound: 'l', fatha: 'لَ', kasra: 'لِ', damma: 'لُ', word: 'لَيْمُون', meaning: 'Lemon' },
  { char: 'م', name: 'Mim', sound: 'm', fatha: 'مَ', kasra: 'مِ', damma: 'مُ', word: 'مَسْجِد', meaning: 'Mosque' },
  { char: 'ن', name: 'Nun', sound: 'n', fatha: 'نَ', kasra: 'نِ', damma: 'نُ', word: 'نَجْم', meaning: 'Star' },
  { char: 'ه', name: 'Ha (soft)', sound: 'h', fatha: 'هَ', kasra: 'هِ', damma: 'هُ', word: 'هِلَال', meaning: 'Crescent' },
  { char: 'و', name: 'Waw', sound: 'w', fatha: 'وَ', kasra: 'وِ', damma: 'وُ', word: 'وَرْدَة', meaning: 'Rose' },
  { char: 'ي', name: 'Ya', sound: 'y', fatha: 'يَ', kasra: 'يِ', damma: 'يُ', word: 'يَد', meaning: 'Hand' },
] as const;

export interface DailyDuaItem {
  id: string;
  title: string;
  arabic: string;
  transliteration: string;
  meaning: string;
}

export const DAILY_DUAS: readonly DailyDuaItem[] = [
  {
    id: 'before-eating',
    title: 'Before Eating',
    arabic: 'بِسْمِ اللَّهِ',
    transliteration: 'Bismillah',
    meaning: 'In the name of Allah.',
  },
  {
    id: 'after-eating',
    title: 'After Eating',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنَا وَسَقَانَا',
    transliteration: 'Alhamdulillahil-ladhi at‘amana wa saqana',
    meaning: 'All praise is for Allah who fed us and gave us drink.',
  },
  {
    id: 'before-studying',
    title: 'Seeking Knowledge',
    arabic: 'رَبِّ زِدْنِي عِلْمًا',
    transliteration: 'Rabbi zidni ‘ilma',
    meaning: 'My Lord, increase me in knowledge.',
  },
  {
    id: 'before-sleeping',
    title: 'Before Sleeping',
    arabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    transliteration: 'Bismika Allahumma amutu wa ahya',
    meaning: 'In Your name, O Allah, I sleep and I wake.',
  },
  {
    id: 'waking-up',
    title: 'Waking Up',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا',
    transliteration: 'Alhamdulillahil-ladhi ahyana ba‘da ma amatana',
    meaning: 'Praise be to Allah who gave us life after sleep.',
  },
  {
    id: 'leaving-home',
    title: 'Leaving Home',
    arabic: 'بِسْمِ اللَّهِ تَوَكَّلْتُ عَلَى اللَّهِ',
    transliteration: 'Bismillahi tawakkaltu ‘ala Allah',
    meaning: 'In the name of Allah, I place my trust in Allah.',
  },
  {
    id: 'parents',
    title: 'For Parents',
    arabic: 'رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا',
    transliteration: 'Rabbir-hamhuma kama rabbayani saghira',
    meaning: 'My Lord, have mercy on them as they cared for me when I was small.',
  },
  {
    id: 'travel',
    title: 'Starting a Journey',
    arabic: 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا',
    transliteration: 'Subhanal-ladhi sakhkhara lana hadha',
    meaning: 'Glory to Him who made this ride easy for us.',
  },
] as const;

export interface WuduStepItem {
  step: number;
  title: string;
  arabic: string;
  tip: string;
}

export const WUDU_STEPS: readonly WuduStepItem[] = [
  { step: 1, title: 'Niyyah & Bismillah', arabic: 'بِسْمِ اللَّهِ', tip: 'Make intention in your heart and say Bismillah.' },
  { step: 2, title: 'Wash Hands', arabic: 'غَسْلُ الْيَدَيْنِ', tip: 'Wash both hands up to the wrists 3 times.' },
  { step: 3, title: 'Rinse Mouth', arabic: 'الْمَضْمَضَةُ', tip: 'Swish clean water in your mouth 3 times.' },
  { step: 4, title: 'Rinse Nose', arabic: 'الِاسْتِنْشَاقُ', tip: 'Gently rinse your nose with water 3 times.' },
  { step: 5, title: 'Wash Face', arabic: 'غَسْلُ الْوَجْهِ', tip: 'Wash your whole face from forehead to chin 3 times.' },
  { step: 6, title: 'Wash Arms', arabic: 'غَسْلُ الْيَدَيْنِ إِلَى الْمِرْفَقَيْنِ', tip: 'Wash right arm then left arm up to the elbows 3 times.' },
  { step: 7, title: 'Wipe Head & Ears', arabic: 'مَسْحُ الرَّأْسِ وَالْأُذُنَيْنِ', tip: 'Wipe over your head and ears once with wet hands.' },
  { step: 8, title: 'Wash Feet', arabic: 'غَسْلُ الرِّجْلَيْنِ', tip: 'Wash right foot then left foot up to the ankles 3 times.' },
] as const;

export interface PillarItem {
  order: number;
  name: string;
  arabic: string;
  meaning: string;
}

export const FIVE_PILLARS: readonly PillarItem[] = [
  { order: 1, name: 'Shahadah', arabic: 'الشَّهَادَة', meaning: 'Declaring faith in one Allah and Messenger Muhammad (peace be upon him).' },
  { order: 2, name: 'Salah', arabic: 'الصَّلَاة', meaning: 'Praying the five daily prayers with focus and gratitude.' },
  { order: 3, name: 'Zakah', arabic: 'الزَّكَاة', meaning: 'Sharing charity to care for people in need.' },
  { order: 4, name: 'Sawm', arabic: 'الصَّوْم', meaning: 'Fasting during the blessed month of Ramadan.' },
  { order: 5, name: 'Hajj', arabic: 'الْحَجّ', meaning: 'Pilgrimage to the Ka‘bah in Makkah if able.' },
] as const;

export interface AdabItem {
  id: string;
  title: string;
  phrase: string;
  arabic: string;
  when: string;
}

export const ADAB_MANNERS: readonly AdabItem[] = [
  { id: 'salam', title: 'Greet with Peace', phrase: 'Assalamu Alaikum', arabic: 'السَّلَامُ عَلَيْكُمْ', when: 'When meeting family, friends, or entering a room.' },
  { id: 'bismillah', title: 'Begin with Allah’s Name', phrase: 'Bismillah', arabic: 'بِسْمِ اللَّهِ', when: 'Before eating, reading, or starting a good task.' },
  { id: 'alhamdulillah', title: 'Be Thankful', phrase: 'Alhamdulillah', arabic: 'الْحَمْدُ لِلَّهِ', when: 'After finishing food, sneezing, or receiving a blessing.' },
  { id: 'jazakallah', title: 'Thank Others', phrase: 'JazakAllahu Khayran', arabic: 'جَزَاكَ اللَّهُ خَيْرًا', when: 'When someone helps you or gives you a gift.' },
  { id: 'mashaallah', title: 'Admire Kindly', phrase: 'MashaAllah', arabic: 'مَا شَاءَ اللَّهُ', when: 'When seeing something wonderful or a friend doing well.' },
  { id: 'inshaallah', title: 'Plan with Trust', phrase: 'InshaAllah', arabic: 'إِنْ شَاءَ اللَّهُ', when: 'When promising or planning something in the future.' },
  { id: 'subhanallah', title: 'Notice Nature’s Wonder', phrase: 'SubhanAllah', arabic: 'سُبْحَانَ اللَّهِ', when: 'When amazed by stars, trees, animals, or creation.' },
  { id: 'kindness', title: 'Speak Gently', phrase: 'Smile & Be Kind', arabic: 'الْكَلِمَةُ الطَّيِّبَةُ', when: 'A kind word and a warm smile are charity.' },
] as const;
