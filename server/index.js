import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import advisoryRouter from './routes/advisory.js';
import askRouter from './routes/ask.js';
import soilRouter from './routes/soil.js';
import triageRouter from './routes/triage.js';
import voiceRouter from './routes/voice.js';
import weatherRouter from './routes/weather.js';
import {
  getGeminiModel,
  hasGeminiKey,
  verifyGeminiStartup,
} from './services/geminiClient.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });

const app = express();
const PORT = Number(process.env.PORT) || 3001;

function buildCorsOptions() {
  const raw =
    typeof process.env.CORS_ORIGIN === 'string'
      ? process.env.CORS_ORIGIN.trim()
      : '';
  if (!raw || raw === '*') {
    return { origin: true };
  }

  const allowedOrigins = raw
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return {
    origin(origin, callback) {
      // Allow same-origin requests, curl/health checks (no Origin header), or allowlisted origins.
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      const err = new Error(`CORS blocked for origin: ${origin}`);
      err.status = 403;
      return callback(err, false);
    },
  };
}

app.use(cors(buildCorsOptions()));
app.use(express.json({ limit: '6mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'kisanmitra-api',
    hasGeminiKey: hasGeminiKey(),
    geminiModel: getGeminiModel(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/weather', weatherRouter);
app.use('/api/soil', soilRouter);
app.use('/api/advisory', advisoryRouter);
app.use('/api/triage', triageRouter);
app.use('/api/ask', askRouter);
app.use('/api/voice', voiceRouter);

// Single-service production option: serve built Vite client from ../dist
const distDir = path.resolve(__dirname, '..', 'dist');
const shouldServeClient =
  !process.env.VERCEL &&
  (process.env.SERVE_CLIENT === 'true' || process.env.NODE_ENV === 'production');

if (shouldServeClient && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    return res.sendFile(path.join(distDir, 'index.html'));
  });
}

// JSON error handler (including body-parser payload too large and CORS)
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Payload too large. Please compress photo under 4MB.',
    });
  }
  const status = typeof err?.status === 'number' ? err.status : 500;
  return res.status(status).json({
    error: err?.message || 'Internal server error',
  });
});

export { app };
export default app;

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`KisanMitra API server listening on http://localhost:${PORT}`);
    void verifyGeminiStartup();
  });
}
