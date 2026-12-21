/**
 * @file src/components/posts/composer/PublishModal.tsx
 * Unified Publish & Product Details dialog shared by both Write and Code Studio.
 * Automatically detects whether the user is publishing Writing only, Game only,
 * or Writing + Game together, and lets them edit title, description, cover,
 * visibility, category, and Free/Paid pricing in one clean place.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useEffect, useRef } from 'react';
import {
  CheckCircle2,
  Code2,
  Image as ImageIcon,
  PenLine,
  Timer,
  X,
} from 'lucide-react';
import type { PostStatus, ProductType } from '../../../types/index.ts';
import { POST_CATEGORIES, THUMBNAIL_STYLES } from '../../../utils/posts.ts';
import { PRODUCT_TYPE_META, PRODUCT_TYPE_ORDER } from '../../../utils/products.ts';
import { BentoSelect } from '../../ui/BentoSelect.tsx';

export interface PublishModalProps {
  open: boolean;
  isEditing: boolean;
  submitting: boolean;
  error: string;
  hasWriting: boolean;
  hasCode: boolean;
  title: string;
  content: string;
  productType: ProductType;
  category: string;
  status: PostStatus;
  genre: string;
  coverImage: string;
  thumbnailStyle: string;
  isPaid: boolean;
  price: string;
  freePreviewSeconds: number;
  preview: string;
  isFeatured: boolean;
  onClose: () => void;
  onPublish: () => void;
  onJumpToTab: (tab: 'write' | 'code') => void;
  onChangeTitle: (next: string) => void;
  onChangeContent: (next: string) => void;
  onChangeProductType: (next: ProductType) => void;
  onChangeCategory: (next: string) => void;
  onChangeStatus: (next: PostStatus) => void;
  onChangeGenre: (next: string) => void;
  onChangeCoverImage: (next: string) => void;
  onCoverFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onChangeThumbnailStyle: (next: string) => void;
  onChangeIsPaid: (next: boolean) => void;
  onChangePrice: (next: string) => void;
  onChangeFreePreviewSeconds: (next: number) => void;
  onChangePreview: (next: string) => void;
  onChangeIsFeatured: (next: boolean) => void;
}

/**
 * Renders the unified Publish modal so users can publish a pure post, a pure
 * game, or a post + game bundle together with full details from either tab.
 */
export function PublishModal({
  open,
  isEditing,
  submitting,
  error,
  hasWriting,
  hasCode,
  title,
  content,
  productType,
  category,
  status,
  genre,
  coverImage,
  thumbnailStyle,
  isPaid,
  price,
  freePreviewSeconds,
  preview,
  isFeatured,
  onClose,
  onPublish,
  onJumpToTab,
  onChangeTitle,
  onChangeContent,
  onChangeProductType,
  onChangeCategory,
  onChangeStatus,
  onChangeGenre,
  onChangeCoverImage,
  onCoverFileChange,
  onChangeThumbnailStyle,
  onChangeIsPaid,
  onChangePrice,
  onChangeFreePreviewSeconds,
  onChangePreview,
  onChangeIsFeatured,
}: PublishModalProps) {
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (!title.trim()) titleInputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose, title]);

  if (!open) return null;

  const bundleMode: 'both' | 'write' | 'game' | 'empty' =
    hasWriting && hasCode
      ? 'both'
      : hasCode
      ? 'game'
      : hasWriting
      ? 'write'
      : 'empty';

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const primaryLabel = submitting
    ? 'Saving…'
    : isEditing
    ? 'Save Changes'
    : bundleMode === 'both'
    ? 'Publish Post & Game'
    : bundleMode === 'game'
    ? 'Publish Game'
    : 'Publish Post';

  const canPublish = Boolean(title.trim() && (hasWriting || hasCode));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Publish details"
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-[10px] border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {isEditing ? 'Save & Update' : 'Ready to Publish'}
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {bundleMode === 'both'
                ? 'Publishes your writing and playable Code Studio game together.'
                : bundleMode === 'game'
                ? 'Publishes your playable game. Add an optional description below.'
                : bundleMode === 'write'
                ? 'Publishes your article. Code Studio is empty and will be skipped.'
                : 'Add writing or build a game in Code Studio before publishing.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close publish dialog"
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] hover:bg-[var(--bg-muted)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
          {/* What's Included Strip */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onJumpToTab('write');
              }}
              className="flex cursor-pointer items-center justify-between rounded-[7px] border px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-muted)]"
              style={{
                backgroundColor: hasWriting ? 'var(--bg-canvas)' : 'transparent',
                borderColor: hasWriting ? 'var(--border-strong)' : 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-2">
                <PenLine className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                <div>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Writing
                  </div>
                  <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                    {hasWriting ? `${wordCount} words` : 'Optional'}
                  </div>
                </div>
              </div>
              {hasWriting && (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--status-success)' }} />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onJumpToTab('code');
              }}
              className="flex cursor-pointer items-center justify-between rounded-[7px] border px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-muted)]"
              style={{
                backgroundColor: hasCode ? 'var(--bg-canvas)' : 'transparent',
                borderColor: hasCode ? 'var(--border-strong)' : 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-2">
                <Code2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                <div>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Playable Game
                  </div>
                  <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                    {hasCode ? 'Ready to bundle' : 'None attached'}
                  </div>
                </div>
              </div>
              {hasCode && (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--status-success)' }} />
              )}
            </button>
          </div>

          {error && (
            <div
              className="rounded-[6px] border px-2.5 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                borderColor: 'rgba(239, 68, 68, 0.25)',
                color: 'var(--status-error)',
              }}
            >
              {error}
            </div>
          )}

          {/* Title & Description */}
          <div className="space-y-2.5">
            <div>
              <label
                className="mb-1 block text-[11px] font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                Title <span style={{ color: 'var(--status-error)' }}>*</span>
              </label>
              <input
                ref={titleInputRef}
                type="text"
                value={title}
                onChange={(e) => onChangeTitle(e.target.value)}
                placeholder={hasCode ? 'Give your game a crisp title…' : 'Post title…'}
                className="bento-input h-8 w-full px-2.5 text-xs font-medium"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {hasCode ? 'Description / Post Body' : 'Post Body'}
                </label>
                <span className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                  {hasCode && !hasWriting ? 'Optional for games' : `${wordCount} words`}
                </span>
              </div>
              <textarea
                rows={3}
                value={content}
                onChange={(e) => onChangeContent(e.target.value)}
                placeholder={
                  hasCode
                    ? 'Share what this game is about, how to play, and controls…'
                    : 'Write your post content in Markdown…'
                }
                className="bento-input w-full resize-y p-2.5 text-xs leading-relaxed"
              />
            </div>
          </div>

          {/* Cover & Fallback Color */}
          <div
            className="flex items-center justify-between gap-3 rounded-[7px] border px-2.5 py-2"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center gap-2.5">
              {coverImage ? (
                <div
                  className="relative h-9 w-14 overflow-hidden rounded-[5px] border"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <img src={coverImage} alt="Cover" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => onChangeCoverImage('')}
                    aria-label="Remove cover"
                    className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/55 text-white opacity-0 transition-opacity hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <div
                  className="flex h-9 w-14 items-center justify-center rounded-[5px] border"
                  style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-tertiary)' }}
                >
                  <ImageIcon className="h-4 w-4" />
                </div>
              )}
              <div>
                <div className="text-[11px] font-medium" style={{ color: 'var(--text-primary)' }}>
                  {coverImage ? 'Cover image set' : 'Cover image'}
                </div>
                <div className="mt-1 flex items-center gap-1">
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
            </div>
            <label
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[5px] border px-2.5 text-[11px] font-medium hover:bg-[var(--bg-muted)]"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            >
              <ImageIcon className="h-3 w-3" />
              <span>{coverImage ? 'Replace' : 'Upload'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={onCoverFileChange}
                className="hidden"
              />
            </label>
          </div>

          {/* Classification Grid */}
          <div className="grid grid-cols-2 gap-2">
            <BentoSelect
              size="sm"
              ariaLabel="Format"
              value={productType}
              onChange={(v) => onChangeProductType(v as ProductType)}
              options={PRODUCT_TYPE_ORDER.map((t) => ({
                value: t,
                label: PRODUCT_TYPE_META[t].label,
              }))}
            />
            <BentoSelect
              size="sm"
              ariaLabel="Category"
              value={category}
              onChange={onChangeCategory}
              options={POST_CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
            <BentoSelect
              size="sm"
              ariaLabel="Visibility"
              value={status}
              onChange={(v) => onChangeStatus(v as PostStatus)}
              options={[
                { value: 'public', label: 'Public' },
                { value: 'private', label: 'Private' },
              ]}
            />
            <input
              type="text"
              value={genre}
              onChange={(e) => onChangeGenre(e.target.value)}
              placeholder="Badge / Genre (optional)"
              className="bento-input h-8 px-2 text-xs"
            />
          </div>

          {/* Pricing & Glimpse */}
          <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChangeIsPaid(false)}
                  className="h-6 cursor-pointer rounded-[5px] border px-2.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: !isPaid ? 'var(--accent-ink)' : 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: !isPaid ? 'var(--text-inverse)' : 'var(--text-primary)',
                  }}
                >
                  Free
                </button>
                <button
                  type="button"
                  onClick={() => onChangeIsPaid(true)}
                  className="h-6 cursor-pointer rounded-[5px] border px-2.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: isPaid ? 'var(--paypal-blue)' : 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: isPaid ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  Paid
                </button>
              </div>
              {isPaid && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    USD
                  </span>
                  <input
                    type="number"
                    step="0.50"
                    min="0.50"
                    value={price}
                    onChange={(e) => onChangePrice(e.target.value)}
                    aria-label="Price in USD"
                    className="bento-input h-6 w-20 px-2 font-mono text-xs tabular-nums"
                  />
                </div>
              )}
            </div>

            {isPaid && (
              <>
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Timer className="h-3 w-3" />
                    <span>Free Glimpse</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {[0, 10, 20, 30].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onChangeFreePreviewSeconds(sec)}
                        className="h-5 cursor-pointer rounded-[4px] border px-1.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor:
                            freePreviewSeconds === sec ? 'var(--accent-ink)' : 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                          color:
                            freePreviewSeconds === sec ? 'var(--text-inverse)' : 'var(--text-primary)',
                        }}
                      >
                        {sec === 0 ? 'Off' : `${sec}s`}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  value={preview}
                  onChange={(e) => onChangePreview(e.target.value)}
                  placeholder="Public teaser shown before unlock…"
                  className="bento-input h-7 w-full px-2 text-xs"
                />
              </>
            )}

            <label
              className="flex cursor-pointer items-center gap-2 pt-1 text-[11px] font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => onChangeIsFeatured(e.target.checked)}
              />
              <span>Feature as Lead Story</span>
            </label>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className="flex items-center justify-between border-t px-4 py-2.5"
          style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-7 cursor-pointer rounded-[5px] px-2.5 text-xs font-medium hover:bg-[var(--bg-muted)] disabled:opacity-50"
            style={{ color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onPublish}
            disabled={submitting || !canPublish}
            className="inline-flex h-7 cursor-pointer items-center rounded-[5px] px-3.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent-ink)',
              color: 'var(--text-inverse)',
            }}
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
