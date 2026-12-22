/**
 * @file server/services/editContextHelper.ts
 * Element-aware & prompt-aware source locator for Companion Code Studio's AI Agent.
 * Maps a clicked preview element (Canvas Edit Mode) or quoted phrases/identifiers
 * in the user's prompt directly to exact verbatim lines across `index.html`,
 * `styles.css`, and `script.js` so edits land accurately on the first attempt.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type { SelectedPreviewElement, StudioProjectFiles } from '../../src/types/index.ts';
import type { StudioToolFile } from '../../src/utils/studioTools.ts';

const FILE_NAME: Record<StudioToolFile, string> = {
  html: 'index.html',
  css: 'styles.css',
  js: 'script.js',
};

const STOP_WORDS = new Set([
  'the', 'this', 'that', 'with', 'from', 'into', 'make', 'change', 'update', 'edit',
  'fix', 'please', 'could', 'would', 'should', 'want', 'need', 'just', 'more', 'less',
  'very', 'some', 'when', 'where', 'what', 'which', 'about', 'there', 'their', 'they',
  'them', 'then', 'than', 'also', 'have', 'does', 'cant', 'cannot', 'dont', 'doesnt',
  'code', 'file', 'page', 'game', 'part', 'area', 'thing', 'item', 'look', 'looks',
  'like', 'better', 'nice', 'good', 'work', 'working', 'broken', 'here', 'only',
]);

/** Validates and trims an incoming `selectedElement` payload from the browser. */
export function sanitizeSelectedElement(raw: unknown): SelectedPreviewElement | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const tag = String(obj.tag || '').trim().toLowerCase().slice(0, 32);
  const selector = String(obj.selector || '').trim().slice(0, 220);
  if (!tag || !selector) return undefined;

  const classes = Array.isArray(obj.classes)
    ? obj.classes
        .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
        .map((c) => c.trim().slice(0, 64))
        .slice(0, 8)
    : undefined;

  let styles: Record<string, string> | undefined;
  if (obj.styles && typeof obj.styles === 'object') {
    const entries = Object.entries(obj.styles as Record<string, unknown>)
      .filter(([, v]) => typeof v === 'string' && v.trim().length > 0)
      .slice(0, 12)
      .map(([k, v]) => [k.slice(0, 32), String(v).trim().slice(0, 80)] as const);
    if (entries.length > 0) styles = Object.fromEntries(entries);
  }

  let canvasCoords: SelectedPreviewElement['canvasCoords'];
  if (obj.canvasCoords && typeof obj.canvasCoords === 'object') {
    const cc = obj.canvasCoords as Record<string, unknown>;
    const x = Number(cc.x);
    const y = Number(cc.y);
    const width = Number(cc.width);
    const height = Number(cc.height);
    if ([x, y, width, height].every(Number.isFinite) && width > 0 && height > 0) {
      canvasCoords = {
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(width),
        height: Math.round(height),
      };
    }
  }

  return {
    tag,
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 80) : undefined,
    classes: classes && classes.length > 0 ? classes : undefined,
    selector,
    parentSelector:
      typeof obj.parentSelector === 'string' && obj.parentSelector.trim()
        ? obj.parentSelector.trim().slice(0, 160)
        : undefined,
    text: typeof obj.text === 'string' && obj.text.trim() ? obj.text.trim().slice(0, 200) : undefined,
    outerHtml:
      typeof obj.outerHtml === 'string' && obj.outerHtml.trim()
        ? obj.outerHtml.trim().slice(0, 480)
        : undefined,
    styles,
    isCompanionKit: Boolean(obj.isCompanionKit),
    isMascot: Boolean(obj.isMascot),
    canvasCoords,
  };
}

interface LineHit {
  file: StudioToolFile;
  line: number;
  snippet: string;
}

/** Collects deduplicated verbatim code lines matching any needle in `needles`. */
function collectMatchingSnippets(
  files: StudioProjectFiles,
  needles: string[],
  maxHits = 16,
  contextRadius = 1
): LineHit[] {
  const cleanNeedles = Array.from(
    new Set(needles.map((n) => n.trim().toLowerCase()).filter((n) => n.length >= 2))
  );
  if (cleanNeedles.length === 0) return [];

  const hits: LineHit[] = [];
  const seenKey = new Set<string>();

  for (const file of ['html', 'css', 'js'] as StudioToolFile[]) {
    const raw = files[file] || '';
    if (!raw.trim()) continue;
    const lines = raw.replace(/\r\n/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const lower = lines[i].toLowerCase();
      if (!cleanNeedles.some((needle) => lower.includes(needle))) continue;
      const start = Math.max(0, i - contextRadius);
      const end = Math.min(lines.length, i + contextRadius + 1);
      const key = `${file}:${start}-${end}`;
      if (seenKey.has(key)) continue;
      seenKey.add(key);
      hits.push({
        file,
        line: i + 1,
        snippet: lines.slice(start, end).join('\n'),
      });
      if (hits.length >= maxHits) return hits;
    }
  }
  return hits;
}

function formatLineHits(hits: LineHit[]): string {
  if (hits.length === 0) return '';
  return hits
    .map((h) => `[${FILE_NAME[h.file]} around line ${h.line}]\n${h.snippet}`)
    .join('\n\n');
}

/**
 * Formats the user-clicked preview element plus exact matching source lines
 * across HTML, CSS, and JS so the AI agent knows the precise target immediately.
 */
export function formatSelectedElementContext(
  el: SelectedPreviewElement,
  files: StudioProjectFiles
): string {
  const metaLines: string[] = [
    `Selector: ${el.selector}`,
    `Tag: <${el.tag}>${el.id ? `  ID: #${el.id}` : ''}${el.classes?.length ? `  Classes: .${el.classes.join(' .')}` : ''}`,
  ];
  if (el.parentSelector) metaLines.push(`Parent: ${el.parentSelector}`);
  if (el.text) metaLines.push(`Visible text: "${el.text}"`);
  if (el.canvasCoords) {
    metaLines.push(
      `Canvas click position: logical (${el.canvasCoords.x}, ${el.canvasCoords.y}) inside ${el.canvasCoords.width}x${el.canvasCoords.height} <canvas>`
    );
  }
  if (el.styles && Object.keys(el.styles).length > 0) {
    metaLines.push(
      `Computed styles: ${Object.entries(el.styles)
        .map(([k, v]) => `${k}: ${v}`)
        .join('; ')}`
    );
  }
  if (el.outerHtml) metaLines.push(`DOM snapshot: ${el.outerHtml}`);

  if (el.isCompanionKit || el.isMascot) {
    const hints: string[] = [];
    if (el.isMascot) {
      hints.push(
        'This element is rendered by `window.CompanionMascots` / `CompanionKit` (SDK). You CAN customize its badge/speech text via `CompanionMascots.mount(el, id, { greeting: "...", speech: { idle: "...", correct: "..." } })` or `mascot.say("...")`, hide the speech bubble with CSS (`.cm-bubble { display: none; }`) or `showBubble: false`, hide the mascot via `mascot: false`, or style `.cm-*` selectors in `styles.css`.'
      );
    }
    if (el.isCompanionKit) {
      hints.push(
        'This element is rendered by `window.CompanionKit.ui` (SDK). Update the options passed to `CompanionKit.ui.hud(...)` / `startModal(...)` / `endModal(...)` in `script.js`, or override its `.ck-*` styles in `styles.css`.'
      );
    }
    metaLines.push(`SDK note: ${hints.join(' ')}`);
  }

  const needles: string[] = [];
  if (el.id) {
    needles.push(`id="${el.id}"`, `id='${el.id}'`, `#${el.id}`, `'${el.id}'`, `"${el.id}"`);
  }
  if (el.classes) {
    for (const cls of el.classes) {
      if (!cls.startsWith('ck-') && !cls.startsWith('cm-')) {
        needles.push(`.${cls}`, cls);
      } else {
        needles.push(`.${cls}`);
      }
    }
  }
  if (el.text && el.text.length >= 3) {
    const firstChunk = el.text.split(/\n/)[0].trim().slice(0, 48);
    if (firstChunk.length >= 3) needles.push(firstChunk);
  }
  if (el.isCompanionKit) needles.push('CompanionKit.');
  if (el.isMascot) needles.push('CompanionMascots', 'mascot');
  if (el.tag === 'canvas') needles.push('<canvas', 'getContext', 'setupCanvas');

  const hits = collectMatchingSnippets(files, needles, 14, 2);
  const sections = [
    `[SELECTED PREVIEW ELEMENT — USER CLICKED THIS ELEMENT TO EDIT]\n${metaLines.join('\n')}`,
  ];
  if (hits.length > 0) {
    sections.push(`[EXACT MATCHING CODE LINES FOR SELECTED ELEMENT]\n${formatLineHits(hits)}`);
  }
  return sections.join('\n\n');
}

/**
 * Extracts quoted phrases, `#ids`, `.classes`, and code identifiers mentioned in
 * the user's edit prompt and returns matching verbatim lines from the workspace.
 */
export function findPromptMatchingLines(prompt: string, files: StudioProjectFiles): string {
  const needles: string[] = [];

  // 1. Quoted strings in the prompt ("...", '...', `...`)
  for (const m of prompt.matchAll(/(["'`])([^"'`\n]{3,90})\1/g)) {
    const phrase = m[2].trim();
    if (phrase.length >= 3) needles.push(phrase);
  }

  // 2. Explicit CSS selectors (#id, .class) or camelCase / snake_case identifiers
  for (const m of prompt.matchAll(/(?:^|[\s(])([#.][A-Za-z_][A-Za-z0-9_-]{1,50})/g)) {
    needles.push(m[1]);
    needles.push(m[1].slice(1));
  }
  for (const m of prompt.matchAll(/\b([a-z][a-zA-Z0-9]*[A-Z][a-zA-Z0-9]*|[a-z]+_[a-z0-9_]+)\b/g)) {
    needles.push(m[1]);
  }

  // 3. High-signal content words if no quoted phrases/identifiers were found
  if (needles.length === 0) {
    const words = (prompt.toLowerCase().match(/[a-z0-9_-]{4,}/g) || []).filter(
      (w) => !STOP_WORDS.has(w)
    );
    needles.push(...words.slice(0, 6));
  }

  const hits = collectMatchingSnippets(files, needles, 10, 1);
  if (hits.length === 0) return '';
  return `[EXACT MATCHING CODE LINES FOR USER REQUEST]\n${formatLineHits(hits)}`;
}
