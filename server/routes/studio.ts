/**
 * @file server/routes/studio.ts
 * Studio export endpoints: authenticated, rate-limited PowerPoint (`.pptx`)
 * generation from `CompanionKit.deck` payloads.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { Router } from 'express';
import { generatePptxBuffer, sanitizeDeckPayload } from '../services/pptxExporter.ts';
import { createRateLimiter } from '../services/rateLimit.ts';
import { requireAuth } from '../services/session.ts';

export const studioRouter = Router();

const exportRateLimit = createRateLimiter({
  keyPrefix: 'studio-export',
  windowMs: 15 * 60 * 1000,
  max: 25,
  keyByUser: true,
  message: 'Too many presentation exports right now. Please wait a moment and try again.',
});

studioRouter.post('/export-pptx', requireAuth, exportRateLimit, async (req, res) => {
  try {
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
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', String(buffer.length));
    res.status(200).send(buffer);
  } catch (err) {
    console.error('POST /api/studio/export-pptx error:', err);
    res.status(500).json({ error: 'Failed to generate PowerPoint presentation.' });
  }
});
