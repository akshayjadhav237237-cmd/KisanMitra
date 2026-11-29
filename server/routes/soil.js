import express from 'express';
import { getSoilMoisture } from '../services/soilService.js';

const router = express.Router();

function parseCoordinate(rawValue, min, max) {
  if (typeof rawValue === 'number') {
    return Number.isFinite(rawValue) && rawValue >= min && rawValue <= max
      ? rawValue
      : null;
  }
  if (typeof rawValue !== 'string') {
    return null;
  }
  const trimmed = rawValue.trim();
  if (trimmed === '') {
    return null;
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < min || num > max) {
    return null;
  }
  return num;
}

router.get('/', async (req, res) => {
  const lat = parseCoordinate(req.query?.lat, -90, 90);
  const lon = parseCoordinate(req.query?.lon, -180, 180);

  if (lat === null || lon === null) {
    return res.status(400).json({
      error:
        'Missing or invalid coordinates. Query parameters lat (-90 to 90) and lon (-180 to 180) are required.',
    });
  }

  try {
    const soil = await getSoilMoisture(lat, lon);
    return res.status(200).json(soil);
  } catch (err) {
    if (err?.statusCode === 400) {
      return res.status(400).json({ error: err.message });
    }
    return res.status(502).json({
      error:
        err?.message ||
        'Unable to retrieve soil moisture data from NASA POWER API.',
      source: 'NASA POWER API',
    });
  }
});

export default router;
