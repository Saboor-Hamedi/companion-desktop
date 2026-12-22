/**
 * @file server/routes/ai.ts
 * Admin-only AI routes: archive-grounded Tutor chat, editorial draft
 * generation, and Code Studio interactive HTML/CSS/JS code generation.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { Router } from 'express';
import { repository } from '../db/repository.ts';
import {
  generateArticleDraft,
  generateInteractiveCode,
  getPublicBaseUrl,
  planRetrieval,
  runAiTutorChat,
  streamCodeStudioAgent,
  streamWriteAgent,
  type CodeAgentRequest,
  type RagPostContext,
} from '../services/ai.ts';
import { sanitizeSelectedElement } from '../services/editContextHelper.ts';
import { createRateLimiter } from '../services/rateLimit.ts';
import { requirePermission } from '../services/rbac.ts';
import { requireAuth } from '../services/session.ts';
import { scrapeWebUrl } from '../services/webScraper.ts';
import type { AIMode } from '../../src/types/index.ts';
import { parseExplicitDeepSeekModel } from '../../src/utils/aiModels.ts';

export const aiRouter = Router();

const aiRateLimit = createRateLimiter({
  keyPrefix: 'ai',
  windowMs: 15 * 60 * 1000,
  max: 40,
  keyByUser: true,
  message: 'AI rate limit reached. Please wait a moment before sending more prompts.',
});

const VALID_MODES: AIMode[] = ['ask', 'summarize', 'explain', 'quiz'];

// AI Tutor is administrator-only, enforced on the server (the UI hiding is
// not a security boundary). Managers and readers receive 403.
aiRouter.post('/chat', requireAuth, requirePermission('ai:chat'), aiRateLimit, async (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    const requestedMode = String(req.body?.mode || 'ask').toLowerCase() as AIMode;
    const mode: AIMode = VALID_MODES.includes(requestedMode) ? requestedMode : 'ask';
    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .filter(
            (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
              Boolean(m) &&
              typeof m === 'object' &&
              ((m as { role?: string }).role === 'user' ||
                (m as { role?: string }).role === 'assistant') &&
              typeof (m as { content?: unknown }).content === 'string'
          )
          .slice(-8)
      : [];

    if (!message) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    // 1) Cheap planning step: the agent writes a short search query (cached).
    // 2) Retrieval: query the archive with it — skipping the lookup entirely
    //    for purely conversational asks. Both failures are non-fatal.
    const plan = await planRetrieval(message).catch(() => ({
      query: message,
      needsArchive: true,
      cached: false,
    }));

    const recResult = plan.needsArchive
      ? await repository
          .recommendPosts(plan.query || message, 5)
          .catch(() => ({ posts: [], intent: 'none' }))
      : { posts: [], intent: 'general' };

    // Token accountability: shows the query the agent wrote, whether the plan
    // came from cache (0 tokens), and how many posts were injected as context.
    console.log(
      `[ai] plan=${plan.cached ? 'cache' : 'model'} query="${plan.query}" archive=${
        plan.needsArchive ? 'yes' : 'no'
      } posts=${recResult.posts.length}`,
    );

    const baseUrl = getPublicBaseUrl();
    const ragContext: RagPostContext[] = recResult.posts.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      price: p.price,
      tags: [],
      snippet: p.snippet,
      url: `${baseUrl}/post/${p.id}`,
    }));

    const model = parseExplicitDeepSeekModel(req.body?.model);
    const aiResult = await runAiTutorChat({
      message,
      mode,
      model,
      history,
      posts: ragContext,
    });

    res.json({
      answer: aiResult.answer,
      followUps: aiResult.followUps,
      recommendations: recResult.posts,
    });
  } catch (err) {
    console.error('POST /api/ai/chat error:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to reach AI tutor right now.',
    });
  }
});

aiRouter.post('/generate', requireAuth, requirePermission('ai:generate'), aiRateLimit, async (req, res) => {
  try {
    const prompt = String(req.body?.prompt || '').trim();
    const tone = String(req.body?.tone || 'Professional').trim();
    const currentTitle =
      typeof req.body?.currentTitle === 'string' ? req.body.currentTitle : undefined;
    const currentContent =
      typeof req.body?.currentContent === 'string' ? req.body.currentContent : undefined;
    const codeSummary =
      typeof req.body?.codeSummary === 'string' ? req.body.codeSummary : undefined;

    if (!prompt) {
      res.status(400).json({ error: 'Prompt cannot be empty.' });
      return;
    }

    const model = parseExplicitDeepSeekModel(req.body?.model);
    const draft = await generateArticleDraft({
      prompt,
      tone,
      model,
      currentTitle,
      currentContent,
      codeSummary,
    });
    res.json(draft);
  } catch (err) {
    console.error('POST /api/ai/generate error:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to generate article draft.',
    });
  }
});

aiRouter.post(
  '/generate/stream',
  requireAuth,
  requirePermission('ai:generate'),
  aiRateLimit,
  async (req, res) => {
    const prompt = String(req.body?.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'Prompt cannot be empty.' });
      return;
    }

    const tone = String(req.body?.tone || 'Professional').trim();
    const model = parseExplicitDeepSeekModel(req.body?.model);
    const currentTitle =
      typeof req.body?.currentTitle === 'string' ? req.body.currentTitle : undefined;
    const currentContent =
      typeof req.body?.currentContent === 'string' ? req.body.currentContent : undefined;
    const selectedText =
      typeof req.body?.selectedText === 'string' && req.body.selectedText.trim()
        ? req.body.selectedText.slice(0, 4000)
        : undefined;
    const codeSummary =
      typeof req.body?.codeSummary === 'string' ? req.body.codeSummary : undefined;
    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .filter(
            (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
              Boolean(m) &&
              typeof m === 'object' &&
              ((m as { role?: string }).role === 'user' ||
                (m as { role?: string }).role === 'assistant') &&
              typeof (m as { content?: unknown }).content === 'string'
          )
          .slice(-6)
      : undefined;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEvent = (event: unknown) => {
      if (res.writableEnded) return;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) abortController.abort();
    });

    try {
      await streamWriteAgent(
        { prompt, tone, model, currentTitle, currentContent, selectedText, codeSummary, history },
        writeEvent,
        abortController.signal
      );
    } catch (err) {
      if (abortController.signal.aborted) return;
      console.error('POST /api/ai/generate/stream error:', err);
      writeEvent({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to stream writing draft.',
      });
    } finally {
      if (!res.writableEnded) res.end();
    }
  }
);

/** Parses and validates the request body shared by sync and streaming Code Studio routes. */
function parseCodeAgentBody(body: Record<string, unknown> | undefined): CodeAgentRequest | null {
  const prompt = String(body?.prompt || '').trim();
  if (!prompt) return null;
  const productType = String(body?.productType || 'game').trim();
  const rawFiles = body?.currentFiles as Record<string, unknown> | undefined;
  const currentFiles =
    rawFiles && typeof rawFiles === 'object'
      ? {
          html: typeof rawFiles.html === 'string' ? rawFiles.html : '',
          css: typeof rawFiles.css === 'string' ? rawFiles.css : '',
          js: typeof rawFiles.js === 'string' ? rawFiles.js : '',
        }
      : undefined;
  const runtimeErrors = Array.isArray(body?.runtimeErrors)
    ? body.runtimeErrors
        .filter((e: unknown): e is string => typeof e === 'string')
        .map((e) => e.slice(0, 600))
        .slice(-12)
    : undefined;
  const validFile = (f: unknown): 'html' | 'css' | 'js' | undefined =>
    f === 'html' || f === 'css' || f === 'js' ? f : undefined;
  const validKind = (
    k: unknown
  ): 'runtime' | 'syntax' | 'rejection' | 'resource' | 'engine-crash' | undefined =>
    k === 'runtime' ||
    k === 'syntax' ||
    k === 'rejection' ||
    k === 'resource' ||
    k === 'engine-crash'
      ? k
      : undefined;
  const structuredErrors = Array.isArray(body?.structuredErrors)
    ? body.structuredErrors
        .filter((e: unknown): e is Record<string, unknown> => Boolean(e) && typeof e === 'object')
        .slice(-10)
        .map((e) => ({
          message: String(e.message || '').slice(0, 600),
          file: validFile(e.file),
          line: typeof e.line === 'number' && Number.isFinite(e.line) && e.line > 0 ? Math.floor(e.line) : undefined,
          column:
            typeof e.column === 'number' && Number.isFinite(e.column) && e.column > 0
              ? Math.floor(e.column)
              : undefined,
          stack: typeof e.stack === 'string' ? e.stack.slice(0, 1200) : undefined,
          sourceLine: typeof e.sourceLine === 'string' ? e.sourceLine.slice(0, 300) : undefined,
          kind: validKind(e.kind),
        }))
        .filter((e) => e.message.length > 0)
    : undefined;
  const diagnostics = Array.isArray(body?.diagnostics)
    ? body.diagnostics
        .filter((d: unknown): d is Record<string, unknown> => Boolean(d) && typeof d === 'object')
        .slice(0, 15)
        .map((d, idx) => ({
          id: typeof d.id === 'string' ? d.id.slice(0, 40) : `d-${idx + 1}`,
          file: validFile(d.file) || ('js' as const),
          line: typeof d.line === 'number' && Number.isFinite(d.line) && d.line > 0 ? Math.floor(d.line) : 1,
          column:
            typeof d.column === 'number' && Number.isFinite(d.column) && d.column > 0
              ? Math.floor(d.column)
              : undefined,
          severity: d.severity === 'warning' ? ('warning' as const) : ('error' as const),
          code: typeof d.code === 'string' ? d.code.slice(0, 40) : 'DIAG',
          message: String(d.message || '').slice(0, 400),
          sourceLine: typeof d.sourceLine === 'string' ? d.sourceLine.slice(0, 300) : undefined,
          suggestion: typeof d.suggestion === 'string' ? d.suggestion.slice(0, 300) : undefined,
        }))
        .filter((d) => d.message.length > 0)
    : undefined;
  const rawMode = String(body?.mode || '').trim().toLowerCase();
  const mode =
    rawMode === 'debug' || rawMode === 'edit' || rawMode === 'build' || rawMode === 'auto'
      ? (rawMode as 'auto' | 'debug' | 'edit' | 'build')
      : undefined;
  const rawActiveFile = String(body?.activeFile || '').trim().toLowerCase();
  const activeFile =
    rawActiveFile === 'html' || rawActiveFile === 'css' || rawActiveFile === 'js'
      ? (rawActiveFile as 'html' | 'css' | 'js')
      : undefined;
  const history = Array.isArray(body?.history)
    ? body.history
        .filter(
          (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
            Boolean(m) &&
            typeof m === 'object' &&
            ((m as { role?: string }).role === 'user' ||
              (m as { role?: string }).role === 'assistant') &&
            typeof (m as { content?: unknown }).content === 'string'
        )
        .slice(-10)
    : undefined;
  const rawPostCtx = body?.postContext as Record<string, unknown> | undefined;
  const postContext =
    rawPostCtx && typeof rawPostCtx === 'object'
      ? {
          title: typeof rawPostCtx.title === 'string' ? rawPostCtx.title : '',
          content: typeof rawPostCtx.content === 'string' ? rawPostCtx.content : '',
        }
      : undefined;
  const selectedElement = sanitizeSelectedElement(body?.selectedElement);
  const model = parseExplicitDeepSeekModel(body?.model);
  return {
    prompt,
    productType,
    activeFile,
    currentFiles,
    runtimeErrors,
    structuredErrors,
    diagnostics,
    mode,
    model,
    history,
    postContext,
    selectedElement,
  };
}

aiRouter.post('/generate-code', requireAuth, requirePermission('ai:generate'), aiRateLimit, async (req, res) => {
  try {
    const parsed = parseCodeAgentBody(req.body as Record<string, unknown>);
    if (!parsed) {
      res.status(400).json({ error: 'Prompt cannot be empty.' });
      return;
    }
    const result = await generateInteractiveCode(parsed);
    res.json(result);
  } catch (err) {
    console.error('POST /api/ai/generate-code error:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to generate interactive code.',
    });
  }
});

aiRouter.post(
  '/generate-code/stream',
  requireAuth,
  requirePermission('ai:generate'),
  aiRateLimit,
  async (req, res) => {
    const parsed = parseCodeAgentBody(req.body as Record<string, unknown>);
    if (!parsed) {
      res.status(400).json({ error: 'Prompt cannot be empty.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEvent = (event: unknown) => {
      if (res.writableEnded) return;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) abortController.abort();
    });

    try {
      await streamCodeStudioAgent(parsed, writeEvent, abortController.signal);
    } catch (err) {
      if (abortController.signal.aborted) return;
      console.error('POST /api/ai/generate-code/stream error:', err);
      writeEvent({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to stream interactive code.',
      });
    } finally {
      if (!res.writableEnded) res.end();
    }
  }
);

aiRouter.post('/scrape-url', requireAuth, requirePermission('ai:generate'), aiRateLimit, async (req, res) => {
  try {
    const url = String(req.body?.url || '').trim();
    if (!url) {
      res.status(400).json({ error: 'Please provide a valid URL.' });
      return;
    }
    const page = await scrapeWebUrl(url);
    res.json({ success: true, page });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Could not read that webpage.',
    });
  }
});

aiRouter.get('/recommend', requireAuth, requirePermission('ai:chat'), async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const limit = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 4;
    const result = await repository.recommendPosts(q, Number.isFinite(limit) ? limit : 4);
    res.json(result);
  } catch (err) {
    console.error('GET /api/ai/recommend error:', err);
    res.json({ posts: [], intent: 'error' });
  }
});
