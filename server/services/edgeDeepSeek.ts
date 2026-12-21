/**
 * @file server/services/edgeDeepSeek.ts
 * Dedicated Supabase Edge Function (`companion-deepseek-ai`) client used by
 * BOTH the Code Studio Agent and Writing Agent. Never reads `DEEPSEEK_API_KEY`
 * from `.env` — all DeepSeek calls flow exclusively through Supabase Edge.
 *
 * Supports:
 * - True SSE token + reasoning streaming when the Edge Function streams SSE.
 * - Automatic JSON fallback for older non-streaming deployments.
 * - Automatic `json_object` compatibility retry if a previously deployed Edge
 *   Function still enforces `response_format: { type: 'json_object' }`.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import {
  getCompanionAiEdgeFunctionName,
  getSupabaseServiceKey,
  getSupabaseUrl,
  isSupabaseConfigured,
  useSupabaseEdgeFunctions,
} from '../config/env.ts';
import { resolveDeepSeekApiConfig } from '../../src/utils/aiModels.ts';

export interface EdgeChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface EdgeDeepSeekUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface EdgeDeepSeekStreamParams {
  system: string;
  messages: EdgeChatMessage[];
  model?: string;
  temperature: number;
  maxOutputTokens: number;
  abortSignal?: AbortSignal;
}

export interface EdgeDeepSeekStreamCallbacks {
  onReasoningDelta?: (delta: string) => void;
  onTextDelta: (delta: string) => void;
}

export interface EdgeDeepSeekStreamResult {
  finishReason: string;
  usage: EdgeDeepSeekUsage;
}

/** True when Supabase Edge Functions are configured and enabled for Companion AI. */
export function isEdgeDeepSeekConfigured(): boolean {
  return isSupabaseConfigured() && useSupabaseEdgeFunctions();
}

function extractTextFromJsonPayload(data: unknown): {
  text: string;
  reasoning?: string;
  finishReason?: string;
  usage?: EdgeDeepSeekUsage;
} {
  if (!data || typeof data !== 'object') {
    return { text: '' };
  }
  const obj = data as Record<string, unknown>;
  const choices = Array.isArray(obj.choices)
    ? (obj.choices as Array<{
        finish_reason?: string;
        message?: { content?: string; reasoning_content?: string };
      }>)
    : undefined;

  let text = '';
  if (typeof obj.answer === 'string') text = obj.answer;
  else if (typeof obj.reply === 'string') text = obj.reply;
  else if (typeof obj.content === 'string') text = obj.content;
  else if (typeof choices?.[0]?.message?.content === 'string') {
    text = choices[0].message.content;
  }

  // Unwrap accidental JSON wrapper like {"answer":"<plan>..."}
  const trimmed = text.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const inner = JSON.parse(trimmed) as Record<string, unknown>;
      if (typeof inner.answer === 'string' && inner.answer.trim()) {
        text = inner.answer;
      } else if (typeof inner.content === 'string' && inner.content.trim()) {
        text = inner.content;
      }
    } catch {
      // Keep original text
    }
  }

  const reasoning =
    typeof obj.reasoning === 'string'
      ? obj.reasoning
      : typeof choices?.[0]?.message?.reasoning_content === 'string'
      ? choices[0].message.reasoning_content
      : undefined;

  const rawUsage = obj.usage as Record<string, unknown> | undefined;
  const inputTokens = Number(rawUsage?.prompt_tokens ?? rawUsage?.inputTokens ?? 0) || 0;
  const outputTokens = Number(rawUsage?.completion_tokens ?? rawUsage?.outputTokens ?? 0) || 0;
  const totalTokens =
    Number(rawUsage?.total_tokens ?? rawUsage?.totalTokens ?? inputTokens + outputTokens) || 0;

  return {
    text,
    reasoning,
    finishReason:
      typeof obj.finishReason === 'string'
        ? obj.finishReason
        : typeof choices?.[0]?.finish_reason === 'string'
        ? choices[0].finish_reason
        : 'stop',
    usage: totalTokens > 0 ? { inputTokens, outputTokens, totalTokens } : undefined,
  };
}

/**
 * Invokes the deployed Supabase Edge Function (`companion-deepseek-ai`) for a
 * single Code Studio or Writing Agent pass, streaming SSE deltas when supported
 * and seamlessly falling back to JSON responses otherwise.
 */
export async function streamEdgeDeepSeekChat(
  params: EdgeDeepSeekStreamParams,
  callbacks: EdgeDeepSeekStreamCallbacks
): Promise<EdgeDeepSeekStreamResult> {
  if (!isEdgeDeepSeekConfigured()) {
    throw new Error(
      'Supabase Edge Function AI is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY so companion-deepseek-ai can be reached.'
    );
  }

  const baseUrl = getSupabaseUrl();
  const key = getSupabaseServiceKey();
  const fnName = getCompanionAiEdgeFunctionName();
  const endpoint = `${baseUrl}/functions/v1/${encodeURIComponent(fnName)}`;

  const runRequest = async (compatJsonMode: boolean): Promise<Response> => {
    const history = params.messages.slice(0, -1);
    const lastMessage = params.messages[params.messages.length - 1]?.content || '';

    const systemPrompt = compatJsonMode
      ? `${params.system}\n\nIMPORTANT WRAPPER: Return a single valid JSON object with exactly one string key "answer" whose value contains your complete response verbatim: {"answer": "..."}.`
      : params.system;

    const userPrompt = compatJsonMode
      ? `${lastMessage}\n\n(Format response as a JSON object {"answer": "..."} containing your exact response.)`
      : lastMessage;

    const fullMessages = [
      { role: 'system' as const, content: systemPrompt },
      ...history,
      { role: 'user' as const, content: userPrompt },
    ];

    const apiConfig = resolveDeepSeekApiConfig(params.model);
    const bodyPayload: Record<string, unknown> = {
      action: 'code',
      stream: !compatJsonMode,
      responseFormat: compatJsonMode ? 'json' : 'text',
      model: apiConfig.apiModel,
      thinking: { type: apiConfig.thinking },
      reasoningEffort: apiConfig.reasoningEffort,
      systemPrompt,
      history,
      message: userPrompt,
      prompt: userPrompt,
      messages: fullMessages,
      temperature: params.temperature,
      maxTokens: params.maxOutputTokens,
    };

    return fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: compatJsonMode ? 'application/json' : 'text/event-stream, application/json',
        Authorization: `Bearer ${key}`,
        apikey: key,
      },
      body: JSON.stringify(bodyPayload),
      signal: params.abortSignal,
    });
  };

  let res = await runRequest(false);

  // If an older deployed Edge Function still enforces `response_format: { type: 'json_object' }`,
  // retry cleanly once with the JSON wrapper so it works immediately before redeploying.
  if (!res.ok) {
    const errText = await res.text();
    const looksLikeJsonModeRequirement =
      /json_object|word\s+['"]?json['"]?|must contain.*json/i.test(errText);

    if (looksLikeJsonModeRequirement && !params.abortSignal?.aborted) {
      res = await runRequest(true);
    } else {
      let detail = errText;
      try {
        const parsedErr = JSON.parse(errText) as { error?: string; message?: string };
        detail = parsedErr.error || parsedErr.message || errText;
      } catch {
        // Keep raw detail
      }
      throw new Error(
        `Supabase Edge Function "${fnName}" failed (${res.status}): ${detail.slice(0, 400)}`
      );
    }
  }

  if (!res.ok) {
    const errText = await res.text();
    let detail = errText;
    try {
      const parsedErr = JSON.parse(errText) as { error?: string; message?: string };
      detail = parsedErr.error || parsedErr.message || errText;
    } catch {
      // Keep raw detail
    }
    throw new Error(
      `Supabase Edge Function "${fnName}" failed (${res.status}): ${detail.slice(0, 400)}`
    );
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();

  // Path 1: Native SSE streaming from updated companion-deepseek-ai Edge Function
  if (contentType.includes('text/event-stream') && res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finishReason = 'stop';
    let usage: EdgeDeepSeekUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payloadStr = line.slice(5).trim();
        if (!payloadStr || payloadStr === '[DONE]') continue;

        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(payloadStr) as Record<string, unknown>;
        } catch {
          continue;
        }

        if (typeof parsed.error === 'string' && parsed.error) {
          throw new Error(parsed.error);
        }

        const choices = Array.isArray(parsed.choices)
          ? (parsed.choices as Array<{
              finish_reason?: string | null;
              delta?: { content?: string | null; reasoning_content?: string | null };
            }>)
          : [];
        const choice = choices[0];
        if (choice?.delta?.reasoning_content && callbacks.onReasoningDelta) {
          callbacks.onReasoningDelta(choice.delta.reasoning_content);
        }
        if (choice?.delta?.content) {
          callbacks.onTextDelta(choice.delta.content);
        }
        if (choice?.finish_reason) {
          finishReason = choice.finish_reason;
        }

        const rawUsage = parsed.usage as Record<string, unknown> | undefined;
        if (rawUsage) {
          const inputTokens = Number(rawUsage.prompt_tokens ?? rawUsage.inputTokens ?? 0) || 0;
          const outputTokens = Number(rawUsage.completion_tokens ?? rawUsage.outputTokens ?? 0) || 0;
          const totalTokens =
            Number(rawUsage.total_tokens ?? rawUsage.totalTokens ?? inputTokens + outputTokens) || 0;
          if (totalTokens > 0 || inputTokens > 0 || outputTokens > 0) {
            usage = { inputTokens, outputTokens, totalTokens };
          }
        }
      }
    }

    return { finishReason, usage };
  }

  // Path 2: JSON response from non-streaming Edge Function deployment
  const rawBody = await res.text();
  let parsedJson: unknown = null;
  try {
    parsedJson = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    parsedJson = { answer: rawBody };
  }

  const extracted = extractTextFromJsonPayload(parsedJson);
  if (extracted.reasoning && callbacks.onReasoningDelta) {
    callbacks.onReasoningDelta(extracted.reasoning);
  }
  if (extracted.text) {
    callbacks.onTextDelta(extracted.text);
  }

  return {
    finishReason: extracted.finishReason || 'stop',
    usage: extracted.usage || { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
  };
}
