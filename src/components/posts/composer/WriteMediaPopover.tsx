/**
 * @file src/components/posts/composer/WriteMediaPopover.tsx
 * Compact floating Media popover for the Write tab: consolidates cover image
 * upload, paste URL, fallback color swatches, and preview gallery screenshots
 * into a single quiet toolbar trigger so the writing bar stays distraction-free.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useEffect, useRef } from 'react';
import { Image as ImageIcon, Plus, Upload, X } from 'lucide-react';
import { THUMBNAIL_STYLES } from '../../../utils/posts.ts';

export interface WriteMediaPopoverProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  coverImage: string;
  galleryImages: string[];
  thumbnailStyle: string;
  onChangeCoverImage: (next: string) => void;
  onCoverFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onGalleryFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveGalleryImage: (index: number) => void;
  onChangeThumbnailStyle: (next: string) => void;
}

export function WriteMediaPopover({
  open,
  onToggle,
  onClose,
  coverImage,
  galleryImages,
  thumbnailStyle,
  onChangeCoverImage,
  onCoverFileChange,
  onGalleryFileChange,
  onRemoveGalleryImage,
  onChangeThumbnailStyle,
}: WriteMediaPopoverProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const mediaCount = (coverImage ? 1 : 0) + galleryImages.length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={onToggle}
        title="Cover image & gallery"
        className="inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-[5px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
        style={{
          backgroundColor: open ? 'var(--bg-muted)' : 'transparent',
          color: open || coverImage ? 'var(--text-primary)' : 'var(--text-secondary)',
        }}
      >
        {coverImage ? (
          <img
            src={coverImage}
            alt=""
            className="h-3.5 w-5 rounded-[2px] object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <ImageIcon className="h-3 w-3" />
        )}
        <span>Media{mediaCount > 0 ? ` (${mediaCount})` : ''}</span>
      </button>

      {open && (
        <div
          className="bento-select-popover absolute top-8 right-0 z-30 w-[300px] max-w-[calc(100vw-2rem)] space-y-3 p-3.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
          }}
        >
          {/* Cover Preview & Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Cover image
              </span>
              {coverImage && (
                <button
                  type="button"
                  onClick={() => onChangeCoverImage('')}
                  className="cursor-pointer text-[10.5px] transition-colors hover:underline"
                  style={{ color: 'var(--text-tertiary)' }}
                >
                  Remove
                </button>
              )}
            </div>

            {coverImage && (
              <div
                className="relative aspect-[16/9] w-full overflow-hidden rounded-[6px] border"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <img
                  src={coverImage}
                  alt="Cover preview"
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <label
                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 text-[11px] font-medium transition-colors hover:bg-[var(--bg-muted)]"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <Upload className="h-3 w-3" />
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={onCoverFileChange}
                  className="hidden"
                />
              </label>
              <input
                type="url"
                value={coverImage.startsWith('data:') ? '' : coverImage}
                onChange={(e) => onChangeCoverImage(e.target.value)}
                placeholder="Or paste image URL…"
                className="bento-input h-7 min-w-0 flex-1 px-2 text-[11.5px]"
              />
            </div>
          </div>

          {/* Fallback Cover Swatches */}
          <div
            className="flex items-center justify-between border-t pt-2.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Fallback cover
            </span>
            <div className="flex items-center gap-1.5">
              {THUMBNAIL_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  title={st.label}
                  aria-label={st.label}
                  onClick={() => onChangeThumbnailStyle(st.id)}
                  className={`h-4 w-4 cursor-pointer rounded-full bg-gradient-to-br ${st.gradientClass} transition-transform ${
                    thumbnailStyle === st.id
                      ? 'scale-110 ring-2 ring-[var(--accent-brand)] ring-offset-1'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Gallery Screenshots */}
          <div
            className="space-y-2 border-t pt-2.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Screenshots ({galleryImages.length}/4)
              </span>
              {galleryImages.length < 4 && (
                <label
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium transition-colors hover:opacity-80"
                  style={{ color: 'var(--accent-brand)' }}
                >
                  <Plus className="h-3 w-3" />
                  <span>Add</span>
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    onChange={onGalleryFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {galleryImages.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5">
                {galleryImages.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-[4/3] overflow-hidden rounded-[4px] border"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <img
                      src={img}
                      alt={`Gallery ${idx + 1}`}
                      className="h-full w-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <button
                      type="button"
                      aria-label={`Remove screenshot ${idx + 1}`}
                      onClick={() => onRemoveGalleryImage(idx)}
                      className="absolute top-0.5 right-0.5 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full bg-black/75 text-white"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
