/**
 * @file src/utils/companionSceneRenderA.ts
 * Illustrated procedural 2D Canvas renderers for the first 6 living game
 * environments: Drifting Meadow, Sunset Highway, Ember Forge, Orbital Starfield,
 * Harbor Waves, and Golden Dunes — featuring living characters, vehicles,
 * landmarks, wildlife, and atmospheric depth at lightweight 60 FPS.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */

export function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function fillGrad(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stops: Array<[number, string]>,
  endY = h
) {
  const g = ctx.createLinearGradient(0, 0, 0, endY);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, endY);
}

function drawShadedCloud(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, a: number) {
  ctx.fillStyle = `rgba(186,230,253,${a * 0.72})`;
  ctx.beginPath();
  ctx.arc(cx + 2 * s, cy + 5 * s, 19 * s, 0, Math.PI * 2);
  ctx.arc(cx + 21 * s, cy + 6 * s, 21 * s, 0, Math.PI * 2);
  ctx.arc(cx + 41 * s, cy + 5 * s, 16 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.beginPath();
  ctx.arc(cx, cy, 18 * s, 0, Math.PI * 2);
  ctx.arc(cx + 18 * s, cy - 7 * s, 23 * s, 0, Math.PI * 2);
  ctx.arc(cx + 40 * s, cy, 17 * s, 0, Math.PI * 2);
  ctx.arc(cx + 20 * s, cy + 3 * s, 17 * s, 0, Math.PI * 2);
  ctx.fill();
}

export function drawMeadowClouds(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  fillGrad(ctx, w, h, [[0, '#0ea5e9'], [0.42, '#7dd3fc'], [0.76, '#e0f2fe'], [1, '#fef9c3']]);

  // Sun & volumetric halo
  const sx = w * 0.82, sy = h * 0.19, sr = Math.min(w, h) * 0.24;
  const sun = ctx.createRadialGradient(sx, sy, 6, sx, sy, sr);
  sun.addColorStop(0, 'rgba(255,251,235,0.98)');
  sun.addColorStop(0.28, 'rgba(254,240,138,0.55)');
  sun.addColorStop(1, 'rgba(254,240,138,0)');
  ctx.fillStyle = sun;
  ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();

  // Soft distant alpine haze ridge
  ctx.fillStyle = 'rgba(148,197,227,0.55)';
  ctx.beginPath(); ctx.moveTo(0, h * 0.64);
  ctx.lineTo(w * 0.18, h * 0.46); ctx.lineTo(w * 0.36, h * 0.6);
  ctx.lineTo(w * 0.58, h * 0.43); ctx.lineTo(w * 0.8, h * 0.59);
  ctx.lineTo(w, h * 0.48); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

  // Multi-layer shaded parallax clouds
  for (let i = 0; i < (lite ? 4 : 7); i++) {
    const layer = i % 2 === 0 ? 0.55 : 1;
    const span = w + 180;
    const cx = ((hash01(i + 1) * span + t * (layer === 1 ? 16 : 8)) % span) - 90;
    const cy = h * (0.12 + hash01(i + 13) * 0.24);
    drawShadedCloud(ctx, cx, cy, (0.62 + hash01(i + 29) * 0.48) * layer, layer === 1 ? 0.94 : 0.65);
  }

  // Mid hill + spinning wooden windmill
  ctx.fillStyle = '#34d399';
  ctx.beginPath(); ctx.moveTo(0, h * 0.68);
  ctx.quadraticCurveTo(w * 0.25, h * 0.54, w * 0.54, h * 0.67);
  ctx.quadraticCurveTo(w * 0.82, h * 0.78, w, h * 0.63);
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

  const wx = w * 0.26, wy = h * 0.6;
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath(); ctx.moveTo(wx - 11, wy + 2); ctx.lineTo(wx - 6, wy - 36);
  ctx.lineTo(wx + 6, wy - 36); ctx.lineTo(wx + 11, wy + 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b45309';
  ctx.beginPath(); ctx.moveTo(wx - 9, wy - 35); ctx.lineTo(wx, wy - 48); ctx.lineTo(wx + 9, wy - 35); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#78350f';
  ctx.fillRect(wx - 3, wy - 14, 6, 12);
  ctx.save(); ctx.translate(wx, wy - 35); ctx.rotate(t * 0.95);
  for (let b = 0; b < 4; b++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -28); ctx.stroke();
    ctx.fillStyle = 'rgba(255,251,235,0.88)';
    ctx.fillRect(1, -27, 7, 20);
  }
  ctx.restore();

  // Foreground meadow + winding dirt path
  ctx.fillStyle = '#10b981';
  ctx.beginPath(); ctx.moveTo(0, h * 0.78);
  ctx.quadraticCurveTo(w * 0.36, h * 0.68, w * 0.7, h * 0.8);
  ctx.quadraticCurveTo(w * 0.9, h * 0.86, w, h * 0.75);
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

  ctx.strokeStyle = '#d9b98b'; ctx.lineWidth = 14; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, h * 0.89);
  ctx.quadraticCurveTo(w * 0.45, h * 0.78, w, h * 0.9); ctx.stroke();

  // Animated walking explorer character with backpack strolling along the path
  const pFrac = (t * 0.075) % 1.12 - 0.06;
  const hx = pFrac * w;
  const hy = h * 0.89 - Math.sin(Math.max(0, Math.min(1, pFrac)) * Math.PI) * (h * 0.055);
  const stride = Math.sin(t * 7.5);
  const bob = Math.abs(stride) * 2.4;
  ctx.save(); ctx.translate(hx, hy - bob);
  ctx.fillStyle = 'rgba(6,78,59,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 4 + bob, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(-2 - stride * 5, 2); ctx.moveTo(2, -8); ctx.lineTo(2 + stride * 5, 2); ctx.stroke();
  ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.roundRect(-10, -21, 7, 11, 2); ctx.fill();
  ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.roundRect(-5, -22, 10, 14, 3); ctx.fill();
  ctx.fillStyle = '#fed7aa'; ctx.beginPath(); ctx.arc(1, -27, 5.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(1, -29, 5.4, Math.PI, 0); ctx.fill();
  ctx.fillRect(-3, -30, 11, 2);
  ctx.restore();

  // Fluttering butterflies & wildflowers
  const bCount = lite ? 2 : 4;
  for (let i = 0; i < bCount; i++) {
    const bx = (hash01(i + 41) * w + t * (26 + i * 7)) % w;
    const by = h * (0.52 + hash01(i + 53) * 0.24) + Math.sin(t * 4.5 + i * 2) * 12;
    const flap = Math.abs(Math.sin(t * 14 + i));
    ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fb7185';
    ctx.beginPath();
    ctx.ellipse(bx - 3, by, 4.5 * flap, 3, -0.4, 0, Math.PI * 2);
    ctx.ellipse(bx + 3, by, 4.5 * flap, 3, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#047857'; ctx.lineWidth = 1.8;
  for (let i = 0; i < (lite ? 14 : 26); i++) {
    const gx = (i / (lite ? 14 : 26)) * w + 8, sway = Math.sin(t * 2.2 + i * 0.7) * 4.5;
    ctx.beginPath(); ctx.moveTo(gx, h); ctx.quadraticCurveTo(gx + sway * 0.5, h - 12, gx + sway, h - 20 - (i % 3) * 4); ctx.stroke();
    if (i % 4 === 0) {
      ctx.fillStyle = i % 8 === 0 ? '#fde047' : '#f43f5e';
      ctx.beginPath(); ctx.arc(gx + sway, h - 21 - (i % 3) * 4, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawHighwayRush(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  const hy = h * 0.5;
  fillGrad(ctx, w, h, [[0, '#0b1026'], [0.46, '#312e81'], [0.78, '#9a3412'], [1, '#fb923c']], hy);

  // Horizon sunset sun with sliced cloud shimmer
  const sunR = Math.min(w, h) * 0.145;
  const sg = ctx.createLinearGradient(w * 0.5, hy - sunR * 1.3, w * 0.5, hy);
  sg.addColorStop(0, '#fef08a'); sg.addColorStop(0.55, '#fb923c'); sg.addColorStop(1, '#ea580c');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(w * 0.5, hy - sunR * 0.08, sunR, Math.PI, 0); ctx.fill();

  // Layered distant & mid mountain silhouettes
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath(); ctx.moveTo(0, hy);
  ctx.lineTo(w * 0.14, hy - h * 0.13); ctx.lineTo(w * 0.28, hy - h * 0.04);
  ctx.lineTo(w * 0.43, hy - h * 0.16); ctx.lineTo(w * 0.62, hy - h * 0.05);
  ctx.lineTo(w * 0.79, hy - h * 0.14); ctx.lineTo(w, hy - h * 0.05);
  ctx.lineTo(w, hy); ctx.closePath(); ctx.fill();

  // Desert/night valley ground below horizon
  const gnd = ctx.createLinearGradient(0, hy, 0, h);
  gnd.addColorStop(0, '#1e1b4b');
  gnd.addColorStop(1, '#0b1120');
  ctx.fillStyle = gnd;
  ctx.fillRect(0, hy, w, h - hy);

  const curve = Math.sin(t * 0.6) * w * 0.05;
  const vpX = w * 0.5 + curve, topW = w * 0.085, botW = w * 0.82;

  // Asphalt highway
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.moveTo(vpX - topW * 0.5, hy); ctx.lineTo(vpX + topW * 0.5, hy);
  ctx.lineTo(w * 0.5 + botW * 0.5, h); ctx.lineTo(w * 0.5 - botW * 0.5, h);
  ctx.closePath(); ctx.fill();

  ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(vpX - topW * 0.5, hy); ctx.lineTo(w * 0.5 - botW * 0.5, h);
  ctx.moveTo(vpX + topW * 0.5, hy); ctx.lineTo(w * 0.5 + botW * 0.5, h);
  ctx.stroke();

  // Perspective lane dashes, glowing streetlamps & roadside trees
  const segs = lite ? 7 : 12;
  for (let i = 0; i < segs; i++) {
    const z = ((i / segs) + t * 0.9) % 1, p = z * z;
    const y = hy + p * (h - hy), cx = vpX + (w * 0.5 - vpX) * p;
    const dw = Math.max(1.5, p * 8), dh = Math.max(2, p * 26);
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(cx - dw * 0.5, y, dw, dh);

    const rh = (topW + (botW - topW) * p) * 0.5;
    const postH = 8 + p * 54, postW = Math.max(1.5, p * 4);
    const lx = cx - rh - 10 - p * 34, rx = cx + rh + 8 + p * 34;
    ctx.fillStyle = '#334155';
    ctx.fillRect(lx, y - postH, postW, postH);
    ctx.fillRect(rx, y - postH, postW, postH);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(lx + postW * 0.5, y - postH, 1.5 + p * 2.8, 0, Math.PI * 2);
    ctx.arc(rx + postW * 0.5, y - postH, 1.5 + p * 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Passing pine tree silhouettes outside lamps
    if (i % 2 === 0) {
      const th = 10 + p * 64, tw2 = 4 + p * 22;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.moveTo(lx - 14 - p * 26, y - th); ctx.lineTo(lx - 14 - p * 26 - tw2, y); ctx.lineTo(lx - 14 - p * 26 + tw2, y); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(rx + 14 + p * 26, y - th); ctx.lineTo(rx + 14 + p * 26 - tw2, y); ctx.lineTo(rx + 14 + p * 26 + tw2, y); ctx.closePath(); ctx.fill();
    }
  }

  // Animated cruising sports car in foreground with glowing taillights & suspension bounce
  const carX = w * 0.5 + curve * 0.45 + Math.sin(t * 1.4) * 14;
  const carY = h * 0.86 + Math.sin(t * 18) * 1.1;
  ctx.save(); ctx.translate(carX, carY);
  // Road shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath(); ctx.ellipse(0, 14, 52, 10, 0, 0, Math.PI * 2); ctx.fill();
  // Wheels
  ctx.fillStyle = '#090d16';
  ctx.beginPath(); ctx.roundRect(-42, 0, 14, 16, 3); ctx.roundRect(28, 0, 14, 16, 3); ctx.fill();
  // Lower body
  ctx.fillStyle = '#e11d48';
  ctx.beginPath(); ctx.roundRect(-44, -14, 88, 22, 7); ctx.fill();
  // Cabin & rear glass
  ctx.fillStyle = '#be123c';
  ctx.beginPath(); ctx.moveTo(-30, -14); ctx.lineTo(-20, -29); ctx.lineTo(20, -29); ctx.lineTo(30, -14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.moveTo(-24, -15); ctx.lineTo(-17, -26); ctx.lineTo(17, -26); ctx.lineTo(24, -15); ctx.closePath(); ctx.fill();
  // Subtle roof reflection & spoiler
  ctx.fillStyle = '#9f1239'; ctx.fillRect(-38, -17, 76, 3);
  // Glowing taillights + license plate
  ctx.fillStyle = '#fef08a'; ctx.fillRect(-10, -5, 20, 6);
  const tailGlow = ctx.createRadialGradient(-32, -4, 1, -32, -4, 16);
  tailGlow.addColorStop(0, 'rgba(254,202,202,0.95)'); tailGlow.addColorStop(0.5, 'rgba(239,68,68,0.55)'); tailGlow.addColorStop(1, 'rgba(239,68,68,0)');
  ctx.fillStyle = tailGlow; ctx.beginPath(); ctx.arc(-32, -4, 16, 0, Math.PI * 2); ctx.fill();
  const tailGlowR = ctx.createRadialGradient(32, -4, 1, 32, -4, 16);
  tailGlowR.addColorStop(0, 'rgba(254,202,202,0.95)'); tailGlowR.addColorStop(0.5, 'rgba(239,68,68,0.55)'); tailGlowR.addColorStop(1, 'rgba(239,68,68,0)');
  ctx.fillStyle = tailGlowR; ctx.beginPath(); ctx.arc(32, -4, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fca5a5';
  ctx.fillRect(-38, -7, 14, 5); ctx.fillRect(24, -7, 14, 5);
  ctx.restore();
}

export function drawVolcanoEmbers(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
  fillGrad(ctx, w, h, [[0, '#0d060a'], [0.5, '#2b0f12'], [0.85, '#9a3412'], [1, '#f97316']]);

  // Rising volcanic smoke plumes from main crater
  for (let i = 0; i < (lite ? 4 : 7); i++) {
    const lf = (hash01(i + 2) + t * 0.09) % 1;
    const sx = w * 0.5 + Math.sin(t * 0.8 + i) * (20 + lf * 36);
    const sy = h * (0.45 - lf * 0.45);
    ctx.fillStyle = `rgba(45,25,30,${(1 - lf) * 0.36})`;
    ctx.beginPath(); ctx.arc(sx, sy, 18 + lf * 46, 0, Math.PI * 2); ctx.fill();
  }

  // Caldera glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 8, w * 0.5, h * 0.48, w * (0.34 + pulse * 0.05));
  glow.addColorStop(0, 'rgba(253,224,71,0.55)');
  glow.addColorStop(0.45, 'rgba(249,115,22,0.28)');
  glow.addColorStop(1, 'rgba(249,115,22,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);

  // Main volcano cone & ridges
  ctx.fillStyle = '#1c0f13';
  ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * 0.74);
  ctx.lineTo(w * 0.22, h * 0.58); ctx.lineTo(w * 0.38, h * 0.65);
  ctx.lineTo(w * 0.46, h * 0.42); ctx.lineTo(w * 0.54, h * 0.42);
  ctx.lineTo(w * 0.66, h * 0.66); ctx.lineTo(w * 0.84, h * 0.54);
  ctx.lineTo(w, h * 0.72); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

  // Flowing molten lava river cascading down the volcano
  ctx.strokeStyle = `rgba(251,146,60,${0.75 + pulse * 0.25})`; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.43);
  ctx.quadraticCurveTo(w * 0.48 + Math.sin(t * 2) * 3, h * 0.6, w * 0.55, h * 0.76);
  ctx.quadraticCurveTo(w * 0.59, h * 0.86, w * 0.52, h);
  ctx.stroke();
  ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.2; ctx.stroke();

  // Foreground basalt crag + cloaked explorer holding a flickering torch
  ctx.fillStyle = '#12080b';
  ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * 0.78);
  ctx.lineTo(w * 0.26, h * 0.8); ctx.lineTo(w * 0.34, h); ctx.closePath(); ctx.fill();

  const fx = w * 0.21, fy = h * 0.79;
  const cloakWave = Math.sin(t * 4.5) * 4;
  ctx.fillStyle = '#090407';
  ctx.beginPath(); ctx.moveTo(fx - 2, fy - 24); ctx.lineTo(fx - 14 - cloakWave, fy); ctx.lineTo(fx + 5, fy); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(fx, fy - 28, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(fx + 3, fy - 18); ctx.lineTo(fx + 14, fy - 28); ctx.stroke();
  const tg = ctx.createRadialGradient(fx + 14, fy - 30, 1, fx + 14, fy - 30, 20 + pulse * 5);
  tg.addColorStop(0, 'rgba(254,240,138,0.95)'); tg.addColorStop(0.45, 'rgba(249,115,22,0.45)'); tg.addColorStop(1, 'rgba(249,115,22,0)');
  ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(fx + 14, fy - 30, 24, 0, Math.PI * 2); ctx.fill();

  // Rising fire embers & sparks
  for (let i = 0; i < (lite ? 24 : 52); i++) {
    const lf = (hash01(i + 3) + t * (0.18 + hash01(i + 19) * 0.26)) % 1;
    const ex = hash01(i + 41) * w + Math.sin(t * 2.5 + i) * 28;
    const ey = h * (1.02 - lf * 1.06);
    const r = (1 - lf * 0.6) * (1.4 + hash01(i + 7) * 2.4);
    ctx.fillStyle = i % 3 === 0 ? `rgba(254,240,138,${(1 - lf) * 0.95})` : `rgba(251,146,60,${(1 - lf) * 0.88})`;
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawDeepSpace(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  fillGrad(ctx, w, h, [[0, '#030612'], [0.55, '#0b132b'], [1, '#101d3b']]);

  // Dual subtle cosmic nebulae (teal & warm amber, zero neon-purple slop)
  const neb1 = ctx.createRadialGradient(w * 0.26, h * 0.36, 10, w * 0.26, h * 0.36, w * 0.42);
  neb1.addColorStop(0, 'rgba(56,189,248,0.16)'); neb1.addColorStop(1, 'rgba(14,116,144,0)');
  ctx.fillStyle = neb1; ctx.fillRect(0, 0, w, h);
  const neb2 = ctx.createRadialGradient(w * 0.78, h * 0.7, 10, w * 0.78, h * 0.7, w * 0.35);
  neb2.addColorStop(0, 'rgba(245,158,11,0.1)'); neb2.addColorStop(1, 'rgba(245,158,11,0)');
  ctx.fillStyle = neb2; ctx.fillRect(0, 0, w, h);

  // 3-layer parallax stars
  for (let i = 0; i < (lite ? 44 : 88); i++) {
    const dp = (i % 3) + 1;
    const rawX = (hash01(i + 5) * w - t * dp * 14) % w;
    const x = rawX < 0 ? rawX + w : rawX, y = hash01(i + 59) * h;
    const tw = 0.55 + 0.45 * Math.sin(t * 2.6 + i);
    ctx.fillStyle = `rgba(241,245,249,${tw * (0.4 + dp * 0.2)})`;
    ctx.fillRect(x, y, dp * 0.85, dp * 0.85);
  }

  // Ringed gas giant
  const px = w * 0.76 + Math.sin(t * 0.2) * 10, py = h * 0.3 + Math.cos(t * 0.18) * 5, pr = Math.min(w, h) * 0.1;
  const pg = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.35, pr * 0.1, px, py, pr);
  pg.addColorStop(0, '#bae6fd'); pg.addColorStop(0.55, '#2563eb'); pg.addColorStop(1, '#172554');
  ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(224,242,254,0.58)'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.ellipse(px, py, pr * 1.85, pr * 0.4, -0.25, 0, Math.PI * 2); ctx.stroke();

  // Orbiting satellite with solar wings
  const satX = w * 0.22 + Math.cos(t * 0.55) * 28, satY = h * 0.24 + Math.sin(t * 0.55) * 10;
  ctx.save(); ctx.translate(satX, satY); ctx.rotate(0.2 + Math.sin(t * 0.4) * 0.08);
  ctx.fillStyle = '#0284c7'; ctx.fillRect(-20, -4, 14, 8); ctx.fillRect(6, -4, 14, 8);
  ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();

  // Slowly tumbling shaded asteroids
  for (let a = 0; a < (lite ? 2 : 4); a++) {
    const rawX = (hash01(a + 81) * (w + 90) - t * (28 + a * 9)) % (w + 90);
    const ax = rawX < -45 ? rawX + w + 90 : rawX;
    const ay = h * (0.2 + hash01(a + 93) * 0.64);
    const ar = 8 + (a % 3) * 4;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(t * (0.5 + a * 0.2));
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2, rad = ar * (0.78 + hash01(a * 11 + k) * 0.35);
      if (k === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(ar * 0.2, -ar * 0.15, ar * 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Animated explorer starship gliding smoothly with pulsing thruster plume
  const shipX = w * 0.42 + Math.sin(t * 0.7) * 32, shipY = h * 0.58 + Math.sin(t * 1.6) * 14;
  ctx.save(); ctx.translate(shipX, shipY); ctx.rotate(Math.cos(t * 1.6) * 0.08);
  const flameLen = 20 + Math.sin(t * 28) * 6;
  const fg = ctx.createLinearGradient(-22, 0, -22 - flameLen, 0);
  fg.addColorStop(0, 'rgba(224,242,254,0.95)'); fg.addColorStop(0.5, 'rgba(56,189,248,0.7)'); fg.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.moveTo(-18, -5); ctx.lineTo(-18 - flameLen, 0); ctx.lineTo(-18, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0284c7';
  ctx.beginPath(); ctx.moveTo(-12, -5); ctx.lineTo(-22, -16); ctx.lineTo(2, -6); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-12, 5); ctx.lineTo(-22, 16); ctx.lineTo(2, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.quadraticCurveTo(10, -10, -18, -8); ctx.lineTo(-18, 8); ctx.quadraticCurveTo(10, 10, 26, 0); ctx.fill();
  ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.ellipse(5, 0, 7, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Shooting star
  const sp = (t * 0.3) % 1;
  if (sp < 0.2) {
    const p = sp / 0.2, sx = w * (0.86 - p * 0.56), sy = h * (0.1 + p * 0.28);
    ctx.strokeStyle = `rgba(248,250,252,${1 - p})`; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 52, sy - 22); ctx.stroke();
  }
}

export function drawOceanWaves(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  fillGrad(ctx, w, h, [[0, '#0284c7'], [0.44, '#7dd3fc'], [0.64, '#fef3c7'], [1, '#075985']]);

  // Sun & warm coastal glow
  const sx = w * 0.2, sy = h * 0.22, sr = Math.min(w, h) * 0.16;
  const sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, sr);
  sg.addColorStop(0, 'rgba(255,251,235,0.98)'); sg.addColorStop(0.45, 'rgba(254,240,138,0.45)'); sg.addColorStop(1, 'rgba(254,240,138,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();

  // Coastal headland + red-and-white lighthouse with sweeping beacon beam
  const lx = w * 0.14, ly = h * 0.56;
  const beamAng = Math.sin(t * 1.1) * 0.35;
  ctx.save(); ctx.translate(lx, ly - 48); ctx.rotate(beamAng);
  const bg = ctx.createLinearGradient(0, 0, w * 0.45, 0);
  bg.addColorStop(0, 'rgba(254,240,138,0.42)'); bg.addColorStop(1, 'rgba(254,240,138,0)');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(w * 0.45, -24); ctx.lineTo(w * 0.45, 24); ctx.lineTo(0, 3); ctx.closePath(); ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#334155';
  ctx.beginPath(); ctx.moveTo(0, h * 0.62); ctx.lineTo(w * 0.24, h * 0.62); ctx.lineTo(w * 0.18, h * 0.54); ctx.lineTo(0, h * 0.55); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.moveTo(lx - 8, ly); ctx.lineTo(lx - 5, ly - 44); ctx.lineTo(lx + 5, ly - 44); ctx.lineTo(lx + 8, ly); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(lx - 7, ly - 15, 14, 7); ctx.fillRect(lx - 6, ly - 32, 12, 7);
  ctx.fillStyle = '#fde047'; ctx.fillRect(lx - 4, ly - 50, 8, 6);
  ctx.fillStyle = '#991b1b'; ctx.beginPath(); ctx.moveTo(lx - 6, ly - 50); ctx.lineTo(lx, ly - 57); ctx.lineTo(lx + 6, ly - 50); ctx.closePath(); ctx.fill();

  // Gliding seagulls
  ctx.strokeStyle = 'rgba(15,23,42,0.55)'; ctx.lineWidth = 1.6;
  for (let b = 0; b < 4; b++) {
    const bx = ((w * (0.28 + b * 0.18) + t * 22) % (w + 60)) - 30;
    const by = h * (0.16 + b * 0.055) + Math.sin(t * 3 + b) * 4, wing = Math.sin(t * 6.5 + b) * 4;
    ctx.beginPath(); ctx.moveTo(bx - 8, by + wing); ctx.quadraticCurveTo(bx - 3, by - 4, bx, by); ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by + wing); ctx.stroke();
  }

  // 3 animated sinusoidal ocean waves + wooden sailboat + leaping dolphin
  const waveColors = ['#0284c7', '#0369a1', '#075985'];
  const step = lite ? 16 : 10;
  for (let l = 0; l < 3; l++) {
    const by = h * (0.57 + l * 0.115), amp = 7 + l * 3.5, fr = 0.012 + l * 0.004;
    const spd = (1.1 + l * 0.5) * (l % 2 === 0 ? 1 : -1);

    // Sailboat with billowing sails, pennant & captain riding back wave
    if (l === 1) {
      const bx = w * 0.68 + Math.sin(t * 0.35) * 18;
      const bwY = h * 0.57 + Math.sin(bx * 0.012 + t * 1.1) * 7 - 2;
      ctx.save(); ctx.translate(bx, bwY); ctx.rotate(Math.cos(bx * 0.012 + t * 1.1) * 0.09);
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(0, -4); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(2, -41); ctx.quadraticCurveTo(24, -22, 20, -7); ctx.lineTo(2, -7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.moveTo(-2, -36); ctx.quadraticCurveTo(-18, -20, -15, -7); ctx.lineTo(-2, -7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(-10, -41 + Math.sin(t * 8) * 2); ctx.lineTo(0, -38); ctx.closePath(); ctx.fill();
      // Small captain silhouette
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-6, -11, 2.8, 0, Math.PI * 2); ctx.fill();
      // Hull
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath(); ctx.moveTo(-22, -5); ctx.lineTo(26, -5); ctx.lineTo(18, 6); ctx.lineTo(-15, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(-19, -4, 42, 2);
      ctx.restore();
    }

    // Playful leaping dolphin arcing out of the mid-wave
    if (l === 2) {
      const dp = (t * 0.38) % 1;
      if (dp < 0.55) {
        const u = dp / 0.55;
        const dx = w * (0.34 + u * 0.16);
        const dy = h * 0.72 - Math.sin(u * Math.PI) * (h * 0.16);
        const ang = Math.atan2(-Math.cos(u * Math.PI) * 0.6, 0.5);
        ctx.save(); ctx.translate(dx, dy); ctx.rotate(ang);
        ctx.fillStyle = '#334155';
        ctx.beginPath(); ctx.ellipse(0, 0, 18, 6.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-2, -5); ctx.lineTo(-8, -12); ctx.lineTo(4, -5); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-24, -6); ctx.lineTo(-22, 0); ctx.lineTo(-24, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.ellipse(2, 2.5, 11, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    ctx.fillStyle = waveColors[l];
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w + step; x += step) ctx.lineTo(x, by + Math.sin(x * fr + t * spd + l) * amp);
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

    ctx.strokeStyle = 'rgba(224,242,254,0.48)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const y = by + Math.sin(x * fr + t * spd + l) * amp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

export function drawDesertCaravan(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  fillGrad(ctx, w, h, [[0, '#fef3c7'], [0.46, '#fde68a'], [0.76, '#f59e0b'], [1, '#92400e']]);

  // Low desert sun
  const sx = w * 0.74, sy = h * 0.28, sr = Math.min(w, h) * 0.24;
  const sg = ctx.createRadialGradient(sx, sy, 8, sx, sy, sr);
  sg.addColorStop(0, 'rgba(255,251,235,0.96)'); sg.addColorStop(0.4, 'rgba(253,224,71,0.34)'); sg.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();

  // Distant pyramids / mesas
  ctx.fillStyle = 'rgba(180,83,9,0.42)';
  ctx.beginPath(); ctx.moveTo(w * 0.14, h * 0.62); ctx.lineTo(w * 0.24, h * 0.44); ctx.lineTo(w * 0.34, h * 0.62); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w * 0.28, h * 0.62); ctx.lineTo(w * 0.35, h * 0.5); ctx.lineTo(w * 0.42, h * 0.62); ctx.closePath(); ctx.fill();

  // Back dune
  ctx.fillStyle = '#eab308';
  ctx.beginPath(); ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) ctx.lineTo(x, h * 0.62 + Math.sin((x / w) * Math.PI * 2 + 0.3) * (h * 0.065));
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

  // Animated camel caravan trekking along the mid-dune ridge
  const baseFrac = (t * 0.032) % 1.25 - 0.15;
  for (let c = 0; c < 3; c++) {
    const cx = (baseFrac - c * 0.075) * w;
    if (cx < -30 || cx > w + 30) continue;
    const cy = h * 0.72 + Math.sin((cx / w) * Math.PI * 2 + 1.5) * (h * 0.07) - 3;
    const step = Math.sin(t * 5.2 + c * 1.4);
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#451a03';
    // Body & hump
    ctx.beginPath(); ctx.ellipse(0, -10, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -15, 5.5, 0, Math.PI * 2); ctx.fill();
    // Neck & head
    ctx.strokeStyle = '#451a03'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(9, -11); ctx.quadraticCurveTo(15, -18, 16, -21); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(18, -21, 3.5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    // Robed rider silhouette
    ctx.beginPath(); ctx.arc(0, -24, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-4, -14); ctx.lineTo(0, -22); ctx.lineTo(4, -14); ctx.closePath(); ctx.fill();
    // Walking legs
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -6); ctx.lineTo(-7 + step * 3.5, 3);
    ctx.moveTo(-3, -6); ctx.lineTo(-3 - step * 3.5, 3);
    ctx.moveTo(5, -6); ctx.lineTo(5 + step * 3.5, 3);
    ctx.moveTo(9, -6); ctx.lineTo(9 - step * 3.5, 3);
    ctx.stroke();
    ctx.restore();
  }

  // Mid & foreground dunes
  ctx.fillStyle = '#d97706';
  ctx.beginPath(); ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) ctx.lineTo(x, h * 0.72 + Math.sin((x / w) * Math.PI * 2 + 1.5) * (h * 0.07));
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

  ctx.fillStyle = '#b45309';
  ctx.beginPath(); ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) ctx.lineTo(x, h * 0.85 + Math.sin((x / w) * Math.PI * 2 + 2.8) * (h * 0.055));
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

  // Foreground oasis pool + swaying palm trees
  const ox = w * 0.82, oy = h * 0.88;
  ctx.fillStyle = '#0284c7';
  ctx.beginPath(); ctx.ellipse(ox - 12, oy + 6, 44, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(224,242,254,0.55)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(ox - 30, oy + 5); ctx.lineTo(ox - 4 + Math.sin(t * 2) * 3, oy + 5); ctx.stroke();

  for (let p = 0; p < 2; p++) {
    const px = ox + 22 + p * 20, py = oy + 2, sway = Math.sin(t * 1.8 + p) * 5;
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px - 6, py - 24, px - 10 + sway, py - 46 + p * 8); ctx.stroke();
    const tx = px - 10 + sway, ty = py - 46 + p * 8;
    ctx.strokeStyle = '#15803d'; ctx.lineWidth = 2.6;
    for (let f = 0; f < 5; f++) {
      const fa = -Math.PI * 0.9 + f * 0.52;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + Math.cos(fa) * 14, ty + Math.sin(fa) * 8 - 4, tx + Math.cos(fa) * 24, ty + Math.sin(fa) * 14 + 6); ctx.stroke();
    }
  }

  // Wind-swept sand grains
  ctx.fillStyle = 'rgba(255,251,235,0.52)';
  for (let i = 0; i < (lite ? 18 : 38); i++) {
    ctx.fillRect((hash01(i + 11) * w + t * (48 + (i % 4) * 14)) % w, h * (0.55 + hash01(i + 23) * 0.42) + Math.sin(t * 3 + i) * 4, 3.8, 1.2);
  }
}
