const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const REQUEST_TIMEOUT_MS = 12000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const LOOKBACK_DAYS = 14;
const MAX_VALID_POINTS = 7;
const SOURCE_NAME = 'NASA POWER API (GEOS-IT)';

const soilCache = new Map();

function round3(value) {
  const rounded = Math.round(value * 1000) / 1000;
  return rounded === 0 ? 0 : rounded;
}

function formatCoord2(value) {
  const fixed = value.toFixed(2);
  return fixed === '-0.00' ? '0.00' : fixed;
}

function formatUtcCompactDate(utcMs) {
  const date = new Date(utcMs);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

function isValidWetness(value, fillValue = -999) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return false;
  }
  if (value === fillValue || value <= -990 || value < 0 || value > 1) {
    return false;
  }
  return true;
}

function computeCategory(latestTop, latestRoot) {
  const composite = 0.6 * latestRoot + 0.4 * latestTop;
  if (composite < 0.35) {
    return 'dry';
  }
  if (composite <= 0.65) {
    return 'moderate';
  }
  return 'wet';
}

function computeTrend(points) {
  if (points.length < 2) {
    return 'stable';
  }

  const mid = Math.floor(points.length / 2);
  const olderHalf = points.slice(0, mid);
  const recentHalf = points.slice(mid);

  const avgComposite = (list) =>
    list.reduce((sum, p) => sum + (0.6 * p.gwetroot + 0.4 * p.gwettop), 0) /
    list.length;

  const delta = avgComposite(recentHalf) - avgComposite(olderHalf);
  if (delta < -0.025) {
    return 'drying';
  }
  if (delta > 0.025) {
    return 'wetting';
  }
  return 'stable';
}

function pruneCache(now) {
  for (const [key, entry] of soilCache.entries()) {
    if (now - entry.storedAt >= CACHE_TTL_MS) {
      soilCache.delete(key);
    }
  }
  while (soilCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = soilCache.keys().next().value;
    if (oldestKey === undefined) break;
    soilCache.delete(oldestKey);
  }
}

/**
 * Fetches recent daily surface (GWETTOP) and root-zone (GWETROOT) soil wetness
 * from NASA POWER for a 14-day UTC window, filters out satellite assimilation
 * lag fill values (-999), and returns a SoilResponse matching docs/CONTRACT.md.
 * Uses a 30-minute in-memory cache keyed by 2-decimal rounded coordinates.
 */
export async function getSoilMoisture(lat, lon) {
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

  const cachedEntry = soilCache.get(cacheKey);
  if (cachedEntry && now - cachedEntry.storedAt < CACHE_TTL_MS) {
    const cloned = structuredClone(cachedEntry.data);
    cloned.cached = true;
    return cloned;
  }
  if (cachedEntry) {
    soilCache.delete(cacheKey);
  }

  const nowDate = new Date();
  const todayUtcMs = Date.UTC(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth(),
    nowDate.getUTCDate()
  );
  const startUtcMs = todayUtcMs - LOOKBACK_DAYS * MS_PER_DAY;
  const start = formatUtcCompactDate(startUtcMs);
  const end = formatUtcCompactDate(todayUtcMs);

  const url = `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=GWETTOP,GWETROOT&community=AG&longitude=${numLon}&latitude=${numLat}&start=${start}&end=${end}&format=JSON`;

  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    const message =
      err?.name === 'TimeoutError'
        ? 'NASA POWER soil moisture request timed out.'
        : 'Unable to reach NASA POWER API.';
    throw new Error(message);
  }

  if (!response.ok) {
    throw new Error(
      `NASA POWER API responded with status ${response.status}.`
    );
  }

  let raw;
  try {
    raw = await response.json();
  } catch {
    throw new Error('NASA POWER API returned malformed JSON.');
  }

  const gwettopMap = raw?.properties?.parameter?.GWETTOP;
  const gwetrootMap = raw?.properties?.parameter?.GWETROOT;

  if (
    !gwettopMap ||
    typeof gwettopMap !== 'object' ||
    !gwetrootMap ||
    typeof gwetrootMap !== 'object'
  ) {
    const apiMessage =
      Array.isArray(raw?.messages) && raw.messages.length > 0
        ? ` (${String(raw.messages[0])})`
        : '';
    throw new Error(
      `NASA POWER API returned an unexpected payload${apiMessage}.`
    );
  }

  const fillValue =
    typeof raw?.header?.fill_value === 'number' &&
    Number.isFinite(raw.header.fill_value)
      ? raw.header.fill_value
      : -999;

  const sortedDateKeys = Array.from(
    new Set([...Object.keys(gwettopMap), ...Object.keys(gwetrootMap)])
  )
    .filter((key) => /^\d{8}$/.test(key))
    .sort((a, b) => a.localeCompare(b));

  const validPoints = [];
  for (const key of sortedDateKeys) {
    const top = gwettopMap[key];
    const root = gwetrootMap[key];
    if (isValidWetness(top, fillValue) && isValidWetness(root, fillValue)) {
      validPoints.push({
        date: `${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}`,
        gwettop: round3(top),
        gwetroot: round3(root),
      });
    }
  }

  const points = validPoints.slice(-MAX_VALID_POINTS);
  if (points.length === 0) {
    throw new Error(
      'No valid soil moisture observations available from NASA POWER API for this location.'
    );
  }

  const latestPoint = points[points.length - 1];
  const latestTop = latestPoint.gwettop;
  const latestRoot = latestPoint.gwetroot;
  const avgTop = round3(
    points.reduce((sum, point) => sum + point.gwettop, 0) / points.length
  );
  const avgRoot = round3(
    points.reduce((sum, point) => sum + point.gwetroot, 0) / points.length
  );

  const dataDateRange = {
    start: points[0].date,
    end: latestPoint.date,
  };

  const [endYear, endMonth, endDay] = dataDateRange.end.split('-').map(Number);
  const endUtcMs = Date.UTC(endYear, endMonth - 1, endDay);
  const lagDays = Math.max(0, Math.round((todayUtcMs - endUtcMs) / MS_PER_DAY));
  const lagNote =
    lagDays === 0
      ? `NASA POWER satellite soil wetness is up to date (latest valid observation: ${dataDateRange.end}).`
      : `NASA POWER satellite soil wetness has a ${lagDays}-day processing lag (latest valid observation: ${dataDateRange.end}). Recent days are withheld while satellite assimilation completes.`;

  const payload = {
    source: SOURCE_NAME,
    fetchedAt: new Date().toISOString(),
    cached: false,
    location: {
      lat: Number(latKey),
      lon: Number(lonKey),
    },
    dataDateRange,
    lagDays,
    lagNote,
    latestTop,
    latestRoot,
    avgTop,
    avgRoot,
    trend: computeTrend(points),
    category: computeCategory(latestTop, latestRoot),
    points,
  };

  const storeTime = Date.now();
  pruneCache(storeTime);
  soilCache.set(cacheKey, {
    storedAt: storeTime,
    data: structuredClone(payload),
  });

  return payload;
}
