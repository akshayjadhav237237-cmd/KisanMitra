import express from 'express';
import { z } from 'zod';
import {
  VALID_CROPS,
  VALID_LANGUAGES,
  generateAdvisory,
  parseCalendarDateUtc,
} from '../services/advisoryService.js';

const router = express.Router();

const weatherDaySchema = z
  .object({
    date: z.string().optional(),
    rainMm: z.number().finite('weather.days[].rainMm must be a finite number.'),
    rainProbPct: z.number().finite().optional(),
    windMaxKmh: z.number().finite().optional(),
    humidityMeanPct: z.number().finite().optional(),
  })
  .passthrough();

const weatherSchema = z
  .object({
    source: z.string().optional(),
    confidence: z.enum(['high', 'medium', 'low']).optional(),
    uncertaintyLabel: z.string().optional(),
    dataDateRange: z
      .object({
        start: z.string(),
        end: z.string(),
      })
      .optional(),
    days: z
      .array(weatherDaySchema)
      .min(1, 'weather.days must contain at least one daily forecast entry.'),
    summary: z
      .object({
        next48hRainMm: z
          .number()
          .finite('weather.summary.next48hRainMm must be a finite number.'),
        maxRainProb48h: z
          .number()
          .finite('weather.summary.maxRainProb48h must be a finite number.'),
        maxWind48h: z
          .number()
          .finite('weather.summary.maxWind48h must be a finite number.'),
        heavyRainRisk: z.boolean().optional(),
      })
      .passthrough(),
  })
  .passthrough();

const soilSchema = z
  .object({
    source: z.string().optional(),
    category: z.enum(['dry', 'moderate', 'wet'], {
      errorMap: () => ({
        message: "soil.category must be one of 'dry', 'moderate', or 'wet'.",
      }),
    }),
    trend: z.enum(['drying', 'stable', 'wetting'], {
      errorMap: () => ({
        message: "soil.trend must be one of 'drying', 'stable', or 'wetting'.",
      }),
    }),
    latestTop: z
      .number()
      .finite()
      .min(0, 'soil.latestTop must be between 0 and 1.')
      .max(1, 'soil.latestTop must be between 0 and 1.'),
    latestRoot: z
      .number()
      .finite()
      .min(0, 'soil.latestRoot must be between 0 and 1.')
      .max(1, 'soil.latestRoot must be between 0 and 1.'),
    lagDays: z.number().finite().min(0).optional(),
    lagNote: z.string().optional(),
    dataDateRange: z
      .object({
        start: z.string(),
        end: z.string(),
      })
      .optional(),
  })
  .passthrough();

const advisoryRequestSchema = z.object({
  crop: z.enum(VALID_CROPS, {
    errorMap: () => ({
      message: `Missing or invalid crop. Supported crops: ${VALID_CROPS.join(', ')}.`,
    }),
  }),
  sowingDate: z
    .string({ required_error: 'sowingDate is required (YYYY-MM-DD).' })
    .trim()
    .refine((val) => parseCalendarDateUtc(val) !== null, {
      message: 'Invalid sowingDate. Expected a valid YYYY-MM-DD calendar date.',
    }),
  weather: weatherSchema,
  soil: soilSchema,
  language: z.enum(VALID_LANGUAGES, {
    errorMap: () => ({
      message: `Missing or invalid language. Supported languages: ${VALID_LANGUAGES.join(', ')}.`,
    }),
  }),
  districtName: z.string().trim().max(120).optional().nullable(),
  deterministicOnly: z.boolean().optional().default(false),
});

router.post('/', async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({
      error: 'Request body must be a JSON object.',
    });
  }

  const parsed = advisoryRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return res.status(400).json({
      error: firstIssue?.message || 'Invalid /api/advisory request payload.',
    });
  }

  try {
    const advisory = await generateAdvisory({
      crop: parsed.data.crop,
      sowingDate: parsed.data.sowingDate,
      weather: parsed.data.weather,
      soil: parsed.data.soil,
      language: parsed.data.language,
      districtName: parsed.data.districtName || undefined,
      deterministicOnly: parsed.data.deterministicOnly === true,
    });
    return res.status(200).json(advisory);
  } catch (err) {
    if (err?.statusCode === 400) {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({
      error: 'Unable to generate crop advisory right now. Please try again.',
    });
  }
});

export default router;
