/**
 * @file src/utils/aiModels.ts
 * Canonical allowlist and metadata for official public DeepSeek API models
 * (`api.deepseek.com`) shared across the Studio composer dropdown, user
 * preferences, server AI routes, and the Supabase Edge Function.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */

export type DeepSeekModelId =
  | 'deepseek-flash'
  | 'deepseek-flash:thinking'
  | 'deepseek-v4-pro'
  | 'deepseek-v4-pro:thinking';

export type DeepSeekApiModelName = 'deepseek-flash' | 'deepseek-v4-pro';
export type DeepSeekThinkingType = 'enabled' | 'disabled';
export type DeepSeekReasoningEffort = 'none' | 'low' | 'high' | 'max';

export interface DeepSeekApiConfig {
  apiModel: DeepSeekApiModelName;
  thinking: DeepSeekThinkingType;
  reasoningEffort: DeepSeekReasoningEffort;
}

export interface DeepSeekModelOption {
  id: DeepSeekModelId;
  apiModel: DeepSeekApiModelName;
  thinking: DeepSeekThinkingType;
  reasoningEffort: DeepSeekReasoningEffort;
  label: string;
  shortLabel: string;
  badge: string;
  description: string;
}

export const DEFAULT_DEEPSEEK_MODEL: DeepSeekModelId = 'deepseek-flash';

export const DEEPSEEK_MODELS: readonly DeepSeekModelOption[] = [
  {
    id: 'deepseek-flash',
    apiModel: 'deepseek-flash',
    thinking: 'disabled',
    reasoningEffort: 'none',
    label: 'DeepSeek V4.1 Flash',
    shortLabel: 'V4.1 Flash',
    badge: 'Fast · $',
    description: 'Fastest & cheapest ($0.15–$0.30/1M in) · 1M context for quick edits & builds',
  },
  {
    id: 'deepseek-flash:thinking',
    apiModel: 'deepseek-flash',
    thinking: 'enabled',
    reasoningEffort: 'high',
    label: 'DeepSeek V4.1 Flash Think',
    shortLabel: 'Flash Think',
    badge: 'Think · $',
    description: 'High-effort reasoning at Flash pricing · strong daily coding & debugging',
  },
  {
    id: 'deepseek-v4-pro',
    apiModel: 'deepseek-v4-pro',
    thinking: 'disabled',
    reasoningEffort: 'none',
    label: 'DeepSeek V4 Pro',
    shortLabel: 'V4 Pro',
    badge: 'Pro · $$',
    description: 'Flagship V4 Pro ($0.66–$1.32/1M in) · 1M context for crisp writing & UI builds',
  },
  {
    id: 'deepseek-v4-pro:thinking',
    apiModel: 'deepseek-v4-pro',
    thinking: 'enabled',
    reasoningEffort: 'max',
    label: 'DeepSeek V4 Pro Max',
    shortLabel: 'V4 Pro Max',
    badge: 'Max · $$$',
    description: 'Maximum reasoning effort · toughest game physics, refactors & deep bugs',
  },
] as const;

const MODEL_BY_ID = new Map<string, DeepSeekModelOption>(
  DEEPSEEK_MODELS.map((m) => [m.id, m])
);

/** Returns true if a string is a supported public DeepSeek model selection ID. */
export function isDeepSeekModelId(value: unknown): value is DeepSeekModelId {
  return typeof value === 'string' && MODEL_BY_ID.has(value.trim());
}

/**
 * Normalizes any raw preference or request payload into a valid DeepSeekModelId,
 * smoothly migrating retired legacy IDs (`deepseek-chat`, `deepseek-reasoner`, `auto`).
 */
export function normalizeDeepSeekModelId(value: unknown): DeepSeekModelId {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (MODEL_BY_ID.has(trimmed)) return trimmed as DeepSeekModelId;
    if (trimmed === 'deepseek-reasoner') return 'deepseek-v4-pro:thinking';
    if (trimmed === 'deepseek-chat' || trimmed === 'deepseek-v4-flash' || trimmed === 'auto') {
      return 'deepseek-flash';
    }
  }
  return DEFAULT_DEEPSEEK_MODEL;
}

/**
 * Extracts a validated DeepSeek model selection ID for server routes.
 * Returns `undefined` for unrecognized values so routes fall back to `deepseek-flash`.
 */
export function parseExplicitDeepSeekModel(value: unknown): DeepSeekModelId | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (MODEL_BY_ID.has(trimmed)) return trimmed as DeepSeekModelId;
  if (trimmed === 'deepseek-reasoner') return 'deepseek-v4-pro:thinking';
  if (trimmed === 'deepseek-chat' || trimmed === 'deepseek-v4-flash') return 'deepseek-flash';
  return undefined;
}

/**
 * Resolves any DeepSeekModelId into the exact official `api.deepseek.com`
 * request parameters (`model`, `thinking`, `reasoningEffort`).
 */
export function resolveDeepSeekApiConfig(value: unknown): DeepSeekApiConfig {
  const id = normalizeDeepSeekModelId(value);
  const opt = MODEL_BY_ID.get(id) ?? DEEPSEEK_MODELS[0];
  return {
    apiModel: opt.apiModel,
    thinking: opt.thinking,
    reasoningEffort: opt.reasoningEffort,
  };
}
