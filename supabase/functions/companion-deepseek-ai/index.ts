// Supabase Edge Function: companion-deepseek-ai
//
// Deno runtime. Handles ALL Companion AI workloads via DeepSeek:
//   { action: "chat",     message, mode, model?, history, systemPrompt, prompt, context }
//   { action: "code",     stream?, responseFormat?, model?, messages?, prompt, history, systemPrompt, temperature, maxTokens }
//   { action: "generate", prompt, tone, model?, systemPrompt }
//
// Deploy:
//   npx supabase functions deploy companion-deepseek-ai --project-ref <ref>
// Required secrets:
//   npx supabase secrets set DEEPSEEK_API_KEY=sk-... DEEPSEEK_MODEL=deepseek-flash

const DEFAULT_DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';
const DEFAULT_MODEL = 'deepseek-flash';

function getDeepSeekEndpoint(): string {
  const custom = (Deno.env.get('DEEPSEEK_BASE_URL') || '').trim().replace(/\/+$/, '');
  if (!custom) return DEFAULT_DEEPSEEK_URL;
  return custom.endsWith('/chat/completions') ? custom : `${custom}/chat/completions`;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

interface ThinkingConfig {
  type?: 'enabled' | 'disabled';
}

interface ChatPayload {
  action?: 'chat' | 'code';
  message?: string;
  mode?: string;
  model?: string;
  thinking?: ThinkingConfig;
  reasoningEffort?: 'none' | 'low' | 'high' | 'max';
  stream?: boolean;
  responseFormat?: 'json' | 'text';
  messages?: ChatMessage[];
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  systemPrompt?: string;
  prompt?: string;
  maxTokens?: number;
  temperature?: number;
  context?: {
    posts?: Array<{ id: string; title: string; category: string; url: string; snippet?: string }>;
  };
}

interface GeneratePayload {
  action: 'generate';
  prompt?: string;
  tone?: string;
  model?: string;
  thinking?: ThinkingConfig;
  reasoningEffort?: 'none' | 'low' | 'high' | 'max';
  systemPrompt?: string;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

interface ResolvedModelSpec {
  model: string;
  thinkingType?: 'enabled' | 'disabled';
  reasoningEffort?: 'none' | 'low' | 'high' | 'max';
}

function resolveDeepSeekModelSpec(
  requestedModel?: string,
  thinking?: ThinkingConfig,
  reasoningEffort?: string
): ResolvedModelSpec {
  const clean = (requestedModel || '').trim();
  let model = Deno.env.get('DEEPSEEK_MODEL') || DEFAULT_MODEL;
  let thinkingType: 'enabled' | 'disabled' | undefined =
    thinking?.type === 'enabled' || thinking?.type === 'disabled' ? thinking.type : undefined;
  let effort: 'none' | 'low' | 'high' | 'max' | undefined =
    reasoningEffort === 'none' ||
    reasoningEffort === 'low' ||
    reasoningEffort === 'high' ||
    reasoningEffort === 'max'
      ? reasoningEffort
      : undefined;

  if (clean === 'deepseek-flash' || clean === 'deepseek-v4-flash' || clean === 'deepseek-chat') {
    model = 'deepseek-flash';
  } else if (clean === 'deepseek-flash:thinking') {
    model = 'deepseek-flash';
    thinkingType = thinkingType ?? 'enabled';
    effort = effort ?? 'high';
  } else if (clean === 'deepseek-v4-pro') {
    model = 'deepseek-v4-pro';
  } else if (clean === 'deepseek-v4-pro:thinking' || clean === 'deepseek-reasoner') {
    model = 'deepseek-v4-pro';
    thinkingType = thinkingType ?? 'enabled';
    effort = effort ?? 'max';
  }

  return { model, thinkingType, reasoningEffort: effort };
}

function resolveModelMaxCap(model: string): number {
  const envCap = Number(Deno.env.get('DEEPSEEK_MAX_TOKENS'));
  if (Number.isFinite(envCap) && envCap > 0) return envCap;
  return model.includes('reasoner') || model.includes('flash') || model.includes('v4')
    ? 32768
    : 8192;
}

function buildMessagesFromPayload(payload: ChatPayload, fallbackSystem: string): ChatMessage[] {
  if (Array.isArray(payload.messages) && payload.messages.length > 0) {
    return payload.messages
      .filter(
        (m) =>
          m &&
          typeof m.content === 'string' &&
          (m.role === 'system' || m.role === 'user' || m.role === 'assistant')
      )
      .map((m) => ({ role: m.role, content: m.content }));
  }

  const messages: ChatMessage[] = [
    { role: 'system', content: payload.systemPrompt || fallbackSystem },
  ];
  for (const turn of (payload.history || []).slice(-10)) {
    if (turn?.content && (turn.role === 'user' || turn.role === 'assistant')) {
      messages.push({ role: turn.role, content: String(turn.content) });
    }
  }
  const userContent = (payload.prompt || payload.message || '').trim();
  if (userContent) {
    messages.push({ role: 'user', content: userContent });
  }
  return messages;
}

async function callDeepSeek(
  messages: ChatMessage[],
  temperature: number,
  maxTokens?: number,
  requestedModel?: string,
  useJsonObject = true,
  thinking?: ThinkingConfig,
  reasoningEffort?: string
): Promise<{
  content: string;
  reasoning?: string;
  finishReason?: string;
  usage?: Record<string, unknown>;
}> {
  const apiKey = Deno.env.get('DEEPSEEK_API_KEY');
  if (!apiKey) {
    throw new Error('DEEPSEEK_API_KEY is not configured in Supabase Edge Function secrets.');
  }
  const spec = resolveDeepSeekModelSpec(requestedModel, thinking, reasoningEffort);
  const modelMaxCap = resolveModelMaxCap(spec.model);
  const thinkingEnabled = spec.thinkingType === 'enabled';

  const reqBody: Record<string, unknown> = {
    model: spec.model,
    messages,
    stream: false,
    ...(thinkingEnabled ? {} : { temperature }),
    ...(spec.thinkingType ? { thinking: { type: spec.thinkingType } } : {}),
    ...(spec.reasoningEffort ? { reasoning_effort: spec.reasoningEffort } : {}),
    ...(Number.isFinite(maxTokens) && Number(maxTokens) > 0
      ? { max_tokens: Math.min(Number(maxTokens), modelMaxCap) }
      : {}),
  };
  if (useJsonObject) {
    reqBody.response_format = { type: 'json_object' };
  }

  const res = await fetch(getDeepSeekEndpoint(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(reqBody),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`DeepSeek API error ${res.status}: ${detail.slice(0, 400)}`);
  }

  const data = await res.json();
  const choice = data?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('DeepSeek returned an empty completion.');
  }
  return {
    content: content.trim(),
    reasoning:
      typeof choice?.message?.reasoning_content === 'string'
        ? choice.message.reasoning_content
        : undefined,
    finishReason: typeof choice?.finish_reason === 'string' ? choice.finish_reason : 'stop',
    usage: data?.usage,
  };
}

async function handleStream(payload: ChatPayload): Promise<Response> {
  const apiKey = Deno.env.get('DEEPSEEK_API_KEY');
  if (!apiKey) {
    return json({ error: 'DEEPSEEK_API_KEY is not configured in Supabase Edge Function secrets.' }, 500);
  }

  const messages = buildMessagesFromPayload(
    payload,
    'You are the Companion Studio AI Agent.'
  );
  if (messages.length < 2) {
    return json({ error: 'A prompt or message is required.' }, 400);
  }

  const spec = resolveDeepSeekModelSpec(payload.model, payload.thinking, payload.reasoningEffort);
  const modelMaxCap = resolveModelMaxCap(spec.model);
  const thinkingEnabled = spec.thinkingType === 'enabled';
  const temp =
    typeof payload.temperature === 'number' && Number.isFinite(payload.temperature)
      ? Math.max(0, Math.min(1.2, payload.temperature))
      : 0.25;

  const upstream = await fetch(getDeepSeekEndpoint(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: spec.model,
      messages,
      ...(thinkingEnabled ? {} : { temperature: temp }),
      ...(spec.thinkingType ? { thinking: { type: spec.thinkingType } } : {}),
      ...(spec.reasoningEffort ? { reasoning_effort: spec.reasoningEffort } : {}),
      stream: true,
      stream_options: { include_usage: true },
      ...(Number.isFinite(payload.maxTokens) && Number(payload.maxTokens) > 0
        ? { max_tokens: Math.min(Number(payload.maxTokens), modelMaxCap) }
        : {}),
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text();
    return json({ error: `DeepSeek API error ${upstream.status}: ${detail.slice(0, 400)}` }, 502);
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
    },
  });
}

function parseJsonAnswer(raw: string): Record<string, unknown> | null {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    const fenced = raw.match(/\{[\s\S]*\}/);
    if (fenced) {
      try {
        return JSON.parse(fenced[0]) as Record<string, unknown>;
      } catch {
        /* ignore */
      }
    }
    return null;
  }
}

async function handleChat(payload: ChatPayload): Promise<Response> {
  if (payload.stream) {
    return handleStream(payload);
  }

  const messages = buildMessagesFromPayload(
    payload,
    'You are Companion, a precise reading and knowledge tutor. Reference only the supplied Companion posts and never invent links.'
  );
  if (messages.length < 2) {
    return json({ error: 'A message is required.' }, 400);
  }

  const temp =
    typeof payload.temperature === 'number' && Number.isFinite(payload.temperature)
      ? Math.max(0, Math.min(1.2, payload.temperature))
      : 0.3;

  const wantTextMode = payload.action === 'code' || payload.responseFormat === 'text';
  const result = await callDeepSeek(
    messages,
    temp,
    payload.maxTokens,
    payload.model,
    !wantTextMode,
    payload.thinking,
    payload.reasoningEffort
  );

  if (wantTextMode) {
    return json({
      answer: result.content,
      reasoning: result.reasoning,
      finishReason: result.finishReason,
      usage: result.usage,
    });
  }

  const parsed = parseJsonAnswer(result.content);
  if (parsed && typeof parsed.answer === 'string') {
    return json({
      answer: parsed.answer,
      followUps: Array.isArray(parsed.followUps) ? parsed.followUps.slice(0, 3) : undefined,
      usage: result.usage,
    });
  }

  return json({ answer: result.content, followUps: undefined, usage: result.usage });
}

async function handleGenerate(payload: GeneratePayload): Promise<Response> {
  const prompt = (payload.prompt || '').trim();
  if (!prompt) return json({ error: 'A prompt is required.' }, 400);

  const systemPrompt =
    payload.systemPrompt ||
    'You are an editorial writer for Companion. Always write strictly in the exact language(s) requested by the user (e.g. Bahasa, Arabic, English, bilingual — never force Persian). Return only valid JSON with title, content (Markdown), category, and tags.';

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: `Write an editorial knowledge article strictly in the language(s) requested in this brief:\n"${prompt}"\n\nDesired tone: ${payload.tone || 'Professional'}`,
    },
  ];

  const result = await callDeepSeek(
    messages,
    0.7,
    undefined,
    payload.model,
    true,
    payload.thinking,
    payload.reasoningEffort
  );
  const parsed = parseJsonAnswer(result.content);
  if (!parsed || typeof parsed.title !== 'string' || typeof parsed.content !== 'string') {
    return json({ error: 'The model did not return a valid article JSON payload.' }, 502);
  }

  return json({
    title: parsed.title,
    content: parsed.content,
    category: parsed.category,
    tags: Array.isArray(parsed.tags) ? parsed.tags : [],
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  try {
    const payload = await req.json();
    const action = payload?.action || (payload?.prompt && !payload?.messages ? 'generate' : 'chat');
    if (action === 'generate') {
      return await handleGenerate(payload as GeneratePayload);
    }
    return await handleChat(payload as ChatPayload);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Unexpected AI error.' }, 502);
  }
});
