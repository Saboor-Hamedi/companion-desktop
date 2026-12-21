/**
 * @file src/components/posts/studio/codemirrorSetup.ts
 * Clean, zero-drift CodeMirror 6 configuration for Companion Code Studio.
 * Eliminates `<pre>`/`<textarea>` overlay desync completely: native selection
 * rectangles, caret placement, `scrollPastEnd()` bottom-line editing, syntax
 * highlighting for HTML/CSS/JS, inline diagnostic tints, and live AI-edit line
 * highlights are mathematically locked to the exact text geometry.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { Compartment, EditorState, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder as cmPlaceholder,
  scrollPastEnd,
} from '@codemirror/view';
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { tags as t } from '@lezer/highlight';
import type { StudioFileKey } from '../../../utils/codeCompiler.ts';

export interface LineDecorationsPayload {
  errorLines: number[];
  warningLines: number[];
  flashLine: number | null;
  changedRange: { start: number; end: number } | null;
}

export const setLineDecorationsEffect = StateEffect.define<LineDecorationsPayload>();

const errorLineDeco = Decoration.line({ class: 'cm-studio-error-line' });
const warningLineDeco = Decoration.line({ class: 'cm-studio-warn-line' });
const flashLineDeco = Decoration.line({ class: 'cm-studio-flash-line' });
const changedLineDeco = Decoration.line({ class: 'cm-studio-changed-line' });

/** Maintains inline diagnostic, jump-flash, and agent-edited line highlights cleanly. */
export const studioLineDecorationsField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decos, tr) {
    let next = decos.map(tr.changes);
    for (const effect of tr.effects) {
      if (effect.is(setLineDecorationsEffect)) {
        const { errorLines, warningLines, flashLine, changedRange } = effect.value;
        const lineClasses = new Map<number, Decoration>();
        const total = tr.state.doc.lines;

        if (changedRange) {
          const from = Math.max(1, Math.min(total, changedRange.start));
          const to = Math.max(from, Math.min(total, changedRange.end));
          for (let ln = from; ln <= to; ln++) {
            lineClasses.set(ln, changedLineDeco);
          }
        }
        for (const ln of warningLines) {
          if (ln >= 1 && ln <= total) lineClasses.set(ln, warningLineDeco);
        }
        for (const ln of errorLines) {
          if (ln >= 1 && ln <= total) lineClasses.set(ln, errorLineDeco);
        }
        if (flashLine && flashLine >= 1 && flashLine <= total) {
          lineClasses.set(flashLine, flashLineDeco);
        }

        const builder = new RangeSetBuilder<Decoration>();
        const sorted = Array.from(lineClasses.entries()).sort((a, b) => a[0] - b[0]);
        for (const [ln, deco] of sorted) {
          const lineInfo = tr.state.doc.line(ln);
          builder.add(lineInfo.from, lineInfo.from, deco);
        }
        next = builder.finish();
      }
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

/** Returns the appropriate CodeMirror 6 language extension for HTML, CSS, or JS. */
export function getLanguageExtension(file: StudioFileKey) {
  if (file === 'html') return html({ autoCloseTags: true });
  if (file === 'css') return css();
  return javascript();
}

/** Light & dark syntax highlight themes matching Companion's Soft Bento palette. */
const lightHighlight = HighlightStyle.define([
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#7c8492', fontStyle: 'italic' },
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.moduleKeyword], color: '#b83d2d' },
  { tag: [t.tagName, t.angleBracket], color: '#b83d2d' },
  { tag: [t.attributeName, t.propertyName], color: '#7c4dff' },
  { tag: [t.string, t.attributeValue, t.special(t.string)], color: '#137850' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#b45309' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.variableName)], color: '#2563eb' },
  { tag: [t.className, t.typeName], color: '#0f766e' },
  { tag: [t.operator, t.punctuation], color: '#52525b' },
]);

const darkHighlight = HighlightStyle.define([
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#64748b', fontStyle: 'italic' },
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.moduleKeyword], color: '#f07167' },
  { tag: [t.tagName, t.angleBracket], color: '#f07167' },
  { tag: [t.attributeName, t.propertyName], color: '#c4b5fd' },
  { tag: [t.string, t.attributeValue, t.special(t.string)], color: '#6ee7b7' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#fcd34d' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.variableName)], color: '#93c5fd' },
  { tag: [t.className, t.typeName], color: '#5eead4' },
  { tag: [t.operator, t.punctuation], color: '#94a3b8' },
]);

export function getHighlightExtension(isDark: boolean) {
  return syntaxHighlighting(isDark ? darkHighlight : lightHighlight);
}

/** Structural theme locking exact line height, crisp gutters, and zero-offset selection boxes. */
export function buildStudioEditorTheme(isDark: boolean) {
  return EditorView.theme(
    {
      '&': {
        height: '100%',
        width: '100%',
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--text-primary)',
        fontFamily: 'var(--font-mono)',
        fontSize: '12.5px',
      },
      '.cm-scroller': {
        overflow: 'auto',
        fontFamily: 'var(--font-mono)',
        lineHeight: '20px',
      },
      '.cm-content': {
        padding: '10px 0 24px 0',
        caretColor: 'var(--accent-brand)',
        fontVariantLigatures: 'none',
      },
      '.cm-line': {
        padding: '0 16px 0 12px',
        lineHeight: '20px',
      },
      '.cm-gutters': {
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-secondary)',
        borderRight: '1px solid var(--border-hairline)',
        minWidth: '3.2rem',
        userSelect: 'none',
      },
      '.cm-lineNumbers .cm-gutterElement': {
        padding: '0 8px 0 6px',
        minWidth: '2.6rem',
        fontSize: '11px',
        lineHeight: '20px',
        fontVariantNumeric: 'tabular-nums',
      },
      '.cm-activeLineGutter': {
        backgroundColor: 'transparent',
        color: 'var(--text-primary)',
        fontWeight: '600',
      },
      '.cm-activeLine': {
        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.035)' : 'rgba(22, 21, 19, 0.03)',
      },
      '&.cm-focused .cm-cursor': {
        borderLeftColor: 'var(--accent-brand)',
        borderLeftWidth: '1.8px',
      },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: isDark
          ? 'rgba(240, 113, 103, 0.28) !important'
          : 'rgba(201, 74, 56, 0.22) !important',
      },
      '.cm-matchingBracket': {
        backgroundColor: isDark ? 'rgba(147, 197, 253, 0.20)' : 'rgba(37, 99, 235, 0.14)',
        outline: isDark ? '1px solid rgba(147, 197, 253, 0.4)' : '1px solid rgba(37, 99, 235, 0.3)',
        borderRadius: '2px',
      },
      '.cm-placeholder': {
        color: 'var(--text-secondary)',
        opacity: '0.55',
      },
      '.cm-studio-error-line': {
        backgroundColor: 'rgba(220, 38, 38, 0.12)',
        boxShadow: 'inset 2px 0 0 var(--status-error)',
      },
      '.cm-studio-warn-line': {
        backgroundColor: 'rgba(217, 119, 6, 0.11)',
        boxShadow: 'inset 2px 0 0 var(--tint-amber-fg)',
      },
      '.cm-studio-flash-line': {
        backgroundColor: 'rgba(201, 74, 56, 0.20)',
        boxShadow: 'inset 2.5px 0 0 var(--accent-brand)',
      },
      '.cm-studio-changed-line': {
        backgroundColor: isDark ? 'rgba(22, 163, 74, 0.16)' : 'rgba(22, 163, 74, 0.11)',
        boxShadow: 'inset 2.5px 0 0 #16a34a',
      },
    },
    { dark: isDark }
  );
}

export interface CreateStudioEditorOptions {
  parent: HTMLElement;
  doc: string;
  file: StudioFileKey;
  placeholderText: string;
  isDark: boolean;
  languageCompartment: Compartment;
  themeCompartment: Compartment;
  highlightCompartment: Compartment;
  placeholderCompartment: Compartment;
  onChange: (nextValue: string) => void;
  onCursorChange: (pos: { line: number; col: number }) => void;
  onRunShortcut: () => void;
  onOpenFind: () => void;
}

/** Creates a fully configured CodeMirror 6 EditorView instance for Code Studio. */
export function createStudioEditorView(opts: CreateStudioEditorOptions): EditorView {
  const customKeys = keymap.of([
    {
      key: 'Mod-Enter',
      run: () => {
        opts.onRunShortcut();
        return true;
      },
    },
    {
      key: 'Mod-f',
      run: () => {
        opts.onOpenFind();
        return true;
      },
    },
  ]);

  const updateListener = EditorView.updateListener.of((update) => {
    if (update.docChanged) {
      opts.onChange(update.state.doc.toString());
    }
    if (update.selectionSet || update.docChanged) {
      const head = update.state.selection.main.head;
      const lineObj = update.state.doc.lineAt(head);
      opts.onCursorChange({
        line: lineObj.number,
        col: head - lineObj.from + 1,
      });
    }
  });

  const state = EditorState.create({
    doc: opts.doc,
    extensions: [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      history(),
      drawSelection(),
      indentOnInput(),
      bracketMatching(),
      scrollPastEnd(),
      EditorState.tabSize.of(2),
      studioLineDecorationsField,
      opts.languageCompartment.of(getLanguageExtension(opts.file)),
      opts.themeCompartment.of(buildStudioEditorTheme(opts.isDark)),
      opts.highlightCompartment.of(getHighlightExtension(opts.isDark)),
      opts.placeholderCompartment.of(cmPlaceholder(opts.placeholderText)),
      customKeys,
      keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
      updateListener,
    ],
  });

  return new EditorView({ state, parent: opts.parent });
}
