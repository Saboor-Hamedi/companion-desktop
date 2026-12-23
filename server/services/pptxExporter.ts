/**
 * @file server/services/pptxExporter.ts
 * Generates real, editable, designer-grade 16:9 widescreen PowerPoint (`.pptx`)
 * files in memory from `CompanionKit.deck` JSON payloads using `pptxgenjs`.
 * Features editorial cover art, native editable charts, connected timelines,
 * visual 2x2 cards, split visual panels, tables, quotes, quizzes, and speaker notes.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import PptxGenJSModule from 'pptxgenjs';
import {
  DECK_PALETTES,
  sanitizeDeckPayload,
  toSafeDeckFilename,
  type DeckExportPayload,
  type DeckSlideInput,
  type DeckSlideLayout,
} from './deckSchema.ts';
import { addNativeChart, addVisualShowcasePanel } from './pptxVisuals.ts';
import { injectPptxAnimations } from './pptxAnimationInjector.ts';
import { renderSlideAnimatedGifDataUri } from './slideArtworkRenderer.ts';

export { sanitizeDeckPayload, type DeckExportPayload, type DeckSlideInput, type DeckSlideLayout };

/** Converts any deck title into a strict ASCII-safe `.pptx` download filename. */
export function toSafePptxFilename(title: string): string {
  return toSafeDeckFilename(title, 'pptx');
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

    // 1. Editorial Cover / Title Slide with live animated GIF showcase panel
    if (isCover) {
      slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.12, fill: { color: pal.accent } });
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 7.7,
        y: 0.92,
        w: 4.95,
        h: 5.65,
        fill: { color: pal.surfaceSoft },
        line: { color: pal.border, pt: 1.2 },
        rectRadius: 0.16,
      });
      const coverUserImg = slideData.image || slideData.gif;
      const coverGif =
        coverUserImg && coverUserImg.startsWith('data:image/')
          ? coverUserImg
          : renderSlideAnimatedGifDataUri(slideData.scene || slideData.illustration || 'growth-rocket', pal);
      slide.addImage({
        data: coverGif,
        x: 7.82,
        y: 1.06,
        w: 4.71,
        h: 5.37,
        sizing: { type: 'contain', w: 4.71, h: 5.37 },
      });

      if (slideData.kicker) {
        slide.addText(slideData.kicker.toUpperCase(), {
          x: 0.85,
          y: 1.65,
          w: 6.5,
          h: 0.36,
          fontFace: FONT,
          fontSize: 12,
          bold: true,
          color: pal.accent,
        });
      }
      slide.addText(slideData.title || payload.title, {
        x: 0.85,
        y: 2.15,
        w: 6.55,
        h: 1.85,
        fontFace: FONT,
        fontSize: 38,
        bold: true,
        color: pal.text,
        valign: 'top',
      });
      const sub = slideData.subtitle || slideData.body || payload.subtitle;
      if (sub) {
        slide.addText(sub, {
          x: 0.85,
          y: 4.1,
          w: 6.45,
          h: 1.35,
          fontFace: FONT,
          fontSize: 16.5,
          color: pal.muted,
          valign: 'top',
        });
      }
      slide.addShape(pptx.ShapeType.rect, { x: 0.85, y: 6.28, w: 0.72, h: 0.05, fill: { color: pal.accent } });
      if (payload.author) {
        slide.addText(payload.author, {
          x: 0.85,
          y: 6.46,
          w: 7.5,
          h: 0.36,
          fontFace: FONT,
          fontSize: 12,
          bold: true,
          color: pal.muted,
        });
      }
      return;
    }

    // Top thin accent bar & quiet footer on content slides
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.06, fill: { color: pal.accent } });
    slide.addShape(pptx.ShapeType.line, { x: 0.7, y: 6.86, w: 11.93, h: 0, line: { color: pal.border, pt: 0.75 } });
    slide.addText(payload.title, { x: 0.7, y: 6.95, w: 9.5, h: 0.32, fontFace: FONT, fontSize: 10, color: pal.muted });
    slide.addText(`${idx + 1} / ${total}`, {
      x: 11.2,
      y: 6.95,
      w: 1.43,
      h: 0.32,
      align: 'right',
      fontFace: FONT,
      fontSize: 10,
      bold: true,
      color: pal.muted,
    });

    // Slide header
    let contentTop = 1.62;
    if (slideData.kicker) {
      slide.addText(slideData.kicker.toUpperCase(), {
        x: 0.7,
        y: 0.42,
        w: 11.9,
        h: 0.3,
        fontFace: FONT,
        fontSize: 10.5,
        bold: true,
        color: pal.accent,
      });
    }
    if (slideData.title) {
      slide.addText(slideData.title, {
        x: 0.7,
        y: slideData.kicker ? 0.74 : 0.5,
        w: 11.9,
        h: 0.72,
        fontFace: FONT,
        fontSize: 28,
        bold: true,
        color: pal.text,
      });
      contentTop = slideData.kicker ? 1.6 : 1.42;
    }
    if (slideData.subtitle) {
      slide.addText(slideData.subtitle, {
        x: 0.7,
        y: contentTop - 0.06,
        w: 11.9,
        h: 0.42,
        fontFace: FONT,
        fontSize: 14,
        color: pal.muted,
      });
      contentTop += 0.46;
    }

    const availH = Math.max(2.6, 6.62 - contentTop);

    // 2. Native Editable Chart Slide
    if (layout === 'chart' && slideData.chart) {
      addNativeChart(pptx, slide, slideData, pal, 0.7, contentTop, 11.93, availH, FONT);
      return;
    }

    // 3. Connected Timeline / Process Steps Slide
    if (layout === 'timeline' && slideData.steps && slideData.steps.length > 0) {
      const steps = slideData.steps;
      const gap = 0.24;
      const cardW = (11.93 - gap * (steps.length - 1)) / steps.length;
      const trackY = contentTop + 0.48;
      slide.addShape(pptx.ShapeType.line, {
        x: 0.7 + cardW * 0.5,
        y: trackY,
        w: 11.93 - cardW,
        h: 0,
        line: { color: pal.accent, pt: 2.2 },
      });
      steps.forEach((st, sIdx) => {
        const cx = 0.7 + sIdx * (cardW + gap);
        slide.addShape(pptx.ShapeType.ellipse, {
          x: cx + cardW * 0.5 - 0.28,
          y: trackY - 0.28,
          w: 0.56,
          h: 0.56,
          fill: { color: pal.accent },
        });
        slide.addText(st.step || `0${sIdx + 1}`, {
          x: cx + cardW * 0.5 - 0.28,
          y: trackY - 0.28,
          w: 0.56,
          h: 0.56,
          fontFace: FONT,
          fontSize: 12,
          bold: true,
          color: pal.accentInk,
          align: 'center',
          valign: 'middle',
        });
        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y: contentTop + 0.98,
          w: cardW,
          h: Math.max(2.4, availH - 1.05),
          fill: { color: pal.surface },
          line: { color: pal.border, pt: 1 },
          rectRadius: 0.12,
        });
        slide.addText(st.title, {
          x: cx + 0.2,
          y: contentTop + 1.2,
          w: cardW - 0.4,
          h: 0.6,
          fontFace: FONT,
          fontSize: 15,
          bold: true,
          color: pal.text,
        });
        if (st.detail) {
          slide.addText(st.detail, {
            x: cx + 0.2,
            y: contentTop + 1.85,
            w: cardW - 0.4,
            h: Math.max(1.4, availH - 2.1),
            fontFace: FONT,
            fontSize: 13,
            color: pal.muted,
            valign: 'top',
          });
        }
      });
      return;
    }

    // 4. Split / Visual Showcase Slide
    if (
      layout === 'split' ||
      layout === 'visual' ||
      slideData.illustration ||
      slideData.image ||
      slideData.gif ||
      slideData.scene
    ) {
      const leftW = 6.1;
      const rightX = 7.15;
      const rightW = 5.48;
      let ly = contentTop;
      if (slideData.body) {
        slide.addText(slideData.body, {
          x: 0.7,
          y: ly,
          w: leftW,
          h: 1.05,
          fontFace: FONT,
          fontSize: 15,
          color: pal.text,
          valign: 'top',
        });
        ly += 1.15;
      }
      const bullets = slideData.bullets || [];
      if (bullets.length > 0) {
        const cardH = Math.min(0.92, Math.max(0.62, (6.55 - ly - bullets.length * 0.12) / bullets.length));
        bullets.slice(0, 5).forEach((b, bi) => {
          slide.addShape(pptx.ShapeType.roundRect, {
            x: 0.7,
            y: ly,
            w: leftW,
            h: cardH,
            fill: { color: pal.surface },
            line: { color: pal.border, pt: 1 },
            rectRadius: 0.08,
          });
          slide.addShape(pptx.ShapeType.rect, { x: 0.7, y: ly, w: 0.08, h: cardH, fill: { color: pal.accent } });
          slide.addText(`${bi + 1}.  ${b}`, {
            x: 0.92,
            y: ly + 0.06,
            w: leftW - 0.35,
            h: cardH - 0.12,
            fontFace: FONT,
            fontSize: 13.5,
            color: pal.text,
            valign: 'middle',
          });
          ly += cardH + 0.12;
        });
      }
      if (slideData.chart) {
        addNativeChart(pptx, slide, slideData, pal, rightX, contentTop, rightW, availH, FONT);
      } else {
        addVisualShowcasePanel(pptx, slide, slideData, pal, rightX, contentTop, rightW, availH, FONT);
      }
      return;
    }

    // 5. Two-Column / Comparison Layout
    if (layout === 'two-column' || layout === 'comparison') {
      const colW = 5.75;
      const cols = [
        { x: 0.7, heading: slideData.leftTitle || 'Key Points', items: slideData.leftItems || [], bar: pal.accent },
        { x: 6.88, heading: slideData.rightTitle || 'Details', items: slideData.rightItems || [], bar: pal.accent2 },
      ];
      cols.forEach((col) => {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: col.x,
          y: contentTop,
          w: colW,
          h: availH,
          fill: { color: pal.surface },
          line: { color: pal.border, pt: 1 },
          rectRadius: 0.12,
        });
        slide.addShape(pptx.ShapeType.rect, { x: col.x, y: contentTop, w: colW, h: 0.08, fill: { color: col.bar } });
        slide.addText(col.heading, {
          x: col.x + 0.3,
          y: contentTop + 0.25,
          w: colW - 0.6,
          h: 0.45,
          fontFace: FONT,
          fontSize: 17,
          bold: true,
          color: col.bar,
        });
        if (col.items.length > 0) {
          slide.addText(
            col.items.map((text) => ({ text, options: { bullet: true, breakLine: true, paraSpaceAfter: 10 } })),
            {
              x: col.x + 0.3,
              y: contentTop + 0.82,
              w: colW - 0.6,
              h: availH - 1.05,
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

    // 6. Stats / KPI Grid Layout
    if (layout === 'stats' && slideData.stats && slideData.stats.length > 0) {
      const count = slideData.stats.length;
      const gap = 0.28;
      const cardW = (11.93 - gap * (count - 1)) / count;
      slideData.stats.forEach((st, sIdx) => {
        const cx = 0.7 + sIdx * (cardW + gap);
        const accentCol = sIdx % 2 === 0 ? pal.accent : pal.accent2;
        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y: contentTop + 0.15,
          w: cardW,
          h: 2.45,
          fill: { color: pal.surface },
          line: { color: pal.border, pt: 1 },
          rectRadius: 0.12,
        });
        slide.addShape(pptx.ShapeType.rect, { x: cx, y: contentTop + 0.15, w: cardW, h: 0.08, fill: { color: accentCol } });
        slide.addText(st.value, {
          x: cx + 0.2,
          y: contentTop + 0.58,
          w: cardW - 0.4,
          h: 0.85,
          fontFace: FONT,
          fontSize: 34,
          bold: true,
          color: accentCol,
          align: 'center',
        });
        slide.addText(st.label, {
          x: cx + 0.2,
          y: contentTop + 1.52,
          w: cardW - 0.4,
          h: 0.85,
          fontFace: FONT,
          fontSize: 13.5,
          color: pal.muted,
          align: 'center',
          valign: 'top',
        });
      });
      if (slideData.body) {
        slide.addText(slideData.body, {
          x: 0.7,
          y: contentTop + 2.85,
          w: 11.93,
          h: 1.5,
          fontFace: FONT,
          fontSize: 15,
          color: pal.text,
          valign: 'top',
        });
      }
      return;
    }

    // 7. Table Layout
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

    // 8. Quote Layout
    if (layout === 'quote') {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 1.1,
        y: contentTop + 0.3,
        w: 11.1,
        h: 3.65,
        fill: { color: pal.surface },
        line: { color: pal.border, pt: 1 },
        rectRadius: 0.14,
      });
      slide.addShape(pptx.ShapeType.rect, { x: 1.1, y: contentTop + 0.3, w: 0.1, h: 3.65, fill: { color: pal.accent } });
      slide.addText(`“${slideData.quote || slideData.body || ''}”`, {
        x: 1.65,
        y: contentTop + 0.7,
        w: 10.05,
        h: 2.25,
        fontFace: FONT,
        fontSize: 23,
        italic: true,
        color: pal.text,
        valign: 'middle',
      });
      if (slideData.attribution) {
        slide.addText(`— ${slideData.attribution}`, {
          x: 1.65,
          y: contentTop + 3.1,
          w: 10.05,
          h: 0.45,
          fontFace: FONT,
          fontSize: 14,
          bold: true,
          color: pal.accent,
        });
      }
      return;
    }

    // 9. Quiz Layout
    if (layout === 'quiz') {
      const qText = slideData.question || slideData.body || '';
      if (qText) {
        slide.addText(qText, {
          x: 0.7,
          y: contentTop,
          w: 11.93,
          h: 0.9,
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
        const by = contentTop + 1.1 + row * 1.15;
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
        slide.addNotes(`${slideData.notes ? `${slideData.notes}\n\n` : ''}Answer Key: ${ansLabel}`);
      }
      return;
    }

    // 10. Visual Card Grid / Bullets / Summary Layout (never raw flat markdown)
    let bodyY = contentTop;
    if (slideData.body) {
      slide.addText(slideData.body, {
        x: 0.7,
        y: bodyY,
        w: 11.93,
        h: slideData.bullets && slideData.bullets.length > 0 ? 0.95 : 4.3,
        fontFace: FONT,
        fontSize: 16,
        color: pal.text,
        valign: 'top',
      });
      bodyY += 1.05;
    }
    const bullets = slideData.bullets || [];
    if (bullets.length > 0 && bullets.length <= 4) {
      const gap = 0.28;
      const cw = (11.93 - gap) / 2;
      const ch = Math.min(2.05, (6.55 - bodyY - gap) / 2);
      bullets.forEach((text, bi) => {
        const col = bi % 2;
        const row = Math.floor(bi / 2);
        const cx = 0.7 + col * (cw + gap);
        const cy = bodyY + row * (ch + gap);
        const barCol = bi % 2 === 0 ? pal.accent : pal.accent2;
        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y: cy,
          w: cw,
          h: ch,
          fill: { color: pal.surface },
          line: { color: pal.border, pt: 1 },
          rectRadius: 0.12,
        });
        slide.addShape(pptx.ShapeType.rect, { x: cx, y: cy, w: cw, h: 0.06, fill: { color: barCol } });
        slide.addText(`0${bi + 1}`, {
          x: cx + 0.24,
          y: cy + 0.2,
          w: 0.7,
          h: 0.34,
          fontFace: FONT,
          fontSize: 13,
          bold: true,
          color: barCol,
        });
        slide.addText(text, {
          x: cx + 0.24,
          y: cy + 0.56,
          w: cw - 0.48,
          h: ch - 0.7,
          fontFace: FONT,
          fontSize: 15,
          color: pal.text,
          valign: 'top',
        });
      });
    } else if (bullets.length > 4) {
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
        bullets.map((text, bi) => ({
          text: `0${bi + 1}   ${text}`,
          options: { breakLine: true, paraSpaceAfter: 12 },
        })),
        {
          x: 1.0,
          y: bodyY + 0.28,
          w: 11.3,
          h: Math.max(1.8, 6.1 - bodyY),
          fontFace: FONT,
          fontSize: 16,
          color: pal.text,
          valign: 'top',
        }
      );
    }
  });

  const rawOut = await pptx.write({ outputType: 'nodebuffer' });
  const rawBuffer = Buffer.isBuffer(rawOut) ? rawOut : Buffer.from(rawOut as ArrayBuffer);
  const tr = payload.transition === 'fade' || payload.transition === 'zoom' ? payload.transition : 'slide';
  const animatedBuffer = await injectPptxAnimations(rawBuffer, tr);
  return {
    buffer: animatedBuffer,
    filename: toSafePptxFilename(payload.title),
  };
}
