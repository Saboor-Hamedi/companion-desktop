/**
 * @file server/services/webScraper.ts
 * Lightweight, SSRF-safe web article scraper for the Writing Agent.
 * Allows users to paste or drag-and-drop URLs so the Writing Agent can read
 * real online material and turn it into structured posts, notes, or guides.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */

export interface ScrapedPage {
  url: string;
  title: string;
  description: string;
  content: string;
  wordCount: number;
}

const MAX_BYTES = 1_500_000;
const MAX_CONTENT_CHARS = 12_000;
const FETCH_TIMEOUT_MS = 10_000;

/** Extracts up to `limit` unique http(s) URLs from free-form prompt text. */
export function extractUrlsFromText(text: string, limit = 2): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"')\]]+/gi) || [];
  const unique: string[] = [];
  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;:!?]+$/, '');
    if (!unique.includes(cleaned)) unique.push(cleaned);
    if (unique.length >= limit) break;
  }
  return unique;
}

/** Rejects loopback, link-local, private RFC1918, and non-HTTP(S) URLs. */
export function isSafePublicUrl(rawUrl: string): { ok: boolean; parsed?: URL; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Only http:// and https:// URLs are allowed.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:')
  ) {
    return { ok: false, reason: 'Local and private network URLs are blocked.' };
  }

  // Block private IPv4 ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return { ok: false, reason: 'Private IP addresses are blocked.' };
    }
  }

  return { ok: true, parsed };
}

function decodeEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function extractMeta(html: string, nameOrProp: string): string {
  const re = new RegExp(
    `<meta[^>]+(?:name|property)=["']${nameOrProp}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${nameOrProp}["']`,
    'i'
  );
  const m = html.match(re);
  return m ? decodeEntities((m[1] || m[2] || '').trim()) : '';
}

function htmlToReadableText(html: string): { title: string; description: string; content: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title =
    extractMeta(html, 'og:title') ||
    (titleMatch ? decodeEntities(titleMatch[1].replace(/\s+/g, ' ').trim()) : '');
  const description =
    extractMeta(html, 'description') || extractMeta(html, 'og:description') || '';

  // Prefer <article> or <main> if present and substantial
  const articleMatch = html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  let body = articleMatch?.[1] || mainMatch?.[1] || html;
  if (body.replace(/<[^>]+>/g, '').trim().length < 200) {
    body = html;
  }

  const cleaned = body
    .replace(/<(script|style|noscript|svg|iframe|nav|header|footer|aside|form)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/blockquote)[^>]*>/gi, '\n')
    .replace(/<h([1-6])[^>]*>/gi, '\n## ')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<[^>]+>/g, ' ');

  const text = decodeEntities(cleaned)
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    title,
    description,
    content: text.slice(0, MAX_CONTENT_CHARS),
  };
}

/**
 * Fetches and extracts clean readable content from a public web URL.
 */
export async function scrapeWebUrl(rawUrl: string): Promise<ScrapedPage> {
  const check = isSafePublicUrl(rawUrl);
  if (!check.ok || !check.parsed) {
    throw new Error(check.reason || 'Invalid URL.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(check.parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'CompanionDesktopBot/1.0 (+https://companion.local)',
        Accept: 'text/html,text/plain,text/markdown;q=0.9,*/*;q=0.1',
      },
    });

    if (!res.ok) {
      throw new Error(`Could not fetch URL (HTTP ${res.status}).`);
    }

    const finalCheck = isSafePublicUrl(res.url || check.parsed.toString());
    if (!finalCheck.ok) {
      throw new Error('Redirect target is not allowed.');
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (
      contentType &&
      !contentType.includes('text/') &&
      !contentType.includes('application/xhtml') &&
      !contentType.includes('application/xml')
    ) {
      throw new Error(`Unsupported content type: ${contentType.split(';')[0]}`);
    }

    const rawBytes = await res.arrayBuffer();
    const slice = rawBytes.byteLength > MAX_BYTES ? rawBytes.slice(0, MAX_BYTES) : rawBytes;
    const rawText = new TextDecoder('utf-8', { fatal: false }).decode(slice);

    if (contentType.includes('text/plain') || contentType.includes('text/markdown')) {
      const cleanPlain = rawText.trim().slice(0, MAX_CONTENT_CHARS);
      return {
        url: res.url || check.parsed.toString(),
        title: check.parsed.hostname,
        description: '',
        content: cleanPlain,
        wordCount: cleanPlain ? cleanPlain.split(/\s+/).length : 0,
      };
    }

    const extracted = htmlToReadableText(rawText);
    const content = extracted.content || extracted.description;
    return {
      url: res.url || check.parsed.toString(),
      title: extracted.title || check.parsed.hostname,
      description: extracted.description,
      content,
      wordCount: content ? content.split(/\s+/).length : 0,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Timed out while reading the webpage (10s limit).');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
