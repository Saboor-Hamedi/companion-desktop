/**
 * @file server/services/codeAgent.ts
 * Streaming Code Studio & Game Engine AI Agent powered exclusively via the
 * Supabase Edge Function (`companion-deepseek-ai`). Supports dedicated `'debug'`
 * root-cause analysis & repair mode with exact V8 `vm.Script` syntax diagnostics,
 * numbered failing-line context, `<analysis>` streaming, surgical `<edit>`
 * patches, auto-continuation, and auto-verification.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type { StudioProjectFiles } from '../../src/types/index.ts';
import { isEdgeDeepSeekConfigured, streamEdgeDeepSeekChat } from './edgeDeepSeek.ts';
import { buildAgentErrorReport, diagnoseStudioProject, type StudioDiagnostic } from '../../src/utils/studioDiagnostics.ts';
import { applyStudioToolCalls, findClosestSnippetInFile, type StudioToolExecutionLog, type StudioToolFile } from '../../src/utils/studioTools.ts';
import { formatSelectedElementContext } from './editContextHelper.ts';
import { extractProjectFromHtml } from '../../src/utils/codeCompiler.ts';
import { EMBEDDED_SCRIPT_TAG_RE, EMBEDDED_STYLE_TAG_RE, SURROUNDING_QUOTES_RE } from './agentRegex.ts';
import { resolveAgentModelName } from './agentContextUtils.ts';
import { CodeStreamParser } from './codeStreamParser.ts';
import {
  buildCompactDiff, buildSystemPrompt, buildUserMessages, checkJsSyntaxWithVm, classifyTask,
  cleanInjectedHtmlTags, collectRuntimeErrors, FILE_LABEL, formatFriendlyAiError, resolveTaskTokenBudget,
  type AgentChangeDiff, type CodeAgentRequest, type CodeAgentResult, type CodeAgentStreamEvent, type CodeAgentUsage,
} from './codeAgentSupport.ts';

export { formatFriendlyAiError, type AgentChangeDiff, type CodeAgentRequest, type CodeAgentResult, type CodeAgentStreamEvent, type CodeAgentUsage } from './codeAgentSupport.ts';

const MAX_CONTINUATION_PASSES = 3;
const MAX_REPAIR_PASSES = 2;
const MAX_REPAIR_OUTPUT_TOKENS = 2560;
const MAX_CONTINUATION_TAIL_CHARS = 8000;
const PLACEHOLDER_STUB_RE =
  /(?:\/\/\s*(?:todo|fixme|placeholder|add more|repeat for|more slides|more levels|implement)|\.\.\.\s*(?:more|remaining)\s+(?:slides|questions|levels|items))/i;

/**
 * Runs the streaming Code Studio & Game Engine AI Agent.
 */
export async function streamCodeStudioAgent(
  params: CodeAgentRequest,
  onEvent: (event: CodeAgentStreamEvent) => void,
  abortSignal?: AbortSignal
): Promise<CodeAgentResult> {
  if (!isEdgeDeepSeekConfigured()) {
    throw new Error(formatFriendlyAiError('Supabase Edge Function not configured'));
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
  const activeModel = resolveAgentModelName(
    'deepseek-flash',
    kind === 'post' ? 'write' : kind,
    params.model
  );
  const edgeModelOverride = params.model || activeModel;

  let workingFiles: StudioProjectFiles = { ...baseFiles };
  let allowFullFileWrites = true;
  const toolLog: StudioToolExecutionLog[] = [];
  const failedEdits: Array<{ file: StudioToolFile; search: string; replace: string }> = [];
  let suggestedTitle: string | undefined;
  let postTitle: string | undefined;
  let postCategory: string | undefined;
  let postContent: string | undefined;
  let summaryText = '';
  let planStreamed = false;
  let planEnded = false;
  let summaryStreamed = false;
  const changes: AgentChangeDiff[] = [];
  let lastFinishReason = '';
  let totalUsage: CodeAgentUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };

  const fileBeforeWrite: Partial<Record<StudioToolFile, string>> = {};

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
      summaryStreamed = true;
      if (planStreamed && !planEnded) {
        planEnded = true;
        summaryText += '\n\n';
        onEvent({ type: 'text_delta', delta: '\n\n' });
      }
      summaryText += delta;
      onEvent({ type: 'text_delta', delta });
    },
    onFileStart: (file) => {
      fileBeforeWrite[file] = workingFiles[file];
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
      const prev = fileBeforeWrite[file] ?? baseFiles[file];
      delete fileBeforeWrite[file];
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
    onEditMalformed: (file, rawEdit) => {
      const failDetail = `update ${FILE_LABEL[file]} (malformed edit block)`;
      failedEdits.push({ file, search: rawEdit.slice(0, 600), replace: rawEdit.slice(0, 1200) });
      toolLog.push({ tool: 'update', file, ok: false, detail: failDetail });
      onEvent({ type: 'tool_done', tool: 'update', file, ok: false, detail: failDetail });
    },
    onClearFile: (file) => {
      const prev = workingFiles[file];
      workingFiles = { ...workingFiles, [file]: '' };
      const detail = `clear ${FILE_LABEL[file]}`;
      toolLog.push({ tool: 'clear', file, ok: true, detail });
      if (prev) {
        const diff = buildCompactDiff(FILE_LABEL[file], prev, '', file);
        changes.push(diff);
        onEvent({ type: 'change_diff', change: diff });
      }
      onEvent({ type: 'file_update', file, content: '', detail, ok: true });
    },
    onPostTitle: (t) => {
      postTitle = t.replace(SURROUNDING_QUOTES_RE, '').trim();
      if (postTitle) {
        onEvent({ type: 'post_update', title: postTitle, streaming: true });
      }
    },
    onPostCategory: (c) => {
      postCategory = c.replace(SURROUNDING_QUOTES_RE, '').trim();
      if (postCategory) {
        onEvent({ type: 'post_update', category: postCategory, streaming: true });
      }
    },
    onPostContentStart: () => {
      onEvent({ type: 'tool_start', tool: 'write_post', label: 'Writing companion post…' });
    },
    onPostContentProgress: (contentSoFar) => {
      postContent = contentSoFar;
      onEvent({ type: 'post_update', title: postTitle, category: postCategory, content: contentSoFar, streaming: true });
    },
    onPostContentComplete: (content) => {
      const cleaned = content.trim();
      if (!cleaned) return;
      const prevBody = params.postContext?.content || '';
      postContent = cleaned;
      const words = cleaned.split(/\s+/).filter(Boolean).length;
      const detail = `write post (${words} words)`;
      toolLog.push({ tool: 'create', file: 'html', ok: true, detail });
      const diff = buildCompactDiff('Write Post', prevBody, cleaned, 'body');
      changes.push(diff);
      onEvent({ type: 'change_diff', change: diff });
      onEvent({ type: 'post_update', title: postTitle, category: postCategory, content: cleaned, detail, streaming: false });
    },
  });

  onEvent({
    type: 'status',
    label:
      kind === 'debug'
        ? `Diagnosing ${hasAnyErrors ? 'errors' : 'code'}…`
        : kind === 'chat'
        ? 'Thinking…'
        : kind === 'post'
        ? 'Writing companion post…'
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
    const passResult = await streamEdgeDeepSeekChat(
      { system, messages, model: edgeModelOverride, temperature, maxOutputTokens, abortSignal },
      {
        onReasoningDelta: (rText) => {
          onEvent({ type: 'status', label: 'Reasoning…' });
          onEvent({ type: 'reasoning_delta', delta: rText });
        },
        onTextDelta: (delta) => {
          rawOutputTail = (rawOutputTail + delta).slice(-MAX_CONTINUATION_TAIL_CHARS);
          // Chat mode is strictly read-only: never let Markdown code fences overwrite workspace files
          if (kind === 'chat') {
            summaryText += delta;
            onEvent({ type: 'text_delta', delta });
          } else {
            parser.push(delta);
          }
        },
      }
    );
    lastFinishReason = passResult.finishReason || lastFinishReason;
    totalUsage = {
      inputTokens: totalUsage.inputTokens + passResult.usage.inputTokens,
      outputTokens: totalUsage.outputTokens + passResult.usage.outputTokens,
      totalTokens: totalUsage.totalTokens + passResult.usage.totalTokens,
    };
  };

  const maxBudget = resolveTaskTokenBudget(kind, activeModel);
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
      (kind === 'chat' ? !summaryText.trim() : parser.isInsideOpenBlock() || !summaryText.trim());
      cont++
    ) {
      onEvent({ type: 'status', label: `Continuing output (${cont + 1}/${MAX_CONTINUATION_PASSES})…` });
      const openHint = kind === 'chat' ? '' : parser.getOpenBlockHint();
      await runPass(
        systemPrompt,
        [
          ...initialMessages,
          { role: 'assistant', content: rawOutputTail || '<plan>Continuing…</plan>' },
          {
            role: 'user',
            content: [
              openHint,
              'Continue seamlessly from the exact character where you stopped. Do NOT repeat any code already written. Finish any remaining code, close all open XML tags, and end with <summary>.',
            ]
              .filter(Boolean)
              .join('\n'),
          },
        ],
        maxBudget,
        0.15
      );
    }
    if (kind !== 'chat') parser.finish();
  } catch (err) {
    throw new Error(formatFriendlyAiError(err, activeModel));
  }
  console.log(
    `[code-agent] model=${activeModel} kind=${kind} maxOut=${maxBudget} finish=${lastFinishReason || 'ok'} in=${totalUsage.inputTokens} out=${totalUsage.outputTokens}`
  );

  // Automatic surgical retry with exact closest-line hints if any <edit> block failed
  if (failedEdits.length > 0 && !abortSignal?.aborted) {
    const affectedFiles = Array.from(new Set(failedEdits.map((e) => e.file)));
    const preRetrySnapshot: StudioProjectFiles = { ...workingFiles };
    onEvent({ type: 'status', label: 'Retrying edit with exact file lines…' });
    const retryCountBefore = failedEdits.length;
    try {
      const failedDescriptions = failedEdits.map((fe, idx) => {
        const closest = findClosestSnippetInFile(workingFiles[fe.file], fe.search, 5);
        return [
          `Failed edit #${idx + 1} (${FILE_LABEL[fe.file]}):`,
          `Attempted search:\n${fe.search.slice(0, 800)}`,
          closest
            ? `CLOSEST ACTUAL LINES in ${FILE_LABEL[fe.file]} (lines ${closest.startLine}-${closest.endLine}):\n${closest.snippet}`
            : '',
          `Intended replacement:\n${fe.replace.slice(0, 1400)}`,
        ]
          .filter(Boolean)
          .join('\n');
      });

      const retryPrompt = [
        `Original user request: ${params.prompt}`,
        params.selectedElement ? formatSelectedElementContext(params.selectedElement, workingFiles) : '',
        'One or more `<edit>` blocks did not match the exact text in the file(s).',
        'Apply the intended update NOW. Prefer emitting the complete updated `<file name="html|css|js">...</file>` for any affected file so it is guaranteed to apply cleanly, OR emit exact `<edit file="html|css|js"><search>exact verbatim lines copied below</search><replace>updated lines</replace></edit>` blocks.',
        '',
        ...failedDescriptions,
        '',
        ...affectedFiles.map(
          (f) => `--- ${FILE_LABEL[f]} (${workingFiles[f].split('\n').length} lines) ---\n${workingFiles[f].slice(0, 48000)}`
        ),
      ]
        .filter(Boolean)
        .join('\n\n');
      await runPass(
        'Emit ONLY `<file name="html|css|js">complete updated file</file>` OR exact `<edit file="html|css|js"><search>exact verbatim lines</search><replace>updated lines</replace></edit>` blocks (no line numbers). Zero prose outside XML tags.',
        [{ role: 'user', content: retryPrompt }],
        Math.min(maxBudget, 12288),
        0.05
      );
      parser.finish();
    } catch {
      // Non-fatal; keep any edits that already succeeded
    }
    if (failedEdits.length > retryCountBefore) {
      failedEdits.splice(retryCountBefore);
    }

    // If any affected file STILL did not change after retry, run a clean full-file emit pass
    const stillUnchanged = affectedFiles.filter((f) => workingFiles[f] === preRetrySnapshot[f]);
    if (stillUnchanged.length > 0 && !abortSignal?.aborted) {
      onEvent({ type: 'status', label: 'Rewriting target file cleanly…' });
      try {
        const fullRewritePrompt = [
          `User request: ${params.prompt}`,
          params.selectedElement ? formatSelectedElementContext(params.selectedElement, workingFiles) : '',
          `Previous surgical patches failed for: ${stillUnchanged.map((f) => FILE_LABEL[f]).join(', ')}.`,
          'Output the COMPLETE updated file(s) using ONLY `<file name="html|css|js">...</file>` tags, preserving all existing working code while applying the exact requested change.',
          '',
          ...stillUnchanged.map(
            (f) => `--- CURRENT ${FILE_LABEL[f]} ---\n${workingFiles[f].slice(0, 42000)}`
          ),
        ]
          .filter(Boolean)
          .join('\n\n');
        await runPass(
          'Emit ONLY complete `<file name="html|css|js">...</file>` XML tags with the requested edit applied. Preserve all untouched code. Zero prose.',
          [{ role: 'user', content: fullRewritePrompt }],
          Math.min(maxBudget, 12288),
          0.08
        );
        parser.finish();
      } catch {
        // Non-fatal
      }
    }
  }

  // Automatic apply recovery: if the user asked for an edit/fix/build and the model
  // described changes in prose without emitting ANY <edit>/<file> XML tags, apply them now!
  const preRecoveryChanged =
    workingFiles.html !== baseFiles.html ||
    workingFiles.css !== baseFiles.css ||
    workingFiles.js !== baseFiles.js;
  const claimedEditInProse =
    /\b(updated|edited|changed|modified|added|fixed|replaced|implemented|refactored|building|built|creating|created|i'?ve\s+(?:updated|edited|added|fixed|changed|built|created)|i\s+have\s+(?:updated|edited|added|fixed|changed|built|created)|i'?m\s+(?:building|creating|updating|fixing|making))\b/i.test(
      summaryText
    );
  const postChangedBeforeRecovery = Boolean(postTitle || postCategory || postContent);
  if (
    !preRecoveryChanged &&
    !postChangedBeforeRecovery &&
    kind !== 'chat' &&
    kind !== 'post' &&
    !abortSignal?.aborted &&
    (claimedEditInProse ||
      Boolean(params.selectedElement) ||
      kind === 'build' ||
      params.mode === 'edit' ||
      params.mode === 'debug' ||
      params.mode === 'build')
  ) {
    onEvent({
      type: 'status',
      label: kind === 'build' ? 'Writing project files…' : 'Applying edits to files…',
    });
    try {
      const fileBlocks = (['html', 'css', 'js'] as StudioToolFile[])
        .filter((f) => workingFiles[f].trim().length > 0)
        .map((f) => `--- ${FILE_LABEL[f]} ---\n${workingFiles[f].slice(0, 28000)}`)
        .join('\n\n');
      const isBuildRecovery = kind === 'build' || !fileBlocks;
      const applyPrompt = isBuildRecovery
        ? [
            `User request: ${params.prompt}`,
            summaryText.trim() ? `Your plan so far:\n${summaryText.trim().slice(0, 1200)}` : '',
            '',
            'You described what you are building in text without emitting `<file>` XML tags, so ZERO files were created.',
            'Output the COMPLETE working implementation NOW using ONLY `<title>...</title>`, `<file name="html">...</file>`, `<file name="css">...</file>`, `<file name="js">...</file>`, and a short `<summary>...</summary>`.',
            'Do NOT wrap the response in JSON or prose outside XML tags.',
          ]
            .filter(Boolean)
            .join('\n')
        : [
            `User request: ${params.prompt}`,
            params.selectedElement ? formatSelectedElementContext(params.selectedElement, workingFiles) : '',
            '',
            'You responded without applying any file edits, so ZERO files were updated.',
            'Apply the requested change NOW using `<file name="html|css|js">complete updated file</file>` (recommended for reliability) OR exact `<edit file="html|css|js"><search>exact verbatim lines</search><replace>updated lines</replace></edit>` blocks. Emit ONLY XML tags.',
            '',
            fileBlocks,
          ]
            .filter(Boolean)
            .join('\n');
      await runPass(
        isBuildRecovery
          ? buildSystemPrompt('build', false)
          : 'Emit ONLY `<file name="html|css|js">...</file>` or `<edit file="html|css|js"><search>...</search><replace>...</replace></edit>` XML blocks. Zero prose outside XML tags.',
        [{ role: 'user', content: applyPrompt }],
        isBuildRecovery ? maxBudget : Math.min(maxBudget, 12288),
        isBuildRecovery ? 0.2 : 0.08
      );
      parser.finish();
    } catch {
      // Handled by honesty guard below
    }
  }

  // Dangling plan-only recovery: if the model only emitted a <plan> promise ("I'll read the code...")
  // and stopped without delivering any <summary>, code edits, or post draft, finish the actual answer now!
  const anyWorkDone =
    workingFiles.html !== baseFiles.html ||
    workingFiles.css !== baseFiles.css ||
    workingFiles.js !== baseFiles.js ||
    Boolean(postTitle || postCategory || postContent);
  if (kind !== 'chat' && planStreamed && !summaryStreamed && !anyWorkDone && !abortSignal?.aborted) {
    onEvent({ type: 'status', label: 'Finishing response…' });
    try {
      const filesCtx = (['html', 'css', 'js'] as StudioToolFile[])
        .filter((f) => workingFiles[f].trim())
        .map((f) => `--- ${FILE_LABEL[f]} ---\n${workingFiles[f].slice(0, 14000)}`)
        .join('\n\n');
      const sep = '\n\n';
      summaryText += sep;
      onEvent({ type: 'text_delta', delta: sep });
      const res = await streamEdgeDeepSeekChat(
        {
          system: 'All workspace files are ALREADY provided below. Deliver the concrete, concise Markdown answer to the user right now without XML tags or further promises.',
          messages: [{ role: 'user', content: `User request: ${params.prompt}\n\nYour opening note: ${summaryText.trim()}\n\n${filesCtx}` }],
          model: edgeModelOverride, temperature: 0.25, maxOutputTokens: 2048, abortSignal,
        },
        { onTextDelta: (d) => { summaryStreamed = true; summaryText += d; onEvent({ type: 'text_delta', delta: d }); } }
      );
      totalUsage = {
        inputTokens: totalUsage.inputTokens + res.usage.inputTokens,
        outputTokens: totalUsage.outputTokens + res.usage.outputTokens,
        totalTokens: totalUsage.totalTokens + res.usage.totalTokens,
      };
    } catch { /* Non-fatal */ }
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

  const postChanged = Boolean(postTitle || postCategory || postContent);
  let codeChanged =
    workingFiles.html !== baseFiles.html ||
    workingFiles.css !== baseFiles.css ||
    workingFiles.js !== baseFiles.js;
  let changed = codeChanged || postChanged;

  // Completeness guard: if a fresh build left TODO/placeholder stubs in script.js, replace them cleanly
  if (
    codeChanged &&
    (kind === 'build' || kind === 'edit') &&
    !abortSignal?.aborted &&
    PLACEHOLDER_STUB_RE.test(workingFiles.js)
  ) {
    onEvent({ type: 'status', label: 'Completing remaining items…' });
    try {
      await runPass(
        'Replace every TODO/placeholder stub in script.js with real, complete working content using surgical `<edit file="js"><search>...</search><replace>...</replace></edit>` blocks. Emit ONLY XML tags.',
        [
          {
            role: 'user',
            content: `User request: ${params.prompt}\n\nYour generated script.js still contains placeholder comments/stubs. Replace them with real working content now:\n\n--- script.js ---\n${workingFiles.js.slice(0, 36000)}`,
          },
        ],
        Math.min(maxBudget, 8192),
        0.15
      );
      parser.finish();
    } catch {
      // Non-fatal
    }
  }

  // Multi-pass V8 static verification & auto-repair across ALL 3 files (up to 2 repair passes)
  if (codeChanged && !abortSignal?.aborted) {
    onEvent({ type: 'status', label: 'Verifying syntax & game integrity…' });
    let report = diagnoseStudioProject(workingFiles, { checkJsSyntax: checkJsSyntaxWithVm });
    if (report.ok) {
      const okDetail = 'verify project (0 errors)';
      toolLog.push({ tool: 'read', file: 'js', ok: true, detail: okDetail });
      onEvent({ type: 'tool_done', tool: 'validate', ok: true, detail: okDetail });
    } else {
      let prevRepairFailedCount = failedEdits.length;
      for (let pass = 1; pass <= MAX_REPAIR_PASSES && !report.ok && !abortSignal?.aborted; pass++) {
        onEvent({
          type: 'status',
          label: `Surgical auto-fix (${report.errors.length} error${report.errors.length > 1 ? 's' : ''}${pass > 1 ? `, pass ${pass}` : ''})…`,
        });
        try {
          const errorContext = buildAgentErrorReport(workingFiles, [], report.diagnostics);
          const affectedFiles = new Set<StudioToolFile>();
          for (const d of report.diagnostics) {
            if (d.severity !== 'error') continue;
            affectedFiles.add(d.file);
            if (/missing from index\.html|DOM ID/i.test(d.message)) affectedFiles.add('html');
          }
          if (affectedFiles.size === 0) affectedFiles.add('js');

          const missedRepairHints = failedEdits.slice(prevRepairFailedCount).map((fe, idx) => {
            const closest = findClosestSnippetInFile(workingFiles[fe.file], fe.search, 4);
            return closest
              ? `Previous repair edit #${idx + 1} missed in ${FILE_LABEL[fe.file]}. Exact lines ${closest.startLine}-${closest.endLine}:\n${closest.snippet}`
              : '';
          }).filter(Boolean);
          prevRepairFailedCount = failedEdits.length;

          const repairFileBlocks = Array.from(affectedFiles)
            .map((f) => {
              const raw = workingFiles[f].trim();
              if (!raw) return '';
              const limit = f === 'html' ? 8000 : f === 'css' ? 7000 : 26000;
              const body = raw.length <= limit ? raw : `${raw.slice(0, limit - 4000)}\n/* …middle omitted; see FAILING LINE CONTEXT above… */\n${raw.slice(-4000)}`;
              return `--- ${FILE_LABEL[f]} (${raw.split('\n').length} lines) ---\n${body}`;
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
            ...missedRepairHints,
            '',
            ...repairFileBlocks,
          ]
            .filter(Boolean)
            .join('\n\n');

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

    codeChanged =
      workingFiles.html !== baseFiles.html ||
      workingFiles.css !== baseFiles.css ||
      workingFiles.js !== baseFiles.js;
    changed = codeChanged || postChanged;
  }

  const trimmedSummary = summaryText.trim();
  if (!trimmedSummary && !changed) {
    if (lastFinishReason === 'length') {
      throw new Error(`Model "${activeModel}" hit its ${maxBudget}-token output limit (${totalUsage.outputTokens} output tokens) before finishing. Try switching models or shortening your prompt.`);
    }
    throw new Error(`The Supabase Edge AI model ("${activeModel}") returned an empty response. Verify your companion-deepseek-ai Edge Function and DeepSeek balance.`);
  }

  const synthesizedSummary =
    changes.length > 0
      ? `Updated ${changes.map((c) => `\`${c.label}\` (+${c.added}/-${c.removed})`).join(', ')}.`
      : postChanged
      ? 'Drafted your companion post in the Write tab.'
      : 'Updated your Code Studio files. Let me know what you would like to change next!';

  let finalSummary = trimmedSummary || synthesizedSummary;
  if (!changed && (kind === 'build' || failedEdits.length > 0 || (kind !== 'chat' && claimedEditInProse))) {
    finalSummary =
      kind === 'build'
        ? 'No project files were written because the model stopped before emitting code blocks. Click **Retry** or switch to **Build** mode to generate the files.'
        : 'No code files were modified because the edit patch could not be matched cleanly to your current files. Try asking again with the exact function/element name, or switch mode to **Build** to rewrite the target file.';
  }

  const result: CodeAgentResult = {
    html: workingFiles.html, css: workingFiles.css, js: workingFiles.js,
    summary: finalSummary, title: suggestedTitle || postTitle,
    post: postChanged ? { title: postTitle, category: postCategory, content: postContent } : undefined,
    changed, toolLog, changes,
    usage: totalUsage.totalTokens > 0 ? totalUsage : undefined,
  };
  onEvent({ type: 'done', result });
  return result;
}

export async function runCodeStudioAgent(params: CodeAgentRequest): Promise<CodeAgentResult> {
  return streamCodeStudioAgent(params, () => {});
}
