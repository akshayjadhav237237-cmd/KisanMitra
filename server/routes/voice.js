import express from 'express';
import { z } from 'zod';
import {
  fetchVoqalizeCatalog,
  getVoqalizePublicStatus,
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

// Safe capability check — never exposes secrets or agent keys.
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

// Server-side sessions.connect relay using sk_* strictly from process.env.
router.post('/start', async (req, res) => {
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

  try {
    const result = await startVoqalizeSession(parsed.data);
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
