/**
 * @file src/components/posts/studio/AgentRailPane.tsx
 * Single shared right-hand AI Agent rail used by BOTH the Write tab and Code
 * Studio. Displays Antigravity-style `Agent` prefix badges, live context strip,
 * collapsible reasoning, structured tool-action badges, copy/clear controls,
 * smart auto-scroll, 1-click revert, and an auto-growing composer.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  History,
  Loader2,
  PanelRightClose,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react';
import { AgentMarkdown } from './AgentMarkdown.tsx';
import { ChangeDiffCard, type AgentChangeDiffItem } from './ChangeDiffCard.tsx';

export type { AgentChangeDiffItem };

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
  onChangePrompt: (next: string) => void;
  onSend: (overridePrompt?: string) => void;
  onStop?: () => void;
  onClear?: () => void;
  onDropUrl?: (url: string) => void;
  onRestoreCheckpoint?: (id: string) => void;
  onRevert: () => void;
  onCollapse: () => void;
}

/** Splits a tool log entry like `"write index.html (42 lines)"` into a clean badge + detail. */
function parseToolBadge(entry: string): {
  verb: string;
  detail: string;
  isError: boolean;
  isPending: boolean;
} {
  const trimmed = entry.trim();
  const isPending = /…$|\.\.\.$/.test(trimmed);
  const isError = /\b(error|failed|not found|warning|skipped)\b/i.test(trimmed);
  const match = trimmed.match(/^([a-zA-Z]+)\s+(.+)$/);
  if (match) {
    return { verb: match[1].toLowerCase(), detail: match[2], isError, isPending };
  }
  return { verb: 'step', detail: trimmed, isError, isPending };
}

/** Collapsible thought/reasoning block matching Antigravity's quiet IDE style. */
function ThoughtDisclosure({ reasoning, active }: { reasoning: string; active: boolean }) {
  const [open, setOpen] = useState(active);
  useEffect(() => {
    if (!active) setOpen(false);
  }, [active]);

  return (
    <div
      className="overflow-hidden rounded-[6px] border"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center gap-1.5 px-2 py-1 text-left text-[10.5px] font-medium transition-colors hover:bg-[var(--bg-muted)]"
        style={{ color: 'var(--text-secondary)' }}
      >
        {open ? <ChevronDown className="h-3 w-3 shrink-0" /> : <ChevronRight className="h-3 w-3 shrink-0" />}
        <span>{active ? 'Thinking…' : 'Thought process'}</span>
      </button>
      {open && (
        <div
          className="max-h-36 overflow-y-auto border-t px-2.5 py-1.5 font-mono text-[10px] leading-relaxed whitespace-pre-wrap"
          style={{
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-tertiary)',
          }}
        >
          {reasoning}
        </div>
      )}
    </div>
  );
}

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
  onChangePrompt,
  onSend,
  onStop,
  onClear,
  onDropUrl,
  onRestoreCheckpoint,
  onRevert,
  onCollapse,
}: AgentRailPaneProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const stickToBottomRef = useRef(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dragOverLink, setDragOverLink] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 80;
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, stepLabel, generating]);

  /** Smoothly syncs composer height before paint without resetting on every keystroke. */
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    const minHeight = 36;
    const maxHeight = 132;
    if (!prompt) {
      el.style.height = `${minHeight}px`;
      el.style.overflowY = 'hidden';
      return;
    }
    el.style.height = `${minHeight}px`;
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [prompt]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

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
      {/* Aligned h-9 Header (matches Write & Code Studio 1:1) */}
      <div
        className="flex h-9 shrink-0 items-center justify-between border-b px-2.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="text-[11px] font-semibold tracking-wide uppercase"
            style={{ color: 'var(--text-secondary)' }}
          >
            {title}
          </span>
          {generating && (
            <span
              className="inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[9.5px] font-medium"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--text-secondary)',
              }}
            >
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
              <span>Active</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5">
          {onRestoreCheckpoint && checkpoints.length > 0 && !generating && (
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              title="Version checkpoints"
              aria-label="Version checkpoints"
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-1.5 font-mono text-[10px] transition-colors hover:bg-[var(--bg-muted)]"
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
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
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
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <PanelRightClose className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Live Context Strip (shows exactly what the agent can see + session tokens) */}
      {(contextBar || sessionTokens > 0) && (
        <div
          className="flex shrink-0 flex-wrap items-center gap-1.5 border-b px-2.5 py-1 text-[10px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-tertiary)',
          }}
        >
          {contextBar}
          {sessionTokens > 0 && (
            <span
              className="ml-auto font-mono"
              title={`Total tokens used in this thread: ${sessionTokens.toLocaleString()}`}
            >
              {sessionTokens >= 1000
                ? `${(sessionTokens / 1000).toFixed(1)}k tok`
                : `${sessionTokens} tok`}
            </span>
          )}
        </div>
      )}

      {/* Collapsible Multi-Step Checkpoint History */}
      {historyOpen && onRestoreCheckpoint && checkpoints.length > 0 && (
        <div
          className="max-h-40 shrink-0 space-y-1 overflow-y-auto border-b px-2 py-1.5"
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
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[5px] px-2 py-1 text-left text-[10.5px] transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="truncate font-medium">{cp.label}</span>
              <span className="shrink-0 font-mono text-[9.5px]" style={{ color: 'var(--text-tertiary)' }}>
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
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-2.5 py-2.5"
      >
        {messages.length === 0 && !generating ? (
          <div className="flex h-full flex-col justify-end pb-1">
            <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              {emptyHeading}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {emptySubtitle}
            </p>
            {suggestions.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {suggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      stickToBottomRef.current = true;
                      onSend(item);
                    }}
                    className="block w-full cursor-pointer rounded-[6px] border px-2.5 py-1.5 text-left text-[11px] leading-snug transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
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
              const isStreamingThis =
                generating && msgIdx === messages.length - 1 && msg.role === 'assistant';
              const badgeLabel = msg.error
                ? 'Error'
                : isStreamingThis
                ? 'Working'
                : msg.badge || (msg.tools && msg.tools.length > 0 ? 'Done' : '');
              return (
                <div key={msg.id} className="space-y-1.5">
                  {msg.role === 'user' ? (
                    <div
                      className="rounded-[6px] px-2.5 py-1.5 text-xs leading-relaxed"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {msg.text}
                    </div>
                  ) : (
                    <div className="group space-y-1.5 px-0.5 text-xs leading-relaxed">
                      {/* Agent Prefix + Status Badge + Token Usage */}
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-[10.5px] font-semibold tracking-tight"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          Agent
                        </span>
                        {badgeLabel && (
                          <span
                            className="inline-flex items-center rounded-[4px] border px-1.5 py-0.2 text-[9.5px] font-medium"
                            style={{
                              borderColor: msg.error
                                ? 'rgba(239, 68, 68, 0.35)'
                                : 'var(--border-hairline)',
                              backgroundColor: msg.error
                                ? 'rgba(239, 68, 68, 0.08)'
                                : 'var(--bg-surface)',
                              color: msg.error ? 'var(--status-error)' : 'var(--text-secondary)',
                            }}
                          >
                            {badgeLabel}
                          </span>
                        )}
                        <div className="ml-auto flex items-center gap-1">
                          {msg.usage && msg.usage.totalTokens > 0 && (
                            <span
                              className="font-mono text-[9.5px]"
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
                              onClick={() => void handleCopy(msg.id, msg.text)}
                              title="Copy reply"
                              aria-label="Copy reply"
                              className="inline-flex h-4.5 w-4.5 cursor-pointer items-center justify-center rounded opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[var(--bg-muted)]"
                              style={{ color: 'var(--text-tertiary)' }}
                            >
                              {copiedId === msg.id ? (
                                <Check className="h-2.5 w-2.5" style={{ color: 'var(--status-success)' }} />
                              ) : (
                                <Copy className="h-2.5 w-2.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Collapsible Reasoning Block */}
                      {msg.reasoning && (
                        <ThoughtDisclosure reasoning={msg.reasoning} active={isStreamingThis && !msg.text} />
                      )}

                      {/* Tool / Edit Action Feedback (always visible live & after completion) */}
                      {msg.tools && msg.tools.length > 0 && (
                        <div
                          className="space-y-1 rounded-[6px] border px-2.5 py-2 font-mono text-[10.5px]"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          {msg.tools.map((toolItem, idx) => {
                            const { verb, detail, isError, isPending } = parseToolBadge(toolItem);
                            return (
                              <div key={idx} className="flex items-center gap-1.5">
                                {isPending ? (
                                  <Loader2
                                    className="h-3 w-3 shrink-0 animate-spin"
                                    style={{ color: 'var(--accent-brand)' }}
                                  />
                                ) : isError ? (
                                  <AlertCircle
                                    className="h-3 w-3 shrink-0"
                                    style={{ color: 'var(--status-error)' }}
                                  />
                                ) : (
                                  <Check
                                    className="h-3 w-3 shrink-0"
                                    style={{ color: 'var(--status-success)' }}
                                  />
                                )}
                                <span
                                  className="shrink-0 rounded-[3px] px-1.5 py-0.2 text-[9px] font-semibold uppercase"
                                  style={{
                                    backgroundColor: isError
                                      ? 'rgba(239, 68, 68, 0.12)'
                                      : isPending
                                      ? 'var(--tint-rose-bg)'
                                      : 'var(--bg-muted)',
                                    color: isError
                                      ? 'var(--status-error)'
                                      : isPending
                                      ? 'var(--tint-rose-fg)'
                                      : 'var(--text-primary)',
                                  }}
                                >
                                  {verb}
                                </span>
                                <span className="truncate">{detail}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Live Stage Indicator inside active turn */}
                      {isStreamingThis && stepLabel && (
                        <div
                          className="flex items-center gap-1.5 rounded-[5px] border px-2 py-1 text-[10.5px]"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <Loader2
                            className="h-3 w-3 shrink-0 animate-spin"
                            style={{ color: 'var(--accent-brand)' }}
                          />
                          <span className="truncate">{stepLabel}</span>
                        </div>
                      )}

                      {msg.text && <AgentMarkdown text={msg.text} isError={Boolean(msg.error)} />}

                      {/* Expandable What-Changed Diff Cards */}
                      {msg.changes && msg.changes.length > 0 && (
                        <div className="space-y-1">
                          {msg.changes.map((chg) => (
                            <ChangeDiffCard key={chg.id} change={chg} />
                          ))}
                        </div>
                      )}

                      {msg.canRevert && (
                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={onRevert}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[10.5px] font-medium transition-colors hover:bg-[var(--bg-muted)]"
                            style={{
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <RotateCcw className="h-2.5 w-2.5" />
                            <span>Discard / Undo</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {generating && messages[messages.length - 1]?.role !== 'assistant' && (
              <div
                className="flex items-center gap-1.5 rounded-[6px] border px-2 py-1.5 text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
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

      {/* Bottom Auto-Growing Composer */}
      <div
        className="shrink-0 space-y-1.5 border-t p-2"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {footerTop}

        <div
          className="flex items-end gap-1.5 rounded-[6px] border px-2 py-1.5 transition-colors focus-within:border-[var(--border-strong)]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={prompt}
            onChange={(e) => onChangePrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                stickToBottomRef.current = true;
                onSend();
              }
            }}
            placeholder={placeholder}
            className="flex-1 resize-none border-0 bg-transparent py-1 text-xs leading-[18px] outline-none"
            style={{ color: 'var(--text-primary)', minHeight: '36px', maxHeight: '132px' }}
          />
          {generating && onStop ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop generation"
              title="Stop generating"
              className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-[5px] transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--status-error)',
                color: '#ffffff',
              }}
            >
              <Square className="h-2.5 w-2.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              disabled={generating || !prompt.trim()}
              onClick={() => {
                stickToBottomRef.current = true;
                onSend();
              }}
              aria-label="Send to agent"
              title="Send (Enter)"
              className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-[5px] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
              style={{
                backgroundColor: 'var(--accent-ink)',
                color: 'var(--text-inverse)',
              }}
            >
              {generating ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <ArrowUp className="h-3 w-3" />
              )}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
