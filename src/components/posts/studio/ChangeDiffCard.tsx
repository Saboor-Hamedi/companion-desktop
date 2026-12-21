/**
 * @file src/components/posts/studio/ChangeDiffCard.tsx
 * Compact, expandable IDE-style change diff card displayed inside the shared
 * Agent rail for both Code Studio files and Write tab draft edits.
 * Shows exact line ranges (`L230–L235`), `+N` / `-M` line counts, auto-expanded
 * unified diff lines for surgical edits, and click-to-jump into the Code Editor.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronRight, FileCode2, FileText } from 'lucide-react';

export interface AgentChangeDiffItem {
  id: string;
  label: string;
  file?: 'html' | 'css' | 'js' | 'title' | 'body';
  startLine?: number;
  endLine?: number;
  added: number;
  removed: number;
  lines: string[];
}

interface ChangeDiffCardProps {
  change: AgentChangeDiffItem;
  defaultOpen?: boolean;
  onJumpToFileLine?: (file: 'html' | 'css' | 'js', line: number) => void;
}

export function ChangeDiffCard({
  change,
  defaultOpen = true,
  onJumpToFileLine,
}: ChangeDiffCardProps) {
  const [open, setOpen] = useState(defaultOpen && change.lines.length > 0 && change.lines.length <= 26);
  const isCodeFile = change.file === 'html' || change.file === 'css' || change.file === 'js';
  const lineRangeLabel =
    change.startLine && change.endLine
      ? change.startLine === change.endLine
        ? `L${change.startLine}`
        : `L${change.startLine}–${change.endLine}`
      : change.startLine
      ? `L${change.startLine}`
      : '';

  return (
    <div
      className="overflow-hidden rounded-[6px] border"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 px-2 py-1.5 text-left text-[10.5px] transition-colors hover:bg-[var(--bg-muted)]"
        >
          {open ? (
            <ChevronDown className="h-3 w-3 shrink-0" style={{ color: 'var(--text-tertiary)' }} />
          ) : (
            <ChevronRight className="h-3 w-3 shrink-0" style={{ color: 'var(--text-tertiary)' }} />
          )}
          {isCodeFile ? (
            <FileCode2 className="h-3 w-3 shrink-0" style={{ color: 'var(--text-secondary)' }} />
          ) : (
            <FileText className="h-3 w-3 shrink-0" style={{ color: 'var(--text-secondary)' }} />
          )}
          <span
            className="min-w-0 truncate font-mono font-medium"
            style={{ color: 'var(--text-primary)' }}
          >
            {change.label}
          </span>
          {lineRangeLabel && (
            <span
              className="shrink-0 rounded-[3px] px-1 py-0.2 font-mono text-[9.5px]"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--text-secondary)',
              }}
            >
              {lineRangeLabel}
            </span>
          )}
          <span className="ml-auto flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold">
            {change.added > 0 && <span style={{ color: '#16a34a' }}>+{change.added}</span>}
            {change.removed > 0 && <span style={{ color: '#dc2626' }}>-{change.removed}</span>}
          </span>
        </button>

        {isCodeFile && onJumpToFileLine && (
          <button
            type="button"
            onClick={() =>
              onJumpToFileLine(
                change.file as 'html' | 'css' | 'js',
                change.startLine || 1
              )
            }
            title={`Jump to ${change.label} ${lineRangeLabel || 'L1'}`}
            aria-label={`Jump to ${change.label}`}
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border-l transition-colors hover:bg-[var(--bg-muted)]"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            <ArrowUpRight className="h-3 w-3" />
          </button>
        )}
      </div>

      {open && change.lines.length > 0 && (
        <div
          className="max-h-52 overflow-x-auto overflow-y-auto border-t font-mono text-[10px] leading-[15px]"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-canvas)',
          }}
        >
          {change.lines.map((line, idx) => {
            const isAdd = line.startsWith('+ ');
            const isDel = line.startsWith('- ');
            return (
              <div
                key={idx}
                className="px-2 py-0.2 whitespace-pre"
                style={{
                  backgroundColor: isAdd
                    ? 'rgba(22, 163, 74, 0.12)'
                    : isDel
                    ? 'rgba(220, 38, 38, 0.11)'
                    : 'transparent',
                  color: isAdd
                    ? '#16a34a'
                    : isDel
                    ? '#dc2626'
                    : 'var(--text-tertiary)',
                }}
              >
                {line || ' '}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
