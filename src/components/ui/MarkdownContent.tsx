/**
 * @file src/components/ui/MarkdownContent.tsx
 * Fast, memoized, multilingual Markdown renderer supporting LTR, RTL (Arabic,
 * Persian, Urdu, Hebrew), CJK, and mixed-direction documents. Handles headings
 * (H1-H4), fenced code blocks (preserving blank lines), tables, task/bullet/
 * numbered lists (including Arabic-Indic/Persian digits), blockquotes, rules,
 * strikethrough, bold/italic/code, safe links, and Unicode hashtags.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { memo, useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { isSafeHttpUrl } from '../../utils/youtube.ts';
import {
  resolveMascotId,
  resolveMascotMood,
  type MascotId,
  type MascotMood,
} from '../../utils/mascots.ts';
import { MascotCallout } from './CompanionMascot.tsx';

export interface MarkdownContentProps {
  content: string;
  enableDropCap?: boolean;
  onTagClick?: (tag: string) => void;
  /** Opens an in-app post (e.g. tutor citations) instead of a new tab. */
  onPostClick?: (postId: string) => void;
}

type MdBlock =
  | { type: 'code'; lang: string; content: string }
  | { type: 'mascot'; character: MascotId; mood: MascotMood; lines: string[] }
  | { type: 'math'; content: string }
  | { type: 'heading'; level: 1 | 2 | 3 | 4; content: string }
  | { type: 'hr' }
  | { type: 'quote'; lines: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'ul'; items: Array<{ text: string; checked?: boolean }> }
  | { type: 'ol'; items: string[] }
  | { type: 'paragraph'; lines: string[] };

/** Safely renders LaTeX math to HTML using KaTeX without throwing on partial expressions. */
function renderKatexHtml(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return tex;
  }
}

const RTL_STRONG_RE = /[\u0590-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LTR_STRONG_RE = /[A-Za-z\u00C0-\u024F\u0400-\u04FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/;
const ORDERED_ITEM_RE = /^\s*(?:[0-9\u0660-\u0669\u06F0-\u06F9]+)[.)]\s+(.*)$/;
const UNORDERED_ITEM_RE = /^\s*[-*+•]\s+(.*)$/;
const TASK_ITEM_RE = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/;
const HR_RE = /^\s*(?:[-*_]\s*){3,}$/;
const TABLE_SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/;

/** Detects whether a text block starts with a strong RTL character (Arabic/Persian/Hebrew/Urdu). */
function isRtlLeading(text: string): boolean {
  for (const ch of text) {
    if (RTL_STRONG_RE.test(ch)) return true;
    if (LTR_STRONG_RE.test(ch)) return false;
  }
  return false;
}

/** Splits a Markdown table row into trimmed cell strings. */
function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

/** Extracts a post id from any `/post/<id>` link (absolute or relative). */
function getPostIdFromHref(href: string): string | null {
  try {
    const url = new URL(href, window.location.origin);
    const match = url.pathname.match(/^\/post\/([A-Za-z0-9-]+)\/?$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/** Line-by-line block parser that preserves blank lines inside code blocks and handles single-newline transitions. */
function parseMarkdownBlocks(raw: string): MdBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // 1) Fenced code block (```lang ... ```) — preserves blank lines inside
    const fenceMatch = line.match(/^\s*```([A-Za-z0-9_+-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', lang, content: codeLines.join('\n') });
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // 1a) Companion mascot callout (:::nurif[wave] ... ::: or :::rafi[celebrate] ... :::)
    const mascotOpen = line.match(/^\s*:::([A-Za-z]+)(?:\[([^\]]*)\])?\s*$/);
    if (mascotOpen) {
      const charId = resolveMascotId(mascotOpen[1]);
      if (charId) {
        const mood = resolveMascotMood(mascotOpen[2] || 'happy');
        const bodyLines: string[] = [];
        i += 1;
        while (i < lines.length && !/^\s*:::\s*$/.test(lines[i])) {
          bodyLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) i += 1;
        blocks.push({ type: 'mascot', character: charId, mood, lines: bodyLines });
        continue;
      }
    }

    // 1b) Display math block ($$ ... $$ or \[ ... \])
    const singleDollarMath = line.match(/^\s*\$\$(.+?)\$\$\s*$/);
    if (singleDollarMath) {
      blocks.push({ type: 'math', content: singleDollarMath[1].trim() });
      i += 1;
      continue;
    }
    if (/^\s*\$\$\s*$/.test(line)) {
      const mathLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*\$\$\s*$/.test(lines[i])) {
        mathLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'math', content: mathLines.join('\n').trim() });
      continue;
    }
    const singleBracketMath = line.match(/^\s*\\\[(.+?)\\\]\s*$/);
    if (singleBracketMath) {
      blocks.push({ type: 'math', content: singleBracketMath[1].trim() });
      i += 1;
      continue;
    }
    if (/^\s*\\\[\s*$/.test(line)) {
      const mathLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*\\\]\s*$/.test(lines[i])) {
        mathLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'math', content: mathLines.join('\n').trim() });
      continue;
    }

    // 2) Horizontal rule (---, ***, ___)
    if (HR_RE.test(line)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // 3) Headings (# to ####)
    const headingMatch = line.match(/^\s*(#{1,4})\s+(.+?)\s*#*$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length as 1 | 2 | 3 | 4,
        content: headingMatch[2].trim(),
      });
      i += 1;
      continue;
    }

    // 4) GFM Table (header row + separator row + body rows)
    if (line.includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1])) {
      const headers = splitTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // 5) Blockquote (> ...)
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'quote', lines: quoteLines });
      continue;
    }

    // 6) Unordered / task list
    if (UNORDERED_ITEM_RE.test(line)) {
      const items: Array<{ text: string; checked?: boolean }> = [];
      while (i < lines.length && UNORDERED_ITEM_RE.test(lines[i])) {
        const task = lines[i].match(TASK_ITEM_RE);
        if (task) {
          items.push({ text: task[2].trim(), checked: task[1].toLowerCase() === 'x' });
        } else {
          const m = lines[i].match(UNORDERED_ITEM_RE);
          items.push({ text: (m?.[1] || '').trim() });
        }
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // 7) Ordered list (Latin, Arabic-Indic, or Persian digits)
    if (ORDERED_ITEM_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length && ORDERED_ITEM_RE.test(lines[i])) {
        const m = lines[i].match(ORDERED_ITEM_RE);
        items.push((m?.[1] || '').trim());
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // 8) Paragraph (stops cleanly before any new block token)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^\s*```/.test(lines[i]) &&
      !/^\s*:::[A-Za-z]+/.test(lines[i]) &&
      !/^\s*\$\$/.test(lines[i]) &&
      !/^\s*\\\[/.test(lines[i]) &&
      !HR_RE.test(lines[i]) &&
      !/^\s*#{1,4}\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !UNORDERED_ITEM_RE.test(lines[i]) &&
      !ORDERED_ITEM_RE.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', lines: paraLines });
    }
  }

  return blocks;
}

/** Renders inline Markdown tokens including Unicode hashtags, strikethrough, bold, italic, code, and links. */
function renderInline(
  text: string,
  onTagClick?: (tag: string) => void,
  onPostClick?: (postId: string) => void
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRe =
    /(`[^`\n]+`|(?<!\\)\$(?!\s)(?:\\.|[^$\n])+?(?<!\s)\$|\\\((?:\\.|[^)\n])+?\\\)|\*\*\*[^*\n]+?\*\*\*|\*\*[^*\n]+?\*\*|__[^_\n]+?__|~~[^~\n]+?~~|\*[^*\n]+?\*|(?<!\p{L})_[^_\n]+?_(?!\p{L})|\[([^\]]+)\]\(([^)\s]+)\)|(?<![\p{L}\p{N}_])#[\p{L}\p{N}_]{2,40})/gu;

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
          dir="ltr"
          className="inline-block rounded px-1.5 py-0.5 font-mono text-[0.88em]"
          style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--text-primary)' }}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('$') && token.endsWith('$') && token.length > 2) ||
      (token.startsWith('\\(') && token.endsWith('\\)'))
    ) {
      const tex = token.startsWith('$') ? token.slice(1, -1) : token.slice(2, -2);
      nodes.push(
        <span
          key={keyIdx++}
          dir="ltr"
          className="inline-block align-baseline"
          dangerouslySetInnerHTML={{ __html: renderKatexHtml(tex, false) }}
        />
      );
    } else if (token.startsWith('***') && token.endsWith('***')) {
      nodes.push(
        <strong key={keyIdx++} className="font-semibold italic" style={{ color: 'var(--text-primary)' }}>
          {token.slice(3, -3)}
        </strong>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <strong key={keyIdx++} className="font-semibold" style={{ color: 'var(--text-primary)' }}>
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(
        <del key={keyIdx++} className="opacity-70">
          {token.slice(2, -2)}
        </del>
      );
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      nodes.push(
        <em key={keyIdx++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (match[2] && match[3]) {
      const label = match[2];
      const href = match[3];
      const postId = getPostIdFromHref(href);
      if (postId && onPostClick) {
        nodes.push(
          <button
            key={keyIdx++}
            type="button"
            onClick={() => onPostClick(postId)}
            className="cursor-pointer font-medium underline decoration-1 underline-offset-4 transition-opacity hover:opacity-75"
            style={{ color: 'var(--accent-brand)' }}
          >
            {label}
          </button>
        );
      } else if (isSafeHttpUrl(href)) {
        nodes.push(
          <a
            key={keyIdx++}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-1 underline-offset-4 transition-opacity hover:opacity-75"
            style={{ color: 'var(--accent-brand)' }}
          >
            {label}
          </a>
        );
      } else {
        nodes.push(<span key={keyIdx++}>{label}</span>);
      }
    } else if (token.startsWith('#')) {
      nodes.push(
        <button
          key={keyIdx++}
          type="button"
          onClick={() => onTagClick?.(token)}
          className="cursor-pointer font-medium transition-opacity hover:underline hover:opacity-80"
          style={{ color: 'var(--accent-brand)' }}
        >
          {token}
        </button>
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
 * Memoized multilingual Markdown preview renderer with native per-block RTL/LTR
 * auto-direction (`dir="auto"`), tables, code blocks, lists, and Unicode hashtags.
 */
export const MarkdownContent = memo(function MarkdownContent({
  content,
  enableDropCap = false,
  onTagClick,
  onPostClick,
}: MarkdownContentProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(content || ''), [content]);
  const firstParaRtl = useMemo(() => {
    const firstPara = blocks.find((b) => b.type === 'paragraph');
    return firstPara ? isRtlLeading(firstPara.lines.join(' ')) : false;
  }, [blocks]);

  const inline = (text: string) => renderInline(text, onTagClick, onPostClick);
  // Drop-caps break Arabic/Persian connected scripts; disable automatically on RTL openings
  const useDropCap = enableDropCap && !firstParaRtl;

  return (
    <div className={useDropCap ? 'reader-prose space-y-5' : 'space-y-4 text-[15px] leading-[1.85]'}>
      {blocks.map((block, idx) => {
        if (block.type === 'code') {
          return (
            <div
              key={idx}
              dir="ltr"
              className="overflow-hidden rounded-lg border"
              style={{
                backgroundColor: 'var(--bg-muted)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {block.lang && (
                <div
                  className="border-b px-3 py-1 font-mono text-[10px] uppercase tracking-wide"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-tertiary)',
                  }}
                >
                  {block.lang}
                </div>
              )}
              <pre
                className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed"
                style={{ color: 'var(--text-primary)' }}
              >
                <code>{block.content}</code>
              </pre>
            </div>
          );
        }

        if (block.type === 'mascot') {
          return (
            <MascotCallout key={idx} character={block.character} mood={block.mood}>
              {block.lines.map((ln, lineIdx) => (
                <p key={lineIdx} className={lineIdx > 0 ? 'mt-1.5' : ''}>
                  {inline(ln)}
                </p>
              ))}
            </MascotCallout>
          );
        }

        if (block.type === 'math') {
          return (
            <div
              key={idx}
              dir="ltr"
              className="my-3 overflow-x-auto py-1 text-center"
              style={{ color: 'var(--text-primary)' }}
              dangerouslySetInnerHTML={{ __html: renderKatexHtml(block.content, true) }}
            />
          );
        }

        if (block.type === 'hr') {
          return (
            <hr
              key={idx}
              className="my-4 border-0 border-t"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          );
        }

        if (block.type === 'heading') {
          const classMap = {
            1: 'editorial-title pt-2 text-2xl font-semibold text-balance',
            2: 'editorial-title pt-2 text-xl font-semibold text-balance',
            3: 'editorial-title pt-1.5 text-lg font-semibold text-balance',
            4: 'editorial-title pt-1 text-base font-semibold text-balance',
          } as const;
          const Tag = `h${block.level}` as 'h1' | 'h2' | 'h3' | 'h4';
          return (
            <Tag
              key={idx}
              dir="auto"
              className={classMap[block.level]}
              style={{ color: 'var(--text-primary)' }}
            >
              {inline(block.content)}
            </Tag>
          );
        }

        if (block.type === 'quote') {
          return (
            <blockquote
              key={idx}
              dir="auto"
              className="my-4 border-s-2 ps-4 py-1 font-serif text-base italic leading-relaxed"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-secondary)',
              }}
            >
              {block.lines.map((l, li) => (
                <p key={li} dir="auto">
                  {inline(l)}
                </p>
              ))}
            </blockquote>
          );
        }

        if (block.type === 'table') {
          return (
            <div
              key={idx}
              dir="auto"
              className="overflow-x-auto rounded-lg border"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr
                    className="border-b"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    {block.headers.map((h, hi) => (
                      <th
                        key={hi}
                        dir="auto"
                        className="px-3 py-2 text-start text-xs font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {inline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, ri) => (
                    <tr
                      key={ri}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          dir="auto"
                          className="px-3 py-2 text-start align-top"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {inline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === 'ul') {
          const isTaskList = block.items.some((it) => typeof it.checked === 'boolean');
          return (
            <ul
              key={idx}
              dir="auto"
              className={isTaskList ? 'space-y-1.5 ps-1' : 'list-disc space-y-1.5 ps-5'}
              style={{ color: 'var(--text-primary)' }}
            >
              {block.items.map((item, lIdx) => (
                <li key={lIdx} dir="auto" className={isTaskList ? 'flex items-start gap-2' : undefined}>
                  {typeof item.checked === 'boolean' && (
                    <input
                      type="checkbox"
                      checked={item.checked}
                      readOnly
                      className="mt-1 h-3.5 w-3.5 shrink-0 accent-[var(--accent-brand)]"
                    />
                  )}
                  <span>{inline(item.text)}</span>
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol
              key={idx}
              dir="auto"
              className="list-decimal space-y-1.5 ps-5"
              style={{ color: 'var(--text-primary)' }}
            >
              {block.items.map((item, lIdx) => (
                <li key={lIdx} dir="auto">
                  {inline(item)}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={idx} dir="auto" style={{ color: 'var(--text-primary)' }}>
            {block.lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {inline(line)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
});
