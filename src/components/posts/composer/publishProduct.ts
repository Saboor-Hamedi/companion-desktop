/**
 * @file src/components/posts/composer/publishProduct.ts
 * Clean submission service for publishing a Writing post, a playable Code Studio
 * game, or both together as a unified Companion product.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { api } from '../../../services/api.ts';
import type {
  Post,
  PostInput,
  PostStatus,
  PostTone,
  ProductAssetSummary,
  ProductMetadata,
  ProductType,
  StudioProjectFiles,
} from '../../../types/index.ts';
import { compileProjectToHtml } from '../../../utils/codeCompiler.ts';
import { buildStudioZipPayload } from '../../../utils/zipBuilder.ts';
import type { PendingUploadFile } from './WriteSettingsPopover.tsx';

export interface PublishProductParams {
  initialPost?: Post | null;
  title: string;
  content: string;
  aiPrompt: string;
  tone: PostTone;
  category: string;
  thumbnailStyle: string;
  coverImage: string;
  galleryImages: string[];
  youtubeUrl: string;
  status: PostStatus;
  isPaid: boolean;
  price: string;
  freePreviewSeconds: number;
  isFeatured: boolean;
  productType: ProductType;
  preview: string;
  gameUrl: string;
  genre: string;
  hasCode: boolean;
  studioFiles: StudioProjectFiles;
  interactiveDirty: boolean;
  interactiveLabel: string;
  loadedInteractiveAssetId: string | null;
  existingAssets: ProductAssetSummary[];
  pendingFile: PendingUploadFile | null;
}

/** Compiles optional Code Studio assets and creates or updates the unified post/product. */
export async function publishStudioProduct(params: PublishProductParams): Promise<Post> {
  const {
    initialPost,
    title,
    content,
    aiPrompt,
    tone,
    category,
    thumbnailStyle,
    coverImage,
    galleryImages,
    youtubeUrl,
    status,
    isPaid,
    price,
    freePreviewSeconds,
    isFeatured,
    productType,
    preview,
    gameUrl,
    genre,
    hasCode,
    studioFiles,
    interactiveDirty,
    interactiveLabel,
    loadedInteractiveAssetId,
    existingAssets,
    pendingFile,
  } = params;

  const hasExistingInteractive = existingAssets.some((a) => a.assetKind === 'interactive_html');
  const effectiveProductType: ProductType =
    !hasCode && !hasExistingInteractive && productType === 'game' ? 'article' : productType;
  const effectiveContent =
    content.trim() ||
    (hasCode ? `Playable ${effectiveProductType} built in Companion Code Studio.` : '');

  const parsedPrice = isPaid ? Math.max(0.5, parseFloat(price) || 0) : 0;
  const compiledHtml = hasCode ? compileProjectToHtml(studioFiles, { title: title.trim() }) : '';

  const metadata: ProductMetadata = {};
  if (gameUrl.trim()) metadata.gameUrl = gameUrl.trim();
  if (genre.trim()) metadata.genre = genre.trim();
  if (galleryImages.length > 0) metadata.galleryImages = galleryImages.slice(0, 4);
  if (hasCode || hasExistingInteractive) {
    metadata.hasInteractive = true;
    metadata.freePreviewSeconds = freePreviewSeconds;
  }
  if (hasCode) {
    metadata.studioFiles = {
      html: studioFiles.html,
      css: studioFiles.css,
      js: studioFiles.js,
    };
  }

  const payload: PostInput = {
    title: title.trim(),
    content: effectiveContent,
    prompt: aiPrompt.trim() || undefined,
    tone,
    category,
    thumbnailStyle,
    coverImage: coverImage.trim() || undefined,
    youtubeUrl: youtubeUrl.trim() || undefined,
    status,
    price: parsedPrice,
    isFeatured,
    productType: effectiveProductType,
    preview: preview.trim() || undefined,
    metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
  };

  const res = initialPost
    ? await api.updatePost(initialPost.id, payload)
    : await api.createPost(payload);

  if (interactiveDirty && compiledHtml.trim()) {
    if (initialPost && loadedInteractiveAssetId) {
      await api.deletePostAsset(initialPost.id, loadedInteractiveAssetId).catch(() => {});
    }
    await api.createPostAsset(res.post.id, {
      assetKind: 'interactive_html',
      label: interactiveLabel.trim() || `${res.post.title} (Playable HTML)`,
      inlineHtml: compiledHtml.trim(),
      mimeType: 'text/html; charset=utf-8',
      isPrimary: true,
    });

    if (initialPost) {
      const oldStudioZip = existingAssets.find(
        (a) =>
          a.assetKind === 'download_zip' && a.label.includes('(Source + Playable ZIP)')
      );
      if (oldStudioZip) {
        await api.deletePostAsset(initialPost.id, oldStudioZip.id).catch(() => {});
      }
    }
    const zipPayload = buildStudioZipPayload(studioFiles, compiledHtml.trim(), res.post.title);
    await api
      .createPostAsset(res.post.id, {
        assetKind: 'download_zip',
        label: zipPayload.label,
        fileBase64: zipPayload.base64,
        fileName: zipPayload.fileName,
        mimeType: 'application/zip',
      })
      .catch(() => {
        // Non-fatal if storage bucket rejects zip upload; standalone HTML remains downloadable
      });
  }

  if (pendingFile) {
    const kind = pendingFile.mimeType.startsWith('audio/')
      ? 'audio'
      : pendingFile.mimeType.startsWith('image/')
      ? 'image'
      : 'download_zip';
    await api.createPostAsset(res.post.id, {
      assetKind: kind,
      label: pendingFile.fileName,
      fileBase64: pendingFile.base64,
      fileName: pendingFile.fileName,
      mimeType: pendingFile.mimeType,
    });
  }

  return res.post;
}
