/**
 * @file server/services/pdfExporter.ts
 * Generates real, crisp 16:9 widescreen PDF presentations (`960 x 540 pt`)
 * directly in memory using `pdf-lib` from `CompanionKit.deck` JSON payloads.
 * Supports all rich layouts (cover hero, split visual, vector charts, timelines,
 * KPI stats, two-column comparisons, tables, quotes, quizzes, and embedded images).
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  DECK_PALETTES,
  toSafeDeckFilename,
  type DeckExportPayload,
} from './deckSchema.ts';
import {
  drawChartVector,
  drawRectTop,
  drawVisualArtworkCard,
  drawWrappedTop,
  hexRgb,
  MARGIN_X,
  PAGE_H,
  PAGE_W,
  pdfSafe,
  tryEmbedDataImage,
} from './pdfPrimitives.ts';

/** Builds a crisp, multi-slide 16:9 widescreen PDF binary buffer in memory. */
export async function generatePdfBuffer(
  payload: DeckExportPayload
): Promise<{ buffer: Buffer; filename: string }> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(pdfSafe(payload.title));
  pdfDoc.setAuthor(pdfSafe(payload.author || 'Companion Studio'));
  pdfDoc.setCreator('Companion Studio Presentation Engine');

  const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const pal = DECK_PALETTES[payload.theme] || DECK_PALETTES['slate-pro'];
  const total = payload.slides.length;

  for (let idx = 0; idx < total; idx++) {
    const slideData = payload.slides[idx];
    const page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    const layout = slideData.layout || (idx === 0 ? 'title' : 'bullets');
    const isCover = layout === 'title';

    // Slide background
    drawRectTop(page, 0, 0, PAGE_W, PAGE_H, pal.bg);

    if (isCover) {
      // Modern editorial keynote cover: top accent bar + framed full-color artwork panel
      drawRectTop(page, 0, 0, PAGE_W, 8, pal.accent);
      const artX = PAGE_W - 386;
      const artY = 66;
      const artW = 334;
      const artH = PAGE_H - 132;
      const coverImgUrl = slideData.image || slideData.gif;
      const embeddedCover = coverImgUrl
        ? await tryEmbedDataImage(pdfDoc, page, coverImgUrl, artX, artY, artW, artH)
        : false;
      if (!embeddedCover) {
        await drawVisualArtworkCard(
          pdfDoc,
          page,
          artX,
          artY,
          artW,
          artH,
          { ...slideData, illustration: slideData.scene || slideData.illustration || 'growth-rocket', imageCaption: '' },
          pal,
          fontBold,
          fontReg
        );
      }

      const coverMaxW = PAGE_W - 468;
      let y = 128;
      if (slideData.kicker) {
        y = drawWrappedTop(page, slideData.kicker.toUpperCase(), {
          x: MARGIN_X,
          topY: y,
          maxW: coverMaxW,
          font: fontBold,
          size: 11.5,
          color: hexRgb(pal.accent),
          maxLines: 1,
        });
        y += 10;
      }
      y = drawWrappedTop(page, slideData.title || payload.title, {
        x: MARGIN_X,
        topY: y,
        maxW: coverMaxW,
        font: fontBold,
        size: 36,
        color: hexRgb(pal.text),
        lineHeight: 43,
        maxLines: 3,
      });
      const sub = slideData.subtitle || slideData.body || payload.subtitle;
      if (sub) {
        drawWrappedTop(page, sub, {
          x: MARGIN_X,
          topY: y + 14,
          maxW: coverMaxW,
          font: fontReg,
          size: 15.5,
          color: hexRgb(pal.muted),
          lineHeight: 23,
          maxLines: 4,
        });
      }
      // Footer metadata on cover
      drawRectTop(page, MARGIN_X, PAGE_H - 64, 48, 3, pal.accent);
      drawWrappedTop(page, payload.author || 'Companion Studio', {
        x: MARGIN_X,
        topY: PAGE_H - 50,
        maxW: 400,
        font: fontBold,
        size: 11,
        color: hexRgb(pal.muted),
        maxLines: 1,
      });
      continue;
    }

    // Top thin accent hairline + quiet footer bar
    drawRectTop(page, 0, 0, PAGE_W, 4, pal.accent);
    page.drawLine({
      start: { x: MARGIN_X, y: 44 },
      end: { x: PAGE_W - MARGIN_X, y: 44 },
      thickness: 0.75,
      color: hexRgb(pal.border),
    });
    drawWrappedTop(page, payload.title, {
      x: MARGIN_X,
      topY: PAGE_H - 34,
      maxW: 640,
      font: fontReg,
      size: 10,
      color: hexRgb(pal.muted),
      maxLines: 1,
    });
    drawWrappedTop(page, `${idx + 1} / ${total}`, {
      x: PAGE_W - MARGIN_X - 90,
      topY: PAGE_H - 34,
      maxW: 90,
      font: fontBold,
      size: 10,
      color: hexRgb(pal.muted),
      align: 'right',
      maxLines: 1,
    });

    // Slide header
    let contentTop = 34;
    if (slideData.kicker) {
      contentTop = drawWrappedTop(page, slideData.kicker.toUpperCase(), {
        x: MARGIN_X,
        topY: contentTop,
        maxW: PAGE_W - MARGIN_X * 2,
        font: fontBold,
        size: 10.5,
        color: hexRgb(pal.accent),
        maxLines: 1,
      });
      contentTop += 4;
    }
    if (slideData.title) {
      contentTop = drawWrappedTop(page, slideData.title, {
        x: MARGIN_X,
        topY: contentTop,
        maxW: PAGE_W - MARGIN_X * 2,
        font: fontBold,
        size: 25,
        color: hexRgb(pal.text),
        lineHeight: 31,
        maxLines: 2,
      });
      contentTop += 6;
    }
    if (slideData.subtitle) {
      contentTop = drawWrappedTop(page, slideData.subtitle, {
        x: MARGIN_X,
        topY: contentTop,
        maxW: PAGE_W - MARGIN_X * 2,
        font: fontReg,
        size: 13,
        color: hexRgb(pal.muted),
        maxLines: 2,
      });
      contentTop += 10;
    } else {
      contentTop += 10;
    }

    const availH = PAGE_H - 64 - contentTop;

    // 1. Chart layout
    if (layout === 'chart' && slideData.chart) {
      drawChartVector(page, slideData, contentTop, pal, fontBold, fontReg, MARGIN_X, PAGE_W - MARGIN_X * 2, Math.min(310, availH));
      continue;
    }

    // 2. Timeline / Process steps layout
    if (layout === 'timeline' && slideData.steps && slideData.steps.length > 0) {
      const steps = slideData.steps;
      const gap = 16;
      const cardW = (PAGE_W - MARGIN_X * 2 - gap * (steps.length - 1)) / steps.length;
      const trackY = PAGE_H - (contentTop + 34);
      page.drawLine({
        start: { x: MARGIN_X + cardW * 0.5, y: trackY },
        end: { x: PAGE_W - MARGIN_X - cardW * 0.5, y: trackY },
        thickness: 2,
        color: hexRgb(pal.accent),
      });
      steps.forEach((st, sIdx) => {
        const cx = MARGIN_X + sIdx * (cardW + gap);
        const midX = cx + cardW * 0.5;
        page.drawCircle({ x: midX, y: trackY, size: 18, color: hexRgb(pal.accent) });
        drawWrappedTop(page, st.step || `0${sIdx + 1}`, {
          x: midX - 18,
          topY: contentTop + 26,
          maxW: 36,
          font: fontBold,
          size: 11,
          color: hexRgb(pal.accentInk),
          align: 'center',
          maxLines: 1,
        });
        drawRectTop(page, cx, contentTop + 68, cardW, Math.min(220, availH - 74), pal.surface, pal.border, 1);
        const nextY = drawWrappedTop(page, st.title, {
          x: cx + 14,
          topY: contentTop + 84,
          maxW: cardW - 28,
          font: fontBold,
          size: 13.5,
          color: hexRgb(pal.text),
          maxLines: 2,
        });
        if (st.detail) {
          drawWrappedTop(page, st.detail, {
            x: cx + 14,
            topY: nextY + 8,
            maxW: cardW - 28,
            font: fontReg,
            size: 11.5,
            color: hexRgb(pal.muted),
            maxLines: 6,
          });
        }
      });
      continue;
    }

    // 3. Split / Visual layout (Text cards left + Chart / Image / Vector Visual right)
    if (
      layout === 'split' ||
      layout === 'visual' ||
      slideData.illustration ||
      slideData.image ||
      slideData.gif ||
      (slideData.scene && !isCover)
    ) {
      const leftW = 445;
      const rightX = MARGIN_X + leftW + 24;
      const rightW = PAGE_W - MARGIN_X - rightX;
      const panelH = Math.min(320, availH);

      let ly = contentTop;
      if (slideData.body) {
        ly = drawWrappedTop(page, slideData.body, {
          x: MARGIN_X,
          topY: ly,
          maxW: leftW,
          font: fontReg,
          size: 13.5,
          color: hexRgb(pal.text),
          lineHeight: 20,
          maxLines: 4,
        });
        ly += 12;
      }
      const bullets = slideData.bullets || [];
      bullets.slice(0, 5).forEach((b, bi) => {
        const cardH = Math.min(54, Math.max(38, (panelH - (ly - contentTop) - 24) / Math.max(1, bullets.length)));
        drawRectTop(page, MARGIN_X, ly, leftW, cardH, pal.surface, pal.border, 1);
        drawRectTop(page, MARGIN_X, ly, 4, cardH, pal.accent);
        drawWrappedTop(page, `${bi + 1}.  ${b}`, {
          x: MARGIN_X + 14,
          topY: ly + 11,
          maxW: leftW - 24,
          font: fontReg,
          size: 12,
          color: hexRgb(pal.text),
          maxLines: 2,
        });
        ly += cardH + 8;
      });

      if (slideData.chart) {
        drawChartVector(page, slideData, contentTop, pal, fontBold, fontReg, rightX, rightW, panelH);
      } else {
        const imgUrl = slideData.image || slideData.gif;
        const embedded = imgUrl ? await tryEmbedDataImage(pdfDoc, page, imgUrl, rightX, contentTop, rightW, panelH) : false;
        if (!embedded) {
          await drawVisualArtworkCard(pdfDoc, page, rightX, contentTop, rightW, panelH, slideData, pal, fontBold, fontReg);
        }
      }
      continue;
    }

    // 4. Two-Column / Comparison layout
    if (layout === 'two-column' || layout === 'comparison') {
      const colW = (PAGE_W - MARGIN_X * 2 - 24) / 2;
      const colH = Math.min(315, availH);
      const cols = [
        { x: MARGIN_X, heading: slideData.leftTitle || 'Key Points', items: slideData.leftItems || [], bar: pal.accent },
        { x: MARGIN_X + colW + 24, heading: slideData.rightTitle || 'Details', items: slideData.rightItems || [], bar: pal.accent2 },
      ];
      cols.forEach((col) => {
        drawRectTop(page, col.x, contentTop, colW, colH, pal.surface, pal.border, 1);
        drawRectTop(page, col.x, contentTop, colW, 5, col.bar);
        let cy = drawWrappedTop(page, col.heading, {
          x: col.x + 20,
          topY: contentTop + 20,
          maxW: colW - 40,
          font: fontBold,
          size: 15,
          color: hexRgb(col.bar),
          maxLines: 1,
        });
        cy += 10;
        col.items.forEach((item) => {
          cy = drawWrappedTop(page, `-  ${item}`, {
            x: col.x + 20,
            topY: cy,
            maxW: colW - 40,
            font: fontReg,
            size: 12.5,
            color: hexRgb(pal.text),
            lineHeight: 18,
            maxLines: 3,
          });
          cy += 8;
        });
      });
      continue;
    }

    // 5. KPI Stats layout
    if (layout === 'stats' && slideData.stats && slideData.stats.length > 0) {
      const gap = 18;
      const count = slideData.stats.length;
      const cardW = (PAGE_W - MARGIN_X * 2 - gap * (count - 1)) / count;
      slideData.stats.forEach((st, sIdx) => {
        const cx = MARGIN_X + sIdx * (cardW + gap);
        drawRectTop(page, cx, contentTop + 8, cardW, 172, pal.surface, pal.border, 1);
        drawRectTop(page, cx, contentTop + 8, cardW, 5, sIdx % 2 === 0 ? pal.accent : pal.accent2);
        drawWrappedTop(page, st.value, {
          x: cx + 14,
          topY: contentTop + 44,
          maxW: cardW - 28,
          font: fontBold,
          size: 30,
          color: hexRgb(sIdx % 2 === 0 ? pal.accent : pal.accent2),
          align: 'center',
          maxLines: 1,
        });
        drawWrappedTop(page, st.label, {
          x: cx + 14,
          topY: contentTop + 98,
          maxW: cardW - 28,
          font: fontReg,
          size: 12,
          color: hexRgb(pal.muted),
          align: 'center',
          maxLines: 3,
        });
      });
      if (slideData.body) {
        drawWrappedTop(page, slideData.body, {
          x: MARGIN_X,
          topY: contentTop + 206,
          maxW: PAGE_W - MARGIN_X * 2,
          font: fontReg,
          size: 13.5,
          color: hexRgb(pal.text),
          maxLines: 4,
        });
      }
      continue;
    }

    // 6. Table layout
    if (layout === 'table' && slideData.table) {
      const headers = slideData.table.headers;
      const rows = slideData.table.rows;
      const cols = Math.max(headers.length, rows[0]?.length || 1);
      const colW = (PAGE_W - MARGIN_X * 2) / cols;
      let ty = contentTop + 6;
      if (headers.length > 0) {
        drawRectTop(page, MARGIN_X, ty, PAGE_W - MARGIN_X * 2, 34, pal.accent);
        headers.forEach((h, hi) => {
          drawWrappedTop(page, h, {
            x: MARGIN_X + hi * colW + 10,
            topY: ty + 10,
            maxW: colW - 20,
            font: fontBold,
            size: 11.5,
            color: hexRgb(pal.accentInk),
            maxLines: 1,
          });
        });
        ty += 34;
      }
      rows.slice(0, 7).forEach((row, rIdx) => {
        const rh = 34;
        drawRectTop(page, MARGIN_X, ty, PAGE_W - MARGIN_X * 2, rh, rIdx % 2 === 0 ? pal.surface : pal.surfaceSoft, pal.border, 0.5);
        row.forEach((cell, ci) => {
          drawWrappedTop(page, cell, {
            x: MARGIN_X + ci * colW + 10,
            topY: ty + 10,
            maxW: colW - 20,
            font: fontReg,
            size: 11,
            color: hexRgb(pal.text),
            maxLines: 2,
          });
        });
        ty += rh;
      });
      continue;
    }

    // 7. Quote layout
    if (layout === 'quote') {
      drawRectTop(page, MARGIN_X + 36, contentTop + 26, PAGE_W - (MARGIN_X + 36) * 2, 236, pal.surface, pal.border, 1);
      drawRectTop(page, MARGIN_X + 36, contentTop + 26, 6, 236, pal.accent);
      const qEnd = drawWrappedTop(page, `"${slideData.quote || slideData.body || ''}"`, {
        x: MARGIN_X + 74,
        topY: contentTop + 66,
        maxW: PAGE_W - (MARGIN_X + 74) * 2,
        font: fontItalic,
        size: 20,
        color: hexRgb(pal.text),
        lineHeight: 30,
        maxLines: 5,
      });
      if (slideData.attribution) {
        drawWrappedTop(page, `- ${slideData.attribution}`, {
          x: MARGIN_X + 74,
          topY: Math.min(contentTop + 220, qEnd + 18),
          maxW: PAGE_W - (MARGIN_X + 74) * 2,
          font: fontBold,
          size: 13,
          color: hexRgb(pal.accent),
          maxLines: 1,
        });
      }
      continue;
    }

    // 8. Quiz layout
    if (layout === 'quiz') {
      let qy = contentTop;
      if (slideData.question || slideData.body) {
        qy = drawWrappedTop(page, slideData.question || slideData.body || '', {
          x: MARGIN_X,
          topY: qy,
          maxW: PAGE_W - MARGIN_X * 2,
          font: fontBold,
          size: 17,
          color: hexRgb(pal.text),
          maxLines: 3,
        });
        qy += 18;
      }
      const opts = slideData.options || [];
      const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
      const optW = (PAGE_W - MARGIN_X * 2 - 20) / 2;
      opts.forEach((opt, oi) => {
        const col = oi % 2;
        const row = Math.floor(oi / 2);
        const ox = MARGIN_X + col * (optW + 20);
        const oy = qy + row * 78;
        drawRectTop(page, ox, oy, optW, 64, pal.surface, pal.border, 1);
        drawRectTop(page, ox, oy, 36, 64, pal.surfaceSoft);
        drawWrappedTop(page, letters[oi] || String(oi + 1), {
          x: ox,
          topY: oy + 23,
          maxW: 36,
          font: fontBold,
          size: 14,
          color: hexRgb(pal.accent),
          align: 'center',
          maxLines: 1,
        });
        drawWrappedTop(page, opt, {
          x: ox + 48,
          topY: oy + 22,
          maxW: optW - 60,
          font: fontReg,
          size: 13,
          color: hexRgb(pal.text),
          maxLines: 2,
        });
      });
      continue;
    }

    // 9. Default Visual Card Grid / Summary Bullets (NEVER an ugly plain text dump)
    let by = contentTop;
    if (slideData.body) {
      by = drawWrappedTop(page, slideData.body, {
        x: MARGIN_X,
        topY: by,
        maxW: PAGE_W - MARGIN_X * 2,
        font: fontReg,
        size: 14,
        color: hexRgb(pal.text),
        lineHeight: 21,
        maxLines: 3,
      });
      by += 14;
    }
    const bullets = slideData.bullets || [];
    if (bullets.length > 0 && bullets.length <= 4) {
      const cols = 2;
      const gap = 18;
      const cw = (PAGE_W - MARGIN_X * 2 - gap) / cols;
      const ch = Math.min(132, (PAGE_H - 72 - by - gap) / 2);
      bullets.forEach((b, bi) => {
        const col = bi % 2;
        const row = Math.floor(bi / 2);
        const cx = MARGIN_X + col * (cw + gap);
        const cy = by + row * (ch + gap);
        drawRectTop(page, cx, cy, cw, ch, pal.surface, pal.border, 1);
        drawRectTop(page, cx, cy, cw, 4, bi % 2 === 0 ? pal.accent : pal.accent2);
        drawWrappedTop(page, `0${bi + 1}`, {
          x: cx + 16,
          topY: cy + 16,
          maxW: 40,
          font: fontBold,
          size: 11.5,
          color: hexRgb(pal.accent),
          maxLines: 1,
        });
        drawWrappedTop(page, b, {
          x: cx + 16,
          topY: cy + 36,
          maxW: cw - 32,
          font: fontReg,
          size: 13,
          color: hexRgb(pal.text),
          lineHeight: 19,
          maxLines: 4,
        });
      });
    } else if (bullets.length > 4) {
      bullets.slice(0, 7).forEach((b, bi) => {
        const rowH = Math.min(44, (PAGE_H - 70 - by) / Math.min(7, bullets.length) - 6);
        drawRectTop(page, MARGIN_X, by, PAGE_W - MARGIN_X * 2, rowH, pal.surface, pal.border, 0.8);
        drawRectTop(page, MARGIN_X, by, 5, rowH, pal.accent);
        drawWrappedTop(page, `0${bi + 1}   ${b}`, {
          x: MARGIN_X + 16,
          topY: by + Math.max(8, (rowH - 14) / 2),
          maxW: PAGE_W - MARGIN_X * 2 - 32,
          font: fontReg,
          size: 12.5,
          color: hexRgb(pal.text),
          maxLines: 2,
        });
        by += rowH + 6;
      });
    }
  }

  const pdfBytes = await pdfDoc.save();
  return {
    buffer: Buffer.from(pdfBytes),
    filename: toSafeDeckFilename(payload.title, 'pdf'),
  };
}
