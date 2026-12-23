/**
 * @file src/components/posts/PostCreatorModal.tsx
 * Full-screen 2-tab Post Studio shell (`Write` · `Code Studio`).
 * Locked parallel to the activity bar and below the desktop titlebar with a
 * rigid 3-column flat top dock so typing never shifts header controls.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { api } from '../../services/api.ts';
import type {
  Post,
  PostStatus,
  PostTone,
  ProductAssetSummary,
  ProductType,
  StudioProjectFiles,
} from '../../types/index.ts';
import {
  DEFAULT_FREE_PREVIEW_SECONDS,
  EMPTY_STUDIO_FILES,
  extractProjectFromHtml,
  hasStudioCode,
} from '../../utils/codeCompiler.ts';
import { loadLocalStudioDraft } from '../../utils/studioDrafts.ts';
import { summarizeStudioArchitecture } from '../../utils/studioTools.ts';
import { canManagePosts, isAdmin } from '../../utils/roles.ts';
import { CodeStudioPanel } from './CodeStudioPanel.tsx';
import { ThemesGalleryPanel } from './studio/ThemesGalleryPanel.tsx';
import {
  applySceneThemeToProject,
  type CompanionSceneSpec,
} from '../../utils/companionScenes.ts';
import {
  ComposerWriteTab,
  type PendingUploadFile,
} from './composer/ComposerWriteTab.tsx';
import { PublishModal } from './composer/PublishModal.tsx';
import { publishStudioProduct } from './composer/publishProduct.ts';
import { StudioTopDock, type StudioTab } from './composer/StudioTopDock.tsx';
import {
  buildInitialStudioSnapshot,
  useStudioDraftAutosave,
  type StudioDraftSnapshot,
} from './composer/useStudioDraftAutosave.ts';

const STUDIO_TAB_STORAGE_KEY = 'companion_studio_active_tab';

/** Loads the last-used studio tab so reopening stays where you left off. */
function readSavedStudioTab(): StudioTab {
  if (typeof window === 'undefined') return 'write';
  try {
    const saved = window.localStorage.getItem(STUDIO_TAB_STORAGE_KEY);
    if (saved === 'write' || saved === 'code' || saved === 'themes') return saved;
  } catch {
    // Ignore storage restrictions
  }
  return 'write';
}

export interface PostCreatorModalProps {
  open: boolean;
  initialPost?: Post | null;
  onClose: () => void;
  onSaved: (post: Post) => void;
  /** Registers a synchronous flush-and-autosave handler invoked before sidebar/dock navigation closes the Studio. */
  registerExitHandler?: (handler: (() => void) | null) => void;
}

/**
 * Full-screen 2-tab composer overlay with a top dock switcher for Write and
 * Code Studio, plus continuous auto-draft protection.
 */
export function PostCreatorModal({
  open,
  initialPost,
  onClose,
  onSaved,
  registerExitHandler,
}: PostCreatorModalProps) {
  const { notify } = useNotifications();
  const { user } = useAuth();
  const canUseAi = isAdmin(user);
  const canSaveToServer = canManagePosts(user);

  const [activeTab, setActiveTab] = useState<StudioTab>(readSavedStudioTab);

  /** Updates the active tab and remembers it in localStorage. */
  const selectTab = useCallback((tab: StudioTab) => {
    setActiveTab(tab);
    try {
      window.localStorage.setItem(STUDIO_TAB_STORAGE_KEY, tab);
    } catch {
      // Ignore storage restrictions
    }
  }, []);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<string>('Study Notes');
  const [tone, setTone] = useState<PostTone>('Professional');
  const [thumbnailStyle, setThumbnailStyle] = useState<string>('solid-dark');
  const [coverImage, setCoverImage] = useState('');
  const [showCoverUrlInput, setShowCoverUrlInput] = useState(false);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [status, setStatus] = useState<PostStatus>('public');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [price, setPrice] = useState('4.99');
  const [freePreviewSeconds, setFreePreviewSeconds] = useState<number>(DEFAULT_FREE_PREVIEW_SECONDS);
  const [productType, setProductType] = useState<ProductType>('article');
  const [preview, setPreview] = useState('');
  const [gameUrl, setGameUrl] = useState('');
  const [genre, setGenre] = useState('');

  const [studioFiles, setStudioFiles] = useState<StudioProjectFiles>({ ...EMPTY_STUDIO_FILES });
  const [studioAutoRunSeq, setStudioAutoRunSeq] = useState(0);
  const [interactiveLabel, setInteractiveLabel] = useState('');
  const [pendingFile, setPendingFile] = useState<PendingUploadFile | null>(null);
  const [existingAssets, setExistingAssets] = useState<ProductAssetSummary[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [loadedInteractiveAssetId, setLoadedInteractiveAssetId] = useState<string | null>(null);
  const [interactiveDirty, setInteractiveDirty] = useState(false);

  const [showAiDrawer, setShowAiDrawer] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [publishOpen, setPublishOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const coverImageRef = useRef(coverImage);
  coverImageRef.current = coverImage;

  const applySnapshot = useCallback((snap: StudioDraftSnapshot) => {
    setTitle(snap.title);
    setContent(snap.content);
    setCategory(snap.category);
    setTone(snap.tone);
    setThumbnailStyle(snap.thumbnailStyle);
    setCoverImage(snap.coverImage);
    setGalleryImages(snap.galleryImages);
    setYoutubeUrl(snap.youtubeUrl);
    setStatus(snap.status);
    setIsFeatured(snap.isFeatured);
    setIsPaid(snap.isPaid);
    setPrice(snap.price);
    setFreePreviewSeconds(snap.freePreviewSeconds);
    setAiPrompt(snap.aiPrompt);
    setProductType(snap.productType);
    setPreview(snap.preview);
    setGameUrl(snap.gameUrl);
    setGenre(snap.genre);
    setStudioFiles({ ...snap.studioFiles });
    setInteractiveLabel(snap.interactiveLabel);
  }, []);

  const draftSnapshot = useMemo<StudioDraftSnapshot>(
    () => ({
      title,
      content,
      category,
      tone,
      thumbnailStyle,
      coverImage,
      galleryImages,
      youtubeUrl,
      status,
      isFeatured,
      isPaid,
      price,
      freePreviewSeconds,
      productType,
      preview,
      gameUrl,
      genre,
      studioFiles,
      interactiveLabel,
      aiPrompt,
    }),
    [
      title, content, category, tone, thumbnailStyle, coverImage, galleryImages,
      youtubeUrl, status, isFeatured, isPaid, price, freePreviewSeconds,
      productType, preview, gameUrl, genre, studioFiles, interactiveLabel, aiPrompt,
    ]
  );

  const {
    autoSaveState,
    restoredFromLocal,
    initializeSession,
    updateBaselineIfUntouched,
    markExplicitlySaved,
    clearRestoredFlag,
    flushDraftOnExit,
  } = useStudioDraftAutosave({
    open,
    initialPost,
    canSaveToServer,
    snapshot: draftSnapshot,
    interactiveDirty,
    loadedInteractiveAssetId,
    existingAssets,
    pendingFile,
    onSaved,
    notify,
    registerExitHandler,
  });

  /** Hydrates composer fields when opening for a new creation or editing an existing post. */
  useEffect(() => {
    if (!open) return;
    setError('');
    setShowAiDrawer(false);
    setPublishOpen(false);
    setLoadedInteractiveAssetId(null);
    setPendingFile(null);
    setExistingAssets([]);

    const baseline = buildInitialStudioSnapshot(initialPost);
    const recovered = loadLocalStudioDraft(initialPost?.id);
    if (recovered) {
      applySnapshot(recovered);
      setInteractiveDirty(hasStudioCode(recovered.studioFiles));
      initializeSession(baseline, true);
    } else {
      applySnapshot(baseline);
      setInteractiveDirty(false);
      initializeSession(baseline, false);
    }

    if (!initialPost) {
      setLoadingAssets(false);
      return;
    }

    const savedStudioFiles = initialPost.metadata?.studioFiles;
    setLoadingAssets(true);
    let cancelled = false;
    api
      .listPostAssets(initialPost.id)
      .then(async (res) => {
        if (cancelled) return;
        setExistingAssets(res.assets);
        const primaryInteractive = res.assets.find((a) => a.assetKind === 'interactive_html');
        if (primaryInteractive) {
          setLoadedInteractiveAssetId(primaryInteractive.id);
          if (!recovered) {
            setInteractiveLabel(primaryInteractive.label);
            if (!savedStudioFiles) {
              try {
                const access = await api.getPostAssetAccess(initialPost.id, primaryInteractive.id);
                if (!cancelled && access.html) {
                  const extracted = extractProjectFromHtml(access.html);
                  setStudioFiles(extracted);
                  setInteractiveDirty(false);
                  updateBaselineIfUntouched({
                    ...baseline,
                    studioFiles: extracted,
                    interactiveLabel: primaryInteractive.label,
                  });
                }
              } catch {
                // Keep asset listed even if preview fetch fails
              }
            } else {
              updateBaselineIfUntouched({
                ...baseline,
                interactiveLabel: primaryInteractive.label,
              });
            }
          }
        }
      })
      .catch(() => {
        if (!cancelled) setExistingAssets([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingAssets(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, initialPost, applySnapshot, initializeSession, updateBaselineIfUntouched]);

  /** Flushes any unsaved work as a draft before closing via Back. */
  const handleBackClose = useCallback(() => {
    flushDraftOnExit();
    onClose();
  }, [flushDraftOnExit, onClose]);

  /** Discards a locally recovered draft and restores clean initial fields. */
  const handleDiscardRestoredDraft = useCallback(() => {
    const clean = buildInitialStudioSnapshot(initialPost);
    applySnapshot(clean);
    setInteractiveDirty(false);
    clearRestoredFlag(clean);
    notify('Draft discarded', 'Restored clean studio state.', 'info');
  }, [initialPost, applySnapshot, clearRestoredFlag, notify]);

  /** Stores a live canvas/DOM snapshot from Code Studio as the post cover image. */
  const handleCaptureCover = useCallback(
    (dataUrl: string, auto: boolean) => {
      if (auto && coverImageRef.current.trim()) return;
      setCoverImage(dataUrl);
      if (!auto) {
        notify('Cover captured', 'Live preview snapshot set as your cover image.', 'success');
      }
    },
    [notify]
  );

  /** Updates the 3-file Code Studio state, marks dirty, and auto-selects game type if still article. */
  const handleStudioFilesChange = useCallback((next: StudioProjectFiles) => {
    setStudioFiles(next);
    setInteractiveDirty(true);
    if (hasStudioCode(next)) {
      setProductType((prev) => (prev === 'article' ? 'game' : prev));
    }
  }, []);

  if (!open) return null;

  const hasCode = hasStudioCode(studioFiles);
  const hasWriting = Boolean(content.trim());
  const bundleLabel =
    hasWriting && hasCode ? 'Post + Game' : hasCode ? 'Game' : hasWriting ? 'Post' : '';

  const codeSummary = useMemo(
    () =>
      hasCode
        ? [
            summarizeStudioArchitecture(studioFiles),
            studioFiles.html.trim()
              ? `--- index.html ---\n${studioFiles.html.trim().slice(0, 900)}`
              : '',
            studioFiles.js.trim()
              ? `--- script.js ---\n${studioFiles.js.trim().slice(0, 2200)}`
              : '',
          ]
            .filter(Boolean)
            .join('\n\n')
        : undefined,
    [hasCode, studioFiles]
  );

  /** Reads a local cover image file (<= 2.5 MB) as a data URL. */
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      setError('Cover image must be under 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverImage(reader.result);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  /** Reads up to 4 gallery screenshots (<= 2 MB each) as data URLs. */
  const handleGalleryFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, Math.max(0, 4 - galleryImages.length));
    e.target.value = '';
    for (const file of files) {
      if (file.size > 2 * 1024 * 1024) {
        setError('Each gallery screenshot must be under 2 MB.');
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setGalleryImages((prev) => (prev.length < 4 ? [...prev, reader.result as string] : prev));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  /** Stages a protected downloadable attachment (ZIP/Audio/PDF <= 4 MB). */
  const handleProtectedAssetFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('Protected download file must be under 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingFile({
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64: reader.result,
        });
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  /** Detaches an already-uploaded asset from an existing post. */
  const handleDeleteExistingAsset = async (assetId: string) => {
    if (!initialPost) return;
    try {
      await api.deletePostAsset(initialPost.id, assetId);
      setExistingAssets((prev) => prev.filter((a) => a.id !== assetId));
      if (loadedInteractiveAssetId === assetId) {
        setLoadedInteractiveAssetId(null);
        setStudioFiles({ ...EMPTY_STUDIO_FILES });
        setInteractiveLabel('');
        setInteractiveDirty(false);
      }
      notify('Asset removed', 'Protected file detached from this product.', 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove asset.');
    }
  };

  /** Validates fields, compiles Code Studio files, and saves/publishes the product. */
  const handleSubmit = async (e?: React.FormEvent, overrideStatus?: PostStatus) => {
    if (e) e.preventDefault();
    const effectiveStatus: PostStatus = overrideStatus || status;
    const isDraftSave = overrideStatus === 'private';
    const effectiveTitle = title.trim() || (isDraftSave ? 'Untitled Draft' : '');
    if (!effectiveTitle) {
      setPublishOpen(true);
      setError('Please enter a title before publishing.');
      return;
    }
    if (!hasWriting && !hasCode) {
      if (!isDraftSave) setPublishOpen(true);
      setError('Add writing or build a game in Code Studio before saving.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const savedPost = await publishStudioProduct({
        initialPost, title: effectiveTitle, content, aiPrompt, tone, category, thumbnailStyle,
        coverImage, galleryImages, youtubeUrl, status: effectiveStatus, isPaid, price,
        freePreviewSeconds, isFeatured, productType, preview, gameUrl, genre, hasCode,
        studioFiles, interactiveDirty, interactiveLabel, loadedInteractiveAssetId,
        existingAssets, pendingFile,
      });
      notify(
        isDraftSave
          ? 'Draft saved'
          : initialPost
          ? 'Product updated'
          : hasWriting && hasCode
          ? 'Post & Game published'
          : hasCode
          ? 'Game published'
          : 'Article published',
        isDraftSave
          ? `"${savedPost.title}" saved as a draft.`
          : `"${savedPost.title}" has been saved.`,
        'success'
      );
      markExplicitlySaved();
      setPublishOpen(false);
      onSaved(savedPost);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={initialPost ? 'Edit Post' : 'New Post'}
      className="composer-shell bento-view-enter flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <StudioTopDock
        activeTab={activeTab}
        hasWriting={hasWriting}
        hasCode={hasCode}
        bundleLabel={bundleLabel}
        isPaid={isPaid}
        price={price}
        isEditing={Boolean(initialPost)}
        submitting={submitting}
        restoredFromLocal={restoredFromLocal}
        autoSaveState={autoSaveState}
        onSelectTab={selectTab}
        onBack={handleBackClose}
        onDiscardDraft={handleDiscardRestoredDraft}
        onSaveDraft={() => void handleSubmit(undefined, 'private')}
        onOpenPublish={() => {
          setError('');
          setPublishOpen(true);
        }}
      />

      {/* Error banner */}
      {error && (
        <div
          className="flex items-center justify-between border-b px-4 py-2 text-xs font-medium"
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.08)',
            borderColor: 'rgba(239, 68, 68, 0.25)',
            color: 'var(--status-error)',
          }}
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            className="cursor-pointer p-0.5"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Keep both panels mounted so switching preserves scroll & live game state */}
      <div className={activeTab === 'write' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
        <ComposerWriteTab
          postId={initialPost?.id}
          productType={productType}
          title={title}
          content={content}
          tone={tone}
          category={category}
          status={status}
          genre={genre}
          coverImage={coverImage}
          showCoverUrlInput={showCoverUrlInput}
          galleryImages={galleryImages}
          thumbnailStyle={thumbnailStyle}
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
          canUseAi={canUseAi}
          showAiDrawer={showAiDrawer}
          aiPrompt={aiPrompt}
          codeSummary={codeSummary}
          onChangeProductType={setProductType}
          onChangeTitle={setTitle}
          onChangeContent={setContent}
          onChangeTone={setTone}
          onChangeCategory={setCategory}
          onChangeStatus={setStatus}
          onChangeGenre={setGenre}
          onChangeCoverImage={setCoverImage}
          onToggleCoverUrlInput={() => setShowCoverUrlInput((v) => !v)}
          onCoverFileChange={handleImageFileChange}
          onGalleryFileChange={handleGalleryFileChange}
          onRemoveGalleryImage={(idx) =>
            setGalleryImages((prev) => prev.filter((_, i) => i !== idx))
          }
          onChangeThumbnailStyle={setThumbnailStyle}
          onChangeYoutubeUrl={setYoutubeUrl}
          onChangeIsPaid={setIsPaid}
          onChangePrice={setPrice}
          onChangeFreePreviewSeconds={setFreePreviewSeconds}
          onChangePreview={setPreview}
          onChangeGameUrl={setGameUrl}
          onProtectedAssetFileChange={handleProtectedAssetFileChange}
          onClearPendingFile={() => setPendingFile(null)}
          onDeleteExistingAsset={(id) => void handleDeleteExistingAsset(id)}
          onChangeIsFeatured={setIsFeatured}
          onToggleAiDrawer={() => setShowAiDrawer((v) => !v)}
          onChangeAiPrompt={setAiPrompt}
        />
      </div>

      <div className={activeTab === 'code' ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'hidden'}>
        <CodeStudioPanel
          postId={initialPost?.id}
          title={title}
          postBody={content}
          productType={productType}
          files={studioFiles}
          autoRunSeq={studioAutoRunSeq}
          canUseAi={canUseAi}
          onChangeFiles={handleStudioFilesChange}
          onSuggestTitle={(suggested) => {
            if (!title.trim()) setTitle(suggested);
          }}
          onUpdatePost={(patch) => {
            if (typeof patch.title === 'string' && patch.title.trim()) setTitle(patch.title.trim());
            if (typeof patch.category === 'string' && patch.category.trim()) setCategory(patch.category.trim());
            if (typeof patch.content === 'string') setContent(patch.content);
          }}
          onOpenWriteTab={() => selectTab('write')}
          onCaptureCover={handleCaptureCover}
          onNotify={notify}
        />
      </div>

      <div className={activeTab === 'themes' ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'hidden'}>
        <ThemesGalleryPanel
          active={activeTab === 'themes'}
          onApplyToStudio={(scene: CompanionSceneSpec) => {
            const { files: nextFiles, createdStarter } = applySceneThemeToProject(studioFiles, scene);
            handleStudioFilesChange(nextFiles);
            if (createdStarter && !title.trim()) setTitle(scene.name);
            selectTab('code');
            setStudioAutoRunSeq((n) => n + 1);
            notify(
              createdStarter ? `${scene.name} starter ready` : `Applied ${scene.name}`,
              createdStarter
                ? 'Loaded and started a playable canvas with this live animated environment.'
                : 'Applied this live animated environment and refreshed the preview automatically.',
              'success'
            );
          }}
          onNotify={notify}
        />
      </div>

      <PublishModal
        open={publishOpen}
        isEditing={Boolean(initialPost)}
        submitting={submitting}
        error={error}
        hasWriting={hasWriting}
        hasCode={hasCode}
        title={title}
        content={content}
        productType={productType}
        category={category}
        status={status}
        genre={genre}
        coverImage={coverImage}
        thumbnailStyle={thumbnailStyle}
        isPaid={isPaid}
        price={price}
        freePreviewSeconds={freePreviewSeconds}
        preview={preview}
        isFeatured={isFeatured}
        onClose={() => setPublishOpen(false)}
        onPublish={() => void handleSubmit()}
        onJumpToTab={selectTab}
        onChangeTitle={setTitle}
        onChangeContent={setContent}
        onChangeProductType={setProductType}
        onChangeCategory={setCategory}
        onChangeStatus={setStatus}
        onChangeGenre={setGenre}
        onChangeCoverImage={setCoverImage}
        onCoverFileChange={handleImageFileChange}
        onChangeThumbnailStyle={setThumbnailStyle}
        onChangeIsPaid={setIsPaid}
        onChangePrice={setPrice}
        onChangeFreePreviewSeconds={setFreePreviewSeconds}
        onChangePreview={setPreview}
        onChangeIsFeatured={setIsFeatured}
      />
    </div>
  );
}
