/**
 * @file server/routes/studio.ts
 * Studio export endpoints: authenticated, rate-limited PowerPoint (`.pptx`)
 * and real 16:9 widescreen PDF (`.pdf`) generation from `CompanionKit.deck` payloads.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { Router } from 'express';
import { sanitizeDeckPayload } from '../services/deckSchema.ts';
import { generatePdfBuffer } from '../services/pdfExporter.ts';
import { generatePptxBuffer } from '../services/pptxExporter.ts';
import { createRateLimiter } from '../services/rateLimit.ts';
import { requireAuth } from '../services/session.ts';

export const studioRouter = Router();

const exportRateLimit = createRateLimiter({
  keyPrefix: 'studio-export',
  windowMs: 15 * 60 * 1000,
  max: 35,
  keyByUser: true,
  message: 'Too many presentation exports right now. Please wait a moment and try again.',
});

const MAX_EXPORT_CONTENT_BYTES = 6 * 1024 * 1024;

function isOversizedPayload(contentLengthHeader: string | undefined): boolean {
  const len = Number(contentLengthHeader);
  return Number.isFinite(len) && len > MAX_EXPORT_CONTENT_BYTES;
}

studioRouter.post('/export-pptx', requireAuth, exportRateLimit, async (req, res) => {
  try {
    if (isOversizedPayload(req.headers['content-length'])) {
      res.status(413).json({ error: 'Presentation payload is too large to export.' });
      return;
    }
    const payload = sanitizeDeckPayload(req.body);
    if (!payload) {
      res.status(400).json({ error: 'Invalid slide deck payload. Provide at least one slide.' });
      return;
    }
    const { buffer, filename } = await generatePptxBuffer(payload);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', String(buffer.length));
    res.status(200).send(buffer);
  } catch (err) {
    console.error('POST /api/studio/export-pptx error:', err);
    res.status(500).json({ error: 'Failed to generate PowerPoint presentation.' });
  }
});

studioRouter.post('/export-pdf', requireAuth, exportRateLimit, async (req, res) => {
  try {
    if (isOversizedPayload(req.headers['content-length'])) {
      res.status(413).json({ error: 'Presentation payload is too large to export.' });
      return;
    }
    const payload = sanitizeDeckPayload(req.body);
    if (!payload) {
      res.status(400).json({ error: 'Invalid slide deck payload. Provide at least one slide.' });
      return;
    }
    const { buffer, filename } = await generatePdfBuffer(payload);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', String(buffer.length));
    res.status(200).send(buffer);
  } catch (err) {
    console.error('POST /api/studio/export-pdf error:', err);
    res.status(500).json({ error: 'Failed to generate PDF presentation.' });
  }
});
