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
    <div class="brand-pills">
      <button id="pickNuri" class="char-btn active" type="button">Nuri</button>
      <button id="pickRafi" class="char-btn" type="button">Rafi</button>
    </div>
    <div class="stars" aria-live="polite">Stars: <strong id="score">0</strong> / <span id="total">4</span></div>
  </header>

  <section class="mascot-stage">
    <div id="mascotMount"></div>
  </section>

  <section class="card" id="questionCard">
    <p class="step" id="stepLabel">Question 1 of 4</p>
    <h1 id="questionText">Loading question…</h1>
    <div id="choices" class="choices"></div>
    <div class="actions">
      <button id="nextBtn" class="next-btn hidden" type="button">Next Question →</button>
    </div>
  </section>
</main>`,
      css: `* { box-sizing: border-box; }
:root {
  --emerald: #0f9d8a;
  --gold: #f5b82e;
  --cream: #fff9ee;
  --ink: #0f172a;
}
html, body {
  margin: 0;
  width: 100%;
  min-height: 100%;
  background: radial-gradient(circle at top, #e6faf5, var(--cream) 65%);
  color: var(--ink);
  font-family: system-ui, -apple-system, sans-serif;
  display: grid;
  place-items: center;
  padding: 16px;
}
.quiz-app {
  width: min(96vw, 560px);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.brand-pills { display: flex; gap: 6px; }
.char-btn {
  border: 1px solid rgba(15, 157, 138, 0.35);
  background: #ffffff;
  color: #0f766e;
  border-radius: 999px;
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.char-btn.active {
  background: var(--emerald);
  color: #ffffff;
  border-color: var(--emerald);
}
.stars {
  font-size: 13px;
  font-weight: 700;
  color: #b45309;
  background: rgba(245, 184, 46, 0.2);
  padding: 6px 12px;
  border-radius: 999px;
}
.mascot-stage {
  display: flex;
  justify-content: center;
  min-height: 92px;
}
.card {
  background: #ffffff;
  border: 1.5px solid rgba(15, 157, 138, 0.22);
  border-radius: 18px;
  padding: 20px;
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.06);
}
.step {
  margin: 0 0 6px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--emerald);
}
h1 {
  margin: 0 0 16px;
  font-size: 20px;
  line-height: 1.35;
}
.choices {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
@media (max-width: 460px) { .choices { grid-template-columns: 1fr; } }
.choice-btn {
  border: 1.5px solid #e2e8f0;
  background: #f8fafc;
  color: var(--ink);
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.12s ease, border-color 0.15s ease, background 0.15s ease;
}
.choice-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: var(--emerald);
  background: #f0fdfa;
}
.choice-btn.correct { background: #dcfce7; border-color: #10b981; color: #065f46; }
.choice-btn.wrong { background: #fef3c7; border-color: #f59e0b; color: #92400e; }
.actions { display: flex; justify-content: flex-end; margin-top: 14px; }
.next-btn {
  background: var(--emerald);
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 10px 18px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.hidden { display: none; }`,
      js: `const QUESTIONS = [
  {
    q: 'What do we say before eating our food?',
    options: ['Bismillah', 'Alhamdulillah', 'SubhanAllah', 'Allahu Akbar'],
    answer: 0,
    praise: 'MashaAllah! We say Bismillah before eating!',
    hint: 'Good try! We start eating by saying Bismillah.',
  },
  {
    q: 'How many daily Fard prayers do Muslims pray each day?',
    options: ['3 prayers', '5 prayers', '7 prayers', '2 prayers'],
    answer: 1,
    praise: 'Awesome! Fajr, Dhuhr, Asr, Maghrib, and Isha — 5 daily prayers!',
    hint: 'Almost! There are 5 daily prayers every day.',
  },
  {
    q: 'What do we say to greet our family and friends?',
    options: ['Assalamu Alaikum', 'Goodnight', 'Excuse me', 'Goodbye'],
    answer: 0,
    praise: 'Wonderful! Assalamu Alaikum means Peace be upon you!',
    hint: 'Nice try! We greet each other with Assalamu Alaikum.',
  },
  {
    q: 'Which month is the blessed month of fasting?',
    options: ['Shawwal', 'Muharram', 'Ramadan', 'Rajab'],
    answer: 2,
    praise: 'Brilliant! Ramadan is the blessed month of fasting and Quran!',
    hint: 'Keep going! The blessed month of fasting is Ramadan.',
  },
];

let activeChar = 'nuri';
let index = 0;
let score = 0;
let answered = false;

const mascot = window.CompanionMascots.mount('mascotMount', {
  character: activeChar,
  mood: 'wave',
  size: 88,
  speech: 'Assalamu Alaikum! Pick an answer to earn golden stars!',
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
  if (mascot) {
    mascot.setCharacter(next);
    mascot.say(
      next === 'nuri'
        ? 'Hi! I am Nuri — let us light up the right answers!'
        : 'Hey! I am Rafi — ready to collect all 4 stars?',
      'wave'
    );
  }
}

pickNuri.addEventListener('click', () => switchChar('nuri'));
pickRafi.addEventListener('click', () => switchChar('rafi'));

function renderQuestion() {
  answered = false;
  nextBtn.classList.add('hidden');
  if (index >= QUESTIONS.length) {
    stepEl.textContent = 'Quiz Complete!';
    qEl.textContent = 'MashaAllah! You earned ' + score + ' out of ' + QUESTIONS.length + ' stars!';
    choicesEl.innerHTML = '';
    nextBtn.textContent = 'Play Again';
    nextBtn.classList.remove('hidden');
    if (mascot) mascot.say('Takbir! You did an amazing job today!', 'celebrate');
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
    btn.textContent = label;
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
    if (mascot) mascot.say(item.praise, 'celebrate');
  } else {
    clickedBtn.classList.add('wrong');
    if (mascot) mascot.say(item.hint, 'encourage');
  }
  nextBtn.classList.remove('hidden');
}

nextBtn.addEventListener('click', () => {
  if (index >= QUESTIONS.length) {
    index = 0;
    score = 0;
    scoreEl.textContent = '0';
  } else {
    index += 1;
  }
  renderQuestion();
});

renderQuestion();`,
    },
  },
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
  slideDeck: {
    label: 'Slide Deck (PPTX)',
    files: {
      html: `<div id="app"></div>`,
      css: `html, body, #app { margin: 0; width: 100%; height: 100%; }`,
      js: `CompanionKit.deck.mount('app', {
  title: 'Photosynthesis & Plant Energy',
  subtitle: 'Cambridge Lower Secondary Science · Stage 7',
  author: 'Companion Learning Studio',
  theme: 'slate-pro',
  slides: [
    { layout: 'title', kicker: 'Cambridge Science · Unit 1', title: 'Photosynthesis & Plant Energy', subtitle: 'How leaves convert sunlight, water, and carbon dioxide into chemical energy.', notes: 'Introduce the learning objective and ask students what plants need to grow.' },
    { layout: 'bullets', kicker: 'Core Process', icon: 'leaf', title: 'What Happens Inside the Leaf?', bullets: ['Chlorophyll absorbs light energy inside leaf chloroplasts.', 'Roots transport water upward through xylem vessels.', 'Carbon dioxide enters microscopic pores called stomata.', 'Glucose stores energy and oxygen is released into the air.'], notes: 'Emphasize the three inputs and two outputs.' },
    { layout: 'two-column', kicker: 'Equation Breakdown', icon: 'flask', title: 'Inputs vs Outputs', leftTitle: 'Reactants (Inputs)', leftItems: ['Carbon dioxide (CO₂)', 'Water (H₂O)', 'Light energy'], rightTitle: 'Products (Outputs)', rightItems: ['Glucose (C₆H₁₂O₆)', 'Oxygen (O₂)', 'Stored starch in leaves'] },
    { layout: 'stats', kicker: 'Key Figures', icon: 'sun', title: 'Why Photosynthesis Matters', stats: [{ value: '70%', label: 'Earth oxygen from marine & land photosynthesizers' }, { value: '6 CO₂', label: 'Molecules needed per glucose molecule' }, { value: '25°C', label: 'Typical optimum temperature range' }] },
    { layout: 'quiz', kicker: 'Check Understanding', title: 'Quick Classroom Check', question: 'Which pigment inside plant cells captures light energy?', options: ['Hemoglobin', 'Chlorophyll', 'Keratin', 'Glucose'], answer: 1, notes: 'Click option B live during class to show instant feedback.' },
    { layout: 'summary', kicker: 'Recap', icon: 'book', title: 'Key Takeaways', bullets: ['Photosynthesis occurs in chloroplasts using light energy.', 'Light intensity, CO₂ concentration, and temperature affect the rate.', 'Click Export .pptx above to download this deck for PowerPoint.'] },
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
