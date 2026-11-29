const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const REQUEST_TIMEOUT_MS = 10000;
const SOURCE_NAME = 'Open-Meteo';

const weatherCache = new Map();

function toFiniteNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function round1(value) {
  const num = toFiniteNumber(value, 0);
  const rounded = Math.round(num * 10) / 10;
  return rounded === 0 ? 0 : rounded;
}

function clampPct(value) {
  return Math.min(100, Math.max(0, Math.round(toFiniteNumber(value, 0))));
}

function formatCoord2(value) {
  const fixed = value.toFixed(2);
  return fixed === '-0.00' ? '0.00' : fixed;
}

function computeDayConfidence(dayIndex, rainProbPct) {
  if (dayIndex <= 2) {
    return rainProbPct >= 30 && rainProbPct <= 70 ? 'medium' : 'high';
  }
  if (dayIndex <= 4) {
    return 'medium';
  }
  return 'low';
}

function computeConfidenceAndLabel(days) {
  const nearDays = days.slice(0, 3);
  const nearProbs = nearDays.map((day) => day.rainProbPct);
  const allProbs = days.map((day) => day.rainProbPct);

  const nearSpread =
    nearProbs.length > 0 ? Math.max(...nearProbs) - Math.min(...nearProbs) : 0;
  const fullSpread =
    allProbs.length > 0 ? Math.max(...allProbs) - Math.min(...allProbs) : 0;
  const borderlineDays = days.filter(
    (day) => day.rainProbPct >= 30 && day.rainProbPct <= 70
  ).length;

  let confidence;
  if (nearSpread <= 25 && borderlineDays <= 1 && fullSpread <= 40) {
    confidence = 'high';
  } else if (nearSpread >= 50 || borderlineDays >= 3 || fullSpread >= 65) {
    confidence = 'low';
  } else {
    confidence = 'medium';
  }

  let uncertaintyLabel;
  if (confidence === 'high') {
    uncertaintyLabel = `Higher short-term certainty across days 1–3 (${nearSpread}% rain chance spread, ${fullSpread}% 7-day spread); forecast reliability decreases beyond day 3.`;
  } else if (confidence === 'low') {
    uncertaintyLabel = `Lower forecast certainty due to wide rain-chance variation (${nearSpread}% 3-day spread, ${fullSpread}% 7-day spread, ${borderlineDays} borderline 30–70% days) and longer 4–7 day horizon.`;
  } else {
    uncertaintyLabel = `Moderate forecast uncertainty (${nearSpread}% 3-day rain spread, ${fullSpread}% 7-day spread, ${borderlineDays} borderline 30–70% day${borderlineDays === 1 ? '' : 's'}); certainty drops after day 3.`;
  }

  return { confidence, uncertaintyLabel };
}

function computeSummary(days) {
  const next48h = days.slice(0, 2);
  const next72h = days.slice(0, 3);

  const next48hRainMm = round1(
    next48h.reduce((sum, day) => sum + day.rainMm, 0)
  );
  const maxRainProb48h =
    next48h.length > 0
      ? Math.max(...next48h.map((day) => day.rainProbPct))
      : 0;
  const maxWind48h =
    next48h.length > 0
      ? round1(Math.max(...next48h.map((day) => day.windMaxKmh)))
      : 0;
  const heavyRainRisk =
    next72h.some((day) => day.rainMm >= 25) ||
    days.some((day) => day.rainMm >= 35);

  return {
    next48hRainMm,
    maxRainProb48h,
    maxWind48h,
    heavyRainRisk,
  };
}

function pruneCache(now) {
  for (const [key, entry] of weatherCache.entries()) {
    if (now - entry.storedAt >= CACHE_TTL_MS) {
      weatherCache.delete(key);
    }
  }
  while (weatherCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = weatherCache.keys().next().value;
    if (oldestKey === undefined) break;
    weatherCache.delete(oldestKey);
  }
}

/**
 * Fetches a 7-day daily weather forecast from Open-Meteo and returns a
 * WeatherResponse matching docs/CONTRACT.md. Uses a 30-minute in-memory cache
 * keyed by 2-decimal rounded coordinates without persisting exact coordinates.
 */
export async function getWeatherForecast(lat, lon) {
  const numLat = Number(lat);
  const numLon = Number(lon);

  if (
    lat === null ||
    lat === undefined ||
    lat === '' ||
    lon === null ||
    lon === undefined ||
    lon === '' ||
    !Number.isFinite(numLat) ||
    !Number.isFinite(numLon) ||
    numLat < -90 ||
    numLat > 90 ||
    numLon < -180 ||
    numLon > 180
  ) {
    const err = new Error('Invalid latitude or longitude coordinates.');
    err.statusCode = 400;
    throw err;
  }

  const latKey = formatCoord2(numLat);
  const lonKey = formatCoord2(numLon);
  const cacheKey = `${latKey},${lonKey}`;
  const now = Date.now();

  const cachedEntry = weatherCache.get(cacheKey);
  if (cachedEntry && now - cachedEntry.storedAt < CACHE_TTL_MS) {
    const cloned = structuredClone(cachedEntry.data);
    cloned.cached = true;
    return cloned;
  }
  if (cachedEntry) {
    weatherCache.delete(cacheKey);
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${numLat}&longitude=${numLon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,relative_humidity_2m_mean&timezone=Asia%2FKolkata&forecast_days=7`;

  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    const message =
      err?.name === 'TimeoutError'
        ? 'Open-Meteo weather request timed out.'
        : 'Unable to reach Open-Meteo weather service.';
    throw new Error(message);
  }

  if (!response.ok) {
    throw new Error(
      `Open-Meteo weather service responded with status ${response.status}.`
    );
  }

  let raw;
  try {
    raw = await response.json();
  } catch {
    throw new Error('Open-Meteo weather service returned malformed JSON.');
  }

  const daily = raw?.daily;
  if (!daily || !Array.isArray(daily.time) || daily.time.length === 0) {
    throw new Error('Open-Meteo returned an empty or invalid daily forecast.');
  }

  const dates = daily.time.slice(0, 7);
  const tempMaxArr = Array.isArray(daily.temperature_2m_max)
    ? daily.temperature_2m_max
    : [];
  const tempMinArr = Array.isArray(daily.temperature_2m_min)
    ? daily.temperature_2m_min
    : [];
  const rainMmArr = Array.isArray(daily.precipitation_sum)
    ? daily.precipitation_sum
    : [];
  const rainProbArr = Array.isArray(daily.precipitation_probability_max)
    ? daily.precipitation_probability_max
    : [];
  const windArr = Array.isArray(daily.wind_speed_10m_max)
    ? daily.wind_speed_10m_max
    : [];
  const humidityArr = Array.isArray(daily.relative_humidity_2m_mean)
    ? daily.relative_humidity_2m_mean
    : [];

  const days = dates.map((date, idx) => {
    const rainProbPct = clampPct(rainProbArr[idx]);
    return {
      date: String(date),
      tempMinC: round1(tempMinArr[idx]),
      tempMaxC: round1(tempMaxArr[idx]),
      rainMm: Math.max(0, round1(rainMmArr[idx])),
      rainProbPct,
      windMaxKmh: Math.max(0, round1(windArr[idx])),
      humidityMeanPct: clampPct(humidityArr[idx]),
      dayConfidence: computeDayConfidence(idx, rainProbPct),
    };
  });

  const { confidence, uncertaintyLabel } = computeConfidenceAndLabel(days);
  const summary = computeSummary(days);
  const fetchedAt = new Date().toISOString();

  const payload = {
    source: SOURCE_NAME,
    fetchedAt,
    cached: false,
    location: {
      lat: Number(latKey),
      lon: Number(lonKey),
    },
    dataDateRange: {
      start: days[0].date,
      end: days[days.length - 1].date,
    },
    confidence,
    uncertaintyLabel,
    days,
    summary,
  };

  const storeTime = Date.now();
  pruneCache(storeTime);
  weatherCache.set(cacheKey, {
    storedAt: storeTime,
    data: structuredClone(payload),
  });

  return payload;
}
