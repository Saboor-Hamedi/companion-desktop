/**
 * @file server/services/writeAgent.ts
 * Streaming Writing Agent powered via the Supabase Edge Function (`companion-deepseek-ai`).
 * Supports conversational Q&A, selection-targeted & surgical `<edit>` updates, and live streaming.
 */
import {
  isEdgeDeepSeekConfigured,
  streamEdgeDeepSeekChat,
} from './edgeDeepSeek.ts';
import {
  CLEAR_DRAFT_COMMAND_RE,
  EDIT_CONFLICT_MARKER_RE,
  EDIT_REPLACE_TAG_RE,
  EDIT_SEARCH_TAG_RE,
  GREETING_ONLY_RE,
  MUTATION_VERB_RE,
  QUESTION_INTENT_RE,
  REASONING_MODEL_RE,
  REWRITE_DRAFT_FROM_SCRATCH_RE,
  SURROUNDING_QUOTES_RE,
  WRITE_OPEN_XML_RE,
} from './agentRegex.ts';
import { compressConversationHistory, resolveAgentModelName } from './agentContextUtils.ts';
import { formatFriendlyAiError, type AgentChangeDiff, type CodeAgentUsage } from './codeAgent.ts';
import { buildCompactDiff } from './codeAgentSupport.ts';
import { extractUrlsFromText, scrapeWebUrl } from './webScraper.ts';
import { buildMascotAgentBrief } from '../../src/utils/mascots.ts';
import { findClosestSnippetInFile } from '../../src/utils/studioTools.ts';

const VALID_CATEGORIES = ['Study Notes', 'Discussion', 'Question', 'Resources', 'Tips'] as const;
const MAX_HISTORY_TURNS = 6;
const MAX_HISTORY_CHARS = 550;
const MAX_CODE_SUMMARY_CHARS = 4000;
const MAX_DRAFT_CONTEXT_CHARS = 28000;
const MAX_CONTINUATION_PASSES = 2;

export interface WriteAgentRequest {
  prompt: string;
  tone?: string;
  model?: string;
  currentTitle?: string;
  currentContent?: string;
  selectedText?: string;
  codeSummary?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

export interface WriteAgentResult {
  title: string;
  content: string;
  category?: string;
  summary: string;
  changed: boolean;
  tools: string[];
  changes?: AgentChangeDiff[];
  usage?: CodeAgentUsage;
}

export type WriteAgentStreamEvent =
  | { type: 'status'; label: string }
  | { type: 'reasoning_delta'; delta: string }
  | { type: 'text_delta'; delta: string }
  | { type: 'title_update'; title: string }
  | { type: 'content_update'; content: string; streaming?: boolean }
  | { type: 'category_update'; category: string }
  | { type: 'change_diff'; change: AgentChangeDiff }
  | { type: 'tool_done'; detail: string; ok: boolean }
  | { type: 'done'; result: WriteAgentResult }
  | { type: 'error'; message: string };

type WriteKind = 'chat' | 'edit' | 'write';

/**
 * Selects the writing mode accurately without brittle verb lock-in.
 * Pure greetings and pure questions take `chat` (plain Markdown, zero edits);
 * existing drafts take surgical `edit`; empty drafts or explicit rewrites take `write`.
 */
function classifyWriteTask(prompt: string, hasDraft: boolean): WriteKind {
  const clean = prompt.trim();
  if (GREETING_ONLY_RE.test(clean)) return 'chat';
  if (QUESTION_INTENT_RE.test(clean) && !MUTATION_VERB_RE.test(clean)) return 'chat';
  if (!hasDraft || REWRITE_DRAFT_FROM_SCRATCH_RE.test(clean)) return 'write';
  return 'edit';
}

/**
 * Production output token budgets: maximizes safe headroom so long articles and
 * reasoning passes never truncate. `DEEPSEEK_MAX_TOKENS` acts as a direct override.
 */
function resolveWriteTokenBudget(kind: WriteKind, model: string): number {
  const envOverride = Number(process.env.DEEPSEEK_MAX_TOKENS);
  if (Number.isFinite(envOverride) && envOverride >= 1024) {
    return Math.floor(envOverride);
  }
  const isReasoning = REASONING_MODEL_RE.test(model);
  if (kind === 'chat') return isReasoning ? 8192 : 4096;
  if (kind === 'edit') return isReasoning ? 16384 : 8192;
  return isReasoning ? 24576 : 8192;
}

/** Normalizes smart/curly quotes & dashes so LLM prose searches match exact draft text reliably. */
function normalizeProsePunctuation(str: string): string {
  return str
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00A0/g, ' ');
}

/** Strips accidental outer markdown fences (` ```markdown ... ``` `) from `<content>` output. */
function stripOuterMarkdownFence(raw: string): string {
  const trimmed = raw.replace(/^\n/, '').trim();
  const match = trimmed.match(/^```(?:markdown|md|txt)?\s*\n([\s\S]*?)\n```\s*$/i);
  return match ? match[1].trim() : trimmed;
}

/** Applies an exact, CRLF-normalized, smart-quote-tolerant, or trimmed-line surgical replacement to the draft body. */
export function applyDraftEdit(source: string, search: string, replace: string): { next: string; ok: boolean } {
  if (!search) return { next: source, ok: false };
  if (source.includes(search)) {
    return { next: source.replace(search, () => replace), ok: true };
  }
  const normSrc = source.replace(/\r\n/g, '\n');
  const normSearch = search.replace(/\r\n/g, '\n');
  const normReplace = replace.replace(/\r\n/g, '\n');
  if (normSrc.includes(normSearch)) {
    return { next: normSrc.replace(normSearch, () => normReplace), ok: true };
  }

  // Fallback 1: match contiguous lines ignoring trailing whitespace & smart punctuation differences
  const srcLines = normSrc.split('\n');
  const targetLines = normSearch.split('\n');
  if (targetLines.length > 0 && srcLines.length >= targetLines.length) {
    let foundIdx = -1;
    let foundCount = 0;
    for (let i = 0; i <= srcLines.length - targetLines.length; i++) {
      let matched = true;
      for (let j = 0; j < targetLines.length; j++) {
        if (
          normalizeProsePunctuation(srcLines[i + j].trimEnd()) !==
          normalizeProsePunctuation(targetLines[j].trimEnd())
        ) {
          matched = false;
          break;
        }
      }
      if (matched) {
        foundIdx = i;
        foundCount++;
      }
    }
    if (foundCount === 1 && foundIdx !== -1) {
      const before = srcLines.slice(0, foundIdx);
      const after = srcLines.slice(foundIdx + targetLines.length);
      return { next: [...before, normReplace, ...after].join('\n'), ok: true };
    }
  }

  // Fallback 2: unique substring match after smart-quote & dash normalization (same string length)
  const foldedSrc = normalizeProsePunctuation(normSrc);
  const foldedSearch = normalizeProsePunctuation(normSearch);
  const firstIdx = foldedSrc.indexOf(foldedSearch);
  if (firstIdx !== -1 && foldedSrc.indexOf(foldedSearch, firstIdx + 1) === -1) {
    return {
      next: `${normSrc.slice(0, firstIdx)}${normReplace}${normSrc.slice(firstIdx + foldedSearch.length)}`,
      ok: true,
    };
  }
  return { next: source, ok: false };
}

/** Builds a crisp, strictly language-faithful system prompt for the Writing Agent. */
function buildWriteSystemPrompt(kind: WriteKind, tone: string): string {
  const languageRule =
    'LANGUAGE RULE (STRICT): Always write in the EXACT language(s) the user asks for (e.g., Bahasa Indonesia / Melayu, Arabic العربية, English, bilingual Bahasa + Arabic, etc.). If the user asks for two languages, include BOTH cleanly. If no language is specified, match the language of the user prompt (or current draft). NEVER switch to Persian (Farsi) or any unrequested language.';
  const linkedCodeRule = [
    'CONNECTED CODE STUDIO (READ-ONLY CONTEXT):',
    '- You are connected to the user’s Code Studio tab. When [LINKED CODE STUDIO PROJECT] is present, you can see the actual HTML/CSS/JS game or interactive app they built.',
    '- Reference its real title, mechanics, controls, scoring, and features accurately — never invent controls or mechanics that are not in the code.',
    '- OWNERSHIP BOUNDARY: You ONLY own the Write editor (title, category, Markdown body). You NEVER delete, overwrite, or output code to modify Code Studio files.',
  ].join('\n');

  const mascotRule = buildMascotAgentBrief('markdown');

  if (kind === 'chat') {
    return [
      'You are the Companion Editorial Writing Agent.',
      languageRule,
      linkedCodeRule,
      mascotRule,
      'Reply concisely in clean Markdown.',
    ].join('\n');
  }

  const tagSpec =
    kind === 'edit'
      ? [
          'SURGICAL EDITING RULE (CRITICAL):',
          '- If the user is ONLY asking a question or brainstorming (no draft change requested), reply in plain Markdown without XML tags.',
          '- When editing an existing draft, NEVER rewrite the entire post from the beginning.',
          '- ALWAYS use targeted `<edit><search>exact snippet copied verbatim from current body</search><replace>updated snippet</replace></edit>` blocks so ONLY the sections that need changes are touched.',
          '- Use `<content>full updated Markdown body</content>` ONLY if the user explicitly asks to translate or rewrite the entire post.',
          '',
          'OUTPUT FORMAT (strict XML tags, no code fences wrapping the tags):',
          '<plan>1 friendly sentence speaking directly to the user about what section you are editing and why.</plan>',
          'Optional: <title>Updated Title</title> (only if title should change)',
          '<edit><search>exact verbatim snippet from current body</search><replace>updated snippet</replace></edit>',
          '<summary>Conversational Markdown (2-3 sentences in the user’s language): clearly explain what changed and suggest 1 smart improvement or next step.</summary>',
        ]
      : [
          'OUTPUT FORMAT (if the user is only asking a question, reply in plain Markdown; otherwise use strict XML tags, no code fences wrapping the tags):',
          '<plan>1 friendly sentence speaking directly to the user introducing the post structure and language(s).</plan>',
          '<title>Crisp headline in the requested language(s)</title>',
          `<category>One of: ${VALID_CATEGORIES.join(', ')}</category>`,
          '<content>Well-structured Markdown body with clear subheadings, clean paragraphs, and 2-3 relevant hashtags at the end.</content>',
          '<summary>Conversational Markdown (2-3 sentences in the user’s language): summarize what you wrote and suggest 1 follow-up tweak (e.g. tone, section, or linked game post).</summary>',
        ];

  return [
    `You are the Companion Editorial Writing Agent (desired tone: ${tone}).`,
    'Keep internal reasoning brief and direct so responses are fast and token-efficient.',
    languageRule,
    linkedCodeRule,
    mascotRule,
    'Write with crisp hooks, clear structure, concrete details, and zero fluff.',
    '',
    ...tagSpec,
  ].join('\n');
}

/** Builds compact conversation messages with draft, scraped web source & Code Studio context. */
function buildWriteMessages(
  params: WriteAgentRequest,
  kind: WriteKind,
  scrapedContext?: string
): Array<{ role: 'user' | 'assistant'; content: string }> {
  const history = compressConversationHistory(
    params.history,
    MAX_HISTORY_TURNS,
    MAX_HISTORY_CHARS
  );

  const parts: string[] = [];
  if (params.currentTitle?.trim() || params.currentContent?.trim()) {
    parts.push(
      `[CURRENT POST DRAFT]\nTitle: ${params.currentTitle || '(untitled)'}\nBody:\n${(params.currentContent || '').slice(0, MAX_DRAFT_CONTEXT_CHARS)}`
    );
  }
  if (params.selectedText?.trim()) {
    parts.push(
      `[USER SELECTED PASSAGE — focus surgical <edit> on this exact passage unless asked otherwise]\n${params.selectedText.slice(0, 4000)}`
    );
  }
  if (params.codeSummary?.trim()) {
    parts.push(`[LINKED CODE STUDIO PROJECT]\n${params.codeSummary.slice(0, MAX_CODE_SUMMARY_CHARS)}`);
  }
  if (scrapedContext?.trim()) {
    parts.push(scrapedContext);
  }
  parts.push(params.prompt);
  return [...history, { role: 'user', content: parts.join('\n\n') }];
}

/**
 * Streams the Writing Agent in a single token-efficient pass, emitting live
 * title, Markdown body, reasoning, tool badges, and exact token usage.
 */
export async function streamWriteAgent(
  params: WriteAgentRequest,
  onEvent: (event: WriteAgentStreamEvent) => void,
  abortSignal?: AbortSignal
): Promise<WriteAgentResult> {
  // Fast deterministic 0-token `clear` command
  if (CLEAR_DRAFT_COMMAND_RE.test(params.prompt)) {
    onEvent({ type: 'title_update', title: '' });
    onEvent({ type: 'content_update', content: '', streaming: false });
    onEvent({ type: 'tool_done', detail: 'clear post title & body', ok: true });
    const cleared: WriteAgentResult = {
      title: '',
      content: '',
      summary: 'Cleared your post title and body.',
      changed: true,
      tools: ['clear post title & body'],
    };
    onEvent({ type: 'done', result: cleared });
    return cleared;
  }

  if (!isEdgeDeepSeekConfigured()) {
    throw new Error(formatFriendlyAiError('Supabase Edge Function not configured'));
  }

  const baseTitle = params.currentTitle || '';
  const baseContent = params.currentContent || '';
  const hasDraft = Boolean(baseTitle.trim() || baseContent.trim());
  const tone = (params.tone || 'Professional').trim();
  const kind = classifyWriteTask(params.prompt, hasDraft);
  const activeModel = resolveAgentModelName('deepseek-flash', kind, params.model);
  const edgeModelOverride = params.model || activeModel;

  let workingTitle = baseTitle;
  let workingContent = baseContent;
  let resolvedCategory: string | undefined;
  let summaryText = '';
  let planStreamed = false;
  let planEnded = false;
  const tools: string[] = [];
  const changes: AgentChangeDiff[] = [];
  const failedEdits: Array<{ search: string; replace: string }> = [];
  let lastFinishReason = '';
  let usage: CodeAgentUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };

  // Stateful tag parser for <plan>, <title>, <category>, <content>, <edit>, <clear/>, <summary>
  let buffer = '';
  let seenAnyTag = false;
  type State =
    | { mode: 'root' }
    | { mode: 'plan' | 'summary' }
    | { mode: 'title' | 'category' | 'edit'; buf: string }
    | { mode: 'content'; buf: string; lastEmitLen: number };
  let state: State = { mode: 'root' };

  const drain = (isFinal: boolean) => {
    let guard = 0;
    while (buffer.length > 0 && guard++ < 500) {
      if (state.mode === 'root') {
        const m = WRITE_OPEN_XML_RE.exec(buffer);
        if (!m) {
          const lt = buffer.lastIndexOf('<');
          if (!isFinal && lt !== -1 && buffer.length - lt < 24) {
            const safe = buffer.slice(0, lt);
            if (safe && !seenAnyTag) {
              summaryText += safe;
              onEvent({ type: 'text_delta', delta: safe });
            }
            buffer = buffer.slice(lt);
            return;
          }
          if (!seenAnyTag && buffer) {
            summaryText += buffer;
            onEvent({ type: 'text_delta', delta: buffer });
          }
          buffer = '';
          return;
        }
        const before = buffer.slice(0, m.index);
        if (before.trim() && !seenAnyTag) {
          summaryText += before;
          onEvent({ type: 'text_delta', delta: before });
        }
        seenAnyTag = true;
        buffer = buffer.slice(m.index + m[0].length);
        const tag = m[1].toLowerCase();
        if (tag === 'clear') {
          workingTitle = '';
          workingContent = '';
          onEvent({ type: 'title_update', title: '' });
          onEvent({ type: 'content_update', content: '', streaming: false });
          tools.push('clear post draft');
          onEvent({ type: 'tool_done', detail: 'clear post draft', ok: true });
          continue;
        }
        if (tag === 'plan') state = { mode: 'plan' };
        else if (tag === 'summary') state = { mode: 'summary' };
        else if (tag === 'title') state = { mode: 'title', buf: '' };
        else if (tag === 'category') state = { mode: 'category', buf: '' };
        else if (tag === 'edit') state = { mode: 'edit', buf: '' };
        else if (tag === 'content') {
          state = { mode: 'content', buf: '', lastEmitLen: 0 };
          onEvent({ type: 'status', label: 'Writing draft…' });
        }
        continue;
      }

      const closeTag = `</${state.mode}>`;
      const closeIdx = buffer.toLowerCase().indexOf(closeTag);
      if (closeIdx !== -1) {
        const inner = buffer.slice(0, closeIdx);
        buffer = buffer.slice(closeIdx + closeTag.length);

        if (state.mode === 'plan') {
          if (inner) {
            planStreamed = true;
            summaryText += inner;
            onEvent({ type: 'text_delta', delta: inner });
          }
        } else if (state.mode === 'summary') {
          if (inner) {
            if (planStreamed && !planEnded) {
              planEnded = true;
              summaryText += '\n\n';
              onEvent({ type: 'text_delta', delta: '\n\n' });
            }
            summaryText += inner;
            onEvent({ type: 'text_delta', delta: inner });
          }
        } else if (state.mode === 'title') {
          const t = (state.buf + inner).replace(SURROUNDING_QUOTES_RE, '').trim();
          if (t) {
            const prevTitle = workingTitle;
            workingTitle = t;
            if (prevTitle !== t) {
              const diff = buildCompactDiff('Post Title', prevTitle, t, 'title');
              changes.push(diff);
              onEvent({ type: 'change_diff', change: diff });
            }
            onEvent({ type: 'title_update', title: t });
            tools.push('update title');
            onEvent({ type: 'tool_done', detail: 'update title', ok: true });
          }
        } else if (state.mode === 'category') {
          const cat = (state.buf + inner).trim();
          if ((VALID_CATEGORIES as readonly string[]).includes(cat)) {
            resolvedCategory = cat;
            onEvent({ type: 'category_update', category: cat });
          }
        } else if (state.mode === 'content') {
          const full = stripOuterMarkdownFence(state.buf + inner);
          const prevContent = workingContent;
          workingContent = full;
          if (prevContent !== full) {
            const diff = buildCompactDiff('Post Body', prevContent, full, 'body');
            changes.push(diff);
            onEvent({ type: 'change_diff', change: diff });
          }
          onEvent({ type: 'content_update', content: full, streaming: false });
          const label = hasDraft ? 'update post body' : 'write post body';
          tools.push(label);
          onEvent({ type: 'tool_done', detail: label, ok: true });
        } else if (state.mode === 'edit') {
          const rawEdit = state.buf + inner;
          const sm = rawEdit.match(EDIT_SEARCH_TAG_RE);
          const rm = rawEdit.match(EDIT_REPLACE_TAG_RE);
          const cm = !sm || !rm ? rawEdit.match(EDIT_CONFLICT_MARKER_RE) : null;
          const search = sm && rm ? sm[1].replace(/^\n/, '').replace(/\n$/, '') : cm ? cm[1].replace(/^\n/, '').replace(/\n$/, '') : '';
          const replace = sm && rm ? rm[1].replace(/^\n/, '').replace(/\n$/, '') : cm ? cm[2].replace(/^\n/, '').replace(/\n$/, '') : '';
          if (search) {
            const prevContent = workingContent;
            const res = applyDraftEdit(workingContent, search, replace);
            if (res.ok) {
              workingContent = res.next;
              const diff = buildCompactDiff('Post Body', prevContent, workingContent, 'body');
              changes.push(diff);
              onEvent({ type: 'change_diff', change: diff });
              onEvent({ type: 'content_update', content: workingContent, streaming: false });
              tools.push('update draft section');
              onEvent({ type: 'tool_done', detail: 'update draft section', ok: true });
            } else {
              failedEdits.push({ search, replace });
              tools.push('update draft section (target not found)');
              onEvent({ type: 'tool_done', detail: 'update draft section (target not found)', ok: false });
            }
          } else if (rawEdit.trim()) {
            failedEdits.push({ search: rawEdit.slice(0, 600), replace: rawEdit.slice(0, 1200) });
          }
        }
        state = { mode: 'root' };
        continue;
      }

      const keepTail = isFinal ? 0 : closeTag.length;
      if (buffer.length <= keepTail) return;
      const safe = buffer.slice(0, buffer.length - keepTail);
      buffer = buffer.slice(buffer.length - keepTail);

      if (state.mode === 'plan') {
        onEvent({ type: 'status', label: 'Planning…' });
        planStreamed = true;
        summaryText += safe;
        onEvent({ type: 'text_delta', delta: safe });
      } else if (state.mode === 'summary') {
        if (planStreamed && !planEnded) {
          planEnded = true;
          summaryText += '\n\n';
          onEvent({ type: 'text_delta', delta: '\n\n' });
        }
        summaryText += safe;
        onEvent({ type: 'text_delta', delta: safe });
      } else if (state.mode === 'content') {
        state.buf += safe;
        if (state.buf.length - state.lastEmitLen >= 100) {
          state.lastEmitLen = state.buf.length;
          const partial = state.buf.replace(/^\n/, '');
          workingContent = partial;
          onEvent({ type: 'content_update', content: partial, streaming: true });
        }
      } else if ('buf' in state) {
        state.buf += safe;
      }
    }
  };

  onEvent({ type: 'status', label: kind === 'chat' ? 'Thinking…' : 'Understanding request…' });

  // Automatically read any public URLs pasted or dropped into the prompt
  let scrapedContext = '';
  const urls = extractUrlsFromText(params.prompt, 2);
  if (urls.length > 0 && !abortSignal?.aborted) {
    const blocks: string[] = [];
    for (const url of urls) {
      onEvent({ type: 'status', label: `Reading ${url.replace(/^https?:\/\//, '').slice(0, 36)}…` });
      try {
        const page = await scrapeWebUrl(url);
        blocks.push(
          `[SCRAPED WEB SOURCE: ${page.url}]\nTitle: ${page.title}${page.description ? `\nDescription: ${page.description}` : ''}\nContent (${page.wordCount} words):\n${page.content}`
        );
        tools.push(`read ${new URL(page.url).hostname}`);
        onEvent({ type: 'tool_done', detail: `read ${new URL(page.url).hostname} (${page.wordCount}w)`, ok: true });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'failed to fetch';
        tools.push(`read link failed (${msg})`);
        onEvent({ type: 'tool_done', detail: `read link failed (${msg})`, ok: false });
      }
    }
    scrapedContext = blocks.join('\n\n');
  }

  let rawOutputTail = '';

  const runWritePass = async (
    system: string,
    messages: Array<{ role: 'user' | 'assistant'; content: string }>,
    maxOutputTokens: number,
    temperature: number
  ) => {
    const passResult = await streamEdgeDeepSeekChat(
      {
        system,
        messages,
        model: edgeModelOverride,
        temperature,
        maxOutputTokens,
        abortSignal,
      },
      {
        onReasoningDelta: (rText) => {
          onEvent({ type: 'status', label: 'Reasoning…' });
          onEvent({ type: 'reasoning_delta', delta: rText });
        },
        onTextDelta: (delta) => {
          rawOutputTail = (rawOutputTail + delta).slice(-6000);
          if (kind === 'chat') {
            summaryText += delta;
            onEvent({ type: 'text_delta', delta });
          } else {
            buffer += delta;
            drain(false);
          }
        },
      }
    );

    lastFinishReason = passResult.finishReason || lastFinishReason;
    usage = {
      inputTokens: usage.inputTokens + passResult.usage.inputTokens,
      outputTokens: usage.outputTokens + passResult.usage.outputTokens,
      totalTokens: usage.totalTokens + passResult.usage.totalTokens,
    };
  };

  const maxBudget = resolveWriteTokenBudget(kind, activeModel);
  const systemPrompt = buildWriteSystemPrompt(kind, tone);
  const initialMessages = buildWriteMessages(params, kind, scrapedContext);
  try {
    await runWritePass(systemPrompt, initialMessages, maxBudget, kind === 'edit' ? 0.35 : 0.6);

    for (
      let cont = 0;
      cont < MAX_CONTINUATION_PASSES &&
      lastFinishReason === 'length' &&
      !abortSignal?.aborted &&
      (kind === 'chat' ? !summaryText.trim() : state.mode !== 'root' || !summaryText.trim());
      cont++
    ) {
      onEvent({ type: 'status', label: `Continuing draft (${cont + 1}/${MAX_CONTINUATION_PASSES})…` });
      await runWritePass(
        systemPrompt,
        [
          ...initialMessages,
          { role: 'assistant', content: rawOutputTail || '<plan>Continuing…</plan>' },
          {
            role: 'user',
            content:
              'Continue seamlessly from the exact character where you stopped. Do NOT repeat anything already written. Close all open XML tags and end with <summary>.',
          },
        ],
        maxBudget,
        0.35
      );
    }
    if (kind !== 'chat') drain(true);
  } catch (err) {
    throw new Error(formatFriendlyAiError(err, activeModel));
  }

  // Automatic surgical retry with closest-snippet hints if any <edit> block failed
  if (failedEdits.length > 0 && !abortSignal?.aborted) {
    onEvent({ type: 'status', label: 'Retrying surgical edit…' });
    const retryCountBefore = failedEdits.length;
    try {
      const retryPrompt = [
        'One or more surgical <edit> blocks did not match the exact text in the current draft.',
        'Re-emit ONLY corrected <edit><search>exact verbatim text copied below</search><replace>updated text</replace></edit> blocks:',
        ...failedEdits.map((fe, idx) => {
          const closest = findClosestSnippetInFile(workingContent, fe.search, 3);
          return [
            `Failed edit #${idx + 1} intended replacement:\n${fe.replace.slice(0, 1200)}`,
            closest ? `CLOSEST ACTUAL LINES (lines ${closest.startLine}-${closest.endLine}):\n${closest.snippet}` : '',
          ].filter(Boolean).join('\n');
        }),
        `--- CURRENT DRAFT BODY ---\n${workingContent.slice(0, MAX_DRAFT_CONTEXT_CHARS)}`,
      ].join('\n\n');
      await runWritePass(
        'Emit ONLY exact surgical <edit><search>exact verbatim text</search><replace>updated text</replace></edit> blocks. Never rewrite unchanged parts of the draft.',
        [{ role: 'user', content: retryPrompt }],
        Math.min(maxBudget, 8192),
        0.15
      );
      drain(true);
    } catch {
      // Keep any edits that already succeeded
    }
    if (failedEdits.length > retryCountBefore) failedEdits.splice(retryCountBefore);
  }

  // Automatic apply recovery if model claimed an edit (or user selected a passage) without emitting XML tags
  const preRecoveryChanged = workingTitle !== baseTitle || workingContent !== baseContent;
  const claimedEditInProse =
    /\b(updated|edited|changed|modified|rewrote|polished|tightened|translated|added|fixed|i'?ve\s+(?:updated|edited|rewritten|polished|added)|i\s+have\s+(?:updated|edited|rewritten|polished|added))\b/i.test(
      summaryText
    );
  if (!preRecoveryChanged && kind !== 'chat' && !abortSignal?.aborted && (claimedEditInProse || Boolean(params.selectedText?.trim()))) {
    onEvent({ type: 'status', label: 'Applying edits to draft…' });
    try {
      const applyPrompt = [
        `User request: ${params.prompt}`,
        '',
        'You replied in prose without emitting `<edit>`, `<title>`, or `<content>` XML tags, so ZERO changes were written to the editor.',
        hasDraft
          ? 'Apply the requested change NOW using exact `<edit><search>exact verbatim text</search><replace>updated text</replace></edit>` blocks (or `<content>full body</content>` if rewriting everything). Emit ONLY XML tags.'
          : 'Emit `<title>...</title>` and `<content>...</content>` NOW. Emit ONLY XML tags.',
        '',
        hasDraft
          ? `--- CURRENT DRAFT ---\nTitle: ${workingTitle}\nBody:\n${workingContent.slice(0, MAX_DRAFT_CONTEXT_CHARS)}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');
      await runWritePass(
        'Emit ONLY XML tags (`<title>`, `<edit><search>...</search><replace>...</replace></edit>`, or `<content>`). Zero prose outside XML tags.',
        [{ role: 'user', content: applyPrompt }],
        Math.min(maxBudget, 8192),
        0.15
      );
      drain(true);
    } catch {
      // Handled by honesty guard below
    }
  }

  const changed = workingTitle !== baseTitle || workingContent !== baseContent;
  const trimmedSummary = summaryText.trim();
  if (!trimmedSummary && !changed) {
    if (lastFinishReason === 'length') {
      throw new Error('The response hit the output token limit before finishing. Try a shorter request.');
    }
    throw new Error(
      `The Supabase Edge AI model ("${activeModel}") returned an empty response. Verify your companion-deepseek-ai Edge Function and DeepSeek balance.`
    );
  }

  const fallbackWriteSummary =
    changes.length > 0
      ? `Updated ${changes.map((c) => `${c.label} (+${c.added}/-${c.removed})`).join(', ')}. Let me know if you'd like to refine the tone or expand a section.`
      : 'Done. What would you like to work on next?';

  let finalSummary = trimmedSummary || fallbackWriteSummary;
  if (!changed && (failedEdits.length > 0 || (kind !== 'chat' && claimedEditInProse))) {
    finalSummary =
      'No draft text was modified because the edit could not be matched cleanly. Highlight the exact passage you want changed or ask to rewrite the section.';
  }

  const result: WriteAgentResult = {
    title: workingTitle,
    content: workingContent,
    category: resolvedCategory,
    summary: finalSummary,
    changed,
    tools,
    changes: changes.length > 0 ? changes : undefined,
    usage: usage.totalTokens > 0 ? usage : undefined,
  };
  onEvent({ type: 'done', result });
  return result;
}
