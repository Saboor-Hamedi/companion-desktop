/**
 * @file src/components/posts/studio/CodeEditorPane.tsx
 * CodeMirror 6 3-file IDE editor (`index.html`, `styles.css`, `script.js`)
 * with zero-drift native selection, `scrollPastEnd()` bottom-line editing,
 * inline diagnostic highlights, live AI-edit green line markers, click-to-jump
 * line targeting, in-editor Find (`Ctrl/Cmd+F`), Undo/Redo, and file import.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compartment, EditorSelection } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  Gamepad2,
  Globe,
  MoreHorizontal,
  PanelRightOpen,
  Presentation,
  Redo2,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { placeholder as cmPlaceholder } from '@codemirror/view';
import { useTheme } from '../../../context/ThemeContext.tsx';
import type { StudioProjectFiles } from '../../../types/index.ts';
import type { StarterTemplateKey, StudioFileKey } from '../../../utils/codeCompiler.ts';
import type { StudioDiagnostic } from '../../../utils/studioDiagnostics.ts';
import {
  buildStudioEditorTheme,
  createStudioEditorView,
  getHighlightExtension,
  getLanguageExtension,
  setLineDecorationsEffect,
} from './codemirrorSetup.ts';

const FILE_TABS: Array<{ key: StudioFileKey; label: string; placeholder: string }> = [
  {
    key: 'html',
    label: 'index.html',
    placeholder: '<canvas id="game" width="640" height="360"></canvas>',
  },
  {
    key: 'css',
    label: 'styles.css',
    placeholder: 'body { margin: 0; background: #0b1020; color: #f8fafc; }',
  },
  {
    key: 'js',
    label: 'script.js',
    placeholder: '// Vanilla JavaScript game loop or interactive logic...',
  },
];

export interface EditorJumpTarget {
  file: StudioFileKey;
  line: number;
  seq: number;
}

export interface AgentChangedRange {
  start: number;
  end: number;
  seq: number;
}

export interface CodeEditorPaneProps {
  files: StudioProjectFiles;
  activeFile: StudioFileKey;
  hasCode: boolean;
  dragOver: boolean;
  diagnostics: StudioDiagnostic[];
  runtimeErrorLines?: Partial<Record<StudioFileKey, Record<number, string>>>;
  jumpTarget?: EditorJumpTarget | null;
  agentChangedLines?: Partial<Record<StudioFileKey, AgentChangedRange>>;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onSelectFile: (key: StudioFileKey) => void;
  onChangeActiveCode: (value: string) => void;
  onImportFiles: (fileList: FileList) => void;
  onLoadStarter: (kind: StarterTemplateKey) => void;
  onClearAll: () => void;
  onRunShortcut: () => void;
  onClose?: () => void;
  onReopenPreview?: () => void;
  onReopenAgent?: () => void;
}

/**
 * Renders the CodeMirror 6 3-file editor pane with diagnostic line highlights,
 * AI-edit green line markers, inline find bar, cursor coordinates, and jump-to-line.
 */
export function CodeEditorPane({
  files,
  activeFile,
  hasCode,
  dragOver,
  diagnostics,
  runtimeErrorLines,
  jumpTarget,
  agentChangedLines,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onSelectFile,
  onChangeActiveCode,
  onImportFiles,
  onLoadStarter,
  onClearAll,
  onRunShortcut,
  onClose,
  onReopenPreview,
  onReopenAgent,
}: CodeEditorPaneProps) {
  const { preferences } = useTheme();
  const isDark = preferences.readingTheme === 'night';

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const templatesMenuRef = useRef<HTMLDivElement | null>(null);
  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);

  const langCompartmentRef = useRef(new Compartment());
  const themeCompartmentRef = useRef(new Compartment());
  const highlightCompartmentRef = useRef(new Compartment());
  const placeholderCompartmentRef = useRef(new Compartment());

  const onChangeRef = useRef(onChangeActiveCode);
  const onRunRef = useRef(onRunShortcut);
  onChangeRef.current = onChangeActiveCode;
  onRunRef.current = onRunShortcut;

  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ line: number; col: number }>({ line: 1, col: 1 });
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findIndex, setFindIndex] = useState(0);

  /** Closes starter templates menu on outside click or Escape. */
  useEffect(() => {
    if (!templatesOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!templatesMenuRef.current?.contains(e.target as Node)) {
        setTemplatesOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTemplatesOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [templatesOpen]);

  const currentCode = files[activeFile];
  const lineCount = useMemo(() => Math.max(1, currentCode.split('\n').length), [currentCode]);
  const activeTabMeta = useMemo(
    () => FILE_TABS.find((t) => t.key === activeFile) || FILE_TABS[0],
    [activeFile]
  );

  // Build per-file diagnostic counts and active-file line -> severity/message lookup
  const fileErrorCounts = useMemo(() => {
    const counts: Record<StudioFileKey, { errors: number; warnings: number }> = {
      html: { errors: 0, warnings: 0 },
      css: { errors: 0, warnings: 0 },
      js: { errors: 0, warnings: 0 },
    };
    for (const d of diagnostics) {
      if (d.severity === 'error') counts[d.file].errors += 1;
      else counts[d.file].warnings += 1;
    }
    if (runtimeErrorLines) {
      for (const key of ['html', 'css', 'js'] as StudioFileKey[]) {
        counts[key].errors += Object.keys(runtimeErrorLines[key] || {}).length;
      }
    }
    return counts;
  }, [diagnostics, runtimeErrorLines]);

  const activeLineIssues = useMemo(() => {
    const map = new Map<number, { severity: 'error' | 'warning'; message: string }>();
    for (const d of diagnostics) {
      if (d.file !== activeFile) continue;
      const existing = map.get(d.line);
      if (!existing || (existing.severity === 'warning' && d.severity === 'error')) {
        map.set(d.line, { severity: d.severity, message: d.message });
      }
    }
    const rtMap = runtimeErrorLines?.[activeFile];
    if (rtMap) {
      for (const [lnStr, msg] of Object.entries(rtMap)) {
        const ln = Number(lnStr);
        if (Number.isFinite(ln) && ln > 0) {
          map.set(ln, { severity: 'error', message: `Runtime: ${msg}` });
        }
      }
    }
    return map;
  }, [activeFile, diagnostics, runtimeErrorLines]);

  const findMatches = useMemo(() => {
    const q = findQuery.trim().toLowerCase();
    if (!q || !currentCode) return [];
    const lower = currentCode.toLowerCase();
    const out: number[] = [];
    let pos = 0;
    while (pos <= lower.length - q.length) {
      const idx = lower.indexOf(q, pos);
      if (idx === -1) break;
      out.push(idx);
      pos = idx + Math.max(1, q.length);
      if (out.length >= 200) break;
    }
    return out;
  }, [currentCode, findQuery]);

  /** Mount CodeMirror 6 once and tear down cleanly on unmount. */
  useEffect(() => {
    const host = editorHostRef.current;
    if (!host) return;
    const view = createStudioEditorView({
      parent: host,
      doc: currentCode,
      file: activeFile,
      placeholderText: activeTabMeta.placeholder,
      isDark,
      languageCompartment: langCompartmentRef.current,
      themeCompartment: themeCompartmentRef.current,
      highlightCompartment: highlightCompartmentRef.current,
      placeholderCompartment: placeholderCompartmentRef.current,
      onChange: (nextVal) => onChangeRef.current(nextVal),
      onCursorChange: (pos) => setCursorPos(pos),
      onRunShortcut: () => onRunRef.current(),
      onOpenFind: () => {
        setFindOpen(true);
        requestAnimationFrame(() => findInputRef.current?.focus());
      },
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Sync language & placeholder when switching between index.html / styles.css / script.js. */
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: [
        langCompartmentRef.current.reconfigure(getLanguageExtension(activeFile)),
        placeholderCompartmentRef.current.reconfigure(cmPlaceholder(activeTabMeta.placeholder)),
      ],
    });
  }, [activeFile, activeTabMeta.placeholder]);

  /** Sync Light/Dark theme compartments when theme toggles. */
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: [
        themeCompartmentRef.current.reconfigure(buildStudioEditorTheme(isDark)),
        highlightCompartmentRef.current.reconfigure(getHighlightExtension(isDark)),
      ],
    });
  }, [isDark]);

  /** Sync external file content changes (tab switch, agent edits, undo/redo, starter templates). */
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const existing = view.state.doc.toString();
    if (existing === currentCode) return;
    view.dispatch({
      changes: { from: 0, to: existing.length, insert: currentCode },
    });
  }, [currentCode, activeFile]);

  /** Sync inline error/warning, jump-flash, and AI-edited line decorations. */
  const activeChangedRange = agentChangedLines?.[activeFile] || null;
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const errorLines: number[] = [];
    const warningLines: number[] = [];
    for (const [ln, info] of activeLineIssues.entries()) {
      if (info.severity === 'error') errorLines.push(ln);
      else warningLines.push(ln);
    }
    view.dispatch({
      effects: setLineDecorationsEffect.of({
        errorLines,
        warningLines,
        flashLine: highlightedLine,
        changedRange: activeChangedRange
          ? { start: activeChangedRange.start, end: activeChangedRange.end }
          : null,
      }),
    });
  }, [activeLineIssues, highlightedLine, activeChangedRange, currentCode]);

  /** Jumps smoothly to a specific 1-based line from Terminal, Problems, or Diff cards. */
  useEffect(() => {
    if (!jumpTarget || jumpTarget.file !== activeFile) return;
    const view = viewRef.current;
    if (!view) return;
    const targetLine = Math.max(1, Math.min(jumpTarget.line, view.state.doc.lines));
    const lineInfo = view.state.doc.line(targetLine);
    view.dispatch({
      selection: EditorSelection.single(lineInfo.from, lineInfo.to),
      effects: EditorView.scrollIntoView(lineInfo.from, { y: 'center' }),
    });
    view.focus();
    setCursorPos({ line: targetLine, col: 1 });
    setHighlightedLine(targetLine);
    const timer = window.setTimeout(() => setHighlightedLine(null), 2400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTarget?.seq, activeFile]);

  /** Selects the `idx`-th find match cleanly inside CodeMirror and centers it. */
  const selectFindMatch = useCallback(
    (idx: number) => {
      const view = viewRef.current;
      if (!findMatches.length || !view) return;
      const wrapped = ((idx % findMatches.length) + findMatches.length) % findMatches.length;
      setFindIndex(wrapped);
      const from = findMatches[wrapped];
      const to = Math.min(view.state.doc.length, from + findQuery.trim().length);
      view.dispatch({
        selection: EditorSelection.single(from, to),
        effects: EditorView.scrollIntoView(from, { y: 'center' }),
      });
      const lineObj = view.state.doc.lineAt(from);
      setCursorPos({ line: lineObj.number, col: from - lineObj.from + 1 });
    },
    [findMatches, findQuery]
  );

  const cursorIssue = activeLineIssues.get(cursorPos.line);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Quiet Flat File Tab Bar */}
      <div
        className="flex h-9 shrink-0 items-center justify-between border-b px-2"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex h-full items-stretch gap-0.5 overflow-x-auto">
          {FILE_TABS.map((tab) => {
            const active = activeFile === tab.key;
            const filled = Boolean(files[tab.key].trim());
            const stats = fileErrorCounts[tab.key];
            const recentlyEdited = Boolean(agentChangedLines?.[tab.key]);
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onSelectFile(tab.key)}
                className="relative inline-flex cursor-pointer items-center gap-1.5 px-2.5 font-mono text-[11px] font-medium whitespace-nowrap transition-colors"
                style={{
                  color:
                    stats.errors > 0
                      ? 'var(--status-error)'
                      : active
                      ? 'var(--text-primary)'
                      : 'var(--text-secondary)',
                }}
              >
                <span>{tab.label}</span>
                {stats.errors > 0 ? (
                  <span className="text-[10px] font-semibold tabular-nums" title={`${stats.errors} error(s)`}>
                    {stats.errors}
                  </span>
                ) : stats.warnings > 0 ? (
                  <span
                    className="text-[10px] font-semibold tabular-nums"
                    style={{ color: 'var(--tint-amber-fg)' }}
                    title={`${stats.warnings} warning(s)`}
                  >
                    {stats.warnings}
                  </span>
                ) : recentlyEdited ? (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: '#16a34a' }}
                    title="Updated by Agent"
                  />
                ) : filled ? (
                  <span
                    aria-hidden="true"
                    className="h-1 w-1 rounded-full"
                    style={{ backgroundColor: 'var(--accent-brand)' }}
                  />
                ) : null}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1.5 bottom-0 h-[1.5px]"
                    style={{ backgroundColor: 'var(--text-primary)' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".html,.htm,.css,.js,.mjs,text/html,text/css,text/javascript"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                onImportFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />

          {onUndo && (
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Undo code change"
              aria-label="Undo code change"
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-30"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Undo2 className="h-3 w-3" />
            </button>
          )}
          {onRedo && (
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Redo code change"
              aria-label="Redo code change"
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-30"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Redo2 className="h-3 w-3" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setFindOpen((v) => !v);
              if (!findOpen) requestAnimationFrame(() => findInputRef.current?.focus());
            }}
            title="Find in file (Ctrl/Cmd+F)"
            aria-label="Find in file"
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
            style={{
              backgroundColor: findOpen ? 'var(--bg-muted)' : 'transparent',
              color: findOpen ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <Search className="h-3 w-3" />
          </button>

          <div ref={templatesMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setTemplatesOpen((v) => !v)}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
              style={{
                color: templatesOpen ? 'var(--text-primary)' : 'var(--text-secondary)',
                backgroundColor: templatesOpen ? 'var(--bg-muted)' : 'transparent',
              }}
              title="Project menu (Templates & Import)"
              aria-label="Project menu"
              aria-expanded={templatesOpen}
              aria-haspopup="menu"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>

            {templatesOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-30 mt-1.5 w-52 overflow-hidden rounded-[7px] border p-1 shadow-lg"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div
                  className="px-2.5 pt-1 pb-1 text-[10px] font-medium"
                  style={{ color: 'var(--text-tertiary)' }}
                >
                  Templates
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTemplatesOpen(false);
                    onLoadStarter('kidsQuiz');
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-left text-[11px] transition-colors hover:bg-[var(--bg-muted)]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" style={{ color: '#0f9d8a' }} />
                  <div className="min-w-0">
                    <div className="font-medium leading-tight">Nuri &amp; Rafi Quiz</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                      Live animated mascots
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTemplatesOpen(false);
                    onLoadStarter('game');
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-left text-[11px] transition-colors hover:bg-[var(--bg-muted)]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Gamepad2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                  <div className="min-w-0">
                    <div className="font-medium leading-tight">Arcade Game</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                      Delta-timed canvas engine
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTemplatesOpen(false);
                    onLoadStarter('slideDeck');
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-left text-[11px] transition-colors hover:bg-[var(--bg-muted)]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Presentation className="h-3.5 w-3.5 shrink-0" style={{ color: '#2563eb' }} />
                  <div className="min-w-0">
                    <div className="font-medium leading-tight">Slide Deck (PPTX)</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                      Interactive + real .pptx export
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTemplatesOpen(false);
                    onLoadStarter('worksheet');
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-left text-[11px] transition-colors hover:bg-[var(--bg-muted)]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" style={{ color: '#0f766e' }} />
                  <div className="min-w-0">
                    <div className="font-medium leading-tight">Printable Worksheet</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                      Auto-graded + A4 PDF print
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTemplatesOpen(false);
                    onLoadStarter('website');
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-left text-[11px] transition-colors hover:bg-[var(--bg-muted)]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Globe className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                  <div className="min-w-0">
                    <div className="font-medium leading-tight">Interactive Page</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                      Clean responsive layout
                    </div>
                  </div>
                </button>

                <div
                  className="my-1 h-px"
                  style={{ backgroundColor: 'var(--border-hairline)' }}
                />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTemplatesOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-left text-[11px] transition-colors hover:bg-[var(--bg-muted)]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                  <div className="min-w-0">
                    <div className="font-medium leading-tight">Import files…</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                      HTML, CSS, or JS
                    </div>
                  </div>
                </button>

                {hasCode && (
                  <>
                    <div
                      className="my-1 h-px"
                      style={{ backgroundColor: 'var(--border-hairline)' }}
                    />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTemplatesOpen(false);
                        onClearAll();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-left text-[11px] transition-colors hover:bg-[var(--bg-muted)]"
                      style={{ color: '#dc2626' }}
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="font-medium">Clear all files</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-secondary)' }}
              title="Close code editor"
              aria-label="Close code editor"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {onReopenPreview && (
            <button
              type="button"
              onClick={onReopenPreview}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-secondary)' }}
              title="Show live preview"
            >
              <Eye className="h-3 w-3 shrink-0" />
              <span>Preview</span>
            </button>
          )}
          {onReopenAgent && (
            <button
              type="button"
              onClick={onReopenAgent}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-secondary)' }}
              title="Show AI Agent"
            >
              <PanelRightOpen className="h-3.5 w-3.5 shrink-0" />
              <span>Agent</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Find Bar */}
      {findOpen && (
        <div
          className="flex h-8 shrink-0 items-center gap-1.5 border-b px-2.5 text-[11px]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <Search className="h-3 w-3 shrink-0" style={{ color: 'var(--text-secondary)' }} />
          <input
            ref={findInputRef}
            type="text"
            value={findQuery}
            onChange={(e) => {
              setFindQuery(e.target.value);
              setFindIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                selectFindMatch(e.shiftKey ? findIndex - 1 : findIndex + 1);
              } else if (e.key === 'Escape') {
                setFindOpen(false);
                viewRef.current?.focus();
              }
            }}
            placeholder={`Find in ${activeTabMeta.label}…`}
            className="min-w-0 flex-1 border-0 bg-transparent font-mono text-[11px] outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <span
            className="font-mono text-[10px] tabular-nums whitespace-nowrap"
            style={{ color: 'var(--text-secondary)' }}
          >
            {findQuery.trim()
              ? findMatches.length > 0
                ? `${Math.min(findIndex + 1, findMatches.length)} / ${findMatches.length}`
                : '0 matches'
              : ''}
          </span>
          <button
            type="button"
            disabled={findMatches.length === 0}
            onClick={() => selectFindMatch(findIndex - 1)}
            aria-label="Previous match"
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[4px] hover:bg-[var(--bg-muted)] disabled:opacity-35"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            disabled={findMatches.length === 0}
            onClick={() => selectFindMatch(findIndex + 1)}
            aria-label="Next match"
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[4px] hover:bg-[var(--bg-muted)] disabled:opacity-35"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ChevronDown className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setFindOpen(false);
              viewRef.current?.focus();
            }}
            aria-label="Close find"
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[4px] hover:bg-[var(--bg-muted)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Native CodeMirror 6 Surface (Zero Overlay Drift) */}
      <div
        className="relative flex min-h-0 flex-1 overflow-hidden"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <div ref={editorHostRef} className="h-full w-full min-h-0 min-w-0 overflow-hidden" />

        {dragOver && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/55 text-xs font-semibold text-white backdrop-blur-xs">
            Drop .html, .css, or .js files to load into Code Studio
          </div>
        )}
      </div>

      {/* Quiet Cursor & Active Line Diagnostic Strip */}
      <div
        className="flex h-6 shrink-0 items-center justify-between gap-2 border-t px-2.5 font-mono text-[10px] tabular-nums"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-secondary)',
        }}
      >
        <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
          {cursorIssue ? (
            <>
              {cursorIssue.severity === 'error' ? (
                <AlertCircle
                  className="h-3 w-3 shrink-0"
                  style={{ color: 'var(--status-error)' }}
                />
              ) : (
                <AlertTriangle
                  className="h-3 w-3 shrink-0"
                  style={{ color: 'var(--tint-amber-fg)' }}
                />
              )}
              <span
                className="truncate"
                style={{
                  color:
                    cursorIssue.severity === 'error'
                      ? 'var(--status-error)'
                      : 'var(--tint-amber-fg)',
                }}
              >
                {cursorIssue.message}
              </span>
            </>
          ) : (
            <span className="truncate opacity-75">
              Ctrl/Cmd+Enter Run · Ctrl/Cmd+F Find
            </span>
          )}
        </div>
        <span className="shrink-0 whitespace-nowrap">
          Ln {cursorPos.line}, Col {cursorPos.col} · {lineCount} lines
        </span>
      </div>
    </div>
  );
}
