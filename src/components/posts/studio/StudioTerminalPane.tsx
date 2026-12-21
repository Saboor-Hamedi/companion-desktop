/**
 * @file src/components/posts/studio/StudioTerminalPane.tsx
 * Dedicated resizable IDE Terminal & Problems workbench for Companion Code Studio.
 * Surfaces static compiler diagnostics, live runtime errors with mapped
 * `script.js:line:col` stack traces, an interactive sandbox JS REPL, jump-to-line
 * navigation, and 1-click Agent bug analysis & immediate fixing.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  CornerDownLeft,
  Info,
  Search,
  Sparkles,
  Terminal,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type { StudioDiagnostic } from '../../../utils/studioDiagnostics.ts';
import type { StudioFileKey } from '../../../utils/codeCompiler.ts';

export interface StudioConsoleEntry {
  id: number;
  level: 'log' | 'warn' | 'error';
  message: string;
  timestamp: string;
  count?: number;
  file?: StudioFileKey;
  line?: number;
  column?: number;
  stack?: string;
  sourceLine?: string;
  kind?: 'runtime' | 'syntax' | 'rejection' | 'resource' | 'engine-crash' | 'repl';
}

export type TerminalTab = 'terminal' | 'problems';
type LogFilter = 'all' | 'error' | 'warn' | 'log';

const FILE_LABEL: Record<StudioFileKey, string> = {
  html: 'index.html',
  css: 'styles.css',
  js: 'script.js',
};

export interface StudioTerminalPaneProps {
  open: boolean;
  heightPx: number;
  activeTab: TerminalTab;
  consoleEntries: StudioConsoleEntry[];
  diagnostics: StudioDiagnostic[];
  canUseAi: boolean;
  aiGenerating: boolean;
  autoFixEnabled: boolean;
  hasPreview: boolean;
  onChangeTab: (tab: TerminalTab) => void;
  onToggleOpen: () => void;
  onStartResize: (e: React.PointerEvent<HTMLDivElement>) => void;
  onClearConsole: () => void;
  onJumpToLocation: (file: StudioFileKey, line: number) => void;
  onFixAll: () => void;
  onFixSingleError: (entry: StudioConsoleEntry) => void;
  onFixSingleDiagnostic: (diag: StudioDiagnostic) => void;
  onToggleAutoFix: () => void;
  onEvalCommand: (code: string) => void;
}

/**
 * Renders the bottom IDE Terminal & Problems panel with live filtering,
 * expandable stack traces, interactive sandbox REPL, and direct Agent fix actions.
 */
export function StudioTerminalPane({
  open,
  heightPx,
  activeTab,
  consoleEntries,
  diagnostics,
  canUseAi,
  aiGenerating,
  autoFixEnabled,
  hasPreview,
  onChangeTab,
  onToggleOpen,
  onStartResize,
  onClearConsole,
  onJumpToLocation,
  onFixAll,
  onFixSingleError,
  onFixSingleDiagnostic,
  onToggleAutoFix,
  onEvalCommand,
}: StudioTerminalPaneProps) {
  const [filter, setFilter] = useState<LogFilter>('all');
  const [search, setSearch] = useState('');
  const [expandedStacks, setExpandedStacks] = useState<Record<number, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [replInput, setReplInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const runtimeErrorCount = useMemo(
    () => consoleEntries.filter((e) => e.level === 'error').length,
    [consoleEntries]
  );
  const runtimeWarnCount = useMemo(
    () => consoleEntries.filter((e) => e.level === 'warn').length,
    [consoleEntries]
  );
  const problemErrorCount = useMemo(
    () => diagnostics.filter((d) => d.severity === 'error').length,
    [diagnostics]
  );
  const problemWarnCount = useMemo(
    () => diagnostics.filter((d) => d.severity === 'warning').length,
    [diagnostics]
  );
  const totalFixableErrors = runtimeErrorCount + problemErrorCount;

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return consoleEntries.filter((entry) => {
      if (filter !== 'all' && entry.level !== filter) return false;
      if (q && !entry.message.toLowerCase().includes(q) && !(entry.stack || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [consoleEntries, filter, search]);

  useEffect(() => {
    if (open && activeTab === 'terminal') {
      logEndRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [consoleEntries.length, open, activeTab]);

  const handleCopyLogs = async () => {
    const lines =
      activeTab === 'problems'
        ? diagnostics.map(
            (d) =>
              `[${d.severity.toUpperCase()}] ${FILE_LABEL[d.file]}:${d.line}${d.column ? `:${d.column}` : ''} (${d.code}) ${d.message}`
          )
        : filteredLogs.map((e) => {
            const loc = e.file && e.line ? ` (${FILE_LABEL[e.file]}:${e.line})` : '';
            return `[${e.timestamp}] [${e.level.toUpperCase()}]${loc} ${e.message}${e.stack ? `\n${e.stack}` : ''}`;
          });
    try {
      await navigator.clipboard.writeText(lines.join('\n') || 'No output.');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleReplSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = replInput.trim();
    if (!cmd || !hasPreview) return;
    onEvalCommand(cmd);
    setCmdHistory((prev) => [cmd, ...prev.slice(0, 29)]);
    setHistoryIdx(-1);
    setReplInput('');
  };

  const handleReplKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' && cmdHistory.length > 0) {
      e.preventDefault();
      const next = Math.min(cmdHistory.length - 1, historyIdx + 1);
      setHistoryIdx(next);
      setReplInput(cmdHistory[next]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx <= 0) {
        setHistoryIdx(-1);
        setReplInput('');
      } else {
        const next = historyIdx - 1;
        setHistoryIdx(next);
        setReplInput(cmdHistory[next]);
      }
    }
  };

  // Collapsed slim IDE footer strip
  if (!open) {
    return (
      <div
        className="flex h-7 shrink-0 items-center justify-between border-t px-2.5 text-[11px]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-secondary)',
        }}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          <button
            type="button"
            onClick={() => {
              onChangeTab('problems');
              onToggleOpen();
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap font-medium transition-colors hover:text-[var(--text-primary)]"
            style={{
              color: problemErrorCount > 0 ? 'var(--status-error)' : 'var(--text-secondary)',
            }}
          >
            {problemErrorCount > 0 ? (
              <AlertCircle className="h-3 w-3 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3 w-3 shrink-0" style={{ color: 'var(--status-success)' }} />
            )}
            <span className="tabular-nums">
              Problems {diagnostics.length > 0 ? `(${diagnostics.length})` : ''}
            </span>
          </button>

          <span aria-hidden="true" className="opacity-35">
            ·
          </span>

          <button
            type="button"
            onClick={() => {
              onChangeTab('terminal');
              onToggleOpen();
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap font-medium transition-colors hover:text-[var(--text-primary)]"
            style={{
              color: runtimeErrorCount > 0 ? 'var(--status-error)' : 'var(--text-secondary)',
            }}
          >
            <Terminal className="h-3 w-3 shrink-0" />
            <span className="tabular-nums">
              Terminal{runtimeErrorCount > 0 ? ` (${runtimeErrorCount} err)` : consoleEntries.length > 0 ? ` (${consoleEntries.length})` : ''}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canUseAi && totalFixableErrors > 0 && (
            <button
              type="button"
              disabled={aiGenerating}
              onClick={onFixAll}
              className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-[4px] px-2 text-[10.5px] font-semibold whitespace-nowrap transition-opacity hover:opacity-90 disabled:opacity-45"
              style={{
                backgroundColor: 'var(--status-error)',
                color: '#ffffff',
              }}
            >
              <Wrench className="h-2.5 w-2.5" />
              <span>Analyze &amp; Fix ({totalFixableErrors})</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleOpen}
            className="cursor-pointer whitespace-nowrap text-[10.5px] font-medium hover:text-[var(--text-primary)]"
          >
            Open Terminal
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex shrink-0 flex-col overflow-hidden border-t"
      style={{
        height: `${heightPx}px`,
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Top Drag-Resize Edge */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize terminal panel"
        onPointerDown={onStartResize}
        className="h-1 shrink-0 cursor-row-resize transition-colors hover:bg-[var(--accent-brand)]/40"
      />

      {/* Terminal Workbench Header */}
      <div
        className="flex h-8 shrink-0 items-center justify-between gap-2 border-b px-2.5"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex h-full items-stretch gap-1">
          <button
            type="button"
            onClick={() => onChangeTab('terminal')}
            className="relative inline-flex cursor-pointer items-center gap-1.5 px-2 text-[11px] font-medium whitespace-nowrap transition-colors"
            style={{
              color:
                activeTab === 'terminal'
                  ? 'var(--text-primary)'
                  : runtimeErrorCount > 0
                  ? 'var(--status-error)'
                  : 'var(--text-secondary)',
            }}
          >
            <Terminal className="h-3 w-3 shrink-0" />
            <span>Terminal</span>
            <span className="font-mono text-[10px] tabular-nums opacity-75">
              {consoleEntries.length}
            </span>
            {activeTab === 'terminal' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-1 bottom-0 h-[1.5px]"
                style={{ backgroundColor: 'var(--text-primary)' }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeTab('problems')}
            className="relative inline-flex cursor-pointer items-center gap-1.5 px-2 text-[11px] font-medium whitespace-nowrap transition-colors"
            style={{
              color:
                activeTab === 'problems'
                  ? 'var(--text-primary)'
                  : problemErrorCount > 0
                  ? 'var(--status-error)'
                  : 'var(--text-secondary)',
            }}
          >
            <AlertCircle className="h-3 w-3 shrink-0" />
            <span>Problems</span>
            <span className="font-mono text-[10px] tabular-nums opacity-75">
              {diagnostics.length}
            </span>
            {activeTab === 'problems' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-1 bottom-0 h-[1.5px]"
                style={{ backgroundColor: 'var(--text-primary)' }}
              />
            )}
          </button>

          {activeTab === 'terminal' && (
            <div className="ml-2 hidden items-center gap-0.5 sm:flex">
              {(['all', 'error', 'warn', 'log'] as LogFilter[]).map((lvl) => {
                const count =
                  lvl === 'all'
                    ? consoleEntries.length
                    : lvl === 'error'
                    ? runtimeErrorCount
                    : lvl === 'warn'
                    ? runtimeWarnCount
                    : consoleEntries.length - runtimeErrorCount - runtimeWarnCount;
                const active = filter === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setFilter(lvl)}
                    className="h-5 cursor-pointer rounded-[4px] px-1.5 text-[10px] font-medium capitalize whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-muted)' : 'transparent',
                      color:
                        lvl === 'error' && count > 0
                          ? 'var(--status-error)'
                          : active
                          ? 'var(--text-primary)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    {lvl}
                    {count > 0 && lvl !== 'all' ? ` ${count}` : ''}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeTab === 'terminal' && consoleEntries.length > 0 && (
            <label
              className="hidden h-5 items-center gap-1 rounded-[4px] border px-1.5 md:flex"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <Search className="h-2.5 w-2.5 shrink-0" style={{ color: 'var(--text-secondary)' }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter output…"
                aria-label="Filter terminal output"
                className="w-24 border-0 bg-transparent text-[10.5px] outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </label>
          )}

          {canUseAi && (
            <button
              type="button"
              onClick={onToggleAutoFix}
              title="Automatically send boot runtime errors to the Agent for immediate repair (up to 2 passes)"
              className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-[4px] border px-1.5 text-[10px] font-medium whitespace-nowrap transition-colors"
              style={{
                borderColor: autoFixEnabled ? 'var(--accent-brand)' : 'var(--border-hairline)',
                backgroundColor: autoFixEnabled ? 'var(--tint-accent-bg)' : 'transparent',
                color: autoFixEnabled ? 'var(--accent-brand)' : 'var(--text-secondary)',
              }}
            >
              <Sparkles className="h-2.5 w-2.5 shrink-0" />
              <span>Auto-Fix {autoFixEnabled ? 'On' : 'Off'}</span>
            </button>
          )}

          {canUseAi && totalFixableErrors > 0 && (
            <button
              type="button"
              disabled={aiGenerating}
              onClick={onFixAll}
              className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-[4px] px-2 text-[10.5px] font-semibold whitespace-nowrap transition-opacity hover:opacity-90 disabled:opacity-45"
              style={{
                backgroundColor: 'var(--status-error)',
                color: '#ffffff',
              }}
            >
              <Wrench className="h-2.5 w-2.5 shrink-0" />
              <span>Analyze &amp; Fix ({totalFixableErrors})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyLogs()}
            title={copied ? 'Copied!' : 'Copy output'}
            aria-label="Copy terminal output"
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[4px] transition-colors hover:bg-[var(--bg-muted)]"
            style={{ color: copied ? 'var(--status-success)' : 'var(--text-secondary)' }}
          >
            <Copy className="h-3 w-3" />
          </button>

          {activeTab === 'terminal' && (
            <button
              type="button"
              onClick={onClearConsole}
              title="Clear console"
              aria-label="Clear console"
              className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[4px] transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleOpen}
            title="Minimize terminal"
            aria-label="Minimize terminal"
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[4px] transition-colors hover:bg-[var(--bg-muted)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div
        className="min-h-0 flex-1 overflow-y-auto font-mono text-[11px]"
        style={{ backgroundColor: 'var(--bg-canvas)' }}
      >
        {activeTab === 'problems' ? (
          diagnostics.length === 0 ? (
            <div
              className="flex h-full items-center justify-center gap-1.5 px-3 text-[11px]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--status-success)' }} />
              <span>No static problems detected across index.html, styles.css, or script.js.</span>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
              {diagnostics.map((diag) => {
                const isErr = diag.severity === 'error';
                return (
                  <div
                    key={diag.id}
                    className="flex items-start justify-between gap-2 px-3 py-1.5 transition-colors hover:bg-[var(--bg-surface)]"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      {isErr ? (
                        <AlertCircle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--status-error)' }}
                        />
                      ) : (
                        <AlertTriangle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--tint-amber-fg)' }}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span style={{ color: 'var(--text-primary)' }}>{diag.message}</span>
                          <span
                            className="text-[10px] opacity-65"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {diag.code}
                          </span>
                        </div>
                        {diag.sourceLine && (
                          <div
                            className="mt-0.5 truncate text-[10px] opacity-80"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {diag.sourceLine}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onJumpToLocation(diag.file, diag.line)}
                        className="cursor-pointer whitespace-nowrap text-[10.5px] tabular-nums underline-offset-2 hover:underline"
                        style={{ color: 'var(--text-secondary)' }}
                        title="Jump to line in editor"
                      >
                        {FILE_LABEL[diag.file]}:{diag.line}
                        {diag.column ? `:${diag.column}` : ''}
                      </button>
                      {canUseAi && (
                        <button
                          type="button"
                          disabled={aiGenerating}
                          onClick={() => onFixSingleDiagnostic(diag)}
                          className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-[4px] border px-1.5 text-[10px] font-semibold whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)] disabled:opacity-45"
                          style={{
                            borderColor: 'var(--border-strong)',
                            color: isErr ? 'var(--status-error)' : 'var(--text-primary)',
                          }}
                        >
                          <Wrench className="h-2.5 w-2.5" />
                          <span>Fix</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : filteredLogs.length === 0 ? (
          <div
            className="flex h-full items-center justify-center px-3 text-[11px]"
            style={{ color: 'var(--text-secondary)' }}
          >
            {consoleEntries.length === 0
              ? 'Terminal ready. Run preview to capture console logs, uncaught exceptions, and stack traces.'
              : 'No logs match the current filter.'}
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
            {filteredLogs.map((entry) => {
              const isErr = entry.level === 'error';
              const isWarn = entry.level === 'warn';
              const hasStack = Boolean(entry.stack);
              const stackOpen = Boolean(expandedStacks[entry.id]);
              return (
                <div
                  key={entry.id}
                  className="px-3 py-1.5"
                  style={{
                    backgroundColor: isErr
                      ? 'rgba(220, 38, 38, 0.05)'
                      : isWarn
                      ? 'rgba(217, 119, 6, 0.04)'
                      : 'transparent',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-1.5">
                      {hasStack ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedStacks((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))
                          }
                          className="mt-0.5 cursor-pointer opacity-75 hover:opacity-100"
                          aria-label={stackOpen ? 'Hide stack trace' : 'Show stack trace'}
                        >
                          {stackOpen ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronRight className="h-3 w-3" />
                          )}
                        </button>
                      ) : isErr ? (
                        <AlertCircle
                          className="mt-0.5 h-3 w-3 shrink-0"
                          style={{ color: 'var(--status-error)' }}
                        />
                      ) : isWarn ? (
                        <AlertTriangle
                          className="mt-0.5 h-3 w-3 shrink-0"
                          style={{ color: 'var(--tint-amber-fg)' }}
                        />
                      ) : (
                        <Info
                          className="mt-0.5 h-3 w-3 shrink-0 opacity-50"
                          style={{ color: 'var(--text-secondary)' }}
                        />
                      )}

                      <span
                        className="shrink-0 text-[10px] tabular-nums opacity-55"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {entry.timestamp}
                      </span>

                      {entry.count && entry.count > 1 && (
                        <span
                          className="shrink-0 text-[10px] font-semibold tabular-nums"
                          style={{
                            color: isErr ? 'var(--status-error)' : 'var(--text-secondary)',
                          }}
                        >
                          ×{entry.count}
                        </span>
                      )}

                      <span
                        className="min-w-0 break-words whitespace-pre-wrap"
                        style={{
                          color: isErr
                            ? 'var(--status-error)'
                            : isWarn
                            ? 'var(--tint-amber-fg)'
                            : 'var(--text-primary)',
                        }}
                      >
                        {entry.message}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {entry.file && entry.line && (
                        <button
                          type="button"
                          onClick={() => onJumpToLocation(entry.file!, entry.line!)}
                          className="cursor-pointer whitespace-nowrap text-[10px] tabular-nums underline-offset-2 hover:underline"
                          style={{ color: 'var(--text-secondary)' }}
                          title="Jump to error line in editor"
                        >
                          {FILE_LABEL[entry.file]}:{entry.line}
                          {entry.column ? `:${entry.column}` : ''}
                        </button>
                      )}
                      {isErr && canUseAi && (
                        <button
                          type="button"
                          disabled={aiGenerating}
                          onClick={() => onFixSingleError(entry)}
                          className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-[4px] border px-1.5 text-[10px] font-semibold whitespace-nowrap transition-colors hover:bg-[var(--bg-surface)] disabled:opacity-45"
                          style={{
                            borderColor: 'rgba(220, 38, 38, 0.35)',
                            color: 'var(--status-error)',
                          }}
                        >
                          <Wrench className="h-2.5 w-2.5" />
                          <span>Fix</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {entry.sourceLine && isErr && (
                    <div
                      className="mt-1 ml-5 truncate text-[10px] opacity-80"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Line {entry.line}: {entry.sourceLine}
                    </div>
                  )}

                  {hasStack && stackOpen && (
                    <pre
                      className="mt-1 ml-5 overflow-x-auto rounded-[4px] border px-2 py-1 text-[10px] leading-relaxed whitespace-pre-wrap"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {entry.stack}
                    </pre>
                  )}
                </div>
              );
            })}
            <div ref={logEndRef} />
          </div>
        )}
      </div>

      {/* Interactive Sandbox JS REPL Bar */}
      {activeTab === 'terminal' && (
        <form
          onSubmit={handleReplSubmit}
          className="flex h-7 shrink-0 items-center gap-1.5 border-t px-2.5 font-mono text-[11px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <span style={{ color: 'var(--accent-brand)' }} aria-hidden="true">
            &gt;
          </span>
          <input
            type="text"
            value={replInput}
            onChange={(e) => setReplInput(e.target.value)}
            onKeyDown={handleReplKeyDown}
            disabled={!hasPreview}
            placeholder={
              hasPreview
                ? 'Evaluate JS in running preview (e.g. score, state, resetGame())…'
                : 'Run preview to evaluate JS expressions…'
            }
            aria-label="Evaluate JavaScript in preview sandbox"
            className="min-w-0 flex-1 border-0 bg-transparent text-[11px] outline-none disabled:opacity-50"
            style={{ color: 'var(--text-primary)' }}
          />
          <button
            type="submit"
            disabled={!hasPreview || !replInput.trim()}
            className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-[4px] px-1.5 text-[10px] font-medium transition-colors hover:bg-[var(--bg-muted)] disabled:opacity-35"
            style={{ color: 'var(--text-secondary)' }}
            title="Run expression (Enter)"
          >
            <CornerDownLeft className="h-2.5 w-2.5" />
            <span>Eval</span>
          </button>
        </form>
      )}
    </div>
  );
}
