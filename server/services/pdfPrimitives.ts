/**
 * @file server/services/pdfPrimitives.ts
 * Low-level PDF drawing primitives, WinAnsi text sanitization, word wrapping,
 * embedded image fitting, visual artwork cards, and vector charts for `pdfExporter.ts`.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { DeckSlideInput, SlidePalette } from './deckSchema.ts';

export const PAGE_W = 960;
export const PAGE_H = 540;
export const MARGIN_X = 52;

export function hexRgb(hex: string) {
  const clean = hex.replace(/^#/, '');
  const n = parseInt(clean.length === 6 ? clean : '0F172A', 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Normalizes unicode symbols so standard PDF WinAnsi fonts never throw encoding errors. */
export function pdfSafe(input: string): string {
  return input
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, '-')
    .replace(/…/g, '...')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/×/g, 'x')
    .replace(/÷/g, '/')
    .replace(/°/g, ' deg')
    .replace(/₂/g, '2')
    .replace(/₃/g, '3')
    .replace(/₄/g, '4')
    .replace(/₆/g, '6')
    .replace(/₁/g, '1')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/•|·/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

export function wrapLines(text: string, font: PDFFont, size: number, maxWidth: number, maxLines = 12): string[] {
  const safe = pdfSafe(text).replace(/\s+/g, ' ').trim();
  if (!safe) return [];
  const words = safe.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (font.widthOfTextAtSize(test, size) <= maxWidth) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      cur = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

/** Draws wrapped text using top-down coordinates (`topY` measured from top edge of slide). */
export function drawWrappedTop(
  page: PDFPage,
  text: string,
  opts: {
    x: number;
    topY: number;
    maxW: number;
    font: PDFFont;
    size: number;
    color: ReturnType<typeof rgb>;
    lineHeight?: number;
    maxLines?: number;
    align?: 'left' | 'center' | 'right';
  }
): number {
  const lines = wrapLines(text, opts.font, opts.size, opts.maxW, opts.maxLines ?? 10);
  const lh = opts.lineHeight ?? opts.size * 1.38;
  lines.forEach((line, idx) => {
    const w = opts.font.widthOfTextAtSize(line, opts.size);
    const dx =
      opts.align === 'center'
        ? opts.x + (opts.maxW - w) / 2
        : opts.align === 'right'
        ? opts.x + opts.maxW - w
        : opts.x;
    const baselineY = PAGE_H - (opts.topY + opts.size + idx * lh);
    page.drawText(line, { x: dx, y: baselineY, size: opts.size, font: opts.font, color: opts.color });
  });
  return opts.topY + lines.length * lh;
}

export function drawRectTop(
  page: PDFPage,
  x: number,
  topY: number,
  w: number,
  h: number,
  fillHex: string,
  borderHex?: string,
  borderWidth = 1,
  opacity = 1
) {
  page.drawRectangle({
    x,
    y: PAGE_H - topY - h,
    width: w,
    height: h,
    color: hexRgb(fillHex),
    opacity,
    borderColor: borderHex ? hexRgb(borderHex) : undefined,
    borderWidth: borderHex ? borderWidth : 0,
  });
}

export function drawVisualArtworkCard(
  page: PDFPage,
  x: number,
  topY: number,
  w: number,
  h: number,
  slide: DeckSlideInput,
  pal: SlidePalette,
  fontBold: PDFFont,
  fontReg: PDFFont
) {
  drawRectTop(page, x, topY, w, h, pal.surfaceSoft, pal.border, 1);
  const cx = x + w * 0.5;
  const cy = PAGE_H - (topY + h * 0.48);
  const r = Math.min(w, h) * 0.28;
  page.drawCircle({ x: cx, y: cy, size: r * 1.15, color: hexRgb(pal.accent), opacity: 0.1 });
  page.drawCircle({
    x: cx,
    y: cy,
    size: r * 0.78,
    borderColor: hexRgb(pal.accent),
    borderWidth: 2,
    opacity: 0.55,
  });
  page.drawCircle({ x: cx + r * 0.55, y: cy + r * 0.35, size: r * 0.24, color: hexRgb(pal.accent2), opacity: 0.78 });
  page.drawCircle({ x: cx - r * 0.45, y: cy - r * 0.28, size: r * 0.16, color: hexRgb(pal.accent), opacity: 0.85 });

  const label = (slide.illustration || slide.scene || slide.kicker || 'Visual Focus')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
  drawWrappedTop(page, label, {
    x: x + 16,
    topY: topY + h - 56,
    maxW: w - 32,
    font: fontBold,
    size: 13,
    color: hexRgb(pal.text),
    align: 'center',
    maxLines: 1,
  });
  if (slide.imageCaption || slide.subtitle) {
    drawWrappedTop(page, slide.imageCaption || slide.subtitle || '', {
      x: x + 16,
      topY: topY + h - 34,
      maxW: w - 32,
      font: fontReg,
      size: 10.5,
      color: hexRgb(pal.muted),
      align: 'center',
      maxLines: 2,
    });
  }
}

export async function tryEmbedDataImage(
  pdfDoc: PDFDocument,
  page: PDFPage,
  dataUrl: string,
  x: number,
  topY: number,
  w: number,
  h: number
): Promise<boolean> {
  const m = dataUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/i);
  if (!m) return false;
  try {
    const bytes = Buffer.from(m[2], 'base64');
    const img = m[1].toLowerCase() === 'png' ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
    const scale = Math.min(w / img.width, h / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    page.drawImage(img, {
      x: x + (w - dw) / 2,
      y: PAGE_H - topY - h + (h - dh) / 2,
      width: dw,
      height: dh,
    });
    return true;
  } catch {
    return false;
  }
}

export function drawChartVector(
  page: PDFPage,
  slide: DeckSlideInput,
  topY: number,
  pal: SlidePalette,
  fontBold: PDFFont,
  fontReg: PDFFont,
  boxX = MARGIN_X,
  boxW = PAGE_W - MARGIN_X * 2,
  boxH = 310
) {
  const ch = slide.chart;
  if (!ch || ch.data.length === 0) return;
  drawRectTop(page, boxX, topY, boxW, boxH, pal.surface, pal.border, 1);

  const innerTop = ch.title ? topY + 46 : topY + 26;
  if (ch.title) {
    drawWrappedTop(page, ch.title, {
      x: boxX + 24,
      topY: topY + 18,
      maxW: boxW - 48,
      font: fontBold,
      size: 13.5,
      color: hexRgb(pal.text),
      maxLines: 1,
    });
  }

  const maxVal = Math.max(1, ...ch.data.map((d) => d.value));
  const unit = ch.unit || '';
  const seriesColors = [pal.accent, pal.accent2, '0EA5E9', '10B981', 'F59E0B', 'E11D48'];

  if (ch.type === 'progress' || ch.type === 'donut') {
    const rowH = Math.min(46, (boxH - (innerTop - topY) - 20) / ch.data.length);
    ch.data.forEach((d, idx) => {
      const ry = innerTop + idx * rowH;
      const col = d.color || seriesColors[idx % seriesColors.length];
      drawWrappedTop(page, d.label, {
        x: boxX + 24,
        topY: ry,
        maxW: 210,
        font: fontBold,
        size: 12,
        color: hexRgb(pal.text),
        maxLines: 1,
      });
      const barX = boxX + 244;
      const barW = Math.max(80, boxW - 330);
      drawRectTop(page, barX, ry + 2, barW, 14, pal.surfaceSoft);
      drawRectTop(page, barX, ry + 2, Math.max(8, (d.value / maxVal) * barW), 14, col);
      drawWrappedTop(page, `${d.value}${unit}`, {
        x: barX + barW + 10,
        topY: ry,
        maxW: 66,
        font: fontBold,
        size: 12,
        color: hexRgb(col),
        maxLines: 1,
      });
    });
    return;
  }

  const plotX = boxX + 36;
  const plotW = boxW - 72;
  const plotBottomTopY = topY + boxH - 46;
  const plotH = Math.max(90, plotBottomTopY - innerTop - 16);

  for (let g = 0; g <= 3; g++) {
    const gy = PAGE_H - (plotBottomTopY - (plotH * g) / 3);
    page.drawLine({
      start: { x: plotX, y: gy },
      end: { x: plotX + plotW, y: gy },
      thickness: g === 0 ? 1.2 : 0.6,
      color: hexRgb(pal.border),
    });
  }

  const count = ch.data.length;
  const slotW = plotW / count;
  const points: Array<{ x: number; y: number }> = [];

  ch.data.forEach((d, idx) => {
    const ratio = d.value / maxVal;
    const barH = Math.max(6, ratio * plotH);
    const cx = plotX + idx * slotW + slotW * 0.5;
    const col = d.color || seriesColors[idx % seriesColors.length];
    points.push({ x: cx, y: PAGE_H - (plotBottomTopY - barH) });

    if (ch.type === 'bar') {
      const bw = Math.min(68, slotW * 0.56);
      drawRectTop(page, cx - bw / 2, plotBottomTopY - barH, bw, barH, col);
    }

    drawWrappedTop(page, `${d.value}${unit}`, {
      x: cx - slotW * 0.45,
      topY: plotBottomTopY - barH - 20,
      maxW: slotW * 0.9,
      font: fontBold,
      size: 11.5,
      color: hexRgb(pal.text),
      align: 'center',
      maxLines: 1,
    });
    drawWrappedTop(page, d.label, {
      x: cx - slotW * 0.48,
      topY: plotBottomTopY + 10,
      maxW: slotW * 0.96,
      font: fontReg,
      size: 10.5,
      color: hexRgb(pal.muted),
      align: 'center',
      maxLines: 2,
    });
  });

  if (ch.type === 'line' && points.length > 1) {
    for (let i = 0; i < points.length - 1; i++) {
      page.drawLine({
        start: points[i],
        end: points[i + 1],
        thickness: 2.6,
        color: hexRgb(pal.accent),
      });
    }
    points.forEach((pt) => {
      page.drawCircle({ x: pt.x, y: pt.y, size: 5, color: hexRgb(pal.accent) });
      page.drawCircle({ x: pt.x, y: pt.y, size: 2.2, color: hexRgb(pal.surface) });
    });
  }
}
