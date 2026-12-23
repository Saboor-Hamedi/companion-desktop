/**
 * @file src/utils/studioDiagnostics.ts
 * Pure client + server static diagnostic engine for Companion Code Studio.
 * Pinpoints exact file, line, column, source snippet, and fix hints for JS
 * syntax errors, cross-file DOM ID mismatches, CSS brace issues, and common
 * HTML5 game-engine pitfalls.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type { StudioProjectFiles } from '../types/index.ts';

export type DiagnosticFile = keyof StudioProjectFiles;
export type DiagnosticSeverity = 'error' | 'warning';

export interface StudioDiagnostic {
  id: string;
  file: DiagnosticFile;
  line: number;
  column?: number;
  severity: DiagnosticSeverity;
  code: string;
  message: string;
  sourceLine?: string;
  suggestion?: string;
}

export interface StudioRuntimeError {
  message: string;
  file?: DiagnosticFile;
  line?: number;
  column?: number;
  stack?: string;
  sourceLine?: string;
  kind?: 'runtime' | 'syntax' | 'rejection' | 'resource' | 'engine-crash';
}

export interface StudioDiagnosticReport {
  ok: boolean;
  diagnostics: StudioDiagnostic[];
  errors: string[];
  warnings: string[];
}

const FILE_LABEL: Record<DiagnosticFile, string> = {
  html: 'index.html',
  css: 'styles.css',
  js: 'script.js',
};

/** Returns 1-based line and column for a 0-based character offset in `text`. */
function offsetToLineCol(text: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lastNewline = -1;
  const clamped = Math.max(0, Math.min(offset, text.length));
  for (let i = 0; i < clamped; i++) {
    if (text.charCodeAt(i) === 10) {
      line += 1;
      lastNewline = i;
    }
  }
  return { line, column: clamped - lastNewline };
}

/** Returns the 1-based source line string safely. */
export function getSourceLine(text: string, line: number): string {
  if (!text || line < 1) return '';
  const lines = text.split('\n');
  return (lines[line - 1] ?? '').trimEnd();
}

/**
 * Extracts a numbered ±radius code snippet around `targetLine` (1-based)
 * with a `>>>` marker on the failing line for high-accuracy agent debugging.
 */
export function extractNumberedLineContext(
  text: string,
  targetLine: number,
  radius = 10
): string {
  if (!text) return '';
  const lines = text.split('\n');
  const clamped = Math.max(1, Math.min(targetLine, lines.length));
  const start = Math.max(1, clamped - radius);
  const end = Math.min(lines.length, clamped + radius);
  const out: string[] = [];
  for (let ln = start; ln <= end; ln++) {
    const marker = ln === clamped ? '>>>' : '   ';
    out.push(`${marker} ${String(ln).padStart(4, ' ')} | ${lines[ln - 1]}`);
  }
  return out.join('\n');
}

/**
 * Lightweight JS lexical scanner that finds the exact line/column of unclosed
 * braces/parens/brackets, unexpected closing tokens, or unterminated strings.
 */
function findJsStructuralErrorLocation(js: string): { line: number; column: number } | null {
  const stack: Array<{ ch: string; line: number; col: number }> = [];
  const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  const closers: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  let line = 1;
  let col = 0;
  let i = 0;

  while (i < js.length) {
    const ch = js[i];
    const next = js[i + 1];

    if (ch === '\n') {
      line += 1;
      col = 0;
      i += 1;
      continue;
    }
    col += 1;

    // Single-line comment
    if (ch === '/' && next === '/') {
      while (i < js.length && js[i] !== '\n') i += 1;
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      const startLine = line;
      const startCol = col;
      i += 2;
      col += 1;
      let closed = false;
      while (i < js.length) {
        if (js[i] === '\n') {
          line += 1;
          col = 0;
        } else {
          col += 1;
        }
        if (js[i] === '*' && js[i + 1] === '/') {
          i += 2;
          col += 1;
          closed = true;
          break;
        }
        i += 1;
      }
      if (!closed) return { line: startLine, column: startCol };
      continue;
    }
    // Quoted strings (single / double)
    if (ch === "'" || ch === '"') {
      const quote = ch;
      const startLine = line;
      const startCol = col;
      i += 1;
      let closed = false;
      while (i < js.length) {
        const c = js[i];
        if (c === '\\') {
          i += 2;
          col += 2;
          continue;
        }
        if (c === '\n') {
          return { line: startLine, column: startCol };
        }
        col += 1;
        i += 1;
        if (c === quote) {
          closed = true;
          break;
        }
      }
      if (!closed) return { line: startLine, column: startCol };
      continue;
    }
    // Template literal (simple scan; handles escaped backticks)
    if (ch === '`') {
      const startLine = line;
      const startCol = col;
      i += 1;
      let closed = false;
      while (i < js.length) {
        const c = js[i];
        if (c === '\\') {
          i += 2;
          col += 2;
          continue;
        }
        if (c === '\n') {
          line += 1;
          col = 0;
        } else {
          col += 1;
        }
        i += 1;
        if (c === '`') {
          closed = true;
          break;
        }
      }
      if (!closed) return { line: startLine, column: startCol };
      continue;
    }

    if (pairs[ch]) {
      stack.push({ ch, line, col });
    } else if (closers[ch]) {
      const top = stack[stack.length - 1];
      if (!top || top.ch !== closers[ch]) {
        return { line, column: col };
      }
      stack.pop();
    }
    i += 1;
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    return { line: unclosed.line, column: unclosed.col };
  }
  return null;
}

/** Extracts a 1-based line/column from a `new Function(js)` SyntaxError when available. */
function parseSyntaxErrorLocation(err: unknown, js: string): { line: number; column?: number } {
  if (err && typeof err === 'object') {
    const anyErr = err as { lineNumber?: number; columnNumber?: number; stack?: string };
    if (typeof anyErr.lineNumber === 'number' && anyErr.lineNumber > 0) {
      // `new Function` wraps body with 2 lines (`function anonymous(\n) {\n`)
      const adjusted = Math.max(1, anyErr.lineNumber - 2);
      return { line: adjusted, column: anyErr.columnNumber };
    }
    if (typeof anyErr.stack === 'string') {
      const m = anyErr.stack.match(/<anonymous>:(\d+):(\d+)/);
      if (m) {
        const rawLine = Number(m[1]);
        const col = Number(m[2]);
        if (Number.isFinite(rawLine) && rawLine > 0) {
          return { line: Math.max(1, rawLine - 2), column: Number.isFinite(col) ? col : undefined };
        }
      }
    }
  }
  const structural = findJsStructuralErrorLocation(js);
  if (structural) return structural;
  return { line: 1 };
}

/** Finds exact line/column of unbalanced CSS curly braces. */
function findCssBraceError(css: string): { line: number; column: number; message: string } | null {
  const stack: Array<{ line: number; col: number }> = [];
  let line = 1;
  let col = 0;
  let i = 0;

  while (i < css.length) {
    const ch = css[i];
    const next = css[i + 1];
    if (ch === '\n') {
      line += 1;
      col = 0;
      i += 1;
      continue;
    }
    col += 1;
    if (ch === '/' && next === '*') {
      i += 2;
      col += 1;
      while (i < css.length && !(css[i] === '*' && css[i + 1] === '/')) {
        if (css[i] === '\n') {
          line += 1;
          col = 0;
        } else {
          col += 1;
        }
        i += 1;
      }
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      while (i < css.length && css[i] !== quote) {
        if (css[i] === '\\') i += 2;
        else {
          if (css[i] === '\n') {
            line += 1;
            col = 0;
          }
          i += 1;
        }
      }
      i += 1;
      continue;
    }
    if (ch === '{') {
      stack.push({ line, col });
    } else if (ch === '}') {
      if (stack.length === 0) {
        return { line, column: col, message: 'styles.css has an unexpected closing brace `}`.' };
      }
      stack.pop();
    }
    i += 1;
  }

  if (stack.length > 0) {
    const open = stack[stack.length - 1];
    return {
      line: open.line,
      column: open.col,
      message: `styles.css has an unclosed curly brace \`{\` opened at line ${open.line}.`,
    };
  }
  return null;
}

/**
 * Runs a full static diagnostic pass over `index.html`, `styles.css`, and `script.js`.
 * Safe to invoke synchronously on every edit (debounced) in the browser AND on the server.
 */
export function diagnoseStudioProject(
  files: StudioProjectFiles,
  options?: {
    /** Optional server-side accurate JS syntax checker (e.g. Node `vm.Script`). */
    checkJsSyntax?: (js: string) => { message: string; line: number; column?: number } | null;
  }
): StudioDiagnosticReport {
  const diagnostics: StudioDiagnostic[] = [];
  const html = files.html || '';
  const css = files.css || '';
  const js = files.js || '';
  let seq = 1;

  const pushDiag = (d: Omit<StudioDiagnostic, 'id' | 'sourceLine'>) => {
    const src = d.file === 'html' ? html : d.file === 'css' ? css : js;
    diagnostics.push({
      ...d,
      id: `diag-${seq++}`,
      sourceLine: getSourceLine(src, d.line),
    });
  };

  // 1) JavaScript syntax validation with exact line/column detection
  if (js.trim()) {
    let syntaxErr: { message: string; line: number; column?: number } | null = null;
    if (options?.checkJsSyntax) {
      syntaxErr = options.checkJsSyntax(js);
    } else {
      try {
        // eslint-disable-next-line no-new-func
        new Function(js);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'JavaScript syntax error';
        const loc = parseSyntaxErrorLocation(err, js);
        syntaxErr = { message: msg, line: loc.line, column: loc.column };
      }
    }
    if (syntaxErr) {
      pushDiag({
        file: 'js',
        line: syntaxErr.line,
        column: syntaxErr.column,
        severity: 'error',
        code: 'JS_SYNTAX',
        message: `script.js syntax error (line ${syntaxErr.line}): ${syntaxErr.message}`,
        suggestion: 'Inspect braces, parentheses, quotes, and statements near this line.',
      });
    }
  }

  // 2) HTML IDs & duplicate ID check with exact line numbers
  const htmlIdMap = new Map<string, number>();
  const dupIdsReported = new Set<string>();
  const htmlIdRe = /\bid\s*=\s*["']([A-Za-z0-9_-]+)["']/gi;
  let idMatch: RegExpExecArray | null;
  while ((idMatch = htmlIdRe.exec(html)) !== null) {
    const id = idMatch[1];
    const loc = offsetToLineCol(html, idMatch.index);
    if (htmlIdMap.has(id)) {
      if (!dupIdsReported.has(id)) {
        dupIdsReported.add(id);
        pushDiag({
          file: 'html',
          line: loc.line,
          column: loc.column,
          severity: 'error',
          code: 'HTML_DUPLICATE_ID',
          message: `Duplicate HTML id="#${id}" in index.html (first declared on line ${htmlIdMap.get(id)}).`,
          suggestion: `Make every id attribute unique so document.getElementById("${id}") resolves predictably.`,
        });
      }
    } else {
      htmlIdMap.set(id, loc.line);
    }
  }

  // 3) Cross-file DOM ID lookup checks with exact JS line numbers (comment-safe & null-guard aware)
  if (js.trim()) {
    // Strip // and /* */ comments while preserving exact newlines & character offsets
    const jsNoComments = js.replace(
      /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g,
      (token) =>
        token.startsWith('//') || token.startsWith('/*')
          ? token.replace(/[^\n]/g, ' ')
          : token
    );

    const idCallRe =
      /(?:getElementById\(\s*['"]([A-Za-z0-9_-]+)['"]\s*\)|querySelector\(\s*['"]#([A-Za-z0-9_-]+)['"]\s*\)|(?:CompanionKit\.(?:deck|worksheet|scene)|CompanionMascots)\.mount\(\s*['"]([A-Za-z0-9_-]+)['"]|CompanionKit\.game\.setupCanvas\(\s*['"]([A-Za-z0-9_-]+)['"])/g;
    const missingReported = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = idCallRe.exec(jsNoComments)) !== null) {
      const id = match[1] || match[2] || match[3] || match[4];
      if (!id || missingReported.has(id)) continue;
      const isKitMount = Boolean(match[3] || match[4]);
      // Skip explicitly optional-chained lookups like `document.getElementById('x')?.textContent`
      const afterMatch = jsNoComments.slice(match.index + match[0].length, match.index + match[0].length + 4);
      if (!isKitMount && afterMatch.trimStart().startsWith('?.')) continue;
      // Skip explicit `if (document.getElementById('x'))` presence checks
      const beforeMatch = jsNoComments.slice(Math.max(0, match.index - 24), match.index);
      if (!isKitMount && /\bif\s*\(\s*!?\s*(?:document\.)?$/.test(beforeMatch)) continue;

      const inHtml = htmlIdMap.has(id);
      const createdInJs =
        new RegExp(`\\.id\\s*=\\s*["'\`]${id}["'\`]`).test(jsNoComments) ||
        new RegExp(`id\\s*=\\s*["']${id}["']`).test(jsNoComments);
      if (!inHtml && !createdInJs) {
        missingReported.add(id);
        const loc = offsetToLineCol(js, match.index);
        pushDiag({
          file: 'js',
          line: loc.line,
          column: loc.column,
          severity: 'error',
          code: 'DOM_MISSING_ID',
          message: !html.trim()
            ? `index.html is empty, but script.js queries #${id} at line ${loc.line}.`
            : `DOM ID mismatch: script.js queries #${id} (line ${loc.line}), which is missing from index.html.`,
          suggestion: `Add id="${id}" to index.html or update the selector in script.js.`,
        });
      }
    }

    // 4) Game-engine specific checks: getContext('2d'|'webgl') without a canvas
    const getCtxRe = /\.getContext\(\s*['"](2d|webgl|webgl2)['"]\s*\)/g;
    const ctxMatch = getCtxRe.exec(js);
    if (ctxMatch) {
      const hasCanvasInHtml = /<canvas[\s>]/i.test(html);
      const createsCanvasInJs = /createElement\(\s*['"]canvas['"]\s*\)/i.test(js);
      if (!hasCanvasInHtml && !createsCanvasInJs) {
        const loc = offsetToLineCol(js, ctxMatch.index);
        pushDiag({
          file: 'js',
          line: loc.line,
          column: loc.column,
          severity: 'error',
          code: 'ENGINE_NO_CANVAS',
          message: `script.js calls .getContext('${ctxMatch[1]}') at line ${loc.line}, but no <canvas> exists in index.html or script.js.`,
          suggestion: 'Add a <canvas id="game"></canvas> element to index.html.',
        });
      }
    }

    // 5) Sandbox-breaking API warnings (`alert`, `confirm`, `prompt`, `document.write`)
    const docWriteMatch = /\bdocument\.write\s*\(/.exec(jsNoComments);
    if (docWriteMatch) {
      const loc = offsetToLineCol(js, docWriteMatch.index);
      pushDiag({
        file: 'js',
        line: loc.line,
        column: loc.column,
        severity: 'warning',
        code: 'SANDBOX_DOC_WRITE',
        message: `document.write() at line ${loc.line} wipes the preview runtime and breaks game loops.`,
        suggestion: 'Use DOM methods (textContent, createElement, appendChild) instead.',
      });
    }
    const dialogMatch = /(?:^|[^\w$.])(?:window\.)?(alert|confirm|prompt)\s*\(/.exec(jsNoComments);
    if (dialogMatch) {
      const loc = offsetToLineCol(js, dialogMatch.index);
      pushDiag({
        file: 'js',
        line: loc.line,
        column: loc.column,
        severity: 'warning',
        code: 'SANDBOX_BLOCKING_DIALOG',
        message: `${dialogMatch[1]}() at line ${loc.line} is blocked or freezes gameplay inside sandboxed previews.`,
        suggestion: 'Use CompanionKit.ui.showModal(...) or CompanionKit.ui.toast(...) instead.',
      });
    }

    // 5b) Empty slide deck check
    const emptyDeckMatch = /CompanionKit\.deck\.mount\s*\([\s\S]{0,400}\bslides\s*:\s*\[\s*\]/.exec(
      jsNoComments
    );
    if (emptyDeckMatch) {
      const loc = offsetToLineCol(js, emptyDeckMatch.index);
      pushDiag({
        file: 'js',
        line: loc.line,
        column: loc.column,
        severity: 'error',
        code: 'DECK_EMPTY_SLIDES',
        message: `CompanionKit.deck.mount() at line ${loc.line} has an empty slides array.`,
        suggestion: 'Add at least 1 slide object inside the slides array.',
      });
    }

    // 5c) Validate explicit CompanionKit.scene IDs against the 12 built-in environments
    const VALID_SCENE_IDS = new Set([
      'meadow-clouds', 'highway-rush', 'volcano-embers', 'deep-space',
      'ocean-waves', 'desert-caravan', 'lantern-twilight', 'snowfall-pine',
      'forest-fireflies', 'rainy-city', 'science-grid', 'tabletop-felt',
    ]);
    const sceneCallRe =
      /CompanionKit\.scene\.(?:draw\(\s*[^,]+,\s*[^,]+,\s*[^,]+,\s*['"]([A-Za-z0-9_-]+)['"]|mount\(\s*[^,]+,\s*['"]([A-Za-z0-9_-]+)['"])/g;
    let sceneMatch: RegExpExecArray | null;
    while ((sceneMatch = sceneCallRe.exec(jsNoComments)) !== null) {
      const sid = (sceneMatch[1] || sceneMatch[2] || '').toLowerCase();
      if (sid && !VALID_SCENE_IDS.has(sid)) {
        const loc = offsetToLineCol(js, sceneMatch.index);
        pushDiag({
          file: 'js',
          line: loc.line,
          column: loc.column,
          severity: 'warning',
          code: 'UNKNOWN_SCENE_ID',
          message: `Unknown CompanionKit.scene id "${sid}" at line ${loc.line}.`,
          suggestion: 'Use one of: meadow-clouds, highway-rush, volcano-embers, deep-space, ocean-waves, desert-caravan, lantern-twilight, snowfall-pine, forest-fireflies, rainy-city, science-grid, tabletop-felt.',
        });
        break;
      }
    }
  }

  // 6) CSS brace balance with exact line number
  if (css.trim()) {
    const cssErr = findCssBraceError(css);
    if (cssErr) {
      pushDiag({
        file: 'css',
        line: cssErr.line,
        column: cssErr.column,
        severity: 'error',
        code: 'CSS_UNBALANCED_BRACES',
        message: cssErr.message,
        suggestion: 'Match every opening `{` with a closing `}` in styles.css.',
      });
    }
  }

  // 7) External CDN / redundant tag warnings
  const cdnMatch = /<script[^>]+src\s*=\s*["']https?:\/\/[^"']+["']/i.exec(html);
  if (cdnMatch) {
    const loc = offsetToLineCol(html, cdnMatch.index);
    pushDiag({
      file: 'html',
      line: loc.line,
      column: loc.column,
      severity: 'warning',
      code: 'HTML_EXTERNAL_CDN',
      message: 'index.html loads an external <script src="https://..."> CDN which may fail offline or inside sandboxes.',
      suggestion: 'Inline vanilla ES6+ game logic in script.js for 100% offline reliability.',
    });
  }
  const redundantTagMatch =
    /<(?:script[^>]+src|link[^>]+href)\s*=\s*["'](?:\.\/)?(?:script\.js|styles?\.css)["']/i.exec(
      html
    );
  if (redundantTagMatch) {
    const loc = offsetToLineCol(html, redundantTagMatch.index);
    pushDiag({
      file: 'html',
      line: loc.line,
      column: loc.column,
      severity: 'warning',
      code: 'HTML_REDUNDANT_BUNDLE_TAG',
      message:
        'index.html references script.js or styles.css via external tag; Code Studio injects them automatically.',
      suggestion: 'Remove the redundant <link> or <script src> tag from index.html.',
    });
  }

  const errors = diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);
  const warnings = diagnostics.filter((d) => d.severity === 'warning').map((d) => d.message);
  return {
    ok: errors.length === 0,
    diagnostics,
    errors,
    warnings,
  };
}

/** Formats diagnostics and runtime errors with numbered source excerpts for the AI Code Agent. */
export function buildAgentErrorReport(
  files: StudioProjectFiles,
  runtimeErrors: StudioRuntimeError[],
  diagnostics: StudioDiagnostic[]
): string {
  const sections: string[] = [];
  const focusPoints: Array<{ file: DiagnosticFile; line: number; reason: string }> = [];

  if (runtimeErrors.length > 0) {
    const lines = runtimeErrors.slice(-8).map((err, i) => {
      const loc =
        err.file && err.line
          ? ` [${FILE_LABEL[err.file]}:${err.line}${err.column ? `:${err.column}` : ''}]`
          : '';
      if (err.file && err.line) {
        focusPoints.push({ file: err.file, line: err.line, reason: err.message });
      }
      const stackPart = err.stack ? `\n   Stack:\n   ${err.stack.split('\n').slice(0, 6).join('\n   ')}` : '';
      const srcPart = err.sourceLine ? `\n   Source: ${err.sourceLine}` : '';
      return `${i + 1}. (${err.kind || 'runtime'})${loc} ${err.message}${srcPart}${stackPart}`;
    });
    sections.push(`[RUNTIME TERMINAL ERRORS]\n${lines.join('\n')}`);
  }

  const errorDiags = diagnostics.filter((d) => d.severity === 'error');
  if (errorDiags.length > 0) {
    const lines = errorDiags.slice(0, 10).map((d, i) => {
      focusPoints.push({ file: d.file, line: d.line, reason: d.message });
      return `${i + 1}. [${FILE_LABEL[d.file]}:${d.line}${d.column ? `:${d.column}` : ''}] (${d.code}) ${d.message}${
        d.suggestion ? ` — Hint: ${d.suggestion}` : ''
      }`;
    });
    sections.push(`[STATIC COMPILER DIAGNOSTICS]\n${lines.join('\n')}`);
  }

  // Deduplicate focus code excerpts around exact failing lines
  const seenExcerpts = new Set<string>();
  const excerptBlocks: string[] = [];
  for (const fp of focusPoints) {
    const bucket = `${fp.file}:${Math.floor(fp.line / 12)}`;
    if (seenExcerpts.has(bucket)) continue;
    seenExcerpts.add(bucket);
    const content = files[fp.file];
    if (!content?.trim()) continue;
    const snippet = extractNumberedLineContext(content, fp.line, 10);
    excerptBlocks.push(`--- ${FILE_LABEL[fp.file]} around line ${fp.line} ---\n${snippet}`);
    if (excerptBlocks.length >= 4) break;
  }

  if (excerptBlocks.length > 0) {
    sections.push(`[FAILING LINE CONTEXT (>>> marks error line)]\n${excerptBlocks.join('\n\n')}`);
  }

  return sections.join('\n\n');
}
