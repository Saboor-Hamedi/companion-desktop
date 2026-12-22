/**
 * @file src/utils/companionScenes.ts
 * Lightweight procedural 2D Canvas renderer for all 12 animated game & activity
 * environments. Zero external image assets, zero per-frame heap churn,
 * deterministic 60 FPS math with an optional `lite` mode.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
export {
  applySceneThemeToProject,
  COMPANION_SCENES,
  COMPANION_SCENE_MAP,
  type CompanionSceneId,
  type CompanionSceneSpec,
  type SceneCategory,
  type SceneDrawOptions,
} from './companionSceneCatalog.ts';
import type { CompanionSceneId, SceneDrawOptions } from './companionSceneCatalog.ts';

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function drawCloud(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, a: number) {
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.beginPath();
  ctx.arc(cx, cy, 20 * s, 0, Math.PI * 2);
  ctx.arc(cx + 18 * s, cy - 6 * s, 24 * s, 0, Math.PI * 2);
  ctx.arc(cx + 40 * s, cy, 18 * s, 0, Math.PI * 2);
  ctx.arc(cx + 20 * s, cy + 5 * s, 18 * s, 0, Math.PI * 2);
  ctx.fill();
}

function fillGrad(ctx: CanvasRenderingContext2D, w: number, h: number, stops: Array<[number, string]>, endY = h) {
  const g = ctx.createLinearGradient(0, 0, 0, endY);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, endY);
}

/** Renders one lightweight procedural frame of the specified animated environment. */
export function drawCompanionScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sceneId: CompanionSceneId,
  timeSec: number,
  opts?: SceneDrawOptions
): void {
  const lite = Boolean(opts?.lite);
  const t = timeSec * (opts?.speed ?? 1);
  ctx.save();

  switch (sceneId) {
    case 'meadow-clouds': {
      fillGrad(ctx, w, h, [[0, '#38bdf8'], [0.56, '#bae6fd'], [0.82, '#e0f2fe'], [1, '#bbf7d0']]);
      const sx = w * 0.82, sy = h * 0.2, sr = Math.min(w, h) * 0.24;
      const sun = ctx.createRadialGradient(sx, sy, 8, sx, sy, sr);
      sun.addColorStop(0, 'rgba(254,240,138,0.95)');
      sun.addColorStop(0.35, 'rgba(254,240,138,0.35)');
      sun.addColorStop(1, 'rgba(254,240,138,0)');
      ctx.fillStyle = sun;
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();

      const clouds = lite ? 4 : 7;
      for (let i = 0; i < clouds; i++) {
        const layer = i % 2 === 0 ? 0.55 : 1;
        const span = w + 180;
        const cx = ((hash01(i + 1) * span + t * (layer === 1 ? 18 : 9)) % span) - 90;
        const cy = h * (0.14 + hash01(i + 13) * 0.28);
        drawCloud(ctx, cx, cy, (0.65 + hash01(i + 29) * 0.55) * layer, layer === 1 ? 0.92 : 0.6);
      }

      ctx.fillStyle = '#34d399';
      ctx.beginPath(); ctx.moveTo(0, h * 0.72);
      ctx.quadraticCurveTo(w * 0.28, h * 0.58, w * 0.56, h * 0.71);
      ctx.quadraticCurveTo(w * 0.82, h * 0.82, w, h * 0.67);
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#10b981';
      ctx.beginPath(); ctx.moveTo(0, h * 0.82);
      ctx.quadraticCurveTo(w * 0.35, h * 0.73, w * 0.68, h * 0.84);
      ctx.quadraticCurveTo(w * 0.88, h * 0.89, w, h * 0.79);
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

      ctx.strokeStyle = '#047857'; ctx.lineWidth = 2;
      const blades = lite ? 14 : 28;
      for (let i = 0; i < blades; i++) {
        const gx = (i / blades) * w + 8, sway = Math.sin(t * 2.2 + i * 0.7) * 5;
        ctx.beginPath(); ctx.moveTo(gx, h);
        ctx.quadraticCurveTo(gx + sway * 0.5, h - 14, gx + sway, h - 22 - (i % 3) * 5);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < (lite ? 6 : 12); i++) {
        const dx = (hash01(i + 71) * w + t * (14 + (i % 3) * 6)) % w;
        const dy = h * (0.42 + hash01(i + 91) * 0.42) + Math.sin(t * 1.8 + i) * 10;
        ctx.beginPath(); ctx.arc(dx, dy, 1.8, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }

    case 'highway-rush': {
      const hy = h * 0.52;
      fillGrad(ctx, w, h, [[0, '#0f172a'], [0.55, '#312e81'], [0.88, '#c2410c'], [1, '#fb923c']], hy);
      const sunR = Math.min(w, h) * 0.13;
      const sg = ctx.createLinearGradient(w * 0.5, hy - sunR * 1.4, w * 0.5, hy);
      sg.addColorStop(0, '#fde047'); sg.addColorStop(1, '#f97316');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(w * 0.5, hy - sunR * 0.12, sunR, Math.PI, 0); ctx.fill();

      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath(); ctx.moveTo(0, hy);
      ctx.lineTo(w * 0.14, hy - h * 0.12); ctx.lineTo(w * 0.28, hy - h * 0.04);
      ctx.lineTo(w * 0.44, hy - h * 0.15); ctx.lineTo(w * 0.62, hy - h * 0.05);
      ctx.lineTo(w * 0.79, hy - h * 0.14); ctx.lineTo(w, hy - h * 0.06);
      ctx.lineTo(w, hy); ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#111827'; ctx.fillRect(0, hy, w, h - hy);
      const vpX = w * 0.5 + Math.sin(t * 0.65) * w * 0.055;
      const topW = w * 0.09, botW = w * 0.78;
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.moveTo(vpX - topW * 0.5, hy); ctx.lineTo(vpX + topW * 0.5, hy);
      ctx.lineTo(w * 0.5 + botW * 0.5, h); ctx.lineTo(w * 0.5 - botW * 0.5, h);
      ctx.closePath(); ctx.fill();

      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(vpX - topW * 0.5, hy); ctx.lineTo(w * 0.5 - botW * 0.5, h);
      ctx.moveTo(vpX + topW * 0.5, hy); ctx.lineTo(w * 0.5 + botW * 0.5, h);
      ctx.stroke();

      const segs = lite ? 7 : 12;
      for (let i = 0; i < segs; i++) {
        const z = ((i / segs) + t * 0.85) % 1, p = z * z;
        const y = hy + p * (h - hy), cx = vpX + (w * 0.5 - vpX) * p;
        const dw = Math.max(1.5, p * 8), dh = Math.max(2, p * 26);
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(cx - dw * 0.5, y, dw, dh);
        const rh = (topW + (botW - topW) * p) * 0.5, ph = 6 + p * 44, pw = Math.max(1.5, p * 4);
        const lx = cx - rh - 10 - p * 28, rx = cx + rh + 8 + p * 28;
        ctx.fillStyle = '#475569'; ctx.fillRect(lx, y - ph, pw, ph); ctx.fillRect(rx, y - ph, pw, ph);
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(lx + pw * 0.5, y - ph, 1.5 + p * 2.5, 0, Math.PI * 2);
        ctx.arc(rx + pw * 0.5, y - ph, 1.5 + p * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'volcano-embers': {
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.3);
      fillGrad(ctx, w, h, [[0, '#0f070c'], [0.58, '#2b0f12'], [0.88, '#9a3412'], [1, '#f97316']]);
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.92, 12, w * 0.5, h * 0.92, w * (0.48 + pulse * 0.06));
      glow.addColorStop(0, 'rgba(251,146,60,0.68)');
      glow.addColorStop(0.5, 'rgba(234,88,12,0.22)');
      glow.addColorStop(1, 'rgba(234,88,12,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#180d10';
      ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * 0.72);
      ctx.lineTo(w * 0.18, h * 0.56); ctx.lineTo(w * 0.34, h * 0.68);
      ctx.lineTo(w * 0.5, h * 0.44); ctx.lineTo(w * 0.66, h * 0.66);
      ctx.lineTo(w * 0.84, h * 0.52); ctx.lineTo(w, h * 0.7); ctx.lineTo(w, h);
      ctx.closePath(); ctx.fill();

      ctx.strokeStyle = `rgba(251,146,60,${0.45 + pulse * 0.35})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w * 0.12, h * 0.94); ctx.lineTo(w * 0.36, h * 0.88);
      ctx.lineTo(w * 0.62, h * 0.93); ctx.lineTo(w * 0.88, h * 0.86); ctx.stroke();

      for (let i = 0; i < (lite ? 24 : 48); i++) {
        const life = (hash01(i + 3) + t * (0.18 + hash01(i + 19) * 0.24)) % 1;
        const ex = hash01(i + 41) * w + Math.sin(t * 2.4 + i) * 26;
        const ey = h * (1.02 - life * 1.05);
        const r = (1 - life * 0.65) * (1.4 + hash01(i + 7) * 2.4);
        ctx.fillStyle = i % 3 === 0 ? `rgba(254,240,138,${(1 - life) * 0.95})` : `rgba(251,146,60,${(1 - life) * 0.88})`;
        ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }

    case 'deep-space': {
      fillGrad(ctx, w, h, [[0, '#040712'], [0.6, '#0b132b'], [1, '#111d3a']]);
      const neb = ctx.createRadialGradient(w * 0.3, h * 0.38, 10, w * 0.3, h * 0.38, w * 0.42);
      neb.addColorStop(0, 'rgba(56,189,248,0.14)');
      neb.addColorStop(0.55, 'rgba(14,116,144,0.06)');
      neb.addColorStop(1, 'rgba(14,116,144,0)');
      ctx.fillStyle = neb; ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < (lite ? 42 : 84); i++) {
        const dp = (i % 3) + 1;
        const rawX = (hash01(i + 5) * w - t * dp * 12) % w;
        const x = rawX < 0 ? rawX + w : rawX, y = hash01(i + 59) * h;
        const tw = 0.55 + 0.45 * Math.sin(t * 2.5 + i);
        ctx.fillStyle = `rgba(241,245,249,${tw * (0.4 + dp * 0.2)})`;
        ctx.fillRect(x, y, dp * 0.85, dp * 0.85);
      }
      const px = w * 0.74 + Math.sin(t * 0.25) * 14, py = h * 0.32 + Math.cos(t * 0.2) * 6;
      const pr = Math.min(w, h) * 0.085;
      const pg = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.35, pr * 0.1, px, py, pr);
      pg.addColorStop(0, '#93c5fd'); pg.addColorStop(0.6, '#2563eb'); pg.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(224,242,254,0.55)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(px, py, pr * 1.8, pr * 0.42, -0.25, 0, Math.PI * 2); ctx.stroke();

      const sp = (t * 0.32) % 1;
      if (sp < 0.22) {
        const p = sp / 0.22, sx = w * (0.85 - p * 0.55), sy = h * (0.12 + p * 0.28);
        ctx.strokeStyle = `rgba(248,250,252,${1 - p})`; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 48, sy - 22); ctx.stroke();
      }
      break;
    }

    case 'ocean-waves': {
      fillGrad(ctx, w, h, [[0, '#38bdf8'], [0.65, '#bae6fd'], [1, '#fef9c3']]);
      ctx.fillStyle = 'rgba(254,240,138,0.85)';
      ctx.beginPath(); ctx.arc(w * 0.22, h * 0.24, Math.min(w, h) * 0.08, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = 'rgba(15,23,42,0.5)'; ctx.lineWidth = 1.6;
      for (let b = 0; b < 3; b++) {
        const bx = ((w * (0.3 + b * 0.22) + t * 24) % (w + 60)) - 30;
        const by = h * (0.18 + b * 0.06) + Math.sin(t * 3 + b) * 4, wing = Math.sin(t * 7 + b) * 4;
        ctx.beginPath();
        ctx.moveTo(bx - 8, by + wing); ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by + wing); ctx.stroke();
      }

      const waveColors = ['#0284c7', '#0369a1', '#075985'];
      const step = lite ? 18 : 10;
      for (let l = 0; l < 3; l++) {
        const by = h * (0.56 + l * 0.11), amp = 7 + l * 3.5, fr = 0.012 + l * 0.004;
        const spd = (1.1 + l * 0.55) * (l % 2 === 0 ? 1 : -1);
        ctx.fillStyle = waveColors[l];
        ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w + step; x += step) ctx.lineTo(x, by + Math.sin(x * fr + t * spd + l) * amp);
        ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

        ctx.strokeStyle = 'rgba(224,242,254,0.45)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let x = 0; x <= w + step; x += step) {
          const y = by + Math.sin(x * fr + t * spd + l) * amp;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        if (l === 0) {
          const sx = w * 0.68, sy = by + Math.sin(sx * fr + t * spd) * amp - 2;
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.cos(sx * fr + t * spd) * 0.08);
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(18, -6); ctx.lineTo(0, -6); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(20, -4); ctx.lineTo(14, 4); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
      break;
    }

    case 'desert-caravan': {
      fillGrad(ctx, w, h, [[0, '#fef3c7'], [0.52, '#fde68a'], [0.82, '#f59e0b'], [1, '#b45309']]);
      const sx = w * 0.72, sy = h * 0.3, sr = Math.min(w, h) * 0.25;
      const sg = ctx.createRadialGradient(sx, sy, 8, sx, sy, sr);
      sg.addColorStop(0, 'rgba(255,251,235,0.95)'); sg.addColorStop(0.45, 'rgba(253,224,71,0.3)'); sg.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();

      for (const [yF, amp, color, sh] of [[0.62, 0.08, '#eab308', 0.2], [0.73, 0.09, '#d97706', 1.4], [0.85, 0.07, '#b45309', 2.6]] as const) {
        ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) ctx.lineTo(x, h * yF + Math.sin((x / w) * Math.PI * 2.1 + sh) * (h * amp));
        ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,251,235,0.55)';
      for (let i = 0; i < (lite ? 18 : 36); i++) {
        ctx.fillRect((hash01(i + 11) * w + t * (45 + (i % 4) * 14)) % w, h * (0.55 + hash01(i + 23) * 0.42) + Math.sin(t * 3 + i) * 4, 3.5, 1.2);
      }
      break;
    }

    case 'lantern-twilight': {
      fillGrad(ctx, w, h, [[0, '#070d1f'], [0.62, '#162244'], [1, '#263861']]);
      for (let i = 0; i < (lite ? 24 : 46); i++) {
        ctx.fillStyle = `rgba(254,243,199,${0.35 + 0.65 * Math.abs(Math.sin(t * 1.8 + i * 1.3))})`;
        ctx.beginPath(); ctx.arc(hash01(i + 4) * w, hash01(i + 37) * h * 0.68, i % 4 === 0 ? 1.7 : 1, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(w * 0.82, h * 0.22, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0d1730'; ctx.beginPath(); ctx.arc(w * 0.82 + 8, h * 0.22 - 4, 19, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#0a1024'; ctx.fillRect(0, h * 0.84, w, h * 0.16);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.84, w * 0.08, Math.PI, 0);
      ctx.arc(w * 0.32, h * 0.84, w * 0.045, Math.PI, 0);
      ctx.arc(w * 0.68, h * 0.84, w * 0.045, Math.PI, 0);
      ctx.fill();

      [0.16, 0.36, 0.64, 0.86].forEach((lxF, idx) => {
        const len = h * (0.18 + (idx % 2) * 0.09), ang = Math.sin(t * 1.4 + idx * 1.2) * 0.08;
        const ax = w * lxF, bx = ax + Math.sin(ang) * len, by = Math.cos(ang) * len;
        ctx.strokeStyle = 'rgba(253,230,138,0.45)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(ax, 0); ctx.lineTo(bx, by); ctx.stroke();
        const halo = ctx.createRadialGradient(bx, by + 10, 2, bx, by + 10, 42);
        halo.addColorStop(0, 'rgba(251,191,36,0.55)'); halo.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(bx, by + 10, 42, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.roundRect(bx - 7, by, 14, 20, 4); ctx.fill();
        ctx.fillStyle = '#fef3c7'; ctx.fillRect(bx - 3, by + 4, 6, 12);
      });
      break;
    }

    case 'snowfall-pine': {
      fillGrad(ctx, w, h, [[0, '#cbd5e1'], [0.55, '#e2e8f0'], [1, '#f8fafc']]);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath(); ctx.moveTo(0, h * 0.78); ctx.lineTo(w * 0.22, h * 0.36); ctx.lineTo(w * 0.45, h * 0.72);
      ctx.lineTo(w * 0.7, h * 0.32); ctx.lineTo(w, h * 0.76); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#334155';
      const trees = lite ? 8 : 14;
      for (let i = 0; i < trees; i++) {
        const tx = (i / trees) * w + 18, th = 32 + (i % 3) * 14;
        ctx.beginPath(); ctx.moveTo(tx, h * 0.86 - th); ctx.lineTo(tx - 15, h * 0.9); ctx.lineTo(tx + 15, h * 0.9); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#f1f5f9'; ctx.fillRect(0, h * 0.87, w, h * 0.13);

      for (let i = 0; i < (lite ? 30 : 60); i++) {
        const ly = (i % 2) + 1;
        const fy = (hash01(i + 9) * h + t * (24 + ly * 16)) % h;
        const fx = (hash01(i + 67) * w + Math.sin(t * 1.3 + i) * 16 + w) % w;
        ctx.fillStyle = ly === 2 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.6)';
        ctx.beginPath(); ctx.arc(fx, fy, ly * 1.4, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }

    case 'forest-fireflies': {
      fillGrad(ctx, w, h, [[0, '#022c22'], [0.58, '#064e3b'], [1, '#065f46']]);
      ctx.fillStyle = 'rgba(167,243,208,0.06)';
      for (let r = 0; r < 3; r++) {
        const rx = w * (0.2 + r * 0.28) + Math.sin(t * 0.4 + r) * 12;
        ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + 60, 0); ctx.lineTo(rx - 40, h); ctx.lineTo(rx - 105, h); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(2,44,34,0.65)';
      for (let i = 0; i < 6; i++) ctx.fillRect(w * (0.06 + i * 0.18), 0, 14 + (i % 3) * 8, h);
      ctx.fillStyle = '#022c22';
      ctx.beginPath(); ctx.moveTo(0, h * 0.84); ctx.quadraticCurveTo(w * 0.5, h * 0.74, w, h * 0.86); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

      for (let i = 0; i < (lite ? 14 : 28); i++) {
        const x = hash01(i + 2) * w + Math.sin(t * (0.7 + (i % 3) * 0.2) + i) * 28;
        const y = h * (0.2 + hash01(i + 21) * 0.62) + Math.cos(t * (0.9 + (i % 2) * 0.3) + i * 1.4) * 18;
        const ga = 0.35 + 0.65 * Math.abs(Math.sin(t * 2 + i));
        const fg = ctx.createRadialGradient(x, y, 0.5, x, y, 12);
        fg.addColorStop(0, `rgba(217,249,157,${ga})`); fg.addColorStop(1, 'rgba(217,249,157,0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }

    case 'rainy-city': {
      fillGrad(ctx, w, h, [[0, '#070a12'], [0.7, '#111827'], [1, '#0b1120']]);
      const bc = 11, bw = w / bc;
      for (let i = 0; i < bc; i++) {
        const bh = h * (0.28 + hash01(i + 15) * 0.42), bx = i * bw, by = h * 0.84 - bh;
        ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#1e293b'; ctx.fillRect(bx + 2, by, bw - 4, bh);
        const rows = Math.floor(bh / 20);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < 3; c++) {
            if (hash01(i * 31 + r * 7 + c) > 0.58) {
              ctx.fillStyle = (i + r) % 4 === 0 ? 'rgba(56,189,248,0.45)' : 'rgba(253,224,71,0.4)';
              ctx.fillRect(bx + 8 + c * ((bw - 18) / 3), by + 8 + r * 18, 6, 8);
            }
          }
        }
      }
      ctx.fillStyle = '#050811'; ctx.fillRect(0, h * 0.84, w, h * 0.16);
      for (let i = 0; i < 8; i++) {
        const sh = 0.12 + 0.08 * Math.sin(t * 4 + i);
        ctx.fillStyle = i % 2 === 0 ? `rgba(56,189,248,${sh})` : `rgba(253,224,71,${sh})`;
        ctx.fillRect(w * (0.08 + i * 0.12), h * 0.86, 18, h * 0.11);
      }
      ctx.strokeStyle = 'rgba(186,230,253,0.42)'; ctx.lineWidth = 1.1; ctx.beginPath();
      for (let i = 0; i < (lite ? 34 : 72); i++) {
        const ry = (hash01(i + 8) * h + t * (260 + (i % 4) * 65)) % h;
        const rx = (hash01(i + 44) * (w + 80) - ry * 0.16 + w) % w;
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 3.5, ry + 14);
      }
      ctx.stroke();
      break;
    }

    case 'science-grid': {
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(148,163,184,0.22)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = 0; x < w; x += 28) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (let y = 0; y < h; y += 28) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(15,118,110,0.55)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let x = 0; x <= w; x += 6) {
        const y = h * 0.56 + Math.sin(x * 0.018 - t * 2.2) * (h * 0.11);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(217,119,6,0.42)'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const y = h * 0.56 + Math.cos(x * 0.013 + t * 1.5) * (h * 0.075);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const ox = w * 0.78, oy = h * 0.3, or = Math.min(w, h) * 0.15;
      ctx.strokeStyle = 'rgba(15,118,110,0.32)'; ctx.lineWidth = 1.4;
      for (let r = 0; r < 3; r++) {
        ctx.save(); ctx.translate(ox, oy); ctx.rotate((r * Math.PI) / 3 + t * 0.25);
        ctx.beginPath(); ctx.ellipse(0, 0, or, or * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#0f766e'; ctx.beginPath();
        ctx.arc(Math.cos(t * 2 + r * 2) * or, Math.sin(t * 2 + r * 2) * or * 0.38, 3.2, 0, Math.PI * 2);
        ctx.fill(); ctx.restore();
      }
      break;
    }

    case 'tabletop-felt': {
      const felt = ctx.createRadialGradient(w * 0.5 + Math.sin(t * 0.5) * 14, h * 0.44, 16, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
      felt.addColorStop(0, '#196f45'); felt.addColorStop(0.55, '#0f5132'); felt.addColorStop(1, '#082f1d');
      ctx.fillStyle = felt; ctx.fillRect(0, 0, w, h);

      const rail = Math.max(12, Math.min(w, h) * 0.045);
      ctx.strokeStyle = '#3e2723'; ctx.lineWidth = rail * 2; ctx.strokeRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(245,158,11,0.38)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(rail + 8, rail + 8, w - (rail + 8) * 2, h - (rail + 8) * 2);

      for (let i = 0; i < (lite ? 12 : 24); i++) {
        const mx = w * (0.2 + hash01(i + 5) * 0.6) + Math.sin(t * 0.6 + i) * 16;
        const my = h * (0.2 + hash01(i + 31) * 0.6) + Math.cos(t * 0.45 + i) * 12;
        ctx.fillStyle = `rgba(254,243,199,${0.14 + 0.18 * Math.abs(Math.sin(t + i))})`;
        ctx.beginPath(); ctx.arc(mx, my, 1.6, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}
