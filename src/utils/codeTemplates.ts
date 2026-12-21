/**
 * @file src/utils/codeTemplates.ts
 * Starter HTML/CSS/JS templates and default constants for Companion Code Studio.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type { StudioProjectFiles } from '../types/index.ts';

export type StudioFileKey = keyof StudioProjectFiles;

/** Default free playable preview duration (in seconds) for paid interactive products. */
export const DEFAULT_FREE_PREVIEW_SECONDS = 20;

/** Blank 3-file project state used when initializing a fresh Code Studio session. */
export const EMPTY_STUDIO_FILES: StudioProjectFiles = {
  html: '',
  css: '',
  js: '',
};

/** Built-in starter projects for quick game and interactive website prototyping. */
export const STARTER_TEMPLATES: Record<
  'game' | 'website',
  { label: string; files: StudioProjectFiles }
> = {
  game: {
    label: 'Arcade Canvas Starter',
    files: {
      html: `<div class="game-shell">
  <div class="hud">
    <span>Score: <strong id="score">0</strong></span>
    <span>Lives: <strong id="lives">3</strong></span>
    <button id="restartBtn" type="button">Restart</button>
  </div>
  <div class="stage">
    <canvas id="game" width="640" height="360" tabindex="0"></canvas>
    <div id="overlay" class="overlay hidden">
      <h2 id="overlayTitle">Game Over</h2>
      <p id="overlaySub">Press Space or click Play Again</p>
      <button id="playAgainBtn" type="button">Play Again</button>
    </div>
  </div>
  <p class="hint">Move with Arrow / A-D keys or drag/touch to catch the orbs.</p>
</div>`,
      css: `* { box-sizing: border-box; }
html, body {
  margin: 0;
  width: 100%;
  height: 100%;
  background: #0b1020;
  color: #f8fafc;
  font-family: system-ui, -apple-system, sans-serif;
  display: grid;
  place-items: center;
  overflow: hidden;
}
.game-shell {
  width: min(94vw, 680px);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hud {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.hud button, .overlay button {
  background: #38bdf8;
  color: #082f49;
  border: none;
  border-radius: 6px;
  padding: 6px 14px;
  font-weight: 700;
  cursor: pointer;
}
.stage {
  position: relative;
  width: 100%;
}
canvas {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 8px;
  background: radial-gradient(circle at top, #172554, #090d1a);
  border: 1px solid rgba(148, 163, 184, 0.25);
  touch-action: none;
  outline: none;
}
.overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(9, 13, 26, 0.78);
  border-radius: 8px;
}
.overlay.hidden { display: none; }
.overlay h2 { margin: 0; font-size: 24px; }
.overlay p { margin: 0 0 6px; font-size: 13px; color: #cbd5e1; }
.hint {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
  text-align: center;
}`,
      js: `const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const restartBtn = document.getElementById('restartBtn');
const overlayEl = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlaySub = document.getElementById('overlaySub');
const playAgainBtn = document.getElementById('playAgainBtn');

const LOGICAL_W = 640;
const LOGICAL_H = 360;
const state = {
  mode: 'playing',
  score: 0,
  lives: 3,
  player: { x: LOGICAL_W / 2, y: LOGICAL_H - 28, w: 92, h: 12, speed: 420 },
  orb: { x: 180, y: 20, r: 10, vy: 170 },
  particles: [],
  keys: { left: false, right: false },
  lastTime: performance.now(),
};

function spawnOrb() {
  state.orb.x = 28 + Math.random() * (LOGICAL_W - 56);
  state.orb.y = -14;
  state.orb.vy = Math.min(440, 170 + state.score * 12);
}

function spawnBurst(x, y, color) {
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
    const speed = 70 + Math.random() * 140;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.45,
      color,
    });
  }
}

function syncHud() {
  scoreEl.textContent = String(state.score);
  livesEl.textContent = String(state.lives);
}

function resetGame() {
  state.mode = 'playing';
  state.score = 0;
  state.lives = 3;
  state.particles = [];
  state.player.x = LOGICAL_W / 2;
  overlayEl.classList.add('hidden');
  syncHud();
  spawnOrb();
  state.lastTime = performance.now();
  canvas.focus();
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === ' ') {
    e.preventDefault();
  }
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.keys.right = true;
  if (e.key === ' ' && state.mode === 'gameover') resetGame();
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.keys.right = false;
});
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  if (rect.width > 0) {
    state.player.x = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
  }
});
restartBtn.addEventListener('click', resetGame);
playAgainBtn.addEventListener('click', resetGame);

function update(dt) {
  if (state.mode !== 'playing') return;
  const { player, orb, keys } = state;
  if (keys.left) player.x -= player.speed * dt;
  if (keys.right) player.x += player.speed * dt;
  player.x = Math.max(player.w / 2, Math.min(LOGICAL_W - player.w / 2, player.x));

  orb.y += orb.vy * dt;
  const hitY = orb.y + orb.r >= player.y && orb.y - orb.r <= player.y + player.h;
  const hitX = Math.abs(orb.x - player.x) <= player.w / 2 + orb.r;
  if (hitY && hitX) {
    state.score += 1;
    spawnBurst(orb.x, player.y, '#38bdf8');
    syncHud();
    spawnOrb();
  } else if (orb.y - orb.r > LOGICAL_H) {
    state.lives -= 1;
    spawnBurst(orb.x, LOGICAL_H - 8, '#f87171');
    syncHud();
    if (state.lives <= 0) {
      state.mode = 'gameover';
      overlayTitle.textContent = 'Game Over';
      overlaySub.textContent = 'Final Score: ' + state.score + ' — Press Space or click Play Again';
      overlayEl.classList.remove('hidden');
    } else {
      spawnOrb();
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}

function render() {
  ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
  const { player, orb } = state;

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(player.x - player.w / 2, player.y, player.w, player.h);

  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / 0.45);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}

function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - state.lastTime) / 1000));
  state.lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

resetGame();
requestAnimationFrame(loop);`,
    },
  },
  website: {
    label: 'Interactive Website Starter',
    files: {
      html: `<main class="page">
  <span class="badge">Interactive Demo</span>
  <h1>Build &amp; Ship Interactive Websites</h1>
  <p>Edit HTML, CSS, and JavaScript in separate tabs, then hit <strong>Preview Live Play</strong>.</p>
  <button id="actionBtn" type="button">Clicks: 0</button>
</main>`,
      css: `* { box-sizing: border-box; }
html, body {
  margin: 0;
  min-height: 100%;
  background: linear-gradient(140deg, #0f172a, #1e293b);
  color: #f8fafc;
  font-family: system-ui, -apple-system, sans-serif;
  display: grid;
  place-items: center;
  padding: 24px;
}
.page {
  max-width: 520px;
  text-align: center;
  padding: 32px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.22);
}
.badge {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  color: #38bdf8;
}
h1 { margin: 14px 0 8px; font-size: 26px; }
p { margin: 0 0 20px; color: #cbd5e1; line-height: 1.6; font-size: 14px; }
button {
  background: #38bdf8;
  color: #082f49;
  border: none;
  border-radius: 8px;
  padding: 10px 18px;
  font-weight: 700;
  font-size: 14px;
  cursor: pointer;
}`,
      js: `const btn = document.getElementById('actionBtn');
let count = 0;
btn.addEventListener('click', () => {
  count += 1;
  btn.textContent = 'Clicks: ' + count;
});`,
    },
  },
};
