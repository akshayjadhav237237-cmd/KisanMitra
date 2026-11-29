import { GoogleGenAI } from '@google/genai';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
const DEFAULT_TIMEOUT_MS = 15000;
const MAX_RETRIES = 1;

let cachedClient = null;
let cachedApiKey = '';

function getApiKey() {
  return typeof process.env.GEMINI_API_KEY === 'string'
    ? process.env.GEMINI_API_KEY.trim()
    : '';
}

export function getGeminiModel() {
  const configured =
    typeof process.env.GEMINI_MODEL === 'string'
      ? process.env.GEMINI_MODEL.trim()
      : '';
  return configured || DEFAULT_GEMINI_MODEL;
}

export function hasGeminiKey() {
  return getApiKey().length > 0;
}

function getClient() {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

function isRetryableError(err) {
  const status = Number(err?.status || err?.statusCode || err?.code);
  if ([408, 429, 500, 502, 503, 504].includes(status)) {
    return true;
  }
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed') ||
    msg.includes('network') ||
    msg.includes('temporarily unavailable')
  );
}

async function withTimeout(promiseFactory, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const effectiveTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0
    ? timeoutMs
    : DEFAULT_TIMEOUT_MS;

  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`Gemini request timed out after ${effectiveTimeout}ms`);
      err.statusCode = 504;
      reject(err);
    }, effectiveTimeout);
  });

  try {
    return await Promise.race([promiseFactory(), timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
}

async function callWithTimeoutAndRetry(operation, timeoutMs = DEFAULT_TIMEOUT_MS) {
  let lastError;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      return await withTimeout(operation, timeoutMs);
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES && isRetryableError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function extractTextFromInteraction(interaction) {
  if (!interaction) return '';

  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }

  if (Array.isArray(interaction.steps)) {
    const parts = [];
    for (let i = interaction.steps.length - 1; i >= 0; i -= 1) {
      const step = interaction.steps[i];
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item?.type === 'text' && typeof item.text === 'string') {
            parts.push(item.text);
          }
        }
        if (parts.length > 0) {
          break;
        }
      }
    }
    if (parts.length > 0) {
      return parts.join('\n').trim();
    }
  }

  return '';
}

function parseJsonResponse(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    throw new Error('Empty JSON response from Gemini');
  }

  const unfenced = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(unfenced);
  } catch {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(unfenced.slice(start, end + 1));
    }
    throw new Error('Failed to parse structured JSON from Gemini response');
  }
}

export async function verifyGeminiStartup() {
  const model = getGeminiModel();
  if (!hasGeminiKey()) {
    const message = `GEMINI_API_KEY not set — running with deterministic crop-rule & checklist fallbacks (configured model: ${model}).`;
    console.info(`[Gemini] ${message}`);
    return { configured: false, ok: false, model, message };
  }

  try {
    const client = getClient();
    const interaction = await withTimeout(
      () =>
        client.interactions.create({
          model,
          store: false,
          input: 'Reply with OK',
          generation_config: {
            thinking_level: 'low',
          },
        }),
      8000
    );
    const reply = extractTextFromInteraction(interaction);
    const ok = Boolean(reply) && interaction?.status !== 'failed';
    const message = ok
      ? `Startup check passed: model "${model}" responded cleanly.`
      : `Startup check incomplete for model "${model}" — fallback mode remains active on errors.`;
    console.info(`[Gemini] ${message}`);
    return { configured: true, ok, model, message };
  } catch (err) {
    const message = `Startup check failed for model "${model}" (${err?.message || 'unknown error'}) — deterministic fallbacks remain active.`;
    console.warn(`[Gemini] ${message}`);
    return { configured: true, ok: false, model, message };
  }
}

export async function generateText({ systemInstruction, prompt, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const client = getClient();
  const model = getGeminiModel();

  const interaction = await callWithTimeoutAndRetry(
    () =>
      client.interactions.create({
        model,
        store: false,
        ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
        input: prompt,
        generation_config: {
          thinking_level: 'low',
        },
      }),
    timeoutMs
  );

  if (interaction?.status === 'failed') {
    throw new Error(interaction?.errors?.[0]?.message || 'Gemini interaction failed');
  }

  const text = extractTextFromInteraction(interaction);
  if (!text) {
    throw new Error('Empty text returned by Gemini');
  }
  return text;
}

export async function generateStructuredJson({
  systemInstruction,
  prompt,
  schema,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const client = getClient();
  const model = getGeminiModel();
  const responseFormat = schema
    ? {
        type: 'text',
        mime_type: 'application/json',
        schema,
      }
    : {
        type: 'text',
        mime_type: 'application/json',
      };

  const interaction = await callWithTimeoutAndRetry(
    () =>
      client.interactions.create({
        model,
        store: false,
        ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
        input: prompt,
        response_format: responseFormat,
        generation_config: {
          thinking_level: 'low',
        },
      }),
    timeoutMs
  );

  if (interaction?.status === 'failed') {
    throw new Error(interaction?.errors?.[0]?.message || 'Gemini interaction failed');
  }

  const text = extractTextFromInteraction(interaction);
  return parseJsonResponse(text);
}

export async function analyzeImageJson({
  systemInstruction,
  prompt,
  imageBase64,
  mimeType,
  schema,
  timeoutMs = 20000,
}) {
  const client = getClient();
  const model = getGeminiModel();
  const cleanBase64 = String(imageBase64 || '')
    .replace(/^data:[^;]+;base64,/, '')
    .trim();

  if (!cleanBase64) {
    throw new Error('Image base64 data is required');
  }

  const responseFormat = schema
    ? {
        type: 'text',
        mime_type: 'application/json',
        schema,
      }
    : {
        type: 'text',
        mime_type: 'application/json',
      };

  const interaction = await callWithTimeoutAndRetry(
    () =>
      client.interactions.create({
        model,
        store: false,
        ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
        input: [
          { type: 'text', text: prompt },
          {
            type: 'image',
            data: cleanBase64,
            mime_type: mimeType || 'image/jpeg',
          },
        ],
        response_format: responseFormat,
        generation_config: {
          thinking_level: 'low',
        },
      }),
    timeoutMs
  );

  if (interaction?.status === 'failed') {
    throw new Error(interaction?.errors?.[0]?.message || 'Gemini vision interaction failed');
  }

  const text = extractTextFromInteraction(interaction);
  return parseJsonResponse(text);
}
