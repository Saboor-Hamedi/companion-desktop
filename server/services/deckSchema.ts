/**
 * @file server/services/deckSchema.ts
 * Shared typed schema, 12 theme palettes, and strict sanitizer for
 * `CompanionKit.deck` slide presentations exported to both PowerPoint (`.pptx`)
 * and widescreen 16:9 PDF (`.pdf`).
 * Modularization rule: keep every source file strictly <= 700 lines.
 */

export type DeckSlideLayout =
  | 'title'
  | 'bullets'
  | 'split'
  | 'visual'
  | 'two-column'
  | 'comparison'
  | 'stats'
  | 'chart'
  | 'timeline'
  | 'table'
  | 'quote'
  | 'quiz'
  | 'summary';

export interface DeckChartSpec {
  type: 'bar' | 'donut' | 'line' | 'progress';
  title?: string;
  unit?: string;
  data: Array<{ label: string; value: number; color?: string }>;
}

export interface DeckStepItem {
  step?: string;
  title: string;
  detail?: string;
}

export interface DeckSlideInput {
  layout?: DeckSlideLayout;
  kicker?: string;
  title?: string;
  subtitle?: string;
  body?: string;
  icon?: string;
  scene?: string;
  illustration?: string;
  image?: string;
  gif?: string;
  imageCaption?: string;
  bullets?: string[];
  leftTitle?: string;
  leftItems?: string[];
  rightTitle?: string;
  rightItems?: string[];
  stats?: Array<{ value: string; label: string }>;
  chart?: DeckChartSpec;
  steps?: DeckStepItem[];
  table?: { headers: string[]; rows: string[][] };
  quote?: string;
  attribution?: string;
  question?: string;
  options?: string[];
  answer?: number | string;
  explanation?: string;
  notes?: string;
}

export interface DeckExportPayload {
  title: string;
  subtitle?: string;
  author?: string;
  theme: string;
  transition?: string;
  slides: DeckSlideInput[];
}

export interface SlidePalette {
  bg: string;
  surface: string;
  surfaceSoft: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  accentInk: string;
  dark: boolean;
}

export const DECK_PALETTES: Record<string, SlidePalette> = {
  'slate-pro': { bg: 'F8FAFC', surface: 'FFFFFF', surfaceSoft: 'F1F5F9', border: 'CBD5E1', text: '0F172A', muted: '475569', accent: '1D4ED8', accent2: '0F766E', accentInk: 'FFFFFF', dark: false },
  'solid-obsidian': { bg: '0B0C10', surface: '14161C', surfaceSoft: '1C1F28', border: '2A2F3D', text: 'F8FAFC', muted: '94A3B8', accent: '38BDF8', accent2: 'F59E0B', accentInk: '082F49', dark: true },
  'paper-study': { bg: 'FAF8F3', surface: 'FFFFFF', surfaceSoft: 'F3EFE6', border: 'DDD6C7', text: '1C1917', muted: '57534E', accent: '0F766E', accent2: 'B45309', accentInk: 'FFFFFF', dark: false },
  'nordic-studio': { bg: 'F5F6F7', surface: 'FFFFFF', surfaceSoft: 'ECEEF1', border: 'D8DCE3', text: '111318', muted: '525866', accent: 'E11D48', accent2: '0F172A', accentInk: 'FFFFFF', dark: false },
  'mint-garden': { bg: 'F2FBF7', surface: 'FFFFFF', surfaceSoft: 'E6F5EE', border: 'C0E5D5', text: '0C241D', muted: '3E6257', accent: '047857', accent2: 'D97706', accentInk: 'FFFFFF', dark: false },
  'sky-meadow': { bg: 'F3F9FE', surface: 'FFFFFF', surfaceSoft: 'E5F2FB', border: 'BFD9EE', text: '0C2340', muted: '45607C', accent: '0369A1', accent2: '059669', accentInk: 'FFFFFF', dark: false },
  'science-lab': { bg: 'F4F7FA', surface: 'FFFFFF', surfaceSoft: 'EAF1F8', border: 'CBD9E8', text: '0B192C', muted: '4A607A', accent: '0284C7', accent2: 'D97706', accentInk: 'FFFFFF', dark: false },
  'arcade-midnight': { bg: '090D1A', surface: '121A30', surfaceSoft: '1B2644', border: '28365C', text: 'F1F5F9', muted: '94A3B8', accent: '38BDF8', accent2: 'F59E0B', accentInk: '082F49', dark: true },
  'tabletop-felt': { bg: '0D3B26', surface: '144D33', surfaceSoft: '1C5E40', border: '2C7554', text: 'F8FAFC', muted: 'B7D7C7', accent: 'EAB308', accent2: '34D399', accentInk: '1C1403', dark: true },
  'retro-pixel': { bg: '15131C', surface: '201D2B', surfaceSoft: '2B273A', border: '3E3954', text: 'FAFAF9', muted: 'A8A29E', accent: 'F97316', accent2: '22C55E', accentInk: '1C0A00', dark: true },
  'desert-gold': { bg: 'FDF9EF', surface: 'FFFDF8', surfaceSoft: 'F4E7C8', border: 'E2CB9B', text: '2B1C0A', muted: '6F5232', accent: 'B45309', accent2: '0F766E', accentInk: 'FFFFFF', dark: false },
  'lantern-night': { bg: '0B132B', surface: '142240', surfaceSoft: '1C2F56', border: '2A4170', text: 'F8FAFC', muted: '9BB3CC', accent: 'F5B82E', accent2: '14B8A6', accentInk: '0B132B', dark: true },
};

const VALID_LAYOUTS = new Set<DeckSlideLayout>([
  'title',
  'bullets',
  'split',
  'visual',
  'two-column',
  'comparison',
  'stats',
  'chart',
  'timeline',
  'table',
  'quote',
  'quiz',
  'summary',
]);

const VALID_CHART_TYPES = new Set<DeckChartSpec['type']>(['bar', 'donut', 'line', 'progress']);

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string' && typeof val !== 'number') return '';
  return String(val).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

function cleanList(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val.map((item) => cleanText(item, maxLen)).filter(Boolean).slice(0, maxItems);
}

function isPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.startsWith('127.') ||
    h.startsWith('10.') ||
    h.startsWith('169.254.') ||
    h.startsWith('192.168.') ||
    /^172\.(?:1[6-9]|2\d|3[01])\./.test(h) ||
    /^(?:fc|fd|fe80)/i.test(h)
  ) {
    return true;
  }
  return false;
}

function cleanImageRef(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const s = val.trim();
  if (!s || s.length > 2_000_000) return undefined;
  if (/^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=]+$/i.test(s)) return s;
  if (/^https?:\/\/[^\s"'<>]{4,500}$/i.test(s)) {
    try {
      const parsed = new URL(s);
      if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && !isPrivateHost(parsed.hostname)) {
        return parsed.toString();
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** Validates and normalizes an untrusted slide deck payload before PPTX or PDF export. */
export function sanitizeDeckPayload(raw: unknown): DeckExportPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.slides) || obj.slides.length === 0) return null;

  const title = cleanText(obj.title, 160) || 'Companion Presentation';
  const subtitle = cleanText(obj.subtitle, 240) || undefined;
  const author = cleanText(obj.author, 100) || 'Companion Studio';
  const rawTheme = cleanText(obj.theme, 40).toLowerCase();
  const theme = DECK_PALETTES[rawTheme] ? rawTheme : 'slate-pro';
  const transition = cleanText(obj.transition, 24).toLowerCase() || undefined;

  const slides: DeckSlideInput[] = [];
  for (const item of obj.slides.slice(0, 40)) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Record<string, unknown>;
    const rawLayout = cleanText(s.layout, 24).toLowerCase() as DeckSlideLayout;
    const layout: DeckSlideLayout = VALID_LAYOUTS.has(rawLayout) ? rawLayout : 'bullets';

    let stats: Array<{ value: string; label: string }> | undefined;
    if (Array.isArray(s.stats)) {
      const parsed = s.stats
        .filter((st): st is Record<string, unknown> => Boolean(st) && typeof st === 'object')
        .slice(0, 4)
        .map((st) => ({ value: cleanText(st.value, 48), label: cleanText(st.label, 96) }))
        .filter((st) => st.value || st.label);
      if (parsed.length > 0) stats = parsed;
    }

    let chart: DeckChartSpec | undefined;
    if (s.chart && typeof s.chart === 'object') {
      const ch = s.chart as Record<string, unknown>;
      const rawType = cleanText(ch.type, 16).toLowerCase() as DeckChartSpec['type'];
      const data = Array.isArray(ch.data)
        ? ch.data
            .filter((d): d is Record<string, unknown> => Boolean(d) && typeof d === 'object')
            .slice(0, 8)
            .map((d) => {
              const num = Number(d.value);
              const col = cleanText(d.color, 16).replace(/^#/, '');
              return {
                label: cleanText(d.label, 48) || 'Item',
                value: Number.isFinite(num) ? Math.max(0, num) : 0,
                color: /^[0-9a-f]{6}$/i.test(col) ? col.toUpperCase() : undefined,
              };
            })
        : [];
      if (data.length > 0) {
        chart = {
          type: VALID_CHART_TYPES.has(rawType) ? rawType : 'bar',
          title: cleanText(ch.title, 100) || undefined,
          unit: cleanText(ch.unit, 16) || undefined,
          data,
        };
      }
    }

    let steps: DeckStepItem[] | undefined;
    if (Array.isArray(s.steps)) {
      const parsed = s.steps
        .filter((st): st is Record<string, unknown> => Boolean(st) && typeof st === 'object')
        .slice(0, 5)
        .map((st, idx) => ({
          step: cleanText(st.step, 16) || `0${idx + 1}`,
          title: cleanText(st.title, 80),
          detail: cleanText(st.detail || st.description || st.body, 200) || undefined,
        }))
        .filter((st) => st.title);
      if (parsed.length > 0) steps = parsed;
    }

    let table: { headers: string[]; rows: string[][] } | undefined;
    const rawTableObj =
      s.table && typeof s.table === 'object'
        ? (s.table as Record<string, unknown>)
        : Array.isArray(s.headers) || Array.isArray(s.rows)
        ? s
        : null;
    if (rawTableObj) {
      const headers = cleanList(rawTableObj.headers, 6, 80);
      const rows = Array.isArray(rawTableObj.rows)
        ? rawTableObj.rows
            .filter(Array.isArray)
            .slice(0, 10)
            .map((row) => row.slice(0, 6).map((cell) => cleanText(cell, 120)))
        : [];
      if (headers.length > 0 || rows.length > 0) table = { headers, rows };
    }

    const rawAnswer = s.answer !== undefined ? s.answer : s.answerIndex;
    const answer =
      typeof rawAnswer === 'number' && Number.isFinite(rawAnswer)
        ? Math.floor(rawAnswer)
        : typeof rawAnswer === 'string'
        ? cleanText(rawAnswer, 120)
        : undefined;

    slides.push({
      layout,
      kicker: cleanText(s.kicker, 80) || undefined,
      title: cleanText(s.title, 180) || undefined,
      subtitle: cleanText(s.subtitle, 260) || undefined,
      body: cleanText(s.body, 900) || undefined,
      icon: cleanText(s.icon, 32).toLowerCase() || undefined,
      scene: cleanText(s.scene, 40).toLowerCase() || undefined,
      illustration: cleanText(s.illustration, 40).toLowerCase() || undefined,
      image: cleanImageRef(s.image),
      gif: cleanImageRef(s.gif),
      imageCaption: cleanText(s.imageCaption || s.caption, 140) || undefined,
      bullets: cleanList(s.bullets, 10, 260),
      leftTitle: cleanText(s.leftTitle, 100) || undefined,
      leftItems: cleanList(s.leftItems, 8, 220),
      rightTitle: cleanText(s.rightTitle, 100) || undefined,
      rightItems: cleanList(s.rightItems, 8, 220),
      stats,
      chart,
      steps,
      table,
      quote: cleanText(s.quote, 400) || undefined,
      attribution: cleanText(s.attribution, 120) || undefined,
      question: cleanText(s.question, 260) || undefined,
      options: cleanList(Array.isArray(s.options) ? s.options : s.choices, 6, 160),
      answer,
      explanation: cleanText(s.explanation, 300) || undefined,
      notes: cleanText(s.notes, 1200) || undefined,
    });
  }

  if (slides.length === 0) return null;
  return { title, subtitle, author, theme, transition, slides };
}

/** Converts any deck title into a strict ASCII-safe `.pptx` or `.pdf` download filename. */
export function toSafeDeckFilename(title: string, ext: 'pptx' | 'pdf'): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${slug || 'presentation'}.${ext}`;
}
