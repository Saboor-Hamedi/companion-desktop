/**
 * @file src/components/posts/studio/CodeEditorPane.tsx
 * Robust syntax-highlighted 3-file IDE editor (`index.html`, `styles.css`,
 * `script.js`) with inline diagnostic gutter markers, click-to-jump line
 * targeting, in-editor Find (`Ctrl/Cmd+F`), Undo/Redo, smart indentation
 * (`Tab`, `Shift+Tab`, `Enter`), and drag-and-drop file import.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
  Gamepad2,
  Globe,
  LayoutTemplate,
  PanelRightOpen,
  Redo2,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type { StudioProjectFiles } from '../../../types/index.ts';
import type { StarterTemplateKey, StudioFileKey } from '../../../utils/codeCompiler.ts';
import type { StudioDiagnostic } from '../../../utils/studioDiagnostics.ts';
import { highlightStudioCode } from '../../../utils/codeHighlight.ts';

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

export interface CodeEditorPaneProps {
  files: StudioProjectFiles;
  activeFile: StudioFileKey;
  hasCode: boolean;
  dragOver: boolean;
  diagnostics: StudioDiagnostic[];
  runtimeErrorLines?: Partial<Record<StudioFileKey, Record<number, string>>>;
  jumpTarget?: EditorJumpTarget | null;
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

const LINE_HEIGHT_PX = 20;

/**
 * Renders the syntax-highlighted 3-file editor pane with diagnostic gutter,
 * inline find bar, cursor coordinates, and jump-to-line support.
 */
export function CodeEditorPane({
  files,
  activeFile,
  hasCode,
  dragOver,
  diagnostics,
  runtimeErrorLines,
  jumpTarget,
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const templatesMenuRef = useRef<HTMLDivElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);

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
  const lines = useMemo(() => currentCode.split('\n'), [currentCode]);
  const lineCount = Math.max(1, lines.length);
  const highlightedHtml = useMemo(
    () => highlightStudioCode(currentCode, activeFile),
    [currentCode, activeFile]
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

  // Compute all match character offsets for the Find bar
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

  const syncScrollTo = useCallback((top: number, left = 0) => {
    if (textareaRef.current) {
      textareaRef.current.scrollTop = top;
      textareaRef.current.scrollLeft = left;
    }
    if (preRef.current) {
      preRef.current.scrollTop = top;
      preRef.current.scrollLeft = left;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = top;
    }
  }, []);

  /** Jumps to a specific 1-based line when triggered from Terminal / Problems. */
  useEffect(() => {
    if (!jumpTarget || jumpTarget.file !== activeFile) return;
    const targetLine = Math.max(1, Math.min(jumpTarget.line, lineCount));
    const ta = textareaRef.current;
    if (ta) {
      let charOffset = 0;
      for (let i = 0; i < targetLine - 1; i++) {
        charOffset += (lines[i]?.length ?? 0) + 1;
      }
      const targetScrollTop = Math.max(0, (targetLine - 5) * LINE_HEIGHT_PX);
      syncScrollTo(targetScrollTop, 0);
      ta.focus();
      ta.setSelectionRange(charOffset, charOffset + (lines[targetLine - 1]?.length ?? 0));
      setCursorPos({ line: targetLine, col: 1 });
    }
    setHighlightedLine(targetLine);
    const timer = window.setTimeout(() => setHighlightedLine(null), 2200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTarget?.seq, activeFile]);

  /** Selects the `idx`-th find match inside the textarea. */
  const selectFindMatch = useCallback(
    (idx: number) => {
      if (!findMatches.length || !textareaRef.current) return;
      const wrapped = ((idx % findMatches.length) + findMatches.length) % findMatches.length;
      setFindIndex(wrapped);
      const start = findMatches[wrapped];
      const end = start + findQuery.trim().length;
      const lineNum = currentCode.slice(0, start).split('\n').length;
      const scrollTop = Math.max(0, (lineNum - 5) * LINE_HEIGHT_PX);
      syncScrollTo(scrollTop, 0);
      textareaRef.current.setSelectionRange(start, end);
      setCursorPos({ line: lineNum, col: start - currentCode.lastIndexOf('\n', start - 1) });
    },
    [currentCode, findMatches, findQuery, syncScrollTo]
  );

  /** Updates cursor Ln/Col on click or caret movement. */
  const updateCursorCoords = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart || 0;
    const before = el.value.slice(0, pos);
    const lastNl = before.lastIndexOf('\n');
    const line = before.split('\n').length;
    const col = pos - lastNl;
    setCursorPos({ line, col });
  };

  /** Synchronizes the highlight overlay and line-number gutter with textarea scroll. */
  const handleScrollSync = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const { scrollTop, scrollLeft } = e.currentTarget;
    if (preRef.current) {
      preRef.current.scrollTop = scrollTop;
      preRef.current.scrollLeft = scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
  };

  /** Handles Tab/Shift+Tab indentation, Enter auto-indent, Ctrl/Cmd+F Find, and Ctrl/Cmd+Enter run. */
  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      setFindOpen(true);
      requestAnimationFrame(() => findInputRef.current?.focus());
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onRunShortcut();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = target.selectionStart;
      const end = target.selectionEnd;
      if (e.shiftKey) {
        const lineStart = target.value.lastIndexOf('\n', start - 1) + 1;
        if (target.value.slice(lineStart, lineStart + 2) === '  ') {
          const updated = target.value.slice(0, lineStart) + target.value.slice(lineStart + 2);
          onChangeActiveCode(updated);
          requestAnimationFrame(() => {
            target.selectionStart = Math.max(lineStart, start - 2);
            target.selectionEnd = Math.max(lineStart, end - 2);
          });
        }
      } else {
        const updated = `${target.value.slice(0, start)}  ${target.value.slice(end)}`;
        onChangeActiveCode(updated);
        requestAnimationFrame(() => {
          target.selectionStart = target.selectionEnd = start + 2;
        });
      }
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const lineStart = target.value.lastIndexOf('\n', start - 1) + 1;
      const currentLine = target.value.slice(lineStart, start);
      const indentMatch = currentLine.match(/^[ \t]*/);
      let indent = indentMatch ? indentMatch[0] : '';
      if (/[\{\[\(]\s*$/.test(currentLine)) indent += '  ';
      const insertion = `\n${indent}`;
      const updated = `${target.value.slice(0, start)}${insertion}${target.value.slice(end)}`;
      onChangeActiveCode(updated);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + insertion.length;
        updateCursorCoords(target);
      });
    }
  };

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

        <div className="flex items-center gap-1 shrink-0">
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
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
              style={{
                color: templatesOpen ? 'var(--text-primary)' : 'var(--text-secondary)',
                backgroundColor: templatesOpen ? 'var(--bg-muted)' : 'transparent',
              }}
              title="Load a starter template"
              aria-expanded={templatesOpen}
              aria-haspopup="menu"
            >
              <LayoutTemplate className="h-3 w-3 shrink-0" />
              <span className="hidden xl:inline">Templates</span>
              <ChevronDown className="h-2.5 w-2.5 opacity-70" />
            </button>

            {templatesOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-30 mt-1.5 w-48 overflow-hidden rounded-[7px] border p-1 shadow-lg"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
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
                    <div className="font-medium leading-tight">Nurif &amp; Rafi Quiz</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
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
                    <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      Delta-timed canvas engine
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
                    <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      Clean responsive layout
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-1.5 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
            style={{ color: 'var(--text-secondary)' }}
            title="Import .html, .css, or .js files (or drag & drop onto editor)"
          >
            <Upload className="h-3 w-3 shrink-0" />
            <span className="hidden xl:inline">Import</span>
          </button>
          {hasCode && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-secondary)' }}
              title="Clear all files"
              aria-label="Clear all files"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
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
                textareaRef.current?.focus();
              }
            }}
            placeholder={`Find in ${FILE_TABS.find((t) => t.key === activeFile)?.label}…`}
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
              textareaRef.current?.focus();
            }}
            aria-label="Close find"
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[4px] hover:bg-[var(--bg-muted)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Syntax-Highlighted Monospace Editor + Diagnostic Line Gutter */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="select-none overflow-hidden border-r pt-[12px] pb-[48px] text-right font-mono text-[11px] leading-[20px] tabular-nums"
          style={{
            minWidth: '3.1rem',
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-secondary)',
          }}
        >
          {Array.from({ length: lineCount }, (_, idx) => {
            const ln = idx + 1;
            const issue = activeLineIssues.get(ln);
            const isHighlighted = highlightedLine === ln;
            const isCursor = cursorPos.line === ln;
            return (
              <div
                key={ln}
                title={issue?.message}
                className="px-2 transition-colors"
                style={{
                  backgroundColor: isHighlighted
                    ? 'rgba(201, 74, 56, 0.24)'
                    : issue?.severity === 'error'
                    ? 'rgba(220, 38, 38, 0.14)'
                    : issue?.severity === 'warning'
                    ? 'rgba(217, 119, 6, 0.12)'
                    : 'transparent',
                  color:
                    issue?.severity === 'error'
                      ? 'var(--status-error)'
                      : issue?.severity === 'warning'
                      ? 'var(--tint-amber-fg)'
                      : isCursor
                      ? 'var(--text-primary)'
                      : 'var(--text-secondary)',
                  fontWeight: issue || isCursor ? 600 : 400,
                }}
              >
                {ln}
              </div>
            );
          })}
        </div>

        <div
          className="relative min-h-0 flex-1 overflow-hidden"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <pre
            ref={preRef}
            aria-hidden="true"
            className="studio-code-layer studio-code-pre pointer-events-none absolute inset-0"
            style={{ color: 'var(--text-primary)' }}
            dangerouslySetInnerHTML={{ __html: `${highlightedHtml || ''}\n` }}
          />
          <textarea
            ref={textareaRef}
            value={currentCode}
            onChange={(e) => {
              onChangeActiveCode(e.target.value);
              updateCursorCoords(e.target);
            }}
            onKeyDown={handleEditorKeyDown}
            onKeyUp={(e) => updateCursorCoords(e.currentTarget)}
            onClick={(e) => updateCursorCoords(e.currentTarget)}
            onScroll={handleScrollSync}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            placeholder={FILE_TABS.find((t) => t.key === activeFile)?.placeholder}
            className="studio-code-layer studio-code-input relative z-10 h-full w-full resize-none overflow-auto bg-transparent outline-none"
          />
        </div>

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
