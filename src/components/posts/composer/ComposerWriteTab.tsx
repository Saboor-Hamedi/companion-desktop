/**
 * @file src/components/posts/composer/ComposerWriteTab.tsx
 * Unified "Write" tab of Post Studio: calm, distraction-free editorial canvas
 * with inline Markdown formatting shortcuts, a consolidated Media popover,
 * selection-aware surgical AI Writing Agent rail, RAF-batched streaming, and
 * quiet reading-time / BiDi status strip.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Code,
  Eye,
  Heading2,
  Italic,
  Link2,
  List,
  PanelRightOpen,
  PenLine,
  Quote,
  TextCursorInput,
  Type,
  X,
} from 'lucide-react';
import type {
  PostStatus,
  PostTone,
  ProductAssetSummary,
  ProductType,
} from '../../../types/index.ts';
import { extractYouTubeId } from '../../../utils/youtube.ts';
import { useTheme } from '../../../context/ThemeContext.tsx';
import { api } from '../../../services/api.ts';
import { MarkdownContent } from '../../ui/MarkdownContent.tsx';
import { YouTubeEmbed } from '../YouTubeEmbed.tsx';
import { AgentRailPane, type AgentRailMessage } from '../studio/AgentRailPane.tsx';
import {
  WRITE_QUICK_COMMANDS,
  WRITE_TONE_OPTIONS,
} from '../studio/agentComposerPresets.ts';
import { useAgentPersistence } from '../studio/useAgentPersistence.ts';
import { WriteMediaPopover } from './WriteMediaPopover.tsx';
import {
  WriteSettingsPopover,
  type PendingUploadFile,
} from './WriteSettingsPopover.tsx';

export type { PendingUploadFile };

const WRITE_SUGGESTIONS = [
  'Write a clear, structured deep-dive article with 3 sections',
  'Draft an engaging launch post explaining how to play this game',
  'Polish and tighten my current draft without changing my voice',
];

/** Fast single-pass word count without allocating temporary word arrays on every keystroke. */
function countWordsFast(text: string): number {
  let count = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    const isSpace = ch === 32 || ch === 10 || ch === 13 || ch === 9;
    if (isSpace) {
      inWord = false;
    } else if (!inWord) {
      inWord = true;
      count++;
    }
  }
  return count;
}

export interface ComposerWriteTabProps {
  postId?: string;
  productType: ProductType;
  title: string;
  content: string;
  tone: PostTone;
  category: string;
  status: PostStatus;
  genre: string;
  coverImage: string;
  showCoverUrlInput: boolean;
  galleryImages: string[];
  thumbnailStyle: string;
  youtubeUrl: string;
  isPaid: boolean;
  price: string;
  freePreviewSeconds: number;
  preview: string;
  gameUrl: string;
  pendingFile: PendingUploadFile | null;
  existingAssets: ProductAssetSummary[];
  loadingAssets: boolean;
  isFeatured: boolean;
  canUseAi: boolean;
  showAiDrawer: boolean;
  aiPrompt: string;
  codeSummary?: string;
  onChangeProductType: (next: ProductType) => void;
  onChangeTitle: (next: string) => void;
  onChangeContent: (next: string) => void;
  onChangeTone: (next: PostTone) => void;
  onChangeCategory: (next: string) => void;
  onChangeStatus: (next: PostStatus) => void;
  onChangeGenre: (next: string) => void;
  onChangeCoverImage: (next: string) => void;
  onToggleCoverUrlInput: () => void;
  onCoverFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onGalleryFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveGalleryImage: (index: number) => void;
  onChangeThumbnailStyle: (next: string) => void;
  onChangeYoutubeUrl: (next: string) => void;
  onChangeIsPaid: (next: boolean) => void;
  onChangePrice: (next: string) => void;
  onChangeFreePreviewSeconds: (next: number) => void;
  onChangePreview: (next: string) => void;
  onChangeGameUrl: (next: string) => void;
  onProtectedAssetFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearPendingFile: () => void;
  onDeleteExistingAsset: (assetId: string) => void;
  onChangeIsFeatured: (next: boolean) => void;
  onToggleAiDrawer: () => void;
  onChangeAiPrompt: (next: string) => void;
}

export function ComposerWriteTab({
  postId,
  productType,
  title,
  content,
  tone,
  category,
  status,
  genre,
  coverImage,
  galleryImages,
  thumbnailStyle,
  youtubeUrl,
  isPaid,
  price,
  freePreviewSeconds,
  preview,
  gameUrl,
  pendingFile,
  existingAssets,
  loadingAssets,
  isFeatured,
  canUseAi,
  showAiDrawer,
  aiPrompt,
  codeSummary,
  onChangeProductType,
  onChangeTitle,
  onChangeContent,
  onChangeTone,
  onChangeCategory,
  onChangeStatus,
  onChangeGenre,
  onChangeCoverImage,
  onCoverFileChange,
  onGalleryFileChange,
  onRemoveGalleryImage,
  onChangeThumbnailStyle,
  onChangeYoutubeUrl,
  onChangeIsPaid,
  onChangePrice,
  onChangeFreePreviewSeconds,
  onChangePreview,
  onChangeGameUrl,
  onProtectedAssetFileChange,
  onClearPendingFile,
  onDeleteExistingAsset,
  onChangeIsFeatured,
  onToggleAiDrawer,
  onChangeAiPrompt,
}: ComposerWriteTabProps) {
  const { preferences } = useTheme();
  const [previewMode, setPreviewMode] = useState(false);
  const [formatBarOpen, setFormatBarOpen] = useState(false);
  const [textDir, setTextDir] = useState<'auto' | 'ltr' | 'rtl'>('auto');
  const [mediaOpen, setMediaOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [agentWidth, setAgentWidth] = useState(316);
  const [resizingAgent, setResizingAgent] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [stepLabel, setStepLabel] = useState('');
  const [selectedPassage, setSelectedPassage] = useState('');
  const [activeFormats, setActiveFormats] = useState<
    Partial<Record<'heading' | 'bold' | 'italic' | 'quote' | 'list' | 'code' | 'link', boolean>>
  >({});
  const {
    messages: agentMessages,
    setMessages: setAgentMessages,
    checkpoints,
    saveCheckpoint,
    clearThread,
    sessionTokens,
  } = useAgentPersistence<{ title: string; content: string }>('write', postId);
  const [revertSnapshot, setRevertSnapshot] = useState<{ title: string; content: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const validYoutubePreview = extractYouTubeId(youtubeUrl);

  const stats = useMemo(() => {
    const words = countWordsFast(content);
    const readMin = words > 0 ? Math.max(1, Math.round(words / 220)) : 0;
    return { words, readMin };
  }, [content]);

  /** Handles drag-to-resize on the right-side Writing Agent rail. */
  useEffect(() => {
    if (!resizingAgent) return;
    const onMove = (e: PointerEvent) => {
      const nextWidth = Math.max(256, Math.min(460, window.innerWidth - e.clientX));
      setAgentWidth(nextWidth);
    };
    const onUp = () => setResizingAgent(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [resizingAgent]);

  /** Detects which Markdown formats are currently active at the cursor or selection. */
  const computeActiveFormats = useCallback((text: string, start: number, end: number) => {
    const selected = text.slice(start, end);
    const before2 = text.slice(Math.max(0, start - 2), start);
    const after2 = text.slice(end, end + 2);
    const before1 = text.slice(Math.max(0, start - 1), start);
    const after1 = text.slice(end, end + 1);

    const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const lineEndIdx = text.indexOf('\n', end);
    const lineEnd = lineEndIdx === -1 ? text.length : lineEndIdx;
    const touchedLines = text.slice(lineStart, lineEnd).split('\n');

    const isBold =
      (before2 === '**' && after2 === '**') ||
      (selected.length >= 4 && selected.startsWith('**') && selected.endsWith('**'));
    const isItalic =
      ((before1 === '*' && after1 === '*' && !(before2 === '**' && after2 === '**')) ||
        (selected.length >= 2 &&
          selected.startsWith('*') &&
          selected.endsWith('*') &&
          !(selected.startsWith('**') && selected.endsWith('**'))));
    const isCode =
      (before1 === '`' && after1 === '`') ||
      (selected.length >= 2 && selected.startsWith('`') && selected.endsWith('`'));
    const isLink = /^\[[^\]]+\]\([^)]*\)$/.test(selected);
    const isHeading = touchedLines.length > 0 && touchedLines.every((l) => /^#{1,3}\s/.test(l));
    const isQuote = touchedLines.length > 0 && touchedLines.every((l) => /^>\s/.test(l));
    const isList = touchedLines.length > 0 && touchedLines.every((l) => /^[-*]\s/.test(l));

    return {
      heading: isHeading,
      bold: isBold,
      italic: isItalic,
      quote: isQuote,
      list: isList,
      code: isCode,
      link: isLink,
    };
  }, []);

  /** Toggles inline or line-prefix Markdown formatting on/off cleanly around the selection. */
  const applyMarkdownFormat = useCallback(
    (kind: 'heading' | 'bold' | 'italic' | 'quote' | 'list' | 'code' | 'link') => {
      const el = bodyRef.current;
      if (!el) return;
      const start = el.selectionStart ?? content.length;
      const end = el.selectionEnd ?? content.length;
      const selected = content.slice(start, end);

      let next = content;
      let cursorStart = start;
      let cursorEnd = end;

      const toggleInlineMarker = (marker: string, fallback: string) => {
        const mLen = marker.length;
        const wrappedOutside =
          start >= mLen &&
          content.slice(start - mLen, start) === marker &&
          content.slice(end, end + mLen) === marker &&
          !(marker === '*' && content.slice(start - 2, start) === '**' && content.slice(end, end + 2) === '**');

        if (wrappedOutside) {
          next = `${content.slice(0, start - mLen)}${selected}${content.slice(end + mLen)}`;
          cursorStart = start - mLen;
          cursorEnd = end - mLen;
          return;
        }
        const wrappedInside =
          selected.length >= mLen * 2 &&
          selected.startsWith(marker) &&
          selected.endsWith(marker) &&
          !(marker === '*' && selected.startsWith('**') && selected.endsWith('**'));
        if (wrappedInside) {
          const inner = selected.slice(mLen, selected.length - mLen);
          next = `${content.slice(0, start)}${inner}${content.slice(end)}`;
          cursorStart = start;
          cursorEnd = start + inner.length;
          return;
        }
        const inner = selected || fallback;
        next = `${content.slice(0, start)}${marker}${inner}${marker}${content.slice(end)}`;
        cursorStart = start + mLen;
        cursorEnd = cursorStart + inner.length;
      };

      if (kind === 'bold') {
        toggleInlineMarker('**', 'bold text');
      } else if (kind === 'italic') {
        toggleInlineMarker('*', 'italic text');
      } else if (kind === 'code') {
        if (selected.includes('\n')) {
          if (selected.startsWith('```\n') && selected.endsWith('\n```')) {
            const inner = selected.slice(4, -4);
            next = `${content.slice(0, start)}${inner}${content.slice(end)}`;
            cursorStart = start;
            cursorEnd = start + inner.length;
          } else {
            next = `${content.slice(0, start)}\`\`\`\n${selected}\n\`\`\`${content.slice(end)}`;
            cursorStart = start + 4;
            cursorEnd = cursorStart + selected.length;
          }
        } else {
          toggleInlineMarker('`', 'code');
        }
      } else if (kind === 'link') {
        const linkMatch = selected.match(/^\[([^\]]+)\]\([^)]*\)$/);
        if (linkMatch) {
          const inner = linkMatch[1];
          next = `${content.slice(0, start)}${inner}${content.slice(end)}`;
          cursorStart = start;
          cursorEnd = start + inner.length;
        } else {
          const inner = selected || 'link text';
          next = `${content.slice(0, start)}[${inner}](https://)${content.slice(end)}`;
          cursorStart = start + inner.length + 3;
          cursorEnd = cursorStart + 8;
        }
      } else {
        const prefix = kind === 'heading' ? '## ' : kind === 'quote' ? '> ' : '- ';
        const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
        const lineEndIdx = content.indexOf('\n', end);
        const lineEnd = lineEndIdx === -1 ? content.length : lineEndIdx;
        const block = content.slice(lineStart, lineEnd);
        const lines = block.split('\n');
        const allPrefixed = lines.every((l) => l.startsWith(prefix));
        const toggledBlock = allPrefixed
          ? lines.map((l) => l.slice(prefix.length)).join('\n')
          : lines.map((l) => (l.startsWith(prefix) ? l : `${prefix}${l}`)).join('\n');
        next = `${content.slice(0, lineStart)}${toggledBlock}${content.slice(lineEnd)}`;
        cursorStart = lineStart;
        cursorEnd = lineStart + toggledBlock.length;
      }

      onChangeContent(next);
      setActiveFormats(computeActiveFormats(next, cursorStart, cursorEnd));
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(cursorStart, cursorEnd);
      });
    },
    [computeActiveFormats, content, onChangeContent]
  );

  /** Tracks selected prose (>= 8 chars) and active Markdown formats at the cursor. */
  const syncSelection = useCallback(() => {
    const el = bodyRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const raw = content.slice(start, end).trim();
    setSelectedPassage(raw.length >= 8 ? raw.slice(0, 4000) : '');
    setActiveFormats(computeActiveFormats(content, start, end));
  }, [computeActiveFormats, content]);

  /** Handles editor keyboard shortcuts (`Cmd/Ctrl+B`, `Cmd/Ctrl+I`, `Cmd/Ctrl+K`). */
  const handleBodyKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        applyMarkdownFormat('bold');
      } else if (key === 'i') {
        e.preventDefault();
        applyMarkdownFormat('italic');
      } else if (key === 'k') {
        e.preventDefault();
        applyMarkdownFormat('link');
      }
    },
    [applyMarkdownFormat]
  );

  /** Streams a prompt to the Writing Agent with RAF-batched UI updates for 60fps smoothness. */
  const handleSendToAgent = useCallback(
    async (overridePrompt?: string, explicitSelection?: string) => {
      const text = (overridePrompt ?? aiPrompt).trim();
      if (!text || generating) return;

      const passage = (explicitSelection ?? selectedPassage).trim();
      const assistantId = `wa-${Date.now()}`;
      const prevSnapshot = { title, content };
      const historyPayload = agentMessages
        .filter((m) => !m.error && m.text.trim())
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.text }));

      setGenerating(true);
      setStepLabel('Understanding request…');
      if (!overridePrompt) onChangeAiPrompt('');
      setAgentMessages((prev) => [
        ...prev.map((m) => ({ ...m, canRevert: false })),
        { id: `wu-${Date.now()}`, role: 'user', text },
        { id: assistantId, role: 'assistant', text: '', tools: [] },
      ]);

      let streamedText = '';
      let streamedReasoning = '';
      let pendingContent: string | null = null;
      let pendingPatch: Partial<AgentRailMessage> = {};
      let rafId: number | null = null;
      const liveTools: string[] = [];
      const liveChanges: NonNullable<AgentRailMessage['changes']> = [];

      const flushPendingFrame = () => {
        rafId = null;
        if (pendingContent !== null) {
          const nextBody = pendingContent;
          pendingContent = null;
          onChangeContent(nextBody);
        }
        const patch = pendingPatch;
        pendingPatch = {};
        if (Object.keys(patch).length > 0) {
          setAgentMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, ...patch } : m))
          );
        }
      };

      const schedulePatch = (patch: Partial<AgentRailMessage>, immediate = false) => {
        pendingPatch = { ...pendingPatch, ...patch };
        if (immediate) {
          if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
          }
          flushPendingFrame();
          return;
        }
        if (rafId === null) {
          rafId = window.requestAnimationFrame(flushPendingFrame);
        }
      };

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await api.aiStreamDraft(
          {
            prompt: text,
            tone,
            model: preferences.aiModel,
            currentTitle: title.trim() || undefined,
            currentContent: content.trim() || undefined,
            selectedText: passage || undefined,
            codeSummary,
            history: historyPayload,
          },
          (ev) => {
            if (ev.type === 'status' && ev.label) {
              setStepLabel(ev.label);
            } else if (ev.type === 'reasoning_delta' && ev.delta) {
              streamedReasoning += ev.delta;
              schedulePatch({ reasoning: streamedReasoning });
            } else if (ev.type === 'text_delta' && ev.delta) {
              streamedText += ev.delta;
              schedulePatch({ text: streamedText });
            } else if (ev.type === 'title_update' && typeof ev.title === 'string') {
              onChangeTitle(ev.title);
            } else if (ev.type === 'content_update' && typeof ev.content === 'string') {
              if (ev.streaming) {
                pendingContent = ev.content;
                if (!liveTools.includes('writing post body…')) {
                  liveTools.push('writing post body…');
                  schedulePatch({ tools: [...liveTools] });
                } else if (rafId === null) {
                  rafId = window.requestAnimationFrame(flushPendingFrame);
                }
              } else {
                pendingContent = null;
                onChangeContent(ev.content);
              }
            } else if (ev.type === 'category_update' && ev.category) {
              onChangeCategory(ev.category);
            } else if (ev.type === 'change_diff' && ev.change) {
              liveChanges.push(ev.change);
              schedulePatch({ changes: [...liveChanges] }, true);
            } else if (ev.type === 'tool_done' && ev.detail) {
              const pendingIdx = liveTools.findIndex((t) => t === 'writing post body…');
              if (pendingIdx !== -1 && /post body/i.test(ev.detail)) {
                liveTools[pendingIdx] = ev.detail;
              } else {
                liveTools.push(ev.detail);
              }
              schedulePatch({ tools: [...liveTools] }, true);
            }
          },
          controller.signal
        );

        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        flushPendingFrame();

        if (result.changed) {
          setRevertSnapshot(prevSnapshot);
          setSelectedPassage('');
          saveCheckpoint(text, { title: result.title, content: result.content });
          onChangeTitle(result.title);
          onChangeContent(result.content);
          if (result.category) onChangeCategory(result.category);
        }

        const finalChanges =
          liveChanges.length > 0
            ? [...liveChanges]
            : Array.isArray(result.changes) && result.changes.length > 0
            ? result.changes
            : undefined;

        schedulePatch(
          {
            text: result.summary || streamedText || (result.changed ? 'Draft updated.' : ''),
            tools: liveTools.length > 0 ? [...liveTools] : result.tools,
            changes: finalChanges,
            badge: result.changed ? 'Updated' : 'Replied',
            usage: result.usage,
            canRevert: result.changed,
          },
          true
        );
      } catch (err) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
          schedulePatch(
            {
              text: streamedText || 'Generation stopped.',
              badge: 'Stopped',
              canRevert: false,
            },
            true
          );
        } else {
          schedulePatch(
            {
              text: err instanceof Error ? err.message : 'Unable to reach Writing Agent.',
              error: true,
              canRevert: false,
            },
            true
          );
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setGenerating(false);
        setStepLabel('');
      }
    },
    [
      agentMessages,
      aiPrompt,
      codeSummary,
      content,
      generating,
      onChangeAiPrompt,
      onChangeCategory,
      onChangeContent,
      onChangeTitle,
      preferences.aiModel,
      saveCheckpoint,
      selectedPassage,
      setAgentMessages,
      title,
      tone,
    ]
  );

  const handleStopAgent = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleRevertDraft = useCallback(() => {
    if (!revertSnapshot) return;
    onChangeTitle(revertSnapshot.title);
    onChangeContent(revertSnapshot.content);
    setRevertSnapshot(null);
    setAgentMessages((prev) => prev.map((m) => ({ ...m, canRevert: false })));
  }, [onChangeContent, onChangeTitle, revertSnapshot, setAgentMessages]);

  const handleQuickSelectionAction = useCallback(
    (instruction: string) => {
      if (!selectedPassage || generating) return;
      if (!showAiDrawer) onToggleAiDrawer();
      void handleSendToAgent(instruction, selectedPassage);
    },
    [generating, handleSendToAgent, onToggleAiDrawer, selectedPassage, showAiDrawer]
  );

  const formatButtons: Array<{
    kind: 'heading' | 'bold' | 'italic' | 'quote' | 'list' | 'code' | 'link';
    icon: React.ComponentType<{ className?: string }>;
    label: string;
  }> = [
    { kind: 'heading', icon: Heading2, label: 'Heading' },
    { kind: 'bold', icon: Bold, label: 'Bold (⌘B)' },
    { kind: 'italic', icon: Italic, label: 'Italic (⌘I)' },
    { kind: 'quote', icon: Quote, label: 'Quote' },
    { kind: 'list', icon: List, label: 'List' },
    { kind: 'code', icon: Code, label: 'Code' },
    { kind: 'link', icon: Link2, label: 'Link (⌘K)' },
  ];

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* Main Left Editorial Writing Area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Clean h-9 Editor Utility Bar */}
        <div
          className="relative flex h-9 shrink-0 items-center justify-between gap-2 border-b px-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {/* Left: Toggleable Markdown Formatting Controls (edit mode only) */}
          <div className="flex items-center gap-0.5">
            {previewMode ? (
              <span
                className="text-[11px] font-medium"
                style={{ color: 'var(--text-tertiary)' }}
              >
                Reading preview
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setFormatBarOpen((v) => !v)}
                  aria-pressed={formatBarOpen}
                  aria-label="Toggle formatting tools"
                  title={formatBarOpen ? 'Hide formatting tools' : 'Show formatting tools'}
                  className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-1.5 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
                  style={{
                    backgroundColor: formatBarOpen ? 'var(--bg-muted)' : 'transparent',
                    color: formatBarOpen ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <Type className="h-3 w-3" />
                  <span>Format</span>
                </button>
                {formatBarOpen && (
                  <>
                    <span
                      aria-hidden="true"
                      className="mx-1 h-3.5 w-px"
                      style={{ backgroundColor: 'var(--border-hairline)' }}
                    />
                    {formatButtons.map(({ kind, icon: Icon, label }) => {
                      const isActive = Boolean(activeFormats[kind]);
                      return (
                        <button
                          key={kind}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => applyMarkdownFormat(kind)}
                          aria-pressed={isActive}
                          title={label}
                          aria-label={label}
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                          style={{
                            backgroundColor: isActive ? 'var(--bg-muted)' : 'transparent',
                            color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                          }}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      );
                    })}
                  </>
                )}
              </>
            )}
          </div>

          {/* Right: Media · Preview · Settings · Agent */}
          <div className="flex items-center gap-1">
            <WriteMediaPopover
              open={mediaOpen}
              onToggle={() => {
                setSettingsOpen(false);
                setMediaOpen((v) => !v);
              }}
              onClose={() => setMediaOpen(false)}
              coverImage={coverImage}
              galleryImages={galleryImages}
              thumbnailStyle={thumbnailStyle}
              onChangeCoverImage={onChangeCoverImage}
              onCoverFileChange={onCoverFileChange}
              onGalleryFileChange={onGalleryFileChange}
              onRemoveGalleryImage={onRemoveGalleryImage}
              onChangeThumbnailStyle={onChangeThumbnailStyle}
            />

            <button
              type="button"
              onClick={() => setPreviewMode((v) => !v)}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
              style={{
                backgroundColor: previewMode ? 'var(--bg-muted)' : 'transparent',
                color: previewMode ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              {previewMode ? <PenLine className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              <span>{previewMode ? 'Edit' : 'Preview'}</span>
            </button>

            <WriteSettingsPopover
              open={settingsOpen}
              onToggle={() => {
                setMediaOpen(false);
                setSettingsOpen((v) => !v);
              }}
              onClose={() => setSettingsOpen(false)}
              productType={productType}
              category={category}
              status={status}
              genre={genre}
              youtubeUrl={youtubeUrl}
              isPaid={isPaid}
              price={price}
              freePreviewSeconds={freePreviewSeconds}
              preview={preview}
              gameUrl={gameUrl}
              pendingFile={pendingFile}
              existingAssets={existingAssets}
              loadingAssets={loadingAssets}
              isFeatured={isFeatured}
              onChangeProductType={onChangeProductType}
              onChangeCategory={onChangeCategory}
              onChangeStatus={onChangeStatus}
              onChangeGenre={onChangeGenre}
              onChangeYoutubeUrl={onChangeYoutubeUrl}
              onChangeIsPaid={onChangeIsPaid}
              onChangePrice={onChangePrice}
              onChangeFreePreviewSeconds={onChangeFreePreviewSeconds}
              onChangePreview={onChangePreview}
              onChangeGameUrl={onChangeGameUrl}
              onProtectedAssetFileChange={onProtectedAssetFileChange}
              onClearPendingFile={onClearPendingFile}
              onDeleteExistingAsset={onDeleteExistingAsset}
              onChangeIsFeatured={onChangeIsFeatured}
            />

            {canUseAi && !showAiDrawer && (
              <button
                type="button"
                onClick={onToggleAiDrawer}
                className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
                style={{ color: 'var(--text-secondary)' }}
              >
                <PanelRightOpen className="h-3 w-3" />
                <span>Agent</span>
              </button>
            )}
          </div>
        </div>

        {/* Serene Editorial Writing Surface */}
        <div
          className="min-h-0 flex-1 overflow-y-auto px-6 pt-8 pb-20 sm:px-12"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <div className="mx-auto flex min-h-full max-w-[680px] flex-col">
            {previewMode ? (
              <div className="space-y-4" dir={textDir === 'auto' ? undefined : textDir}>
                {coverImage && (
                  <div
                    className="overflow-hidden rounded-[8px] border"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <img
                      src={coverImage}
                      alt={title || 'Cover'}
                      className="max-h-72 w-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}
                <h1
                  dir={textDir}
                  className="editorial-title text-[26px] font-bold tracking-tight sm:text-[28px]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {title || 'Untitled post'}
                </h1>
                {validYoutubePreview && (
                  <YouTubeEmbed url={youtubeUrl} title={title || 'Video preview'} />
                )}
                <MarkdownContent content={content || '_Nothing written yet._'} />
              </div>
            ) : (
              <>
                <input
                  type="text"
                  dir={textDir}
                  value={title}
                  onChange={(e) => onChangeTitle(e.target.value)}
                  placeholder="Title"
                  className="editorial-title w-full border-0 bg-transparent pb-3 text-[26px] font-bold tracking-tight outline-none placeholder:text-[var(--text-tertiary)] sm:text-[28px]"
                  style={{ color: 'var(--text-primary)' }}
                />
                <div
                  aria-hidden="true"
                  className="mb-5 h-px w-full"
                  style={{ backgroundColor: 'var(--border-hairline)' }}
                />
                <textarea
                  ref={bodyRef}
                  dir={textDir}
                  value={content}
                  onChange={(e) => onChangeContent(e.target.value)}
                  onSelect={syncSelection}
                  onKeyUp={syncSelection}
                  onMouseUp={syncSelection}
                  onKeyDown={handleBodyKeyDown}
                  placeholder="Write your article, lesson, or notes in Markdown…"
                  className="editorial-body min-h-[360px] w-full flex-1 resize-none border-0 bg-transparent text-[15.5px] outline-none placeholder:text-[var(--text-tertiary)]"
                  style={{ color: 'var(--text-primary)' }}
                />
              </>
            )}
          </div>
        </div>

        {/* Quiet Bottom Bar: Selection Actions (when highlighted) · Direction · Reading Stats */}
        <div
          className="flex h-7 shrink-0 items-center justify-between gap-2 border-t px-3 text-[11px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-tertiary)',
          }}
        >
          {canUseAi && selectedPassage && !previewMode ? (
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="inline-flex items-center gap-1 truncate font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                <TextCursorInput className="h-3 w-3 shrink-0" />
                <span>{countWordsFast(selectedPassage)}w selected</span>
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                disabled={generating}
                onClick={() =>
                  handleQuickSelectionAction(
                    'Polish and clarify only the selected passage while preserving its meaning and voice.'
                  )
                }
                className="cursor-pointer font-medium transition-colors hover:text-[var(--text-primary)] disabled:opacity-40"
              >
                Polish
              </button>
              <button
                type="button"
                disabled={generating}
                onClick={() =>
                  handleQuickSelectionAction(
                    'Make only the selected passage more concise without losing key details.'
                  )
                }
                className="cursor-pointer font-medium transition-colors hover:text-[var(--text-primary)] disabled:opacity-40"
              >
                Shorten
              </button>
              <button
                type="button"
                disabled={generating}
                onClick={() =>
                  handleQuickSelectionAction(
                    'Expand the selected passage with concrete examples and smoother flow.'
                  )
                }
                className="cursor-pointer font-medium transition-colors hover:text-[var(--text-primary)] disabled:opacity-40"
              >
                Expand
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              {(['auto', 'ltr', 'rtl'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setTextDir(d)}
                  className="h-5 cursor-pointer rounded-[4px] px-1.5 text-[10.5px] transition-colors"
                  style={{
                    backgroundColor: textDir === d ? 'var(--bg-muted)' : 'transparent',
                    color: textDir === d ? 'var(--text-primary)' : 'var(--text-tertiary)',
                  }}
                  title={
                    d === 'auto'
                      ? 'Automatic per-paragraph direction'
                      : d === 'ltr'
                      ? 'Left-to-Right'
                      : 'Right-to-Left (Arabic / Persian / Urdu)'
                  }
                >
                  {d === 'auto' ? 'Auto' : d.toUpperCase()}
                </button>
              ))}
            </div>
          )}

          <span className="shrink-0 font-mono text-[10.5px] tabular-nums">
            {stats.words > 0 ? `${stats.readMin} min read · ${stats.words} words` : '0 words'}
          </span>
        </div>
      </div>

      {/* Right-Side Shared Resizable Agent Rail */}
      {canUseAi && showAiDrawer && (
        <>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize writing agent panel"
            onPointerDown={() => setResizingAgent(true)}
            className="w-1 shrink-0 cursor-col-resize transition-colors hover:bg-[var(--accent-brand)]/40"
          />
          <AgentRailPane
            title="Agent"
            widthPx={agentWidth}
            messages={agentMessages}
            prompt={aiPrompt}
            placeholder={
              selectedPassage
                ? 'Edit selected passage…'
                : 'Write, edit, or paste a web link…'
            }
            emptyHeading={content.trim() ? 'Refine your draft' : 'What are we writing?'}
            emptySubtitle={
              codeSummary?.trim()
                ? 'Linked to Code Studio — draft a launch post, polish prose, or paste a reference URL.'
                : 'Draft structured articles, highlight any passage to edit it surgically, or paste a web link.'
            }
            suggestions={
              codeSummary?.trim()
                ? [
                    'Draft an engaging launch post explaining how to play this game',
                    WRITE_SUGGESTIONS[0],
                    WRITE_SUGGESTIONS[2],
                  ]
                : WRITE_SUGGESTIONS
            }
            generating={generating}
            stepLabel={stepLabel || `Writing in ${tone.toLowerCase()} tone…`}
            sessionTokens={sessionTokens}
            checkpoints={checkpoints}
            onRestoreCheckpoint={(id) => {
              const cp = checkpoints.find((c) => c.id === id);
              if (!cp) return;
              setRevertSnapshot({ title, content });
              onChangeTitle(cp.snapshot.title);
              onChangeContent(cp.snapshot.content);
            }}
            contextBar={
              <>
                <span className="font-mono tabular-nums">
                  {stats.words > 0 ? `${stats.words} words` : 'Empty draft'}
                </span>
                {codeSummary?.trim() && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Game linked</span>
                  </>
                )}
              </>
            }
            footerTop={
              selectedPassage ? (
                <div
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span className="truncate">
                    Focused on “{selectedPassage.replace(/\s+/g, ' ').slice(0, 42)}
                    {selectedPassage.length > 42 ? '…' : ''}”
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedPassage('')}
                    aria-label="Clear focused selection"
                    className="shrink-0 cursor-pointer p-0.5 hover:text-[var(--text-primary)]"
                    style={{ color: 'var(--text-tertiary)' }}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : undefined
            }
            secondarySelect={{
              ariaLabel: 'Writing tone',
              value: tone,
              options: WRITE_TONE_OPTIONS,
              onChange: (next) => onChangeTone(next as PostTone),
              menuMinWidth: 224,
            }}
            quickCommands={WRITE_QUICK_COMMANDS}
            onChangePrompt={onChangeAiPrompt}
            onSend={(override) => void handleSendToAgent(override)}
            onStop={handleStopAgent}
            onClear={clearThread}
            onDropUrl={(url) => {
              const next = aiPrompt.trim()
                ? `${aiPrompt.trim()}\n${url}`
                : `Write a structured post based on ${url}`;
              onChangeAiPrompt(next);
            }}
            onRevert={handleRevertDraft}
            onCollapse={onToggleAiDrawer}
          />
        </>
      )}
    </div>
  );
}
