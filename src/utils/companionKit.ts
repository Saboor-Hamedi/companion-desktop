/**
 * @file src/utils/companionKit.ts
 * Public entry point & AI Agent API brief for `window.CompanionKit`.
 * Universal Learning, Cambridge Curriculum, Games & Interactive Templates SDK.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
export {
  ADAB_MANNERS,
  CAMBRIDGE_ENGLISH,
  CAMBRIDGE_MATH,
  CAMBRIDGE_SCIENCE,
  COMPANION_THEMES,
  DAILY_DUAS,
  FIVE_PILLARS,
  HIJAIYAH_LETTERS,
  WORLD_GEOGRAPHY,
  WUDU_STEPS,
  type AdabItem,
  type CambridgeEnglishItem,
  type CambridgeMathConcept,
  type CambridgeScienceItem,
  type CompanionThemeId,
  type CompanionThemeTokens,
  type DailyDuaItem,
  type GeographyItem,
  type HijaiyahLetter,
  type PillarItem,
  type WuduStepItem,
} from './companionKitData.ts';
export { buildCompanionKitRuntimeScript } from './companionKitRuntime.ts';

/**
 * Concise, high-signal API reference injected into the Code Studio AI Agent's
 * system prompt so it delegates themes, modals, HUD, audio FX, datasets, and
 * mobile touch/canvas setup to `window.CompanionKit` across ANY subject
 * (Cambridge Math/Science/English, interactive templates, games, or Islamic/Arabic).
 */
export function buildCompanionKitAgentBrief(): string {
  return [
    'BUILT-IN COMPANION LEARNING, GAMES & TEMPLATES SDK (`window.CompanionKit` — auto-injected offline, zero external assets):',
    'PREFER `window.CompanionKit` across ALL lessons, Cambridge curriculum activities, quizzes, interactive templates, and games so you focus on core interactivity instead of boilerplate:',
    '- **Themes (`CompanionKit.theme`)**: Call `CompanionKit.theme.apply(theme)` at startup:',
    '  * `"slate-pro"` (crisp Cambridge exams, worksheets, interactive tools & templates), `"paper-study"` (warm reading/flashcards/notes), `"sky-meadow"` & `"mint-garden"` (friendly lessons & learning games), `"desert-gold"` (warm stories/quests), `"lantern-night"` (arcade/space/night themes).',
    '  * Sets accessible CSS tokens (`--ck-bg`, `--ck-bg-grad`, `--ck-surface`, `--ck-border`, `--ck-text`, `--ck-muted`, `--ck-accent`, `--ck-accent-2`) and Latin + Arabic typography.',
    '- **Instant Modals & HUD (`CompanionKit.ui`)**:',
    '  * Top HUD bar: `const hud = CompanionKit.ui.hud({ label, score: 0, stars: 0, lives: 3, streak: 0, progress: 0, onPause, onReset });` update via `hud.set({ score, streak, lives, progress })`.',
    '  * Start modal: `CompanionKit.ui.showStart({ title, subtitle, mascot: "rafi" | "nuri" | false, controlsHint, onStart });` (pass `mascot: false` for clean adult/exam/template apps).',
    '  * Victory / End modal: `CompanionKit.ui.showEnd({ title, subtitle, score, bestScore, stars: 3, won: true, mascot: "rafi" | false, onReplay });`',
    '  * Info/Pause modal & Toast: `CompanionKit.ui.showModal({ title, body, mascot, onClose })`, `CompanionKit.ui.toast("Great job!", "success")`.',
    '- **Offline Sound & Reward FX (`CompanionKit.fx`)**:',
    '  * Synthesized Web Audio (auto-synced with HUD mute): `CompanionKit.fx.play("correct" | "tryAgain" | "jump" | "star" | "tap" | "win")`.',
    '  * Juice & Voice: `CompanionKit.fx.confetti()`, `CompanionKit.fx.starBurst(x, y)`, `CompanionKit.fx.floatText("+10", x, y)`, `CompanionKit.fx.speak(text, "en-US" | "ar-SA")`.',
    '- **Built-In Subject Data Packs (`CompanionKit.data`)** — use the pack that matches the user’s topic (NEVER inject Islamic data into unrelated Cambridge/math/science apps):',
    '  * Cambridge & General: `CompanionKit.data.english()` (vocab/grammar), `CompanionKit.data.science()` (Cambridge Science Q&A), `CompanionKit.data.math()` (formulas/concepts), `CompanionKit.data.makeMathQuiz({ stage: 1..8, topic: "mixed"|"add"|"sub"|"multiply"|"divide", count: 10 })`, `CompanionKit.data.geography()`.',
    '  * Optional Arabic & Islamic (only when requested): `CompanionKit.data.hijaiyah()` (28 letters), `.duas()`, `.wudu()`, `.pillars()`, `.adab()`.',
    '  * Helpers: `CompanionKit.data.shuffle(list)`, `CompanionKit.data.pickRandom(list, count)`.',
    '- **Canvas, Loop, Touch & Best Score (`CompanionKit.game`)**:',
    '  * `const stage = CompanionKit.game.setupCanvas("game", { width: 800, height: 450 });` → HiDPI auto-fitted `{ canvas, ctx, width, height }`.',
    '  * `const loop = CompanionKit.game.loop((dt) => { ... }); loop.start();` (clamped `dt`, `.pause()`, `.resume()`, `.stop()`).',
    '  * `CompanionKit.game.touchControls({ mode: "jump" | "lr" | "lr-jump", actionLabel: "JUMP", onLeft, onRight, onAction });`',
    '  * `const best = CompanionKit.game.saveBest("my-app-id", score, stars);` / `CompanionKit.game.loadBest("my-app-id")`.',
    '- **Interactive Slide Decks with Real `.pptx` & PDF Export (`CompanionKit.deck`)** — ALWAYS use this whenever the user asks for a PowerPoint, PPT, presentation, lecture deck, or lesson slides:',
    '  * `CompanionKit.deck.mount("app", { title, subtitle, author, theme: "slate-pro"|"paper-study"|"mint-garden"|"lantern-night", slides: [...] });`',
    '  * Built-in 16:9 stage, keyboard nav, Slides overview grid, speaker `notes`, interactive quiz slides, **Print / PDF**, and **Export `.pptx`** (downloads a real editable PowerPoint file!).',
    '  * Supported slide `layout`s: `"title"`, `"bullets"`, `"two-column"` (`leftTitle`, `leftItems`, `rightTitle`, `rightItems`), `"comparison"`, `"stats"` (`stats: [{ value, label }]`), `"table"` (`table: { headers, rows }`), `"quote"` (`quote`, `attribution`), `"quiz"` (`question`, `options`, `answer`), `"summary"`. Optional `kicker`, `icon`, `notes`.',
    '- **Printable & Auto-Graded Worksheets / Exams (`CompanionKit.worksheet`)** — ALWAYS use this whenever the user asks for a printable worksheet, Cambridge test paper, exam template, homework sheet, or rubric:',
    '  * `CompanionKit.worksheet.mount("app", { title, subject, stage, duration, instructions, theme: "paper-study"|"slate-pro", sections: [...] });`',
    '  * Built-in **Check Answers**, **Answer Key** teacher toggle, **Reset**, and clean A4 **Print / PDF** formatting.',
    '  * Section `type`s: `"callout"` (`body`), `"mcq"` (`items: [{ prompt, options, answer, explanation }]`), `"fill"` (`items: [{ prompt, answer }]`), `"matching"` (`pairs: [{ left, right }]`), `"short-answer"` (`items: [{ prompt, answer }]`), `"table"` (`table: { headers, rows }`).',
    '- **Vector Icons, Sprites & Scene Backdrops (`CompanionKit.assets`)** — use for crisp offline visuals instead of rough hand-drawn shapes:',
    '  * `CompanionKit.assets.icon("atom"|"dna"|"microscope"|"planet"|"rocket"|"flask"|"book"|"compass"|"globe"|"calculator"|"trophy"|"star"|"heart"|"shield"|"gem"|"coin"|"lightning"|"flame"|"leaf"|"sun"|"moon"|"clock"|"crown"|"target", { size: 24, color })` → crisp SVG.',
    '  * Canvas helpers: `CompanionKit.assets.drawBackdrop(ctx, w, h, "meadow"|"space"|"desert"|"lab"|"classroom")` and `CompanionKit.assets.drawSprite(ctx, "star"|"gem"|"coin"|"heart"|"planet", x, y, size, { color })`.',
  ].join('\n');
}
