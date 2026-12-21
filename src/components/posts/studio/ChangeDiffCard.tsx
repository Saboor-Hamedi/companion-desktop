/**
 * @file src/components/posts/studio/ChangeDiffCard.tsx
 * Compact, expandable IDE-style change diff card displayed inside the shared
 * Agent rail for both Code Studio files and Write tab draft edits.
 * Shows exact `+N` / `-M` line counts and click-to-expand unified diff lines.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useState } from 'react';
import { ChevronDown, ChevronRight, FileCode2, FileText } from 'lucide-react';

export interface AgentChangeDiffItem {
  id: string;
  label: string;
  file?: 'html' | 'css' | 'js' | 'title' | 'body';
  added: number;
  removed: number;
  lines: string[];
}

interface ChangeDiffCardProps {
  change: AgentChangeDiffItem;
}

export function ChangeDiffCard({ change }: ChangeDiffCardProps) {
  const [open, setOpen] = useState(false);
  const isCodeFile = change.file === 'html' || change.file === 'css' || change.file === 'js';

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
        className="flex w-full cursor-pointer items-center gap-1.5 px-2 py-1.5 text-left text-[10.5px] transition-colors hover:bg-[var(--bg-muted)]"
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
        <span className="min-w-0 flex-1 truncate font-mono font-medium" style={{ color: 'var(--text-primary)' }}>
          {change.label}
        </span>
        <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold">
          {change.added > 0 && (
            <span style={{ color: '#16a34a' }}>+{change.added}</span>
          )}
          {change.removed > 0 && (
            <span style={{ color: '#dc2626' }}>-{change.removed}</span>
          )}
        </span>
      </button>

      {open && change.lines.length > 0 && (
        <div
          className="max-h-48 overflow-x-auto overflow-y-auto border-t font-mono text-[10px] leading-[15px]"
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
                    ? 'rgba(22, 163, 74, 0.10)'
                    : isDel
                    ? 'rgba(220, 38, 38, 0.10)'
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
