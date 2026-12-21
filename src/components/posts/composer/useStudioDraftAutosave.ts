/**
 * @file src/components/posts/composer/useStudioDraftAutosave.ts
 * Auto-saves Post Studio (Write + Code Studio) drafts continuously to localStorage
 * and automatically persists private drafts to the server when the user navigates
 * away (e.g. clicking Settings, Feed, Store, Work, Profile, Back, or Command Palette)
 * or closes/refreshes the window.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Post, PostTone, ProductAssetSummary } from '../../../types/index.ts';
import {
  DEFAULT_FREE_PREVIEW_SECONDS,
  EMPTY_STUDIO_FILES,
  hasStudioCode,
} from '../../../utils/codeCompiler.ts';
import {
  clearLocalStudioDraft,
  hasDraftContent,
  saveLocalStudioDraft,
  type StudioLocalDraft,
} from '../../../utils/studioDrafts.ts';
import { publishStudioProduct } from './publishProduct.ts';
import type { PendingUploadFile } from './WriteSettingsPopover.tsx';

export type StudioDraftSnapshot = Omit<StudioLocalDraft, 'updatedAt'>;

/** Builds a clean Studio snapshot from an existing post or blank defaults. */
export function buildInitialStudioSnapshot(initialPost?: Post | null): StudioDraftSnapshot {
  if (!initialPost) {
    return {
      title: '',
      content: '',
      category: 'Study Notes',
      tone: 'Professional',
      thumbnailStyle: 'solid-dark',
      coverImage: '',
      galleryImages: [],
      youtubeUrl: '',
      status: 'public',
      isFeatured: false,
      isPaid: false,
      price: '4.99',
      freePreviewSeconds: DEFAULT_FREE_PREVIEW_SECONDS,
      productType: 'article',
      preview: '',
      gameUrl: '',
      genre: '',
      studioFiles: { ...EMPTY_STUDIO_FILES },
      interactiveLabel: '',
      aiPrompt: '',
    };
  }
  const savedStudioFiles = initialPost.metadata?.studioFiles;
  const hasSavedFiles =
    savedStudioFiles &&
    typeof savedStudioFiles === 'object' &&
    (typeof savedStudioFiles.html === 'string' ||
      typeof savedStudioFiles.css === 'string' ||
      typeof savedStudioFiles.js === 'string');

  return {
    title: initialPost.title,
    content: initialPost.content,
    category: initialPost.category || 'Study Notes',
    tone: (initialPost.tone as PostTone) || 'Professional',
    thumbnailStyle: initialPost.thumbnailStyle || 'solid-dark',
    coverImage: initialPost.coverImage || '',
    galleryImages: Array.isArray(initialPost.metadata?.galleryImages)
      ? initialPost.metadata.galleryImages
          .filter((x): x is string => typeof x === 'string')
          .slice(0, 4)
      : [],
    youtubeUrl: initialPost.youtubeUrl || '',
    status: initialPost.status || 'public',
    isFeatured: Boolean(initialPost.isFeatured),
    isPaid: initialPost.price > 0,
    price: initialPost.price > 0 ? initialPost.price.toFixed(2) : '4.99',
    freePreviewSeconds:
      typeof initialPost.metadata?.freePreviewSeconds === 'number'
        ? initialPost.metadata.freePreviewSeconds
        : DEFAULT_FREE_PREVIEW_SECONDS,
    productType: initialPost.productType || 'article',
    preview: initialPost.preview || '',
    gameUrl: typeof initialPost.metadata?.gameUrl === 'string' ? initialPost.metadata.gameUrl : '',
    genre: typeof initialPost.metadata?.genre === 'string' ? initialPost.metadata.genre : '',
    studioFiles: hasSavedFiles
      ? {
          html: savedStudioFiles.html || '',
          css: savedStudioFiles.css || '',
          js: savedStudioFiles.js || '',
        }
      : { ...EMPTY_STUDIO_FILES },
    interactiveLabel: '',
    aiPrompt: initialPost.prompt || '',
  };
}

export interface UseStudioDraftAutosaveParams {
  open: boolean;
  initialPost?: Post | null;
  canSaveToServer: boolean;
  snapshot: StudioDraftSnapshot;
  interactiveDirty: boolean;
  loadedInteractiveAssetId: string | null;
  existingAssets: ProductAssetSummary[];
  pendingFile: PendingUploadFile | null;
  onSaved: (post: Post) => void;
  notify: (
    title: string,
    message?: string,
    type?: 'info' | 'success' | 'error'
  ) => void;
  registerExitHandler?: (handler: (() => void) | null) => void;
}

/** Stable fingerprint used to detect real user edits vs untouched initial state. */
export function buildDraftFingerprint(snap: StudioDraftSnapshot): string {
  return JSON.stringify([
    snap.title,
    snap.content,
    snap.category,
    snap.tone,
    snap.thumbnailStyle,
    snap.coverImage,
    snap.galleryImages,
    snap.youtubeUrl,
    snap.status,
    snap.isFeatured,
    snap.isPaid,
    snap.price,
    snap.freePreviewSeconds,
    snap.productType,
    snap.preview,
    snap.gameUrl,
    snap.genre,
    snap.studioFiles.html,
    snap.studioFiles.css,
    snap.studioFiles.js,
    snap.interactiveLabel,
    snap.aiPrompt,
  ]);
}

export function useStudioDraftAutosave({
  open,
  initialPost,
  canSaveToServer,
  snapshot,
  interactiveDirty,
  loadedInteractiveAssetId,
  existingAssets,
  pendingFile,
  onSaved,
  notify,
  registerExitHandler,
}: UseStudioDraftAutosaveParams) {
  const [autoSaveState, setAutoSaveState] = useState<'idle' | 'saved'>('idle');
  const [restoredFromLocal, setRestoredFromLocal] = useState(false);

  const hydratedRef = useRef(false);
  const baselineFingerprintRef = useRef('');
  const explicitSaveCompletedRef = useRef(false);
  const exitFlushedRef = useRef(false);
  const restoredFromLocalRef = useRef(false);
  restoredFromLocalRef.current = restoredFromLocal;

  const latestRef = useRef({
    initialPost,
    canSaveToServer,
    snapshot,
    interactiveDirty,
    loadedInteractiveAssetId,
    existingAssets,
    pendingFile,
    onSaved,
    notify,
  });
  latestRef.current = {
    initialPost,
    canSaveToServer,
    snapshot,
    interactiveDirty,
    loadedInteractiveAssetId,
    existingAssets,
    pendingFile,
    onSaved,
    notify,
  };

  /** Marks initial hydration complete and records the clean server baseline. */
  const initializeSession = useCallback(
    (baseline: StudioDraftSnapshot, wasRestoredFromLocal: boolean) => {
      baselineFingerprintRef.current = buildDraftFingerprint(baseline);
      hydratedRef.current = true;
      explicitSaveCompletedRef.current = false;
      exitFlushedRef.current = false;
      setRestoredFromLocal(wasRestoredFromLocal);
      setAutoSaveState(wasRestoredFromLocal ? 'saved' : 'idle');
    },
    []
  );

  /** Updates the clean baseline after async interactive HTML finishes loading. */
  const updateBaselineIfUntouched = useCallback((nextBaseline: StudioDraftSnapshot) => {
    if (!hydratedRef.current || restoredFromLocalRef.current) return;
    baselineFingerprintRef.current = buildDraftFingerprint(nextBaseline);
  }, []);

  /** Called right after an explicit Publish / Save / Save Draft succeeds. */
  const markExplicitlySaved = useCallback(() => {
    explicitSaveCompletedRef.current = true;
    clearLocalStudioDraft(latestRef.current.initialPost?.id);
    setRestoredFromLocal(false);
    setAutoSaveState('idle');
  }, []);

  /** Clears a restored local draft and resets baseline to the clean state. */
  const clearRestoredFlag = useCallback((cleanBaseline: StudioDraftSnapshot) => {
    clearLocalStudioDraft(latestRef.current.initialPost?.id);
    baselineFingerprintRef.current = buildDraftFingerprint(cleanBaseline);
    setRestoredFromLocal(false);
    setAutoSaveState('idle');
  }, []);

  // Reset session guards when the modal closes.
  useEffect(() => {
    if (!open) {
      hydratedRef.current = false;
      setAutoSaveState('idle');
      setRestoredFromLocal(false);
    }
  }, [open]);

  // Continuous debounced local auto-save while editing.
  useEffect(() => {
    if (!open || !hydratedRef.current) return;
    const currentFp = buildDraftFingerprint(snapshot);
    const dirty = restoredFromLocalRef.current || currentFp !== baselineFingerprintRef.current;

    const timer = window.setTimeout(() => {
      if (explicitSaveCompletedRef.current || exitFlushedRef.current) return;
      if (!dirty) return;
      if (!hasDraftContent(snapshot)) {
        clearLocalStudioDraft(initialPost?.id);
        setAutoSaveState('idle');
        return;
      }
      const saved = saveLocalStudioDraft(initialPost?.id, {
        ...snapshot,
        updatedAt: Date.now(),
      });
      if (saved) setAutoSaveState('saved');
    }, 450);

    return () => window.clearTimeout(timer);
  }, [open, initialPost?.id, snapshot]);

  // Crash/refresh/tab-close protection: synchronous localStorage flush.
  useEffect(() => {
    if (!open) return;
    const handleUnload = () => {
      if (!hydratedRef.current || explicitSaveCompletedRef.current) return;
      const cur = latestRef.current;
      const dirty =
        restoredFromLocalRef.current ||
        buildDraftFingerprint(cur.snapshot) !== baselineFingerprintRef.current;
      if (!dirty || !hasDraftContent(cur.snapshot)) return;
      saveLocalStudioDraft(cur.initialPost?.id, {
        ...cur.snapshot,
        updatedAt: Date.now(),
      });
    };
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
    };
  }, [open]);

  /**
   * Synchronously flushes the draft locally and (for new posts or existing
   * private drafts with writing/code) saves a private draft on the server in
   * the background so navigation is instant and no work is ever lost.
   */
  const flushDraftOnExit = useCallback(() => {
    if (!hydratedRef.current || explicitSaveCompletedRef.current || exitFlushedRef.current) {
      return;
    }
    const cur = latestRef.current;
    const snap = cur.snapshot;
    const dirty =
      restoredFromLocalRef.current ||
      buildDraftFingerprint(snap) !== baselineFingerprintRef.current;

    if (!dirty || !hasDraftContent(snap)) {
      if (!hasDraftContent(snap)) {
        clearLocalStudioDraft(cur.initialPost?.id);
      }
      return;
    }

    exitFlushedRef.current = true;
    const postId = cur.initialPost?.id;

    // 1. Always save locally right away (0ms, survives offline/refresh/failure)
    saveLocalStudioDraft(postId, {
      ...snap,
      updatedAt: Date.now(),
    });

    const hasCode = hasStudioCode(snap.studioFiles);
    const hasWriting = Boolean(snap.content.trim());
    const isNewOrPrivateDraft = !cur.initialPost || cur.initialPost.status === 'private';

    // 2. For brand-new posts or existing private drafts with body/code, persist
    //    as a real private draft so it appears immediately in Feed / Library.
    if (cur.canSaveToServer && isNewOrPrivateDraft && (hasWriting || hasCode)) {
      const effectiveTitle = snap.title.trim() || 'Untitled Draft';
      void publishStudioProduct({
        initialPost: cur.initialPost,
        title: effectiveTitle,
        content: snap.content,
        aiPrompt: snap.aiPrompt,
        tone: snap.tone,
        category: snap.category,
        thumbnailStyle: snap.thumbnailStyle,
        coverImage: snap.coverImage,
        galleryImages: snap.galleryImages,
        youtubeUrl: snap.youtubeUrl,
        status: 'private',
        isPaid: snap.isPaid,
        price: snap.price,
        freePreviewSeconds: snap.freePreviewSeconds,
        isFeatured: snap.isFeatured,
        productType: snap.productType,
        preview: snap.preview,
        gameUrl: snap.gameUrl,
        genre: snap.genre,
        hasCode,
        studioFiles: snap.studioFiles,
        interactiveDirty: cur.interactiveDirty || hasCode,
        interactiveLabel: snap.interactiveLabel,
        loadedInteractiveAssetId: cur.loadedInteractiveAssetId,
        existingAssets: cur.existingAssets,
        pendingFile: cur.pendingFile,
      })
        .then((savedPost) => {
          // Server now holds the draft cleanly; clear the temporary local slot
          clearLocalStudioDraft(postId);
          cur.onSaved(savedPost);
          cur.notify(
            'Saved as draft',
            `"${savedPost.title}" was automatically saved to your drafts.`,
            'info'
          );
        })
        .catch(() => {
          // Local draft remains safely stored for instant recovery when reopening Studio
          cur.notify(
            'Draft saved locally',
            'Your unfinished work will be restored next time you open the studio.',
            'info'
          );
        });
      return;
    }

    // 3. For live published posts or title-only drafts, preserve locally without
    //    overwriting or unpublishing the live post.
    cur.notify(
      'Draft saved locally',
      cur.initialPost
        ? `Unsaved edits to "${cur.initialPost.title}" will restore when you edit it again.`
        : 'Reopen the studio anytime to resume your draft.',
      'info'
    );
  }, []);

  // Register exit handler with parent App shell so sidebar/dock/command navigation triggers it.
  useEffect(() => {
    if (!registerExitHandler) return;
    if (open) {
      registerExitHandler(flushDraftOnExit);
      return () => registerExitHandler(null);
    }
    registerExitHandler(null);
  }, [open, registerExitHandler, flushDraftOnExit]);

  return {
    autoSaveState,
    restoredFromLocal,
    initializeSession,
    updateBaselineIfUntouched,
    markExplicitlySaved,
    clearRestoredFlag,
    flushDraftOnExit,
  };
}
