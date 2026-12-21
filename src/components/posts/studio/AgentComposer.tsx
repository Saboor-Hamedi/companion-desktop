/**
 * @file src/components/posts/studio/AgentComposer.tsx
 * Single shared, studio-grade AI Agent composer used by BOTH the Post (Write)
 * tab and Code Studio via `AgentRailPane`. Features a single-elevation frame,
 * custom `BentoSelect` DeepSeek model picker (synced globally via ThemeContext),
 * contextual secondary `BentoSelect` (Tone for Write, Mode for Code Studio),
 * slash/quick-command palette, prompt history recall (ArrowUp/ArrowDown),
 * auto-growing textarea, and crisp Send/Stop controls.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Cpu, Link2, Loader2, Slash, Square, X } from 'lucide-react';
import { useTheme } from '../../../context/ThemeContext.tsx';
import { DEEPSEEK_MODELS, type DeepSeekModelId } from '../../../utils/aiModels.ts';
import { BentoSelect, type BentoSelectOption } from '../../ui/BentoSelect.tsx';

export interface AgentQuickCommand {
  id: string;
  /** Short slash trigger like `/fix` or `/polish`. */
  command: string;
  label: string;
  description: string;
  /** Prompt text inserted or sent when chosen. */
  prompt: string;
  /** If true, immediately dispatches `onSend(prompt)`; otherwise fills the composer for editing. */
  autoSend?: boolean;
}

export interface AgentComposerSecondarySelect {
  ariaLabel: string;
  value: string;
  options: Array<BentoSelectOption<string>>;
  onChange: (next: string) => void;
  menuMinWidth?: number;
}

export interface AgentComposerProps {
  prompt: string;
  placeholder: string;
  generating: boolean;
  /** Previous user prompts from the active thread for ArrowUp/ArrowDown recall. */
  promptHistory?: string[];
  /** Contextual secondary dropdown (e.g. Tone in Write, Mode in Code Studio). */
  secondarySelect?: AgentComposerSecondarySelect;
  /** Slash & quick-prompt actions tailored to Write or Code Studio. */
  quickCommands?: AgentQuickCommand[];
  /** Optional integrated top banner inside the composer frame (e.g. active errors). */
  alertBanner?: React.ReactNode;
  /** Shows an inline drop cue when dragging a web URL over the rail. */
  dragOverLink?: boolean;
  /** Optional explicit DeepSeek model override (defaults to ThemeContext preference). */
  selectedModel?: DeepSeekModelId;
  onChangeModel?: (next: DeepSeekModelId) => void;
  onChangePrompt: (next: string) => void;
  onSend: (overridePrompt?: string) => void;
  onStop?: () => void;
}

const MODEL_SELECT_OPTIONS: Array<BentoSelectOption<DeepSeekModelId>> = DEEPSEEK_MODELS.map((m) => ({
  value: m.id,
  label: m.label,
  shortLabel: m.shortLabel,
  badge: m.badge,
  description: m.description,
}));

/**
 * Renders the unified, elevated AI Agent composer shared by Post and Code Studio.
 */
export function AgentComposer({
  prompt,
  placeholder,
  generating,
  promptHistory = [],
  secondarySelect,
  quickCommands = [],
  alertBanner,
  dragOverLink = false,
  selectedModel,
  onChangeModel,
  onChangePrompt,
  onSend,
  onStop,
}: AgentComposerProps) {
  const { preferences, updatePreferences } = useTheme();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const slashMenuRef = useRef<HTMLDivElement | null>(null);

  const [focused, setFocused] = useState(false);
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashIdx, setSlashIdx] = useState(0);
  const [historyCursor, setHistoryCursor] = useState<number | null>(null);
  const draftBeforeHistoryRef = useRef('');

  const activeModel: DeepSeekModelId = selectedModel ?? preferences.aiModel;
  const handleModelChange = (next: DeepSeekModelId) => {
    if (onChangeModel) {
      onChangeModel(next);
    } else {
      updatePreferences({ aiModel: next });
    }
  };

  /** Detects typing `/` at the start of an empty/single-word input to filter slash commands live. */
  const slashFilterQuery = useMemo(() => {
    if (!prompt.startsWith('/') || /\s/.test(prompt)) return null;
    return prompt.slice(1).toLowerCase();
  }, [prompt]);

  const filteredCommands = useMemo(() => {
    if (quickCommands.length === 0) return [];
    if (slashFilterQuery === null) return quickCommands;
    return quickCommands.filter(
      (cmd) =>
        cmd.command.toLowerCase().includes(slashFilterQuery) ||
        cmd.label.toLowerCase().includes(slashFilterQuery) ||
        cmd.description.toLowerCase().includes(slashFilterQuery)
    );
  }, [quickCommands, slashFilterQuery]);

  const isSlashVisible =
    quickCommands.length > 0 &&
    (slashOpen || (slashFilterQuery !== null && filteredCommands.length > 0));

  useEffect(() => {
    setSlashIdx(0);
  }, [slashFilterQuery, slashOpen]);

  /** Close slash menu on outside pointer click. */
  useEffect(() => {
    if (!isSlashVisible) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (slashMenuRef.current?.contains(target) || textareaRef.current?.contains(target)) return;
      setSlashOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [isSlashVisible]);

  /** Smoothly syncs textarea height before paint (44px min -> 168px max). */
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    const minHeight = 44;
    const maxHeight = 168;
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

  const applyQuickCommand = (cmd: AgentQuickCommand) => {
    setSlashOpen(false);
    setHistoryCursor(null);
    if (cmd.autoSend) {
      onChangePrompt('');
      onSend(cmd.prompt);
      return;
    }
    onChangePrompt(cmd.prompt);
    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(cmd.prompt.length, cmd.prompt.length);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Slash command keyboard navigation
    if (isSlashVisible && filteredCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIdx((prev) => (prev + 1) % filteredCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIdx((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const chosen = filteredCommands[slashIdx] ?? filteredCommands[0];
        if (chosen) applyQuickCommand(chosen);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashOpen(false);
        return;
      }
    }

    // Prompt history recall (ArrowUp when empty or already navigating history)
    if (e.key === 'ArrowUp' && !e.shiftKey && promptHistory.length > 0) {
      const el = textareaRef.current;
      const atStart = !prompt || (el && el.selectionStart === 0 && el.selectionEnd === 0 && historyCursor !== null);
      if (atStart) {
        e.preventDefault();
        if (historyCursor === null) {
          draftBeforeHistoryRef.current = prompt;
          const nextIdx = promptHistory.length - 1;
          setHistoryCursor(nextIdx);
          onChangePrompt(promptHistory[nextIdx]);
        } else if (historyCursor > 0) {
          const nextIdx = historyCursor - 1;
          setHistoryCursor(nextIdx);
          onChangePrompt(promptHistory[nextIdx]);
        }
        return;
      }
    }

    if (e.key === 'ArrowDown' && !e.shiftKey && historyCursor !== null) {
      e.preventDefault();
      if (historyCursor < promptHistory.length - 1) {
        const nextIdx = historyCursor + 1;
        setHistoryCursor(nextIdx);
        onChangePrompt(promptHistory[nextIdx]);
      } else {
        setHistoryCursor(null);
        onChangePrompt(draftBeforeHistoryRef.current);
      }
      return;
    }

    // Submit on Enter (Shift+Enter inserts newline) or Cmd/Ctrl+Enter
    if (e.key === 'Enter' && (!e.shiftKey || e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (!generating && prompt.trim()) {
        setHistoryCursor(null);
        setSlashOpen(false);
        onSend();
      }
    }
  };

  const canSend = !generating && Boolean(prompt.trim());

  return (
    <div
      className="relative shrink-0 border-t p-2"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Upward Slash / Quick-Command Menu */}
      {isSlashVisible && filteredCommands.length > 0 && (
        <div
          ref={slashMenuRef}
          role="listbox"
          aria-label="Quick agent commands"
          className="bento-select-popover absolute right-2 bottom-full left-2 z-30 mb-1.5 max-h-56 overflow-y-auto !rounded-[10px] p-1"
        >
          <div
            className="flex items-center justify-between px-2 py-1 text-[10px] font-medium"
            style={{ color: 'var(--text-tertiary)' }}
          >
            <span>Quick actions</span>
            <span className="font-mono">↵ apply · esc close</span>
          </div>
          {filteredCommands.map((cmd, idx) => {
            const highlighted = idx === slashIdx;
            return (
              <button
                key={cmd.id}
                type="button"
                role="option"
                aria-selected={highlighted}
                onMouseEnter={() => setSlashIdx(idx)}
                onClick={() => applyQuickCommand(cmd)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[7px] px-2 py-1.5 text-left transition-colors"
                style={{
                  backgroundColor: highlighted ? 'var(--bg-muted)' : 'transparent',
                  color: 'var(--text-primary)',
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="font-mono text-[10.5px] font-semibold"
                      style={{ color: 'var(--accent-brand)' }}
                    >
                      {cmd.command}
                    </span>
                    <span className="truncate text-[11.5px] font-medium">{cmd.label}</span>
                  </div>
                  <p
                    className="mt-0.5 truncate text-[10.5px]"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {cmd.description}
                  </p>
                </div>
                {cmd.autoSend && (
                  <span
                    className="shrink-0 font-mono text-[9.5px] uppercase"
                    style={{ color: 'var(--text-tertiary)' }}
                  >
                    Run
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Single-Elevation Unified Composer Surface */}
      <div
        className="overflow-hidden rounded-[10px] border transition-all"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: dragOverLink
            ? 'var(--accent-brand)'
            : focused
            ? 'color-mix(in srgb, var(--accent-brand) 45%, var(--border-strong))'
            : 'var(--border-hairline)',
          boxShadow: focused
            ? '0 0 0 3px color-mix(in srgb, var(--accent-brand) 10%, transparent)'
            : '0 1px 2px rgba(15, 23, 42, 0.04)',
        }}
      >
        {/* Optional Integrated Contextual Strip (Errors / Drop Link Cue) */}
        {dragOverLink ? (
          <div
            className="flex items-center gap-1.5 border-b px-2.5 py-1.5 text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--tint-accent-bg)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--accent-brand)',
            }}
          >
            <Link2 className="h-3 w-3 shrink-0" />
            <span>Drop web link to attach as context</span>
          </div>
        ) : (
          alertBanner && (
            <div
              className="border-b"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {alertBanner}
            </div>
          )
        )}

        {/* Prompt Input Area */}
        <div className="relative px-2.5 pt-2 pb-1">
          <textarea
            ref={textareaRef}
            rows={1}
            value={prompt}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => {
              setHistoryCursor(null);
              onChangePrompt(e.target.value);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label={placeholder}
            className="block w-full resize-none border-0 bg-transparent pr-5 text-[12.5px] leading-[19px] outline-none placeholder:text-[var(--text-tertiary)]"
            style={{
              color: 'var(--text-primary)',
              minHeight: '44px',
              maxHeight: '168px',
            }}
          />
          {prompt.length > 0 && !generating && (
            <button
              type="button"
              onClick={() => {
                setHistoryCursor(null);
                setSlashOpen(false);
                onChangePrompt('');
                textareaRef.current?.focus();
              }}
              title="Clear prompt"
              aria-label="Clear prompt"
              className="absolute top-2 right-2 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-tertiary)' }}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Integrated Bottom Utility Bar: Custom Model Dropdown + Context Select + Send/Stop */}
        <div
          className="flex items-center justify-between gap-1.5 border-t px-1.5 py-1.5"
          style={{
            borderColor: 'color-mix(in srgb, var(--border-hairline) 75%, transparent)',
          }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-0.5">
            <BentoSelect<DeepSeekModelId>
              value={activeModel}
              options={MODEL_SELECT_OPTIONS}
              onChange={handleModelChange}
              ariaLabel="Select DeepSeek model"
              size="xs"
              shape="studio"
              variant="ghost"
              menuMinWidth={264}
              disabled={generating}
              leadingIcon={<Cpu className="h-3 w-3" style={{ color: 'var(--accent-brand)' }} />}
              className="max-w-[138px]"
            />

            {secondarySelect && (
              <>
                <span
                  aria-hidden="true"
                  className="mx-0.5 h-3 w-px shrink-0"
                  style={{ backgroundColor: 'var(--border-hairline)' }}
                />
                <BentoSelect<string>
                  value={secondarySelect.value}
                  options={secondarySelect.options}
                  onChange={secondarySelect.onChange}
                  ariaLabel={secondarySelect.ariaLabel}
                  size="xs"
                  shape="studio"
                  variant="ghost"
                  menuMinWidth={secondarySelect.menuMinWidth ?? 180}
                  disabled={generating}
                  className="max-w-[104px]"
                />
              </>
            )}

            {quickCommands.length > 0 && (
              <button
                type="button"
                disabled={generating}
                onClick={() => setSlashOpen((v) => !v)}
                title="Quick actions (/)"
                aria-label="Quick actions"
                aria-expanded={isSlashVisible}
                className="inline-flex h-6.5 w-6.5 shrink-0 cursor-pointer items-center justify-center rounded-[6px] transition-colors hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  backgroundColor: isSlashVisible ? 'var(--bg-muted)' : 'transparent',
                  color: isSlashVisible ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                <Slash className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {prompt.length >= 140 && (
              <span
                className="hidden font-mono text-[10px] tabular-nums sm:inline"
                style={{ color: 'var(--text-tertiary)' }}
              >
                {prompt.length}
              </span>
            )}

            {generating && onStop ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generation"
                title="Stop generating"
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] px-2 text-[11px] font-semibold whitespace-nowrap transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--status-error)',
                  color: '#ffffff',
                }}
              >
                <Square className="h-2.5 w-2.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!canSend}
                onClick={() => {
                  setHistoryCursor(null);
                  setSlashOpen(false);
                  onSend();
                }}
                aria-label="Send to agent"
                title="Send (Enter · Shift+Enter for newline)"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[7px] transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
                style={{
                  backgroundColor: 'var(--accent-ink)',
                  color: 'var(--text-inverse)',
                }}
              >
                {generating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowUp className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
