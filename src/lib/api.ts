import { DEMO_PROFILES } from '../data/demoData';
import { apiUrl } from './apiBase';
import type {
  AdvisoryRequest,
  AdvisoryResponse,
  AskRequest,
  AskResponse,
  DemoProfileBundle,
  SoilResponse,
  TriageRequest,
  TriageResponse,
  WeatherResponse,
} from '../types/contract';

const DEFAULT_TIMEOUT_MS = 20000;

function getDemoBundle(demoProfileId?: string): DemoProfileBundle {
  if (!DEMO_PROFILES || DEMO_PROFILES.length === 0) {
    throw new Error('Demo profiles are unavailable');
  }
  if (!demoProfileId) {
    return DEMO_PROFILES[0];
  }
  return DEMO_PROFILES.find((item) => item.id === demoProfileId) ?? DEMO_PROFILES[0];
}

async function requestJson<T>(
  url: string,
  options?: RequestInit,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers ?? {}),
      },
    });

    const data = (await response.json().catch(() => ({}))) as T & {
      error?: string;
    };

    if (!response.ok) {
      throw new Error(data?.error || `Request failed with status ${response.status}`);
    }

    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWeather(
  lat: number,
  lon: number,
  demoMode: boolean = false,
  demoProfileId?: string,
): Promise<WeatherResponse> {
  if (demoMode) {
    const bundle = getDemoBundle(demoProfileId);
    return {
      ...bundle.weather,
      isDemo: true,
    };
  }

  return requestJson<WeatherResponse>(
    apiUrl(`/api/weather?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`),
    { method: 'GET' },
    15000,
  );
}

export async function fetchSoil(
  lat: number,
  lon: number,
  demoMode: boolean = false,
  demoProfileId?: string,
): Promise<SoilResponse> {
  if (demoMode) {
    const bundle = getDemoBundle(demoProfileId);
    return {
      ...bundle.soil,
      isDemo: true,
    };
  }

  return requestJson<SoilResponse>(
    apiUrl(`/api/soil?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`),
    { method: 'GET' },
    18000,
  );
}

export async function fetchAdvisory(
  req: AdvisoryRequest,
  demoMode: boolean = false,
  demoProfileId?: string,
): Promise<AdvisoryResponse> {
  if (demoMode) {
    const bundle = getDemoBundle(demoProfileId);
    const localized = bundle.advisory[req.language] ?? bundle.advisory.en;
    return {
      ...localized,
      isDemo: true,
    };
  }

  return requestJson<AdvisoryResponse>(
    apiUrl('/api/advisory'),
    {
      method: 'POST',
      body: JSON.stringify(req),
    },
    25000,
  );
}

export async function fetchTriage(
  req: TriageRequest,
  demoMode: boolean = false,
  demoProfileId?: string,
): Promise<TriageResponse> {
  if (demoMode) {
    const bundle = getDemoBundle(demoProfileId);
    return {
      ...bundle.triageSample,
      isDemo: true,
    };
  }

  return requestJson<TriageResponse>(
    apiUrl('/api/triage'),
    {
      method: 'POST',
      body: JSON.stringify(req),
    },
    30000,
  );
}

export async function fetchAsk(
  req: AskRequest,
  demoMode: boolean = false,
  demoProfileId?: string,
): Promise<AskResponse> {
  if (demoMode) {
    const bundle = getDemoBundle(demoProfileId);
    const sample = bundle.askSamples[req.language] ?? bundle.askSamples.en;
    return {
      ...sample,
      question: req.question.trim() || sample.question,
      isDemo: true,
    };
  }

  return requestJson<AskResponse>(
    apiUrl('/api/ask'),
    {
      method: 'POST',
      body: JSON.stringify(req),
    },
    25000,
  );
}
