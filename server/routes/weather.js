import express from 'express';
import { getWeatherForecast } from '../services/weatherService.js';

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
    const forecast = await getWeatherForecast(lat, lon);
    return res.status(200).json(forecast);
  } catch (err) {
    return res.status(502).json({
      error:
        err?.message || 'Unable to retrieve weather forecast from Open-Meteo.',
      source: 'Open-Meteo',
    });
  }
});

export default router;
