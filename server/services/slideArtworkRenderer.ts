/**
 * @file server/services/slideArtworkRenderer.ts
 * Renders bespoke animated motion graphics for all 10 presentation illustrations
 * and all 12 living environments into real looping GIF89a `.gif` files (for
 * downloaded PowerPoint `.pptx` decks) and crisp high-res `.png` visuals (for
 * downloaded `.pdf` decks).
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type { SlidePalette } from './deckSchema.ts';
import {
  encodeAnimatedGif,
  encodePng,
  hexToRgba,
  mixRgba,
  PixelSurface,
  type RGBA,
} from './rasterEncoders.ts';

const gifCache = new Map<string, string>();
const pngCache = new Map<string, Buffer>();
const MAX_CACHE = 48;

function drawArtworkFrame(s: PixelSurface, kindRaw: string, pal: SlidePalette, phase: number) {
  const w = s.width;
  const h = s.height;
  const u = Math.min(w, h) / 220;
  const tau = Math.PI * 2;
  const ang = phase * tau;
  const kind = kindRaw.toLowerCase().trim();

  const bgTop = hexToRgba(pal.surfaceSoft);
  const bgBot = hexToRgba(pal.bg);
  const accent = hexToRgba(pal.accent);
  const accent2 = hexToRgba(pal.accent2);
  const ink = hexToRgba(pal.text);
  const muted = hexToRgba(pal.muted, 175);
  const border = hexToRgba(pal.border, 170);
  const white: RGBA = [255, 255, 255, 245];
  const gold: RGBA = [245, 158, 11, 255];
  const sky: RGBA = [56, 189, 248, 255];
  const emerald: RGBA = [16, 185, 129, 255];
  const coral: RGBA = [239, 68, 68, 255];

  // --- Living Scene Backdrops ---
  if (kind === 'meadow-clouds') {
    s.fillGradientV([14, 165, 233, 255], [224, 242, 254, 255], 0, h * 0.68);
    s.drawGlow(w * 0.82, h * 0.2, 42 * u, [254, 240, 138, 170]);
    s.fillCircle(w * 0.82, h * 0.2, 16 * u, [255, 251, 235, 255]);
    for (let i = 0; i < 4; i++) {
      const cx = ((w * (0.15 + i * 0.27) + phase * w) % (w + 60 * u)) - 30 * u;
      const cy = h * (0.18 + (i % 2) * 0.14);
      s.fillCircle(cx, cy, 14 * u, white);
      s.fillCircle(cx + 14 * u, cy - 5 * u, 17 * u, white);
      s.fillCircle(cx + 28 * u, cy, 13 * u, white);
    }
    s.fillEllipse(w * 0.28, h * 0.92, w * 0.55, h * 0.34, [52, 211, 153, 255]);
    s.fillEllipse(w * 0.78, h * 0.95, w * 0.52, h * 0.32, emerald);
    // Spinning windmill
    const wx = w * 0.28;
    const wy = h * 0.58;
    s.fillPolygon([[wx - 9 * u, wy + 24 * u], [wx - 5 * u, wy - 14 * u], [wx + 5 * u, wy - 14 * u], [wx + 9 * u, wy + 24 * u]], [254, 243, 199, 255]);
    s.fillPolygon([[wx - 8 * u, wy - 13 * u], [wx, wy - 24 * u], [wx + 8 * u, wy - 13 * u]], [180, 83, 9, 255]);
    for (let b = 0; b < 4; b++) {
      const ba = ang + (b * Math.PI) / 2;
      s.drawLine(wx, wy - 13 * u, wx + Math.cos(ba) * 26 * u, wy - 13 * u + Math.sin(ba) * 26 * u, 3.2 * u, [120, 53, 15, 255]);
    }
    return;
  }

  if (kind === 'deep-space' || kind === 'solar-system') {
    s.fillGradientV([5, 8, 22, 255], [16, 29, 59, 255]);
    s.drawGlow(w * 0.25, h * 0.32, 70 * u, [56, 189, 248, 55]);
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 73 + 19) % 100) * 0.01 * w;
      const sy = ((i * 41 + 11) % 100) * 0.01 * h;
      const tw = 110 + Math.round(135 * Math.abs(Math.sin(ang + i * 0.9)));
      s.fillCircle(sx, sy, (i % 4 === 0 ? 1.8 : 1.1) * u, [241, 245, 249, tw]);
    }
    const cx = w * 0.5;
    const cy = h * 0.5;
    s.drawGlow(cx, cy, 42 * u, [245, 158, 11, 165]);
    s.fillCircle(cx, cy, 18 * u, gold);
    s.fillCircle(cx - 4 * u, cy - 4 * u, 7 * u, [254, 240, 138, 220]);
    const orbits: Array<[number, number, number, RGBA, boolean]> = [
      [40 * u, 1, 6 * u, sky, false],
      [68 * u, -1, 9.5 * u, [14, 165, 233, 255], true],
      [92 * u, 1, 7 * u, [249, 115, 22, 255], false],
    ];
    for (const [rad, dir, pr, col, ringed] of orbits) {
      s.strokeCircle(cx, cy, rad, 1.2 * u, [148, 163, 184, 85]);
      const pa = ang * dir + rad * 0.05;
      const px = cx + Math.cos(pa) * rad;
      const py = cy + Math.sin(pa) * rad * 0.78;
      s.fillCircle(px, py, pr, col);
      if (ringed) s.strokeEllipse(px, py, pr * 1.85, pr * 0.55, 1.8 * u, [186, 230, 253, 220], -0.25);
    }
    return;
  }

  if (kind === 'highway-rush') {
    const hy = h * 0.5;
    s.fillGradientV([15, 23, 42, 255], [234, 88, 12, 255], 0, hy);
    s.fillGradientV([30, 27, 75, 255], [11, 17, 32, 255], hy, h);
    s.drawGlow(w * 0.5, hy, 54 * u, [253, 224, 71, 170]);
    s.fillCircle(w * 0.5, hy, 24 * u, [251, 146, 60, 255]);
    s.fillPolygon([[w * 0.45, hy], [w * 0.55, hy], [w * 0.9, h], [w * 0.1, h]], [31, 41, 55, 255]);
    s.drawLine(w * 0.45, hy, w * 0.1, h, 2.4 * u, gold);
    s.drawLine(w * 0.55, hy, w * 0.9, h, 2.4 * u, gold);
    for (let i = 0; i < 6; i++) {
      const z = (i / 6 + phase) % 1;
      const p = z * z;
      const y = hy + p * (h - hy);
      s.fillRect(w * 0.5 - (1.5 + p * 3) * u, y, (3 + p * 6) * u, (3 + p * 16) * u, white);
    }
    const carX = w * 0.5 + Math.sin(ang) * 14 * u;
    const carY = h * 0.84;
    s.fillRoundRect(carX - 32 * u, carY - 12 * u, 64 * u, 18 * u, 5 * u, [225, 29, 72, 255]);
    s.fillPolygon([[carX - 22 * u, carY - 12 * u], [carX - 14 * u, carY - 23 * u], [carX + 14 * u, carY - 23 * u], [carX + 22 * u, carY - 12 * u]], [15, 23, 42, 255]);
    s.drawGlow(carX - 22 * u, carY - 4 * u, 12 * u, [239, 68, 68, 190]);
    s.drawGlow(carX + 22 * u, carY - 4 * u, 12 * u, [239, 68, 68, 190]);
    return;
  }

  if (kind === 'volcano-embers') {
    s.fillGradientV([13, 6, 10, 255], [154, 52, 18, 255]);
    s.drawGlow(w * 0.5, h * 0.46, 75 * u, [249, 115, 22, 140]);
    s.fillPolygon([[0, h], [w * 0.25, h * 0.56], [w * 0.46, h * 0.4], [w * 0.54, h * 0.4], [w * 0.78, h * 0.58], [w, h]], [28, 15, 19, 255]);
    s.drawLine(w * 0.5, h * 0.42, w * 0.53 + Math.sin(ang) * 4 * u, h * 0.72, 7 * u, [249, 115, 22, 255]);
    s.drawLine(w * 0.53 + Math.sin(ang) * 4 * u, h * 0.72, w * 0.49, h, 8 * u, [253, 224, 71, 255]);
    for (let i = 0; i < 24; i++) {
      const lf = ((i * 0.17 + phase) % 1);
      const ex = ((i * 37) % 100) * 0.01 * w + Math.sin(ang + i) * 14 * u;
      const ey = h * (1 - lf);
      s.fillCircle(ex, ey, (1.5 + (1 - lf) * 2.4) * u, i % 2 === 0 ? [254, 240, 138, Math.round((1 - lf) * 255)] : [251, 146, 60, Math.round((1 - lf) * 240)]);
    }
    return;
  }

  if (kind === 'ocean-waves') {
    s.fillGradientV([2, 132, 199, 255], [186, 230, 253, 255], 0, h * 0.58);
    s.drawGlow(w * 0.22, h * 0.24, 34 * u, [254, 240, 138, 180]);
    s.fillCircle(w * 0.22, h * 0.24, 13 * u, [255, 251, 235, 255]);
    // Sailboat
    const bx = w * 0.66 + Math.sin(ang) * 12 * u;
    const by = h * 0.58 + Math.cos(ang) * 4 * u;
    s.drawLine(bx, by - 38 * u, bx, by - 2 * u, 2 * u, [120, 53, 15, 255]);
    s.fillPolygon([[bx + 2 * u, by - 36 * u], [bx + 22 * u, by - 8 * u], [bx + 2 * u, by - 8 * u]], white);
    s.fillPolygon([[bx - 20 * u, by - 4 * u], [bx + 24 * u, by - 4 * u], [bx + 16 * u, by + 7 * u], [bx - 13 * u, by + 7 * u]], [124, 45, 18, 255]);
    const waveCols: RGBA[] = [[2, 132, 199, 255], [3, 105, 161, 255], [7, 89, 133, 255]];
    for (let l = 0; l < 3; l++) {
      const pts: Array<[number, number]> = [[0, h]];
      for (let x = 0; x <= w; x += 12) {
        pts.push([x, h * (0.6 + l * 0.12) + Math.sin(x * 0.02 + ang * (l % 2 === 0 ? 1 : -1) + l) * (6 + l * 2) * u]);
      }
      pts.push([w, h]);
      s.fillPolygon(pts, waveCols[l]);
    }
    return;
  }

  if (kind === 'lantern-twilight') {
    s.fillGradientV([5, 10, 26, 255], [38, 56, 97, 255]);
    s.fillCircle(w * 0.82, h * 0.22, 18 * u, [253, 230, 138, 255]);
    s.fillCircle(w * 0.82 + 7 * u, h * 0.22 - 4 * u, 16 * u, [13, 23, 48, 255]);
    s.fillRect(0, h * 0.78, w, h * 0.22, [10, 16, 36, 255]);
    s.fillCircle(w * 0.5, h * 0.78, 34 * u, [10, 16, 36, 255]);
    for (let k = 0; k < 4; k++) {
      const ax = w * (0.16 + k * 0.22);
      const len = h * (0.2 + (k % 2) * 0.1);
      const sway = Math.sin(ang + k * 1.4) * 10 * u;
      s.drawLine(ax, 0, ax + sway, len, 1.4 * u, [253, 230, 138, 160]);
      s.drawGlow(ax + sway, len + 10 * u, 30 * u, [251, 191, 36, 150]);
      s.fillRoundRect(ax + sway - 7 * u, len + 1 * u, 14 * u, 18 * u, 4 * u, gold);
      s.fillRect(ax + sway - 3 * u, len + 5 * u, 6 * u, 10 * u, [254, 243, 199, 255]);
    }
    return;
  }

  if (kind === 'snowfall-pine' || kind === 'forest-fireflies' || kind === 'desert-caravan' || kind === 'rainy-city' || kind === 'tabletop-felt') {
    if (kind === 'snowfall-pine') {
      s.fillGradientV([148, 163, 184, 255], [241, 245, 249, 255]);
      s.fillPolygon([[0, h * 0.82], [w * 0.28, h * 0.34], [w * 0.56, h * 0.82]], [100, 116, 139, 255]);
      s.fillPolygon([[w * 0.42, h * 0.82], [w * 0.74, h * 0.28], [w, h * 0.82]], [148, 163, 184, 255]);
      s.fillRect(0, h * 0.82, w, h * 0.18, white);
      for (let i = 0; i < 36; i++) {
        const fx = ((i * 53) % 100) * 0.01 * w + Math.sin(ang + i) * 10 * u;
        const fy = ((i * 29) % 100 + phase * 100) % 100 * 0.01 * h;
        s.fillCircle(fx, fy, (1.4 + (i % 3) * 0.9) * u, white);
      }
      return;
    }
    if (kind === 'desert-caravan') {
      s.fillGradientV([254, 243, 199, 255], [245, 158, 11, 255]);
      s.fillPolygon([[w * 0.16, h * 0.64], [w * 0.28, h * 0.42], [w * 0.4, h * 0.64]], [180, 83, 9, 175]);
      s.fillEllipse(w * 0.3, h * 0.96, w * 0.62, h * 0.34, [217, 119, 6, 255]);
      s.fillEllipse(w * 0.78, h * 0.98, w * 0.56, h * 0.3, [180, 83, 9, 255]);
      for (let i = 0; i < 18; i++) {
        const sx = (((i * 61) % 100) * 0.01 * w + phase * w) % w;
        const sy = h * (0.58 + ((i * 19) % 38) * 0.01);
        s.fillRect(sx, sy, 6 * u, 1.5 * u, [255, 251, 235, 160]);
      }
      return;
    }
    if (kind === 'forest-fireflies') {
      s.fillGradientV([2, 44, 34, 255], [6, 95, 70, 255]);
      for (let i = 0; i < 6; i++) s.fillRect(w * (0.06 + i * 0.17), 0, 14 * u, h, [2, 44, 34, 150]);
      for (let i = 0; i < 16; i++) {
        const fx = ((i * 47 + 13) % 90 + 5) * 0.01 * w + Math.sin(ang + i) * 14 * u;
        const fy = ((i * 31 + 17) % 72 + 12) * 0.01 * h + Math.cos(ang + i) * 10 * u;
        const glow = 120 + Math.round(130 * Math.abs(Math.sin(ang + i * 1.1)));
        s.drawGlow(fx, fy, 14 * u, [217, 249, 157, glow]);
        s.fillCircle(fx, fy, 2.2 * u, [254, 249, 195, 255]);
      }
      return;
    }
    if (kind === 'rainy-city') {
      s.fillGradientV([5, 8, 17, 255], [15, 23, 42, 255]);
      for (let i = 0; i < 9; i++) {
        const bw = w / 9;
        const bh = h * (0.35 + ((i * 17) % 38) * 0.01);
        s.fillRect(i * bw + 2, h * 0.82 - bh, bw - 4, bh, i % 2 === 0 ? [15, 23, 42, 255] : [30, 41, 59, 255]);
        s.fillRect(i * bw + 8, h * 0.82 - bh + 12, 6 * u, 8 * u, i % 2 === 0 ? sky : [253, 224, 71, 200]);
      }
      const tx = ((phase * (w + 180 * u)) - 140 * u);
      s.fillRoundRect(tx, h * 0.62, 120 * u, 13 * u, 3 * u, [51, 65, 85, 255]);
      s.fillRect(tx + 12 * u, h * 0.64, 96 * u, 5 * u, [254, 240, 138, 220]);
      for (let i = 0; i < 32; i++) {
        const rx = ((i * 59) % 100) * 0.01 * w;
        const ry = (((i * 23) % 100) + phase * 100) % 100 * 0.01 * h;
        s.drawLine(rx, ry, rx - 3 * u, ry + 11 * u, 1.1 * u, [186, 230, 253, 145]);
      }
      return;
    }
    // tabletop-felt
    s.fillGradientV([20, 83, 45, 255], [7, 42, 26, 255]);
    s.drawGlow(w * 0.5 + Math.sin(ang) * 16 * u, h * 0.45, 110 * u, [52, 211, 153, 75]);
    s.fillRoundRect(w * 0.34, h * 0.36, 40 * u, 58 * u, 5 * u, white);
    s.fillRoundRect(w * 0.46, h * 0.32 + Math.sin(ang) * 4 * u, 40 * u, 58 * u, 5 * u, white);
    s.fillCircle(w * 0.56, h * 0.45 + Math.sin(ang) * 4 * u, 7 * u, coral);
    s.fillCircle(w * 0.72, h * 0.64, 15 * u, gold);
    s.strokeCircle(w * 0.72, h * 0.64, 11 * u, 2 * u, white);
    return;
  }

  // --- Clean Editorial Backdrop for Domain Illustrations ---
  s.fillGradientV(bgTop, bgBot);
  // Subtle geometric corner accents
  s.drawGlow(w * 0.86, h * 0.16, 68 * u, [accent[0], accent[1], accent[2], 38]);
  s.drawGlow(w * 0.14, h * 0.84, 62 * u, [accent2[0], accent2[1], accent2[2], 32]);

  if (kind === 'photosynthesis') {
    const sx = w * 0.2;
    const sy = h * 0.22;
    s.drawGlow(sx, sy, (32 + Math.sin(ang) * 6) * u, [245, 158, 11, 165]);
    s.fillCircle(sx, sy, 15 * u, gold);
    // Animated light rays toward leaf
    for (let r = 0; r < 3; r++) {
      const p = (phase + r * 0.33) % 1;
      const rx = sx + 22 * u + p * 64 * u;
      const ry = sy + 14 * u + p * 38 * u;
      s.drawLine(rx, ry, rx + 12 * u, ry + 7 * u, 2.4 * u, [245, 158, 11, 220]);
    }
    // Stem + animated leaf
    const lx = w * 0.52;
    const ly = h * 0.52 + Math.sin(ang) * 4 * u;
    s.drawLine(lx, h * 0.9, lx, ly + 18 * u, 4 * u, [2, 132, 199, 255]);
    s.fillEllipse(lx, ly, 44 * u, 30 * u, emerald, -0.18);
    s.drawLine(lx - 26 * u, ly + 6 * u, lx + 28 * u, ly - 6 * u, 2.2 * u, [236, 253, 245, 235]);
    s.drawLine(lx - 4 * u, ly + 1 * u, lx - 14 * u, ly - 14 * u, 1.8 * u, [236, 253, 245, 200]);
    s.drawLine(lx + 8 * u, ly - 2 * u, lx + 18 * u, ly + 12 * u, 1.8 * u, [236, 253, 245, 200]);
    // Rising H2O droplets + O2 bubbles
    for (let b = 0; b < 3; b++) {
      const bp = (phase + b * 0.33) % 1;
      s.fillCircle(lx - 8 * u + b * 8 * u, h * 0.88 - bp * 34 * u, 3.8 * u, sky);
      s.fillCircle(w * 0.77 + Math.sin(ang + b) * 6 * u, h * 0.58 - bp * 48 * u, (6 + b) * u, [accent[0], accent[1], accent[2], Math.round((1 - bp) * 210)]);
    }
    return;
  }

  if (kind === 'dna-helix' || kind === 'science-grid') {
    for (let x = 24; x < w; x += 28) s.drawLine(x, 0, x, h, 0.8, [border[0], border[1], border[2], 70]);
    for (let y = 24; y < h; y += 28) s.drawLine(0, y, w, y, 0.8, [border[0], border[1], border[2], 70]);
    for (let i = 0; i < 11; i++) {
      const x = w * 0.14 + (i / 10) * (w * 0.72);
      const dy = Math.sin(ang + i * 0.62) * (h * 0.25);
      const y1 = h * 0.5 - dy;
      const y2 = h * 0.5 + dy;
      s.drawLine(x, y1, x, y2, 2.2 * u, muted);
      s.fillCircle(x, y1, 6.2 * u, accent);
      s.fillCircle(x, y2, 6.2 * u, accent2);
    }
    return;
  }

  if (kind === 'growth-rocket') {
    const pts: Array<[number, number]> = [
      [w * 0.12, h * 0.82],
      [w * 0.36, h * 0.66],
      [w * 0.58, h * 0.52],
      [w * 0.82, h * 0.24],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      s.drawLine(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 3.2 * u, accent);
    }
    const bob = Math.sin(ang) * 7 * u;
    const rx = w * 0.72 + bob * 0.5;
    const ry = h * 0.32 - bob;
    s.drawGlow(rx - 22 * u, ry + 20 * u, (18 + Math.sin(ang * 2) * 5) * u, [245, 158, 11, 210]);
    s.fillPolygon([[rx - 14 * u, ry - 4 * u], [rx + 18 * u, ry - 18 * u], [rx + 4 * u, ry + 14 * u]], accent);
    s.fillCircle(rx + 2 * u, ry - 3 * u, 5.5 * u, white);
    for (let i = 0; i < 5; i++) {
      const tw = 140 + Math.round(110 * Math.abs(Math.sin(ang + i * 1.3)));
      s.fillCircle(w * (0.18 + i * 0.17), h * (0.2 + (i % 2) * 0.16), 2.8 * u, [gold[0], gold[1], gold[2], tw]);
    }
    return;
  }

  if (kind === 'circuit-ai') {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const nodes: Array<[number, number]> = [
      [w * 0.18, h * 0.24], [w * 0.18, h * 0.76],
      [w * 0.82, h * 0.24], [w * 0.82, h * 0.76],
      [w * 0.5, h * 0.14], [w * 0.5, h * 0.86],
    ];
    nodes.forEach(([nx, ny], idx) => {
      s.drawLine(nx, ny, cx, cy, 2.4 * u, [accent[0], accent[1], accent[2], 145]);
      const p = (phase + idx * 0.16) % 1;
      const px = nx + (cx - nx) * p;
      const py = ny + (cy - ny) * p;
      s.drawGlow(px, py, 9 * u, [accent2[0], accent2[1], accent2[2], 210]);
      s.fillCircle(px, py, 3.2 * u, white);
      s.fillCircle(nx, ny, 7 * u, idx % 2 === 0 ? accent : accent2);
    });
    s.drawGlow(cx, cy, (40 + Math.sin(ang) * 7) * u, [accent[0], accent[1], accent[2], 120]);
    s.fillRoundRect(cx - 32 * u, cy - 28 * u, 64 * u, 56 * u, 11 * u, hexToRgba(pal.surface));
    s.fillRoundRect(cx - 22 * u, cy - 18 * u, 44 * u, 36 * u, 7 * u, [accent[0], accent[1], accent[2], 65]);
    s.fillCircle(cx, cy, 10 * u, accent);
    return;
  }

  if (kind === 'water-cycle') {
    s.fillRoundRect(w * 0.08, h * 0.74, w * 0.84, h * 0.18, 9 * u, [2, 132, 199, 235]);
    s.drawGlow(w * 0.8, h * 0.22, 28 * u, [245, 158, 11, 180]);
    s.fillCircle(w * 0.8, h * 0.22, 14 * u, gold);
    const clX = w * 0.44 + Math.sin(ang) * 8 * u;
    const clY = h * 0.28;
    s.fillCircle(clX - 20 * u, clY, 17 * u, [226, 232, 240, 255]);
    s.fillCircle(clX, clY - 6 * u, 21 * u, white);
    s.fillCircle(clX + 22 * u, clY, 16 * u, [226, 232, 240, 255]);
    for (let i = 0; i < 4; i++) {
      const rp = (phase + i * 0.25) % 1;
      // Rising vapor left
      s.fillCircle(w * (0.2 + i * 0.04), h * 0.72 - rp * h * 0.34, 3.2 * u, [56, 189, 248, Math.round((1 - rp) * 220)]);
      // Falling rain right under cloud
      const rx = clX - 16 * u + i * 11 * u;
      const ry = clY + 20 * u + rp * h * 0.32;
      s.drawLine(rx, ry, rx - 3 * u, ry + 11 * u, 2.2 * u, [14, 165, 233, 235]);
    }
    return;
  }

  if (kind === 'world-map') {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = 68 * u;
    s.fillCircle(cx, cy, r, [accent[0], accent[1], accent[2], 32]);
    s.strokeCircle(cx, cy, r, 2.2 * u, accent);
    s.strokeEllipse(cx, cy, r * 0.48, r, 1.3 * u, border);
    s.drawLine(cx - r, cy, cx + r, cy, 1.3 * u, border);
    const hubs: Array<[number, number]> = [[cx - 38 * u, cy - 16 * u], [cx + 42 * u, cy - 22 * u], [cx - 22 * u, cy + 28 * u], [cx + 28 * u, cy + 22 * u]];
    s.drawLine(hubs[0][0], hubs[0][1], hubs[1][0], hubs[1][1], 2.2 * u, accent);
    s.drawLine(hubs[2][0], hubs[2][1], hubs[3][0], hubs[3][1], 2.2 * u, accent2);
    const px = hubs[0][0] + (hubs[1][0] - hubs[0][0]) * phase;
    const py = hubs[0][1] + (hubs[1][1] - hubs[0][1]) * phase - Math.sin(phase * Math.PI) * 24 * u;
    s.drawGlow(px, py, 10 * u, [accent2[0], accent2[1], accent2[2], 230]);
    s.fillCircle(px, py, 3.8 * u, white);
    hubs.forEach(([hx, hy], idx) => {
      s.drawGlow(hx, hy, (10 + Math.sin(ang + idx) * 3) * u, [accent[0], accent[1], accent[2], 150]);
      s.fillCircle(hx, hy, 5 * u, idx % 2 === 0 ? accent : accent2);
    });
    return;
  }

  if (kind === 'geometry-prism') {
    s.drawLine(w * 0.08, h * 0.56, w * 0.41, h * 0.48, 3.2 * u, ink);
    const rays: RGBA[] = [coral, gold, emerald, sky, accent];
    rays.forEach((col, i) => {
      const spread = (i - 2) * 18 * u + Math.sin(ang + i * 0.5) * 3 * u;
      s.drawLine(w * 0.58, h * 0.48 + (i - 2) * 4 * u, w * 0.92, h * 0.5 + spread, 3 * u, col);
    });
    s.fillPolygon([[w * 0.5, h * 0.16], [w * 0.32, h * 0.78], [w * 0.68, h * 0.78]], [accent[0], accent[1], accent[2], 62]);
    s.drawLine(w * 0.5, h * 0.16, w * 0.32, h * 0.78, 2.8 * u, accent);
    s.drawLine(w * 0.5, h * 0.16, w * 0.68, h * 0.78, 2.8 * u, accent);
    s.drawLine(w * 0.32, h * 0.78, w * 0.68, h * 0.78, 2.8 * u, accent);
    return;
  }

  if (kind === 'team-collaboration') {
    const cx = w * 0.5;
    const cy = h * 0.5;
    s.strokeCircle(cx, cy, 52 * u, 1.8 * u, border);
    const cols: RGBA[] = [accent, accent2, emerald];
    for (let i = 0; i < 3; i++) {
      const a = ang + (i * tau) / 3;
      const nx = cx + Math.cos(a) * 52 * u;
      const ny = cy + Math.sin(a) * 52 * u;
      s.drawLine(cx, cy, nx, ny, 1.8 * u, [cols[i][0], cols[i][1], cols[i][2], 140]);
      s.drawGlow(nx, ny, 20 * u, [cols[i][0], cols[i][1], cols[i][2], 120]);
      s.fillCircle(nx, ny, 13 * u, cols[i]);
    }
    s.fillCircle(cx, cy, 17 * u, hexToRgba(pal.surface));
    s.strokeCircle(cx, cy, 17 * u, 2.5 * u, accent);
    s.fillCircle(cx, cy, 6.5 * u, accent);
    return;
  }

  // Default / financial-growth: animated stepped growth bars + climbing live trend line
  const heights = [0.32, 0.48, 0.64, 0.82];
  const barW = 30 * u;
  const baseY = h * 0.84;
  const linePts: Array<[number, number]> = [];
  heights.forEach((hf, idx) => {
    const pulse = 1 + 0.06 * Math.sin(ang + idx * 0.9);
    const bh = hf * h * 0.66 * pulse;
    const bx = w * (0.16 + idx * 0.19);
    const col = idx === 3 ? accent2 : mixRgba(accent, white, (3 - idx) * 0.14);
    s.fillRoundRect(bx, baseY - bh, barW, bh, 5 * u, col);
    linePts.push([bx + barW * 0.5, baseY - bh - 14 * u]);
  });
  for (let i = 0; i < linePts.length - 1; i++) {
    s.drawLine(linePts[i][0], linePts[i][1], linePts[i + 1][0], linePts[i + 1][1], 3 * u, ink);
  }
  const peak = linePts[linePts.length - 1];
  s.drawGlow(peak[0], peak[1], (14 + Math.sin(ang) * 4) * u, [accent2[0], accent2[1], accent2[2], 190]);
  s.fillCircle(peak[0], peak[1], 6 * u, accent2);
}

/** Generates a real looping GIF89a animated image Data URI (`data:image/gif;base64,...`) for PowerPoint `.pptx` slides. */
export function renderSlideAnimatedGifDataUri(kind: string, pal: SlidePalette): string {
  const key = `${kind.toLowerCase()}|${pal.bg}|${pal.accent}|${pal.accent2}`;
  const cached = gifCache.get(key);
  if (cached) return cached;

  const frameCount = 12;
  const frames: PixelSurface[] = [];
  for (let i = 0; i < frameCount; i++) {
    const surf = new PixelSurface(300, 210);
    drawArtworkFrame(surf, kind, pal, i / frameCount);
    frames.push(surf);
  }
  const gifBuf = encodeAnimatedGif(frames, 9);
  const dataUri = `data:image/gif;base64,${gifBuf.toString('base64')}`;
  if (gifCache.size >= MAX_CACHE) gifCache.clear();
  gifCache.set(key, dataUri);
  return dataUri;
}

/** Generates a crisp, high-resolution full-color PNG buffer for downloaded `.pdf` slides. */
export function renderSlideCrispPngBuffer(kind: string, pal: SlidePalette): Buffer {
  const key = `${kind.toLowerCase()}|${pal.bg}|${pal.accent}|${pal.accent2}`;
  const cached = pngCache.get(key);
  if (cached) return cached;

  const surf = new PixelSurface(480, 330);
  drawArtworkFrame(surf, kind, pal, 0.25);
  const pngBuf = encodePng(surf);
  if (pngCache.size >= MAX_CACHE) pngCache.clear();
  pngCache.set(key, pngBuf);
  return pngBuf;
}
