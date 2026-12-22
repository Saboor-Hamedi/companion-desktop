/**
 * @file server/services/pptxExporter.ts
 * Generates real, editable 16:9 widescreen PowerPoint (`.pptx`) files in memory
 * from `CompanionKit.deck` JSON payloads using `pptxgenjs`.
 * Enforces strict payload bounds, theme-matched palettes, and safe filenames.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import PptxGenJSModule from 'pptxgenjs';

export type DeckSlideLayout =
  | 'title'
  | 'bullets'
  | 'two-column'
  | 'comparison'
  | 'stats'
  | 'table'
  | 'quote'
  | 'quiz'
  | 'summary';

export interface DeckSlideInput {
  layout?: DeckSlideLayout;
  kicker?: string;
  title?: string;
  subtitle?: string;
  body?: string;
  bullets?: string[];
  leftTitle?: string;
  leftItems?: string[];
  rightTitle?: string;
  rightItems?: string[];
  stats?: Array<{ value: string; label: string }>;
  table?: { headers: string[]; rows: string[][] };
  quote?: string;
  attribution?: string;
  question?: string;
  options?: string[];
  answer?: number | string;
  notes?: string;
}

export interface DeckExportPayload {
  title: string;
  subtitle?: string;
  author?: string;
  theme: string;
  slides: DeckSlideInput[];
}

interface SlidePalette {
  bg: string;
  surface: string;
  surfaceSoft: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  accentInk: string;
}

const DECK_PALETTES: Record<string, SlidePalette> = {
  'slate-pro': { bg: 'F8FAFC', surface: 'FFFFFF', surfaceSoft: 'F1F5F9', border: 'E2E8F0', text: '0F172A', muted: '475569', accent: '1D4ED8', accent2: '0F766E', accentInk: 'FFFFFF' },
  'solid-obsidian': { bg: '0B0C10', surface: '14161C', surfaceSoft: '1C1F28', border: '262A36', text: 'F8FAFC', muted: '94A3B8', accent: '38BDF8', accent2: 'F59E0B', accentInk: '082F49' },
  'paper-study': { bg: 'FAF8F3', surface: 'FFFFFF', surfaceSoft: 'F3EFE6', border: 'E2DCD0', text: '1C1917', muted: '57534E', accent: '0F766E', accent2: 'B45309', accentInk: 'FFFFFF' },
  'nordic-studio': { bg: 'F5F6F7', surface: 'FFFFFF', surfaceSoft: 'ECEEF1', border: 'DFE2E7', text: '111318', muted: '525866', accent: 'E11D48', accent2: '111318', accentInk: 'FFFFFF' },
  'mint-garden': { bg: 'F2FBF7', surface: 'FFFFFF', surfaceSoft: 'E6F5EE', border: 'C6E8DA', text: '0C241D', muted: '3E6257', accent: '047857', accent2: 'D97706', accentInk: 'FFFFFF' },
  'sky-meadow': { bg: 'F3F9FE', surface: 'FFFFFF', surfaceSoft: 'E5F2FB', border: 'C7DFF2', text: '0C2340', muted: '45607C', accent: '0369A1', accent2: '059669', accentInk: 'FFFFFF' },
  'science-lab': { bg: 'F4F7FA', surface: 'FFFFFF', surfaceSoft: 'EAF1F8', border: 'D3DFEC', text: '0B192C', muted: '4A607A', accent: '0284C7', accent2: 'D97706', accentInk: 'FFFFFF' },
  'arcade-midnight': { bg: '090D1A', surface: '121A30', surfaceSoft: '1B2644', border: '28365C', text: 'F1F5F9', muted: '94A3B8', accent: '38BDF8', accent2: 'F59E0B', accentInk: '082F49' },
  'tabletop-felt': { bg: '0D3B26', surface: '144D33', surfaceSoft: '1C5E40', border: '2C7554', text: 'F8FAFC', muted: 'B7D7C7', accent: 'EAB308', accent2: '34D399', accentInk: '1C1403' },
  'retro-pixel': { bg: '15131C', surface: '201D2B', surfaceSoft: '2B273A', border: '3E3954', text: 'FAFAF9', muted: 'A8A29E', accent: 'F97316', accent2: '22C55E', accentInk: '1C0A00' },
  'desert-gold': { bg: 'FDF9EF', surface: 'FFFDF8', surfaceSoft: 'F4E7C8', border: 'E5D1A6', text: '2B1C0A', muted: '6F5232', accent: 'B45309', accent2: '0F766E', accentInk: 'FFFFFF' },
  'lantern-night': { bg: '0B132B', surface: '142240', surfaceSoft: '1C2F56', border: '2A4170', text: 'F8FAFC', muted: '9BB3CC', accent: 'F5B82E', accent2: '14B8A6', accentInk: '0B132B' },
};

const VALID_LAYOUTS = new Set<DeckSlideLayout>([
  'title',
  'bullets',
  'two-column',
  'comparison',
  'stats',
  'table',
  'quote',
  'quiz',
  'summary',
]);

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string' && typeof val !== 'number') return '';
  return String(val).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

function cleanList(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => cleanText(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

/** Validates and normalizes an untrusted slide deck payload before PPTX rendering. */
export function sanitizeDeckPayload(raw: unknown): DeckExportPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.slides) || obj.slides.length === 0) return null;

  const title = cleanText(obj.title, 160) || 'Companion Presentation';
  const subtitle = cleanText(obj.subtitle, 240) || undefined;
  const author = cleanText(obj.author, 100) || 'Companion Studio';
  const rawTheme = cleanText(obj.theme, 40).toLowerCase();
  const theme = DECK_PALETTES[rawTheme] ? rawTheme : 'slate-pro';

  const slides: DeckSlideInput[] = [];
  for (const item of obj.slides.slice(0, 40)) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Record<string, unknown>;
    const rawLayout = cleanText(s.layout, 24).toLowerCase() as DeckSlideLayout;
    const layout: DeckSlideLayout = VALID_LAYOUTS.has(rawLayout) ? rawLayout : 'bullets';

    let stats: Array<{ value: string; label: string }> | undefined;
    if (Array.isArray(s.stats)) {
      const parsedStats = s.stats
        .filter((st): st is Record<string, unknown> => Boolean(st) && typeof st === 'object')
        .slice(0, 4)
        .map((st) => ({
          value: cleanText(st.value, 48),
          label: cleanText(st.label, 90),
        }))
        .filter((st) => st.value || st.label);
      if (parsedStats.length > 0) stats = parsedStats;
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
      bullets: cleanList(s.bullets, 10, 260),
      leftTitle: cleanText(s.leftTitle, 100) || undefined,
      leftItems: cleanList(s.leftItems, 8, 220),
      rightTitle: cleanText(s.rightTitle, 100) || undefined,
      rightItems: cleanList(s.rightItems, 8, 220),
      stats,
      table,
      quote: cleanText(s.quote, 400) || undefined,
      attribution: cleanText(s.attribution, 120) || undefined,
      question: cleanText(s.question, 260) || undefined,
      options: cleanList(Array.isArray(s.options) ? s.options : s.choices, 6, 160),
      answer,
      notes: cleanText(s.notes, 1200) || undefined,
    });
  }

  if (slides.length === 0) return null;
  return { title, subtitle, author, theme, slides };
}

/** Converts any deck title into a strict ASCII-safe `.pptx` download filename. */
export function toSafePptxFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${slug || 'presentation'}.pptx`;
}

function resolvePptxConstructor() {
  const mod = PptxGenJSModule as unknown as {
    default?: new () => InstanceType<typeof PptxGenJSModule>;
  };
  return typeof PptxGenJSModule === 'function' ? PptxGenJSModule : mod.default!;
}

/** Builds a clean, editable 16:9 widescreen `.pptx` binary buffer in memory. */
export async function generatePptxBuffer(
  payload: DeckExportPayload
): Promise<{ buffer: Buffer; filename: string }> {
  const PptxGenJS = resolvePptxConstructor();
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pptx.title = payload.title;
  pptx.author = payload.author || 'Companion Studio';
  pptx.subject = payload.subtitle || payload.title;

  const pal = DECK_PALETTES[payload.theme] || DECK_PALETTES['slate-pro'];
  const total = payload.slides.length;
  const FONT = 'Calibri';

  payload.slides.forEach((slideData, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: pal.bg };
    if (slideData.notes) slide.addNotes(slideData.notes);

    const layout = slideData.layout || (idx === 0 ? 'title' : 'bullets');
    const isCover = layout === 'title';

    // Quiet footer bar on non-cover slides
    if (!isCover) {
      slide.addShape(pptx.ShapeType.line, {
        x: 0.7,
        y: 6.85,
        w: 11.93,
        h: 0,
        line: { color: pal.border, pt: 0.75 },
      });
      slide.addText(payload.title, {
        x: 0.7,
        y: 6.94,
        w: 9.5,
        h: 0.32,
        fontFace: FONT,
        fontSize: 10,
        color: pal.muted,
      });
      slide.addText(`${idx + 1} / ${total}`, {
        x: 11.2,
        y: 6.94,
        w: 1.43,
        h: 0.32,
        align: 'right',
        fontFace: FONT,
        fontSize: 10,
        color: pal.muted,
      });
    }

    // 1. Cover / Title Slide
    if (isCover) {
      slide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 13.333,
        h: 0.14,
        fill: { color: pal.accent },
      });
      if (slideData.kicker) {
        slide.addText(slideData.kicker, {
          x: 0.9,
          y: 1.75,
          w: 11.5,
          h: 0.4,
          fontFace: FONT,
          fontSize: 13,
          bold: true,
          color: pal.accent,
        });
      }
      slide.addText(slideData.title || payload.title, {
        x: 0.9,
        y: 2.25,
        w: 11.5,
        h: 1.6,
        fontFace: FONT,
        fontSize: 40,
        bold: true,
        color: pal.text,
        valign: 'top',
      });
      const sub = slideData.subtitle || slideData.body || payload.subtitle;
      if (sub) {
        slide.addText(sub, {
          x: 0.9,
          y: 3.95,
          w: 10.6,
          h: 1.2,
          fontFace: FONT,
          fontSize: 18,
          color: pal.muted,
          valign: 'top',
        });
      }
      if (payload.author) {
        slide.addText(payload.author, {
          x: 0.9,
          y: 6.45,
          w: 8,
          h: 0.36,
          fontFace: FONT,
          fontSize: 12,
          color: pal.muted,
        });
      }
      return;
    }

    // Standard slide header (kicker + title)
    let contentTop = 1.65;
    if (slideData.kicker) {
      slide.addText(slideData.kicker, {
        x: 0.7,
        y: 0.45,
        w: 11.9,
        h: 0.34,
        fontFace: FONT,
        fontSize: 11,
        bold: true,
        color: pal.accent,
      });
    }
    if (slideData.title) {
      slide.addText(slideData.title, {
        x: 0.7,
        y: slideData.kicker ? 0.78 : 0.55,
        w: 11.9,
        h: 0.75,
        fontFace: FONT,
        fontSize: 28,
        bold: true,
        color: pal.text,
      });
      contentTop = slideData.kicker ? 1.68 : 1.48;
    }
    if (slideData.subtitle) {
      slide.addText(slideData.subtitle, {
        x: 0.7,
        y: contentTop - 0.1,
        w: 11.9,
        h: 0.45,
        fontFace: FONT,
        fontSize: 14,
        color: pal.muted,
      });
      contentTop += 0.48;
    }

    // 2. Two-Column / Comparison Layout
    if (layout === 'two-column' || layout === 'comparison') {
      const colW = 5.75;
      const colH = 6.6 - contentTop;
      const cols = [
        { x: 0.7, heading: slideData.leftTitle || 'Key Points', items: slideData.leftItems || [] },
        { x: 6.88, heading: slideData.rightTitle || 'Details', items: slideData.rightItems || [] },
      ];
      cols.forEach((col) => {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: col.x,
          y: contentTop,
          w: colW,
          h: colH,
          fill: { color: pal.surface },
          line: { color: pal.border, pt: 1 },
          rectRadius: 0.12,
        });
        slide.addText(col.heading, {
          x: col.x + 0.3,
          y: contentTop + 0.25,
          w: colW - 0.6,
          h: 0.45,
          fontFace: FONT,
          fontSize: 17,
          bold: true,
          color: pal.accent,
        });
        if (col.items.length > 0) {
          slide.addText(
            col.items.map((text) => ({
              text,
              options: { bullet: true, breakLine: true, paraSpaceAfter: 10 },
            })),
            {
              x: col.x + 0.3,
              y: contentTop + 0.82,
              w: colW - 0.6,
              h: colH - 1.05,
              fontFace: FONT,
              fontSize: 14.5,
              color: pal.text,
              valign: 'top',
            }
          );
        }
      });
      return;
    }

    // 3. Stats / KPI Grid Layout
    if (layout === 'stats' && slideData.stats && slideData.stats.length > 0) {
      const count = slideData.stats.length;
      const gap = 0.28;
      const cardW = (11.93 - gap * (count - 1)) / count;
      slideData.stats.forEach((st, sIdx) => {
        const cx = 0.7 + sIdx * (cardW + gap);
        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y: contentTop + 0.15,
          w: cardW,
          h: 2.35,
          fill: { color: pal.surface },
          line: { color: pal.border, pt: 1 },
          rectRadius: 0.12,
        });
        slide.addText(st.value, {
          x: cx + 0.2,
          y: contentTop + 0.55,
          w: cardW - 0.4,
          h: 0.85,
          fontFace: FONT,
          fontSize: 32,
          bold: true,
          color: pal.accent,
          align: 'center',
        });
        slide.addText(st.label, {
          x: cx + 0.2,
          y: contentTop + 1.48,
          w: cardW - 0.4,
          h: 0.75,
          fontFace: FONT,
          fontSize: 13.5,
          color: pal.muted,
          align: 'center',
          valign: 'top',
        });
      });
      if (slideData.body || (slideData.bullets && slideData.bullets.length > 0)) {
        const extraY = contentTop + 2.75;
        if (slideData.body) {
          slide.addText(slideData.body, {
            x: 0.7,
            y: extraY,
            w: 11.93,
            h: 1.5,
            fontFace: FONT,
            fontSize: 15,
            color: pal.text,
            valign: 'top',
          });
        } else if (slideData.bullets) {
          slide.addText(
            slideData.bullets.map((text) => ({
              text,
              options: { bullet: true, breakLine: true, paraSpaceAfter: 8 },
            })),
            {
              x: 0.7,
              y: extraY,
              w: 11.93,
              h: 1.9,
              fontFace: FONT,
              fontSize: 15,
              color: pal.text,
              valign: 'top',
            }
          );
        }
      }
      return;
    }

    // 4. Table Layout
    if (layout === 'table' && slideData.table) {
      const tableRows: Array<Array<{ text: string; options?: Record<string, unknown> }>> = [];
      if (slideData.table.headers.length > 0) {
        tableRows.push(
          slideData.table.headers.map((h) => ({
            text: h,
            options: { bold: true, fill: { color: pal.accent }, color: pal.accentInk, fontSize: 13 },
          }))
        );
      }
      slideData.table.rows.forEach((row, rIdx) => {
        tableRows.push(
          row.map((cell) => ({
            text: cell,
            options: {
              fill: { color: rIdx % 2 === 0 ? pal.surface : pal.surfaceSoft },
              color: pal.text,
              fontSize: 12.5,
            },
          }))
        );
      });
      if (tableRows.length > 0) {
        slide.addTable(tableRows, {
          x: 0.7,
          y: contentTop + 0.1,
          w: 11.93,
          border: { pt: 0.75, color: pal.border },
          fontFace: FONT,
          valign: 'middle',
          margin: [6, 8, 6, 8],
        });
      }
      return;
    }

    // 5. Quote Layout
    if (layout === 'quote') {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 1.1,
        y: contentTop + 0.35,
        w: 11.1,
        h: 3.6,
        fill: { color: pal.surface },
        line: { color: pal.border, pt: 1 },
        rectRadius: 0.14,
      });
      slide.addText(`“${slideData.quote || slideData.body || ''}”`, {
        x: 1.6,
        y: contentTop + 0.75,
        w: 10.1,
        h: 2.2,
        fontFace: FONT,
        fontSize: 23,
        italic: true,
        color: pal.text,
        valign: 'middle',
      });
      if (slideData.attribution) {
        slide.addText(`— ${slideData.attribution}`, {
          x: 1.6,
          y: contentTop + 3.1,
          w: 10.1,
          h: 0.45,
          fontFace: FONT,
          fontSize: 14,
          bold: true,
          color: pal.accent,
        });
      }
      return;
    }

    // 6. Quiz / Check-for-Understanding Slide
    if (layout === 'quiz') {
      const qText = slideData.question || slideData.body || '';
      if (qText) {
        slide.addText(qText, {
          x: 0.7,
          y: contentTop,
          w: 11.93,
          h: 0.95,
          fontFace: FONT,
          fontSize: 20,
          bold: true,
          color: pal.text,
          valign: 'top',
        });
      }
      const opts = slideData.options || [];
      const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
      opts.forEach((opt, oIdx) => {
        const col = oIdx % 2;
        const row = Math.floor(oIdx / 2);
        const bx = 0.7 + col * 6.1;
        const by = contentTop + 1.15 + row * 1.15;
        slide.addShape(pptx.ShapeType.roundRect, {
          x: bx,
          y: by,
          w: 5.8,
          h: 0.92,
          fill: { color: pal.surface },
          line: { color: pal.border, pt: 1 },
          rectRadius: 0.1,
        });
        slide.addText(`${letters[oIdx] || oIdx + 1}.  ${opt}`, {
          x: bx + 0.25,
          y: by + 0.12,
          w: 5.3,
          h: 0.68,
          fontFace: FONT,
          fontSize: 15,
          color: pal.text,
          valign: 'middle',
        });
      });
      if (slideData.answer !== undefined) {
        const ansLabel =
          typeof slideData.answer === 'number' && opts[slideData.answer]
            ? `${letters[slideData.answer] || slideData.answer + 1}. ${opts[slideData.answer]}`
            : String(slideData.answer);
        slide.addNotes(
          `${slideData.notes ? `${slideData.notes}\n\n` : ''}Answer Key: ${ansLabel}`
        );
      }
      return;
    }

    // 7. Default Bullets / Summary / Body Layout
    let bodyY = contentTop;
    if (slideData.body) {
      slide.addText(slideData.body, {
        x: 0.7,
        y: bodyY,
        w: 11.93,
        h: slideData.bullets && slideData.bullets.length > 0 ? 1.15 : 4.5,
        fontFace: FONT,
        fontSize: 16.5,
        color: pal.text,
        valign: 'top',
      });
      bodyY += 1.25;
    }
    if (slideData.bullets && slideData.bullets.length > 0) {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.7,
        y: bodyY,
        w: 11.93,
        h: Math.max(2.2, 6.55 - bodyY),
        fill: { color: pal.surface },
        line: { color: pal.border, pt: 1 },
        rectRadius: 0.12,
      });
      slide.addText(
        slideData.bullets.map((text) => ({
          text,
          options: { bullet: true, breakLine: true, paraSpaceAfter: 12 },
        })),
        {
          x: 1.05,
          y: bodyY + 0.3,
          w: 11.2,
          h: Math.max(1.8, 6.1 - bodyY),
          fontFace: FONT,
          fontSize: 17,
          color: pal.text,
          valign: 'top',
        }
      );
    }
  });

  const rawOut = await pptx.write({ outputType: 'nodebuffer' });
  const buffer = Buffer.isBuffer(rawOut) ? rawOut : Buffer.from(rawOut as ArrayBuffer);
  return {
    buffer,
    filename: toSafePptxFilename(payload.title),
  };
}
