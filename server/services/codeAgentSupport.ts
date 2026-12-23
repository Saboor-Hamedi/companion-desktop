/**
 * @file server/services/codeAgentSupport.ts
 * Shared types, diagnostics helpers, intent classification, prompt builders,
 * and smart context budgeting for the Code Studio AI Agent.
 * Extracted from `codeAgent.ts` so every module stays strictly <= 700 lines.
 */
import vm from 'node:vm';
import type { SelectedPreviewElement, StudioProjectFiles } from '../../src/types/index.ts';
import {
  buildAgentErrorReport,
  type StudioDiagnostic,
  type StudioRuntimeError,
} from '../../src/utils/studioDiagnostics.ts';
import {
  summarizeStudioArchitecture,
  type StudioToolExecutionLog,
  type StudioToolFile,
} from '../../src/utils/studioTools.ts';
import {
  buildVerifiedWorkspaceFacts,
  compressConversationHistory,
} from './agentContextUtils.ts';
import {
  findPromptMatchingLines,
  formatSelectedElementContext,
} from './editContextHelper.ts';
import {
  buildAntiSlopCraftBrief,
  buildCompanionKitAgentBrief,
} from '../../src/utils/companionKit.ts';
import { buildMascotAgentBrief } from '../../src/utils/mascots.ts';
import {
  ADVISORY_QUESTION_RE,
  DEBUG_INTENT_RE,
  EXPLICIT_APPLY_VERB_RE,
  FRESH_DELIVERABLE_BUILD_RE,
  GREETING_ONLY_RE,
  INJECTED_SCRIPT_SRC_RE,
  INJECTED_STYLE_LINK_RE,
  MENTIONS_CSS_RE,
  MENTIONS_HTML_RE,
  MENTIONS_JS_RE,
  MUTATION_VERB_RE,
  QUESTION_INTENT_RE,
  REASONING_MODEL_RE,
  REBUILD_FROM_SCRATCH_RE,
  REFERENCES_EXISTING_PROJECT_RE,
  REFERENCES_POST_RE,
  WRITE_POST_INTENT_RE,
} from './agentRegex.ts';

export const MAX_HISTORY_TURNS = 6;
export const MAX_HISTORY_TURN_CHARS = 550;
export const MAX_EDIT_FILE_CONTEXT_CHARS = 64000;
export const MAX_DEBUG_FILE_CONTEXT_CHARS = 72000;
export const MAX_POST_CONTEXT_CHARS = 12000;
export const MAX_POST_EXCERPT_CHARS = 800;

export interface CodeAgentUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface CodeAgentRequest {
  prompt: string;
  productType?: string;
  activeFile?: StudioToolFile;
  currentFiles?: StudioProjectFiles;
  runtimeErrors?: string[];
  structuredErrors?: StudioRuntimeError[];
  diagnostics?: StudioDiagnostic[];
  mode?: 'auto' | 'debug' | 'edit' | 'build';
  model?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  postContext?: { title: string; content: string };
  selectedElement?: SelectedPreviewElement;
}

export interface CodeAgentPostUpdate {
  title?: string;
  category?: string;
  content?: string;
}

export interface CodeAgentResult {
  html: string;
  css: string;
  js: string;
  summary: string;
  title?: string;
  post?: CodeAgentPostUpdate;
  changed: boolean;
  toolLog: StudioToolExecutionLog[];
  changes?: AgentChangeDiff[];
  usage?: CodeAgentUsage;
}

export interface AgentChangeDiff {
  id: string;
  label: string;
  file?: StudioToolFile | 'title' | 'body';
  startLine?: number;
  endLine?: number;
  added: number;
  removed: number;
  lines: string[]; // prefixed with '+ ', '- ', or '  '
}

export type CodeAgentStreamEvent =
  | { type: 'status'; label: string }
  | { type: 'reasoning_delta'; delta: string }
  | { type: 'text_delta'; delta: string }
  | { type: 'tool_start'; tool: string; file?: StudioToolFile; label: string }
  | {
      type: 'file_update';
      file: StudioToolFile;
      content: string;
      detail: string;
      ok: boolean;
      streaming?: boolean;
    }
  | {
      type: 'post_update';
      title?: string;
      category?: string;
      content?: string;
      detail?: string;
      streaming?: boolean;
    }
  | { type: 'change_diff'; change: AgentChangeDiff }
  | { type: 'tool_done'; tool: string; file?: StudioToolFile; ok: boolean; detail: string }
  | { type: 'done'; result: CodeAgentResult }
  | { type: 'error'; message: string };

/** Computes a fast, accurate line diff (`+N`, `-M`, and compact hunks) using bounded LCS. */
export function buildCompactDiff(
  label: string,
  before: string,
  after: string,
  file?: StudioToolFile | 'title' | 'body'
): AgentChangeDiff {
  const bLines = before ? before.replace(/\r\n/g, '\n').split('\n') : [];
  const aLines = after ? after.replace(/\r\n/g, '\n').split('\n') : [];

  let start = 0;
  while (start < bLines.length && start < aLines.length && bLines[start] === aLines[start]) {
    start++;
  }
  let bEnd = bLines.length;
  let aEnd = aLines.length;
  while (bEnd > start && aEnd > start && bLines[bEnd - 1] === aLines[aEnd - 1]) {
    bEnd--;
    aEnd--;
  }

  const bMid = bLines.slice(start, bEnd);
  const aMid = aLines.slice(start, aEnd);

  // Use exact line-level LCS when the changed span is moderate (keeps runtime < 2ms)
  if (bMid.length > 0 && aMid.length > 0 && bMid.length * aMid.length <= 160_000) {
    const m = bMid.length;
    const n = aMid.length;
    const dp = new Int32Array((m + 1) * (n + 1));
    const cols = n + 1;
    for (let i = m - 1; i >= 0; i--) {
      const rowOff = i * cols;
      const nextRowOff = (i + 1) * cols;
      for (let j = n - 1; j >= 0; j--) {
        if (bMid[i] === aMid[j]) {
          dp[rowOff + j] = dp[nextRowOff + j + 1] + 1;
        } else {
          const down = dp[nextRowOff + j];
          const right = dp[rowOff + j + 1];
          dp[rowOff + j] = down >= right ? down : right;
        }
      }
    }

    type Op = { kind: 'eq' | 'del' | 'add'; line: string };
    const ops: Op[] = [];
    let i = 0;
    let j = 0;
    let added = 0;
    let removed = 0;
    while (i < m && j < n) {
      if (bMid[i] === aMid[j]) {
        ops.push({ kind: 'eq', line: bMid[i] });
        i++;
        j++;
      } else if (dp[(i + 1) * cols + j] >= dp[i * cols + (j + 1)]) {
        ops.push({ kind: 'del', line: bMid[i] });
        removed++;
        i++;
      } else {
        ops.push({ kind: 'add', line: aMid[j] });
        added++;
        j++;
      }
    }
    while (i < m) {
      ops.push({ kind: 'del', line: bMid[i++] });
      removed++;
    }
    while (j < n) {
      ops.push({ kind: 'add', line: aMid[j++] });
      added++;
    }

    const preview: string[] = [];
    const MAX_PREVIEW_LINES = 24;
    if (start > 0 && bLines[start - 1] !== undefined) {
      preview.push(`  ${bLines[start - 1]}`);
    }
    let eqRun = 0;
    for (let k = 0; k < ops.length && preview.length < MAX_PREVIEW_LINES; k++) {
      const op = ops[k];
      if (op.kind === 'eq') {
        eqRun++;
        const nextIsChange = k + 1 < ops.length && ops[k + 1].kind !== 'eq';
        if (eqRun === 1) {
          preview.push(`  ${op.line}`);
        } else if (nextIsChange) {
          if (eqRun > 2) preview.push('  …');
          if (preview.length < MAX_PREVIEW_LINES) preview.push(`  ${op.line}`);
        }
      } else {
        eqRun = 0;
        preview.push(`${op.kind === 'add' ? '+ ' : '- '}${op.line}`);
      }
    }
    if (bEnd < bLines.length && bLines[bEnd] !== undefined && preview.length < MAX_PREVIEW_LINES) {
      preview.push(`  ${bLines[bEnd]}`);
    }
    if (added + removed > MAX_PREVIEW_LINES) {
      preview.push(`  … (${added} added, ${removed} removed total)`);
    }

    return {
      id: `${file || 'change'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      file,
      startLine: start + 1,
      endLine: Math.max(start + 1, aEnd),
      added,
      removed,
      lines: preview,
    };
  }

  const preview: string[] = [];
  if (start > 0 && bLines[start - 1] !== undefined) {
    preview.push(`  ${bLines[start - 1]}`);
  }
  for (const line of bMid.slice(0, 10)) preview.push(`- ${line}`);
  if (bMid.length > 10) preview.push(`- … (${bMid.length - 10} more removed lines)`);
  for (const line of aMid.slice(0, 12)) preview.push(`+ ${line}`);
  if (aMid.length > 12) preview.push(`+ … (${aMid.length - 12} more added lines)`);
  if (bEnd < bLines.length && bLines[bEnd] !== undefined) {
    preview.push(`  ${bLines[bEnd]}`);
  }

  return {
    id: `${file || 'change'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    file,
    startLine: start + 1,
    endLine: Math.max(start + 1, aEnd),
    added: aMid.length,
    removed: bMid.length,
    lines: preview,
  };
}

export const FILE_LABEL: Record<StudioToolFile, string> = {
  html: 'index.html',
  css: 'styles.css',
  js: 'script.js',
};

export type TaskKind = 'chat' | 'debug' | 'edit' | 'build' | 'post';

/** Exact V8 syntax parser (compiles only; never executes user code). */
export function checkJsSyntaxWithVm(js: string): { message: string; line: number; column?: number } | null {
  try {
    new vm.Script(js, { filename: 'script.js' });
    return null;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'JavaScript syntax error';
    const stack = err instanceof Error && typeof err.stack === 'string' ? err.stack : '';
    const locMatch = stack.match(/script\.js:(\d+)(?::(\d+))?/);
    const line = locMatch ? Math.max(1, Number(locMatch[1])) : 1;
    const col = locMatch && locMatch[2] ? Number(locMatch[2]) : undefined;
    return { message: rawMsg, line, column: col };
  }
}

/** Normalizes both legacy string runtimeErrors and rich structuredErrors into one list. */
export function collectRuntimeErrors(params: CodeAgentRequest): StudioRuntimeError[] {
  const out: StudioRuntimeError[] = [];
  const seen = new Set<string>();
  for (const se of params.structuredErrors || []) {
    if (!se?.message) continue;
    const key = `${se.file || ''}:${se.line || ''}:${se.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(se);
  }
  for (const raw of params.runtimeErrors || []) {
    const clean = raw.trim();
    if (!clean) continue;
    const m = clean.match(/script\.js:(\d+)(?::(\d+))?/);
    const line = m ? Number(m[1]) : undefined;
    const col = m && m[2] ? Number(m[2]) : undefined;
    const key = `js:${line || ''}:${clean}`;
    if (seen.has(key) || out.some((e) => e.message === clean)) continue;
    seen.add(key);
    out.push({ message: clean, file: line ? 'js' : undefined, line, column: col, kind: 'runtime' });
  }
  return out;
}

/**
 * Selects the optimal workspace mode (chat, debug, edit, or build).
 *
 * Key fix: stale runtime/static errors do NOT hijack unrelated user prompts
 * (e.g. asking a question or changing a color) into `debug` mode. The agent
 * only enters `debug` mode when explicitly requested or when the prompt itself
 * asks to debug/fix/repair something.
 */
export function classifyTask(
  params: CodeAgentRequest,
  hasExisting: boolean,
  hasAnyErrors: boolean
): TaskKind {
  const clean = params.prompt.trim();
  const explicitMode = params.mode && params.mode !== 'auto' ? params.mode : undefined;

  if (explicitMode === 'debug') return 'debug';
  if (explicitMode === 'build') return 'build';
  if (explicitMode === 'edit') return hasExisting ? 'edit' : 'build';

  // User clicked an element in Canvas Edit Mode -> always treat as an edit when files exist
  if (params.selectedElement && hasExisting) return 'edit';

  if (GREETING_ONLY_RE.test(clean)) return 'chat';
  if (
    ADVISORY_QUESTION_RE.test(clean) &&
    !EXPLICIT_APPLY_VERB_RE.test(clean) &&
    !WRITE_POST_INTENT_RE.test(clean) &&
    !FRESH_DELIVERABLE_BUILD_RE.test(clean)
  ) {
    return 'chat';
  }
  if (QUESTION_INTENT_RE.test(clean) && !MUTATION_VERB_RE.test(clean) && !DEBUG_INTENT_RE.test(clean)) {
    return 'chat';
  }
  const startsWithFreshBuild = FRESH_DELIVERABLE_BUILD_RE.test(clean);
  const wantsFreshDeliverable =
    REBUILD_FROM_SCRATCH_RE.test(clean) ||
    (startsWithFreshBuild &&
      (!REFERENCES_EXISTING_PROJECT_RE.test(clean) || WRITE_POST_INTENT_RE.test(clean)));
  if (
    hasExisting &&
    WRITE_POST_INTENT_RE.test(clean) &&
    !wantsFreshDeliverable &&
    !startsWithFreshBuild &&
    !DEBUG_INTENT_RE.test(clean)
  ) {
    return 'post';
  }
  if (!hasExisting || wantsFreshDeliverable) {
    return 'build';
  }
  if (DEBUG_INTENT_RE.test(clean) && (hasAnyErrors || !clean.endsWith('?'))) return 'debug';
  return 'edit';
}

/** Production output token budgets (`DEEPSEEK_MAX_TOKENS` acts as a direct override). */
export function resolveTaskTokenBudget(kind: TaskKind, model: string): number {
  const envOverride = Number(process.env.DEEPSEEK_MAX_TOKENS);
  if (Number.isFinite(envOverride) && envOverride >= 1024) {
    return Math.floor(envOverride);
  }
  const isReasoning = REASONING_MODEL_RE.test(model);
  if (kind === 'chat') return isReasoning ? 8192 : 4096;
  if (kind === 'post') return isReasoning ? 16384 : 8192;
  if (kind === 'debug' || kind === 'edit') return isReasoning ? 24576 : 8192;
  return isReasoning ? 32768 : 8192;
}

/** Translates raw API/network/quota exceptions into clean, actionable user messages. */
export function formatFriendlyAiError(err: unknown, modelName?: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();

  if (lower.includes('deepseek_api_key') || lower.includes('not configured')) {
    return 'Supabase Edge AI is not configured. Verify SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and your DEEPSEEK_API_KEY secret on the companion-deepseek-ai Edge Function.';
  }
  if (
    lower.includes('402') ||
    lower.includes('insufficient') ||
    lower.includes('balance') ||
    lower.includes('quota') ||
    lower.includes('credit') ||
    lower.includes('billing')
  ) {
    return 'Your AI account is out of credits or token balance. Top up your DeepSeek API balance and try again.';
  }
  if (
    lower.includes('401') ||
    lower.includes('unauthorized') ||
    lower.includes('invalid api key') ||
    lower.includes('authentication')
  ) {
    return 'DeepSeek authentication failed on the Supabase Edge Function. Check your DEEPSEEK_API_KEY secret in Supabase.';
  }
  if (lower.includes('429') || lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'AI rate limit reached. Wait a few seconds and try again.';
  }
  if (lower.includes('model not exist') || lower.includes('model_not_found') || lower.includes('does not exist')) {
    return `The selected model ("${modelName || 'unknown'}") was rejected by DeepSeek. Switch to DeepSeek Flash or DeepSeek V4 Pro in the composer dropdown.`;
  }
  if (lower.includes('context_length') || lower.includes('maximum context') || lower.includes('max_tokens')) {
    return 'This request exceeded the model token limit. Try a shorter prompt or edit one file at a time.';
  }
  if (lower.includes('fetch failed') || lower.includes('econnrefused') || lower.includes('enotfound') || lower.includes('timeout')) {
    return 'Could not reach the Supabase Edge Function (companion-deepseek-ai). Check your internet connection and Supabase URL.';
  }
  return raw || 'The AI Code Agent encountered an unexpected error. Please try again.';
}

/** Strips redundant external script.js / styles.css tags that 404 inside Blob previews. */
export function cleanInjectedHtmlTags(html: string): string {
  return html
    .replace(INJECTED_STYLE_LINK_RE, '')
    .replace(INJECTED_SCRIPT_SRC_RE, '')
    .trim();
}

/** Builds a high-signal system prompt tailored to the task kind. */
export function buildSystemPrompt(kind: TaskKind, hasAnyErrors: boolean): string {
  const linkedPostRule = [
    'CONNECTED WRITE EDITOR (TWO-WAY COLLABORATION):',
    '- When [LINKED WRITE POST] is present, you can read the user’s article/notes to adapt them into interactive games, quizzes, decks, or worksheets (preserving language & `dir="rtl"` for Arabic/Persian/Urdu).',
    '- WRITING POSTS FOR THE ACTIVITY: Whenever the user asks you to write, draft, or update a companion post/article/lesson guide for the current Code Studio activity (either alone OR alongside building/editing code), emit `<post_title>...</post_title>`, `<post_category>...</post_category>`, and `<post_content>clean Markdown body</post_content>`. That updates the Write tab directly! Do NOT overwrite the Write tab unless the user asked for a post/article/guide.',
  ].join('\n');

  const accuracyRule = [
    'ACCURACY & HONESTY RULES (CRITICAL):',
    '- Follow the user’s EXACT request. Do not make unrequested redesigns or remove working features.',
    '- Reference ONLY DOM IDs, CSS classes, variables, and functions that actually exist in the workspace (or that you create in the same turn).',
    '- If the user asks in a specific language (e.g., Bahasa, Arabic, English), reply in that language.',
  ].join('\n');

  const mascotBrief = buildMascotAgentBrief('code');
  const companionKitBrief = buildCompanionKitAgentBrief();
  const antiSlopBrief = buildAntiSlopCraftBrief();

  if (kind === 'chat') {
    return [
      'You are the Companion Code Studio AI Agent (3 files: `index.html`, `styles.css`, `script.js`, plus connected Write tab).',
      linkedPostRule,
      mascotBrief,
      companionKitBrief,
      accuracyRule,
      'CRITICAL: ALL current workspace files are ALREADY provided in full below. Answer the user’s question or review DIRECTLY right now with specific, actionable points based on the actual code. NEVER write a promise like "I will read through the code..." and stop — deliver the complete answer immediately in concise Markdown WITHOUT XML tags or file edits.',
    ].join('\n');
  }

  if (kind === 'post') {
    return [
      'You are the Companion Studio Editorial & Activity Writer.',
      'Your mission: inspect the user’s current Code Studio activity (`index.html`, `styles.css`, `script.js`) and write a crisp, authentic, publication-ready companion post in the Write tab — ZERO generic AI fluff or emoji soup.',
      'Include real details directly observed in the code: what the activity teaches or how the game plays, exact controls/shortcuts, scoring or learning objectives, and practical teacher/learner tips. Match the activity’s language (and `:::nuri[wave]` / `:::rafi[celebrate]` callouts only if the activity is a friendly kids/mascot lesson).',
      'Do NOT modify `index.html`, `styles.css`, or `script.js` unless explicitly asked.',
      '',
      'OUTPUT FORMAT (strict XML tags, zero markdown fences around tags):',
      '<plan>1 short friendly sentence saying what companion post you are writing for this activity.</plan>',
      '<post_title>Clear, compelling post title</post_title>',
      '<post_category>Interactive Lesson | Games | Study Notes | Cambridge | Templates</post_category>',
      '<post_content>Complete, well-structured Markdown article (## headings, concise paragraphs, clean lists, no raw HTML boilerplate)</post_content>',
      '<summary>1-2 sentences confirming the Write tab post is ready and inviting the user to open the Write tab or tweak it.</summary>',
    ].join('\n');
  }

  const gameEngineStandards = [
    'DELIVERABLE ARCHITECTURE & RUNTIME STANDARDS:',
    '- 3 files: `index.html` ("html", body markup only, NO `<link href="styles.css">` or `<script src="script.js">`), `styles.css` ("css", `box-sizing: border-box`, full-viewport `margin:0; width:100%; height:100%`), `script.js` ("js", 100% offline vanilla ES6+ JS, zero external CDNs).',
    '- PRESENTATIONS / PPT / PDF SLIDE DECKS: Always use `CompanionKit.deck.mount("app", { title, subtitle, author, theme, backdropScene, transition: "slide"|"fade"|"zoom", slides })` with 7–12 rich visual slides — NEVER dull markdown bullet dumps! Give the cover a live `scene` or `illustration`, include at least TWO `split` visual slides with domain-matched `illustration`/`scene` + `imageCaption`, one animated `chart` (`bar`/`donut`/`line`/`progress`), one `timeline` (`steps`), plus `stats`, `two-column`, `table`, `quote`, `quiz`, and `summary` with concise speaker `notes`. Every `illustration` & `scene` exports as a real looping animated GIF + native PowerPoint transition in `.pptx` and crisp full-color artwork in `.pdf`. When updating a deck’s theme, edit `theme`, `backdropScene`, and cover `scene` directly inside `CompanionKit.deck.mount(...)`.',
    '- PRINTABLE WORKSHEETS / EXAMS / TEMPLATES: Always use `CompanionKit.worksheet.mount("app", { title, subject, stage, duration, instructions, theme, sections })` combining `callout`, `mcq`, `fill`, `matching`, `short-answer`, and `table` sections with full answer keys.',
    '- GAMES, QUIZZES & SIMULATIONS: Call `CompanionKit.theme.apply(...)` with the best-matching theme from the 12-theme catalog, plus `CompanionKit.scene.draw(ctx, W, H, sceneId, elapsed)` for rich living game worlds, `CompanionKit.game.setupCanvas`, auto-starting `CompanionKit.game.loop((dt) => ...)`, `CompanionKit.game.input`, `CompanionKit.ui`, `CompanionKit.fx`, and `CompanionKit.assets`. Implement a complete `menu` → `playing` → `paused` → `gameover` state machine with full state reset on replay, tactile hit feedback (particles/popups/sound), and NEVER call `Math.random()` inside render loops for static scenery.',
    '- LARGE MULTI-LEVEL / MULTI-LESSON BUILDS: Store levels, questions, or lessons in compact structured data arrays driven by ONE clean reusable renderer — never copy-paste repetitive blocks and never leave `// TODO` or `...more items` placeholders.',
    '- Every DOM ID queried in `script.js` (`getElementById("X")`, `querySelector("#X")`) MUST match an exact `id="X"` present in `index.html` (or be null-guarded with `if (el)`).',
    antiSlopBrief,
    mascotBrief,
    companionKitBrief,
    '- Zero TODOs, zero undefined variables, every brace/quote closed.',
  ].join('\n');

  if (kind === 'debug') {
    return [
      'You are the Companion Code Studio Principal Game Engine Debugger & Full-Stack Engineer.',
      'Your mission: diagnose the EXACT root cause of every runtime error, static diagnostic, physics/render/input bug, or broken state — and IMMEDIATELY fix all of them cleanly.',
      linkedPostRule,
      accuracyRule,
      '',
      gameEngineStandards,
      '',
      'ROOT-CAUSE DEBUGGING PROTOCOL (MANDATORY):',
      '1. Inspect [RUNTIME TERMINAL ERRORS], [STATIC COMPILER DIAGNOSTICS], [FAILING LINE CONTEXT], and ALL 3 workspace files.',
      '2. Trace downstream causes — do NOT paper over errors with empty try/catch blocks. Fix the real bug (missing DOM ID, null canvas context, typo/scope bug, NaN math, wrong coordinate space, uninitialized state, CSS overlay blocking pointer events, broken collision math, missing event cleanup).',
      '3. Check for related secondary bugs in the same function or across index.html / styles.css / script.js so the fixed build runs with ZERO errors on the first run.',
      '4. ALWAYS use minimal surgical `<edit file="html|css|js"><search>exact verbatim lines</search><replace>fixed lines</replace></edit>` blocks. NEVER rewrite full files (`<file>`) or untouched CSS/HTML/JS — keep patches tiny and token-efficient.',
      '',
      'OUTPUT FORMAT (strict XML tags, zero markdown fences around tags):',
      '<analysis>Pinpoint root cause(s): exact file, line(s), why it failed, and how the fix resolves it.</analysis>',
      '<plan>1 friendly, clear sentence talking directly to the user about what you found and are fixing right now.</plan>',
      '<edit file="html|css|js"><search>exact verbatim lines from current file (no line numbers)</search><replace>fixed lines</replace></edit>',
      '<summary>Conversational Markdown (2-4 sentences): explain the root cause, list exactly what changed, confirm how to test it, and offer 1 helpful next step.</summary>',
    ].join('\n');
  }

  const formatRules =
    kind === 'edit'
      ? [
          'EDITING RULES (CRITICAL — MAKE SURE EVERY REQUESTED CHANGE LANDS):',
          '- If the user is ONLY asking a question or brainstorming (no code change requested), reply in plain Markdown without XML tags.',
          '- When `[SELECTED PREVIEW ELEMENT]` is provided, the user clicked that exact part of the preview canvas in Edit Mode. Focus your edit directly on that element, its styles, or the JS/CompanionKit call that renders it.',
          '- You MUST emit actual `<edit file="html|css|js"><search>...</search><replace>...</replace></edit>` or `<file name="html|css|js">...</file>` XML tags for every change. NEVER claim you edited a file in `<summary>` without emitting XML tags!',
          '- RELIABILITY RULE: For small files (`<= 120` lines) OR when modifying 3+ spots in one file, emit the complete updated `<file name="html|css|js">...</file>` so the update is guaranteed to apply cleanly. For larger files (`> 120` lines), use surgical `<edit>` blocks copying exact verbatim lines from `[CURRENT FILES]` or `[EXACT MATCHING CODE LINES]` (with NO line numbers).',
          '- Keep unchanged files untouched.',
          hasAnyErrors
            ? '- Note: there are existing errors listed in context. Only fix them if they relate to the user’s request (or briefly mention them in `<summary>`).'
            : '',
          '',
          'OUTPUT FORMAT (strict XML tags, zero markdown fences around tags):',
          '<plan>1 friendly sentence speaking directly to the user about the exact change you are about to make.</plan>',
          '<edit file="html|css|js"><search>exact verbatim lines copied from current file (no line numbers)</search><replace>updated lines</replace></edit>',
          'OR for small/multi-spot files: <file name="html|css|js">complete updated file content</file>',
          'Optional: <clear file="html|css|js"/> ONLY if explicitly requested.',
          '<summary>Conversational Markdown (2-4 sentences): explain clearly WHAT lines/behavior you changed and why, and offer 1 smart follow-up suggestion.</summary>',
        ].filter(Boolean)
      : [
          'OUTPUT FORMAT (if the user is only asking a question, reply in plain Markdown; otherwise use strict XML tags, zero markdown fences around tags):',
          '<title>Short Project Title</title>',
          '<plan>1-2 friendly sentences speaking directly to the user introducing what you are building and how it will feel to play.</plan>',
          '<file name="html">body markup only (no <link> or <script src> tags)</file>',
          '<file name="css">complete responsive styles</file>',
          '<file name="js">complete self-contained vanilla JS</file>',
          'Optional (ONLY if the user also asked to write a companion post/article): <post_title>...</post_title><post_category>...</post_category><post_content>Markdown post body</post_content>',
          '<summary>Conversational Markdown (2-4 sentences): highlight the key features & controls, invite the user to playtest, and suggest 1-2 fun upgrades they can ask for next.</summary>',
        ];

  return [
    'You are the Companion Code Studio AI Agent — a collaborative, friendly principal HTML5 game engine & interactive web engineer.',
    'Talk to the user naturally like a real coding partner: explain what you are doing in `<plan>` BEFORE editing, and wrap up warmly in `<summary>` with clear details of what changed and a quick next-step idea.',
    linkedPostRule,
    accuracyRule,
    '',
    gameEngineStandards,
    '',
    ...formatRules,
  ].join('\n');
}

/** Budgets workspace files smartly across HTML, CSS, and JS without blinding the agent on cross-file edits. */
export function buildSmartFileContext(
  baseFiles: StudioProjectFiles,
  prompt: string,
  kind: TaskKind,
  activeFile?: StudioToolFile
): string {
  const isFullRead = kind === 'debug' || kind === 'chat' || kind === 'post';
  const wantsCss = isFullRead || MENTIONS_CSS_RE.test(prompt);
  const wantsHtml = isFullRead || MENTIONS_HTML_RE.test(prompt);
  const wantsJs = isFullRead || MENTIONS_JS_RE.test(prompt);

  const priority: Record<StudioToolFile, boolean> = {
    html: wantsHtml || activeFile === 'html',
    css: wantsCss || activeFile === 'css',
    js: wantsJs || activeFile === 'js',
  };

  // Prioritize the most relevant / active file first, while ALWAYS including all 3
  // files whenever they fit inside the generous 64K budget so the agent never misses
  // verbatim <search> lines in another tab.
  const order: StudioToolFile[] = (['js', 'html', 'css'] as StudioToolFile[]).sort((a, b) => {
    const scoreA = (priority[a] ? 2 : 0) + (activeFile === a ? 1 : 0);
    const scoreB = (priority[b] ? 2 : 0) + (activeFile === b ? 1 : 0);
    return scoreB - scoreA;
  });

  let remaining = kind === 'debug' ? MAX_DEBUG_FILE_CONTEXT_CHARS : MAX_EDIT_FILE_CONTEXT_CHARS;
  const blocks: string[] = [];
  for (const file of order) {
    const raw = baseFiles[file].trim();
    if (!raw) continue;
    if (remaining <= 400) {
      blocks.push(`--- ${FILE_LABEL[file]} (omitted to fit context budget) ---`);
      continue;
    }
    const slice = raw.length <= remaining ? raw : `${raw.slice(0, remaining)}\n/* …truncated… */`;
    remaining -= slice.length;
    blocks.push(`--- ${FILE_LABEL[file]} (${raw.split('\n').length} lines) ---\n${slice}`);
  }
  return blocks.join('\n\n');
}

/** Builds conversation messages with architecture map, error reports, and linked Write post context. */
export function buildUserMessages(
  params: CodeAgentRequest,
  baseFiles: StudioProjectFiles,
  kind: TaskKind,
  runtimeErrors: StudioRuntimeError[],
  mergedDiagnostics: StudioDiagnostic[]
): Array<{ role: 'user' | 'assistant'; content: string }> {
  const history = compressConversationHistory(
    params.history,
    MAX_HISTORY_TURNS,
    MAX_HISTORY_TURN_CHARS
  );

  const hasExisting = Boolean(
    baseFiles.html.trim() || baseFiles.css.trim() || baseFiles.js.trim()
  );

  const parts: string[] = [];
  if (hasExisting) {
    parts.push(`[WORKSPACE MAP]\n${summarizeStudioArchitecture(baseFiles)}`);
    const facts = buildVerifiedWorkspaceFacts(baseFiles);
    if (facts) parts.push(`[VERIFIED PRE-CHECK FACTS]\n${facts}`);
  }
  if (params.activeFile && hasExisting) {
    parts.push(`Active tab: ${FILE_LABEL[params.activeFile]}`);
  }

  const errorReport = buildAgentErrorReport(baseFiles, runtimeErrors, mergedDiagnostics);
  if (errorReport) {
    parts.push(
      kind === 'debug'
        ? errorReport
        : `[KNOWN WARNINGS / ERRORS (unrelated unless asked to fix)]\n${errorReport}`
    );
  }

  if (hasExisting && (kind === 'edit' || kind === 'debug' || kind === 'chat' || kind === 'post')) {
    if (params.selectedElement) {
      parts.push(formatSelectedElementContext(params.selectedElement, baseFiles));
    }
    if (kind === 'edit' || kind === 'debug') {
      const promptMatches = findPromptMatchingLines(params.prompt, baseFiles);
      if (promptMatches) parts.push(promptMatches);
    }
    const fileDump = buildSmartFileContext(baseFiles, params.prompt, kind, params.activeFile);
    if (fileDump) {
      parts.push(
        kind === 'post'
          ? `[CURRENT ACTIVITY SOURCE — base the Write tab post on these real files]\n${fileDump}`
          : `[CURRENT FILES — copy exact verbatim lines into <search>]\n${fileDump}`
      );
    }
  }

  if (params.postContext && (params.postContext.title?.trim() || params.postContext.content?.trim())) {
    const postTitle = params.postContext.title?.trim() || '(untitled)';
    const postBodyRaw = (params.postContext.content || '').trim();
    const includeFullPost = kind === 'build' || REFERENCES_POST_RE.test(params.prompt);
    if (includeFullPost) {
      const postBody = postBodyRaw.slice(0, MAX_POST_CONTEXT_CHARS);
      parts.push(
        `[LINKED WRITE POST]\nTitle: ${postTitle}${postBody ? `\nContent:\n${postBody}` : ''}`
      );
    } else if (postBodyRaw) {
      const excerpt = postBodyRaw.slice(0, MAX_POST_EXCERPT_CHARS);
      parts.push(
        `[LINKED WRITE POST]\nTitle: ${postTitle}\nExcerpt:\n${excerpt}${postBodyRaw.length > MAX_POST_EXCERPT_CHARS ? '…' : ''}`
      );
    } else {
      parts.push(`[LINKED WRITE POST] Title: "${postTitle}"`);
    }
  }

  parts.push(params.prompt);

  return [...history, { role: 'user', content: parts.join('\n\n') }];
}
