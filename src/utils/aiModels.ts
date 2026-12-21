/**
 * @file src/utils/aiModels.ts
 * Canonical allowlist and metadata for selectable DeepSeek models shared across
 * the Studio composer dropdown, preferences persistence, and server AI routes.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */

export type DeepSeekModelId = 'auto' | 'deepseek-chat' | 'deepseek-reasoner';

export interface DeepSeekModelOption {
  id: DeepSeekModelId;
  label: string;
  shortLabel: string;
  badge: string;
  description: string;
}

export const DEFAULT_DEEPSEEK_MODEL: DeepSeekModelId = 'deepseek-chat';

export const DEEPSEEK_MODELS: readonly DeepSeekModelOption[] = [
  {
    id: 'deepseek-chat',
    label: 'DeepSeek V3.2',
    shortLabel: 'DeepSeek V3.2',
    badge: 'Fast · $',
    description: 'Low-cost everyday writing, editing & fast code builds',
  },
  {
    id: 'deepseek-reasoner',
    label: 'DeepSeek R1',
    shortLabel: 'DeepSeek R1',
    badge: 'Thinking · $$',
    description: 'Deep chain-of-thought reasoning for complex games & bugs',
  },
  {
    id: 'auto',
    label: 'Server Default',
    shortLabel: 'Auto',
    badge: 'Env',
    description: 'Uses your configured server .env / Edge model',
  },
] as const;

const VALID_MODEL_SET = new Set<string>(DEEPSEEK_MODELS.map((m) => m.id));

/** Returns true if a string is a supported DeepSeek preference ID. */
export function isDeepSeekModelId(value: unknown): value is DeepSeekModelId {
  return typeof value === 'string' && VALID_MODEL_SET.has(value.trim());
}

/** Normalizes any raw preference or request payload into a valid DeepSeekModelId. */
export function normalizeDeepSeekModelId(value: unknown): DeepSeekModelId {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (VALID_MODEL_SET.has(trimmed)) return trimmed as DeepSeekModelId;
  }
  return DEFAULT_DEEPSEEK_MODEL;
}

/**
 * Extracts an explicit API model override for server routes (`deepseek-chat` or
 * `deepseek-reasoner`). Returns `undefined` for `'auto'` or invalid values so
 * the backend falls back cleanly to its configured default model.
 */
export function parseExplicitDeepSeekModel(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (trimmed === 'deepseek-chat' || trimmed === 'deepseek-reasoner') {
    return trimmed;
  }
  return undefined;
}
