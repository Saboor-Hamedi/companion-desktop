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
export {
  COMPANION_SCENES,
  COMPANION_SCENE_MAP,
  drawCompanionScene,
  type CompanionSceneId,
  type CompanionSceneSpec,
  type SceneCategory,
  type SceneDrawOptions,
} from './companionScenes.ts';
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
    '- **12 Studio-Grade Genre-Matched Themes (`CompanionKit.theme`)**: ALWAYS pick the theme that fits the exact activity genre — NEVER default every app to the same palette:',
    '  * `"slate-pro"` — Cambridge exams, academic slide decks, analytical tools & structured templates (crisp Swiss white + cobalt).',
    '  * `"solid-obsidian"` — Executive pitch decks, modern software demos & minimalist dark tools (matte obsidian + electric sky).',
    '  * `"paper-study"` — Printable worksheets, textbooks, literature lessons, reading notes & flashcards (warm archival paper + serif display).',
    '  * `"nordic-studio"` — Micro-sites, product showcases, timers, calculators & clean utilities (Scandinavian off-white + vermilion).',
    '  * `"mint-garden"` — Primary school quizzes, vocabulary builders, biology & friendly guided lessons (botanical mint + emerald).',
    '  * `"sky-meadow"` — Classroom games, math drills, geography maps & interactive learning paths (morning sky + cerulean).',
    '  * `"science-lab"` — Physics, chemistry & biology simulations, interactive graphs & STEM labs (precision lab white + telemetry amber).',
    '  * `"arcade-midnight"` — Fast 2D action games, space shooters, dodge runners & reflex challenges (deep navy + sky/gold, zero neon-purple slop).',
    '  * `"tabletop-felt"` — Card games, chess, board games, memory matching & word puzzles (tournament felt green + brass gold).',
    '  * `"retro-pixel"` — Retro platformers, brick breakers, snake, maze runners & classic 8-bit arcade (CRT charcoal + tangerine/lime + sharp 4px corners).',
    '  * `"desert-gold"` — History timelines, Arabic & Islamic heritage quests, storytelling & cultural lessons (parchment + saffron gold).',
    '  * `"lantern-night"` — Astronomy, night runners, Ramadan stories & starry exploration quests (twilight navy + lantern gold).',
    '  * Helpers: `CompanionKit.theme.apply(id)`, `CompanionKit.theme.forActivity(kind)` (auto-matches genre), `CompanionKit.theme.catalog()` (all 12 themes). Sets `--ck-bg`, `--ck-surface`, `--ck-surface-soft`, `--ck-border`, `--ck-text`, `--ck-muted`, `--ck-accent`, `--ck-accent-2`, `--ck-radius`, `--ck-font-display`, `--ck-font`.',
    '- **Instant Modals & HUD (`CompanionKit.ui`)**: `hud({ label, score, stars, lives, streak, progress, onPause, onReset })`, `showStart({ title, subtitle, mascot: "rafi"|"nuri"|false, controlsHint, onStart })` (use `mascot: false` for adult/exam/pro tools), `showEnd({ title, subtitle, score, bestScore, stars, won, mascot, onReplay })`, `showModal(...)`, `toast(...)`.',
    '- **Offline Sound & Reward FX (`CompanionKit.fx`)**: `play("correct"|"tryAgain"|"jump"|"star"|"tap"|"win")`, `confetti()`, `starBurst(x, y)`, `floatText("+10", x, y)`, `speak(text, "en-US"|"ar-SA")`.',
    '- **Built-In Subject Data Packs (`CompanionKit.data`)** — use ONLY the pack matching the user’s topic (NEVER inject Islamic data into unrelated Cambridge/math/science apps):',
    '  * Cambridge & General: `english()`, `science()`, `math()`, `makeMathQuiz({ stage: 1..8, topic: "mixed"|"add"|"sub"|"multiply"|"divide", count: 10 })`, `geography()`.',
    '  * Optional Arabic & Islamic (only when requested): `hijaiyah()` (28 letters), `duas()`, `wudu()`, `pillars()`, `adab()`.',
    '  * Helpers: `shuffle(list)`, `pickRandom(list, count)`.',
    '- **Canvas, Loop, Input, Touch & Best Score (`CompanionKit.game`)**: `setupCanvas("game", { width, height })` (returns `{ canvas, ctx, width, height, resize }` with HiDPI scaling & `roundRect` polyfill), `loop((dt) => ...)` (auto-starts at clamped `dt <= 0.05s`; supports `.pause()`, `.resume()`, `.stop()`), `input("game", { width, height })` (returns live `{ left, right, up, down, action, pointerDown, x, y }` with automatic `preventDefault` on Arrows/Space), `touchControls({ mode: "jump"|"lr"|"lr-jump", actionLabel, onLeft, onRight, onAction })`, `bestScore(id)` (`{ get(), set(score, stars?) }`), `saveBest(id, score, stars)`, `loadBest(id)`.',
    '- **Studio-Grade Animated PowerPoint Decks with Real `.pptx` (Animated GIFs + OOXML Transitions) & `.pdf` Download (`CompanionKit.deck`)** — ALWAYS use for PowerPoint, PPT, presentations, pitch decks, and lecture slides (NEVER make plain markdown bullet slides!):',
    '  * `CompanionKit.deck.mount("app", { title, subtitle, author, theme, backdropScene, transition: "slide"|"fade"|"zoom", slides: [...] })` — automatically renders a real PowerPoint studio with left slide filmstrip, animated transitions, fullscreen Present mode, Auto-Play, high-res widescreen `.pdf` download, and real `.pptx` download with embedded looping animated GIFs + native PowerPoint slide transitions & staggered entrance animations.',
    '  * To switch a deck’s living theme, update `theme`, `backdropScene`, and slide `scene` inside `CompanionKit.deck.mount(...)` — NEVER append `CompanionKit.scene.mount(document.body)` outside a deck.',
    '  * Rich Visual Layouts (MIX at least 5–6 different layouts per deck): `"title"` (add `scene` or `illustration` for a living animated cover!), `"split"` (cards left + animated `illustration`, `scene`, `chart`, `image`, or `gif` right), `"timeline"` (`steps: [{ step: "01", title, detail }]`), `"chart"` (`chart: { type: "bar"|"donut"|"line"|"progress", title, unit, data: [{ label, value }] }`), `"two-column"`, `"comparison"`, `"stats"`, `"table"`, `"quote"`, `"quiz"`, `"summary"`, `"bullets"` (auto-styled as visual numbered cards).',
    '  * Built-in Animated Motion Graphics (`slide.illustration` — smooth looping animations in browser, REAL animated GIFs in downloaded `.pptx`, and crisp artwork in `.pdf`): `"photosynthesis"`, `"solar-system"`, `"dna-helix"`, `"growth-rocket"`, `"circuit-ai"`, `"water-cycle"`, `"world-map"`, `"geometry-prism"`, `"team-collaboration"`, `"financial-growth"`. You can also attach `slide.scene` (any of the 12 live environments!) or `slide.image` / `slide.gif` + `imageCaption`.',
    '- **Printable & Auto-Graded Worksheets / Exams (`CompanionKit.worksheet`)** — ALWAYS use for worksheets, Cambridge papers, exams, homework sheets:',
    '  * `CompanionKit.worksheet.mount("app", { title, subject, stage, duration, instructions, theme, sections: [...] })` with section types: `"callout"`, `"mcq"`, `"fill"`, `"matching"`, `"short-answer"`, `"table"`.',
    '- **Vector Icons, Sprites & Scene Backdrops (`CompanionKit.assets`)**: `icon(name, { size, color })`, `drawBackdrop(ctx, w, h, "meadow"|"space"|"desert"|"lab"|"classroom")`, `drawSprite(ctx, "star"|"gem"|"coin"|"heart"|"planet", x, y, size, { color })`.',
    '- **12 Live Illustrated Environments (`CompanionKit.scene` — lightweight procedural 2D Canvas, zero external assets)**: Use for living game worlds, atmospheric backdrops & animated scenes instead of flat solid colors:',
    '  * IDs: `"meadow-clouds"` (shaded clouds, spinning windmill, walking explorer & butterflies), `"highway-rush"` (3D sunset road, passing pines/streetlamps & cruising sports car), `"volcano-embers"` (smoking caldera, flowing lava river, torch explorer & embers), `"deep-space"` (starfield, ringed planet, satellite, asteroids & gliding starship), `"ocean-waves"` (lighthouse beam, sailboat, leaping dolphin & sea waves), `"desert-caravan"` (pyramids, trekking camel caravan & palm oasis), `"lantern-twilight"` (crescent moon, domes/minarets, floating sky-lanterns, rooftop cat & swaying brass lanterns), `"snowfall-pine"` (Alpine peaks, smoking timber cabin, winter walker & snow), `"forest-fireflies"` (sunbeams, wooden footbridge, woodland deer, mushrooms & fireflies), `"rainy-city"` (lit skyline, passing commuter train, umbrella walker & rain splashes), `"science-grid"` (oscilloscope, bubbling Erlenmeyer flask, rotating DNA helix & atom orbitals), `"tabletop-felt"` (woven felt, fanned playing cards, chip stacks & chess rook).',
    '  * Inside a 2D canvas loop: `CompanionKit.scene.draw(ctx, width, height, "highway-rush", elapsedSec, { lite: false })`.',
    '  * Behind any HTML quiz/page: `const bg = CompanionKit.scene.mount(document.body, "meadow-clouds", { lite: true })` (auto-pauses when hidden; supports `bg.setScene(id)`, `bg.pause()`, `bg.destroy()`).',
  ].join('\n');
}

/**
 * Concise, uncompromising craft constitution injected into Code Studio build/edit
 * prompts so generated games, simulations, decks, worksheets, and tools look
 * deliberately human-designed (Solid-Kit Swiss precision) — NEVER generic AI slop.
 */
export function buildAntiSlopCraftBrief(): string {
  return [
    'DESIGN CRAFT & ANTI-AI-SLOP CONSTITUTION (STRICTLY ENFORCED):',
    '- **Zero Generic AI Clichés**: NEVER use purple-indigo-pink neon SaaS gradients, floating glassmorphism card stacks, emoji soup (`🚀✨🎉🔥`), `// 01_HEADER` pseudo-code prefixes, decorative pulsing green dots, thick left accent stripes (`border-l-4`), or hollow marketing fluff ("Welcome to my interactive app!").',
    '- **Zero-Pill Metadata**: Render static metadata (scores, tags, dates, question numbers, stages) as crisp unboxed typography with `·` separators and `font-variant-numeric: tabular-nums` — never wrap labels in colored pill capsules.',
    '- **60-30-10 Color Discipline**: Use the chosen `CompanionKit.theme` tokens (`--ck-bg`, `--ck-surface`, `--ck-border`, `--ck-text`, `--ck-muted`, `--ck-accent`). 60% calm canvas, 30% clean single-elevation surfaces with crisp 1px hairline borders, 10% focused accent strictly on primary CTAs & active states.',
    '- **Full-Viewport Spatial Presence**: Never shrink desktop apps into a cramped 300px box floating in emptiness. Games fill the stage (`aspect-ratio: 16/9` up to `920px+` or full viewport); simulations use a clean 2-zone split (65% interactive stage + 35% labeled controls with units); worksheets & decks use real editorial proportions.',
    '- **Tactile Gameplay & Micro-Craft**: Every control must have a real handler (zero dead buttons). Games need crisp HiDPI canvas drawing, layered backdrops, immediate input response (keyboard + pointer/touch), hit/score feedback (particles, float text, sound via `CompanionKit.fx`), clean pause/restart with full state reset, and clear visual contrast.',
    '- **Authentic Subject Depth**: Write real, accurate questions, diagrams, formulas, speaker notes, and explanations — zero Lorem Ipsum, zero stub comments, zero repetitive filler.',
  ].join('\n');
}
