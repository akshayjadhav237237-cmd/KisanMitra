import express from 'express';
import { z } from 'zod';
import { answerFarmerQuestion } from '../services/askService.js';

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

const SUPPORTED_LANGUAGES = ['en', 'hi', 'mr'];

const askRequestSchema = z.object({
  question: z
    .string({ required_error: 'Question is required.' })
    .trim()
    .min(1, 'Question must be a non-empty string.')
    .max(1000, 'Question must be 1000 characters or fewer.'),
  crop: z.enum(SUPPORTED_CROPS, {
    errorMap: () => ({
      message: `Invalid or missing crop. Supported crops: ${SUPPORTED_CROPS.join(', ')}.`,
    }),
  }),
  language: z.enum(SUPPORTED_LANGUAGES, {
    errorMap: () => ({
      message: `Invalid or missing language. Supported languages: ${SUPPORTED_LANGUAGES.join(', ')}.`,
    }),
  }),
  sowingDate: z.string().trim().nullable().optional(),
  weather: z.record(z.unknown()).nullable().optional(),
  soil: z.record(z.unknown()).nullable().optional(),
  districtName: z.string().trim().max(120).nullable().optional(),
});

router.post('/', async (req, res) => {
  const parsed = askRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return res.status(400).json({
      error: firstIssue?.message || 'Invalid /api/ask request body.',
    });
  }

  try {
    const responsePayload = await answerFarmerQuestion(parsed.data);
    return res.status(200).json(responsePayload);
  } catch {
    return res.status(500).json({
      error: 'Unable to process your farming question right now. Please try again.',
    });
  }
});

export default router;
