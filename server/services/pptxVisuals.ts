/**
 * @file server/services/pptxVisuals.ts
 * Visual showcase panels (embedded images & vector diagrams) and native editable
 * PowerPoint charts (`bar`, `doughnut`, `line`, `progress`) for `pptxExporter.ts`.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type PptxGenJSModule from 'pptxgenjs';
import type { DeckSlideInput, SlidePalette } from './deckSchema.ts';
import { renderSlideAnimatedGifDataUri } from './slideArtworkRenderer.ts';

export function addVisualShowcasePanel(
  pptx: InstanceType<typeof PptxGenJSModule>,
  slide: ReturnType<InstanceType<typeof PptxGenJSModule>['addSlide']>,
  slideData: DeckSlideInput,
  pal: SlidePalette,
  x: number,
  y: number,
  w: number,
  h: number,
  font: string
) {
  const userImg = slideData.image || slideData.gif;
  const artKind = slideData.illustration || slideData.scene || 'financial-growth';
  const imgData =
    userImg && userImg.startsWith('data:image/')
      ? userImg
      : renderSlideAnimatedGifDataUri(artKind, pal);

  slide.addShape(pptx.ShapeType.roundRect, {
    x,
    y,
    w,
    h,
    fill: { color: pal.surfaceSoft },
    line: { color: pal.border, pt: 1 },
    rectRadius: 0.12,
  });

  const capText = slideData.imageCaption || '';
  const imgH = capText ? h - 0.62 : h - 0.16;
  slide.addImage({
    data: imgData,
    x: x + 0.08,
    y: y + 0.08,
    w: w - 0.16,
    h: imgH,
    sizing: { type: 'contain', w: w - 0.16, h: imgH },
  });

  if (capText) {
    slide.addText(capText, {
      x: x + 0.18,
      y: y + h - 0.48,
      w: w - 0.36,
      h: 0.38,
      fontFace: font,
      fontSize: 10.5,
      color: pal.muted,
      align: 'center',
      valign: 'middle',
    });
  }
}

export function addNativeChart(
  pptx: InstanceType<typeof PptxGenJSModule>,
  slide: ReturnType<InstanceType<typeof PptxGenJSModule>['addSlide']>,
  slideData: DeckSlideInput,
  pal: SlidePalette,
  x: number,
  y: number,
  w: number,
  h: number,
  font: string
) {
  const ch = slideData.chart;
  if (!ch || ch.data.length === 0) return;

  slide.addShape(pptx.ShapeType.roundRect, {
    x,
    y,
    w,
    h,
    fill: { color: pal.surface },
    line: { color: pal.border, pt: 1 },
    rectRadius: 0.12,
  });

  const labels = ch.data.map((d) => d.label);
  const values = ch.data.map((d) => d.value);
  const chartColors = ch.data.map((d, i) => d.color || [pal.accent, pal.accent2, '0EA5E9', '10B981', 'F59E0B', 'E11D48'][i % 6]);

  if (ch.type === 'progress') {
    const maxVal = Math.max(1, ...values);
    const unit = ch.unit || '';
    const innerTop = ch.title ? y + 0.62 : y + 0.32;
    if (ch.title) {
      slide.addText(ch.title, {
        x: x + 0.32,
        y: y + 0.2,
        w: w - 0.64,
        h: 0.35,
        fontFace: font,
        fontSize: 14,
        bold: true,
        color: pal.text,
      });
    }
    const rowStep = Math.min(0.74, (h - (innerTop - y) - 0.22) / ch.data.length);
    ch.data.forEach((d, i) => {
      const ry = innerTop + i * rowStep;
      const barX = x + 2.85;
      const barW = Math.max(1.5, w - 4.0);
      slide.addText(d.label, {
        x: x + 0.32,
        y: ry,
        w: 2.4,
        h: 0.36,
        fontFace: font,
        fontSize: 13,
        bold: true,
        color: pal.text,
        valign: 'middle',
      });
      slide.addShape(pptx.ShapeType.roundRect, {
        x: barX,
        y: ry + 0.08,
        w: barW,
        h: 0.22,
        fill: { color: pal.surfaceSoft },
        rectRadius: 0.08,
      });
      slide.addShape(pptx.ShapeType.roundRect, {
        x: barX,
        y: ry + 0.08,
        w: Math.max(0.2, (d.value / maxVal) * barW),
        h: 0.22,
        fill: { color: chartColors[i] },
        rectRadius: 0.08,
      });
      slide.addText(`${d.value}${unit}`, {
        x: barX + barW + 0.14,
        y: ry,
        w: 0.9,
        h: 0.36,
        fontFace: font,
        fontSize: 13,
        bold: true,
        color: chartColors[i],
        valign: 'middle',
      });
    });
    return;
  }

  const chartType =
    ch.type === 'donut'
      ? pptx.ChartType.doughnut
      : ch.type === 'line'
      ? pptx.ChartType.line
      : pptx.ChartType.bar;

  slide.addChart(
    chartType,
    [{ name: ch.title || slideData.title || 'Series', labels, values }],
    {
      x: x + 0.24,
      y: y + 0.18,
      w: w - 0.48,
      h: h - 0.36,
      showTitle: Boolean(ch.title),
      title: ch.title || '',
      titleColor: pal.text,
      titleFontSize: 13,
      showLegend: ch.type === 'donut',
      legendPos: 'r',
      legendColor: pal.muted,
      showValue: true,
      dataLabelColor: pal.text,
      dataLabelFontSize: 11,
      catAxisLabelColor: pal.muted,
      valAxisLabelColor: pal.muted,
      chartColors: ch.type === 'donut' ? chartColors : [pal.accent, pal.accent2],
      barDir: 'col',
      lineSmooth: true,
      lineSize: 3,
    }
  );
}
