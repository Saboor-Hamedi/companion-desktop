import crypto from 'node:crypto';

/**
 * In-memory password reset verification code service.
 *
 * Codes are 6-digit numeric strings stored only as HMAC-SHA256 digests keyed
 * with a server-side secret. Each code expires after 10 minutes, allows at most
 * 5 verification attempts, and is single-use.
 *
 * Email delivery uses Resend when `RESEND_API_KEY` is configured in `.env`.
 * In non-production environments without an email provider, the code is logged
 * to the server console and returned as `devCode` so local developers can test
 * the flow end-to-end without SMTP setup.
 */

export const RESET_CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const RESET_MAX_ATTEMPTS = 5;
export const RESET_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

interface ResetEntry {
  codeHash: string;
  expiresAt: number;
  attempts: number;
  sentAt: number;
}

const resetStore = new Map<string, ResetEntry>();

const EPHEMERAL_HMAC_SECRET = crypto.randomBytes(32).toString('hex');

function getHmacSecret(): string {
  const configured = (process.env.SESSION_SECRET || '').trim();
  if (configured.length >= 16) return configured;
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    ''
  ).trim();
  if (supabaseKey.length >= 16) {
    return crypto
      .createHmac('sha256', 'companion-reset-key-v1')
      .update(supabaseKey)
      .digest('hex');
  }
  return EPHEMERAL_HMAC_SECRET;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashCode(email: string, code: string): string {
  return crypto
    .createHmac('sha256', getHmacSecret())
    .update(`${normalizeEmail(email)}:${code.trim()}`)
    .digest('hex');
}

function pruneExpired(now: number): void {
  if (resetStore.size < 200) return;
  for (const [key, entry] of resetStore.entries()) {
    if (entry.expiresAt <= now) resetStore.delete(key);
  }
}

export function isResetEmailConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY || '').trim());
}

export function isNonProduction(): boolean {
  return process.env.NODE_ENV !== 'production';
}

export function generateResetCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function createResetCode(
  email: string,
  options: { now?: number; ttlMs?: number; skipCooldown?: boolean } = {}
):
  | { ok: true; code: string; expiresInSec: number }
  | { ok: false; retryAfterSec: number } {
  const now = options.now ?? Date.now();
  const ttlMs = options.ttlMs ?? RESET_CODE_TTL_MS;
  const key = normalizeEmail(email);

  pruneExpired(now);

  const existing = resetStore.get(key);
  if (existing && !options.skipCooldown && existing.expiresAt > now) {
    const elapsed = now - existing.sentAt;
    if (elapsed < RESET_RESEND_COOLDOWN_MS) {
      return {
        ok: false,
        retryAfterSec: Math.max(1, Math.ceil((RESET_RESEND_COOLDOWN_MS - elapsed) / 1000)),
      };
    }
  }

  const code = generateResetCode();
  resetStore.set(key, {
    codeHash: hashCode(key, code),
    expiresAt: now + ttlMs,
    attempts: 0,
    sentAt: now,
  });

  return {
    ok: true,
    code,
    expiresInSec: Math.ceil(ttlMs / 1000),
  };
}

export type VerifyResetResult =
  | { ok: true }
  | { ok: false; reason: 'missing' | 'expired' | 'too_many_attempts' | 'invalid'; attemptsLeft?: number };

export function verifyAndConsumeResetCode(
  email: string,
  rawCode: string,
  options: { now?: number } = {}
): VerifyResetResult {
  const now = options.now ?? Date.now();
  const key = normalizeEmail(email);
  const code = String(rawCode || '').replace(/\s+/g, '');

  const entry = resetStore.get(key);
  if (!entry) return { ok: false, reason: 'missing' };

  if (entry.expiresAt <= now) {
    resetStore.delete(key);
    return { ok: false, reason: 'expired' };
  }

  if (entry.attempts >= RESET_MAX_ATTEMPTS) {
    resetStore.delete(key);
    return { ok: false, reason: 'too_many_attempts' };
  }

  if (!/^\d{6}$/.test(code)) {
    entry.attempts += 1;
    const attemptsLeft = Math.max(0, RESET_MAX_ATTEMPTS - entry.attempts);
    if (attemptsLeft === 0) resetStore.delete(key);
    return { ok: false, reason: 'invalid', attemptsLeft };
  }

  const candidateHash = hashCode(key, code);
  const a = Buffer.from(entry.codeHash, 'hex');
  const b = Buffer.from(candidateHash, 'hex');
  const matches = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!matches) {
    entry.attempts += 1;
    const attemptsLeft = Math.max(0, RESET_MAX_ATTEMPTS - entry.attempts);
    if (attemptsLeft === 0) {
      resetStore.delete(key);
      return { ok: false, reason: 'too_many_attempts' };
    }
    return { ok: false, reason: 'invalid', attemptsLeft };
  }

  resetStore.delete(key);
  return { ok: true };
}

export async function sendPasswordResetEmail(
  toEmail: string,
  code: string
): Promise<{ delivery: 'email' | 'console'; error?: string }> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    console.info(
      `[auth:password-reset] Verification code for ${toEmail}: ${code} (expires in 10 minutes). ` +
        'Set RESEND_API_KEY in .env to deliver reset emails automatically.'
    );
    return { delivery: 'console' };
  }

  const fromEmail = (process.env.RESEND_FROM_EMAIL || 'Companion <onboarding@resend.dev>').trim();

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject: 'Your Companion password reset code',
        text: `Your Companion verification code is: ${code}\n\nThis code expires in 10 minutes. If you did not request a password reset, you can safely ignore this email.`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #18181b;">
            <h2 style="margin: 0 0 12px; font-size: 20px;">Reset your Companion password</h2>
            <p style="margin: 0 0 20px; color: #52525b; font-size: 14px; line-height: 1.5;">
              Enter this 6-digit verification code in Companion to choose a new password. It expires in 10 minutes.
            </p>
            <div style="background: #f4f4f5; border-radius: 10px; padding: 16px; text-align: center; letter-spacing: 8px; font-size: 28px; font-weight: 700; color: #18181b;">
              ${code}
            </div>
            <p style="margin: 20px 0 0; color: #71717a; font-size: 12px;">
              If you did not request this reset, you can safely ignore this email.
            </p>
          </div>
        `,
      }),
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      console.error('[auth:password-reset] Resend delivery failed:', res.status, bodyText);
      return { delivery: 'console', error: `Email delivery failed (${res.status}).` };
    }

    return { delivery: 'email' };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error sending email';
    console.error('[auth:password-reset] Resend request error:', message);
    return { delivery: 'console', error: message };
  }
}

/** Clears reset entries (used by unit tests). */
export function clearResetStoreForTests(): void {
  resetStore.clear();
}
