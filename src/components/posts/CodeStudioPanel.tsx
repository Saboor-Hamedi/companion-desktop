/**
 * @file src/components/posts/CodeStudioPanel.tsx
 * Full IDE & Game Engine workbench for Companion Code Studio: pairs a
 * collapsible AI Debugger/Builder rail (`AgentRailPane`) with a clipped,
 * overflow-safe Code + Live Preview split, live static diagnostics, engine
 * controls, a resizable bottom Terminal & Problems panel, and bounded runtime
 * auto-healing.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, MousePointerClick, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { api } from '../../services/api.ts';
import type { ProductType, SelectedPreviewElement, StudioProjectFiles } from '../../types/index.ts';
import {
  compileProjectToHtml,
  extractProjectFromHtml,
  hasStudioCode,
  STARTER_TEMPLATES,
  type StarterTemplateKey,
  type StudioFileKey,
} from '../../utils/codeCompiler.ts';
import {
  diagnoseStudioProject,
  getSourceLine,
  type StudioDiagnostic,
  type StudioRuntimeError,
} from '../../utils/studioDiagnostics.ts';
import { AgentRailPane, type AgentRailMessage } from './studio/AgentRailPane.tsx';
import {
  CODE_MODE_OPTIONS,
  CODE_QUICK_COMMANDS,
} from './studio/agentComposerPresets.ts';
import { useAgentPersistence } from './studio/useAgentPersistence.ts';
import {
  CodeEditorPane,
  type AgentChangedRange,
  type EditorJumpTarget,
} from './studio/CodeEditorPane.tsx';
import { LivePreviewPane, type EngineTelemetryState } from './studio/LivePreviewPane.tsx';
import {
  StudioTerminalPane,
  type StudioConsoleEntry,
  type TerminalTab,
} from './studio/StudioTerminalPane.tsx';

type WorkbenchLayout = 'split' | 'code' | 'preview';
type CodeAgentMode = 'auto' | 'build' | 'edit' | 'debug';

const CODE_SUGGESTIONS = [
  'Build a crisp neon Pong game with AI paddle, sound & score',
  'Create an interactive flashcard study deck with flip animation',
  'Build a minimalist Pomodoro timer with Web Audio chime',
];

const MAX_AUTO_HEAL_PASSES = 1;

const INITIAL_TELEMETRY: EngineTelemetryState = {
  fps: 0,
  running: false,
  paused: false,
  crashed: false,
};

function formatTimeNow(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

export interface CodeStudioPanelProps {
  postId?: string;
  title: string;
  postBody?: string;
  productType: ProductType;
  files: StudioProjectFiles;
  /** Incremented by parent (e.g. Themes Gallery) to immediately re-run live preview after external file updates. */
  autoRunSeq?: number;
  canUseAi: boolean;
  onChangeFiles: (next: StudioProjectFiles) => void;
  onSuggestTitle?: (suggestedTitle: string) => void;
  onUpdatePost?: (patch: { title?: string; category?: string; content?: string }) => void;
  onOpenWriteTab?: () => void;
  onCaptureCover: (dataUrl: string, auto: boolean) => void;
  onNotify: (title: string, message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function CodeStudioPanel({
  postId,
  title,
  postBody,
  productType,
  files,
  autoRunSeq,
  canUseAi,
  onChangeFiles,
  onSuggestTitle,
  onUpdatePost,
  onOpenWriteTab,
  onCaptureCover,
  onNotify,
}: CodeStudioPanelProps) {
  const { preferences } = useTheme();
  const [agentOpen, setAgentOpen] = useState(canUseAi);
  const [agentWidth, setAgentWidth] = useState(308);
  const [agentMode, setAgentMode] = useState<CodeAgentMode>('auto');
  const [layout, setLayout] = useState<WorkbenchLayout>('split');
  const [editorRatio, setEditorRatio] = useState(50);
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [terminalHeight, setTerminalHeight] = useState(168);
  const [terminalTab, setTerminalTab] = useState<TerminalTab>('terminal');
  const [resizingMode, setResizingMode] = useState<'agent' | 'split' | 'terminal' | null>(null);

  const [activeFile, setActiveFile] = useState<StudioFileKey>('html');
  const [jumpTarget, setJumpTarget] = useState<EditorJumpTarget | null>(null);
  const [agentChangedLines, setAgentChangedLines] = useState<
    Partial<Record<StudioFileKey, AgentChangedRange>>
  >({});
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string>('');
  const [runNonce, setRunNonce] = useState(0);
  const [dirtySinceRun, setDirtySinceRun] = useState(false);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [fullscreenPlay, setFullscreenPlay] = useState(false);
  const [inspectMode, setInspectMode] = useState(false);
  const [selectedElement, setSelectedElement] = useState<SelectedPreviewElement | null>(null);
  const [consoleEntries, setConsoleEntries] = useState<StudioConsoleEntry[]>([]);
  const [telemetry, setTelemetry] = useState<EngineTelemetryState>(INITIAL_TELEMETRY);
  const [diagnostics, setDiagnostics] = useState<StudioDiagnostic[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiStepLabel, setAiStepLabel] = useState('');
  const {
    messages,
    setMessages,
    checkpoints,
    saveCheckpoint,
    clearThread,
    sessionTokens,
  } = useAgentPersistence<StudioProjectFiles>('code', postId);
  const [autoFixEnabled, setAutoFixEnabled] = useState(false);

  const [undoStack, setUndoStack] = useState<StudioProjectFiles[]>([]);
  const [redoStack, setRedoStack] = useState<StudioProjectFiles[]>([]);

  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const fullscreenFrameRef = useRef<HTMLIFrameElement | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const workbenchColRef = useRef<HTMLDivElement | null>(null);
  const blobUrlRef = useRef<string>('');
  const nextLogIdRef = useRef(1);
  const jumpSeqRef = useRef(1);
  const abortRef = useRef<AbortController | null>(null);
  const filesRef = useRef<StudioProjectFiles>(files);
  const consoleEntriesRef = useRef<StudioConsoleEntry[]>([]);
  const autoHealStateRef = useRef<{ armed: boolean; attempt: number; timer: number | null; deadline: number }>({
    armed: false,
    attempt: 0,
    timer: null,
    deadline: 0,
  });

  filesRef.current = files;
  consoleEntriesRef.current = consoleEntries;

  /** Live debounced static diagnostics across index.html, styles.css, and script.js (paused while streaming partial files). */
  useEffect(() => {
    if (aiGenerating) return;
    const timer = window.setTimeout(() => {
      if (!hasStudioCode(files)) {
        setDiagnostics([]);
        return;
      }
      const report = diagnoseStudioProject(files);
      setDiagnostics(report.diagnostics);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [files, aiGenerating]);

  /** Handles smooth drag-to-resize for Agent rail, Editor/Preview split, and bottom Terminal. */
  useEffect(() => {
    if (!resizingMode) return;
    const onMove = (e: PointerEvent) => {
      if (resizingMode === 'agent') {
        setAgentWidth(Math.max(240, Math.min(480, window.innerWidth - e.clientX)));
      } else if (resizingMode === 'split' && splitContainerRef.current) {
        const rect = splitContainerRef.current.getBoundingClientRect();
        if (rect.width > 0) {
          const pct = ((e.clientX - rect.left) / rect.width) * 100;
          setEditorRatio(Math.max(22, Math.min(78, pct)));
        }
      } else if (resizingMode === 'terminal' && workbenchColRef.current) {
        const rect = workbenchColRef.current.getBoundingClientRect();
        const nextH = rect.bottom - e.clientY;
        setTerminalHeight(Math.max(110, Math.min(Math.min(380, rect.height - 160), nextH)));
      }
    };
    const onUp = () => setResizingMode(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [resizingMode]);

  const hasCode = useMemo(() => hasStudioCode(files), [files]);
  const errorEntries = useMemo(
    () => consoleEntries.filter((e) => e.level === 'error'),
    [consoleEntries]
  );
  const problemErrors = useMemo(
    () => diagnostics.filter((d) => d.severity === 'error'),
    [diagnostics]
  );
  const totalFixableErrors = errorEntries.length + problemErrors.length;

  /** Map runtime errors to file -> line -> message for inline gutter highlighting. */
  const runtimeErrorLines = useMemo(() => {
    const out: Partial<Record<StudioFileKey, Record<number, string>>> = {};
    for (const entry of errorEntries) {
      if (entry.file && entry.line) {
        if (!out[entry.file]) out[entry.file] = {};
        out[entry.file]![entry.line] = entry.message;
      }
    }
    return out;
  }, [errorEntries]);

  /** Pushes a snapshot onto the undo stack before destructive or agent mutations. */
  const pushUndoSnapshot = useCallback((snapshot: StudioProjectFiles) => {
    setUndoStack((prev) => [...prev.slice(-24), snapshot]);
    setRedoStack([]);
  }, []);

  /** Revokes any previous Blob URL and creates a fresh Blob preview document. */
  const replacePreviewBlob = useCallback((htmlDoc: string) => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = '';
    }
    if (!htmlDoc) {
      setPreviewBlobUrl('');
      return;
    }
    const nextUrl = URL.createObjectURL(new Blob([htmlDoc], { type: 'text/html;charset=utf-8' }));
    blobUrlRef.current = nextUrl;
    setPreviewBlobUrl(nextUrl);
  }, []);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = '';
      }
      if (autoHealStateRef.current.timer) {
        window.clearTimeout(autoHealStateRef.current.timer);
      }
    };
  }, []);

  /** Compiles all 3 files into a Blob HTML5 document and launches live preview. */
  const handleRunPreview = useCallback(
    (overrideFiles?: StudioProjectFiles) => {
      const targetFiles = overrideFiles || filesRef.current;
      if (!hasStudioCode(targetFiles)) {
        replacePreviewBlob('');
        setTelemetry(INITIAL_TELEMETRY);
        setDirtySinceRun(false);
        return;
      }
      const doc = compileProjectToHtml(targetFiles, {
        title: title || 'Companion Interactive',
        withConsoleBridge: true,
        withCaptureScript: true,
      });
      setConsoleEntries([]);
      setTelemetry(INITIAL_TELEMETRY);
      setInspectMode(false);
      replacePreviewBlob(doc);
      setRunNonce((n) => n + 1);
      setDirtySinceRun(false);
    },
    [replacePreviewBlob, title]
  );

  const lastAutoRunRef = useRef(0);
  useEffect(() => {
    if (!autoRunSeq || autoRunSeq === lastAutoRunRef.current) return;
    lastAutoRunRef.current = autoRunSeq;
    // Ensure preview is visible and immediately run with the latest files
    if (layout === 'code') setLayout('split');
    handleRunPreview(filesRef.current);
  }, [autoRunSeq, handleRunPreview, layout]);

  /** Syncs preview visual Edit mode (element picker) to the sandboxed preview iframe. */
  const postInspectMode = useCallback((enabled: boolean) => {
    try {
      frameRef.current?.contentWindow?.postMessage(
        { type: 'companion:inspect-mode', enabled },
        '*'
      );
    } catch {
      // ignore if iframe not mounted yet
    }
  }, []);

  useEffect(() => {
    postInspectMode(inspectMode);
  }, [inspectMode, postInspectMode]);

  useEffect(() => {
    if (!inspectMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectMode]);

  useEffect(() => {
    if (fullscreenPlay && inspectMode) setInspectMode(false);
  }, [fullscreenPlay, inspectMode]);

  /** Converts console error entries into rich structured error payloads for the Agent. */
  const toStructuredRuntimeErrors = useCallback(
    (entries: StudioConsoleEntry[]): StudioRuntimeError[] =>
      entries
        .filter((e) => e.level === 'error')
        .slice(-10)
        .map((e) => ({
          message: e.message,
          file: e.file,
          line: e.line,
          column: e.column,
          stack: e.stack,
          sourceLine: e.sourceLine,
          kind: e.kind && e.kind !== 'repl' ? e.kind : 'runtime',
        })),
    []
  );

  /** Streams a prompt to the Code Studio AI Agent and applies live tool edits. */
  const handleAiSend = useCallback(
    async (
      overridePrompt?: string,
      opts?: {
        mode?: 'auto' | 'debug' | 'edit' | 'build';
        targetErrors?: StudioRuntimeError[];
        targetDiagnostics?: StudioDiagnostic[];
        autoHealAttempt?: number;
      }
    ) => {
      const promptText = (overridePrompt ?? aiPrompt).trim();
      if (!promptText || aiGenerating) return;

      // Cancel any pending auto-heal timer when a new turn begins
      if (autoHealStateRef.current.timer) {
        window.clearTimeout(autoHealStateRef.current.timer);
        autoHealStateRef.current.timer = null;
      }
      autoHealStateRef.current.armed = false;

      const targetElement = !overridePrompt ? selectedElement : null;
      if (!overridePrompt) {
        setAiPrompt('');
        if (selectedElement) setSelectedElement(null);
      }
      if (inspectMode) setInspectMode(false);
      setAiGenerating(true);
      setAiStepLabel(opts?.mode === 'debug' ? 'Diagnosing errors…' : 'Thinking…');

      const displayPrompt = targetElement
        ? `[\`${targetElement.selector}\`] ${promptText}`
        : promptText;
      const assistantId = `a-${Date.now()}`;
      setMessages((prev) => [
        ...prev.map((m) => ({ ...m, canRevert: false })),
        { id: `u-${Date.now()}`, role: 'user', text: displayPrompt },
        { id: assistantId, role: 'assistant', text: '', tools: [] },
      ]);

      const previousFiles: StudioProjectFiles = { ...filesRef.current };
      const working: StudioProjectFiles = { ...previousFiles };
      const liveTools: string[] = [];
      const liveChanges: NonNullable<AgentRailMessage['changes']> = [];
      let streamedText = '';
      let streamedReasoning = '';
      let anyChanged = false;

      const historyPayload = messages
        .filter((m) => !m.error && m.text.trim())
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.text }));

      const currentStructuredErrors =
        opts?.targetErrors ?? toStructuredRuntimeErrors(consoleEntriesRef.current);
      const currentDiags =
        opts?.targetDiagnostics ?? diagnoseStudioProject(previousFiles).diagnostics;

      let pendingPatch: Partial<AgentRailMessage> = {};
      let pendingFilesDirty = false;
      let rafId: number | null = null;

      const flushFrame = () => {
        rafId = null;
        if (pendingFilesDirty) {
          pendingFilesDirty = false;
          onChangeFiles({ ...working });
        }
        const patch = pendingPatch;
        pendingPatch = {};
        if (Object.keys(patch).length > 0) {
          setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, ...patch } : m)));
        }
      };

      const updateAssistantMsg = (patch: Partial<AgentRailMessage>, immediate = false) => {
        pendingPatch = { ...pendingPatch, ...patch };
        if (immediate) {
          if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
          }
          flushFrame();
          return;
        }
        if (rafId === null) {
          rafId = window.requestAnimationFrame(flushFrame);
        }
      };

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await api.aiStreamCode(
          {
            prompt: promptText,
            productType,
            activeFile,
            currentFiles: hasStudioCode(previousFiles) ? previousFiles : undefined,
            runtimeErrors: currentStructuredErrors.map((e) => e.message),
            structuredErrors: currentStructuredErrors.length > 0 ? currentStructuredErrors : undefined,
            diagnostics: currentDiags.length > 0 ? currentDiags : undefined,
            mode: opts?.mode || (targetElement && agentMode === 'auto' ? 'edit' : agentMode),
            model: preferences.aiModel,
            history: historyPayload,
            postContext:
              title.trim() || postBody?.trim()
                ? { title: title.trim(), content: (postBody || '').slice(0, 12000) }
                : undefined,
            selectedElement: targetElement || undefined,
          },
          (ev) => {
            if (ev.type === 'status' && ev.label) {
              setAiStepLabel(ev.label);
            } else if (ev.type === 'reasoning_delta' && ev.delta) {
              streamedReasoning += ev.delta;
              updateAssistantMsg({ reasoning: streamedReasoning });
            } else if (ev.type === 'text_delta' && ev.delta) {
              streamedText += ev.delta;
              updateAssistantMsg({ text: streamedText });
            } else if (ev.type === 'tool_start' && ev.label) {
              setAiStepLabel(ev.label);
              if (ev.file) {
                setActiveFile(ev.file);
                const pendingLabel = `writing ${ev.file === 'html' ? 'index.html' : ev.file === 'css' ? 'styles.css' : 'script.js'}…`;
                if (!liveTools.includes(pendingLabel)) {
                  liveTools.push(pendingLabel);
                  updateAssistantMsg({ tools: [...liveTools] }, true);
                }
              }
            } else if (ev.type === 'file_update' && ev.file && typeof ev.content === 'string') {
              anyChanged = true;
              working[ev.file] = ev.content;
              setActiveFile(ev.file);
              if (ev.streaming) {
                pendingFilesDirty = true;
                if (rafId === null) {
                  rafId = window.requestAnimationFrame(flushFrame);
                }
              } else {
                pendingFilesDirty = false;
                onChangeFiles({ ...working });
                if (ev.detail) {
                  const fileName = ev.file === 'html' ? 'index.html' : ev.file === 'css' ? 'styles.css' : 'script.js';
                  const pendingIdx = liveTools.findIndex((t) => t === `writing ${fileName}…`);
                  if (pendingIdx !== -1) liveTools[pendingIdx] = ev.detail;
                  else liveTools.push(ev.detail);
                  updateAssistantMsg({ tools: [...liveTools] }, true);
                }
              }
            } else if (ev.type === 'post_update') {
              onUpdatePost?.({
                title: ev.title,
                category: ev.category,
                content: ev.content,
              });
              if (!ev.streaming && ev.detail) {
                const pendingIdx = liveTools.findIndex((t) => t === 'writing companion post…');
                if (pendingIdx !== -1) liveTools[pendingIdx] = ev.detail;
                else liveTools.push(ev.detail);
                updateAssistantMsg({ tools: [...liveTools] }, true);
              }
            } else if (ev.type === 'change_diff' && ev.change) {
              liveChanges.push(ev.change);
              updateAssistantMsg({ changes: [...liveChanges] }, true);
              if (
                ev.change.file === 'html' ||
                ev.change.file === 'css' ||
                ev.change.file === 'js'
              ) {
                const targetFile = ev.change.file;
                const start = ev.change.startLine || 1;
                const end = ev.change.endLine || start;
                setAgentChangedLines((prev) => ({
                  ...prev,
                  [targetFile]: { start, end, seq: jumpSeqRef.current++ },
                }));
              }
            } else if (ev.type === 'tool_done' && ev.detail) {
              liveTools.push(ev.detail);
              updateAssistantMsg({ tools: [...liveTools] }, true);
            }
          },
          controller.signal
        );

        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        flushFrame();

        const finalFiles: StudioProjectFiles = {
          html: result.html,
          css: result.css,
          js: result.js,
        };
        const codeChanged =
          anyChanged ||
          finalFiles.html !== previousFiles.html ||
          finalFiles.css !== previousFiles.css ||
          finalFiles.js !== previousFiles.js;
        const postUpdated = Boolean(
          result.post && (result.post.title || result.post.category || result.post.content)
        );
        const changed = codeChanged || postUpdated || result.changed;

        if (postUpdated && result.post) {
          onUpdatePost?.(result.post);
          onNotify(
            'Write tab updated',
            'Companion post drafted from this activity. Switch to Write to review or publish.',
            'success'
          );
        }

        const finalChanges =
          liveChanges.length > 0
            ? [...liveChanges]
            : Array.isArray(result.changes) && result.changes.length > 0
            ? result.changes
            : [];

        if (codeChanged) {
          pushUndoSnapshot(previousFiles);
          saveCheckpoint(result.title || promptText, finalFiles);
          onChangeFiles(finalFiles);
          setAiStepLabel('Compiling preview…');
          if (result.title && onSuggestTitle) onSuggestTitle(result.title);

          // Automatically jump & highlight the first edited code line so the user sees it immediately
          const firstCodeDiff = finalChanges.find(
            (c) => c.file === 'html' || c.file === 'css' || c.file === 'js'
          );
          if (firstCodeDiff && (firstCodeDiff.file === 'html' || firstCodeDiff.file === 'css' || firstCodeDiff.file === 'js')) {
            const fileKey = firstCodeDiff.file;
            const start = firstCodeDiff.startLine || 1;
            const end = firstCodeDiff.endLine || start;
            setActiveFile(fileKey);
            setAgentChangedLines((prev) => ({
              ...prev,
              [fileKey]: { start, end, seq: jumpSeqRef.current++ },
            }));
            setJumpTarget({ file: fileKey, line: start, seq: jumpSeqRef.current++ });
          }

          // Arm bounded runtime auto-heal watch for newly built/patched code
          const attempt = opts?.autoHealAttempt ?? 0;
          if (autoFixEnabled && attempt < MAX_AUTO_HEAL_PASSES) {
            autoHealStateRef.current = {
              armed: true,
              attempt: attempt + 1,
              timer: null,
              deadline: Date.now() + 3000,
            };
          }
          handleRunPreview(finalFiles);
        }

        const finalTools =
          liveTools.length > 0
            ? [...liveTools]
            : Array.isArray(result.toolLog)
            ? result.toolLog.map((t) => t.detail)
            : [];
        const hadFailedEdit =
          !changed &&
          Array.isArray(result.toolLog) &&
          result.toolLog.some((t) => !t.ok);
        updateAssistantMsg(
          {
            text:
              result.summary ||
              streamedText ||
              (postUpdated && !codeChanged
                ? 'Drafted your companion post in the Write tab.'
                : changed
                ? 'Updated your Code Studio files.'
                : ''),
            tools: finalTools,
            changes: finalChanges.length > 0 ? finalChanges : undefined,
            badge:
              postUpdated && !codeChanged
                ? 'Post Drafted'
                : changed
                ? opts?.mode === 'debug'
                  ? 'Fixed'
                  : 'Updated'
                : hadFailedEdit
                ? 'No changes'
                : 'Replied',
            usage: result.usage,
            canRevert: codeChanged,
          },
          true
        );
      } catch (err) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        autoHealStateRef.current.armed = false;
        if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
          if (anyChanged) pushUndoSnapshot(previousFiles);
          updateAssistantMsg(
            {
              text: streamedText || 'Generation stopped.',
              badge: 'Stopped',
              canRevert: anyChanged,
            },
            true
          );
        } else {
          if (anyChanged) onChangeFiles(previousFiles);
          const errText = err instanceof Error ? err.message : 'Unable to reach AI Code Agent.';
          updateAssistantMsg({ text: errText, error: true, canRevert: false }, true);
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setAiGenerating(false);
        setAiStepLabel('');
      }
    },
    [
      activeFile,
      agentMode,
      aiGenerating,
      aiPrompt,
      autoFixEnabled,
      handleRunPreview,
      inspectMode,
      messages,
      onChangeFiles,
      onNotify,
      onSuggestTitle,
      onUpdatePost,
      postBody,
      preferences.aiModel,
      productType,
      pushUndoSnapshot,
      selectedElement,
      title,
      toStructuredRuntimeErrors,
    ]
  );

  const handleAiSendRef = useRef(handleAiSend);
  handleAiSendRef.current = handleAiSend;

  /** Listens for console output, engine telemetry, crashes, and canvas snapshots from the preview iframe. */
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const activeWin = fullscreenPlay
        ? fullscreenFrameRef.current?.contentWindow
        : frameRef.current?.contentWindow;
      if (!activeWin || event.source !== activeWin) return;
      const msg = event.data as {
        type?: string;
        level?: string;
        message?: string;
        file?: StudioFileKey;
        line?: number;
        column?: number;
        stack?: string;
        kind?: StudioConsoleEntry['kind'];
        fps?: number;
        paused?: boolean;
        crashed?: boolean;
        running?: boolean;
        dataUrl?: string;
        element?: SelectedPreviewElement;
        deck?: Record<string, unknown>;
      } | null;
      if (!msg?.type) return;

      if (msg.type === 'companion:export-pptx' && msg.deck && typeof msg.deck === 'object') {
        void (async () => {
          try {
            const { blob, filename } = await api.exportPptx(msg.deck!);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 4000);
            onNotify('Exported PowerPoint', `Downloaded ${filename}`, 'success');
          } catch (err) {
            onNotify(
              'Export failed',
              err instanceof Error ? err.message : 'Could not export PowerPoint deck.',
              'error'
            );
          }
        })();
        return;
      }

      if (msg.type === 'companion:export-pdf' && msg.deck && typeof msg.deck === 'object') {
        void (async () => {
          try {
            const { blob, filename } = await api.exportPdf(msg.deck!);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 4000);
            onNotify('Exported PDF', `Downloaded ${filename}`, 'success');
          } catch (err) {
            onNotify(
              'PDF export failed',
              err instanceof Error ? err.message : 'Could not export PDF presentation.',
              'error'
            );
          }
        })();
        return;
      }

      if (msg.type === 'companion:export-print') {
        try {
          activeWin.focus();
          activeWin.print();
        } catch {
          // iframe already invokes window.print() directly
        }
        return;
      }

      if (msg.type === 'companion:element-selected' && msg.element && typeof msg.element.selector === 'string') {
        setSelectedElement(msg.element);
        setInspectMode(false);
        if (canUseAi) setAgentOpen(true);
        return;
      }

      if (msg.type === 'companion:inspect-cancel') {
        setInspectMode(false);
        return;
      }

      if (msg.type === 'companion:studio-console-clear') {
        setConsoleEntries([]);
        return;
      }

      if (msg.type === 'companion:engine-telemetry') {
        setTelemetry((prev) => ({
          ...prev,
          fps: typeof msg.fps === 'number' ? msg.fps : prev.fps,
          paused: typeof msg.paused === 'boolean' ? msg.paused : prev.paused,
          crashed: typeof msg.crashed === 'boolean' ? msg.crashed : prev.crashed,
          running: typeof msg.running === 'boolean' ? msg.running : prev.running,
        }));
        return;
      }

      if (msg.type === 'companion:engine-crashed') {
        setTelemetry((prev) => ({
          ...prev,
          crashed: true,
          running: false,
          crashMessage: msg.message || 'Repeated game-loop exception',
        }));
        setTerminalOpen(true);
        setTerminalTab('terminal');
        return;
      }

      if (msg.type === 'companion:studio-console' && typeof msg.message === 'string') {
        const level: StudioConsoleEntry['level'] =
          msg.level === 'error' || msg.level === 'warn' ? msg.level : 'log';
        const fileKey: StudioFileKey | undefined =
          msg.file === 'html' || msg.file === 'css' || msg.file === 'js' ? msg.file : undefined;
        const lineNum =
          typeof msg.line === 'number' && Number.isFinite(msg.line) && msg.line > 0
            ? Math.floor(msg.line)
            : undefined;
        const sourceLine =
          fileKey && lineNum ? getSourceLine(filesRef.current[fileKey], lineNum) : undefined;

        setConsoleEntries((prev) => {
          const last = prev[prev.length - 1];
          if (
            last &&
            last.level === level &&
            last.message === msg.message &&
            last.line === lineNum &&
            last.file === fileKey
          ) {
            return [
              ...prev.slice(0, -1),
              { ...last, count: (last.count || 1) + 1, timestamp: formatTimeNow() },
            ];
          }
          return [
            ...prev.slice(-149),
            {
              id: nextLogIdRef.current++,
              level,
              message: msg.message || '',
              timestamp: formatTimeNow(),
              file: fileKey,
              line: lineNum,
              column: typeof msg.column === 'number' ? msg.column : undefined,
              stack: typeof msg.stack === 'string' ? msg.stack : undefined,
              sourceLine,
              kind: msg.kind,
            },
          ];
        });

        if (level === 'error') {
          setTerminalOpen(true);
          setTerminalTab('terminal');

          // Bounded auto-healing: if a runtime error fires right after an AI build/edit, dispatch repair pass
          const heal = autoHealStateRef.current;
          if (
            canUseAi &&
            autoFixEnabled &&
            heal.armed &&
            Date.now() <= heal.deadline &&
            !heal.timer
          ) {
            const nextAttempt = heal.attempt;
            heal.armed = false;
            heal.timer = window.setTimeout(() => {
              heal.timer = null;
              setAgentOpen(true);
              void handleAiSendRef.current(
                `Auto-fix (pass ${nextAttempt}/${MAX_AUTO_HEAL_PASSES}): A runtime error occurred immediately after running the preview. Diagnose the exact root cause and fix it cleanly.`,
                { mode: 'debug', autoHealAttempt: nextAttempt }
              );
            }, 500);
          }
        }
      } else if (msg.type === 'companion:canvas-captured' && typeof msg.dataUrl === 'string') {
        onCaptureCover(msg.dataUrl, false);
      } else if (msg.type === 'companion:canvas-auto' && typeof msg.dataUrl === 'string') {
        onCaptureCover(msg.dataUrl, true);
      } else if (msg.type === 'companion:canvas-error') {
        onNotify(
          'Thumbnail capture blocked',
          'External images restrict snapshot export. Upload a cover image in Write instead.',
          'info'
        );
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [autoFixEnabled, canUseAi, fullscreenPlay, onCaptureCover, onNotify]);

  /** Closes fullscreen live play on Escape. */
  useEffect(() => {
    if (!fullscreenPlay) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setFullscreenPlay(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreenPlay]);

  /** Imports dropped or selected .html, .css, and .js files into their matching tabs. */
  const importFilesList = useCallback(
    async (fileList: FileList | File[]) => {
      const arr = Array.from(fileList);
      if (arr.length === 0) return;

      const next: StudioProjectFiles = { ...files };
      const importedLabels: string[] = [];

      for (const file of arr) {
        if (file.size > 2 * 1024 * 1024) {
          onNotify('File skipped', `${file.name} exceeds 2 MB limit.`, 'error');
          continue;
        }
        const text = await file.text();
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.css')) {
          next.css = text;
          importedLabels.push('styles.css');
        } else if (lower.endsWith('.js') || lower.endsWith('.mjs')) {
          next.js = text;
          importedLabels.push('script.js');
        } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
          if (arr.length === 1 && (/<style[\s>]/i.test(text) || /<script[\s>]/i.test(text))) {
            const extracted = extractProjectFromHtml(text);
            next.html = extracted.html;
            if (extracted.css && !next.css.trim()) next.css = extracted.css;
            if (extracted.js && !next.js.trim()) next.js = extracted.js;
          } else {
            next.html = text;
          }
          importedLabels.push('index.html');
        }
      }

      if (importedLabels.length > 0) {
        pushUndoSnapshot(files);
        onChangeFiles(next);
        handleRunPreview(next);
        onNotify('Files imported', `Loaded ${importedLabels.join(', ')}.`, 'success');
      } else {
        onNotify('Unsupported file', 'Drop or select .html, .css, or .js files.', 'info');
      }
    },
    [files, handleRunPreview, onChangeFiles, onNotify, pushUndoSnapshot]
  );

  /** Loads a built-in starter template and runs it immediately. */
  const handleLoadStarter = (kind: StarterTemplateKey) => {
    pushUndoSnapshot(files);
    const starter = STARTER_TEMPLATES[kind].files;
    onChangeFiles({ ...starter });
    handleRunPreview(starter);
  };

  /** Undoes the latest project snapshot. */
  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-24), files]);
    onChangeFiles(prev);
    handleRunPreview(prev);
    setMessages((m) => m.map((item) => ({ ...item, canRevert: false })));
  };

  /** Redoes a previously undone snapshot. */
  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-24), files]);
    onChangeFiles(next);
    handleRunPreview(next);
  };

  /** Jumps the editor to a specific file + 1-based line number from Terminal/Problems. */
  const handleJumpToLocation = (file: StudioFileKey, line: number) => {
    if (layout === 'preview') setLayout('split');
    setActiveFile(file);
    setJumpTarget({ file, line, seq: jumpSeqRef.current++ });
  };

  /** Sends an engine playback control command (pause / resume / step) to the running preview iframe. */
  const sendEngineControl = (action: 'pause' | 'resume' | 'step') => {
    const win = fullscreenPlay
      ? fullscreenFrameRef.current?.contentWindow
      : frameRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: 'companion:engine-control', action }, '*');
    if (action === 'pause') setTelemetry((t) => ({ ...t, paused: true, running: false }));
    if (action === 'resume') setTelemetry((t) => ({ ...t, paused: false, running: true }));
  };

  /** Evaluates a JS expression inside the sandboxed preview iframe via the Terminal REPL. */
  const handleEvalCommand = (code: string) => {
    const win = fullscreenPlay
      ? fullscreenFrameRef.current?.contentWindow
      : frameRef.current?.contentWindow;
    if (!win) return;
    setConsoleEntries((prev) => [
      ...prev.slice(-149),
      {
        id: nextLogIdRef.current++,
        level: 'log',
        message: `> ${code}`,
        timestamp: formatTimeNow(),
        kind: 'repl',
      },
    ]);
    win.postMessage({ type: 'companion:console-eval', code }, '*');
  };

  /** Dispatches ALL current runtime errors & static problems to the Agent in debug mode. */
  const handleFixAllErrors = () => {
    if (!canUseAi || aiGenerating) return;
    setAgentOpen(true);
    void handleAiSend(
      'Analyze and immediately fix all runtime terminal errors and static compiler problems in this project.',
      { mode: 'debug' }
    );
  };

  /** Dispatches a single runtime terminal error to the Agent for targeted debugging. */
  const handleFixSingleError = (entry: StudioConsoleEntry) => {
    if (!canUseAi || aiGenerating) return;
    if (entry.file && entry.line) handleJumpToLocation(entry.file, entry.line);
    setAgentOpen(true);
    const loc = entry.file && entry.line ? ` (${entry.file}:${entry.line})` : '';
    void handleAiSend(`Diagnose and fix this runtime error${loc}: ${entry.message}`, {
      mode: 'debug',
      targetErrors: toStructuredRuntimeErrors([entry]),
    });
  };

  /** Dispatches a single static diagnostic problem to the Agent for targeted debugging. */
  const handleFixSingleDiagnostic = (diag: StudioDiagnostic) => {
    if (!canUseAi || aiGenerating) return;
    handleJumpToLocation(diag.file, diag.line);
    setAgentOpen(true);
    void handleAiSend(`Diagnose and fix this compiler error (${diag.code}): ${diag.message}`, {
      mode: 'debug',
      targetDiagnostics: [diag],
    });
  };

  /** Cancels an in-flight Code Studio agent stream and any pending auto-heal timer. */
  const handleStopAi = () => {
    autoHealStateRef.current.armed = false;
    if (autoHealStateRef.current.timer) {
      window.clearTimeout(autoHealStateRef.current.timer);
      autoHealStateRef.current.timer = null;
    }
    abortRef.current?.abort();
  };

  /** Requests a cover thumbnail snapshot from the currently running preview iframe. */
  const handleTriggerCapture = () => {
    const targetWin = fullscreenPlay
      ? fullscreenFrameRef.current?.contentWindow
      : frameRef.current?.contentWindow;
    if (!targetWin) {
      onNotify('Run preview first', 'Click Run Preview before capturing a snapshot.', 'info');
      return;
    }
    targetWin.postMessage({ type: 'companion:capture-canvas' }, '*');
  };

  return (
    <div
      className="flex h-full min-h-0 flex-1 overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files?.length) void importFilesList(e.dataTransfer.files);
      }}
    >
      {/* Main Left Workbench: (Editor + Preview) stacked above Resizable Terminal */}
      <div ref={workbenchColRef} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div ref={splitContainerRef} className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          {layout !== 'preview' && (
            <div
              className="flex min-h-0 min-w-0 flex-col overflow-hidden"
              style={
                layout === 'split'
                  ? { width: `${editorRatio}%`, flexShrink: 0 }
                  : { flex: 1 }
              }
            >
              <CodeEditorPane
                files={files}
                activeFile={activeFile}
                hasCode={hasCode}
                dragOver={dragOver}
                diagnostics={diagnostics}
                runtimeErrorLines={runtimeErrorLines}
                jumpTarget={jumpTarget}
                agentChangedLines={agentChangedLines}
                canUndo={undoStack.length > 0}
                canRedo={redoStack.length > 0}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onSelectFile={setActiveFile}
                onChangeActiveCode={(value) => {
                  autoHealStateRef.current.armed = false;
                  setAgentChangedLines((prev) => {
                    if (!prev[activeFile]) return prev;
                    const copy = { ...prev };
                    delete copy[activeFile];
                    return copy;
                  });
                  onChangeFiles({ ...files, [activeFile]: value });
                  if (previewBlobUrl) setDirtySinceRun(true);
                }}
                onImportFiles={(list) => void importFilesList(list)}
                onLoadStarter={handleLoadStarter}
                onClearAll={() => {
                  pushUndoSnapshot(files);
                  onChangeFiles({ html: '', css: '', js: '' });
                  replacePreviewBlob('');
                  setConsoleEntries([]);
                  setTelemetry(INITIAL_TELEMETRY);
                  setInspectMode(false);
                  setSelectedElement(null);
                  setDirtySinceRun(false);
                }}
                onRunShortcut={() => handleRunPreview()}
                onClose={layout === 'split' ? () => setLayout('preview') : undefined}
                onReopenPreview={layout === 'code' ? () => setLayout('split') : undefined}
                onReopenAgent={
                  canUseAi && !agentOpen && layout === 'code' ? () => setAgentOpen(true) : undefined
                }
              />
            </div>
          )}

          {layout === 'split' && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize editor and preview"
              onPointerDown={() => setResizingMode('split')}
              className="w-1 shrink-0 cursor-col-resize border-r transition-colors hover:bg-[var(--accent-brand)]/40"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          )}

          {layout !== 'code' && (
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              <LivePreviewPane
                title={title}
                hasCode={hasCode}
                previewUrl={previewBlobUrl}
                runNonce={runNonce}
                dirtySinceRun={dirtySinceRun}
                viewport={viewport}
                fullscreenPlay={fullscreenPlay}
                terminalOpen={terminalOpen}
                errorCount={errorEntries.length}
                logCount={consoleEntries.length}
                canUseAi={canUseAi}
                aiGenerating={aiGenerating}
                telemetry={telemetry}
                frameRef={frameRef}
                fullscreenFrameRef={fullscreenFrameRef}
                onRunPreview={() => handleRunPreview()}
                onRestart={() => handleRunPreview()}
                onPauseToggle={() => sendEngineControl(telemetry.paused ? 'resume' : 'pause')}
                onStepFrame={() => sendEngineControl('step')}
                onChangeViewport={setViewport}
                onToggleFullscreen={setFullscreenPlay}
                onToggleTerminal={() => setTerminalOpen((v) => !v)}
                onFixErrors={handleFixAllErrors}
                onCaptureCover={handleTriggerCapture}
                onClose={layout === 'split' ? () => setLayout('code') : undefined}
                onReopenCode={layout === 'preview' ? () => setLayout('split') : undefined}
                onReopenAgent={canUseAi && !agentOpen ? () => setAgentOpen(true) : undefined}
                isResizing={resizingMode !== null}
                inspectMode={inspectMode}
                onToggleInspectMode={() => setInspectMode((v) => !v)}
                onFrameLoad={() => postInspectMode(inspectMode)}
              />
            </div>
          )}
        </div>

        {/* Dedicated Resizable Terminal & Problems Panel */}
        <StudioTerminalPane
          open={terminalOpen}
          heightPx={terminalHeight}
          activeTab={terminalTab}
          consoleEntries={consoleEntries}
          diagnostics={diagnostics}
          canUseAi={canUseAi}
          aiGenerating={aiGenerating}
          autoFixEnabled={autoFixEnabled}
          hasPreview={Boolean(previewBlobUrl)}
          onChangeTab={setTerminalTab}
          onToggleOpen={() => setTerminalOpen((v) => !v)}
          onStartResize={() => setResizingMode('terminal')}
          onClearConsole={() => setConsoleEntries([])}
          onJumpToLocation={handleJumpToLocation}
          onFixAll={handleFixAllErrors}
          onFixSingleError={handleFixSingleError}
          onFixSingleDiagnostic={handleFixSingleDiagnostic}
          onToggleAutoFix={() => setAutoFixEnabled((v) => !v)}
          onEvalCommand={handleEvalCommand}
        />
      </div>

      {/* Right Zone: Shared Collapsible & Resizable Agent Rail */}
      {canUseAi && agentOpen && (
        <>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize agent panel"
            onPointerDown={() => setResizingMode('agent')}
            className="w-1 shrink-0 cursor-col-resize transition-colors hover:bg-[var(--accent-brand)]/40"
          />
          <AgentRailPane
            title="Agent"
            widthPx={agentWidth}
            messages={messages}
            prompt={aiPrompt}
            placeholder={
              selectedElement
                ? `Describe how to edit ${selectedElement.selector}…`
                : hasCode
                ? 'Ask to debug errors, tweak gameplay, or edit code…'
                : 'Describe a game, simulation, or interactive app…'
            }
            emptyHeading={hasCode ? 'Ready to debug & build' : 'What would you like to build?'}
            emptySubtitle={
              hasCode
                ? 'Sees live terminal errors, stack traces, static problems, and all 3 files to diagnose and fix bugs immediately.'
                : title.trim() || postBody?.trim()
                ? 'Connected to your Write post — ask to build a game, quiz, or interactive experience directly from it.'
                : 'Describe a game, lesson, or interactive tool — or drop .html, .css, and .js files into the editor.'
            }
            suggestions={
              hasCode
                ? totalFixableErrors > 0
                  ? ['Analyze and fix all terminal & compiler errors']
                  : [
                      'Write a companion post in the Write tab for this activity',
                      'Polish the visual craft, typography & theme without AI slop',
                    ]
                : title.trim() || postBody?.trim()
                ? ['Build an interactive activity based on my Write post', ...CODE_SUGGESTIONS.slice(0, 2)]
                : CODE_SUGGESTIONS
            }
            generating={aiGenerating}
            stepLabel={aiStepLabel}
            sessionTokens={sessionTokens}
            checkpoints={checkpoints}
            onRestoreCheckpoint={(id) => {
              const cp = checkpoints.find((c) => c.id === id);
              if (!cp) return;
              pushUndoSnapshot(filesRef.current);
              onChangeFiles({ ...cp.snapshot });
              handleRunPreview(cp.snapshot);
            }}
            contextBar={
              <>
                <span className="font-mono tabular-nums">
                  {[files.html.trim(), files.css.trim(), files.js.trim()].filter(Boolean).length}/3 files
                </span>
                {(title.trim() || postBody?.trim()) && (
                  <>
                    <span aria-hidden="true">·</span>
                    {onOpenWriteTab ? (
                      <button
                        type="button"
                        onClick={onOpenWriteTab}
                        className="underline-offset-2 hover:underline"
                        style={{ color: 'var(--text-primary)' }}
                        title="Open Write tab to view or edit your post"
                      >
                        Post linked
                      </button>
                    ) : (
                      <span>Post linked</span>
                    )}
                  </>
                )}
                {totalFixableErrors > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium tabular-nums" style={{ color: 'var(--status-error)' }}>
                      {totalFixableErrors} error{totalFixableErrors > 1 ? 's' : ''}
                    </span>
                  </>
                )}
              </>
            }
            secondarySelect={{
              ariaLabel: 'Code agent mode',
              value: agentMode,
              options: CODE_MODE_OPTIONS,
              onChange: (next) => setAgentMode(next as CodeAgentMode),
              menuMinWidth: 232,
            }}
            quickCommands={CODE_QUICK_COMMANDS}
            footerTop={
              selectedElement || totalFixableErrors > 0 ? (
                <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                  {selectedElement && (
                    <div
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <MousePointerClick
                          className="h-3 w-3 shrink-0"
                          style={{ color: 'var(--accent-brand)' }}
                        />
                        <span className="shrink-0 font-medium" style={{ color: 'var(--text-secondary)' }}>
                          Target
                        </span>
                        <code
                          className="truncate font-mono text-[10.5px] font-semibold"
                          style={{ color: 'var(--accent-brand)' }}
                          title={selectedElement.selector}
                        >
                          {selectedElement.selector}
                        </code>
                        {selectedElement.text && (
                          <span
                            className="truncate text-[10.5px]"
                            style={{ color: 'var(--text-tertiary)' }}
                            title={selectedElement.text}
                          >
                            “{selectedElement.text.slice(0, 32)}
                            {selectedElement.text.length > 32 ? '…' : ''}”
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedElement(null)}
                        aria-label="Clear selected element"
                        title="Clear selected element"
                        className="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded transition-colors hover:bg-[var(--bg-surface)]"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  {totalFixableErrors > 0 && (
                    <button
                      type="button"
                      disabled={aiGenerating}
                      onClick={handleFixAllErrors}
                      className="flex w-full cursor-pointer items-center justify-between px-2.5 py-1.5 text-[11px] font-medium transition-opacity hover:opacity-85 disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--tint-rose-bg)',
                        color: 'var(--tint-rose-fg)',
                      }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        <span className="tabular-nums">
                          {totalFixableErrors} active error{totalFixableErrors > 1 ? 's' : ''}
                        </span>
                      </span>
                      <span className="font-semibold">Analyze &amp; Fix</span>
                    </button>
                  )}
                </div>
              ) : undefined
            }
            onChangePrompt={setAiPrompt}
            onSend={(override) => void handleAiSend(override)}
            onStop={handleStopAi}
            onClear={clearThread}
            onJumpToFileLine={handleJumpToLocation}
            onRevert={handleUndo}
            onCollapse={() => setAgentOpen(false)}
          />
        </>
      )}
    </div>
  );
}
