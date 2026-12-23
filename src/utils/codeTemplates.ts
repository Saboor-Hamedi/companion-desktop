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

export type StarterTemplateKey = 'kidsQuiz' | 'game' | 'slideDeck' | 'worksheet' | 'website';

/** Built-in starter projects for quick kids quiz, game, and interactive website prototyping. */
export const STARTER_TEMPLATES: Record<
  StarterTemplateKey,
  { label: string; files: StudioProjectFiles }
> = {
  kidsQuiz: {
    label: 'Nuri & Rafi Quiz',
    files: {
      html: `<main class="quiz-app">
  <header class="top-bar">
    <div class="char-tabs" role="tablist" aria-label="Choose study companion">
      <button id="pickNuri" class="char-btn active" type="button">Nuri</button>
      <button id="pickRafi" class="char-btn" type="button">Rafi</button>
    </div>
    <div class="score-meta" aria-live="polite">Score <strong id="score">0</strong> / <span id="total">4</span></div>
  </header>

  <section class="mascot-stage"><div id="mascotMount"></div></section>

  <section class="card" id="questionCard">
    <p class="step" id="stepLabel">Question 1 of 4</p>
    <h1 id="questionText">Loading question…</h1>
    <div id="choices" class="choices"></div>
    <div class="actions">
      <span class="kbd-hint">Keys 1–4 · Enter</span>
      <button id="nextBtn" class="next-btn hidden" type="button">Next Question →</button>
    </div>
  </section>
</main>`,
      css: `* { box-sizing: border-box; }
html, body {
  margin: 0; width: 100%; min-height: 100%;
  background: var(--ck-bg-grad, #ecfdf5); color: var(--ck-text, #0f2922);
  font-family: var(--ck-font, system-ui, -apple-system, sans-serif);
  display: grid; place-items: center; padding: 16px;
}
.quiz-app { width: min(96vw, 560px); display: flex; flex-direction: column; gap: 14px; }
.top-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.char-tabs { display: inline-flex; gap: 4px; padding: 3px; border-radius: 9px; background: var(--ck-surface-soft); border: 1px solid var(--ck-border); }
.char-btn { border: none; background: transparent; color: var(--ck-muted); border-radius: 6px; padding: 5px 12px; font-size: 12px; font-weight: 700; cursor: pointer; }
.char-btn.active { background: var(--ck-accent); color: var(--ck-accent-ink); }
.score-meta { font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--ck-text); }
.mascot-stage { display: flex; justify-content: center; min-height: 92px; }
.card { background: var(--ck-surface); border: 1px solid var(--ck-border); border-radius: 14px; padding: 22px; box-shadow: var(--ck-shadow); }
.step { margin: 0 0 6px; font-size: 12px; font-weight: 700; color: var(--ck-accent); }
h1 { margin: 0 0 16px; font-size: 20px; line-height: 1.35; text-wrap: balance; }
.choices { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
@media (max-width: 460px) { .choices { grid-template-columns: 1fr; } }
.choice-btn { border: 1px solid var(--ck-border); background: var(--ck-bg); color: var(--ck-text); border-radius: 10px; padding: 12px 14px; font-size: 14px; font-weight: 600; text-align: left; cursor: pointer; transition: transform 0.12s ease, border-color 0.14s ease; }
.choice-btn:hover:not(:disabled) { transform: translateY(-1px); border-color: var(--ck-accent); }
.choice-btn.correct { background: rgba(5,150,105,0.12); border-color: var(--ck-success); color: var(--ck-success); }
.choice-btn.wrong { background: rgba(217,119,6,0.12); border-color: var(--ck-warn); color: var(--ck-warn); }
.actions { display: flex; align-items: center; justify-content: space-between; margin-top: 16px; }
.kbd-hint { font-size: 11.5px; color: var(--ck-muted); }
.next-btn { background: var(--ck-accent); color: var(--ck-accent-ink); border: none; border-radius: 8px; padding: 9px 16px; font-size: 13px; font-weight: 700; cursor: pointer; }
.hidden { display: none; }`,
      js: `CompanionKit.theme.apply('mint-garden');
const QUESTIONS = [
  { q: 'What do we say before eating our food?', options: ['Bismillah', 'Alhamdulillah', 'SubhanAllah', 'Allahu Akbar'], answer: 0, praise: 'MashaAllah! We say Bismillah before eating!', hint: 'Good try! We start eating by saying Bismillah.' },
  { q: 'How many daily Fard prayers do Muslims pray each day?', options: ['3 prayers', '5 prayers', '7 prayers', '2 prayers'], answer: 1, praise: 'Awesome! Fajr, Dhuhr, Asr, Maghrib, and Isha — 5 daily prayers!', hint: 'Almost! There are 5 daily prayers every day.' },
  { q: 'What do we say to greet our family and friends?', options: ['Assalamu Alaikum', 'Goodnight', 'Excuse me', 'Goodbye'], answer: 0, praise: 'Wonderful! Assalamu Alaikum means Peace be upon you!', hint: 'Nice try! We greet each other with Assalamu Alaikum.' },
  { q: 'Which month is the blessed month of fasting?', options: ['Shawwal', 'Muharram', 'Ramadan', 'Rajab'], answer: 2, praise: 'Brilliant! Ramadan is the blessed month of fasting and Quran!', hint: 'Keep going! The blessed month of fasting is Ramadan.' },
];

let activeChar = 'nuri';
let index = 0;
let score = 0;
let answered = false;

const mascot = window.CompanionMascots.mount('mascotMount', {
  character: activeChar, mood: 'wave', size: 88,
  speech: 'Assalamu Alaikum! Pick an answer to earn stars!',
});

const scoreEl = document.getElementById('score');
const totalEl = document.getElementById('total');
const stepEl = document.getElementById('stepLabel');
const qEl = document.getElementById('questionText');
const choicesEl = document.getElementById('choices');
const nextBtn = document.getElementById('nextBtn');
const pickNuri = document.getElementById('pickNuri');
const pickRafi = document.getElementById('pickRafi');
totalEl.textContent = String(QUESTIONS.length);

function switchChar(next) {
  activeChar = next;
  pickNuri.classList.toggle('active', next === 'nuri');
  pickRafi.classList.toggle('active', next === 'rafi');
  CompanionKit.fx.play('tap');
  if (mascot) {
    mascot.setCharacter(next);
    mascot.say(next === 'nuri' ? 'Hi! I am Nuri — let us light up the right answers!' : 'Hey! I am Rafi — ready to collect all 4 stars?', 'wave');
  }
}
pickNuri.addEventListener('click', () => switchChar('nuri'));
pickRafi.addEventListener('click', () => switchChar('rafi'));

function renderQuestion() {
  answered = false;
  nextBtn.classList.add('hidden');
  if (index >= QUESTIONS.length) {
    stepEl.textContent = 'Quiz Complete';
    qEl.textContent = 'Well done! You scored ' + score + ' out of ' + QUESTIONS.length + '.';
    choicesEl.innerHTML = '';
    nextBtn.textContent = 'Play Again';
    nextBtn.classList.remove('hidden');
    CompanionKit.fx.play('win');
    CompanionKit.fx.confetti();
    if (mascot) mascot.say('Amazing work today!', 'celebrate');
    return;
  }
  const item = QUESTIONS[index];
  stepEl.textContent = 'Question ' + (index + 1) + ' of ' + QUESTIONS.length;
  qEl.textContent = item.q;
  nextBtn.textContent = index === QUESTIONS.length - 1 ? 'See Results →' : 'Next Question →';
  if (mascot && index > 0) mascot.say('Take your time — you got this!', 'thinking');

  choicesEl.innerHTML = '';
  item.options.forEach((label, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-btn';
    btn.textContent = (i + 1) + '. ' + label;
    btn.addEventListener('click', () => handlePick(i, btn));
    choicesEl.appendChild(btn);
  });
}

function handlePick(choiceIdx, clickedBtn) {
  if (answered) return;
  answered = true;
  const item = QUESTIONS[index];
  const buttons = Array.from(choicesEl.querySelectorAll('button'));
  buttons.forEach((b, i) => {
    b.disabled = true;
    if (i === item.answer) b.classList.add('correct');
  });
  if (choiceIdx === item.answer) {
    score += 1;
    scoreEl.textContent = String(score);
    CompanionKit.fx.play('correct');
    if (mascot) mascot.say(item.praise, 'celebrate');
  } else {
    clickedBtn.classList.add('wrong');
    CompanionKit.fx.play('tryAgain');
    if (mascot) mascot.say(item.hint, 'encourage');
  }
  nextBtn.classList.remove('hidden');
}

function advance() {
  if (index >= QUESTIONS.length) { index = 0; score = 0; scoreEl.textContent = '0'; }
  else { index += 1; }
  renderQuestion();
}
nextBtn.addEventListener('click', advance);

window.addEventListener('keydown', (e) => {
  if (!answered && ['1', '2', '3', '4'].includes(e.key)) {
    const idx = Number(e.key) - 1;
    const btn = choicesEl.querySelectorAll('button')[idx];
    if (btn) handlePick(idx, btn);
  } else if ((e.key === 'Enter' || e.key === ' ') && !nextBtn.classList.contains('hidden')) {
    e.preventDefault();
    advance();
  }
});

renderQuestion();`,
    },
  },
  game: {
    label: 'Arcade Canvas Starter',
    files: {
      html: `<div class="game-shell">
  <div class="hud">
    <div class="hud-stats">
      <span>Score <strong id="score">0</strong></span>
      <span>Streak <strong id="streak">0</strong></span>
      <span>Best <strong id="best">0</strong></span>
      <span>Lives <strong id="lives">3</strong></span>
    </div>
    <div class="hud-btns">
      <button id="pauseBtn" type="button">Pause</button>
      <button id="restartBtn" type="button">Restart</button>
    </div>
  </div>
  <div class="stage">
    <canvas id="game" tabindex="0"></canvas>
    <div id="overlay" class="overlay">
      <span class="overlay-kicker">Arcade Starter</span>
      <h2 id="overlayTitle">Star Catcher</h2>
      <p id="overlaySub">Catch falling stars &amp; gems while dodging space debris. Arrows, A/D, or drag to steer.</p>
      <button id="playAgainBtn" type="button">Start Game</button>
    </div>
  </div>
  <p class="hint">Arrows / A-D or drag/touch to move · P to pause · Space to start</p>
</div>`,
      css: `* { box-sizing: border-box; }
html, body {
  margin: 0; width: 100%; height: 100%; background: var(--ck-bg, #070b14); color: var(--ck-text, #f8fafc);
  font-family: var(--ck-font, system-ui, -apple-system, sans-serif);
  display: grid; place-items: center; overflow: hidden; padding: 12px;
}
.game-shell { width: min(96vw, 760px); display: flex; flex-direction: column; gap: 10px; }
.hud { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 13px; font-variant-numeric: tabular-nums; }
.hud-stats { display: flex; gap: 16px; flex-wrap: wrap; }
.hud-btns { display: flex; gap: 6px; }
.hud button, .overlay button { background: var(--ck-accent, #38bdf8); color: var(--ck-accent-ink, #061523); border: none; border-radius: var(--ck-radius, 8px); padding: 7px 14px; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.hud button#pauseBtn { background: var(--ck-surface-soft, #172033); color: var(--ck-text, #f8fafc); border: 1px solid var(--ck-border, rgba(148,163,184,0.22)); }
.stage { position: relative; width: 100%; aspect-ratio: 16 / 9; }
canvas { display: block; width: 100%; height: 100%; border-radius: var(--ck-radius, 8px); border: 1px solid var(--ck-border, rgba(148,163,184,0.22)); touch-action: none; outline: none; }
.overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 20px; text-align: center; background: rgba(7,11,20,0.72); backdrop-filter: blur(3px); border-radius: var(--ck-radius, 8px); }
.overlay.hidden { display: none; }
.overlay-kicker { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ck-accent, #38bdf8); }
.overlay h2 { margin: 0; font-size: 26px; font-family: var(--ck-font-display, inherit); }
.overlay p { margin: 0 0 8px; max-width: 44ch; font-size: 13px; line-height: 1.5; color: var(--ck-muted, #94a3b8); }
.hint { margin: 0; font-size: 12px; color: var(--ck-muted, #94a3b8); text-align: center; }`,
      js: `CompanionKit.theme.apply('arcade-midnight');
const canvas = document.getElementById('game');
const scoreEl = document.getElementById('score');
const streakEl = document.getElementById('streak');
const bestEl = document.getElementById('best');
const livesEl = document.getElementById('lives');
const pauseBtn = document.getElementById('pauseBtn');
const restartBtn = document.getElementById('restartBtn');
const overlayEl = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlaySub = document.getElementById('overlaySub');
const playAgainBtn = document.getElementById('playAgainBtn');

const LOGICAL_W = 640;
const LOGICAL_H = 360;
const { ctx } = CompanionKit.game.setupCanvas(canvas, { width: LOGICAL_W, height: LOGICAL_H });
const bestTracker = CompanionKit.game.bestScore('arcade-starter');
const input = CompanionKit.game.input(canvas, { width: LOGICAL_W, height: LOGICAL_H });

const state = {
  mode: 'menu',
  elapsed: 0,
  score: 0,
  streak: 0,
  lives: 3,
  shake: 0,
  player: { x: LOGICAL_W / 2, y: LOGICAL_H - 30, w: 98, h: 12, speed: 460 },
  orb: { x: 180, y: -18, r: 13, vy: 175, kind: 'star' },
  particles: [],
  popups: [],
};

function spawnOrb() {
  state.orb.x = 34 + Math.random() * (LOGICAL_W - 68);
  state.orb.y = -18;
  state.orb.vy = Math.min(430, 175 + state.score * 9);
  state.orb.kind = state.score > 0 && state.score % 5 === 0 ? 'gem' : 'star';
}

function spawnBurst(x, y, color) {
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
    const sp = 80 + Math.random() * 150;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, color });
  }
}

function addPopup(text, x, y, color) {
  state.popups.push({ text, x, y, life: 0.65, color });
}

function syncHud() {
  scoreEl.textContent = String(state.score);
  streakEl.textContent = String(state.streak);
  bestEl.textContent = String(bestTracker.get());
  livesEl.textContent = String(state.lives);
  pauseBtn.textContent = state.mode === 'paused' ? 'Resume' : 'Pause';
}

function togglePause() {
  if (state.mode !== 'playing' && state.mode !== 'paused') return;
  state.mode = state.mode === 'paused' ? 'playing' : 'paused';
  if (state.mode === 'paused') {
    overlayTitle.textContent = 'Paused';
    overlaySub.textContent = 'Press P or click Resume to jump back in.';
    playAgainBtn.textContent = 'Resume';
    overlayEl.classList.remove('hidden');
  } else {
    overlayEl.classList.add('hidden');
  }
  syncHud();
}

function startGame() {
  state.mode = 'playing';
  state.score = 0;
  state.streak = 0;
  state.lives = 3;
  state.shake = 0;
  state.particles = [];
  state.popups = [];
  state.player.x = LOGICAL_W / 2;
  overlayEl.classList.add('hidden');
  playAgainBtn.textContent = 'Play Again';
  CompanionKit.fx.play('tap');
  syncHud();
  spawnOrb();
  canvas.focus();
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'p' || e.key === 'P') togglePause();
  if ((e.key === ' ' || e.key === 'Enter') && (state.mode === 'menu' || state.mode === 'gameover')) {
    e.preventDefault();
    startGame();
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (state.mode !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width > 0) state.player.x = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
});
pauseBtn.addEventListener('click', togglePause);
restartBtn.addEventListener('click', startGame);
playAgainBtn.addEventListener('click', () => (state.mode === 'paused' ? togglePause() : startGame()));

function update(dt) {
  state.elapsed += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.y -= 42 * dt; pop.life -= dt;
    if (pop.life <= 0) state.popups.splice(i, 1);
  }
  if (state.mode !== 'playing') return;

  const { player, orb } = state;
  if (input.left) player.x -= player.speed * dt;
  if (input.right) player.x += player.speed * dt;
  player.x = Math.max(player.w / 2, Math.min(LOGICAL_W - player.w / 2, player.x));

  orb.y += orb.vy * dt;
  const hitY = orb.y + orb.r >= player.y && orb.y - orb.r <= player.y + player.h;
  const hitX = Math.abs(orb.x - player.x) <= player.w / 2 + orb.r;
  if (hitY && hitX) {
    state.streak += 1;
    const bonus = state.streak >= 5 ? 2 : 1;
    const pts = (orb.kind === 'gem' ? 3 : 1) * bonus;
    state.score += pts;
    bestTracker.set(state.score);
    CompanionKit.fx.play(orb.kind === 'gem' ? 'star' : 'correct');
    spawnBurst(orb.x, player.y, orb.kind === 'gem' ? '#38bdf8' : '#f5b82e');
    addPopup('+' + pts + (bonus > 1 ? ' ×2' : ''), orb.x, player.y - 14, orb.kind === 'gem' ? '#38bdf8' : '#fde047');
    syncHud();
    spawnOrb();
  } else if (orb.y - orb.r > LOGICAL_H) {
    state.lives -= 1;
    state.streak = 0;
    state.shake = 7;
    CompanionKit.fx.play('tryAgain');
    spawnBurst(orb.x, LOGICAL_H - 8, '#f87171');
    syncHud();
    if (state.lives <= 0) {
      state.mode = 'gameover';
      overlayTitle.textContent = 'Game Over';
      overlaySub.textContent = 'Score: ' + state.score + ' · Best: ' + bestTracker.get();
      playAgainBtn.textContent = 'Play Again';
      overlayEl.classList.remove('hidden');
    } else {
      spawnOrb();
    }
  }
}

function render() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  CompanionKit.scene.draw(ctx, LOGICAL_W, LOGICAL_H, 'deep-space', state.elapsed);
  const { player, orb } = state;
  if (state.mode !== 'menu') {
    CompanionKit.assets.drawSprite(ctx, orb.kind, orb.x, orb.y, orb.r * 2.2, {
      color: orb.kind === 'gem' ? '#38bdf8' : '#f5b82e',
    });
  }
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(player.x - player.w / 2, player.y, player.w, player.h, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(56,189,248,0.85)';
  ctx.fillRect(player.x - player.w * 0.25, player.y + 3, player.w * 0.5, 4);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / 0.45);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / 0.65);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

syncHud();
CompanionKit.game.loop((dt) => { update(dt); render(); });`,
    },
  },
  website: {
    label: 'Interactive Website Starter',
    files: {
      html: `<div class="site">
  <header class="topbar">
    <span class="brand">StudyHub</span>
    <nav class="nav-tabs" role="tablist" aria-label="Course modules">
      <button class="nav-tab active" data-tab="overview" type="button">Overview</button>
      <button class="nav-tab" data-tab="syllabus" type="button">Syllabus</button>
      <button class="nav-tab" data-tab="practice" type="button">Quick Check</button>
    </nav>
    <button id="themeBtn" class="ghost-btn" type="button">Dark Mode</button>
  </header>

  <main class="hero">
    <p class="kicker">Interactive Course Companion · 3 Modules</p>
    <h1>Design Clear, Engaging Learning Experiences</h1>
    <p class="lead">Switch tabs above to inspect structured course lessons, track module progress, and test instant interactive checks.</p>
    <section id="panel" class="panel" aria-live="polite"></section>
  </main>
</div>`,
      css: `* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; background: var(--ck-bg, #f9fafb); color: var(--ck-text, #111827); font-family: var(--ck-font, system-ui, -apple-system, sans-serif); transition: background 0.18s ease, color 0.18s ease; }
.site { max-width: 820px; margin: 0 auto; padding: 20px; }
.topbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 16px; border-bottom: 1px solid var(--ck-border, #e5e7eb); }
.brand { font-weight: 800; font-size: 16px; letter-spacing: -0.02em; white-space: nowrap; }
.nav-tabs { display: flex; gap: 4px; }
.nav-tab { border: none; background: transparent; color: var(--ck-muted, #4b5563); padding: 6px 12px; border-radius: var(--ck-radius, 8px); font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.nav-tab.active { background: var(--ck-surface, #ffffff); color: var(--ck-text, #111827); box-shadow: 0 1px 2px rgba(0,0,0,0.06); }
.ghost-btn { border: 1px solid var(--ck-border, #e5e7eb); background: var(--ck-surface, #ffffff); color: var(--ck-text, #111827); border-radius: var(--ck-radius, 8px); padding: 6px 12px; font-size: 12.5px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.hero { padding: 32px 0 16px; }
.kicker { margin: 0 0 8px; font-size: 12.5px; font-weight: 600; color: var(--ck-accent, #111827); }
h1 { margin: 0 0 10px; font-family: var(--ck-font-display, inherit); font-size: clamp(24px, 3.6vw, 34px); line-height: 1.18; letter-spacing: -0.025em; text-wrap: balance; }
.lead { margin: 0 0 24px; max-width: 62ch; color: var(--ck-muted, #4b5563); line-height: 1.6; font-size: 15px; }
.panel { background: var(--ck-surface, #ffffff); border: 1px solid var(--ck-border, #e5e7eb); border-radius: var(--ck-radius, 8px); padding: 22px; }
.panel-title { margin: 0 0 8px; font-size: 18px; }
.panel-copy { margin: 0 0 14px; color: var(--ck-muted, #4b5563); font-size: 14px; }
.check-row { display: flex; gap: 8px; flex-wrap: wrap; }
.check-msg { margin: 12px 0 0; font-size: 13px; font-weight: 600; }
.module-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid var(--ck-border, #e5e7eb); font-size: 14px; }
.module-row:last-child { border-bottom: none; }
.primary-btn { background: var(--ck-accent, #111827); color: var(--ck-accent-ink, #ffffff); border: none; border-radius: var(--ck-radius, 8px); padding: 8px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }`,
      js: `CompanionKit.theme.apply('nordic-studio');
const panel = document.getElementById('panel');
const themeBtn = document.getElementById('themeBtn');
const tabs = Array.from(document.querySelectorAll('.nav-tab'));
const modules = [
  { id: 1, title: '01. Core Concepts & Visual Models', done: true },
  { id: 2, title: '02. Guided Classroom Examples', done: false },
  { id: 3, title: '03. Self-Check & Printable Review', done: false },
];
let activeTab = 'overview';
let darkMode = false;

function renderTab() {
  tabs.forEach((t) => t.classList.toggle('active', t.dataset.tab === activeTab));
  const doneCount = modules.filter((m) => m.done).length;
  if (activeTab === 'overview') {
    panel.innerHTML = '<h2 class="panel-title">Progress Summary</h2>'
      + '<p class="panel-copy">Completed ' + doneCount + ' of ' + modules.length + ' lessons.</p>'
      + '<button id="goSyllabus" class="primary-btn" type="button">Open Syllabus →</button>';
    document.getElementById('goSyllabus').addEventListener('click', () => { activeTab = 'syllabus'; renderTab(); });
  } else if (activeTab === 'syllabus') {
    panel.innerHTML = modules.map((m) =>
      '<div class="module-row"><span>' + m.title + '</span>'
      + '<button class="ghost-btn" data-mod="' + m.id + '" type="button">' + (m.done ? 'Completed ✓' : 'Mark Done') + '</button></div>'
    ).join('');
    panel.querySelectorAll('[data-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mod = modules.find((x) => x.id === Number(btn.dataset.mod));
        if (mod) { mod.done = !mod.done; renderTab(); }
      });
    });
  } else {
    panel.innerHTML = '<h2 class="panel-title">Quick Check</h2>'
      + '<p class="panel-copy">Which HTML element gives a crisp 2D drawing surface for games?</p>'
      + '<div class="check-row">'
      + '<button class="ghost-btn" data-ans="no" type="button">&lt;table&gt;</button>'
      + '<button class="ghost-btn" data-ans="ok" type="button">&lt;canvas&gt;</button>'
      + '<button class="ghost-btn" data-ans="no" type="button">&lt;footer&gt;</button></div>'
      + '<p id="checkMsg" class="check-msg"></p>';
    panel.querySelectorAll('[data-ans]').forEach((b) => {
      b.addEventListener('click', () => {
        const msg = document.getElementById('checkMsg');
        msg.textContent = b.dataset.ans === 'ok' ? '✓ Correct! <canvas> provides a 2D/WebGL surface.' : '✕ Try again — look for the drawing surface tag.';
      });
    });
  }
}

tabs.forEach((t) => t.addEventListener('click', () => { activeTab = t.dataset.tab; renderTab(); }));
themeBtn.addEventListener('click', () => {
  darkMode = !darkMode;
  CompanionKit.theme.apply(darkMode ? 'solid-obsidian' : 'nordic-studio');
  themeBtn.textContent = darkMode ? 'Light Mode' : 'Dark Mode';
});
renderTab();`,
    },
  },
  slideDeck: {
    label: 'Slide Deck (PPTX + PDF)',
    files: {
      html: `<div id="app"></div>`,
      css: `html, body, #app { margin: 0; width: 100%; height: 100%; }`,
      js: `CompanionKit.deck.mount('app', {
  title: 'Photosynthesis & Plant Energy',
  subtitle: 'Cambridge Lower Secondary Science · Stage 7',
  author: 'Companion Learning Studio',
  theme: 'mint-garden',
  transition: 'slide',
  slides: [
    {
      layout: 'title',
      kicker: 'Cambridge Science · Unit 1',
      title: 'Photosynthesis & Plant Energy',
      subtitle: 'How leaves transform sunlight, water, and carbon dioxide into living chemical energy.',
      scene: 'meadow-clouds',
      notes: 'Introduce the learning objective and ask students what plants need to grow.',
    },
    {
      layout: 'split',
      kicker: 'Visual Process',
      icon: 'leaf',
      title: 'Inside the Solar Leaf Factory',
      body: 'Every green leaf acts as a microscopic solar reactor powered by chlorophyll inside chloroplasts.',
      bullets: [
        'Chlorophyll absorbs blue and red sunlight wavelengths.',
        'Xylem vessels pull water upward from roots into the leaf.',
        'Stomata open to bring in atmospheric CO₂ and release O₂.',
      ],
      illustration: 'photosynthesis',
      imageCaption: 'Animated light absorption, water flow & oxygen release',
      notes: 'Point out the animated water droplets rising and O2 bubbles leaving the leaf.',
    },
    {
      layout: 'timeline',
      kicker: 'Step-by-Step Pathway',
      icon: 'sun',
      title: 'Four Stages of Energy Conversion',
      steps: [
        { step: '01', title: 'Light Capture', detail: 'Chlorophyll absorbs photon energy from sunlight.' },
        { step: '02', title: 'Water Splitting', detail: 'Light energy splits H₂O molecules, releasing O₂ gas.' },
        { step: '03', title: 'Carbon Fixation', detail: 'CO₂ enters through stomata and binds into sugar chains.' },
        { step: '04', title: 'Energy Storage', detail: 'Glucose fuels growth or stores as starch in roots.' },
      ],
    },
    {
      layout: 'chart',
      kicker: 'Lab Experiment Data',
      icon: 'flask',
      title: 'Photosynthesis Rate by Light Intensity',
      subtitle: 'Measured oxygen bubbles produced per minute by Elodea pondweed.',
      chart: {
        type: 'bar',
        title: 'Oxygen Output (Bubbles / Minute)',
        unit: '',
        data: [
          { label: 'Dark (0%)', value: 2 },
          { label: 'Dim (25%)', value: 18 },
          { label: 'Medium (50%)', value: 42 },
          { label: 'Bright (75%)', value: 64 },
          { label: 'Peak (100%)', value: 68 },
        ],
      },
      body: 'Rate climbs sharply with light intensity until CO₂ or temperature becomes the limiting factor.',
    },
    {
      layout: 'two-column',
      kicker: 'Chemical Equation',
      icon: 'atom',
      title: 'Reactants vs Products',
      leftTitle: 'Inputs (Reactants)',
      leftItems: ['Carbon dioxide (6 CO₂) from air', 'Water (6 H₂O) absorbed by roots', 'Light energy captured by chlorophyll'],
      rightTitle: 'Outputs (Products)',
      rightItems: ['Glucose (C₆H₁₂O₆) for respiration', 'Oxygen (6 O₂) released into atmosphere', 'Starch reserves stored for night'],
    },
    {
      layout: 'stats',
      kicker: 'Global Impact',
      icon: 'globe',
      title: 'Why Photosynthesis Sustains Earth',
      stats: [
        { value: '70%', label: 'Atmospheric oxygen generated by marine & land photosynthesizers' },
        { value: '6 CO₂', label: 'Carbon dioxide molecules combined per glucose molecule' },
        { value: '25°C', label: 'Optimum enzyme temperature for peak leaf output' },
      ],
    },
    {
      layout: 'quiz',
      kicker: 'Check Understanding',
      title: 'Quick Classroom Check',
      question: 'Which pigment inside plant chloroplasts captures light energy?',
      options: ['Hemoglobin', 'Chlorophyll', 'Keratin', 'Cellulose'],
      answer: 1,
      explanation: 'Chlorophyll is the green pigment inside chloroplasts that absorbs sunlight to power photosynthesis.',
      notes: 'Click option B live during class to show instant feedback.',
    },
    {
      layout: 'summary',
      kicker: 'Key Takeaways',
      icon: 'book',
      title: 'Ready to Present or Export',
      bullets: [
        'Use the left filmstrip, arrow keys, or Present button for fullscreen animated slides.',
        'Switch transitions between Slide, Fade, and Zoom or turn on Auto-Play.',
        'Click Download PDF for a real 16:9 widescreen PDF or Download .pptx for PowerPoint.',
        'Every chart, timeline, and card exports natively into both formats.',
      ],
    },
  ],
});`,
    },
  },
  worksheet: {
    label: 'Printable Worksheet',
    files: {
      html: `<div id="app"></div>`,
      css: `html, body { margin: 0; width: 100%; min-height: 100%; }`,
      js: `CompanionKit.worksheet.mount('app', {
  title: 'Cambridge Mathematics: Fractions & Ratios',
  subject: 'Mathematics',
  stage: 'Stage 6',
  duration: '20 min',
  theme: 'paper-study',
  instructions: 'Answer each question below. Click Check Answers for instant scoring or Print / PDF for a classroom handout.',
  sections: [
    { type: 'callout', title: 'Key Formula', body: 'Equivalent fractions are created by multiplying or dividing both numerator and denominator by the same non-zero number.' },
    { type: 'mcq', title: 'Section A — Multiple Choice', items: [
      { prompt: 'Which fraction is equivalent to 3/4?', options: ['6/10', '9/12', '12/18', '5/8'], answer: 1, explanation: 'Multiply numerator and denominator by 3: 3×3 / 4×3 = 9/12.' },
      { prompt: 'Simplify the ratio 12 : 18 to its simplest form.', options: ['2 : 3', '3 : 4', '4 : 6', '6 : 9'], answer: 0, explanation: 'Divide both sides by 6.' },
    ] },
    { type: 'fill', title: 'Section B — Fill in the Blank', items: [
      { prompt: 'What is 1/5 of 45?', answer: '9' },
      { prompt: 'Write 0.75 as a simplified fraction (e.g. 1/2).', answer: '3/4' },
    ] },
    { type: 'matching', title: 'Section C — Match Equivalent Values', pairs: [
      { left: '1 / 2', right: '50%' },
      { left: '1 / 4', right: '25%' },
      { left: '3 / 5', right: '60%' },
    ] },
    { type: 'short-answer', title: 'Section D — Show Your Working', items: [
      { prompt: 'A recipe uses flour and sugar in the ratio 3 : 1. If you use 240g of flour, how much sugar do you need?', answer: '240 ÷ 3 = 80g of sugar.' },
    ] },
  ],
});`,
    },
  },
};
