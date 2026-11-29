import express from 'express';
import {
  MAX_IMAGE_BYTES,
  VALID_CROPS,
  VALID_LANGUAGES,
  normalizeMimeType,
  triageCropPhoto,
} from '../services/triageService.js';

const router = express.Router();

// Rough upper bound on base64 text length corresponding to 4 MB binary (~5.33 MB + data URL header).
const MAX_BASE64_STRING_LENGTH = Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 256;

router.post('/', async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({
      error: 'Request body must be a JSON object.',
    });
  }

  const { imageBase64, mimeType, crop, language, notes } = body;

  if (typeof imageBase64 !== 'string' || imageBase64.trim().length === 0) {
    return res.status(400).json({
      error: 'imageBase64 is required and must be a non-empty string.',
    });
  }

  if (imageBase64.length > MAX_BASE64_STRING_LENGTH) {
    return res.status(400).json({
      error: 'Image payload exceeds 4 MB limit. Please compress the photo before uploading.',
    });
  }

  const normalizedMime = normalizeMimeType(mimeType);
  if (!normalizedMime) {
    return res.status(400).json({
      error:
        'Missing or unsupported mimeType. Supported types: image/jpeg, image/png, image/webp, image/heic, image/heif.',
    });
  }

  if (typeof crop !== 'string' || !VALID_CROPS.includes(crop)) {
    return res.status(400).json({
      error: `Missing or invalid crop. Supported crops: ${VALID_CROPS.join(', ')}.`,
    });
  }

  if (typeof language !== 'string' || !VALID_LANGUAGES.includes(language)) {
    return res.status(400).json({
      error: `Missing or invalid language. Supported languages: ${VALID_LANGUAGES.join(', ')}.`,
    });
  }

  if (notes !== undefined && notes !== null && typeof notes !== 'string') {
    return res.status(400).json({
      error: 'Optional notes field must be a string.',
    });
  }

  try {
    const result = await triageCropPhoto({
      imageBase64,
      mimeType: normalizedMime,
      crop,
      language,
      notes: typeof notes === 'string' ? notes : undefined,
    });
    return res.status(200).json(result);
  } catch (err) {
    if (err?.statusCode === 400) {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({
      error: 'Unable to complete preliminary photo triage right now.',
    });
  }
});

export default router;
