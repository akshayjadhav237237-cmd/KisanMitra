import express from 'express';
import { z } from 'zod';
import {
  checkRemoteBrainHealth,
  checkSessionQuota,
  fetchVoqalizeCatalog,
  getVoqalizePublicStatus,
  isOriginAllowedForVoiceStart,
  recordSessionStarted,
  startVoqalizeSession,
} from '../services/voqalizeService.js';

const router = express.Router();

const SUPPORTED_CROPS = [
  'cotton',
  'soybean',
  'wheat',
  'maize',
  'bajra',
  'onion',
  'jowar',
  'gram',
];

const startSessionSchema = z.object({
  language: z.enum(['en', 'hi', 'mr']).default('en'),
  voice: z.string().trim().max(120).optional(),
  crop: z.enum(SUPPORTED_CROPS).optional(),
  districtId: z.string().trim().max(80).optional(),
  districtName: z.string().trim().max(120).optional(),
  lat: z.number().finite().min(-90).max(90).optional(),
  lon: z.number().finite().min(-180).max(180).optional(),
  sowingDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'sowingDate must be YYYY-MM-DD.')
    .optional(),
  demoMode: z.boolean().optional().default(false),
  demoWeather: z.record(z.unknown()).optional(),
  demoSoil: z.record(z.unknown()).optional(),
  demoAdvisory: z.record(z.unknown()).optional(),
});

function getClientKey(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

// Safe capability check — never exposes secrets, agent keys, or user data.
router.get('/status', (_req, res) => {
  return res.status(200).json(getVoqalizePublicStatus());
});

// Proxies live Voqalize catalog filtered to en, hi, mr (cached 60s).
router.get('/catalog', async (_req, res) => {
  try {
    const catalog = await fetchVoqalizeCatalog();
    return res.status(200).json(catalog);
  } catch (err) {
    return res.status(502).json({
      error: {
        code: 'catalog_unavailable',
        message: err?.message || 'Unable to fetch Voqalize catalog.',
      },
    });
  }
});

// On-demand remote voice brain health check (no background keep-alive pings).
router.get('/brain-health', async (_req, res) => {
  const health = await checkRemoteBrainHealth({ timeoutMs: 8000 });
  const httpStatus = health.state === 'unreachable' ? 503 : 200;
  return res.status(httpStatus).json(health);
});

// Legitimate user-triggered wake-up ping before starting a Voqalize call.
// Origin-checked so third-party sites cannot abuse wake requests.
router.post('/wake', async (req, res) => {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const host = typeof req.headers['x-forwarded-host'] === 'string'
    ? req.headers['x-forwarded-host']
    : (typeof req.headers.host === 'string' ? req.headers.host : '');

  if (!isOriginAllowedForVoiceStart(origin, host)) {
    return res.status(403).json({
      error: {
        code: 'origin_not_allowed',
        message: 'Wake requests are only permitted from the official KisanMitra origin.',
      },
    });
  }

  const health = await checkRemoteBrainHealth({ timeoutMs: 15_000 });
  const httpStatus = health.state === 'unreachable' ? 503 : 200;
  return res.status(httpStatus).json(health);
});

// Server-side sessions.connect relay using sk_* strictly from process.env.
// Enforces Origin check, per-IP rate limiting, and rolling 24h free-credit cap.
router.post('/start', async (req, res) => {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const host = typeof req.headers['x-forwarded-host'] === 'string'
    ? req.headers['x-forwarded-host']
    : (typeof req.headers.host === 'string' ? req.headers.host : '');

  if (!isOriginAllowedForVoiceStart(origin, host)) {
    return res.status(403).json({
      error: {
        code: 'origin_not_allowed',
        message: 'Live voice session requests are only permitted from the official KisanMitra origin.',
      },
      info: 'Origin not permitted for live voice calls.',
      fallback: 'browser_speech',
    });
  }

  const parsed = startSessionSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return res.status(400).json({
      error: {
        code: 'invalid_request',
        message: firstIssue?.message || 'Invalid /api/voice/start request payload.',
      },
      info: firstIssue?.message || 'Invalid voice session request.',
    });
  }

  const clientKey = getClientKey(req);
  const quota = checkSessionQuota(clientKey);
  if (!quota.allowed) {
    res.set('Retry-After', String(quota.retryAfterSec));
    return res.status(429).json({
      error: {
        code: quota.code,
        message: quota.message,
      },
      info: quota.message,
      fallback: 'browser_speech',
    });
  }

  try {
    const result = await startVoqalizeSession(parsed.data);
    // Count only accepted sessions (or provider attempts returning 2xx) against free-credit quota.
    if (result.status >= 200 && result.status < 300) {
      recordSessionStarted(clientKey);
    }
    return res.status(result.status).json(result.body);
  } catch {
    return res.status(500).json({
      error: {
        code: 'voice_start_failed',
        message: 'Unexpected error while starting Voqalize session.',
      },
      info: 'Could not start live voice session. Please use text or offline fallback.',
    });
  }
});

export default router;
