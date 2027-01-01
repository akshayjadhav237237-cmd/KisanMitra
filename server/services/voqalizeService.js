/**
 * Voqalize server-side helper service with abuse protection and free-credit guards.
 *
 * Security rules:
 * - VOQALIZE_SECRET_KEY (sk_*) and VOQALIZE_AGENT_ID live strictly on the server.
 * - Never log secrets, session tokens, or private farmer details.
 * - Never fake a Voqalize session when credentials are missing.
 */

const VOQALIZE_SIGNAL_CONNECT_URL = 'https://signal.voqalize.com/api/v1/sessions.connect';
const VOQALIZE_CATALOG_URL = 'https://app.voqalize.com/api/v1/catalog.get';
const CATALOG_CACHE_TTL_MS = 60_000;
const TARGET_LANGUAGES = ['en', 'hi', 'mr'];
const DEFAULT_VOICE = 'aurivox-1/aditya';

// Free-credit protection defaults (in-memory per server/serverless instance).
// NOTE: On serverless platforms like Vercel, in-memory counters are best-effort
// per warm instance; pair with Voqalize console workspace limits for hard caps.
const DEFAULT_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const DEFAULT_RATE_LIMIT_MAX_PER_IP = 4;
const DEFAULT_DAILY_SESSION_CAP = 20;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DEMO_PAYLOAD_BYTES = 16 * 1024; // 16 KiB cap on client-supplied demo payloads

const ipBuckets = new Map();
let globalSessionTimestamps = [];

let cachedCatalog = null;
let cachedCatalogAt = 0;

function readPositiveIntEnv(name, fallback) {
  const raw = process.env[name];
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  const parsed = Number(raw.trim());
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function getRateLimitConfig() {
  return {
    windowMs: readPositiveIntEnv('VOICE_RATE_LIMIT_WINDOW_MS', DEFAULT_RATE_LIMIT_WINDOW_MS),
    maxPerIp: readPositiveIntEnv('VOICE_RATE_LIMIT_MAX_PER_IP', DEFAULT_RATE_LIMIT_MAX_PER_IP),
    dailyCap: readPositiveIntEnv('VOICE_MAX_SESSIONS_PER_DAY', DEFAULT_DAILY_SESSION_CAP),
  };
}

/**
 * Checks per-IP rate limit and global rolling 24h cap before minting a Voqalize session.
 * Returns `{ allowed: true }` or `{ allowed: false, code, message, retryAfterSec }`.
 */
export function checkSessionQuota(clientKey, now = Date.now()) {
  const { windowMs, maxPerIp, dailyCap } = getRateLimitConfig();

  // Prune global 24h rolling window
  globalSessionTimestamps = globalSessionTimestamps.filter((ts) => now - ts < DAY_MS);
  if (globalSessionTimestamps.length >= dailyCap) {
    const oldest = globalSessionTimestamps[0];
    const retryAfterSec = Math.max(60, Math.ceil((oldest + DAY_MS - now) / 1000));
    return {
      allowed: false,
      code: 'voice_daily_limit_reached',
      message: `Daily demo session limit (${dailyCap}) reached to protect free Voqalize credits. Please use offline/browser voice or try again later.`,
      retryAfterSec,
    };
  }

  // Prune per-IP window
  const key = String(clientKey || 'unknown').slice(0, 128);
  const existing = (ipBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (existing.length >= maxPerIp) {
    const oldest = existing[0];
    const retryAfterSec = Math.max(10, Math.ceil((oldest + windowMs - now) / 1000));
    ipBuckets.set(key, existing);
    return {
      allowed: false,
      code: 'voice_rate_limited',
      message: `Too many voice calls started recently (limit: ${maxPerIp} per ${Math.round(windowMs / 60000)} min). Please wait before retrying or use text/offline Q&A.`,
      retryAfterSec,
    };
  }

  // Bound map size to prevent memory abuse
  if (ipBuckets.size > 1000) {
    for (const [k, list] of ipBuckets.entries()) {
      const fresh = list.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) {
        ipBuckets.delete(k);
      } else {
        ipBuckets.set(k, fresh);
      }
    }
  }

  return { allowed: true };
}

export function recordSessionStarted(clientKey, now = Date.now()) {
  const { windowMs } = getRateLimitConfig();
  const key = String(clientKey || 'unknown').slice(0, 128);
  const existing = (ipBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  existing.push(now);
  ipBuckets.set(key, existing);
  globalSessionTimestamps.push(now);
}

/** Test helper to reset in-memory counters cleanly. */
export function __resetRateLimitStateForTests() {
  ipBuckets.clear();
  globalSessionTimestamps = [];
}

export function isOriginAllowedForVoiceStart(origin, hostHeader) {
  // Non-browser curl/internal health calls or same-origin requests without Origin header
  if (!origin) return true;

  let originUrl;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }

  // Allow localhost dev origins
  if (originUrl.hostname === 'localhost' || originUrl.hostname === '127.0.0.1') {
    return true;
  }

  // Always allow same-host origin
  if (hostHeader) {
    const cleanHost = String(hostHeader).split(',')[0].trim().toLowerCase();
    if (originUrl.host.toLowerCase() === cleanHost) {
      return true;
    }
  }

  // Check explicit allowlist in VOICE_ALLOWED_ORIGINS or CORS_ORIGIN
  const rawList = [
    process.env.VOICE_ALLOWED_ORIGINS || '',
    process.env.CORS_ORIGIN || '',
  ]
    .join(',')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, '').toLowerCase())
    .filter((s) => s && s !== '*');

  if (rawList.includes(origin.replace(/\/+$/, '').toLowerCase())) {
    return true;
  }

  // If no explicit allowlist is configured, allow official Vercel deployment origin matching VERCEL_URL
  if (process.env.VERCEL_URL) {
    const vHost = process.env.VERCEL_URL.trim().toLowerCase();
    if (originUrl.host.toLowerCase() === vHost) {
      return true;
    }
  }

  return rawList.length === 0 && !process.env.VERCEL;
}

export function getVoqalizeConfig() {
  const secretKey =
    typeof process.env.VOQALIZE_SECRET_KEY === 'string'
      ? process.env.VOQALIZE_SECRET_KEY.trim()
      : '';
  const agentId =
    typeof process.env.VOQALIZE_AGENT_ID === 'string'
      ? process.env.VOQALIZE_AGENT_ID.trim()
      : '';
  const defaultVoice =
    typeof process.env.VOQALIZE_VOICE === 'string' && process.env.VOQALIZE_VOICE.trim()
      ? process.env.VOQALIZE_VOICE.trim()
      : DEFAULT_VOICE;

  return {
    secretKey,
    agentId,
    defaultVoice,
    configured: secretKey.length > 0 && agentId.length > 0,
  };
}

export function getBrainHealthUrl() {
  const raw =
    typeof process.env.VOQALIZE_BRAIN_HEALTH_URL === 'string'
      ? process.env.VOQALIZE_BRAIN_HEALTH_URL.trim()
      : '';
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Checks remote Python Cortex brain /health endpoint once on demand.
 * Never runs background keep-alive pings to bypass free-tier sleep limits.
 */
export async function checkRemoteBrainHealth({ timeoutMs = 10_000 } = {}) {
  const url = getBrainHealthUrl();
  if (!url) {
    return {
      configured: false,
      state: 'unmonitored',
      cortexRunning: null,
      mode: null,
      latencyMs: null,
      message: 'Remote brain health URL is not configured (VOQALIZE_BRAIN_HEALTH_URL unset).',
    };
  }

  const startedAt = Date.now();
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      return {
        configured: true,
        state: 'warming',
        cortexRunning: false,
        mode: null,
        latencyMs,
        statusCode: response.status,
        message: `Remote voice brain responded with HTTP ${response.status} (may still be waking up).`,
      };
    }

    const body = await response.json().catch(() => ({}));
    const cortexRunning = Boolean(body?.cortexRunning);
    const mode = typeof body?.mode === 'string' ? body.mode : null;
    const isInbound = mode === 'inbound';
    const ready = Boolean(body?.ok) && (cortexRunning || isInbound);

    return {
      configured: true,
      state: ready ? 'ready' : 'warming',
      cortexRunning,
      mode,
      latencyMs,
      cortexError: body?.cortexError ?? null,
      message: ready
        ? 'Remote voice brain is awake and connected to Voqalize Cortex.'
        : 'Voice brain container is running and finishing its Cortex connection.',
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const isTimeout = err?.name === 'TimeoutError';
    return {
      configured: true,
      state: isTimeout ? 'warming' : 'unreachable',
      cortexRunning: false,
      mode: null,
      latencyMs,
      message: isTimeout
        ? 'Voice brain is still waking up from idle sleep (free tier cold start can take 30-60s).'
        : 'Voice brain health endpoint could not be reached right now.',
    };
  }
}

export function getVoqalizePublicStatus() {
  const cfg = getVoqalizeConfig();
  const limits = getRateLimitConfig();
  const brainHealthUrl = getBrainHealthUrl();
  return {
    configured: cfg.configured,
    hasSecretKey: cfg.secretKey.length > 0,
    hasAgentId: cfg.agentId.length > 0,
    defaultVoice: cfg.defaultVoice,
    supportedLanguages: TARGET_LANGUAGES,
    mode: cfg.configured ? 'voqalize' : 'fallback',
    brainHealthConfigured: Boolean(brainHealthUrl),
    coldStartNote: brainHealthUrl
      ? 'Free hosting sleeps after inactivity (~30-60s wake-up on demand); not always-on.'
      : null,
    protection: {
      maxPerIpWindow: limits.maxPerIp,
      windowMinutes: Math.round(limits.windowMs / 60000),
      dailyCap: limits.dailyCap,
      recordingEnabled: false,
      scope: process.env.VERCEL ? 'per-instance-best-effort' : 'process-memory',
      hardSpendCap: 'Prepaid free credits only (auto_topup disabled in Voqalize)',
    },
  };
}

function filterCatalog(raw) {
  const rawLanguages = Array.isArray(raw?.languages) ? raw.languages : [];
  const supportedLanguages = rawLanguages
    .filter((l) => l && l.stt !== false && TARGET_LANGUAGES.includes(String(l.code).toLowerCase()))
    .map((l) => ({
      code: String(l.code).toLowerCase(),
      displayName: String(l.display_name || l.code),
      stt: Boolean(l.stt),
    }));

  const rawVoices = Array.isArray(raw?.voices) ? raw.voices : [];
  const voices = rawVoices
    .filter((v) => {
      const langs = Array.isArray(v?.languages) ? v.languages.map((c) => String(c).toLowerCase()) : [];
      return TARGET_LANGUAGES.every((target) => langs.includes(target));
    })
    .map((v) => ({
      id: String(v.id || v.name || ''),
      display: String(v.display || v.name || ''),
      engine: String(v.engine || ''),
      languages: (v.languages || []).map((c) => String(c).toLowerCase()),
      defaultLocale: String(v.default_locale || 'en-IN'),
    }));

  return {
    source: 'https://app.voqalize.com/api/v1/catalog.get',
    live: true,
    stale: raw?.stale ?? { voices: false, languages: false },
    languages: supportedLanguages,
    voices,
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchVoqalizeCatalog() {
  const now = Date.now();
  if (cachedCatalog && now - cachedCatalogAt < CATALOG_CACHE_TTL_MS) {
    return cachedCatalog;
  }

  const response = await fetch(VOQALIZE_CATALOG_URL, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`Voqalize catalog returned status ${response.status}`);
  }

  const raw = await response.json();
  const filtered = filterCatalog(raw);
  cachedCatalog = filtered;
  cachedCatalogAt = now;
  return filtered;
}

function roundCoord2(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return undefined;
  return Math.round(num * 100) / 100;
}

function estimateJsonBytes(val) {
  try {
    return Buffer.byteLength(JSON.stringify(val ?? null), 'utf8');
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

/**
 * Starts a Voqalize voice session via `POST https://signal.voqalize.com/api/v1/sessions.connect`.
 * Relays the exact response JSON and HTTP status back to the caller.
 */
export async function startVoqalizeSession({
  language = 'en',
  voice,
  crop,
  districtId,
  districtName,
  lat,
  lon,
  sowingDate,
  demoMode = false,
  demoWeather,
  demoSoil,
  demoAdvisory,
}) {
  const cfg = getVoqalizeConfig();
  if (!cfg.configured) {
    const missing = [];
    if (!cfg.secretKey) missing.push('VOQALIZE_SECRET_KEY');
    if (!cfg.agentId) missing.push('VOQALIZE_AGENT_ID');
    return {
      status: 503,
      body: {
        error: {
          code: 'voqalize_not_configured',
          message: `Voqalize is not configured on the server (missing: ${missing.join(', ')}). Use offline/text fallback or configure server environment variables.`,
        },
        info: 'Voqalize live voice is not configured on this server yet. You can continue using browser voice or text Q&A.',
        fallback: 'browser_speech',
      },
    };
  }

  if (demoMode) {
    const demoBytes =
      estimateJsonBytes(demoWeather) +
      estimateJsonBytes(demoSoil) +
      estimateJsonBytes(demoAdvisory);
    if (demoBytes > MAX_DEMO_PAYLOAD_BYTES) {
      return {
        status: 413,
        body: {
          error: {
            code: 'demo_payload_too_large',
            message: 'Demo context payload exceeds maximum allowed size.',
          },
          info: 'Demo context was too large. Please retry or use text Q&A.',
        },
      };
    }
  }

  const safeLang = TARGET_LANGUAGES.includes(language) ? language : 'en';
  const chosenVoice = (typeof voice === 'string' && voice.trim()) || cfg.defaultVoice;

  // Non-PII init payload only (no names, phone numbers, account IDs, or secrets)
  const init = {
    language: safeLang,
    voice: chosenVoice,
    demo_mode: Boolean(demoMode),
  };
  if (crop) init.crop = crop;
  if (districtId) init.district_id = districtId;
  if (districtName) init.district_name = districtName;
  const rLat = roundCoord2(lat);
  const rLon = roundCoord2(lon);
  if (rLat !== undefined && rLon !== undefined) {
    init.lat = rLat;
    init.lon = rLon;
  }
  if (sowingDate) init.sowing_date = sowingDate;
  if (demoMode) {
    if (demoWeather && typeof demoWeather === 'object') init.demo_weather = demoWeather;
    if (demoSoil && typeof demoSoil === 'object') init.demo_soil = demoSoil;
    if (demoAdvisory && typeof demoAdvisory === 'object') init.demo_advisory = demoAdvisory;
  }

  const requestBody = {
    agent_id: cfg.agentId,
    config: {
      tts: { voice: chosenVoice, language: safeLang },
      stt: { languageTag: safeLang },
      record: false,
      redial: { enabled: false },
      late: { after_ms: 15000 },
    },
    init,
    display_name: `KisanMitra (${safeLang})`,
    metadata: {
      app: 'kisanmitra',
      lang: safeLang,
      demo: demoMode ? 'true' : 'false',
    },
  };

  let response;
  try {
    response = await fetch(VOQALIZE_SIGNAL_CONNECT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.secretKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    const isTimeout = err?.name === 'TimeoutError';
    return {
      status: 502,
      body: {
        error: {
          code: 'voqalize_provider_unavailable',
          message: isTimeout
            ? 'Voqalize session endpoint timed out.'
            : 'Unable to reach Voqalize session endpoint.',
        },
        info: 'Voice provider is temporarily unreachable. Please use browser voice or text Q&A.',
        fallback: 'browser_speech',
      },
    };
  }

  let data;
  try {
    data = await response.json();
  } catch {
    return {
      status: 502,
      body: {
        error: {
          code: 'voqalize_invalid_response',
          message: 'Voqalize returned an invalid non-JSON response.',
        },
        info: 'Voice provider returned an unexpected response. Please try again or use text Q&A.',
        fallback: 'browser_speech',
      },
    };
  }

  // Relay response body and status unchanged per Voqalize docs.
  return { status: response.status, body: data };
}
