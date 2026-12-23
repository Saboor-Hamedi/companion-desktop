/**
 * @file src/utils/companionSceneCatalog.ts
 * Metadata catalog for all 12 animated game/activity environment themes plus
 * the `applySceneThemeToProject` helper used by the Studio Themes panel.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type { CompanionThemeId } from './companionKitData.ts';

export type CompanionSceneId =
  | 'meadow-clouds'
  | 'highway-rush'
  | 'volcano-embers'
  | 'deep-space'
  | 'ocean-waves'
  | 'desert-caravan'
  | 'lantern-twilight'
  | 'snowfall-pine'
  | 'forest-fireflies'
  | 'rainy-city'
  | 'science-grid'
  | 'tabletop-felt';

export type SceneCategory = 'outdoor' | 'action' | 'calm' | 'studio';

export interface CompanionSceneSpec {
  id: CompanionSceneId;
  name: string;
  category: SceneCategory;
  pairedTheme: CompanionThemeId;
  bestFor: string;
  elements: string;
  weightLabel: 'Ultra-light' | 'Light';
  swatchGradient: string;
  swatchAccent: string;
}

export interface SceneDrawOptions {
  /** Halves particle counts for minimal CPU usage on low-end hardware. */
  lite?: boolean;
  /** Speed multiplier (default 1). */
  speed?: number;
}

export const COMPANION_SCENES: CompanionSceneSpec[] = [
  {
    id: 'meadow-clouds',
    name: 'Drifting Meadow',
    category: 'outdoor',
    pairedTheme: 'sky-meadow',
    bestFor: 'Kids quizzes, vocabulary games & casual platformers',
    elements: 'Spinning windmill · Walking hiker · Fluttering butterflies · Shaded clouds',
    weightLabel: 'Ultra-light',
    swatchGradient: 'linear-gradient(180deg, #0ea5e9 0%, #bae6fd 56%, #10b981 100%)',
    swatchAccent: '#0284c7',
  },
  {
    id: 'highway-rush',
    name: 'Sunset Highway',
    category: 'action',
    pairedTheme: 'arcade-midnight',
    bestFor: 'Racing games, endless runners & speed math drills',
    elements: 'Cruising sports car · 3D moving road · Passing pines & streetlamps',
    weightLabel: 'Light',
    swatchGradient: 'linear-gradient(180deg, #1e1b4b 0%, #c2410c 52%, #1f2937 100%)',
    swatchAccent: '#e11d48',
  },
  {
    id: 'volcano-embers',
    name: 'Ember Forge',
    category: 'action',
    pairedTheme: 'retro-pixel',
    bestFor: 'Boss battles, survival challenges & intense arcade games',
    elements: 'Flowing lava river · Torch-bearing explorer · Rising smoke & fire embers',
    weightLabel: 'Light',
    swatchGradient: 'linear-gradient(180deg, #1c1017 0%, #7c2d12 62%, #f97316 100%)',
    swatchAccent: '#fb923c',
  },
  {
    id: 'deep-space',
    name: 'Orbital Starfield',
    category: 'action',
    pairedTheme: 'arcade-midnight',
    bestFor: 'Space shooters, asteroid dodgers & orbit simulations',
    elements: 'Explorer starship · Tumbling asteroids · Orbiting satellite · Ringed planet',
    weightLabel: 'Ultra-light',
    swatchGradient: 'linear-gradient(180deg, #050816 0%, #0f172a 60%, #1e3a5f 100%)',
    swatchAccent: '#38bdf8',
  },
  {
    id: 'ocean-waves',
    name: 'Harbor Waves',
    category: 'outdoor',
    pairedTheme: 'sky-meadow',
    bestFor: 'Adventure quests, marine science & calm puzzles',
    elements: 'Sweeping lighthouse · Sailboat & captain · Leaping dolphin · Foam waves',
    weightLabel: 'Ultra-light',
    swatchGradient: 'linear-gradient(180deg, #0284c7 0%, #bae6fd 48%, #075985 100%)',
    swatchAccent: '#0ea5e9',
  },
  {
    id: 'desert-caravan',
    name: 'Golden Dunes',
    category: 'outdoor',
    pairedTheme: 'desert-gold',
    bestFor: 'History timelines, heritage quests & desert runners',
    elements: 'Trekking camel caravan · Palm oasis · Distant pyramids · Drifting sand',
    weightLabel: 'Ultra-light',
    swatchGradient: 'linear-gradient(180deg, #fef3c7 0%, #f59e0b 65%, #92400e 100%)',
    swatchAccent: '#d97706',
  },
  {
    id: 'lantern-twilight',
    name: 'Lantern Night',
    category: 'calm',
    pairedTheme: 'lantern-night',
    bestFor: 'Ramadan stories, astronomy & calm night adventures',
    elements: 'Swaying brass lanterns · Domes & minarets · Rooftop cat · Sky lanterns',
    weightLabel: 'Light',
    swatchGradient: 'linear-gradient(180deg, #0b132b 0%, #1c2541 64%, #3a506b 100%)',
    swatchAccent: '#f5b82e',
  },
  {
    id: 'snowfall-pine',
    name: 'Alpine Snowfall',
    category: 'calm',
    pairedTheme: 'nordic-studio',
    bestFor: 'Winter puzzles, cozy quizzes & focus timers',
    elements: 'Smoking timber cabin · Lantern hiker · Faceted Alps · Swirling snow',
    weightLabel: 'Ultra-light',
    swatchGradient: 'linear-gradient(180deg, #94a3b8 0%, #e2e8f0 56%, #475569 100%)',
    swatchAccent: '#be123c',
  },
  {
    id: 'forest-fireflies',
    name: 'Botanical Glade',
    category: 'calm',
    pairedTheme: 'mint-garden',
    bestFor: 'Biology & nature lessons, storybook quizzes & garden games',
    elements: 'Woodland deer · Arched footbridge · Red mushrooms · Glowing fireflies',
    weightLabel: 'Light',
    swatchGradient: 'linear-gradient(180deg, #064e3b 0%, #047857 58%, #022c22 100%)',
    swatchAccent: '#34d399',
  },
  {
    id: 'rainy-city',
    name: 'Night Rain Street',
    category: 'action',
    pairedTheme: 'solid-obsidian',
    bestFor: 'Detective mysteries, coding challenges & dark interactive apps',
    elements: 'Elevated commuter train · Umbrella walker · Glowing streetlamp · Rain ripples',
    weightLabel: 'Light',
    swatchGradient: 'linear-gradient(180deg, #090c14 0%, #1e293b 62%, #0f172a 100%)',
    swatchAccent: '#38bdf8',
  },
  {
    id: 'science-grid',
    name: 'Telemetry Lab',
    category: 'studio',
    pairedTheme: 'science-lab',
    bestFor: 'Cambridge STEM simulations, physics labs & interactive graphs',
    elements: 'Bubbling lab flask · Rotating DNA helix · Live oscilloscope · Bohr atom',
    weightLabel: 'Ultra-light',
    swatchGradient: 'linear-gradient(180deg, #f8fafc 0%, #e2e8f0 70%, #cbd5e1 100%)',
    swatchAccent: '#0f766e',
  },
  {
    id: 'tabletop-felt',
    name: 'Tournament Felt',
    category: 'studio',
    pairedTheme: 'tabletop-felt',
    bestFor: 'Card games, chess, word puzzles & strategy board games',
    elements: 'Fanned playing cards · Stacked tokens · Chess rook · Overhead brass lamp',
    weightLabel: 'Ultra-light',
    swatchGradient: 'linear-gradient(180deg, #14532d 0%, #0f5132 62%, #451a03 100%)',
    swatchAccent: '#f59e0b',
  },
];

export const COMPANION_SCENE_MAP: Record<CompanionSceneId, CompanionSceneSpec> =
  COMPANION_SCENES.reduce((acc, s) => {
    acc[s.id] = s;
    return acc;
  }, {} as Record<CompanionSceneId, CompanionSceneSpec>);

/**
 * Applies a chosen animated environment + paired CompanionKit palette to a
 * Code Studio project. Swaps/injects into existing code, or generates a crisp
 * playable canvas starter running that exact live environment when empty.
 */
export function applySceneThemeToProject(
  files: { html: string; css: string; js: string },
  scene: CompanionSceneSpec
): { files: { html: string; css: string; js: string }; createdStarter: boolean } {
  const hasCode = Boolean(files.html.trim() || files.css.trim() || files.js.trim());
  if (!hasCode) {
    return {
      createdStarter: true,
      files: {
        html: `<div class="stage-wrap">
  <header class="hud">
    <span class="hud-title">${scene.name}</span>
    <span class="hud-meta">Score <strong id="score">0</strong> · Best <strong id="best">0</strong> · Lives <strong id="lives">3</strong></span>
  </header>
  <div class="stage-box">
    <canvas id="game" tabindex="0"></canvas>
    <div id="overlay" class="overlay hidden">
      <h2 id="overTitle">Run Complete</h2>
      <p id="overSub">Press Space or click Play Again</p>
      <button id="replayBtn" type="button">Play Again</button>
    </div>
  </div>
</div>`,
        css: `* { box-sizing: border-box; }
html, body { margin: 0; width: 100%; height: 100%; background: var(--ck-bg); color: var(--ck-text); font-family: var(--ck-font); display: grid; place-items: center; padding: 14px; overflow: hidden; }
.stage-wrap { width: min(96vw, 860px); display: flex; flex-direction: column; gap: 10px; }
.hud { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 13px; font-variant-numeric: tabular-nums; }
.hud-title { font-weight: 700; font-family: var(--ck-font-display); }
.hud-meta { color: var(--ck-muted); }
.stage-box { position: relative; width: 100%; aspect-ratio: 16 / 9; }
canvas { display: block; width: 100%; height: 100%; border-radius: var(--ck-radius, 8px); border: 1px solid var(--ck-border); touch-action: none; outline: none; }
.overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; background: rgba(10,15,26,0.72); backdrop-filter: blur(3px); border-radius: var(--ck-radius, 8px); color: #f8fafc; }
.overlay.hidden { display: none; }
.overlay h2 { margin: 0; font-size: 24px; }
.overlay p { margin: 0 0 6px; font-size: 13px; color: #cbd5e1; }
.overlay button { background: var(--ck-accent); color: var(--ck-accent-ink); border: none; border-radius: var(--ck-radius, 8px); padding: 8px 18px; font-weight: 700; cursor: pointer; }`,
        js: `CompanionKit.theme.apply('${scene.pairedTheme}');
const canvas = document.getElementById('game');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const livesEl = document.getElementById('lives');
const overlay = document.getElementById('overlay');
const overTitle = document.getElementById('overTitle');
const overSub = document.getElementById('overSub');
const replayBtn = document.getElementById('replayBtn');
const W = 720, H = 405;
const { ctx } = CompanionKit.game.setupCanvas(canvas, { width: W, height: H });
const best = CompanionKit.game.bestScore('scene-${scene.id}');
const input = CompanionKit.game.input(canvas, { width: W, height: H });

let elapsed = 0, score = 0, lives = 3, active = true;
const player = { x: W * 0.5, y: H - 44, r: 17 };
const star = { x: W * 0.3, y: -18, vy: 150, kind: 'star' };

function sync() {
  scoreEl.textContent = String(score);
  bestEl.textContent = String(best.get());
  livesEl.textContent = String(lives);
}
function spawn() {
  star.x = 40 + Math.random() * (W - 80);
  star.y = -18;
  star.vy = Math.min(350, 150 + score * 1.4);
  star.kind = score > 0 && score % 40 === 0 ? 'gem' : 'star';
}
function restart() {
  score = 0; lives = 3; active = true;
  player.x = W * 0.5;
  overlay.classList.add('hidden');
  sync(); spawn();
}
replayBtn.addEventListener('click', restart);
window.addEventListener('keydown', (e) => {
  if (!active && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); restart(); }
});
canvas.addEventListener('pointermove', (e) => {
  if (!active) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width > 0) player.x = ((e.clientX - rect.left) / rect.width) * W;
});

sync();
CompanionKit.game.loop((dt) => {
  elapsed += dt;
  if (active) {
    if (input.left) player.x -= 390 * dt;
    if (input.right) player.x += 390 * dt;
    player.x = Math.max(24, Math.min(W - 24, player.x));

    star.y += star.vy * dt;
    if (Math.hypot(star.x - player.x, star.y - player.y) < player.r + 17) {
      score += star.kind === 'gem' ? 20 : 10;
      best.set(score);
      CompanionKit.fx.play(star.kind === 'gem' ? 'star' : 'correct');
      sync(); spawn();
    } else if (star.y > H + 20) {
      lives -= 1;
      CompanionKit.fx.play('tryAgain');
      sync();
      if (lives <= 0) {
        active = false;
        overTitle.textContent = 'Game Over';
        overSub.textContent = 'Score ' + score + ' · Best ' + best.get();
        overlay.classList.remove('hidden');
      } else {
        spawn();
      }
    }
  }

  CompanionKit.scene.draw(ctx, W, H, '${scene.id}', elapsed);
  if (active) {
    CompanionKit.assets.drawSprite(ctx, star.kind, star.x, star.y, 28, {
      color: star.kind === 'gem' ? '#38bdf8' : '#f5b82e',
    });
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.35)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
});`,
      },
    };
  }

  let nextJs = files.js;

  // 1. Slide Deck projects (`CompanionKit.deck.mount(...)`): update deck theme, backdropScene, and cover scene cleanly
  if (/CompanionKit\.deck\.mount\s*\(/.test(nextJs)) {
    // Strip any previously appended document.body mount that shouldn't sit outside the deck
    nextJs = nextJs.replace(/\n?CompanionKit\.scene\.mount\(\s*document\.body[\s\S]*?\);\s*/g, '\n');
    if (/\btheme\s*:\s*['"][^'"]+['"]/.test(nextJs)) {
      nextJs = nextJs.replace(/(\btheme\s*:\s*)['"][^'"]+['"]/, `$1'${scene.pairedTheme}'`);
    } else {
      nextJs = nextJs.replace(
        /(CompanionKit\.deck\.mount\s*\(\s*[^,]+,\s*\{)/,
        `$1\n  theme: '${scene.pairedTheme}',`
      );
    }
    if (/\bbackdropScene\s*:\s*['"][^'"]+['"]/.test(nextJs)) {
      nextJs = nextJs.replace(/(\bbackdropScene\s*:\s*)['"][^'"]+['"]/, `$1'${scene.id}'`);
    } else {
      nextJs = nextJs.replace(
        /(CompanionKit\.deck\.mount\s*\(\s*[^,]+,\s*\{)/,
        `$1\n  backdropScene: '${scene.id}',`
      );
    }
    if (/\bscene\s*:\s*['"][^'"]+['"]/.test(nextJs)) {
      nextJs = nextJs.replace(/(\bscene\s*:\s*)['"][^'"]+['"]/, `$1'${scene.id}'`);
    } else {
      nextJs = nextJs.replace(/(\bslides\s*:\s*\[\s*\{)/, `$1\n      scene: '${scene.id}',`);
    }
    return {
      createdStarter: false,
      files: { ...files, js: nextJs.trim() },
    };
  }

  // 2. Worksheet projects (`CompanionKit.worksheet.mount(...)`): update theme token cleanly
  if (/CompanionKit\.worksheet\.mount\s*\(/.test(nextJs)) {
    nextJs = nextJs.replace(/\n?CompanionKit\.scene\.mount\(\s*document\.body[\s\S]*?\);\s*/g, '\n');
    if (/\btheme\s*:\s*['"][^'"]+['"]/.test(nextJs)) {
      nextJs = nextJs.replace(/(\btheme\s*:\s*)['"][^'"]+['"]/, `$1'${scene.pairedTheme}'`);
    } else {
      nextJs = nextJs.replace(
        /(CompanionKit\.worksheet\.mount\s*\(\s*[^,]+,\s*\{)/,
        `$1\n  theme: '${scene.pairedTheme}',`
      );
    }
    return {
      createdStarter: false,
      files: { ...files, js: nextJs.trim() },
    };
  }

  // 3. Games, Quizzes & Interactive Web Apps
  if (/CompanionKit\.theme\.apply\(\s*['"][^'"]+['"]\s*\)/.test(nextJs)) {
    nextJs = nextJs.replace(
      /CompanionKit\.theme\.apply\(\s*['"][^'"]+['"]\s*\)/g,
      `CompanionKit.theme.apply('${scene.pairedTheme}')`
    );
  } else {
    nextJs = `CompanionKit.theme.apply('${scene.pairedTheme}');\n${nextJs}`;
  }

  if (/CompanionKit\.scene\.draw\([^)]*['"][^'"]+['"]/.test(nextJs)) {
    nextJs = nextJs.replace(
      /(CompanionKit\.scene\.draw\([^,]+,[^,]+,[^,]+,\s*)['"][^'"]+['"]/g,
      `$1'${scene.id}'`
    );
  } else if (/\b(?:SCENE_ID|sceneId)\s*=\s*['"][^'"]+['"]/.test(nextJs)) {
    nextJs = nextJs.replace(
      /(\b(?:SCENE_ID|sceneId)\s*=\s*)['"][^'"]+['"]/g,
      `$1'${scene.id}'`
    );
  } else if (/CompanionKit\.scene\.mount\([^)]*['"][^'"]+['"]/.test(nextJs)) {
    nextJs = nextJs.replace(
      /(CompanionKit\.scene\.mount\([^,]+,\s*)['"][^'"]+['"]/g,
      `$1'${scene.id}'`
    );
  } else if (/CompanionKit\.assets\.drawBackdrop\([\s\S]*?\)/.test(nextJs)) {
    nextJs = nextJs.replace(
      /CompanionKit\.assets\.drawBackdrop\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*['"][^'"]+['"]\s*\)/g,
      `CompanionKit.scene.draw($1, $2, $3, '${scene.id}', performance.now() / 1000)`
    );
  } else {
    nextJs = `${nextJs}\nCompanionKit.scene.mount(document.body, '${scene.id}', { lite: true });`;
  }

  return {
    createdStarter: false,
    files: { ...files, js: nextJs },
  };
}
