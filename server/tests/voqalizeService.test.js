import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  __resetRateLimitStateForTests,
  checkRemoteBrainHealth,
  checkSessionQuota,
  getVoqalizePublicStatus,
  isOriginAllowedForVoiceStart,
  recordSessionStarted,
  startVoqalizeSession,
} from '../services/voqalizeService.js';

describe('voqalizeService abuse protection & security guards', () => {
  beforeEach(() => {
    __resetRateLimitStateForTests();
    delete process.env.VOICE_RATE_LIMIT_MAX_PER_IP;
    delete process.env.VOICE_RATE_LIMIT_WINDOW_MS;
    delete process.env.VOICE_MAX_SESSIONS_PER_DAY;
    delete process.env.VOICE_ALLOWED_ORIGINS;
    delete process.env.CORS_ORIGIN;
    delete process.env.VERCEL;
    delete process.env.VERCEL_URL;
  });

  it('enforces per-IP sliding-window rate limit', () => {
    process.env.VOICE_RATE_LIMIT_MAX_PER_IP = '2';
    process.env.VOICE_RATE_LIMIT_WINDOW_MS = '60000';
    const t0 = 1_700_000_000_000;

    assert.equal(checkSessionQuota('203.0.113.10', t0).allowed, true);
    recordSessionStarted('203.0.113.10', t0);
    recordSessionStarted('203.0.113.10', t0 + 1000);

    const blocked = checkSessionQuota('203.0.113.10', t0 + 2000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.code, 'voice_rate_limited');
    assert.ok(blocked.retryAfterSec >= 10);

    // Different IP still allowed
    assert.equal(checkSessionQuota('203.0.113.11', t0 + 2000).allowed, true);

    // Expired window allows again
    assert.equal(checkSessionQuota('203.0.113.10', t0 + 61_000).allowed, true);
  });

  it('enforces rolling 24h free-credit daily cap across all IPs', () => {
    process.env.VOICE_RATE_LIMIT_MAX_PER_IP = '10';
    process.env.VOICE_MAX_SESSIONS_PER_DAY = '3';
    const t0 = 1_700_000_000_000;

    recordSessionStarted('198.51.100.1', t0);
    recordSessionStarted('198.51.100.2', t0 + 1000);
    recordSessionStarted('198.51.100.3', t0 + 2000);

    const blocked = checkSessionQuota('198.51.100.4', t0 + 3000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.code, 'voice_daily_limit_reached');
  });

  it('validates Origin strictly in production Vercel mode', () => {
    process.env.VERCEL = '1';
    process.env.VERCEL_URL = 'kisanmitra-coral.vercel.app';

    assert.equal(
      isOriginAllowedForVoiceStart('https://kisanmitra-coral.vercel.app', 'kisanmitra-coral.vercel.app'),
      true,
    );
    assert.equal(
      isOriginAllowedForVoiceStart('http://localhost:5173', 'kisanmitra-coral.vercel.app'),
      true,
    );
    assert.equal(
      isOriginAllowedForVoiceStart('https://evil.example.com', 'kisanmitra-coral.vercel.app'),
      false,
    );
  });

  it('never leaks secrets in public status and returns 503 when unconfigured', async () => {
    const prevKey = process.env.VOQALIZE_SECRET_KEY;
    const prevAgent = process.env.VOQALIZE_AGENT_ID;
    process.env.VOQALIZE_SECRET_KEY = '';
    process.env.VOQALIZE_AGENT_ID = '';
    try {
      const status = getVoqalizePublicStatus();
      assert.equal(status.configured, false);
      assert.equal(status.protection.recordingEnabled, false);
      assert.equal('secretKey' in status, false);

      const res = await startVoqalizeSession({ language: 'mr', crop: 'cotton' });
      assert.equal(res.status, 503);
      assert.equal(res.body.error.code, 'voqalize_not_configured');
      assert.equal(res.body.fallback, 'browser_speech');
    } finally {
      if (prevKey !== undefined) process.env.VOQALIZE_SECRET_KEY = prevKey;
      if (prevAgent !== undefined) process.env.VOQALIZE_AGENT_ID = prevAgent;
    }
  });

  it('rejects oversized demo payloads with 413', async () => {
    process.env.VOQALIZE_SECRET_KEY = 'sk_test_dummy';
    process.env.VOQALIZE_AGENT_ID = 'agent_test_dummy';
    const huge = { blob: 'x'.repeat(20_000) };
    const res = await startVoqalizeSession({
      language: 'en',
      crop: 'cotton',
      demoMode: true,
      demoWeather: huge,
    });
    assert.equal(res.status, 413);
    assert.equal(res.body.error.code, 'demo_payload_too_large');
  });

  it('returns unmonitored brain health when VOQALIZE_BRAIN_HEALTH_URL is unset', async () => {
    delete process.env.VOQALIZE_BRAIN_HEALTH_URL;
    const health = await checkRemoteBrainHealth();
    assert.equal(health.configured, false);
    assert.equal(health.state, 'unmonitored');
  });
});
