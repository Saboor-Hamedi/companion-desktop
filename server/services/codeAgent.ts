/**
 * @file server/services/codeAgent.ts
 * Token-efficient single-pass streaming Code Studio AI Agent powered by the
 * Vercel AI SDK (`ai` + `@ai-sdk/openai`) talking directly to DeepSeek via `.env`.
 * Streams `<plan>`, live `<file name="html|css|js">`, surgical `<edit>`,
 * `<clear>`, and `<summary>` blocks in ONE API call (70-85% fewer tokens than
 * multi-step JSON tool loops), runs 0-token local static validation, and only
 * triggers a tiny repair pass if a syntax or DOM ID error is detected.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { createOpenAI } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { getDeepSeekDirectConfig } from '../config/env.ts';
import type { StudioProjectFiles } from '../../src/types/index.ts';
import {
  applyStudioToolCalls,
  summarizeStudioArchitecture,
  validateStudioProject,
  type StudioToolExecutionLog,
  type StudioToolFile,
} from '../../src/utils/studioTools.ts';
import { extractProjectFromHtml } from '../../src/utils/codeCompiler.ts';
import {
  EMBEDDED_SCRIPT_TAG_RE,
  EMBEDDED_STYLE_TAG_RE,
  GREETING_ONLY_RE,
  INJECTED_SCRIPT_SRC_RE,
  INJECTED_STYLE_LINK_RE,
  MENTIONS_CSS_RE,
  MENTIONS_HTML_RE,
  MENTIONS_JS_RE,
  REASONING_MODEL_RE,
  REBUILD_FROM_SCRATCH_RE,
  REFERENCES_POST_RE,
  SURROUNDING_QUOTES_RE,
} from './agentRegex.ts';
import { CodeStreamParser } from './codeStreamParser.ts';

const MAX_HISTORY_TURNS = 4;
const MAX_HISTORY_TURN_CHARS = 450;
const MAX_TOTAL_FILE_CONTEXT_CHARS = 22000;
const MAX_POST_CONTEXT_CHARS = 12000;
const MAX_CONTINUATION_PASSES = 2;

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
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  postContext?: { title: string; content: string };
}

export interface CodeAgentResult {
  html: string;
  css: string;
  js: string;
  summary: string;
  title?: string;
  changed: boolean;
  toolLog: StudioToolExecutionLog[];
  usage?: CodeAgentUsage;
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
  | { type: 'tool_done'; tool: string; file?: StudioToolFile; ok: boolean; detail: string }
  | { type: 'done'; result: CodeAgentResult }
  | { type: 'error'; message: string };

const FILE_LABEL: Record<StudioToolFile, string> = {
  html: 'index.html',
  css: 'styles.css',
  js: 'script.js',
};

type TaskKind = 'chat' | 'edit' | 'build';

/**
 * Selects the workspace mode without brittle verb lock-in.
 * Only pure greetings take `chat`; otherwise the model itself decides whether
 * to answer in Markdown or emit surgical `<edit>` / `<file>` blocks.
 */
function classifyTask(prompt: string, hasExisting: boolean): TaskKind {
  const clean = prompt.trim();
  if (GREETING_ONLY_RE.test(clean)) return 'chat';
  if (!hasExisting || REBUILD_FROM_SCRATCH_RE.test(clean)) return 'build';
  return 'edit';
}

/**
 * Production output token budgets: maximizes safe output headroom so users
 * never hit mid-generation cutoffs. `DEEPSEEK_MAX_TOKENS` acts as a direct override.
 */
function resolveTaskTokenBudget(kind: TaskKind, model: string): number {
  const envOverride = Number(process.env.DEEPSEEK_MAX_TOKENS);
  if (Number.isFinite(envOverride) && envOverride >= 1024) {
    return Math.floor(envOverride);
  }
  const isReasoning = REASONING_MODEL_RE.test(model);
  if (kind === 'chat') return isReasoning ? 8192 : 4096;
  if (kind === 'edit') return isReasoning ? 24576 : 8192;
  return isReasoning ? 32768 : 8192;
}

/** Translates raw API/network/quota exceptions into clean, actionable user messages. */
export function formatFriendlyAiError(err: unknown, modelName?: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();

  if (lower.includes('deepseek_api_key') || lower.includes('not configured')) {
    return 'No API key configured for Code Studio. Add DEEPSEEK_API_KEY to your .env file and restart the server.';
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
    return 'Your DeepSeek API key is invalid or expired. Check DEEPSEEK_API_KEY in your .env file.';
  }
  if (lower.includes('429') || lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'AI rate limit reached. Wait a few seconds and try again.';
  }
  if (lower.includes('model not exist') || lower.includes('model_not_found') || lower.includes('does not exist')) {
    return `The configured model ("${modelName || 'unknown'}") was rejected by the API. Check DEEPSEEK_MODEL in .env (e.g. deepseek-chat).`;
  }
  if (lower.includes('context_length') || lower.includes('maximum context') || lower.includes('max_tokens')) {
    return 'This request exceeded the model token limit. Try a shorter prompt or edit one file at a time.';
  }
  if (lower.includes('fetch failed') || lower.includes('econnrefused') || lower.includes('enotfound') || lower.includes('timeout')) {
    return 'Could not reach the DeepSeek API. Check your internet connection and DEEPSEEK_BASE_URL in .env.';
  }
  return raw || 'The AI Code Agent encountered an unexpected error. Please try again.';
}

/** Strips redundant external script.js / styles.css tags that 404 inside Blob previews. */
function cleanInjectedHtmlTags(html: string): string {
  return html
    .replace(INJECTED_STYLE_LINK_RE, '')
    .replace(INJECTED_SCRIPT_SRC_RE, '')
    .trim();
}

/** Builds a compact, high-signal system prompt tailored to the task kind. */
function buildSystemPrompt(kind: TaskKind): string {
  const linkedPostRule = [
    'CONNECTED WRITE EDITOR (READ-ONLY CONTEXT):',
    '- You are connected to the user’s Write tab. When [LINKED WRITE POST] is present, you have full visibility into their current article, notes, or study material.',
    '- MATERIAL-TO-GAME RULE: Whenever the user asks to create, adapt, or brainstorm a game, quiz, flashcards, simulation, or interactive experience based on their material/notes/post, you MUST extract the REAL concepts, terms, facts, questions, formulas, steps, or narrative directly from [LINKED WRITE POST] and embed them as the actual game content, levels, or mechanics — preserving the post’s language and RTL/LTR direction (`dir="rtl"` for Arabic/Persian/Urdu). Never ignore the material or invent unrelated placeholder content.',
    '- OWNERSHIP BOUNDARY: You ONLY own Code Studio files (`index.html`, `styles.css`, `script.js`). You NEVER edit, overwrite, or delete the Write editor’s post.',
  ].join('\n');

  if (kind === 'chat') {
    return [
      'You are the Companion Code Studio AI Agent (3 files: `index.html`, `styles.css`, `script.js`).',
      linkedPostRule,
      'Reply concisely in clean Markdown.',
    ].join('\n');
  }

  const formatRules =
    kind === 'edit'
      ? [
          'SURGICAL EDITING RULE (CRITICAL):',
          '- If the user is ONLY asking a question or brainstorming (no code change requested), reply in plain Markdown without XML tags.',
          '- When making code changes to an existing project, NEVER rewrite unchanged files or code from the beginning.',
          '- ALWAYS use targeted `<edit file="html|css|js"><search>exact existing lines</search><replace>updated lines</replace></edit>` blocks so ONLY the exact lines that need to change are touched.',
          '- Use `<file name="html|css|js">...</file>` ONLY when a target file is currently empty or the user explicitly asks to replace that whole file.',
          '',
          'OUTPUT FORMAT (strict XML tags, zero markdown fences around tags):',
          '<plan>1 short sentence describing the exact surgical change.</plan>',
          '<edit file="html|css|js"><search>exact verbatim lines copied from current file (no line numbers)</search><replace>updated lines</replace></edit>',
          'Optional: <clear file="html|css|js"/> ONLY if the user explicitly asks to empty a file.',
          '<summary>1-2 concise Markdown sentences summarizing what changed.</summary>',
        ]
      : [
          'OUTPUT FORMAT (if the user is only asking a question, reply in plain Markdown; otherwise use strict XML tags, zero markdown fences around tags):',
          '<title>Short Project Title</title>',
          '<plan>1 short sentence outlining architecture across index.html, styles.css, and script.js.</plan>',
          '<file name="html">body markup only (no <link> or <script src> tags)</file>',
          '<file name="css">complete responsive styles</file>',
          '<file name="js">complete self-contained vanilla JS</file>',
          '<summary>1-2 concise Markdown sentences summarizing what you built and controls.</summary>',
        ];

  return [
    'You are the Companion Code Studio AI Agent — a principal HTML5 game & interactive web engineer.',
    'Think concisely and start writing code promptly.',
    linkedPostRule,
    '',
    '3 WORKSPACE FILES:',
    '- `index.html` ("html"): body markup only; never include `<link href="styles.css">` or `<script src="script.js">`.',
    '- `styles.css` ("css"): injected in `<head><style>`. Use `box-sizing: border-box` and full-viewport layout (`margin:0; width:100%; height:100%`).',
    '- `script.js` ("js"): injected at end of `<body>`. 100% offline vanilla ES6+ JS (zero CDNs/fetches). Every DOM ID queried MUST exist in `index.html`.',
    '',
    'ENGINEERING QUALITY:',
    '- Games & interactive apps: responsive full-viewport layout, crisp high-DPI `<canvas>` or polished tactile UI, clear `menu`/`playing`/`gameover` (or results) state machine, instant restart, clamped `dt` `requestAnimationFrame`, keyboard (`e.preventDefault()` on Arrows/Space) + pointer/touch controls, readable HUD, and satisfying visual feedback.',
    '- Zero TODOs, zero undefined references, every brace closed.',
    '',
    ...formatRules,
  ].join('\n');
}

/**
 * Selects only the relevant existing files and budgets their size so editing a
 * long game never wastes 10k+ input tokens resending untouched files.
 */
function buildSmartFileContext(
  baseFiles: StudioProjectFiles,
  prompt: string,
  activeFile?: StudioToolFile,
  hasRuntimeErrors = false
): string {
  const wantsCss = MENTIONS_CSS_RE.test(prompt);
  const wantsHtml = MENTIONS_HTML_RE.test(prompt);
  const wantsJs = MENTIONS_JS_RE.test(prompt) || hasRuntimeErrors;
  const anyExplicit = wantsCss || wantsHtml || wantsJs;

  const include: Record<StudioToolFile, boolean> = {
    html: !anyExplicit || wantsHtml || wantsJs || activeFile === 'html',
    css: !anyExplicit || wantsCss || activeFile === 'css',
    js: !anyExplicit || wantsJs || activeFile === 'js',
  };

  // Order prioritized files first so they get full budget before secondary files
  const order: StudioToolFile[] = (['js', 'html', 'css'] as StudioToolFile[]).sort((a, b) => {
    const scoreA = (include[a] ? 2 : 0) + (activeFile === a ? 1 : 0);
    const scoreB = (include[b] ? 2 : 0) + (activeFile === b ? 1 : 0);
    return scoreB - scoreA;
  });

  let remaining = MAX_TOTAL_FILE_CONTEXT_CHARS;
  const blocks: string[] = [];
  for (const file of order) {
    const raw = baseFiles[file].trim();
    if (!raw) continue;
    if (!include[file] && raw.length > 2500) {
      blocks.push(`--- ${FILE_LABEL[file]} (omitted — ${raw.split('\n').length} lines; untouched) ---`);
      continue;
    }
    if (remaining <= 400) {
      blocks.push(`--- ${FILE_LABEL[file]} (omitted to fit context budget) ---`);
      continue;
    }
    const slice = raw.length <= remaining ? raw : `${raw.slice(0, remaining)}\n/* …truncated… */`;
    remaining -= slice.length;
    blocks.push(`--- ${FILE_LABEL[file]} ---\n${slice}`);
  }
  return blocks.join('\n\n');
}

/** Builds compact conversation messages with smart context budgeting. */
function buildUserMessages(
  params: CodeAgentRequest,
  baseFiles: StudioProjectFiles,
  kind: TaskKind
): Array<{ role: 'user' | 'assistant'; content: string }> {
  const history = (params.history || [])
    .filter((m) => m && m.content?.trim())
    .slice(-MAX_HISTORY_TURNS)
    .map((m) => ({
      role: m.role,
      content:
        m.content.trim().length <= MAX_HISTORY_TURN_CHARS
          ? m.content.trim()
          : `${m.content.trim().slice(0, MAX_HISTORY_TURN_CHARS - 1)}…`,
    }));

  const hasExisting = Boolean(
    baseFiles.html.trim() || baseFiles.css.trim() || baseFiles.js.trim()
  );
  const hasRuntimeErrors = Array.isArray(params.runtimeErrors) && params.runtimeErrors.length > 0;

  const parts: string[] = [];
  if (hasExisting) {
    parts.push(`[WORKSPACE MAP]\n${summarizeStudioArchitecture(baseFiles)}`);
  }
  if (params.activeFile && hasExisting) {
    parts.push(`Active tab: ${FILE_LABEL[params.activeFile]}`);
  }
  if (kind === 'edit' && hasExisting) {
    const fileDump = buildSmartFileContext(
      baseFiles,
      params.prompt,
      params.activeFile,
      hasRuntimeErrors
    );
    if (fileDump) {
      parts.push(`[CURRENT FILES — copy exact verbatim lines into <search>]\n${fileDump}`);
    }
  }
  if (hasRuntimeErrors) {
    parts.push(`[CONSOLE ERRORS]\n${params.runtimeErrors!.slice(-6).join('\n')}`);
  }
  if (params.postContext && (params.postContext.title?.trim() || params.postContext.content?.trim())) {
    const postTitle = params.postContext.title?.trim() || '(untitled)';
    const includeFullPost = kind === 'build' || REFERENCES_POST_RE.test(params.prompt);
    if (includeFullPost) {
      const postBody = (params.postContext.content || '').trim().slice(0, MAX_POST_CONTEXT_CHARS);
      parts.push(
        `[LINKED WRITE POST]\nTitle: ${postTitle}${postBody ? `\nContent:\n${postBody}` : ''}`
      );
    } else {
      parts.push(`[LINKED WRITE POST] Title: "${postTitle}" (full notes available when referenced)`);
    }
  }
  parts.push(params.prompt);

  return [...history, { role: 'user', content: parts.join('\n\n') }];
}

/**
 * Runs the single-pass token-efficient Code Studio streaming agent.
 */
export async function streamCodeStudioAgent(
  params: CodeAgentRequest,
  onEvent: (event: CodeAgentStreamEvent) => void,
  abortSignal?: AbortSignal
): Promise<CodeAgentResult> {
  const direct = getDeepSeekDirectConfig();
  if (!direct.configured) {
    throw new Error(formatFriendlyAiError('DEEPSEEK_API_KEY not configured'));
  }

  const baseFiles: StudioProjectFiles = {
    html: params.currentFiles?.html || '',
    css: params.currentFiles?.css || '',
    js: params.currentFiles?.js || '',
  };
  const hasExisting = Boolean(
    baseFiles.html.trim() || baseFiles.css.trim() || baseFiles.js.trim()
  );
  const kind = classifyTask(params.prompt, hasExisting);
  let workingFiles: StudioProjectFiles = { ...baseFiles };
  const toolLog: StudioToolExecutionLog[] = [];
  const failedEdits: Array<{ file: StudioToolFile; search: string; replace: string }> = [];
  let suggestedTitle: string | undefined;
  let summaryText = '';
  let capturedError: unknown = null;
  let lastFinishReason = '';
  let totalUsage: CodeAgentUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };

  const provider = createOpenAI({
    apiKey: direct.apiKey,
    baseURL: direct.apiBaseUrl,
  });

  const parser = new CodeStreamParser({
    onTitle: (t) => {
      suggestedTitle = t.replace(SURROUNDING_QUOTES_RE, '').trim();
    },
    onPlanDelta: (delta) => {
      onEvent({ type: 'status', label: 'Planning…' });
      onEvent({ type: 'reasoning_delta', delta });
    },
    onSummaryDelta: (delta) => {
      summaryText += delta;
      onEvent({ type: 'text_delta', delta });
    },
    onFileStart: (file) => {
      onEvent({ type: 'tool_start', tool: 'create_file', file, label: `Writing ${FILE_LABEL[file]}…` });
    },
    onFileProgress: (file, contentSoFar) => {
      const cleaned = file === 'html' ? cleanInjectedHtmlTags(contentSoFar) : contentSoFar;
      workingFiles = { ...workingFiles, [file]: cleaned };
      onEvent({
        type: 'file_update',
        file,
        content: cleaned,
        detail: '',
        ok: true,
        streaming: true,
      });
    },
    onFileComplete: (file, content) => {
      const cleaned = file === 'html' ? cleanInjectedHtmlTags(content) : content.trim();
      workingFiles = { ...workingFiles, [file]: cleaned };
      const detail = `write ${FILE_LABEL[file]} (${cleaned ? cleaned.split('\n').length : 0} lines)`;
      toolLog.push({ tool: 'create', file, ok: true, detail });
      onEvent({ type: 'file_update', file, content: cleaned, detail, ok: true, streaming: false });
    },
    onEditComplete: ({ file, search, replace }) => {
      const applied = applyStudioToolCalls(workingFiles, [
        { tool: 'update', file, target: search, replacement: replace },
      ]);
      const entry = applied.toolLog[0];
      if (entry?.ok) {
        const nextContent =
          file === 'html' ? cleanInjectedHtmlTags(applied.files[file]) : applied.files[file];
        workingFiles = { ...workingFiles, [file]: nextContent };
        toolLog.push(entry);
        onEvent({ type: 'file_update', file, content: nextContent, detail: entry.detail, ok: true });
      } else {
        const failDetail = entry?.detail || `update ${FILE_LABEL[file]} (target not found)`;
        failedEdits.push({ file, search, replace });
        toolLog.push({ tool: 'update', file, ok: false, detail: failDetail });
        onEvent({ type: 'tool_done', tool: 'update', file, ok: false, detail: failDetail });
      }
    },
    onClearFile: (file) => {
      workingFiles = { ...workingFiles, [file]: '' };
      const detail = `clear ${FILE_LABEL[file]}`;
      toolLog.push({ tool: 'clear', file, ok: true, detail });
      onEvent({ type: 'file_update', file, content: '', detail, ok: true });
    },
  });

  onEvent({ type: 'status', label: kind === 'chat' ? 'Thinking…' : 'Understanding request…' });

  let rawOutputTail = '';

  const runPass = async (
    system: string,
    messages: Array<{ role: 'user' | 'assistant'; content: string }>,
    maxOutputTokens: number,
    temperature: number
  ) => {
    const stream = streamText({
      model: provider.chat(direct.model),
      system,
      messages,
      temperature,
      maxOutputTokens,
      abortSignal,
      onError: ({ error }) => {
        capturedError = error;
      },
    });

    for await (const part of stream.fullStream) {
      if (part.type === 'reasoning-delta') {
        const rText = 'text' in part && typeof part.text === 'string' ? part.text : '';
        if (rText) {
          onEvent({ type: 'status', label: 'Reasoning…' });
          onEvent({ type: 'reasoning_delta', delta: rText });
        }
      } else if (part.type === 'text-delta') {
        rawOutputTail = (rawOutputTail + part.text).slice(-1800);
        parser.push(part.text);
      } else if (part.type === 'finish') {
        lastFinishReason = String(part.finishReason || '');
      } else if (part.type === 'error') {
        capturedError = part.error;
        throw new Error(formatFriendlyAiError(part.error, direct.model));
      }
    }

    try {
      const u = await stream.usage;
      totalUsage = {
        inputTokens: totalUsage.inputTokens + (u.inputTokens || 0),
        outputTokens: totalUsage.outputTokens + (u.outputTokens || 0),
        totalTokens: totalUsage.totalTokens + (u.totalTokens || (u.inputTokens || 0) + (u.outputTokens || 0)),
      };
    } catch {
      // Usage optional on some compatible providers
    }
  };

  const maxBudget = resolveTaskTokenBudget(kind, direct.model);
  const systemPrompt = buildSystemPrompt(kind);
  const initialMessages = buildUserMessages(params, baseFiles, kind);
  try {
    await runPass(
      systemPrompt,
      initialMessages,
      maxBudget,
      kind === 'edit' ? 0.15 : 0.25
    );

    // Seamless auto-continuation when the model hits max_tokens mid-file/mid-tag
    for (
      let cont = 0;
      cont < MAX_CONTINUATION_PASSES &&
      lastFinishReason === 'length' &&
      !abortSignal?.aborted &&
      (parser.isInsideOpenBlock() || !summaryText.trim());
      cont++
    ) {
      onEvent({ type: 'status', label: `Continuing output (${cont + 1}/${MAX_CONTINUATION_PASSES})…` });
      await runPass(
        systemPrompt,
        [
          ...initialMessages,
          { role: 'assistant', content: rawOutputTail || '<plan>Continuing…</plan>' },
          {
            role: 'user',
            content:
              'Continue seamlessly from the exact character where you stopped. Do NOT repeat any code already written. Finish any remaining code, close all open XML tags, and end with <summary>.',
          },
        ],
        maxBudget,
        0.15
      );
    }
    parser.finish();
  } catch (err) {
    throw new Error(formatFriendlyAiError(err, direct.model));
  }
  console.log(
    `[code-agent] model=${direct.model} kind=${kind} maxOut=${maxBudget} finish=${lastFinishReason || 'ok'} in=${totalUsage.inputTokens} out=${totalUsage.outputTokens}`
  );

  // Automatic surgical retry if any <edit> block failed to match target lines
  if (failedEdits.length > 0 && !abortSignal?.aborted) {
    const affectedFiles = Array.from(new Set(failedEdits.map((e) => e.file)));
    onEvent({ type: 'status', label: 'Retrying surgical edit…' });
    const retryCountBefore = failedEdits.length;
    try {
      const retryPrompt = [
        'One or more surgical <edit> blocks did not match the exact text in the current file(s).',
        'Do NOT rewrite the whole file. Re-emit ONLY corrected <edit file="html|css|js"><search>...</search><replace>...</replace></edit> blocks copying the EXACT verbatim lines from below:',
        '',
        ...failedEdits.map(
          (fe, idx) =>
            `Failed edit #${idx + 1} (${FILE_LABEL[fe.file]}):\nIntended replacement:\n${fe.replace.slice(0, 1200)}`
        ),
        '',
        ...affectedFiles.map(
          (f) => `--- ${FILE_LABEL[f]} ---\n${workingFiles[f].slice(0, 16000)}`
        ),
      ].join('\n\n');
      await runPass(
        'Emit ONLY exact surgical <edit file="html|css|js"><search>exact verbatim lines</search><replace>updated lines</replace></edit> blocks. Never rewrite unchanged code.',
        [{ role: 'user', content: retryPrompt }],
        Math.min(maxBudget, 8192),
        0.1
      );
      parser.finish();
    } catch {
      // Non-fatal; keep any edits that already succeeded
    }
    if (failedEdits.length > retryCountBefore) {
      failedEdits.splice(retryCountBefore);
    }
  }

  // If the model put an entire single-file <!DOCTYPE html> (with embedded <style>/<script>)
  // into index.html while leaving styles.css & script.js empty, split cleanly into all 3 tabs!
  if (
    workingFiles.html.trim() &&
    !workingFiles.css.trim() &&
    !workingFiles.js.trim() &&
    (EMBEDDED_STYLE_TAG_RE.test(workingFiles.html) || EMBEDDED_SCRIPT_TAG_RE.test(workingFiles.html))
  ) {
    const split = extractProjectFromHtml(workingFiles.html);
    if (split.css.trim() || split.js.trim()) {
      workingFiles = {
        html: cleanInjectedHtmlTags(split.html),
        css: split.css.trim(),
        js: split.js.trim(),
      };
      onEvent({ type: 'file_update', file: 'html', content: workingFiles.html, detail: '', ok: true, streaming: true });
      if (workingFiles.css) {
        const d = `write styles.css (${workingFiles.css.split('\n').length} lines)`;
        toolLog.push({ tool: 'create', file: 'css', ok: true, detail: d });
        onEvent({ type: 'file_update', file: 'css', content: workingFiles.css, detail: d, ok: true });
      }
      if (workingFiles.js) {
        const d = `write script.js (${workingFiles.js.split('\n').length} lines)`;
        toolLog.push({ tool: 'create', file: 'js', ok: true, detail: d });
        onEvent({ type: 'file_update', file: 'js', content: workingFiles.js, detail: d, ok: true });
      }
    }
  }

  if (capturedError && !summaryText.trim() && toolLog.length === 0) {
    throw new Error(formatFriendlyAiError(capturedError, direct.model));
  }

  let changed =
    workingFiles.html !== baseFiles.html ||
    workingFiles.css !== baseFiles.css ||
    workingFiles.js !== baseFiles.js;

  // Zero-token local validation; only trigger 1 tiny repair pass if actually broken
  if (changed) {
    onEvent({ type: 'status', label: 'Validating project…' });
    const report = validateStudioProject(workingFiles);
    if (report.ok) {
      const okDetail = 'validate project (0 errors)';
      toolLog.push({ tool: 'read', file: 'js', ok: true, detail: okDetail });
      onEvent({ type: 'tool_done', tool: 'validate', ok: true, detail: okDetail });
    } else {
      onEvent({ type: 'status', label: 'Auto-fixing validation error…' });
      try {
        const repairPrompt = [
          `Fix ONLY these validation errors using surgical <edit file="html|css|js"><search>...</search><replace>...</replace></edit> blocks (do NOT rewrite whole files):`,
          ...report.errors.map((e, i) => `${i + 1}. ${e}`),
          '',
          `--- index.html ---\n${workingFiles.html.slice(0, 6000)}`,
          `--- script.js ---\n${workingFiles.js.slice(0, 14000)}`,
        ].join('\n');
        await runPass(
          'Fix the reported syntax or DOM ID error using ONLY surgical <edit file="html|css|js"><search>exact lines</search><replace>fixed lines</replace></edit> blocks.',
          [{ role: 'user', content: repairPrompt }],
          Math.min(maxBudget, 8192),
          0.1
        );
        parser.finish();
        const recheck = validateStudioProject(workingFiles);
        const detail = recheck.ok ? 'validate fixed (0 errors)' : `validate warning (${recheck.errors[0]})`;
        toolLog.push({ tool: 'read', file: 'js', ok: recheck.ok, detail });
        onEvent({ type: 'tool_done', tool: 'validate', ok: recheck.ok, detail });
      } catch {
        // Keep generated files if optional repair fails
      }
    }
    changed =
      workingFiles.html !== baseFiles.html ||
      workingFiles.css !== baseFiles.css ||
      workingFiles.js !== baseFiles.js;
  }

  const trimmedSummary = summaryText.trim();
  if (!trimmedSummary && !changed) {
    if (lastFinishReason === 'length') {
      throw new Error(
        `Model "${direct.model}" hit its ${maxBudget}-token output limit (${totalUsage.outputTokens} output tokens) before finishing. If you just edited .env, restart the server so DEEPSEEK_MODEL takes effect, or try a simpler prompt.`
      );
    }
    throw new Error(
      `The AI model ("${direct.model}") returned an empty response. Check DEEPSEEK_MODEL and your API balance in .env.`
    );
  }

  const result: CodeAgentResult = {
    html: workingFiles.html,
    css: workingFiles.css,
    js: workingFiles.js,
    summary: trimmedSummary || 'Updated your Code Studio files.',
    title: suggestedTitle,
    changed,
    toolLog,
    usage: totalUsage.totalTokens > 0 ? totalUsage : undefined,
  };

  onEvent({ type: 'done', result });
  return result;
}

/** Non-streaming wrapper for callers that expect a single JSON response. */
export async function runCodeStudioAgent(params: CodeAgentRequest): Promise<CodeAgentResult> {
  return streamCodeStudioAgent(params, () => {});
}
