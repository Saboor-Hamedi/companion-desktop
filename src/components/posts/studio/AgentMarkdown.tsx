/**
 * @file src/components/posts/studio/AgentMarkdown.tsx
 * Lightweight, zero-dependency Markdown renderer tailored for the right-hand
 * Agent rail. Renders headings, lists, blockquotes, fenced code blocks
 * (including in-progress streaming fences), bold, italic, inline code, and
 * safe external links using Companion's Paper / Warm / Night theme tokens.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { memo, useMemo } from 'react';
import katex from 'katex';

/** Safely renders inline LaTeX math for Agent rail messages. */
function renderInlineMath(tex: string): string {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode: false,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return tex;
  }
}

interface AgentMarkdownProps {
  text: string;
  isError?: boolean;
}

type BlockNode =
  | { type: 'code'; lang: string; content: string }
  | { type: 'heading'; level: number; content: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'quote'; content: string }
  | { type: 'paragraph'; content: string };

/** Splits raw Markdown text into structured blocks, tolerating partial streaming fences. */
function parseBlocks(raw: string): BlockNode[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block (```lang ... ```)
    const fenceMatch = line.match(/^\s*```([A-Za-z0-9_-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // consume closing ```
      blocks.push({ type: 'code', lang, content: codeLines.join('\n') });
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Heading (#, ##, ###)
    const headingMatch = line.match(/^\s*(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        content: headingMatch[2].trim(),
      });
      i += 1;
      continue;
    }

    // Blockquote (> ...)
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'quote', content: quoteLines.join('\n').trim() });
      continue;
    }

    // Unordered list (- or *)
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, '').trim());
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list (1. ...)
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, '').trim());
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (collect consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^\s*```/.test(lines[i]) &&
      !/^\s*#{1,3}\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', content: paraLines.join('\n') });
    }
  }

  return blocks;
}

/** Renders inline Markdown (`code`, **bold**, *italic*, [label](https://...)) safely. */
function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRe =
    /(`[^`\n]+`|(?<!\\)\$(?!\s)(?:\\.|[^$\n])+?(?<!\s)\$|\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={keyIdx++}
          className="rounded-[4px] px-1 py-0.5 font-mono text-[10.5px]"
          style={{
            backgroundColor: 'var(--bg-muted)',
            color: 'var(--text-primary)',
          }}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('$') && token.endsWith('$') && token.length > 2) {
      nodes.push(
        <span
          key={keyIdx++}
          dir="ltr"
          className="inline-block align-baseline"
          dangerouslySetInnerHTML={{ __html: renderInlineMath(token.slice(1, -1)) }}
        />
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={keyIdx++} className="font-semibold" style={{ color: 'var(--text-primary)' }}>
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={keyIdx++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (match[2] && match[3]) {
      nodes.push(
        <a
          key={keyIdx++}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:opacity-80"
          style={{ color: 'var(--accent-brand)' }}
        >
          {match[2]}
        </a>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

/**
 * Renders an Agent assistant message with clean, compact Markdown typography.
 * Memoized so older conversation turns never re-parse while a new reply streams.
 */
export const AgentMarkdown = memo(function AgentMarkdown({
  text,
  isError = false,
}: AgentMarkdownProps) {
  const blocks = useMemo(() => (isError ? [] : parseBlocks(text)), [text, isError]);

  if (isError) {
    return (
      <p
        className="whitespace-pre-wrap text-[12.5px] leading-[1.6]"
        style={{ color: 'var(--status-error)' }}
      >
        {text}
      </p>
    );
  }

  if (blocks.length === 0) return null;

  return (
    <div
      className="space-y-2 text-[12.5px] leading-[1.6]"
      style={{ color: 'var(--text-secondary)' }}
    >
      {blocks.map((block, idx) => {
        if (block.type === 'code') {
          return (
            <div
              key={idx}
              dir="ltr"
              className="overflow-hidden rounded-[6px] border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {block.lang && (
                <div
                  className="border-b px-2.5 py-1 font-mono text-[10px]"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-tertiary)',
                  }}
                >
                  {block.lang}
                </div>
              )}
              <pre
                className="overflow-x-auto px-2.5 py-2 font-mono text-[11px] leading-[1.5]"
                style={{ color: 'var(--text-primary)' }}
              >
                <code>{block.content}</code>
              </pre>
            </div>
          );
        }

        if (block.type === 'heading') {
          const sizeClass =
            block.level === 1 ? 'text-[13.5px] font-semibold' : 'text-[12.5px] font-semibold';
          return (
            <p key={idx} dir="auto" className={sizeClass} style={{ color: 'var(--text-primary)' }}>
              {renderInline(block.content)}
            </p>
          );
        }

        if (block.type === 'quote') {
          return (
            <blockquote
              key={idx}
              dir="auto"
              className="rounded-[5px] px-2.5 py-1.5 italic"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--text-secondary)',
              }}
            >
              {renderInline(block.content)}
            </blockquote>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul key={idx} dir="auto" className="list-disc space-y-1 ps-4">
              {block.items.map((item, j) => (
                <li key={j} dir="auto">
                  {renderInline(item)}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol key={idx} dir="auto" className="list-decimal space-y-1 ps-4">
              {block.items.map((item, j) => (
                <li key={j} dir="auto">
                  {renderInline(item)}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={idx} dir="auto" className="whitespace-pre-wrap">
            {renderInline(block.content)}
          </p>
        );
      })}
    </div>
  );
});
