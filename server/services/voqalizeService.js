/**
 * Voqalize server-side helper service.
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

let cachedCatalog = null;
let cachedCatalogAt = 0;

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

export function getVoqalizePublicStatus() {
  const cfg = getVoqalizeConfig();
  return {
    configured: cfg.configured,
    hasSecretKey: cfg.secretKey.length > 0,
    hasAgentId: cfg.agentId.length > 0,
    defaultVoice: cfg.defaultVoice,
    supportedLanguages: TARGET_LANGUAGES,
    mode: cfg.configured ? 'voqalize' : 'fallback',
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
