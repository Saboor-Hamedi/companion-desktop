/**
 * @file src/utils/companionSceneRenderB.ts
 * Illustrated procedural 2D Canvas renderers for the next 6 living game
 * environments: Lantern Night, Alpine Snowfall, Botanical Glade, Night Rain
 * Street, Telemetry Lab, and Tournament Felt — featuring ornate landmarks,
 * cozy cabins, wildlife, passing trams, pedestrians, flasks, DNA, cards & chess.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { fillGrad, hash01 } from './companionSceneRenderA.ts';

export function drawLanternTwilight(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  fillGrad(ctx, w, h, [[0, '#050a1a'], [0.58, '#132043'], [1, '#263861']]);

  // Twinkling stars
  for (let i = 0; i < (lite ? 26 : 52); i++) {
    ctx.fillStyle = `rgba(254,243,199,${0.32 + 0.68 * Math.abs(Math.sin(t * 1.8 + i * 1.3))})`;
    ctx.beginPath(); ctx.arc(hash01(i + 4) * w, hash01(i + 37) * h * 0.65, i % 4 === 0 ? 1.8 : 1, 0, Math.PI * 2); ctx.fill();
  }

  // Glowing crescent moon
  const mx = w * 0.82, my = h * 0.2;
  const mh = ctx.createRadialGradient(mx, my, 8, mx, my, 52);
  mh.addColorStop(0, 'rgba(253,230,138,0.38)'); mh.addColorStop(1, 'rgba(253,230,138,0)');
  ctx.fillStyle = mh; ctx.beginPath(); ctx.arc(mx, my, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(mx, my, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0d1730'; ctx.beginPath(); ctx.arc(mx + 8, my - 4, 18, 0, Math.PI * 2); ctx.fill();

  // Rising warm paper sky-lanterns in distance
  for (let s = 0; s < (lite ? 3 : 6); s++) {
    const lf = (hash01(s + 17) + t * 0.06) % 1;
    const lx = w * (0.14 + hash01(s + 29) * 0.72) + Math.sin(t * 1.2 + s) * 14;
    const ly = h * (0.86 - lf * 0.72);
    ctx.fillStyle = `rgba(251,191,36,${(1 - lf) * 0.8})`;
    ctx.beginPath(); ctx.roundRect(lx - 3.5, ly - 5, 7, 9, 2); ctx.fill();
  }

  // Ornate architectural skyline (domes, minarets, lit arched windows)
  ctx.fillStyle = '#0a1024';
  ctx.fillRect(0, h * 0.78, w, h * 0.22);
  // Central & flanking domes
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.78, w * 0.095, Math.PI, 0);
  ctx.arc(w * 0.34, h * 0.78, w * 0.05, Math.PI, 0);
  ctx.arc(w * 0.66, h * 0.78, w * 0.05, Math.PI, 0);
  ctx.fill();
  // Slender minarets
  for (const mf of [0.22, 0.78]) {
    ctx.fillRect(w * mf - 5, h * 0.52, 10, h * 0.28);
    ctx.beginPath(); ctx.moveTo(w * mf - 6, h * 0.52); ctx.lineTo(w * mf, h * 0.45); ctx.lineTo(w * mf + 6, h * 0.52); ctx.closePath(); ctx.fill();
  }
  // Warm glowing arched windows
  ctx.fillStyle = 'rgba(251,191,36,0.72)';
  for (let win = 0; win < 7; win++) {
    const wx = w * (0.31 + win * 0.062), wy = h * 0.85;
    ctx.beginPath(); ctx.arc(wx, wy, 4.5, Math.PI, 0); ctx.lineTo(wx + 4.5, wy + 10); ctx.lineTo(wx - 4.5, wy + 10); ctx.closePath(); ctx.fill();
  }

  // Rooftop cat silhouette watching the lanterns with swishing tail
  const cx = w * 0.12, cy = h * 0.78;
  ctx.fillStyle = '#050814';
  ctx.beginPath(); ctx.ellipse(cx, cy - 6, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 5, cy - 13, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + 2, cy - 16); ctx.lineTo(cx + 3, cy - 21); ctx.lineTo(cx + 6, cy - 17); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + 6, cy - 16); ctx.lineTo(cx + 8, cy - 21); ctx.lineTo(cx + 9, cy - 16); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#050814'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 6, cy - 5); ctx.quadraticCurveTo(cx - 14, cy - 12 + Math.sin(t * 2.4) * 5, cx - 12, cy - 20); ctx.stroke();

  // Ornate swaying hanging lanterns with warm flickering candle halos
  [0.15, 0.35, 0.65, 0.85].forEach((lxF, idx) => {
    const len = h * (0.17 + (idx % 2) * 0.09), ang = Math.sin(t * 1.4 + idx * 1.2) * 0.075;
    const ax = w * lxF, bx = ax + Math.sin(ang) * len, by = Math.cos(ang) * len;
    ctx.strokeStyle = 'rgba(253,230,138,0.45)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(ax, 0); ctx.lineTo(bx, by); ctx.stroke();
    const flicker = 0.88 + Math.sin(t * 9 + idx * 3) * 0.12;
    const halo = ctx.createRadialGradient(bx, by + 12, 2, bx, by + 12, 46 * flicker);
    halo.addColorStop(0, 'rgba(251,191,36,0.58)'); halo.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(bx, by + 12, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b45309';
    ctx.beginPath(); ctx.moveTo(bx - 8, by + 2); ctx.lineTo(bx, by - 6); ctx.lineTo(bx + 8, by + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.roundRect(bx - 8, by + 2, 16, 22, 4); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(bx - 3.5, by + 6, 7, 13);
  });
}

export function drawSnowfallPine(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  fillGrad(ctx, w, h, [[0, '#94a3b8'], [0.45, '#cbd5e1'], [0.8, '#e2e8f0'], [1, '#f8fafc']]);

  // Faceted Alpine peaks (lit & shaded faces)
  const peaks: Array<[number, number, number]> = [[0.2, 0.34, 0.24], [0.56, 0.28, 0.28], [0.86, 0.4, 0.22]];
  for (const [pxF, pyF, halfF] of peaks) {
    const px = w * pxF, py = h * pyF, hw = w * halfF;
    ctx.fillStyle = '#64748b';
    ctx.beginPath(); ctx.moveTo(px - hw, h * 0.82); ctx.lineTo(px, py); ctx.lineTo(px, h * 0.82); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + hw, h * 0.82); ctx.lineTo(px, h * 0.82); ctx.closePath(); ctx.fill();
    // Crisp snow cap
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - hw * 0.32, py + (h * 0.82 - py) * 0.32);
    ctx.lineTo(px - hw * 0.1, py + (h * 0.82 - py) * 0.26); ctx.lineTo(px + hw * 0.32, py + (h * 0.82 - py) * 0.32); ctx.closePath(); ctx.fill();
  }

  // Rolling snow hill
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath(); ctx.moveTo(0, h * 0.78); ctx.quadraticCurveTo(w * 0.5, h * 0.7, w, h * 0.8); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

  // Cozy timber cabin with curling chimney smoke & glowing warm windows
  const cx = w * 0.68, cy = h * 0.81;
  for (let s = 0; s < (lite ? 3 : 6); s++) {
    const lf = (hash01(s + 12) + t * 0.16) % 1;
    ctx.fillStyle = `rgba(255,255,255,${(1 - lf) * 0.55})`;
    ctx.beginPath(); ctx.arc(cx + 18 + Math.sin(t * 1.4 + s) * 8 + lf * 16, cy - 42 - lf * 46, 4 + lf * 10, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#475569'; ctx.fillRect(cx + 14, cy - 40, 7, 16);
  ctx.fillStyle = '#78350f'; ctx.fillRect(cx - 26, cy - 26, 52, 28);
  ctx.fillStyle = '#451a03';
  ctx.beginPath(); ctx.moveTo(cx - 32, cy - 24); ctx.lineTo(cx, cy - 46); ctx.lineTo(cx + 32, cy - 24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.moveTo(cx - 32, cy - 24); ctx.lineTo(cx, cy - 46); ctx.lineTo(cx + 32, cy - 24); ctx.lineTo(cx + 26, cy - 22); ctx.lineTo(cx, cy - 40); ctx.lineTo(cx - 26, cy - 22); ctx.closePath(); ctx.fill();
  // Warm window glow
  const wg = ctx.createRadialGradient(cx - 10, cy - 12, 2, cx - 10, cy - 12, 28);
  wg.addColorStop(0, 'rgba(253,224,71,0.55)'); wg.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(cx - 10, cy - 12, 28, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fde047'; ctx.fillRect(cx - 16, cy - 18, 12, 10); ctx.fillRect(cx + 6, cy - 18, 12, 10);

  // Layered snow-dusted pine trees
  const trees = lite ? 8 : 13;
  for (let i = 0; i < trees; i++) {
    const tx = (i / trees) * w + 16;
    if (Math.abs(tx - cx) < 42) continue;
    const th = 36 + (i % 3) * 14, baseY = h * 0.87;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.moveTo(tx, baseY - th); ctx.lineTo(tx - 16, baseY); ctx.lineTo(tx + 16, baseY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(tx, baseY - th); ctx.lineTo(tx - 7, baseY - th * 0.58); ctx.lineTo(tx + 7, baseY - th * 0.58); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, h * 0.86, w, h * 0.14);

  // Bundled winter walker with warm lantern
  const wx = ((t * 22) % (w + 60)) - 30, wy = h * 0.88;
  const st = Math.sin(t * 6.5);
  ctx.save(); ctx.translate(wx, wy);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(-2 - st * 4, 2); ctx.moveTo(2, -6); ctx.lineTo(2 + st * 4, 2); ctx.stroke();
  ctx.fillStyle = '#be123c'; ctx.beginPath(); ctx.roundRect(-5, -20, 10, 14, 3); ctx.fill();
  ctx.fillStyle = '#fed7aa'; ctx.beginPath(); ctx.arc(0, -24, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(0, -26, 4.5, Math.PI, 0); ctx.fill();
  const lg = ctx.createRadialGradient(10, -12, 1, 10, -12, 16);
  lg.addColorStop(0, 'rgba(253,224,71,0.9)'); lg.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(10, -12, 16, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Multi-depth falling snowflakes
  for (let i = 0; i < (lite ? 32 : 68); i++) {
    const ly = (i % 3) + 1;
    const fy = (hash01(i + 9) * h + t * (22 + ly * 14)) % h;
    const fx = (hash01(i + 67) * w + Math.sin(t * 1.4 + i) * 18 + w) % w;
    ctx.fillStyle = ly === 3 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.62)';
    ctx.beginPath(); ctx.arc(fx, fy, ly * 1.15, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawForestFireflies(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  fillGrad(ctx, w, h, [[0, '#022c22'], [0.55, '#064e3b'], [1, '#065f46']]);

  // Volumetric canopy sunbeams
  ctx.fillStyle = 'rgba(217,249,157,0.065)';
  for (let r = 0; r < 4; r++) {
    const rx = w * (0.14 + r * 0.24) + Math.sin(t * 0.4 + r) * 12;
    ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + 56, 0); ctx.lineTo(rx - 44, h); ctx.lineTo(rx - 102, h); ctx.closePath(); ctx.fill();
  }

  // Background & mid woodland tree trunks
  ctx.fillStyle = 'rgba(2,44,34,0.62)';
  for (let i = 0; i < 7; i++) ctx.fillRect(w * (0.04 + i * 0.155), 0, 14 + (i % 3) * 9, h);

  // Forest stream & arched wooden footbridge
  const sy = h * 0.85;
  ctx.fillStyle = '#0369a1';
  ctx.fillRect(0, sy, w, h - sy);
  ctx.strokeStyle = 'rgba(186,230,253,0.4)'; ctx.lineWidth = 1.4;
  for (let r = 0; r < 6; r++) {
    const rx = ((r * 130 + t * 28) % (w + 60)) - 30;
    ctx.beginPath(); ctx.moveTo(rx, sy + 8 + (r % 3) * 10); ctx.lineTo(rx + 28, sy + 8 + (r % 3) * 10); ctx.stroke();
  }

  // Mossy banks
  ctx.fillStyle = '#022c22';
  ctx.beginPath(); ctx.moveTo(0, h * 0.78); ctx.quadraticCurveTo(w * 0.25, h * 0.74, w * 0.42, h * 0.86); ctx.lineTo(0, h * 0.9); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w, h * 0.78); ctx.quadraticCurveTo(w * 0.76, h * 0.74, w * 0.58, h * 0.86); ctx.lineTo(w, h * 0.9); ctx.closePath(); ctx.fill();

  // Arched wooden bridge
  ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(w * 0.34, h * 0.85); ctx.quadraticCurveTo(w * 0.5, h * 0.72, w * 0.66, h * 0.85); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(w * 0.35, h * 0.78); ctx.quadraticCurveTo(w * 0.5, h * 0.65, w * 0.65, h * 0.78); ctx.stroke();

  // Gentle woodland deer silhouette in clearing
  const dx = w * 0.22, dy = h * 0.77;
  const headNod = Math.sin(t * 1.1) * 2.5;
  ctx.fillStyle = '#052e16';
  ctx.beginPath(); ctx.ellipse(dx, dy - 16, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(dx - 9, dy - 12, 2.5, 14); ctx.fillRect(dx + 6, dy - 12, 2.5, 14);
  ctx.beginPath(); ctx.moveTo(dx + 8, dy - 18); ctx.lineTo(dx + 14, dy - 29 + headNod); ctx.lineTo(dx + 19, dy - 26 + headNod); ctx.lineTo(dx + 12, dy - 16); ctx.closePath(); ctx.fill();
  // Antlers
  ctx.strokeStyle = '#052e16'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(dx + 13, dy - 30 + headNod); ctx.lineTo(dx + 10, dy - 38 + headNod);
  ctx.moveTo(dx + 15, dy - 30 + headNod); ctx.lineTo(dx + 18, dy - 37 + headNod); ctx.stroke();

  // Red-capped woodland mushrooms
  for (const [mxF, sc] of [[0.78, 1], [0.83, 0.72]] as const) {
    const mx = w * mxF, my = h * 0.82;
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(mx - 2.5 * sc, my - 9 * sc, 5 * sc, 10 * sc);
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(mx, my - 9 * sc, 9 * sc, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(mx - 3 * sc, my - 13 * sc, 1.5 * sc, 0, Math.PI * 2); ctx.arc(mx + 3 * sc, my - 12 * sc, 1.3 * sc, 0, Math.PI * 2); ctx.fill();
  }

  // Glowing drifting fireflies
  for (let i = 0; i < (lite ? 16 : 32); i++) {
    const x = hash01(i + 2) * w + Math.sin(t * (0.7 + (i % 3) * 0.2) + i) * 30;
    const y = h * (0.18 + hash01(i + 21) * 0.62) + Math.cos(t * (0.9 + (i % 2) * 0.3) + i * 1.4) * 18;
    const ga = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + i));
    const fg = ctx.createRadialGradient(x, y, 0.5, x, y, 13);
    fg.addColorStop(0, `rgba(217,249,157,${ga})`); fg.addColorStop(1, 'rgba(217,249,157,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawRainyCity(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  fillGrad(ctx, w, h, [[0, '#050811'], [0.68, '#0f172a'], [1, '#090e1c']]);

  // Skyline buildings with lit windows & rooftop water towers
  const bc = 11, bw = w / bc;
  for (let i = 0; i < bc; i++) {
    const bh = h * (0.3 + hash01(i + 15) * 0.42), bx = i * bw, by = h * 0.82 - bh;
    ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#1e293b'; ctx.fillRect(bx + 2, by, bw - 4, bh);
    if (i % 4 === 1) {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(bx + bw * 0.35, by - 12, 12, 12);
    }
    const rows = Math.floor(bh / 19);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 3; c++) {
        if (hash01(i * 31 + r * 7 + c) > 0.56) {
          ctx.fillStyle = (i + r) % 4 === 0 ? 'rgba(56,189,248,0.48)' : 'rgba(253,224,71,0.42)';
          ctx.fillRect(bx + 8 + c * ((bw - 18) / 3), by + 8 + r * 17, 6, 8);
        }
      }
    }
  }

  // Elevated viaduct + passing illuminated commuter train
  const vy = h * 0.65;
  ctx.fillStyle = '#090d18'; ctx.fillRect(0, vy, w, 9);
  for (let p = 0; p < 6; p++) ctx.fillRect(w * (0.08 + p * 0.17), vy + 9, 8, h * 0.18);
  const trainX = ((t * 95) % (w + 260)) - 220;
  ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.roundRect(trainX, vy - 18, 190, 17, 4); ctx.fill();
  ctx.fillStyle = '#fef08a';
  for (let tw = 0; tw < 8; tw++) ctx.fillRect(trainX + 10 + tw * 22, vy - 14, 15, 7);

  // Wet street & glowing reflections
  ctx.fillStyle = '#050811'; ctx.fillRect(0, h * 0.82, w, h * 0.18);
  for (let i = 0; i < 9; i++) {
    const sh = 0.14 + 0.08 * Math.sin(t * 4 + i);
    ctx.fillStyle = i % 2 === 0 ? `rgba(56,189,248,${sh})` : `rgba(253,224,71,${sh})`;
    ctx.fillRect(w * (0.06 + i * 0.11), h * 0.84, 18, h * 0.13);
  }

  // Warm streetlamp + pedestrian walking with umbrella
  const lx = w * 0.76, ly = h * 0.83;
  ctx.fillStyle = '#334155'; ctx.fillRect(lx, ly - 76, 3.5, 76); ctx.fillRect(lx - 14, ly - 76, 16, 3);
  const lampCone = ctx.createRadialGradient(lx - 12, ly - 70, 2, lx - 12, ly - 24, 64);
  lampCone.addColorStop(0, 'rgba(254,240,138,0.45)'); lampCone.addColorStop(1, 'rgba(254,240,138,0)');
  ctx.fillStyle = lampCone; ctx.beginPath(); ctx.arc(lx - 12, ly - 32, 64, 0, Math.PI * 2); ctx.fill();

  const px = ((w * 0.25 + t * 28) % (w + 60)) - 30, py = h * 0.86;
  const st = Math.sin(t * 6.5);
  ctx.save(); ctx.translate(px, py);
  ctx.fillStyle = '#0f172a'; ctx.fillRect(-4, -22, 8, 14);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(-2 - st * 4, 2); ctx.moveTo(2, -8); ctx.lineTo(2 + st * 4, 2); ctx.stroke();
  ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(2, -28, 15, Math.PI, 0); ctx.fill();
  ctx.restore();

  // Slanted raindrops & puddle splash ripples
  ctx.strokeStyle = 'rgba(186,230,253,0.42)'; ctx.lineWidth = 1.1; ctx.beginPath();
  for (let i = 0; i < (lite ? 36 : 76); i++) {
    const ry = (hash01(i + 8) * h + t * (280 + (i % 4) * 65)) % h;
    const rx = (hash01(i + 44) * (w + 80) - ry * 0.16 + w) % w;
    ctx.moveTo(rx, ry); ctx.lineTo(rx - 3.5, ry + 14);
  }
  ctx.stroke();
  for (let p = 0; p < (lite ? 4 : 8); p++) {
    const rp = (hash01(p + 3) + t * 1.4) % 1;
    ctx.strokeStyle = `rgba(186,230,253,${(1 - rp) * 0.5})`;
    ctx.beginPath(); ctx.ellipse(hash01(p + 19) * w, h * (0.86 + hash01(p + 27) * 0.1), 2 + rp * 12, 1 + rp * 3, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawScienceGrid(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, w, h);

  // Fine & major engineering grid
  ctx.strokeStyle = 'rgba(148,163,184,0.18)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = 0; x < w; x += 28) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = 0; y < h; y += 28) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();

  // Dual-channel live oscilloscope + scanning sweep cursor
  ctx.strokeStyle = 'rgba(15,118,110,0.6)'; ctx.lineWidth = 2.2; ctx.beginPath();
  for (let x = 0; x <= w; x += 6) {
    const y = h * 0.62 + Math.sin(x * 0.018 - t * 2.4) * (h * 0.1);
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(217,119,6,0.46)'; ctx.lineWidth = 1.6; ctx.beginPath();
  for (let x = 0; x <= w; x += 8) {
    const y = h * 0.62 + Math.cos(x * 0.014 + t * 1.6) * (h * 0.07);
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const sweepX = (t * 90) % w;
  ctx.strokeStyle = 'rgba(15,118,110,0.28)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(sweepX, 0); ctx.lineTo(sweepX, h); ctx.stroke();

  // Animated glass Erlenmeyer flask with bubbling teal reagent (left)
  const fx = w * 0.16, fy = h * 0.78;
  ctx.fillStyle = 'rgba(15,118,110,0.22)';
  ctx.beginPath(); ctx.moveTo(fx - 26, fy); ctx.lineTo(fx - 15, fy - 24); ctx.lineTo(fx + 15, fy - 24); ctx.lineTo(fx + 26, fy); ctx.closePath(); ctx.fill();
  for (let b = 0; b < (lite ? 3 : 6); b++) {
    const bf = (hash01(b + 5) + t * 0.6) % 1;
    ctx.fillStyle = `rgba(15,118,110,${(1 - bf) * 0.7})`;
    ctx.beginPath(); ctx.arc(fx - 8 + hash01(b + 17) * 16, fy - 4 - bf * 22, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(fx - 7, fy - 58); ctx.lineTo(fx - 7, fy - 38); ctx.lineTo(fx - 28, fy); ctx.lineTo(fx + 28, fy); ctx.lineTo(fx + 7, fy - 38); ctx.lineTo(fx + 7, fy - 58); ctx.stroke();

  // Rotating 3D-projected DNA double helix (center-top)
  const hx0 = w * 0.44, hy0 = h * 0.24;
  for (let i = 0; i < (lite ? 8 : 14); i++) {
    const x = hx0 + i * 13;
    const ph = t * 2.2 + i * 0.5;
    const y1 = hy0 + Math.sin(ph) * 22, y2 = hy0 - Math.sin(ph) * 22;
    ctx.strokeStyle = 'rgba(100,116,139,0.35)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke();
    ctx.fillStyle = '#0f766e'; ctx.beginPath(); ctx.arc(x, y1, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(x, y2, 3, 0, Math.PI * 2); ctx.fill();
  }

  // Bohr atom orbital rings (right)
  const ox = w * 0.82, oy = h * 0.3, or = Math.min(w, h) * 0.14;
  ctx.strokeStyle = 'rgba(15,118,110,0.34)'; ctx.lineWidth = 1.4;
  for (let r = 0; r < 3; r++) {
    ctx.save(); ctx.translate(ox, oy); ctx.rotate((r * Math.PI) / 3 + t * 0.25);
    ctx.beginPath(); ctx.ellipse(0, 0, or, or * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#0f766e'; ctx.beginPath();
    ctx.arc(Math.cos(t * 2.2 + r * 2) * or, Math.sin(t * 2.2 + r * 2) * or * 0.36, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(ox, oy, 4.5, 0, Math.PI * 2); ctx.fill();
}

export function drawTabletopFelt(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, lite: boolean) {
  const lampX = w * 0.5 + Math.sin(t * 0.5) * 16, lampY = h * 0.44;
  const felt = ctx.createRadialGradient(lampX, lampY, 16, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
  felt.addColorStop(0, '#1b7a4c'); felt.addColorStop(0.55, '#0f5132'); felt.addColorStop(1, '#072a1a');
  ctx.fillStyle = felt; ctx.fillRect(0, 0, w, h);

  // Mahogany rail + inlaid brass corner trim
  const rail = Math.max(14, Math.min(w, h) * 0.048);
  ctx.strokeStyle = '#3e2723'; ctx.lineWidth = rail * 2; ctx.strokeRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(245,158,11,0.45)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(rail + 8, rail + 8, w - (rail + 8) * 2, h - (rail + 8) * 2);

  // Fanned crisp playing cards with soft shadows (center-left)
  const cards = [
    { ang: -0.22, rank: 'A', suit: '♠', col: '#0f172a' },
    { ang: 0, rank: 'K', suit: '♥', col: '#dc2626' },
    { ang: 0.22, rank: 'Q', suit: '♦', col: '#dc2626' },
  ];
  cards.forEach((c, idx) => {
    ctx.save();
    ctx.translate(w * 0.36 + idx * 10, h * 0.56 + Math.sin(t * 1.4 + idx) * 1.5);
    ctx.rotate(c.ang);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.roundRect(-20, -30, 44, 62, 5); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(-22, -32, 44, 62, 5); ctx.fill();
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = c.col; ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(c.rank, -16, -16); ctx.font = '16px system-ui, sans-serif'; ctx.fillText(c.suit, -6, 6);
    ctx.restore();
  });

  // Stacked game tokens (right)
  const chipCols = ['#dc2626', '#f59e0b', '#0284c7'];
  for (let s = 0; s < 3; s++) {
    const cx = w * 0.68 + s * 22, cy = h * 0.62 + (s % 2) * 12;
    for (let k = 0; k < 4 - (s % 2); k++) {
      ctx.fillStyle = chipCols[s];
      ctx.beginPath(); ctx.ellipse(cx, cy - k * 4.5, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }

  // Carved wooden chess rook & pawn silhouettes near upper-right
  const rx = w * 0.72, ry = h * 0.36;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(rx + 3, ry + 14, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d97706';
  ctx.fillRect(rx - 10, ry + 8, 20, 6); ctx.fillRect(rx - 7, ry - 12, 14, 20);
  ctx.fillRect(rx - 10, ry - 18, 5, 6); ctx.fillRect(rx - 2.5, ry - 18, 5, 6); ctx.fillRect(rx + 5, ry - 18, 5, 6);

  // Subtle floating dust motes in warm overhead lamp beam
  for (let i = 0; i < (lite ? 12 : 26); i++) {
    const mx = w * (0.2 + hash01(i + 5) * 0.6) + Math.sin(t * 0.6 + i) * 16;
    const my = h * (0.2 + hash01(i + 31) * 0.6) + Math.cos(t * 0.45 + i) * 12;
    ctx.fillStyle = `rgba(254,243,199,${0.14 + 0.18 * Math.abs(Math.sin(t + i))})`;
    ctx.beginPath(); ctx.arc(mx, my, 1.6, 0, Math.PI * 2); ctx.fill();
  }
}
