import type {
  AdminAnalytics,
  AIMode,
  AIRecommendation,
  CouponValidationResult,
  ManagedUser,
  Post,
  PostInput,
  ProductAssetAccess,
  ProductAssetKind,
  ProductAssetSummary,
  ProductType,
  PromoCoupon,
  SelectedPreviewElement,
  StoreSort,
  SystemStatus,
  UserProfile,
  UserRole,
} from '../types/index.ts';
import { resolveApiBaseUrl } from './desktop.ts';

const SESSION_TOKEN_STORAGE_KEY = 'companion_session_token';
const SESSION_USER_STORAGE_KEY = 'companion_session_user';

function readStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_TOKEN_STORAGE_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

let memoryToken: string | null = readStoredToken();

export function setMemoryAuthToken(token: string | null) {
  memoryToken = token;
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(SESSION_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(SESSION_USER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }
}

export function getMemoryAuthToken(): string | null {
  return memoryToken;
}

export function getStoredSessionUser(): UserProfile | null {
  if (typeof window === 'undefined' || !memoryToken) return null;
  try {
    const raw = window.localStorage.getItem(SESSION_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    return parsed && typeof parsed.id === 'string' && typeof parsed.email === 'string'
      ? parsed
      : null;
  } catch {
    return null;
  }
}

export function setStoredSessionUser(user: UserProfile | null) {
  if (typeof window === 'undefined') return;
  try {
    if (user && memoryToken) {
      window.localStorage.setItem(SESSION_USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(SESSION_USER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }
}

// Cold-start tolerance: the embedded desktop sidecar (and waking web servers)
// can take several seconds to accept requests on first launch.
const GET_RETRY_DELAYS_MS = [700, 1600, 3000, 4500, 7000];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (memoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const method = (options.method || 'GET').toUpperCase();
  const isGet = method === 'GET';
  const canRetry = !options.signal && (isGet || method === 'POST');
  const retryDelays = isGet ? GET_RETRY_DELAYS_MS : [900, 1800];
  const maxAttempts = canRetry ? retryDelays.length + 1 : 1;

  const baseUrl = resolveApiBaseUrl();
  const primaryUrl = url.startsWith('http') ? url : `${baseUrl}${url}`;

  let res: Response | null = null;
  let lastNetworkError: unknown = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // On localhost IPv6/IPv4 mismatch (Windows/macOS/Linux), try 127.0.0.1 on retry.
    const targetUrl =
      attempt > 0 && primaryUrl.startsWith('http://localhost:')
        ? primaryUrl.replace('http://localhost:', 'http://127.0.0.1:')
        : primaryUrl;
    try {
      const candidate = await fetch(targetUrl, { ...options, headers });
      if (
        isGet &&
        canRetry &&
        (candidate.status === 502 || candidate.status === 503 || candidate.status === 504) &&
        attempt < maxAttempts - 1
      ) {
        await sleep(retryDelays[attempt]);
        continue;
      }
      res = candidate;
      break;
    } catch (err) {
      lastNetworkError = err;
      if (attempt < maxAttempts - 1) {
        await sleep(retryDelays[attempt]);
        continue;
      }
    }
  }

  if (!res) {
    const err = new Error(
      'Unable to reach Companion right now. The server may still be waking up — please retry in a moment.'
    ) as Error & { status?: number; cause?: unknown };
    err.status = 0;
    err.cause = lastNetworkError;
    throw err;
  }

  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }

  if (!res.ok) {
    const message =
      typeof data.error === 'string' && data.error
        ? data.error
        : `Request failed (${res.status})`;
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return data as T;
}

export const api = {
  getSystemStatus(): Promise<SystemStatus> {
    return request<SystemStatus>('/api/system/status');
  },

  // Auth
  login(email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  register(
    fullName: string,
    email: string,
    password: string
  ): Promise<{ token: string; user: UserProfile }> {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password }),
    });
  },

  logout(): Promise<{ success: boolean }> {
    return request('/api/auth/logout', { method: 'POST' });
  },

  getProfile(): Promise<{ token: string; user: UserProfile }> {
    return request('/api/auth/profile');
  },

  updateProfile(payload: {
    fullName: string;
    avatarUrl?: string | null;
  }): Promise<{ success: boolean; token: string; user: UserProfile }> {
    return request('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; token?: string }> {
    return request('/api/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  forgotPassword(email: string): Promise<{
    success: boolean;
    delivery: 'email' | 'console';
    message: string;
    devCode?: string;
    expiresInSec: number;
  }> {
    return request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  resetPassword(
    email: string,
    code: string,
    newPassword: string
  ): Promise<{ success: boolean; token: string; user: UserProfile }> {
    return request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword }),
    });
  },

  deleteAccount(): Promise<{ success: boolean }> {
    return request('/api/auth/account', { method: 'DELETE' });
  },

  // Posts
  getMyLibrary(): Promise<{
    authored: Post[];
    owned: Post[];
    liked: Post[];
    saved: Post[];
    savedIds: string[];
  }> {
    return request('/api/me/library');
  },

  toggleBookmark(
    postId: string
  ): Promise<{ success: boolean; isBookmarked: boolean; ids: string[]; persisted: boolean }> {
    return request(`/api/post/${encodeURIComponent(postId)}/bookmark`, { method: 'POST' });
  },

  listPosts(params: {
    category?: string;
    search?: string;
    cursor?: string | null;
    limit?: number;
    includePrivate?: boolean;
    productType?: ProductType | 'all';
    sort?: StoreSort;
  }): Promise<{ posts: Post[]; hasMore: boolean; nextCursor: string | null }> {
    const qs = new URLSearchParams();
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.cursor) qs.set('cursor', params.cursor);
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.includePrivate) qs.set('includePrivate', 'true');
    if (params.productType && params.productType !== 'all') qs.set('type', params.productType);
    if (params.sort && params.sort !== 'newest') qs.set('sort', params.sort);
    const queryStr = qs.toString();
    return request(`/api/posts${queryStr ? `?${queryStr}` : ''}`);
  },

  getPost(id: string): Promise<Post> {
    return request(`/api/post/${encodeURIComponent(id)}`);
  },

  createPost(input: PostInput): Promise<{ success: boolean; post: Post }> {
    return request('/api/posts', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updatePost(id: string, input: Partial<PostInput>): Promise<{ success: boolean; post: Post }> {
    return request(`/api/post/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  deletePost(id: string): Promise<{ success: boolean }> {
    return request(`/api/post/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  toggleLike(id: string): Promise<{ success: boolean; isLiked: boolean; likes: number }> {
    return request(`/api/post/${encodeURIComponent(id)}/like`, { method: 'POST' });
  },

  // Protected Product Assets (Interactive HTML5 bundles & Private Storage downloads)
  listPostAssets(postId: string): Promise<{ assets: ProductAssetSummary[]; locked: boolean }> {
    return request(`/api/post/${encodeURIComponent(postId)}/assets`);
  },

  getPostAssetAccess(postId: string, assetId: string): Promise<ProductAssetAccess> {
    return request(
      `/api/post/${encodeURIComponent(postId)}/asset/${encodeURIComponent(assetId)}/access`
    );
  },

  getPostPreviewGlimpse(postId: string): Promise<{
    assetId: string;
    label: string;
    previewSeconds: number;
    renderUrl: string;
  }> {
    return request(`/api/post/${encodeURIComponent(postId)}/preview-glimpse`);
  },

  createPostAsset(
    postId: string,
    payload: {
      assetKind: ProductAssetKind;
      label: string;
      inlineHtml?: string;
      fileBase64?: string;
      fileName?: string;
      mimeType?: string;
      isPrimary?: boolean;
    }
  ): Promise<{ success: boolean; asset: ProductAssetSummary }> {
    return request(`/api/post/${encodeURIComponent(postId)}/assets`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deletePostAsset(postId: string, assetId: string): Promise<{ success: boolean }> {
    return request(
      `/api/post/${encodeURIComponent(postId)}/asset/${encodeURIComponent(assetId)}`,
      { method: 'DELETE' }
    );
  },

  // Search history
  getSearchHistory(): Promise<Array<{ query: string }>> {
    return request('/api/search/history');
  },

  deleteSearchHistory(query?: string): Promise<{ success: boolean }> {
    const qs = query ? `?query=${encodeURIComponent(query)}` : '';
    return request(`/api/search/history${qs}`, { method: 'DELETE' });
  },

  // PayPal & Promo Coupons
  validateCoupon(postId: string, code: string): Promise<CouponValidationResult> {
    return request('/api/payments/coupon/validate', {
      method: 'POST',
      body: JSON.stringify({ postId, code }),
    });
  },

  createPayPalOrder(payload: {
    postId: string;
    payerName?: string;
    payerEmail?: string;
    note?: string;
    couponCode?: string;
  }): Promise<{
    success: boolean;
    unlockedFree?: boolean;
    orderId: string;
    approvalUrl: string | null;
    qrCodeDataUrl: string | null;
    qrTargetUrl: string | null;
    mode: 'live' | 'sandbox' | 'preview';
    amount: number;
    originalAmount?: number;
    discountPercent?: number;
    couponCode?: string;
    currency: string;
  }> {
    return request('/api/payments/paypal/create-order', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  checkPayPalOrderStatus(postId: string): Promise<{ unlocked: boolean }> {
    return request(`/api/payments/paypal/order-status/${encodeURIComponent(postId)}`);
  },

  capturePayPalOrder(payload: {
    orderId: string;
    postId: string;
    payerName?: string;
    payerEmail?: string;
    note?: string;
  }): Promise<{
    success: boolean;
    verified: boolean;
    orderId: string;
    captureId: string;
    status: string;
  }> {
    return request('/api/payments/paypal/capture-order', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // AI
  aiChat(payload: {
    message: string;
    mode: AIMode;
    model?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  }): Promise<{ answer: string; followUps: string[]; recommendations: AIRecommendation[] }> {
    return request('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  aiGenerateDraft(payload: {
    prompt: string;
    tone: string;
    model?: string;
    currentTitle?: string;
    currentContent?: string;
    codeSummary?: string;
  }): Promise<{
    title: string;
    content: string;
    category: string;
    tags: string[];
    tools?: string[];
  }> {
    return request('/api/ai/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async aiStreamDraft(
    payload: {
      prompt: string;
      tone: string;
      model?: string;
      currentTitle?: string;
      currentContent?: string;
      selectedText?: string;
      codeSummary?: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    },
    onEvent: (event: {
      type:
        | 'status'
        | 'reasoning_delta'
        | 'text_delta'
        | 'title_update'
        | 'content_update'
        | 'category_update'
        | 'change_diff'
        | 'tool_done'
        | 'done'
        | 'error';
      label?: string;
      delta?: string;
      title?: string;
      content?: string;
      streaming?: boolean;
      category?: string;
      change?: {
        id: string;
        label: string;
        file?: 'html' | 'css' | 'js' | 'title' | 'body';
        startLine?: number;
        endLine?: number;
        added: number;
        removed: number;
        lines: string[];
      };
      detail?: string;
      ok?: boolean;
      message?: string;
      result?: {
        title: string;
        content: string;
        category?: string;
        summary: string;
        changed: boolean;
        tools: string[];
        changes?: Array<{
          id: string;
          label: string;
          file?: 'html' | 'css' | 'js' | 'title' | 'body';
          startLine?: number;
          endLine?: number;
          added: number;
          removed: number;
          lines: string[];
        }>;
        usage?: { inputTokens: number; outputTokens: number; totalTokens: number };
      };
    }) => void,
    signal?: AbortSignal
  ): Promise<{
    title: string;
    content: string;
    category?: string;
    summary: string;
    changed: boolean;
    tools: string[];
    changes?: Array<{
      id: string;
      label: string;
      file?: 'html' | 'css' | 'js' | 'title' | 'body';
      startLine?: number;
      endLine?: number;
      added: number;
      removed: number;
      lines: string[];
    }>;
    usage?: { inputTokens: number; outputTokens: number; totalTokens: number };
  }> {
    const base = resolveApiBaseUrl();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (memoryToken) headers.Authorization = `Bearer ${memoryToken}`;

    const res = await fetch(`${base}/api/ai/generate/stream`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(payload),
      signal,
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body?.error) msg = body.error;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    if (!res.body) throw new Error('Streaming response body unavailable.');

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalResult:
      | {
          title: string;
          content: string;
          category?: string;
          summary: string;
          changed: boolean;
          tools: string[];
          usage?: { inputTokens: number; outputTokens: number; totalTokens: number };
        }
      | undefined;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() || '';
      for (const chunk of chunks) {
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          const rawJson = line.slice(6).trim();
          if (!rawJson) continue;
          const parsed = JSON.parse(rawJson) as Parameters<typeof onEvent>[0];
          onEvent(parsed);
          if (parsed.type === 'error') throw new Error(parsed.message || 'Writing stream error.');
          if (parsed.type === 'done' && parsed.result) finalResult = parsed.result;
        }
      }
    }
    if (!finalResult) throw new Error('Writing agent stream ended before completion.');
    return finalResult;
  },

  aiGenerateCode(payload: {
    prompt: string;
    productType?: ProductType;
    activeFile?: 'html' | 'css' | 'js';
    currentFiles?: { html: string; css: string; js: string };
    runtimeErrors?: string[];
    structuredErrors?: Array<{
      message: string;
      file?: 'html' | 'css' | 'js';
      line?: number;
      column?: number;
      stack?: string;
      sourceLine?: string;
      kind?: 'runtime' | 'syntax' | 'rejection' | 'resource' | 'engine-crash';
    }>;
    diagnostics?: Array<{
      id: string;
      file: 'html' | 'css' | 'js';
      line: number;
      column?: number;
      severity: 'error' | 'warning';
      code: string;
      message: string;
      sourceLine?: string;
      suggestion?: string;
    }>;
    mode?: 'auto' | 'debug' | 'edit' | 'build';
    model?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    postContext?: { title: string; content: string };
    selectedElement?: SelectedPreviewElement;
  }): Promise<{
    html: string;
    css: string;
    js: string;
    summary: string;
    title?: string;
    changed?: boolean;
    toolLog?: Array<{ tool: string; file: string; ok: boolean; detail: string }>;
  }> {
    return request('/api/ai/generate-code', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async aiStreamCode(
    payload: {
      prompt: string;
      productType?: ProductType;
      activeFile?: 'html' | 'css' | 'js';
      currentFiles?: { html: string; css: string; js: string };
      runtimeErrors?: string[];
      structuredErrors?: Array<{
        message: string;
        file?: 'html' | 'css' | 'js';
        line?: number;
        column?: number;
        stack?: string;
        sourceLine?: string;
        kind?: 'runtime' | 'syntax' | 'rejection' | 'resource' | 'engine-crash';
      }>;
      diagnostics?: Array<{
        id: string;
        file: 'html' | 'css' | 'js';
        line: number;
        column?: number;
        severity: 'error' | 'warning';
        code: string;
        message: string;
        sourceLine?: string;
        suggestion?: string;
      }>;
      mode?: 'auto' | 'debug' | 'edit' | 'build';
      model?: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      postContext?: { title: string; content: string };
      selectedElement?: SelectedPreviewElement;
    },
    onEvent: (event: {
      type:
        | 'status'
        | 'reasoning_delta'
        | 'text_delta'
        | 'tool_start'
        | 'file_update'
        | 'post_update'
        | 'change_diff'
        | 'tool_done'
        | 'done'
        | 'error';
      label?: string;
      delta?: string;
      tool?: string;
      file?: 'html' | 'css' | 'js';
      content?: string;
      title?: string;
      category?: string;
      change?: {
        id: string;
        label: string;
        file?: 'html' | 'css' | 'js' | 'title' | 'body';
        startLine?: number;
        endLine?: number;
        added: number;
        removed: number;
        lines: string[];
      };
      detail?: string;
      ok?: boolean;
      streaming?: boolean;
      message?: string;
      result?: {
        html: string;
        css: string;
        js: string;
        summary: string;
        title?: string;
        post?: { title?: string; category?: string; content?: string };
        changed: boolean;
        toolLog: Array<{ tool: string; file: string; ok: boolean; detail: string }>;
        changes?: Array<{
          id: string;
          label: string;
          file?: 'html' | 'css' | 'js' | 'title' | 'body';
          startLine?: number;
          endLine?: number;
          added: number;
          removed: number;
          lines: string[];
        }>;
        usage?: { inputTokens: number; outputTokens: number; totalTokens: number };
      };
    }) => void,
    signal?: AbortSignal
  ): Promise<{
    html: string;
    css: string;
    js: string;
    summary: string;
    title?: string;
    post?: { title?: string; category?: string; content?: string };
    changed: boolean;
    toolLog: Array<{ tool: string; file: string; ok: boolean; detail: string }>;
    changes?: Array<{
      id: string;
      label: string;
      file?: 'html' | 'css' | 'js' | 'title' | 'body';
      startLine?: number;
      endLine?: number;
      added: number;
      removed: number;
      lines: string[];
    }>;
    usage?: { inputTokens: number; outputTokens: number; totalTokens: number };
  }> {
    const base = resolveApiBaseUrl();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (memoryToken) headers.Authorization = `Bearer ${memoryToken}`;

    const res = await fetch(`${base}/api/ai/generate-code/stream`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(payload),
      signal,
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body?.error) msg = body.error;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    if (!res.body) {
      throw new Error('Streaming response body unavailable.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalResult:
      | {
          html: string;
          css: string;
          js: string;
          summary: string;
          title?: string;
          changed: boolean;
          toolLog: Array<{ tool: string; file: string; ok: boolean; detail: string }>;
          changes?: Array<{
            id: string;
            label: string;
            file?: 'html' | 'css' | 'js' | 'title' | 'body';
            startLine?: number;
            endLine?: number;
            added: number;
            removed: number;
            lines: string[];
          }>;
          usage?: { inputTokens: number; outputTokens: number; totalTokens: number };
        }
      | undefined;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() || '';
      for (const chunk of chunks) {
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          const rawJson = line.slice(6).trim();
          if (!rawJson) continue;
          const parsed = JSON.parse(rawJson) as Parameters<typeof onEvent>[0];
          onEvent(parsed);
          if (parsed.type === 'error') {
            throw new Error(parsed.message || 'AI stream error.');
          }
          if (parsed.type === 'done' && parsed.result) {
            finalResult = parsed.result;
          }
        }
      }
    }

    if (!finalResult) {
      throw new Error('Agent stream ended before completion.');
    }
    return finalResult;
  },

  // Admin
  adminListUsers(search?: string): Promise<{ users: ManagedUser[] }> {
    const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return request(`/api/admin/users${qs}`);
  },

  adminUpdateUserRole(
    targetUserId: string,
    role: UserRole
  ): Promise<{ success: boolean; user: ManagedUser }> {
    return request('/api/admin/users', {
      method: 'PATCH',
      body: JSON.stringify({ targetUserId, role }),
    });
  },

  adminGetAnalytics(): Promise<AdminAnalytics> {
    return request('/api/admin/analytics');
  },

  adminListCoupons(): Promise<{ coupons: PromoCoupon[] }> {
    return request('/api/admin/coupons');
  },

  adminCreateCoupon(payload: {
    code: string;
    discountPercent: number;
    maxUses?: number | null;
    expiresAt?: string | null;
  }): Promise<{ success: boolean; coupon: PromoCoupon }> {
    return request('/api/admin/coupons', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adminDeleteCoupon(id: string): Promise<{ success: boolean }> {
    return request(`/api/admin/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  scrapeUrl(url: string): Promise<{
    success: boolean;
    page: { url: string; title: string; description: string; content: string; wordCount: number };
  }> {
    return request('/api/ai/scrape-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  },

  async exportPptx(deck: Record<string, unknown>): Promise<{ blob: Blob; filename: string }> {
    const base = resolveApiBaseUrl();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (memoryToken) headers.Authorization = `Bearer ${memoryToken}`;
    const res = await fetch(`${base}/api/studio/export-pptx`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(deck),
    });
    if (!res.ok) {
      let msg = `Export failed (HTTP ${res.status})`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body?.error) msg = body.error;
      } catch {
        // ignore non-JSON body
      }
      throw new Error(msg);
    }
    const cd = res.headers.get('Content-Disposition') || '';
    const match = cd.match(/filename="([^"]+)"/i);
    const filename = match?.[1] || 'presentation.pptx';
    const blob = await res.blob();
    return { blob, filename };
  },

  async exportPdf(deck: Record<string, unknown>): Promise<{ blob: Blob; filename: string }> {
    const base = resolveApiBaseUrl();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (memoryToken) headers.Authorization = `Bearer ${memoryToken}`;
    const res = await fetch(`${base}/api/studio/export-pdf`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(deck),
    });
    if (!res.ok) {
      let msg = `PDF export failed (HTTP ${res.status})`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body?.error) msg = body.error;
      } catch {
        // ignore non-JSON body
      }
      throw new Error(msg);
    }
    const cd = res.headers.get('Content-Disposition') || '';
    const match = cd.match(/filename="([^"]+)"/i);
    const filename = match?.[1] || 'presentation.pdf';
    const blob = await res.blob();
    return { blob, filename };
  },
};
