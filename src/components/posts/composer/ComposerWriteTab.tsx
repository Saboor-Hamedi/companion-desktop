/**
 * @file src/components/posts/composer/ComposerWriteTab.tsx
 * Unified "Write" tab of the 2-tab Post Studio: combines the editorial Title +
 * Markdown body canvas with a slim, flat media & publishing strip (compact
 * cover thumbnail, tiny fallback color dots, AI Writer, and collapsible
 * settings for pricing, 20s Free Glimpse, category, links, and attachments).
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  Image as ImageIcon,
  Link2,
  PanelRightOpen,
  X,
} from 'lucide-react';
import type {
  PostStatus,
  PostTone,
  ProductAssetSummary,
  ProductType,
} from '../../../types/index.ts';
import { POST_TONES, THUMBNAIL_STYLES } from '../../../utils/posts.ts';
import { extractYouTubeId } from '../../../utils/youtube.ts';
import { api } from '../../../services/api.ts';
import { MarkdownContent } from '../../ui/MarkdownContent.tsx';
import { YouTubeEmbed } from '../YouTubeEmbed.tsx';
import { AgentRailPane, type AgentRailMessage } from '../studio/AgentRailPane.tsx';
import { useAgentPersistence } from '../studio/useAgentPersistence.ts';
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

/**
 * Renders the unified Write canvas (Title + Markdown body) with a slim flat
 * toolbar and collapsible publishing settings drawer.
 */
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
  showCoverUrlInput,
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
  onToggleCoverUrlInput,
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
  const [previewMode, setPreviewMode] = useState(false);
  const [textDir, setTextDir] = useState<'auto' | 'ltr' | 'rtl'>('auto');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [agentWidth, setAgentWidth] = useState(280);
  const [resizingAgent, setResizingAgent] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [stepLabel, setStepLabel] = useState('');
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
  const validYoutubePreview = extractYouTubeId(youtubeUrl);

  /** Handles drag-to-resize on the right-side Writing Agent rail. */
  useEffect(() => {
    if (!resizingAgent) return;
    const onMove = (e: PointerEvent) => {
      const nextWidth = Math.max(240, Math.min(460, window.innerWidth - e.clientX));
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

  /** Streams a prompt to the language-aware Writing Agent with live draft updates. */
  const handleSendToAgent = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? aiPrompt).trim();
    if (!text || generating) return;

    const assistantId = `wa-${Date.now()}`;
    const prevSnapshot = { title, content };
    const historyPayload = agentMessages
      .filter((m) => !m.error && m.text.trim())
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.text }));

    setGenerating(true);
    setStepLabel('Understanding request…');
    onChangeAiPrompt('');
    setAgentMessages((prev) => [
      ...prev.map((m) => ({ ...m, canRevert: false })),
      { id: `wu-${Date.now()}`, role: 'user', text },
      { id: assistantId, role: 'assistant', text: '', tools: [] },
    ]);

    let streamedText = '';
    let streamedReasoning = '';
    const liveTools: string[] = [];
    const liveChanges: NonNullable<AgentRailMessage['changes']> = [];

    const updateAssistant = (patch: Partial<AgentRailMessage>) => {
      setAgentMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, ...patch } : m)));
    };

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await api.aiStreamDraft(
        {
          prompt: text,
          tone,
          currentTitle: title.trim() || undefined,
          currentContent: content.trim() || undefined,
          codeSummary,
          history: historyPayload,
        },
        (ev) => {
          if (ev.type === 'status' && ev.label) {
            setStepLabel(ev.label);
          } else if (ev.type === 'reasoning_delta' && ev.delta) {
            streamedReasoning += ev.delta;
            updateAssistant({ reasoning: streamedReasoning });
          } else if (ev.type === 'text_delta' && ev.delta) {
            streamedText += ev.delta;
            updateAssistant({ text: streamedText });
          } else if (ev.type === 'title_update' && typeof ev.title === 'string') {
            onChangeTitle(ev.title);
          } else if (ev.type === 'content_update' && typeof ev.content === 'string') {
            onChangeContent(ev.content);
            if (ev.streaming && !liveTools.includes('writing post body…')) {
              liveTools.push('writing post body…');
              updateAssistant({ tools: [...liveTools] });
            }
          } else if (ev.type === 'category_update' && ev.category) {
            onChangeCategory(ev.category);
          } else if (ev.type === 'change_diff' && ev.change) {
            liveChanges.push(ev.change);
            updateAssistant({ changes: [...liveChanges] });
          } else if (ev.type === 'tool_done' && ev.detail) {
            const pendingIdx = liveTools.findIndex((t) => t === 'writing post body…');
            if (pendingIdx !== -1 && /post body/i.test(ev.detail)) {
              liveTools[pendingIdx] = ev.detail;
            } else {
              liveTools.push(ev.detail);
            }
            updateAssistant({ tools: [...liveTools] });
          }
        },
        controller.signal
      );

      if (result.changed) {
        setRevertSnapshot(prevSnapshot);
        saveCheckpoint(text, { title: result.title, content: result.content });
        onChangeTitle(result.title);
        onChangeContent(result.content);
        if (result.category) onChangeCategory(result.category);
      }

      updateAssistant({
        text: result.summary || streamedText || (result.changed ? 'Draft updated.' : ''),
        tools: liveTools.length > 0 ? [...liveTools] : result.tools,
        badge: result.changed ? 'Updated' : 'Replied',
        usage: result.usage,
        canRevert: result.changed,
      });
    } catch (err) {
      if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
        updateAssistant({
          text: streamedText || 'Generation stopped.',
          badge: 'Stopped',
          canRevert: false,
        });
      } else {
        updateAssistant({
          text: err instanceof Error ? err.message : 'Unable to reach Writing Agent.',
          error: true,
          canRevert: false,
        });
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setGenerating(false);
      setStepLabel('');
    }
  };

  /** Cancels an in-flight Writing Agent stream immediately. */
  const handleStopAgent = () => {
    abortRef.current?.abort();
  };

  /** Restores the title and body from before the last Writing Agent edit. */
  const handleRevertDraft = () => {
    if (!revertSnapshot) return;
    onChangeTitle(revertSnapshot.title);
    onChangeContent(revertSnapshot.content);
    setRevertSnapshot(null);
    setAgentMessages((prev) => prev.map((m) => ({ ...m, canRevert: false })));
  };

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* Main Left Writing Area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {/* Slim Flat Editor Utility Strip (exact h-9 & px-2.5 to align 1:1 with Code Studio) */}
      <div
        className="relative flex h-9 shrink-0 items-center justify-between gap-2 border-b px-2.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {/* Left: Minimal Cover & Fallback Swatches */}
        <div className="flex items-center gap-1">
          {coverImage && (
            <div
              className="relative h-5 w-8 overflow-hidden rounded-[4px] border"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <img src={coverImage} alt="Cover" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onChangeCoverImage('')}
                aria-label="Remove cover"
                className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/55 text-white opacity-0 transition-opacity hover:opacity-100"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          )}

          <label
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium transition-colors hover:bg-[var(--bg-muted)]"
            style={{ color: 'var(--text-secondary)' }}
            title="Upload cover image"
          >
            <ImageIcon className="h-3 w-3" />
            <span>{coverImage ? 'Cover' : 'Cover'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={onCoverFileChange}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={onToggleCoverUrlInput}
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium transition-colors hover:bg-[var(--bg-muted)]"
            style={{ color: showCoverUrlInput ? 'var(--text-primary)' : 'var(--text-secondary)' }}
            title="Paste cover image URL"
          >
            <Link2 className="h-3 w-3" />
            <span>URL</span>
          </button>

          {galleryImages.length < 4 && (
            <label
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-secondary)' }}
              title="Add preview screenshots (up to 4)"
            >
              <span>+ Gallery{galleryImages.length > 0 ? ` (${galleryImages.length})` : ''}</span>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                onChange={onGalleryFileChange}
                className="hidden"
              />
            </label>
          )}

          <span
            aria-hidden="true"
            className="mx-1 hidden h-3 w-px sm:inline-block"
            style={{ backgroundColor: 'var(--border-hairline)' }}
          />

          {/* Tiny 12px fallback cover dots */}
          <div className="hidden items-center gap-1 sm:flex" title="Fallback cover color">
            {THUMBNAIL_STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                title={st.label}
                aria-label={st.label}
                onClick={() => onChangeThumbnailStyle(st.id)}
                className={`h-3 w-3 cursor-pointer rounded-full bg-gradient-to-br ${st.gradientClass} transition-transform ${
                  thumbnailStyle === st.id
                    ? 'scale-115 ring-1 ring-[var(--accent-brand)] ring-offset-1'
                    : 'opacity-65 hover:opacity-100'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Right: Preview · Settings · Agent (exact h-6 scale matching Code Studio) */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPreviewMode((v) => !v)}
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium transition-colors hover:bg-[var(--bg-muted)]"
            style={{
              backgroundColor: previewMode ? 'var(--bg-muted)' : 'transparent',
              color: previewMode ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <Eye className="h-3 w-3" />
            <span>{previewMode ? 'Edit' : 'Preview'}</span>
          </button>

          <WriteSettingsPopover
            open={settingsOpen}
            onToggle={() => setSettingsOpen((v) => !v)}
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
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <PanelRightOpen className="h-3 w-3" />
              <span>Agent</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Cover URL Input */}
      {showCoverUrlInput && (
        <div
          className="flex items-center gap-2 border-b px-4 py-1.5"
          style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border-hairline)' }}
        >
          <input
            type="url"
            value={coverImage.startsWith('data:') ? '' : coverImage}
            onChange={(e) => onChangeCoverImage(e.target.value)}
            placeholder="Paste cover image URL (https://...)..."
            className="bento-input h-7 flex-1 px-2.5 text-xs"
          />
          <button
            type="button"
            onClick={onToggleCoverUrlInput}
            className="cursor-pointer p-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Gallery Preview Strip (only shown when screenshots exist) */}
      {galleryImages.length > 0 && (
        <div
          className="flex items-center gap-1.5 border-b px-4 py-1.5"
          style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
        >
          {galleryImages.map((img, idx) => (
            <div
              key={idx}
              className="relative h-9 w-14 overflow-hidden rounded-[4px] border"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <img src={img} alt={`Gallery ${idx + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                aria-label={`Remove screenshot ${idx + 1}`}
                onClick={() => onRemoveGalleryImage(idx)}
                className="absolute top-0.5 right-0.5 flex h-3.5 w-3.5 cursor-pointer items-center justify-center rounded-full bg-black/75 text-white"
              >
                <X className="h-2 w-2" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Clean Editorial Writing Surface (multilingual BiDi + crisp Arabic/Latin typography) */}
      <div
        className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-8"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="mx-auto flex h-full max-w-2xl flex-col">
          {previewMode ? (
            <div className="space-y-3" dir={textDir === 'auto' ? undefined : textDir}>
              <h1 dir={textDir} className="editorial-title text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {title || 'Untitled Post'}
              </h1>
              {validYoutubePreview && <YouTubeEmbed url={youtubeUrl} title={title || 'Video preview'} />}
              <MarkdownContent content={content || '_Nothing written yet._'} />
            </div>
          ) : (
            <>
              <input
                type="text"
                dir={textDir}
                value={title}
                onChange={(e) => onChangeTitle(e.target.value)}
                placeholder="Post title…"
                className="editorial-title w-full border-0 border-b bg-transparent pb-2.5 text-xl font-bold outline-none"
                style={{ color: 'var(--text-primary)', borderColor: 'var(--border-hairline)' }}
              />
              <textarea
                dir={textDir}
                value={content}
                onChange={(e) => onChangeContent(e.target.value)}
                placeholder="Write your post, instructions, or notes in Markdown (supports Arabic, Bahasa, English & more)…"
                className="editorial-body mt-3 min-h-[280px] w-full flex-1 resize-none border-0 bg-transparent text-[15px] outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </>
          )}
        </div>
      </div>

      {/* Subtle Bottom Status Strip: BiDi Direction Toggle + Word Count */}
      <div
        className="flex h-7 shrink-0 items-center justify-between border-t px-2.5 text-[10.5px]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-tertiary)',
        }}
      >
        <div className="flex items-center gap-1">
          <span>Direction:</span>
          {(['auto', 'ltr', 'rtl'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setTextDir(d)}
              className="h-5 cursor-pointer rounded-[4px] px-1.5 font-mono text-[10px] uppercase transition-colors"
              style={{
                backgroundColor: textDir === d ? 'var(--bg-muted)' : 'transparent',
                color: textDir === d ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
              title={
                d === 'auto'
                  ? 'Automatic per-paragraph direction (LTR & RTL mixed)'
                  : d === 'ltr'
                  ? 'Force Left-to-Right'
                  : 'Force Right-to-Left (Arabic / Persian / Urdu)'
              }
            >
              {d}
            </button>
          ))}
        </div>
        <span className="font-mono text-[10px]">
          {content.trim() ? content.trim().split(/\s+/).length : 0} words · {content.length} chars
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
            placeholder="Write, edit, paste or drop a web link…"
            emptyHeading={content.trim() ? 'Refine your draft' : 'What are we writing?'}
            emptySubtitle={
              codeSummary?.trim()
                ? 'Connected to Code Studio — drop any web link, ask questions, or draft a post about your game.'
                : 'Drop or paste any web link and the agent will read it to draft structured notes, guides, or posts.'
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
                <span className="font-mono">
                  {content.trim() ? `${content.trim().split(/\s+/).length} words` : 'Empty draft'}
                </span>
                {codeSummary?.trim() && (
                  <span
                    className="rounded-[4px] px-1.5 py-0.2 font-medium"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Game linked
                  </span>
                )}
              </>
            }
            footerTop={
              <div className="flex flex-wrap items-center gap-1">
                {POST_TONES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onChangeTone(t)}
                    className="h-5 cursor-pointer rounded-[4px] px-2 text-[10px] font-medium transition-colors"
                    style={{
                      backgroundColor: tone === t ? 'var(--bg-muted)' : 'transparent',
                      color: tone === t ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
            }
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
