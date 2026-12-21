/**
 * @file server/services/agentContextUtils.ts
 * DRY shared context-engineering helpers for BOTH the Code Studio Agent and
 * the Writing Agent:
 * - Conversation history compression (keeps recent turns verbatim, summarizes older turns)
 * - Fast/cheap model routing for lightweight chat/edit turns (via optional `DEEPSEEK_FAST_MODEL`)
 * - Deterministic zero-token Code Studio pre-check tool facts (exact HTML IDs,
 *   JS selectors, CSS variables, and missing IDs) so the model stops guessing.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type { StudioProjectFiles } from '../../src/types/index.ts';

export interface ConversationTurn {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Compresses conversation history cleanly: keeps the latest `maxRecentTurns`
 * turns verbatim (bounded per turn) and folds older turns into a single tight
 * `[EARLIER CONTEXT]` recap so long threads preserve memory without draining tokens.
 */
export function compressConversationHistory(
  history: ConversationTurn[] | undefined,
  maxRecentTurns = 6,
  maxTurnChars = 550,
  maxRecapChars = 700
): ConversationTurn[] {
  const clean = (history || [])
    .filter((m) => m && m.content?.trim())
    .map((m) => ({ role: m.role, content: m.content.trim() }));

  if (clean.length === 0) return [];

  const recent = clean.slice(-maxRecentTurns).map((m) => ({
    role: m.role,
    content:
      m.content.length <= maxTurnChars ? m.content : `${m.content.slice(0, maxTurnChars - 1)}…`,
  }));

  const older = clean.slice(0, Math.max(0, clean.length - maxRecentTurns));
  if (older.length === 0) return recent;

  const recapLines = older
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'Agent'}: ${m.content.replace(/\s+/g, ' ').slice(0, 90)}`);
  let recap = `[EARLIER CONVERSATION SUMMARY]\n${recapLines.join('\n')}`;
  if (recap.length > maxRecapChars) recap = `${recap.slice(0, maxRecapChars - 1)}…`;

  return [{ role: 'user', content: recap }, ...recent];
}

/**
 * Selects the optimal model for a task. When the user explicitly picks a
 * validated DeepSeek model in the Studio composer, honor it directly.
 * Otherwise, if `DEEPSEEK_FAST_MODEL` is set in `.env`, lightweight `chat`
 * turns route there automatically to save latency and cost.
 */
export function resolveAgentModelName(
  defaultModel: string,
  kind: 'chat' | 'edit' | 'debug' | 'build' | 'write',
  requestedModel?: string
): string {
  const explicit = (requestedModel || '').trim();
  if (explicit && explicit !== 'auto') {
    return explicit;
  }
  if (kind === 'chat') {
    const fastModel = (process.env.DEEPSEEK_FAST_MODEL || '').trim();
    if (fastModel) return fastModel;
  }
  return defaultModel;
}

/**
 * Deterministic zero-token static pre-check report giving the Code Studio Agent
 * verified facts about the workspace (exact HTML IDs, CSS variables, JS selectors,
 * and missing ID mismatches) before it plans a single token of code.
 */
export function buildVerifiedWorkspaceFacts(files: StudioProjectFiles): string {
  const htmlIds = new Set<string>();
  const idAttrRe = /\bid\s*=\s*["']([A-Za-z0-9_-]+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = idAttrRe.exec(files.html)) !== null) htmlIds.add(m[1]);

  const queriedIds = new Set<string>();
  const queryRe = /(?:getElementById\(\s*['"]([A-Za-z0-9_-]+)['"]\s*\)|querySelector\(\s*['"]#([A-Za-z0-9_-]+)['"]\s*\))/g;
  while ((m = queryRe.exec(files.js)) !== null) {
    const id = m[1] || m[2];
    if (id) queriedIds.add(id);
  }

  const missingIds = Array.from(queriedIds).filter((id) => {
    if (htmlIds.has(id)) return false;
    // Ignore IDs dynamically created in JS
    return !new RegExp(`\\.id\\s*=\\s*["'\`]${id}["'\`]`).test(files.js);
  });

  const cssVars = new Set<string>();
  const varRe = /--([a-zA-Z0-9_-]+)\s*:/g;
  while ((m = varRe.exec(files.css)) !== null) cssVars.add(`--${m[1]}`);

  const lines: string[] = [];
  if (htmlIds.size > 0) {
    lines.push(`Verified HTML IDs (${htmlIds.size}): ${Array.from(htmlIds).slice(0, 40).map((id) => `#${id}`).join(', ')}`);
  }
  if (cssVars.size > 0) {
    lines.push(`Verified CSS vars (${cssVars.size}): ${Array.from(cssVars).slice(0, 24).join(', ')}`);
  }
  if (missingIds.length > 0) {
    lines.push(`⚠ Missing in index.html: ${missingIds.map((id) => `#${id}`).join(', ')}`);
  }
  return lines.join('\n');
}
