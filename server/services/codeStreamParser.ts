/**
 * @file server/services/codeStreamParser.ts
 * Bulletproof incremental parser for single-pass Code Studio agent streams.
 * Handles BOTH XML tags (`<title>`, `<plan>`, `<file name="html|index.html|...">`,
 * `<edit file="...">`, `<clear file="..."/>`, `<summary>`) AND standard fenced
 * Markdown code blocks (```html, ```css, ```js/javascript) so code ALWAYS
 * streams reliably into `index.html`, `styles.css`, and `script.js`.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { normalizeStudioFileKey, type StudioToolFile } from '../../src/utils/studioTools.ts';
import {
  ACCIDENTAL_FENCE_RE,
  CODE_CLOSE_FENCE_RE,
  CODE_OPEN_FENCE_RE,
  CODE_OPEN_XML_RE,
  EDIT_CONFLICT_MARKER_RE,
  EDIT_REPLACE_TAG_RE,
  EDIT_SEARCH_TAG_RE,
  TRAILING_BACKTICK_RUN_RE,
} from './agentRegex.ts';

export interface ParsedEditBlock {
  file: StudioToolFile;
  search: string;
  replace: string;
}

export interface StreamParserCallbacks {
  onTitle?: (title: string) => void;
  onAnalysisDelta?: (delta: string) => void;
  onPlanDelta?: (delta: string) => void;
  onSummaryDelta?: (delta: string) => void;
  onFileStart?: (file: StudioToolFile) => void;
  onFileProgress?: (file: StudioToolFile, contentSoFar: string) => void;
  onFileComplete?: (file: StudioToolFile, content: string) => void;
  onEditComplete?: (edit: ParsedEditBlock) => void;
  onEditMalformed?: (file: StudioToolFile, rawEdit: string) => void;
  onClearFile?: (file: StudioToolFile) => void;
  onPostTitle?: (title: string) => void;
  onPostCategory?: (category: string) => void;
  onPostContentStart?: () => void;
  onPostContentProgress?: (contentSoFar: string) => void;
  onPostContentComplete?: (content: string) => void;
}

type ParserState =
  | { mode: 'root' }
  | { mode: 'title'; buf: string }
  | { mode: 'analysis' }
  | { mode: 'plan' }
  | { mode: 'summary' }
  | { mode: 'post_title'; buf: string }
  | { mode: 'post_category'; buf: string }
  | { mode: 'post_content'; buf: string; lastEmitLen: number }
  | { mode: 'file'; file: StudioToolFile; buf: string; lastEmitLen: number }
  | { mode: 'fence'; file: StudioToolFile; buf: string; lastEmitLen: number }
  | { mode: 'edit'; file: StudioToolFile; buf: string };

/** Removes accidental outer markdown code fences if a model wraps code inside <file> tags. */
function stripAccidentalFences(code: string): string {
  const trimmed = code.replace(/^\n/, '').trimEnd();
  const fenced = trimmed.match(ACCIDENTAL_FENCE_RE);
  return fenced ? fenced[1].trimEnd() : trimmed;
}

/** Case-insensitive indexOf for XML closing tags like `</file>` / `</FILE>`. */
function indexOfIgnoreCase(haystack: string, needle: string): number {
  return haystack.toLowerCase().indexOf(needle.toLowerCase());
}

/**
 * Stateful streaming parser that consumes `text-delta` chunks from Vercel AI SDK
 * `streamText` and invokes live callbacks as tags or code fences open, stream, and close.
 */
export class CodeStreamParser {
  private buffer = '';
  private state: ParserState = { mode: 'root' };
  private seenStructuredOutput = false;
  private readonly cb: StreamParserCallbacks;

  constructor(callbacks: StreamParserCallbacks) {
    this.cb = callbacks;
  }

  /** Feeds a new streamed text delta into the parser. */
  push(chunk: string): void {
    if (!chunk) return;
    this.buffer += chunk;
    this.drain(false);
  }

  /** Returns true if the stream ended mid-tag/mid-file (useful for auto-continuation). */
  isInsideOpenBlock(): boolean {
    return this.state.mode !== 'root';
  }

  /** Describes the currently open XML tag/file so continuation passes resume seamlessly. */
  getOpenBlockHint(): string {
    if (this.state.mode === 'file') {
      return `Currently inside open <file name="${this.state.file}"> tag (${this.state.buf.split('\n').length} lines written so far). Continue the code and close with </file>.`;
    }
    if (this.state.mode === 'fence') {
      return `Currently inside open fenced ${this.state.file} code block. Continue the code and close with \`\`\`.`;
    }
    if (this.state.mode === 'edit') {
      return `Currently inside open <edit file="${this.state.file}"> tag. Finish <search>/<replace> and close with </edit>.`;
    }
    if (this.state.mode !== 'root') {
      return `Currently inside open <${this.state.mode}> tag. Finish it and close with </${this.state.mode}>.`;
    }
    return '';
  }

  /** Extracts search/replace pair from an `<edit>` body using XML tags or conflict markers. */
  private emitParsedEdit(file: StudioToolFile, rawEdit: string): void {
    const searchMatch = rawEdit.match(EDIT_SEARCH_TAG_RE);
    const replaceMatch = rawEdit.match(EDIT_REPLACE_TAG_RE);
    if (searchMatch && replaceMatch) {
      this.cb.onEditComplete?.({
        file,
        search: stripAccidentalFences(searchMatch[1]).replace(/^\n/, '').replace(/\n$/, ''),
        replace: stripAccidentalFences(replaceMatch[1]).replace(/^\n/, '').replace(/\n$/, ''),
      });
      return;
    }
    const conflictMatch = rawEdit.match(EDIT_CONFLICT_MARKER_RE);
    if (conflictMatch) {
      this.cb.onEditComplete?.({
        file,
        search: conflictMatch[1].replace(/^\n/, '').replace(/\n$/, ''),
        replace: conflictMatch[2].replace(/^\n/, '').replace(/\n$/, ''),
      });
      return;
    }
    if (rawEdit.trim()) {
      this.cb.onEditMalformed?.(file, rawEdit);
    }
  }

  /** Flushes any remaining buffered text when the stream finishes. */
  finish(): void {
    this.drain(true);
    if (this.state.mode === 'file' || this.state.mode === 'fence') {
      const finalCode = stripAccidentalFences(this.state.buf);
      if (finalCode.trim()) {
        this.cb.onFileComplete?.(this.state.file, finalCode);
      }
    } else if (this.state.mode === 'edit' && this.state.buf.trim()) {
      this.emitParsedEdit(this.state.file, this.state.buf);
    } else if (this.state.mode === 'title' && this.state.buf.trim()) {
      this.cb.onTitle?.(this.state.buf.trim());
    } else if (this.state.mode === 'post_title' && this.state.buf.trim()) {
      this.cb.onPostTitle?.(this.state.buf.trim());
    } else if (this.state.mode === 'post_category' && this.state.buf.trim()) {
      this.cb.onPostCategory?.(this.state.buf.trim());
    } else if (this.state.mode === 'post_content' && this.state.buf.trim()) {
      this.cb.onPostContentComplete?.(stripAccidentalFences(this.state.buf));
    }
    this.state = { mode: 'root' };
    this.buffer = '';
  }

  private drain(isFinal: boolean): void {
    let guard = 0;
    while (this.buffer.length > 0 && guard++ < 800) {
      if (this.state.mode === 'root') {
        const xmlMatch = CODE_OPEN_XML_RE.exec(this.buffer);
        const fenceMatch = CODE_OPEN_FENCE_RE.exec(this.buffer);

        // Pick whichever token appears first in the buffer
        const pickFence =
          fenceMatch && (!xmlMatch || fenceMatch.index < xmlMatch.index);

        if (!xmlMatch && !fenceMatch) {
          // Hold back any incomplete `<...` tag OR ` ```... ` fence from the FIRST
          // `<` or FIRST backtick of the trailing run (never `lastIndexOf('`')`,
          // which would slice off the first two backticks of a split ```html token!).
          if (!isFinal) {
            const ltIdx = this.buffer.lastIndexOf('<');
            const backtickRunMatch = this.buffer.match(TRAILING_BACKTICK_RUN_RE);
            const btIdx =
              backtickRunMatch && typeof backtickRunMatch.index === 'number'
                ? backtickRunMatch.index
                : -1;
            const candidates = [ltIdx, btIdx].filter(
              (idx) => idx !== -1 && this.buffer.length - idx < 64
            );
            if (candidates.length > 0) {
              const holdIdx = Math.min(...candidates);
              const safe = this.buffer.slice(0, holdIdx);
              if (safe && !this.seenStructuredOutput) this.cb.onSummaryDelta?.(safe);
              this.buffer = this.buffer.slice(holdIdx);
              return;
            }
          }
          if (!this.seenStructuredOutput && this.buffer) {
            this.cb.onSummaryDelta?.(this.buffer);
          }
          this.buffer = '';
          return;
        }

        if (pickFence && fenceMatch) {
          const before = this.buffer.slice(0, fenceMatch.index);
          if (before.trim() && !this.seenStructuredOutput) {
            this.cb.onSummaryDelta?.(before);
          }
          this.seenStructuredOutput = true;
          const fileKey = normalizeStudioFileKey(fenceMatch[1]);
          this.buffer = this.buffer.slice(fenceMatch.index + fenceMatch[0].length);
          if (fileKey) {
            this.state = { mode: 'fence', file: fileKey, buf: '', lastEmitLen: 0 };
            this.cb.onFileStart?.(fileKey);
          }
          continue;
        }

        if (xmlMatch) {
          const tag = xmlMatch[1].toLowerCase();
          const fileAttr = normalizeStudioFileKey(xmlMatch[2]);
          const selfClosing = xmlMatch[3] === '/';
          const needsFileAttr = tag === 'file' || tag === 'edit' || tag === 'clear';
          const before = this.buffer.slice(0, xmlMatch.index);

          // If a <file>/<edit>/<clear> tag lacks a valid file key, never flip seenStructuredOutput
          // and drop subsequent content — skip only the unrecognized tag header safely.
          if (needsFileAttr && !fileAttr) {
            if (before && !this.seenStructuredOutput) {
              this.cb.onSummaryDelta?.(before);
            }
            this.buffer = this.buffer.slice(xmlMatch.index + xmlMatch[0].length);
            continue;
          }

          if (before.trim() && !this.seenStructuredOutput) {
            this.cb.onSummaryDelta?.(before);
          }
          this.seenStructuredOutput = true;
          this.buffer = this.buffer.slice(xmlMatch.index + xmlMatch[0].length);

          if (tag === 'clear' && fileAttr) {
            this.cb.onClearFile?.(fileAttr);
            if (!selfClosing) {
              const closeIdx = indexOfIgnoreCase(this.buffer, '</clear>');
              if (closeIdx !== -1) this.buffer = this.buffer.slice(closeIdx + 8);
            }
            continue;
          }
          if (tag === 'title') {
            this.state = { mode: 'title', buf: '' };
          } else if (tag === 'analysis') {
            this.state = { mode: 'analysis' };
          } else if (tag === 'plan') {
            this.state = { mode: 'plan' };
          } else if (tag === 'summary') {
            this.state = { mode: 'summary' };
          } else if (tag === 'post_title') {
            this.state = { mode: 'post_title', buf: '' };
          } else if (tag === 'post_category') {
            this.state = { mode: 'post_category', buf: '' };
          } else if (tag === 'post_content') {
            this.state = { mode: 'post_content', buf: '', lastEmitLen: 0 };
            this.cb.onPostContentStart?.();
          } else if (tag === 'file' && fileAttr) {
            this.state = { mode: 'file', file: fileAttr, buf: '', lastEmitLen: 0 };
            this.cb.onFileStart?.(fileAttr);
          } else if (tag === 'edit' && fileAttr) {
            this.state = { mode: 'edit', file: fileAttr, buf: '' };
          }
          continue;
        }
      }

      // Fenced code block closing (`\n``` ` or ` ``` `)
      if (this.state.mode === 'fence') {
        const closeFence = this.buffer.match(CODE_CLOSE_FENCE_RE);
        if (closeFence && typeof closeFence.index === 'number') {
          const inner = this.buffer.slice(0, closeFence.index);
          this.buffer = this.buffer.slice(closeFence.index + closeFence[0].length);
          const full = stripAccidentalFences(this.state.buf + inner);
          this.cb.onFileComplete?.(this.state.file, full);
          this.state = { mode: 'root' };
          continue;
        }
        const keepTail = isFinal ? 0 : 8;
        if (this.buffer.length <= keepTail) return;
        const safe = this.buffer.slice(0, this.buffer.length - keepTail);
        this.buffer = this.buffer.slice(this.buffer.length - keepTail);
        this.state.buf += safe;
        if (this.state.buf.length - this.state.lastEmitLen >= 160) {
          this.state.lastEmitLen = this.state.buf.length;
          this.cb.onFileProgress?.(this.state.file, this.state.buf.replace(/^\n/, ''));
        }
        continue;
      }

      const closeTag =
        this.state.mode === 'title'
          ? '</title>'
          : this.state.mode === 'analysis'
          ? '</analysis>'
          : this.state.mode === 'plan'
          ? '</plan>'
          : this.state.mode === 'summary'
          ? '</summary>'
          : this.state.mode === 'post_title'
          ? '</post_title>'
          : this.state.mode === 'post_category'
          ? '</post_category>'
          : this.state.mode === 'post_content'
          ? '</post_content>'
          : this.state.mode === 'file'
          ? '</file>'
          : '</edit>';

      const closeIdx = indexOfIgnoreCase(this.buffer, closeTag);
      if (closeIdx !== -1) {
        const inner = this.buffer.slice(0, closeIdx);
        this.buffer = this.buffer.slice(closeIdx + closeTag.length);

        if (this.state.mode === 'title') {
          const t = (this.state.buf + inner).trim();
          if (t) this.cb.onTitle?.(t);
        } else if (this.state.mode === 'analysis') {
          if (inner) this.cb.onAnalysisDelta?.(inner);
        } else if (this.state.mode === 'plan') {
          if (inner) this.cb.onPlanDelta?.(inner);
        } else if (this.state.mode === 'summary') {
          if (inner) this.cb.onSummaryDelta?.(inner);
        } else if (this.state.mode === 'post_title') {
          const pt = (this.state.buf + inner).trim();
          if (pt) this.cb.onPostTitle?.(pt);
        } else if (this.state.mode === 'post_category') {
          const pc = (this.state.buf + inner).trim();
          if (pc) this.cb.onPostCategory?.(pc);
        } else if (this.state.mode === 'post_content') {
          const fullPost = stripAccidentalFences(this.state.buf + inner);
          this.cb.onPostContentComplete?.(fullPost);
        } else if (this.state.mode === 'file') {
          const full = stripAccidentalFences(this.state.buf + inner);
          this.cb.onFileComplete?.(this.state.file, full);
        } else if (this.state.mode === 'edit') {
          const fullEdit = this.state.buf + inner;
          this.emitParsedEdit(this.state.file, fullEdit);
        }
        this.state = { mode: 'root' };
        continue;
      }

      const keepTail = isFinal ? 0 : closeTag.length;
      if (this.buffer.length <= keepTail) return;
      const safe = this.buffer.slice(0, this.buffer.length - keepTail);
      this.buffer = this.buffer.slice(this.buffer.length - keepTail);

      if (
        this.state.mode === 'title' ||
        this.state.mode === 'post_title' ||
        this.state.mode === 'post_category' ||
        this.state.mode === 'edit'
      ) {
        this.state.buf += safe;
      } else if (this.state.mode === 'analysis') {
        this.cb.onAnalysisDelta?.(safe);
      } else if (this.state.mode === 'plan') {
        this.cb.onPlanDelta?.(safe);
      } else if (this.state.mode === 'summary') {
        this.cb.onSummaryDelta?.(safe);
      } else if (this.state.mode === 'post_content') {
        this.state.buf += safe;
        if (this.state.buf.length - this.state.lastEmitLen >= 160) {
          this.state.lastEmitLen = this.state.buf.length;
          this.cb.onPostContentProgress?.(this.state.buf.replace(/^\n/, ''));
        }
      } else if (this.state.mode === 'file') {
        this.state.buf += safe;
        if (this.state.buf.length - this.state.lastEmitLen >= 160) {
          this.state.lastEmitLen = this.state.buf.length;
          this.cb.onFileProgress?.(this.state.file, this.state.buf.replace(/^\n/, ''));
        }
      }
    }
  }
}
