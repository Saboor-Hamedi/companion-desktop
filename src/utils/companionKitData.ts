/**
 * @file src/utils/companionKitData.ts
 * Curated kid-friendly visual themes and verified Islamic & Arabic learning
 * datasets for `window.CompanionKit`. Bundled 100% offline so Code Studio games
 * and quizzes never hallucinate Arabic letters, Duas, or clashing color palettes.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */

export type CompanionThemeId =
  | 'slate-pro'
  | 'solid-obsidian'
  | 'paper-study'
  | 'nordic-studio'
  | 'mint-garden'
  | 'sky-meadow'
  | 'science-lab'
  | 'arcade-midnight'
  | 'tabletop-felt'
  | 'retro-pixel'
  | 'desert-gold'
  | 'lantern-night';

export interface CompanionThemeTokens {
  id: CompanionThemeId;
  label: string;
  mode: 'light' | 'dark';
  bestFor: string;
  radius: string;
  fontDisplay: string;
  fontBody: string;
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

const SANS_UI = "'Plus Jakarta Sans','DM Sans',system-ui,-apple-system,'Segoe UI',Tahoma,'Noto Naskh Arabic',sans-serif";
const EDITORIAL_SERIF = "'Fraunces','Georgia','Times New Roman','Noto Naskh Arabic',serif";
const RETRO_MONO = "'JetBrains Mono','IBM Plex Mono','SFMono-Regular',Consolas,monospace";

export const COMPANION_THEMES: Record<CompanionThemeId, CompanionThemeTokens> = {
  'slate-pro': {
    id: 'slate-pro',
    label: 'Slate Pro',
    mode: 'light',
    bestFor: 'Cambridge exams, academic slide decks, analytical tools & structured templates',
    radius: '8px',
    fontDisplay: SANS_UI,
    fontBody: SANS_UI,
    bg: '#f8fafc',
    bgGrad: '#f8fafc',
    surface: '#ffffff',
    surfaceSoft: '#f1f5f9',
    border: '#e2e8f0',
    text: '#0f172a',
    muted: '#475569',
    accent: '#1d4ed8',
    accent2: '#0f766e',
    accentInk: '#ffffff',
    success: '#047857',
    warn: '#b45309',
    danger: '#b91c1c',
    shadow: '0 1px 2px rgba(15,23,42,0.06), 0 8px 24px rgba(15,23,42,0.05)',
  },
  'solid-obsidian': {
    id: 'solid-obsidian',
    label: 'Solid Obsidian',
    mode: 'dark',
    bestFor: 'Executive pitch decks, developer demos, interactive showcases & minimalist dashboards',
    radius: '8px',
    fontDisplay: SANS_UI,
    fontBody: SANS_UI,
    bg: '#0b0c10',
    bgGrad: '#0b0c10',
    surface: '#14161c',
    surfaceSoft: '#1c1f28',
    border: '#262a36',
    text: '#f8fafc',
    muted: '#94a3b8',
    accent: '#38bdf8',
    accent2: '#f59e0b',
    accentInk: '#082f49',
    success: '#34d399',
    warn: '#fbbf24',
    danger: '#f87171',
    shadow: '0 12px 32px rgba(0,0,0,0.45)',
  },
  'paper-study': {
    id: 'paper-study',
    label: 'Paper Study',
    mode: 'light',
    bestFor: 'Printable worksheets, textbooks, literature lessons, reading notes & flashcards',
    radius: '6px',
    fontDisplay: EDITORIAL_SERIF,
    fontBody: SANS_UI,
    bg: '#faf8f3',
    bgGrad: '#faf8f3',
    surface: '#ffffff',
    surfaceSoft: '#f3efe6',
    border: '#e2dcd0',
    text: '#1c1917',
    muted: '#57534e',
    accent: '#0f766e',
    accent2: '#b45309',
    accentInk: '#ffffff',
    success: '#047857',
    warn: '#b45309',
    danger: '#b91c1c',
    shadow: '0 1px 2px rgba(28,25,23,0.06), 0 8px 22px rgba(28,25,23,0.05)',
  },
  'nordic-studio': {
    id: 'nordic-studio',
    label: 'Nordic Studio',
    mode: 'light',
    bestFor: 'Micro-sites, product galleries, study timers, calculators & clean interactive utilities',
    radius: '8px',
    fontDisplay: SANS_UI,
    fontBody: SANS_UI,
    bg: '#f5f6f7',
    bgGrad: '#f5f6f7',
    surface: '#ffffff',
    surfaceSoft: '#eceef1',
    border: '#dfe2e7',
    text: '#111318',
    muted: '#525866',
    accent: '#e11d48',
    accent2: '#111318',
    accentInk: '#ffffff',
    success: '#059669',
    warn: '#d97706',
    danger: '#dc2626',
    shadow: '0 1px 2px rgba(17,19,24,0.05), 0 10px 24px rgba(17,19,24,0.05)',
  },
  'mint-garden': {
    id: 'mint-garden',
    label: 'Mint Garden',
    mode: 'light',
    bestFor: 'Primary school quizzes, vocabulary builders, biology & friendly guided lessons',
    radius: '10px',
    fontDisplay: SANS_UI,
    fontBody: SANS_UI,
    bg: '#f2fbf7',
    bgGrad: 'linear-gradient(180deg, #f2fbf7 0%, #e6f7ef 100%)',
    surface: '#ffffff',
    surfaceSoft: '#e6f5ee',
    border: '#c6e8da',
    text: '#0c241d',
    muted: '#3e6257',
    accent: '#047857',
    accent2: '#d97706',
    accentInk: '#ffffff',
    success: '#059669',
    warn: '#d97706',
    danger: '#dc2626',
    shadow: '0 8px 24px rgba(12,36,29,0.08)',
  },
  'sky-meadow': {
    id: 'sky-meadow',
    label: 'Sky Meadow',
    mode: 'light',
    bestFor: 'Classroom games, math drills, geography maps & interactive learning paths',
    radius: '10px',
    fontDisplay: SANS_UI,
    fontBody: SANS_UI,
    bg: '#f3f9fe',
    bgGrad: 'linear-gradient(180deg, #f3f9fe 0%, #e7f3fc 100%)',
    surface: '#ffffff',
    surfaceSoft: '#e5f2fb',
    border: '#c7dff2',
    text: '#0c2340',
    muted: '#45607c',
    accent: '#0369a1',
    accent2: '#059669',
    accentInk: '#ffffff',
    success: '#059669',
    warn: '#d97706',
    danger: '#dc2626',
    shadow: '0 8px 24px rgba(12,35,64,0.08)',
  },
  'science-lab': {
    id: 'science-lab',
    label: 'Science Lab',
    mode: 'light',
    bestFor: 'Physics, chemistry & biology simulations, interactive graphs, rubrics & STEM labs',
    radius: '6px',
    fontDisplay: SANS_UI,
    fontBody: SANS_UI,
    bg: '#f4f7fa',
    bgGrad: '#f4f7fa',
    surface: '#ffffff',
    surfaceSoft: '#eaf1f8',
    border: '#d3dfec',
    text: '#0b192c',
    muted: '#4a607a',
    accent: '#0284c7',
    accent2: '#d97706',
    accentInk: '#ffffff',
    success: '#059669',
    warn: '#d97706',
    danger: '#dc2626',
    shadow: '0 1px 2px rgba(11,25,44,0.06), 0 8px 20px rgba(11,25,44,0.05)',
  },
  'arcade-midnight': {
    id: 'arcade-midnight',
    label: 'Arcade Midnight',
    mode: 'dark',
    bestFor: 'Fast 2D action games, space shooters, dodge runners & reflex challenges',
    radius: '8px',
    fontDisplay: SANS_UI,
    fontBody: SANS_UI,
    bg: '#090d1a',
    bgGrad: 'linear-gradient(180deg, #090d1a 0%, #10182e 100%)',
    surface: '#121a30',
    surfaceSoft: '#1b2644',
    border: '#28365c',
    text: '#f1f5f9',
    muted: '#94a3b8',
    accent: '#38bdf8',
    accent2: '#f59e0b',
    accentInk: '#082f49',
    success: '#34d399',
    warn: '#fbbf24',
    danger: '#f87171',
    shadow: '0 14px 36px rgba(2,6,23,0.52)',
  },
  'tabletop-felt': {
    id: 'tabletop-felt',
    label: 'Tabletop Felt',
    mode: 'dark',
    bestFor: 'Card games, chess, board games, memory matching & word puzzle tables',
    radius: '8px',
    fontDisplay: EDITORIAL_SERIF,
    fontBody: SANS_UI,
    bg: '#0d3b26',
    bgGrad: 'linear-gradient(180deg, #0f442c 0%, #0a2e1d 100%)',
    surface: '#144d33',
    surfaceSoft: '#1c5e40',
    border: '#2c7554',
    text: '#f8fafc',
    muted: '#b7d7c7',
    accent: '#eab308',
    accent2: '#34d399',
    accentInk: '#1c1403',
    success: '#4ade80',
    warn: '#fbbf24',
    danger: '#f87171',
    shadow: '0 14px 36px rgba(4,20,12,0.45)',
  },
  'retro-pixel': {
    id: 'retro-pixel',
    label: 'Retro Pixel',
    mode: 'dark',
    bestFor: 'Retro platformers, brick breakers, snake, maze runners & classic 8-bit arcade',
    radius: '4px',
    fontDisplay: RETRO_MONO,
    fontBody: SANS_UI,
    bg: '#15131c',
    bgGrad: '#15131c',
    surface: '#201d2b',
    surfaceSoft: '#2b273a',
    border: '#3e3954',
    text: '#fafaf9',
    muted: '#a8a29e',
    accent: '#f97316',
    accent2: '#22c55e',
    accentInk: '#1c0a00',
    success: '#4ade80',
    warn: '#facc15',
    danger: '#fb7185',
    shadow: '0 10px 28px rgba(0,0,0,0.48)',
  },
  'desert-gold': {
    id: 'desert-gold',
    label: 'Desert Gold',
    mode: 'light',
    bestFor: 'History timelines, Arabic & Islamic heritage quests, storytelling & cultural lessons',
    radius: '8px',
    fontDisplay: EDITORIAL_SERIF,
    fontBody: SANS_UI,
    bg: '#fdf9ef',
    bgGrad: 'linear-gradient(180deg, #fdf9ef 0%, #f7edd6 100%)',
    surface: '#fffdf8',
    surfaceSoft: '#f4e7c8',
    border: '#e5d1a6',
    text: '#2b1c0a',
    muted: '#6f5232',
    accent: '#b45309',
    accent2: '#0f766e',
    accentInk: '#ffffff',
    success: '#047857',
    warn: '#b45309',
    danger: '#b91c1c',
    shadow: '0 10px 26px rgba(43,28,10,0.09)',
  },
  'lantern-night': {
    id: 'lantern-night',
    label: 'Lantern Night',
    mode: 'dark',
    bestFor: 'Astronomy, night runners, Ramadan stories & starry exploration quests',
    radius: '10px',
    fontDisplay: SANS_UI,
    fontBody: SANS_UI,
    bg: '#0b132b',
    bgGrad: 'linear-gradient(180deg, #0b132b 0%, #132242 100%)',
    surface: '#142240',
    surfaceSoft: '#1c2f56',
    border: '#2a4170',
    text: '#f8fafc',
    muted: '#9bb3cc',
    accent: '#f5b82e',
    accent2: '#14b8a6',
    accentInk: '#0b132b',
    success: '#34d399',
    warn: '#fbbf24',
    danger: '#f87171',
    shadow: '0 16px 38px rgba(2,6,23,0.48)',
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

export interface CambridgeEnglishItem {
  word: string;
  pos: 'noun' | 'verb' | 'adjective' | 'adverb';
  stage: number;
  meaning: string;
  synonym: string;
  example: string;
}

/** Verified Cambridge Primary & Lower Secondary English vocabulary & grammar items. */
export const CAMBRIDGE_ENGLISH: readonly CambridgeEnglishItem[] = [
  { word: 'curious', pos: 'adjective', stage: 3, meaning: 'Eager to learn or know more about something.', synonym: 'inquisitive', example: 'The curious student tested how plants grow in shade.' },
  { word: 'observe', pos: 'verb', stage: 3, meaning: 'Watch carefully to notice details or changes.', synonym: 'examine', example: 'Observe the thermometer every two minutes.' },
  { word: 'ancient', pos: 'adjective', stage: 4, meaning: 'Belonging to the very distant past.', synonym: 'historic', example: 'Archaeologists studied an ancient stone map.' },
  { word: 'predict', pos: 'verb', stage: 4, meaning: 'Say what you think will happen next using clues.', synonym: 'forecast', example: 'Can you predict which magnet is stronger?' },
  { word: 'vivid', pos: 'adjective', stage: 5, meaning: 'Producing bright, clear images in the mind.', synonym: 'bright', example: 'She used vivid adjectives to describe the storm.' },
  { word: 'contrast', pos: 'verb', stage: 5, meaning: 'Compare two things to show how they are different.', synonym: 'differentiate', example: 'Contrast the life cycle of a frog and a butterfly.' },
  { word: 'persuade', pos: 'verb', stage: 6, meaning: 'Convince someone to agree using strong reasons.', synonym: 'convince', example: 'Use evidence to persuade readers to recycle.' },
  { word: 'resilient', pos: 'adjective', stage: 6, meaning: 'Able to recover quickly from difficulties.', synonym: 'adaptable', example: 'Desert plants are resilient in dry heat.' },
  { word: 'analyze', pos: 'verb', stage: 7, meaning: 'Break information into parts to understand it deeply.', synonym: 'evaluate', example: 'Analyze the bar chart before writing your conclusion.' },
  { word: 'coherent', pos: 'adjective', stage: 7, meaning: 'Clear, logical, and well connected.', synonym: 'logical', example: 'Each paragraph builds a coherent argument.' },
] as const;

export interface CambridgeScienceItem {
  topic: string;
  stage: number;
  term: string;
  fact: string;
  question: string;
  answer: string;
}

/** Verified Cambridge Primary & Lower Secondary Science concepts. */
export const CAMBRIDGE_SCIENCE: readonly CambridgeScienceItem[] = [
  { topic: 'Plants', stage: 3, term: 'Photosynthesis', fact: 'Green leaves use sunlight, water, and carbon dioxide to make food.', question: 'What gas do plants take in during photosynthesis?', answer: 'Carbon dioxide' },
  { topic: 'Matter', stage: 4, term: 'Evaporation', fact: 'Liquid water turns into water vapour when heated.', question: 'What process changes liquid water into water vapour?', answer: 'Evaporation' },
  { topic: 'Matter', stage: 4, term: 'Condensation', fact: 'Water vapour cools down and turns back into liquid droplets.', question: 'What forms water droplets on the outside of a cold glass?', answer: 'Condensation' },
  { topic: 'Forces', stage: 5, term: 'Friction', fact: 'Friction is a contact force that slows moving surfaces sliding past each other.', question: 'Which force slows down a bicycle when you squeeze the brakes?', answer: 'Friction' },
  { topic: 'Space', stage: 5, term: 'Orbit', fact: 'Earth takes about 365.25 days to complete one orbit around the Sun.', question: 'How long does Earth take to orbit the Sun once?', answer: 'About 365 days (1 year)' },
  { topic: 'Electricity', stage: 6, term: 'Conductor', fact: 'Materials like copper and iron let electric current flow easily.', question: 'Why are electrical wires usually made of copper?', answer: 'Copper is a good electrical conductor' },
  { topic: 'Human Body', stage: 6, term: 'Circulatory System', fact: 'The heart pumps blood carrying oxygen and nutrients through blood vessels.', question: 'Which organ pumps blood around the human body?', answer: 'The heart' },
  { topic: 'Ecosystems', stage: 7, term: 'Producer', fact: 'Plants and algae are producers that start every food chain using sunlight.', question: 'What role do green plants play at the start of a food chain?', answer: 'Producers' },
  { topic: 'Light', stage: 7, term: 'Refraction', fact: 'Light bends when it passes from air into water or glass at an angle.', question: 'Why does a straw look bent inside a glass of water?', answer: 'Refraction of light' },
  { topic: 'Chemistry', stage: 8, term: 'Atom', fact: 'Every element is made of tiny particles called atoms.', question: 'What is the basic building block of an element?', answer: 'An atom' },
] as const;

export interface CambridgeMathConcept {
  topic: string;
  stage: number;
  title: string;
  formula: string;
  example: string;
}

/** Verified Cambridge Math formulas and concepts for lessons, flashcards, and quizzes. */
export const CAMBRIDGE_MATH: readonly CambridgeMathConcept[] = [
  { topic: 'Geometry', stage: 4, title: 'Perimeter of a Rectangle', formula: 'P = 2 × (length + width)', example: 'A 6 cm by 4 cm rectangle has perimeter 20 cm.' },
  { topic: 'Geometry', stage: 4, title: 'Area of a Rectangle', formula: 'A = length × width', example: 'A 6 cm by 4 cm rectangle has area 24 cm².' },
  { topic: 'Geometry', stage: 5, title: 'Area of a Triangle', formula: 'A = ½ × base × height', example: 'Base 8 cm and height 5 cm gives area 20 cm².' },
  { topic: 'Angles', stage: 5, title: 'Angles in a Triangle', formula: 'a + b + c = 180°', example: 'If two angles are 60° and 70°, the third is 50°.' },
  { topic: 'Fractions', stage: 5, title: 'Percentage Conversion', formula: 'Percent = (part ÷ whole) × 100%', example: '3/4 = 0.75 = 75%.' },
  { topic: 'Data', stage: 6, title: 'Mean (Average)', formula: 'Mean = sum of values ÷ number of values', example: 'Mean of 4, 6, 8 is 18 ÷ 3 = 6.' },
  { topic: 'Speed', stage: 7, title: 'Distance, Speed & Time', formula: 'Speed = Distance ÷ Time', example: '120 km in 2 hours equals 60 km/h.' },
  { topic: 'Algebra', stage: 7, title: 'Linear Expression', formula: 'y = mx + c', example: 'When m = 2, c = 3, x = 4, then y = 11.' },
] as const;

export interface GeographyItem {
  name: string;
  category: 'continent' | 'ocean' | 'capital' | 'landmark';
  region: string;
  fact: string;
}

/** Verified World Geography facts for quizzes, map games, and lessons. */
export const WORLD_GEOGRAPHY: readonly GeographyItem[] = [
  { name: 'Asia', category: 'continent', region: 'Eastern Hemisphere', fact: 'The largest continent by both land area and population.' },
  { name: 'Africa', category: 'continent', region: 'Eastern Hemisphere', fact: 'Home to the Sahara Desert and the Nile River.' },
  { name: 'Pacific Ocean', category: 'ocean', region: 'Global', fact: 'The largest and deepest ocean on Earth.' },
  { name: 'London', category: 'capital', region: 'Europe', fact: 'Capital of the United Kingdom on the River Thames.' },
  { name: 'Tokyo', category: 'capital', region: 'Asia', fact: 'Capital of Japan and one of the world’s largest cities.' },
  { name: 'Cairo', category: 'capital', region: 'Africa', fact: 'Capital of Egypt located near the Nile Delta and Giza Pyramids.' },
  { name: 'Kuala Lumpur', category: 'capital', region: 'Asia', fact: 'Capital of Malaysia, known for the Petronas Twin Towers.' },
  { name: 'Amazon Rainforest', category: 'landmark', region: 'South America', fact: 'The world’s largest tropical rainforest, rich in biodiversity.' },
] as const;

