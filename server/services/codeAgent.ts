/**
 * @file server/services/codeAgent.ts
 * Streaming Code Studio & Game Engine AI Agent powered by the Vercel AI SDK
 * (`ai` + `@ai-sdk/openai`) talking directly to DeepSeek via `.env`.
 * Supports dedicated `'debug'` root-cause analysis & repair mode with exact
 * V8 `vm.Script` syntax diagnostics, numbered failing-line context, `<analysis>`
 * streaming, surgical `<edit>` patches, auto-continuation, and auto-verification.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { createOpenAI } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { getDeepSeekDirectConfig } from '../config/env.ts';
import type { StudioProjectFiles } from '../../src/types/index.ts';
import {
  buildAgentErrorReport,
  diagnoseStudioProject,
  type StudioDiagnostic,
} from '../../src/utils/studioDiagnostics.ts';
import {
  applyStudioToolCalls,
  type StudioToolExecutionLog,
  type StudioToolFile,
} from '../../src/utils/studioTools.ts';
import { extractProjectFromHtml } from '../../src/utils/codeCompiler.ts';
import {
  EMBEDDED_SCRIPT_TAG_RE,
  EMBEDDED_STYLE_TAG_RE,
  SURROUNDING_QUOTES_RE,
} from './agentRegex.ts';
import { resolveAgentModelName } from './agentContextUtils.ts';
import { CodeStreamParser } from './codeStreamParser.ts';
import {
  buildCompactDiff,
  buildSystemPrompt,
  buildUserMessages,
  checkJsSyntaxWithVm,
  classifyTask,
  cleanInjectedHtmlTags,
  collectRuntimeErrors,
  FILE_LABEL,
  formatFriendlyAiError,
  resolveTaskTokenBudget,
  type AgentChangeDiff,
  type CodeAgentRequest,
  type CodeAgentResult,
  type CodeAgentStreamEvent,
  type CodeAgentUsage,
} from './codeAgentSupport.ts';

export {
  formatFriendlyAiError,
  type AgentChangeDiff,
  type CodeAgentRequest,
  type CodeAgentResult,
  type CodeAgentStreamEvent,
  type CodeAgentUsage,
} from './codeAgentSupport.ts';

const MAX_CONTINUATION_PASSES = 2;
const MAX_REPAIR_PASSES = 1;
const MAX_REPAIR_OUTPUT_TOKENS = 2048;

/**
 * Runs the streaming Code Studio & Game Engine AI Agent.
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

  // Merge client-reported runtime errors + server-verified static diagnostics before planning
  const runtimeErrors = collectRuntimeErrors(params);
  const preflightReport = hasExisting
    ? diagnoseStudioProject(baseFiles, { checkJsSyntax: checkJsSyntaxWithVm })
    : { ok: true, diagnostics: [], errors: [], warnings: [] };
  const mergedDiagnostics: StudioDiagnostic[] = [...preflightReport.diagnostics];
  for (const cd of params.diagnostics || []) {
    if (!mergedDiagnostics.some((d) => d.file === cd.file && d.line === cd.line && d.message === cd.message)) {
      mergedDiagnostics.push(cd);
    }
  }
  const hasAnyErrors =
    runtimeErrors.length > 0 || mergedDiagnostics.some((d) => d.severity === 'error');
  const kind = classifyTask(params, hasExisting, hasAnyErrors);

  let workingFiles: StudioProjectFiles = { ...baseFiles };
  let allowFullFileWrites = true;
  const toolLog: StudioToolExecutionLog[] = [];
  const failedEdits: Array<{ file: StudioToolFile; search: string; replace: string }> = [];
  let suggestedTitle: string | undefined;
  let summaryText = '';
  let planStreamed = false;
  let planEnded = false;
  const changes: AgentChangeDiff[] = [];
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
    onAnalysisDelta: (delta) => {
      onEvent({ type: 'status', label: 'Analyzing root cause…' });
      onEvent({ type: 'reasoning_delta', delta });
    },
    onPlanDelta: (delta) => {
      onEvent({ type: 'status', label: kind === 'debug' ? 'Planning fix…' : 'Planning…' });
      planStreamed = true;
      summaryText += delta;
      onEvent({ type: 'text_delta', delta });
    },
    onSummaryDelta: (delta) => {
      if (planStreamed && !planEnded) {
        planEnded = true;
        const sep = '\n\n';
        summaryText += sep;
        onEvent({ type: 'text_delta', delta: sep });
      }
      summaryText += delta;
      onEvent({ type: 'text_delta', delta });
    },
    onFileStart: (file) => {
      onEvent({ type: 'tool_start', tool: 'create_file', file, label: `Writing ${FILE_LABEL[file]}…` });
    },
    onFileProgress: (file, contentSoFar) => {
      if (!allowFullFileWrites) return;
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
      if (!allowFullFileWrites) {
        onEvent({
          type: 'tool_done',
          tool: 'skip',
          file,
          ok: false,
          detail: `skipped full rewrite of ${FILE_LABEL[file]} during surgical repair`,
        });
        return;
      }
      const prev = baseFiles[file];
      const cleaned = file === 'html' ? cleanInjectedHtmlTags(content) : content.trim();
      workingFiles = { ...workingFiles, [file]: cleaned };
      const detail = `write ${FILE_LABEL[file]} (${cleaned ? cleaned.split('\n').length : 0} lines)`;
      toolLog.push({ tool: 'create', file, ok: true, detail });
      if (prev !== cleaned) {
        const diff = buildCompactDiff(FILE_LABEL[file], prev, cleaned, file);
        changes.push(diff);
        onEvent({ type: 'change_diff', change: diff });
      }
      onEvent({ type: 'file_update', file, content: cleaned, detail, ok: true, streaming: false });
    },
    onEditComplete: ({ file, search, replace }) => {
      const prev = workingFiles[file];
      const applied = applyStudioToolCalls(workingFiles, [
        { tool: 'update', file, target: search, replacement: replace },
      ]);
      const entry = applied.toolLog[0];
      if (entry?.ok) {
        const nextContent =
          file === 'html' ? cleanInjectedHtmlTags(applied.files[file]) : applied.files[file];
        workingFiles = { ...workingFiles, [file]: nextContent };
        toolLog.push(entry);
        if (prev !== nextContent) {
          const diff = buildCompactDiff(FILE_LABEL[file], prev, nextContent, file);
          changes.push(diff);
          onEvent({ type: 'change_diff', change: diff });
        }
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

  onEvent({
    type: 'status',
    label:
      kind === 'debug'
        ? `Diagnosing ${hasAnyErrors ? 'errors' : 'code'}…`
        : kind === 'chat'
        ? 'Thinking…'
        : kind === 'build'
        ? 'Designing project…'
        : 'Planning edit…',
  });

  let rawOutputTail = '';

  const runPass = async (
    system: string,
    messages: Array<{ role: 'user' | 'assistant'; content: string }>,
    maxOutputTokens: number,
    temperature: number
  ) => {
    const stream = streamText({
      model: provider.chat(resolveAgentModelName(direct.model, kind)),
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
  const systemPrompt = buildSystemPrompt(kind, hasAnyErrors);
  const initialMessages = buildUserMessages(params, baseFiles, kind, runtimeErrors, mergedDiagnostics);
  try {
    await runPass(
      systemPrompt,
      initialMessages,
      maxBudget,
      kind === 'debug' ? 0.1 : kind === 'edit' ? 0.15 : kind === 'chat' ? 0.35 : 0.25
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
        'Likely reason: whitespace mismatch, slightly edited lines, or wrong file name.',
        'Re-emit corrected `<edit file="html|css|js"><search>exact verbatim lines</search><replace>updated lines</replace></edit>` blocks copied verbatim from below (or `<file name="html|css|js">...</file>` only if multiple sections across that file changed):',
        '',
        ...failedEdits.map(
          (fe, idx) =>
            `Failed edit #${idx + 1} (${FILE_LABEL[fe.file]}):\nAttempted search:\n${fe.search.slice(0, 600)}\nIntended replacement:\n${fe.replace.slice(0, 1200)}`
        ),
        '',
        ...affectedFiles.map(
          (f) => `--- ${FILE_LABEL[f]} (${workingFiles[f].split('\n').length} lines) ---\n${workingFiles[f].slice(0, 22000)}`
        ),
      ].join('\n\n');
      await runPass(
        'Emit exact surgical `<edit file="html|css|js"><search>exact verbatim lines</search><replace>updated lines</replace></edit>` blocks (no line numbers).',
        [{ role: 'user', content: retryPrompt }],
        Math.min(maxBudget, 8192),
        0.08
      );
      parser.finish();
    } catch {
      // Non-fatal; keep any edits that already succeeded
    }
    if (failedEdits.length > retryCountBefore) {
      failedEdits.splice(retryCountBefore);
    }
  }

  // Split single-file HTML bundles if the model embedded <style>/<script> inside index.html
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

  // Multi-pass V8 static verification & auto-repair across ALL 3 files (up to 2 repair passes)
  if (changed && !abortSignal?.aborted) {
    onEvent({ type: 'status', label: 'Verifying syntax & game integrity…' });
    let report = diagnoseStudioProject(workingFiles, { checkJsSyntax: checkJsSyntaxWithVm });
    if (report.ok) {
      const okDetail = 'verify project (0 errors)';
      toolLog.push({ tool: 'read', file: 'js', ok: true, detail: okDetail });
      onEvent({ type: 'tool_done', tool: 'validate', ok: true, detail: okDetail });
    } else {
      for (let pass = 1; pass <= MAX_REPAIR_PASSES && !report.ok && !abortSignal?.aborted; pass++) {
        onEvent({
          type: 'status',
          label: `Surgical auto-fix (${report.errors.length} error${report.errors.length > 1 ? 's' : ''})…`,
        });
        try {
          const errorContext = buildAgentErrorReport(workingFiles, [], report.diagnostics);
          const affectedFiles = new Set<StudioToolFile>();
          for (const d of report.diagnostics) {
            if (d.severity !== 'error') continue;
            affectedFiles.add(d.file);
            if (/missing from index\.html/i.test(d.message) || /DOM ID/i.test(d.message)) {
              affectedFiles.add('html');
            }
          }
          if (affectedFiles.size === 0) affectedFiles.add('js');

          const repairFileBlocks = Array.from(affectedFiles)
            .map((f) => {
              const raw = workingFiles[f].trim();
              if (!raw) return '';
              // Only send the full file when it actually needs patching; cap tightly to save tokens.
              const limit = f === 'html' ? 6000 : f === 'css' ? 5000 : 12000;
              return `--- ${FILE_LABEL[f]} ---\n${raw.slice(0, limit)}`;
            })
            .filter(Boolean);

          const repairPrompt = [
            'Fix ONLY the static error(s) below using MINIMAL surgical `<edit file="html|css|js"><search>exact verbatim lines</search><replace>fixed lines</replace></edit>` blocks.',
            'STRICT RULES:',
            '- NEVER emit `<file name="...">` and NEVER rewrite entire files.',
            '- Touch ONLY the exact 1-5 lines needed to fix each error (e.g. if an ID like #autoBtn is missing from index.html, add the element to index.html OR null-guard it in script.js).',
            '- Do NOT modify styles.css or unrelated code.',
            '',
            errorContext,
            '',
            ...repairFileBlocks,
          ].join('\n\n');

          allowFullFileWrites = false;
          await runPass(
            'You are a minimal surgical patcher. Emit ONLY tiny `<edit file="html|css|js"><search>...</search><replace>...</replace></edit>` blocks. NEVER emit `<file>` tags or rewrite full files.',
            [{ role: 'user', content: repairPrompt }],
            Math.min(maxBudget, MAX_REPAIR_OUTPUT_TOKENS),
            0.05
          );
          parser.finish();
          allowFullFileWrites = true;
          report = diagnoseStudioProject(workingFiles, { checkJsSyntax: checkJsSyntaxWithVm });
        } catch {
          allowFullFileWrites = true;
          break;
        }
      }
      const detail = report.ok
        ? 'verify fixed (0 errors)'
        : `verify warning (${report.errors[0]})`;
      toolLog.push({ tool: 'read', file: 'js', ok: report.ok, detail });
      onEvent({ type: 'tool_done', tool: 'validate', ok: report.ok, detail });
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

  const synthesizedSummary =
    changes.length > 0
      ? `Updated ${changes.map((c) => `\`${c.label}\` (+${c.added}/-${c.removed})`).join(', ')}. Hit Run Preview to test the change and let me know what you'd like to tweak next.`
      : 'Updated your Code Studio files. Let me know what you would like to change next!';

  const result: CodeAgentResult = {
    html: workingFiles.html,
    css: workingFiles.css,
    js: workingFiles.js,
    summary: trimmedSummary || synthesizedSummary,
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
