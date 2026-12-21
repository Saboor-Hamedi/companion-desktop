/**
 * @file src/utils/studioDrafts.ts
 * Local auto-save & crash-recovery storage for Post Studio (Write + Code Studio)
 * drafts. Keeps unsaved writing, metadata, and 3-file Code Studio builds safe
 * across sidebar navigation, refreshes, and unexpected closes without hitting
 * localStorage quota limits.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type {
  PostStatus,
  PostTone,
  ProductType,
  StudioProjectFiles,
} from '../types/index.ts';
import { hasStudioCode } from './codeCompiler.ts';

const DRAFT_KEY_PREFIX = 'companion_studio_draft_v1:';
const MAX_LOCAL_DRAFT_CHARS = 1_600_000;

export interface StudioLocalDraft {
  title: string;
  content: string;
  category: string;
  tone: PostTone;
  thumbnailStyle: string;
  coverImage: string;
  galleryImages: string[];
  youtubeUrl: string;
  status: PostStatus;
  isFeatured: boolean;
  isPaid: boolean;
  price: string;
  freePreviewSeconds: number;
  productType: ProductType;
  preview: string;
  gameUrl: string;
  genre: string;
  studioFiles: StudioProjectFiles;
  interactiveLabel: string;
  aiPrompt: string;
  updatedAt: number;
}

export function getStudioDraftKey(postId?: string | null): string {
  return `${DRAFT_KEY_PREFIX}${postId && postId.trim() ? postId.trim() : 'new'}`;
}

export function hasDraftContent(draft: Pick<StudioLocalDraft, 'title' | 'content' | 'studioFiles'>): boolean {
  return Boolean(
    draft.title.trim() || draft.content.trim() || hasStudioCode(draft.studioFiles)
  );
}

/** Reads a previously auto-saved local Studio draft (or null if none/empty). */
export function loadLocalStudioDraft(postId?: string | null): StudioLocalDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getStudioDraftKey(postId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudioLocalDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    const files: StudioProjectFiles = {
      html: typeof parsed.studioFiles?.html === 'string' ? parsed.studioFiles.html : '',
      css: typeof parsed.studioFiles?.css === 'string' ? parsed.studioFiles.css : '',
      js: typeof parsed.studioFiles?.js === 'string' ? parsed.studioFiles.js : '',
    };
    const draft: StudioLocalDraft = {
      title: typeof parsed.title === 'string' ? parsed.title : '',
      content: typeof parsed.content === 'string' ? parsed.content : '',
      category: typeof parsed.category === 'string' ? parsed.category : 'Study Notes',
      tone:
        parsed.tone === 'Professional' ||
        parsed.tone === 'Casual' ||
        parsed.tone === 'Academic' ||
        parsed.tone === 'Summary'
          ? parsed.tone
          : 'Professional',
      thumbnailStyle: typeof parsed.thumbnailStyle === 'string' ? parsed.thumbnailStyle : 'solid-dark',
      coverImage: typeof parsed.coverImage === 'string' ? parsed.coverImage : '',
      galleryImages: Array.isArray(parsed.galleryImages)
        ? parsed.galleryImages.filter((x): x is string => typeof x === 'string').slice(0, 4)
        : [],
      youtubeUrl: typeof parsed.youtubeUrl === 'string' ? parsed.youtubeUrl : '',
      status: parsed.status === 'private' ? 'private' : 'public',
      isFeatured: Boolean(parsed.isFeatured),
      isPaid: Boolean(parsed.isPaid),
      price: typeof parsed.price === 'string' ? parsed.price : '4.99',
      freePreviewSeconds:
        typeof parsed.freePreviewSeconds === 'number' && Number.isFinite(parsed.freePreviewSeconds)
          ? parsed.freePreviewSeconds
          : 20,
      productType:
        parsed.productType === 'lesson' || parsed.productType === 'game'
          ? parsed.productType
          : 'article',
      preview: typeof parsed.preview === 'string' ? parsed.preview : '',
      gameUrl: typeof parsed.gameUrl === 'string' ? parsed.gameUrl : '',
      genre: typeof parsed.genre === 'string' ? parsed.genre : '',
      studioFiles: files,
      interactiveLabel: typeof parsed.interactiveLabel === 'string' ? parsed.interactiveLabel : '',
      aiPrompt: typeof parsed.aiPrompt === 'string' ? parsed.aiPrompt : '',
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
    return hasDraftContent(draft) ? draft : null;
  } catch {
    return null;
  }
}

/**
 * Persists a Studio draft to localStorage, automatically stripping large
 * base64 images if needed so writing & Code Studio files always save reliably.
 */
export function saveLocalStudioDraft(postId: string | null | undefined, draft: StudioLocalDraft): boolean {
  if (typeof window === 'undefined') return false;
  const key = getStudioDraftKey(postId);
  if (!hasDraftContent(draft)) {
    clearLocalStudioDraft(postId);
    return false;
  }

  try {
    let serialized = JSON.stringify(draft);
    if (serialized.length > MAX_LOCAL_DRAFT_CHARS) {
      const lighter: StudioLocalDraft = {
        ...draft,
        coverImage: draft.coverImage.startsWith('data:') ? '' : draft.coverImage,
        galleryImages: draft.galleryImages.filter((img) => !img.startsWith('data:')),
      };
      serialized = JSON.stringify(lighter);
    }
    window.localStorage.setItem(key, serialized);
    return true;
  } catch {
    // Quota fallback: strip data-URL images and retry once so text & code never get lost
    try {
      const minimal: StudioLocalDraft = {
        ...draft,
        coverImage: draft.coverImage.startsWith('data:') ? '' : draft.coverImage,
        galleryImages: [],
      };
      window.localStorage.setItem(key, JSON.stringify(minimal));
      return true;
    } catch {
      return false;
    }
  }
}

/** Removes the local auto-saved draft slot once published or explicitly discarded. */
export function clearLocalStudioDraft(postId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(getStudioDraftKey(postId));
  } catch {
    // Ignore storage restrictions
  }
}
