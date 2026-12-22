/**
 * @file src/components/posts/studio/AgentRailPane.tsx
 * Single shared right-hand AI Agent rail used by BOTH the Write tab and Code
 * Studio. Designed with calm editorial restraint: zero nested card bloat,
 * unboxed context metadata, borderless collapsible thinking & action traces,
 * memoized message rows for 60fps streaming, smart auto-scroll, and 1-click undo.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  History,
  Loader2,
  PanelRightClose,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { DeepSeekModelId } from '../../../utils/aiModels.ts';
import {
  AgentComposer,
  type AgentComposerSecondarySelect,
  type AgentQuickCommand,
} from './AgentComposer.tsx';
import { AgentMarkdown } from './AgentMarkdown.tsx';
import { ChangeDiffCard, type AgentChangeDiffItem } from './ChangeDiffCard.tsx';

export type { AgentChangeDiffItem, AgentComposerSecondarySelect, AgentQuickCommand };

export interface AgentRailMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  reasoning?: string;
  tools?: string[];
  changes?: AgentChangeDiffItem[];
  badge?: string;
  usage?: { inputTokens: number; outputTokens: number; totalTokens: number };
  error?: boolean;
  canRevert?: boolean;
}

export interface AgentRailCheckpointSummary {
  id: string;
  label: string;
  timestamp: string;
}

export interface AgentRailPaneProps {
  title: string;
  widthPx: number;
  messages: AgentRailMessage[];
  prompt: string;
  placeholder: string;
  emptyHeading: string;
  emptySubtitle: string;
  suggestions?: string[];
  generating: boolean;
  stepLabel: string;
  sessionTokens?: number;
  checkpoints?: AgentRailCheckpointSummary[];
  contextBar?: React.ReactNode;
  footerTop?: React.ReactNode;
  /** Contextual secondary BentoSelect inside the shared composer (e.g. Tone or Mode). */
  secondarySelect?: AgentComposerSecondarySelect;
  /** Contextual slash/quick commands inside the shared composer. */
  quickCommands?: AgentQuickCommand[];
  /** Optional explicit DeepSeek model override (defaults to ThemeContext preference). */
  selectedModel?: DeepSeekModelId;
  onChangeModel?: (next: DeepSeekModelId) => void;
  onChangePrompt: (next: string) => void;
  onSend: (overridePrompt?: string) => void;
  onStop?: () => void;
  onClear?: () => void;
  onDropUrl?: (url: string) => void;
  onRestoreCheckpoint?: (id: string) => void;
  onJumpToFileLine?: (file: 'html' | 'css' | 'js', line: number) => void;
  onRevert: () => void;
  onCollapse: () => void;
}

function classifyToolEntry(entry: string): {
  label: string;
  isError: boolean;
  isPending: boolean;
} {
  const trimmed = entry.trim();
  const isPending = /…$|\.\.\.$/.test(trimmed);
  const isError = /\b(error|failed|not found|warning|skipped)\b/i.test(trimmed);
  return { label: trimmed, isError, isPending };
}

/** Quiet, borderless collapsible reasoning disclosure. */
const ThoughtDisclosure = memo(function ThoughtDisclosure({
  reasoning,
  active,
}: {
  reasoning: string;
  active: boolean;
}) {
  const [open, setOpen] = useState(active);
  useEffect(() => {
    if (!active) setOpen(false);
  }, [active]);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex cursor-pointer items-center gap-1 py-0.5 text-[11px] font-medium transition-colors hover:text-[var(--text-primary)]"
        style={{ color: 'var(--text-tertiary)' }}
      >
        {open ? (
          <ChevronDown className="h-3 w-3 shrink-0" />
        ) : (
          <ChevronRight className="h-3 w-3 shrink-0" />
        )}
        <span>{active ? 'Thinking…' : 'Thought process'}</span>
      </button>
      {open && (
        <div
          className="mt-1 max-h-36 overflow-y-auto rounded-[6px] px-2.5 py-2 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap"
          style={{
            backgroundColor: 'var(--bg-muted)',
            color: 'var(--text-secondary)',
          }}
        >
          {reasoning}
        </div>
      )}
    </div>
  );
});

/** Quiet, compact action trace (collapses automatically on older turns to keep thread airy). */
const ActivityTrace = memo(function ActivityTrace({
  tools,
  active,
  isLatest,
}: {
  tools: string[];
  active: boolean;
  isLatest: boolean;
}) {
  const shouldDefaultCollapse = !active && !isLatest && tools.length > 2;
  const [expanded, setExpanded] = useState(!shouldDefaultCollapse);

  useEffect(() => {
    if (active) setExpanded(true);
  }, [active]);

  const errorCount = useMemo(
    () => tools.filter((t) => classifyToolEntry(t).isError).length,
    [tools]
  );

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="inline-flex cursor-pointer items-center gap-1 py-0.5 font-mono text-[10.5px] transition-colors hover:text-[var(--text-primary)]"
        style={{ color: errorCount > 0 ? 'var(--status-error)' : 'var(--text-tertiary)' }}
      >
        <ChevronRight className="h-3 w-3 shrink-0" />
        <span>
          {tools.length} action{tools.length > 1 ? 's' : ''}
          {errorCount > 0 ? ` · ${errorCount} issue${errorCount > 1 ? 's' : ''}` : ''}
        </span>
      </button>
    );
  }

  return (
    <div className="space-y-0.5 py-0.5 font-mono text-[10.5px]">
      {tools.length > 2 && !active && (
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="inline-flex cursor-pointer items-center gap-1 pb-0.5 text-[10px] transition-colors hover:text-[var(--text-primary)]"
          style={{ color: 'var(--text-tertiary)' }}
        >
          <ChevronDown className="h-3 w-3 shrink-0" />
          <span>{tools.length} actions</span>
        </button>
      )}
      {tools.map((toolItem, idx) => {
        const { label, isError, isPending } = classifyToolEntry(toolItem);
        return (
          <div
            key={idx}
            className="flex items-center gap-1.5 leading-[1.45]"
            style={{
              color: isError
                ? 'var(--status-error)'
                : isPending
                ? 'var(--text-primary)'
                : 'var(--text-secondary)',
            }}
          >
            {isPending ? (
              <Loader2
                className="h-3 w-3 shrink-0 animate-spin"
                style={{ color: 'var(--accent-brand)' }}
              />
            ) : isError ? (
              <AlertCircle className="h-3 w-3 shrink-0" style={{ color: 'var(--status-error)' }} />
            ) : (
              <Check className="h-3 w-3 shrink-0" style={{ color: 'var(--status-success)' }} />
            )}
            <span className="truncate">{label}</span>
          </div>
        );
      })}
    </div>
  );
});

interface MessageRowProps {
  msg: AgentRailMessage;
  isLatest: boolean;
  isStreamingThis: boolean;
  stepLabel: string;
  copied: boolean;
  onCopy: (id: string, text: string) => void;
  onRevert: () => void;
  onJumpToFileLine?: (file: 'html' | 'css' | 'js', line: number) => void;
}

/** Memoized thread row so completed messages never re-render during 60fps token streaming. */
const AgentMessageRow = memo(function AgentMessageRow({
  msg,
  isLatest,
  isStreamingThis,
  stepLabel,
  copied,
  onCopy,
  onRevert,
  onJumpToFileLine,
}: MessageRowProps) {
  if (msg.role === 'user') {
    return (
      <div
        className="rounded-[8px] px-3 py-2 text-[12.5px] leading-[1.55] whitespace-pre-wrap"
        style={{
          backgroundColor: 'var(--bg-muted)',
          color: 'var(--text-primary)',
        }}
      >
        {msg.text}
      </div>
    );
  }

  const statusText = msg.error
    ? 'Error'
    : isStreamingThis
    ? ''
    : msg.badge && msg.badge !== 'Replied'
    ? msg.badge
    : '';

  return (
    <div className="group space-y-2 px-0.5">
      {/* Quiet unboxed turn header */}
      <div className="flex items-center gap-1.5 text-[11px]">
        <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
          Agent
        </span>
        {statusText && (
          <>
            <span aria-hidden="true" style={{ color: 'var(--text-tertiary)' }}>
              ·
            </span>
            <span
              style={{
                color: msg.error ? 'var(--status-error)' : 'var(--text-tertiary)',
              }}
            >
              {statusText}
            </span>
          </>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          {msg.usage && msg.usage.totalTokens > 0 && (
            <span
              className="font-mono text-[10px] tabular-nums opacity-0 transition-opacity group-hover:opacity-100"
              style={{ color: 'var(--text-tertiary)' }}
              title={`Input: ${msg.usage.inputTokens.toLocaleString()} · Output: ${msg.usage.outputTokens.toLocaleString()} tokens`}
            >
              {msg.usage.totalTokens >= 1000
                ? `${(msg.usage.totalTokens / 1000).toFixed(1)}k tok`
                : `${msg.usage.totalTokens} tok`}
            </span>
          )}
          {!isStreamingThis && msg.text && (
            <button
              type="button"
              onClick={() => onCopy(msg.id, msg.text)}
              title="Copy reply"
              aria-label="Copy reply"
              className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[4px] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-tertiary)' }}
            >
              {copied ? (
                <Check className="h-3 w-3" style={{ color: 'var(--status-success)' }} />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Reasoning */}
      {msg.reasoning && (
        <ThoughtDisclosure reasoning={msg.reasoning} active={isStreamingThis && !msg.text} />
      )}

      {/* Quiet Activity Trace */}
      {msg.tools && msg.tools.length > 0 && (
        <ActivityTrace tools={msg.tools} active={isStreamingThis} isLatest={isLatest} />
      )}

      {/* Live Inline Stage Indicator */}
      {isStreamingThis && stepLabel && (
        <div
          className="flex items-center gap-1.5 text-[11px]"
          style={{ color: 'var(--text-tertiary)' }}
        >
          <Loader2
            className="h-3 w-3 shrink-0 animate-spin"
            style={{ color: 'var(--accent-brand)' }}
          />
          <span className="truncate">{stepLabel}</span>
        </div>
      )}

      {msg.text && <AgentMarkdown text={msg.text} isError={Boolean(msg.error)} />}

      {/* Expandable Diff Cards */}
      {msg.changes && msg.changes.length > 0 && (
        <div className="space-y-1.5 pt-0.5">
          {msg.changes.map((chg) => (
            <ChangeDiffCard
              key={chg.id}
              change={chg}
              defaultOpen={isLatest}
              onJumpToFileLine={onJumpToFileLine}
            />
          ))}
        </div>
      )}

      {/* Quiet Undo Affordance */}
      {msg.canRevert && (
        <div className="pt-0.5">
          <button
            type="button"
            onClick={onRevert}
            className="inline-flex cursor-pointer items-center gap-1 rounded-[5px] px-1.5 py-0.5 text-[11px] font-medium transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            style={{ color: 'var(--text-tertiary)' }}
          >
            <RotateCcw className="h-3 w-3" />
            <span>Undo change</span>
          </button>
        </div>
      )}
    </div>
  );
});

/**
 * Renders the collapsible right-hand AI Agent conversation rail shared across
 * both Write and Code Studio tabs.
 */
export function AgentRailPane({
  title,
  widthPx,
  messages,
  prompt,
  placeholder,
  emptyHeading,
  emptySubtitle,
  suggestions = [],
  generating,
  stepLabel,
  sessionTokens = 0,
  checkpoints = [],
  contextBar,
  footerTop,
  secondarySelect,
  quickCommands,
  selectedModel,
  onChangeModel,
  onChangePrompt,
  onSend,
  onStop,
  onClear,
  onDropUrl,
  onRestoreCheckpoint,
  onJumpToFileLine,
  onRevert,
  onCollapse,
}: AgentRailPaneProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dragOverLink, setDragOverLink] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const promptHistory = useMemo(
    () => messages.filter((m) => m.role === 'user' && m.text.trim()).map((m) => m.text),
    [messages]
  );

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 80;
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, stepLabel, generating]);

  const handleCopy = useCallback((id: string, text: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedId(id);
        window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
      })
      .catch(() => {
        // Clipboard unavailable
      });
  }, []);

  const handleDrop = (e: React.DragEvent) => {
    if (!onDropUrl) return;
    setDragOverLink(false);
    const raw =
      e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain') || '';
    const match = raw.match(/https?:\/\/[^\s<>"')\]]+/i);
    if (match) {
      e.preventDefault();
      onDropUrl(match[0].replace(/[.,;:!?]+$/, ''));
    }
  };

  return (
    <aside
      onDragOver={(e) => {
        if (!onDropUrl) return;
        e.preventDefault();
        setDragOverLink(true);
      }}
      onDragLeave={() => setDragOverLink(false)}
      onDrop={handleDrop}
      className="flex h-full min-w-0 max-w-[92vw] shrink-0 flex-col overflow-hidden border-l transition-colors"
      style={{
        width: `${widthPx}px`,
        backgroundColor: 'var(--bg-canvas)',
        borderColor: dragOverLink ? 'var(--accent-brand)' : 'var(--border-hairline)',
        boxShadow: dragOverLink ? 'inset 0 0 0 1px var(--accent-brand)' : undefined,
      }}
    >
      {/* Calm h-9 Header (aligned 1:1 with Write & Code Studio toolbars) */}
      <div
        className="flex h-9 shrink-0 items-center justify-between border-b px-3"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>
            {title}
          </span>
          {generating && (
            <Loader2
              className="h-3 w-3 animate-spin"
              style={{ color: 'var(--accent-brand)' }}
              aria-label="Working"
            />
          )}
        </div>
        <div className="flex items-center gap-0.5">
          {onRestoreCheckpoint && checkpoints.length > 0 && !generating && (
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              title="Version checkpoints"
              aria-label="Version checkpoints"
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-1.5 font-mono text-[10.5px] tabular-nums transition-colors hover:bg-[var(--bg-muted)]"
              style={{
                backgroundColor: historyOpen ? 'var(--bg-muted)' : 'transparent',
                color: 'var(--text-secondary)',
              }}
            >
              <History className="h-3 w-3" />
              <span>{checkpoints.length}</span>
            </button>
          )}
          {onClear && messages.length > 0 && !generating && (
            <button
              type="button"
              onClick={onClear}
              title="Clear conversation"
              aria-label="Clear conversation"
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
              style={{ color: 'var(--text-tertiary)' }}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={onCollapse}
            title={`Hide ${title.toLowerCase()}`}
            aria-label={`Hide ${title.toLowerCase()}`}
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <PanelRightClose className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Quiet Unboxed Context Line */}
      {(contextBar || sessionTokens > 0) && (
        <div
          className="flex shrink-0 items-center gap-1.5 border-b px-3 py-1.5 text-[10.5px]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-tertiary)',
          }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5 truncate">{contextBar}</div>
          {sessionTokens > 0 && (
            <span
              className="shrink-0 font-mono text-[10px] tabular-nums"
              title={`Total tokens used in this thread: ${sessionTokens.toLocaleString()}`}
            >
              {sessionTokens >= 1000
                ? `${(sessionTokens / 1000).toFixed(1)}k tok`
                : `${sessionTokens} tok`}
            </span>
          )}
        </div>
      )}

      {/* Collapsible Checkpoint History */}
      {historyOpen && onRestoreCheckpoint && checkpoints.length > 0 && (
        <div
          className="max-h-40 shrink-0 space-y-0.5 overflow-y-auto border-b px-2 py-1.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {[...checkpoints].reverse().map((cp) => (
            <button
              key={cp.id}
              type="button"
              onClick={() => {
                onRestoreCheckpoint(cp.id);
                setHistoryOpen(false);
              }}
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[5px] px-2 py-1 text-left text-[11px] transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="truncate font-medium">{cp.label}</span>
              <span
                className="shrink-0 font-mono text-[10px] tabular-nums"
                style={{ color: 'var(--text-tertiary)' }}
              >
                {cp.timestamp}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Scrollable Conversation Thread */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3"
      >
        {messages.length === 0 && !generating ? (
          <div className="flex h-full flex-col justify-end pb-1">
            <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              {emptyHeading}
            </p>
            <p
              className="mt-1 text-[11.5px] leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {emptySubtitle}
            </p>
            {suggestions.length > 0 && (
              <div className="mt-3 space-y-1">
                {suggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      stickToBottomRef.current = true;
                      onSend(item);
                    }}
                    className="block w-full cursor-pointer rounded-[6px] px-2.5 py-1.5 text-left text-[11.5px] leading-snug transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {messages.map((msg, msgIdx) => {
              const isLatest = msgIdx === messages.length - 1;
              const isStreamingThis = generating && isLatest && msg.role === 'assistant';
              return (
                <AgentMessageRow
                  key={msg.id}
                  msg={msg}
                  isLatest={isLatest}
                  isStreamingThis={isStreamingThis}
                  stepLabel={isStreamingThis ? stepLabel : ''}
                  copied={copiedId === msg.id}
                  onCopy={handleCopy}
                  onRevert={onRevert}
                  onJumpToFileLine={onJumpToFileLine}
                />
              );
            })}

            {generating && messages[messages.length - 1]?.role !== 'assistant' && (
              <div
                className="flex items-center gap-1.5 px-0.5 text-[11.5px]"
                style={{ color: 'var(--text-tertiary)' }}
              >
                <Loader2
                  className="h-3 w-3 shrink-0 animate-spin"
                  style={{ color: 'var(--accent-brand)' }}
                />
                <span className="truncate">{stepLabel || 'Thinking…'}</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Single Shared Studio Composer (Post & Code Studio) */}
      <AgentComposer
        prompt={prompt}
        placeholder={placeholder}
        generating={generating}
        promptHistory={promptHistory}
        secondarySelect={secondarySelect}
        quickCommands={quickCommands}
        alertBanner={footerTop}
        dragOverLink={dragOverLink}
        selectedModel={selectedModel}
        onChangeModel={onChangeModel}
        onChangePrompt={onChangePrompt}
        onSend={(override) => {
          stickToBottomRef.current = true;
          onSend(override);
        }}
        onStop={onStop}
      />
    </aside>
  );
}
