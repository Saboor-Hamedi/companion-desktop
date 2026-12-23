/**
 * @file src/utils/studioTools.ts
 * Deterministic 5-tool file engine (`read`, `update`, `insert`, `create`, `clear`)
 * for Companion Code Studio's AI agent. Enables surgical edits to user-imported
 * HTML, CSS, and JavaScript files without rewriting scripts from scratch.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type { StudioProjectFiles } from '../types/index.ts';
import {
  diagnoseStudioProject,
  type StudioDiagnostic,
} from './studioDiagnostics.ts';

export type StudioToolFile = keyof StudioProjectFiles;

export type StudioToolOperation =
  | {
      tool: 'read';
      file: StudioToolFile;
      startLine?: number;
      endLine?: number;
    }
  | {
      tool: 'update';
      file: StudioToolFile;
      target: string;
      replacement: string;
    }
  | {
      tool: 'insert';
      file: StudioToolFile;
      position: 'start' | 'end' | 'before' | 'after';
      anchor?: string;
      content: string;
    }
  | {
      tool: 'create';
      file: StudioToolFile;
      content: string;
    }
  | {
      tool: 'clear';
      file: StudioToolFile;
    };

export interface StudioToolExecutionLog {
  tool: StudioToolOperation['tool'];
  file: StudioToolFile;
  ok: boolean;
  detail: string;
}

const FILE_DISPLAY_NAME: Record<StudioToolFile, string> = {
  html: 'index.html',
  css: 'styles.css',
  js: 'script.js',
};

/** Normalizes any filename alias (`index.html`, `styles.css`, `script.js`, etc.) to a StudioToolFile key. */
export function normalizeStudioFileKey(raw: unknown): StudioToolFile | null {
  const s = String(raw || '').trim().toLowerCase();
  if (
    s === 'html' ||
    s === 'html5' ||
    s === 'htm' ||
    s === 'index.html' ||
    s.endsWith('.html') ||
    s.endsWith('.htm')
  ) {
    return 'html';
  }
  if (s === 'css' || s === 'styles.css' || s === 'style.css' || s.endsWith('.css')) return 'css';
  if (
    s === 'js' ||
    s === 'mjs' ||
    s === 'javascript' ||
    s === 'script.js' ||
    s === 'main.js' ||
    s.endsWith('.js') ||
    s.endsWith('.mjs')
  ) {
    return 'js';
  }
  return null;
}

/** Reads a 1-based line slice of a file with line numbers for agent inspection. */
export function readStudioFileLines(
  files: StudioProjectFiles,
  file: StudioToolFile,
  startLine = 1,
  endLine?: number
): string {
  const lines = files[file].split('\n');
  const start = Math.max(1, Math.floor(startLine));
  const end = Math.min(lines.length, endLine ? Math.floor(endLine) : lines.length);
  if (lines.length === 1 && lines[0] === '') return '(empty file)';
  return lines
    .slice(start - 1, end)
    .map((line, idx) => `${start + idx}: ${line}`)
    .join('\n');
}

/**
 * Finds a contiguous line range in `sourceLines` whose trimmed lines match
 * `targetLines` (ignoring leading/trailing whitespace differences per line).
 * Returns the 0-based [startIdx, endIdxExclusive] or null when no unique match exists.
 */
function findTrimmedLineBlock(
  sourceLines: string[],
  targetLines: string[]
): [number, number] | null {
  const cleanTarget = targetLines.map((l) => l.trim());
  while (cleanTarget.length > 0 && cleanTarget[0] === '') cleanTarget.shift();
  while (cleanTarget.length > 0 && cleanTarget[cleanTarget.length - 1] === '') cleanTarget.pop();
  if (cleanTarget.length === 0) return null;

  let found: [number, number] | null = null;
  for (let i = 0; i <= sourceLines.length - cleanTarget.length; i++) {
    let matched = true;
    for (let j = 0; j < cleanTarget.length; j++) {
      if (sourceLines[i + j].trim() !== cleanTarget[j]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      // If multiple identical blocks exist, reject ambiguous trimmed fallback
      if (found) return null;
      found = [i, i + cleanTarget.length];
    }
  }
  return found;
}

/** Strips accidental leading line numbers (`233: `, `233 | `, or `>>> 233 | `) if an LLM copied numbered lines into <search>. */
function stripAccidentalLineNumbers(text: string): string {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  if (nonEmpty.length === 0) return text;
  const lineNumRe = /^\s*(?:>>>)?\s*\d{1,5}\s*[:|]\s?/;
  if (!nonEmpty.every((l) => lineNumRe.test(l))) return text;
  return lines.map((l) => l.replace(lineNumRe, '')).join('\n');
}

/** Normalizes a line for resilient matching (collapses whitespace, normalizes quotes & optional trailing semicolons). */
function normalizeCodeLine(line: string): string {
  return line
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/['"`]/g, '"')
    .replace(/;\s*$/, '');
}

/**
 * Matches non-empty normalized target lines against non-empty source lines,
 * tolerating quote style, extra/missing blank lines, whitespace, and trailing semicolons.
 * Returns [startIdx, endIdxExclusive] ONLY when a unique match exists.
 */
function findNormalizedLineBlock(
  sourceLines: string[],
  targetLines: string[]
): [number, number] | null {
  const normTarget = targetLines.map(normalizeCodeLine).filter(Boolean);
  if (normTarget.length === 0) return null;

  const nonEmptySource: Array<{ idx: number; norm: string }> = [];
  for (let i = 0; i < sourceLines.length; i++) {
    const norm = normalizeCodeLine(sourceLines[i]);
    if (norm) nonEmptySource.push({ idx: i, norm });
  }
  if (nonEmptySource.length < normTarget.length) return null;

  let found: [number, number] | null = null;
  for (let i = 0; i <= nonEmptySource.length - normTarget.length; i++) {
    let ok = true;
    for (let j = 0; j < normTarget.length; j++) {
      if (nonEmptySource[i + j].norm !== normTarget[j]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      if (found) return null;
      found = [nonEmptySource[i].idx, nonEmptySource[i + normTarget.length - 1].idx + 1];
    }
  }
  return found;
}

function tokenizeForSimilarity(text: string): Set<string> {
  return new Set((text.toLowerCase().match(/[a-z0-9_#-]{2,}/g) || []).slice(0, 120));
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const tok of a) {
    if (b.has(tok)) shared += 1;
  }
  return shared / (a.size + b.size - shared);
}

/**
 * For multi-line searches (>= 3 non-empty lines), matches a unique span bounded
 * by exact normalized opening & closing anchor lines when inner token similarity >= 0.72.
 * Handles JS/CSS blocks ending in `}` by anchoring on the last 2 non-empty lines.
 */
function findAnchorBoundedBlock(
  sourceLines: string[],
  targetLines: string[]
): [number, number] | null {
  const normTarget = targetLines.map(normalizeCodeLine).filter(Boolean);
  if (normTarget.length < 3) return null;
  const firstAnchor = normTarget[0];
  if (firstAnchor.length < 6) return null;

  const lastAnchor = normTarget[normTarget.length - 1];
  const useTwoLineEnd = lastAnchor.length < 4 && normTarget.length >= 4;
  const prevEndAnchor = useTwoLineEnd ? normTarget[normTarget.length - 2] : '';
  if (!useTwoLineEnd && lastAnchor.length < 4) return null;

  const nonEmptySource: Array<{ idx: number; norm: string }> = [];
  for (let i = 0; i < sourceLines.length; i++) {
    const norm = normalizeCodeLine(sourceLines[i]);
    if (norm) nonEmptySource.push({ idx: i, norm });
  }

  const targetTokens = tokenizeForSimilarity(normTarget.join(' '));
  const maxSpan = normTarget.length + 6;
  const minSpan = Math.max(3, normTarget.length - 4);
  let found: [number, number] | null = null;

  for (let i = 0; i < nonEmptySource.length; i++) {
    if (nonEmptySource[i].norm !== firstAnchor) continue;
    const endCap = Math.min(nonEmptySource.length - 1, i + maxSpan);
    for (let j = i + minSpan - 1; j <= endCap; j++) {
      if (nonEmptySource[j].norm !== lastAnchor) continue;
      if (useTwoLineEnd && nonEmptySource[j - 1]?.norm !== prevEndAnchor) continue;
      const candidateText = nonEmptySource
        .slice(i, j + 1)
        .map((x) => x.norm)
        .join(' ');
      const sim = jaccardSimilarity(targetTokens, tokenizeForSimilarity(candidateText));
      if (sim >= 0.72) {
        if (found) return null;
        found = [nonEmptySource[i].idx, nonEmptySource[j].idx + 1];
        break;
      }
    }
  }
  return found;
}

/**
 * Finds the closest verbatim snippet in `source` for a failed `<search>` block
 * so the retry pass can copy exact lines from the real file.
 */
export function findClosestSnippetInFile(
  source: string,
  search: string,
  radius = 4
): { startLine: number; endLine: number; snippet: string } | null {
  const normSource = source.replace(/\r\n/g, '\n');
  const sourceLines = normSource.split('\n');
  if (sourceLines.length === 0 || !search.trim()) return null;

  const cleanSearch = stripAccidentalLineNumbers(search.replace(/\r\n/g, '\n'));
  const searchTokens = tokenizeForSimilarity(cleanSearch);
  if (searchTokens.size === 0) return null;

  const searchNonEmpty = cleanSearch.split('\n').map(normalizeCodeLine).filter(Boolean);
  const windowSize = Math.max(1, Math.min(sourceLines.length, searchNonEmpty.length + 2));

  let bestScore = 0;
  let bestStart = 0;
  for (let i = 0; i <= Math.max(0, sourceLines.length - 1); i++) {
    const slice = sourceLines.slice(i, i + windowSize).join('\n');
    const score = jaccardSimilarity(searchTokens, tokenizeForSimilarity(slice));
    if (score > bestScore) {
      bestScore = score;
      bestStart = i;
    }
  }
  if (bestScore < 0.15) return null;

  const startIdx = Math.max(0, bestStart - radius);
  const endIdx = Math.min(sourceLines.length, bestStart + windowSize + radius);
  return {
    startLine: startIdx + 1,
    endLine: endIdx,
    snippet: sourceLines.slice(startIdx, endIdx).join('\n'),
  };
}

/**
 * Performs a surgical replacement inside `source`.
 * Uses callback replacers (`() => replacement`) so `$&`, `$1`, or `$$` inside
 * JS/CSS/Markdown code is NEVER misinterpreted by `String.prototype.replace`.
 */
function applySurgicalUpdate(
  source: string,
  target: string,
  replacement: string
): { next: string; matched: boolean } {
  if (!target) return { next: source, matched: false };
  if (source.includes(target)) {
    return { next: source.replace(target, () => replacement), matched: true };
  }
  const normSource = source.replace(/\r\n/g, '\n');
  const normTarget = stripAccidentalLineNumbers(target.replace(/\r\n/g, '\n'));
  const normReplacement = stripAccidentalLineNumbers(replacement.replace(/\r\n/g, '\n'));
  if (normSource.includes(normTarget)) {
    return { next: normSource.replace(normTarget, () => normReplacement), matched: true };
  }
  const sourceLines = normSource.split('\n');
  const targetLines = normTarget.split('\n');
  const replacementLines = normReplacement.split('\n');

  const trimmedBlock = findTrimmedLineBlock(sourceLines, targetLines);
  if (trimmedBlock) {
    const [start, end] = trimmedBlock;
    return {
      next: [...sourceLines.slice(0, start), ...replacementLines, ...sourceLines.slice(end)].join('\n'),
      matched: true,
    };
  }

  const normalizedBlock = findNormalizedLineBlock(sourceLines, targetLines);
  if (normalizedBlock) {
    const [start, end] = normalizedBlock;
    return {
      next: [...sourceLines.slice(0, start), ...replacementLines, ...sourceLines.slice(end)].join('\n'),
      matched: true,
    };
  }

  const anchorBlock = findAnchorBoundedBlock(sourceLines, targetLines);
  if (anchorBlock) {
    const [start, end] = anchorBlock;
    return {
      next: [...sourceLines.slice(0, start), ...replacementLines, ...sourceLines.slice(end)].join('\n'),
      matched: true,
    };
  }

  return { next: source, matched: false };
}

/**
 * Performs a targeted insertion (`start`, `end`, `before` anchor, or `after` anchor)
 * while leaving all other lines in the file untouched.
 */
function applySurgicalInsert(
  source: string,
  position: 'start' | 'end' | 'before' | 'after',
  content: string,
  anchor?: string
): { next: string; ok: boolean; detail: string } {
  if (!content) return { next: source, ok: false, detail: 'Empty insert content.' };

  if (position === 'start') {
    const next = source.trim() ? `${content}\n${source}` : content;
    return { next, ok: true, detail: 'Inserted at start of file' };
  }
  if (position === 'end') {
    const next = source.trim() ? `${source}\n${content}` : content;
    return { next, ok: true, detail: 'Appended to end of file' };
  }

  const normSource = source.replace(/\r\n/g, '\n');
  const normAnchor = stripAccidentalLineNumbers((anchor || '').replace(/\r\n/g, '\n'));
  if (!normAnchor) {
    return { next: source, ok: false, detail: `Missing anchor for "${position}" insert.` };
  }
  const idx = normSource.indexOf(normAnchor);
  if (idx === -1) {
    const sourceLines = normSource.split('\n');
    const anchorLines = normAnchor.split('\n');
    const block =
      findTrimmedLineBlock(sourceLines, anchorLines) ||
      findNormalizedLineBlock(sourceLines, anchorLines);
    if (!block) {
      return { next: source, ok: false, detail: `Anchor not found for "${position}" insert.` };
    }
    const [start, end] = block;
    const insertLines = content.replace(/\r\n/g, '\n').split('\n');
    const nextLines =
      position === 'before'
        ? [...sourceLines.slice(0, start), ...insertLines, ...sourceLines.slice(start)]
        : [...sourceLines.slice(0, end), ...insertLines, ...sourceLines.slice(end)];
    return {
      next: nextLines.join('\n'),
      ok: true,
      detail: position === 'before' ? 'Inserted before anchor' : 'Inserted after anchor',
    };
  }

  if (position === 'before') {
    const next = `${normSource.slice(0, idx)}${content}\n${normSource.slice(idx)}`;
    return { next, ok: true, detail: 'Inserted before anchor' };
  }
  const afterIdx = idx + normAnchor.length;
  const next = `${normSource.slice(0, afterIdx)}\n${content}${normSource.slice(afterIdx)}`;
  return { next, ok: true, detail: 'Inserted after anchor' };
}

/**
 * Parses and validates raw tool operation objects returned by the AI model.
 */
export function normalizeStudioOperations(rawOps: unknown): StudioToolOperation[] {
  if (!Array.isArray(rawOps)) return [];
  const valid: StudioToolOperation[] = [];
  for (const item of rawOps) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const tool = String(obj.tool || '').trim().toLowerCase();
    const file = normalizeStudioFileKey(obj.file);
    if (!file) continue;

    if (tool === 'read') {
      valid.push({
        tool: 'read',
        file,
        startLine: typeof obj.startLine === 'number' ? obj.startLine : undefined,
        endLine: typeof obj.endLine === 'number' ? obj.endLine : undefined,
      });
    } else if (
      tool === 'update' &&
      typeof obj.target === 'string' &&
      typeof obj.replacement === 'string'
    ) {
      valid.push({
        tool: 'update',
        file,
        target: obj.target,
        replacement: obj.replacement,
      });
    } else if (tool === 'insert' && typeof obj.content === 'string') {
      const pos = String(obj.position || 'end').toLowerCase();
      const position: 'start' | 'end' | 'before' | 'after' =
        pos === 'start' || pos === 'before' || pos === 'after' ? pos : 'end';
      valid.push({
        tool: 'insert',
        file,
        position,
        anchor: typeof obj.anchor === 'string' ? obj.anchor : undefined,
        content: obj.content,
      });
    } else if (tool === 'create' && typeof obj.content === 'string') {
      valid.push({ tool: 'create', file, content: obj.content });
    } else if (tool === 'clear') {
      valid.push({ tool: 'clear', file });
    }
  }
  return valid;
}

/**
 * Applies a sequence of Code Studio tool operations to `currentFiles` without
 * mutating the input object, returning the updated files and a tool execution log.
 */
export function applyStudioToolCalls(
  currentFiles: StudioProjectFiles,
  operations: StudioToolOperation[]
): {
  files: StudioProjectFiles;
  toolLog: StudioToolExecutionLog[];
  appliedCount: number;
} {
  const next: StudioProjectFiles = {
    html: currentFiles.html || '',
    css: currentFiles.css || '',
    js: currentFiles.js || '',
  };
  const toolLog: StudioToolExecutionLog[] = [];
  let appliedCount = 0;

  for (const op of operations) {
    const label = FILE_DISPLAY_NAME[op.file];
    if (op.tool === 'read') {
      const lineCount = next[op.file] ? next[op.file].split('\n').length : 0;
      toolLog.push({
        tool: 'read',
        file: op.file,
        ok: true,
        detail: `read ${label} (${lineCount} lines)`,
      });
    } else if (op.tool === 'create') {
      next[op.file] = op.content.trim();
      appliedCount += 1;
      toolLog.push({
        tool: 'create',
        file: op.file,
        ok: true,
        detail: `create ${label}`,
      });
    } else if (op.tool === 'clear') {
      next[op.file] = '';
      appliedCount += 1;
      toolLog.push({
        tool: 'clear',
        file: op.file,
        ok: true,
        detail: `clear ${label}`,
      });
    } else if (op.tool === 'update') {
      const res = applySurgicalUpdate(next[op.file], op.target, op.replacement);
      if (res.matched) {
        next[op.file] = res.next;
        appliedCount += 1;
        toolLog.push({
          tool: 'update',
          file: op.file,
          ok: true,
          detail: `update ${label}`,
        });
      } else {
        toolLog.push({
          tool: 'update',
          file: op.file,
          ok: false,
          detail: `update ${label} (target not found)`,
        });
      }
    } else if (op.tool === 'insert') {
      const res = applySurgicalInsert(next[op.file], op.position, op.content, op.anchor);
      if (res.ok) {
        next[op.file] = res.next;
        appliedCount += 1;
      }
      toolLog.push({
        tool: 'insert',
        file: op.file,
        ok: res.ok,
        detail: `insert ${label} (${op.position})`,
      });
    }
  }

  return { files: next, toolLog, appliedCount };
}

export interface StudioValidationReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
  diagnostics?: StudioDiagnostic[];
}

/**
 * Validates a 3-file Code Studio project statically before returning it to the
 * user: checks JS syntax (with line numbers), cross-file DOM ID references,
 * CSS brace balance, and game-engine/sandbox pitfalls.
 */
export function validateStudioProject(files: StudioProjectFiles): StudioValidationReport {
  return diagnoseStudioProject(files);
}

/**
 * Builds a concise structural symbol map of all 3 default workspace files
 * (`index.html`, `styles.css`, `script.js`) so the AI agent immediately knows
 * existing DOM IDs, CSS variables, and JS functions before editing.
 */
export function summarizeStudioArchitecture(files: StudioProjectFiles): string {
  const html = files.html.trim();
  const css = files.css.trim();
  const js = files.js.trim();

  const htmlIds = Array.from(
    new Set(Array.from(html.matchAll(/\bid\s*=\s*["']([A-Za-z0-9_-]+)["']/gi), (m) => `#${m[1]}`))
  ).slice(0, 20);
  const hasCanvas = /<canvas[\s>]/i.test(html);

  const cssVars = Array.from(
    new Set(Array.from(css.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g), (m) => m[1]))
  ).slice(0, 14);

  const jsSymbols = Array.from(
    new Set([
      ...Array.from(js.matchAll(/\bfunction\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g), (m) => `${m[1]}()`),
      ...Array.from(js.matchAll(/\bclass\s+([A-Za-z_$][A-Za-z0-9_$]*)/g), (m) => `class ${m[1]}`),
    ])
  ).slice(0, 20);

  const htmlLine = html
    ? `- index.html ("html"): ${html.split('\n').length} lines${hasCanvas ? ', contains <canvas>' : ''}${htmlIds.length ? `, IDs: ${htmlIds.join(', ')}` : ''}`
    : '- index.html ("html"): empty';
  const cssLine = css
    ? `- styles.css ("css"): ${css.split('\n').length} lines${cssVars.length ? `, vars: ${cssVars.join(', ')}` : ''}`
    : '- styles.css ("css"): empty';
  const jsLine = js
    ? `- script.js ("js"): ${js.split('\n').length} lines${jsSymbols.length ? `, symbols: ${jsSymbols.join(', ')}` : ''}`
    : '- script.js ("js"): empty';

  return [htmlLine, cssLine, jsLine].join('\n');
}

/**
 * Searches across one or all 3 Code Studio files for a case-insensitive substring
 * and returns matching 1-based line numbers and trimmed snippets.
 */
export function searchStudioCode(
  files: StudioProjectFiles,
  query: string,
  file?: StudioToolFile
): Array<{ file: string; line: number; text: string }> {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const targets: StudioToolFile[] = file ? [file] : ['html', 'css', 'js'];
  const hits: Array<{ file: string; line: number; text: string }> = [];

  for (const key of targets) {
    const lines = (files[key] || '').split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(needle)) {
        hits.push({ file: FILE_DISPLAY_NAME[key], line: i + 1, text: lines[i].trim().slice(0, 140) });
        if (hits.length >= 30) return hits;
      }
    }
  }
  return hits;
}
