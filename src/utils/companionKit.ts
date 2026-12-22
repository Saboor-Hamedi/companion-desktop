/**
 * @file src/utils/companionKit.ts
 * Public entry point & AI Agent API brief for `window.CompanionKit`.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
export {
  ADAB_MANNERS,
  COMPANION_THEMES,
  DAILY_DUAS,
  FIVE_PILLARS,
  HIJAIYAH_LETTERS,
  WUDU_STEPS,
  type AdabItem,
  type CompanionThemeId,
  type CompanionThemeTokens,
  type DailyDuaItem,
  type HijaiyahLetter,
  type PillarItem,
  type WuduStepItem,
} from './companionKitData.ts';
export { buildCompanionKitRuntimeScript } from './companionKitRuntime.ts';

/**
 * Concise, high-signal API reference injected into the Code Studio AI Agent's
 * system prompt so it delegates themes, modals, HUD, audio FX, datasets, and
 * mobile touch/canvas setup to `window.CompanionKit` instead of writing boilerplate.
 */
export function buildCompanionKitAgentBrief(): string {
  return [
    'BUILT-IN COMPANION GAME & LESSON SDK (`window.CompanionKit` — auto-injected offline, zero external assets):',
    'PREFER `window.CompanionKit` so you spend tokens on fun gameplay/mechanics instead of boilerplate themes, modals, HUDs, audio, or Arabic letter lists:',
    '- **Themes (`CompanionKit.theme`)**: Call `CompanionKit.theme.apply("mint-garden" | "lantern-night" | "desert-gold" | "sky-meadow" | "paper-study")` at startup. Sets accessible CSS variables (`--ck-bg`, `--ck-bg-grad`, `--ck-surface`, `--ck-border`, `--ck-text`, `--ck-muted`, `--ck-accent`, `--ck-accent-2`) and kid-friendly Arabic/Latin typography.',
    '- **Instant Modals & HUD (`CompanionKit.ui`)**:',
    '  * Top HUD bar: `const hud = CompanionKit.ui.hud({ label: "Iqra Runner", score: 0, stars: 0, lives: 3, streak: 0, progress: 0, onPause, onReset });` update anytime via `hud.set({ score, streak, lives, progress })`.',
    '  * Start modal: `CompanionKit.ui.showStart({ title, subtitle, mascot: "rafi", mood: "wave", controlsHint: "Tap or Space to jump", onStart });`',
    '  * Victory / Game Over modal: `CompanionKit.ui.showEnd({ title, subtitle, score, bestScore, stars: 3, won: true, mascot: "rafi", onReplay });`',
    '  * Info/Pause modal & Toast: `CompanionKit.ui.showModal({ title, body, mascot: "nuri", onClose })`, `CompanionKit.ui.toast("MashaAllah!", "success")`.',
    '- **Offline Sound & Reward FX (`CompanionKit.fx`)**:',
    '  * Synthesized Web Audio (auto-synced with HUD mute): `CompanionKit.fx.play("correct" | "tryAgain" | "jump" | "star" | "tap" | "win")`.',
    '  * Juice & Voice: `CompanionKit.fx.confetti()`, `CompanionKit.fx.starBurst(x, y)`, `CompanionKit.fx.floatText("+10", x, y)`, `CompanionKit.fx.speak("أَسَد", "ar-SA")`.',
    '- **Verified Islamic & Kids Datasets (`CompanionKit.data`)** — ALWAYS use these instead of hand-typing Arabic letters or Duas:',
    '  * `CompanionKit.data.hijaiyah()` → all 28 letters (`{ char, name, sound, fatha, kasra, damma, word, meaning }`).',
    '  * `CompanionKit.data.duas()` → 8 daily Duas (`{ id, title, arabic, transliteration, meaning }`).',
    '  * `CompanionKit.data.wudu()` → 8 ordered Wudu steps (`{ step, title, arabic, tip }`).',
    '  * `CompanionKit.data.pillars()` → 5 Pillars (`{ order, name, arabic, meaning }`).',
    '  * `CompanionKit.data.adab()` → 8 Islamic Manners (`{ id, title, phrase, arabic, when }`).',
    '  * Helpers: `CompanionKit.data.shuffle(list)`, `CompanionKit.data.pickRandom(list, count)`.',
    '- **Canvas, Loop, Touch & Best Score (`CompanionKit.game`)**:',
    '  * `const stage = CompanionKit.game.setupCanvas("game", { width: 800, height: 450 });` → HiDPI auto-fitted `{ canvas, ctx, width, height }`.',
    '  * `const loop = CompanionKit.game.loop((dt) => { ... }); loop.start();` (clamped `dt`, `.pause()`, `.resume()`, `.stop()`).',
    '  * `CompanionKit.game.touchControls({ mode: "jump" | "lr" | "lr-jump", actionLabel: "JUMP", onLeft, onRight, onAction });`',
    '  * `const best = CompanionKit.game.saveBest("my-game-id", score, stars);` / `CompanionKit.game.loadBest("my-game-id")`.',
  ].join('\n');
}
