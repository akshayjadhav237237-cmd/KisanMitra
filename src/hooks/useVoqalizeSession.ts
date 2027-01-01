import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PipecatClient,
  RTVIEvent,
  type BotOutputData,
  type TranscriptData,
  type UICommandData,
} from '@pipecat-ai/client-js';
import {
  VoqalizeMediaManager,
  createVoqalizeTransport,
  type CallHealth,
} from '@voqalize/client-transport';
import { apiUrl } from '../lib/apiBase';
import type {
  AdvisoryResponse,
  CropId,
  LanguageCode,
  SoilResponse,
  WeatherResponse,
} from '../types/contract';

export type VoqalizeSessionStatus =
  | 'idle'
  | 'checking'
  | 'warming'
  | 'connecting'
  | 'connected'
  | 'listening'
  | 'speaking'
  | 'ended'
  | 'mic_denied'
  | 'not_configured'
  | 'unavailable'
  | 'error';

const WARMUP_MAX_ATTEMPTS = 5;
const WARMUP_RETRY_DELAY_MS = 10_000;

interface BrainHealthResponse {
  configured?: boolean;
  state?: 'unmonitored' | 'ready' | 'warming' | 'unreachable';
  cortexRunning?: boolean | null;
  message?: string;
}

export interface VoqalizeTranscriptEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  final: boolean;
  timestamp: string;
}

export interface VoqalizeAdvisoryCardPayload {
  crop: string;
  district_name: string;
  stage_name?: string | null;
  days_after_sowing?: number | null;
  language: LanguageCode;
  headline: string;
  spoken_summary: string;
  irrigation_decision: 'irrigate' | 'hold' | 'monitor';
  spray_decision: 'safe' | 'caution' | 'avoid';
  heavy_rain_alert: 'none' | 'watch' | 'alert';
  timing_note: string;
  next_48h_rain_mm?: number | null;
  max_rain_prob_48h?: number | null;
  max_wind_48h?: number | null;
  soil_category?: string | null;
  soil_trend?: string | null;
  soil_lag_days?: number | null;
  soil_lag_note?: string | null;
  reasons: string[];
  confidence: 'high' | 'medium' | 'low';
  uncertainty_label: string;
  sources: Array<{ name: string; date: string; note?: string | null; validated_by?: string | null }>;
  referral_name: string;
  referral_phone: string;
  expert_confirm_note: string;
  is_demo: boolean;
  is_cached: boolean;
  used_fallback: boolean;
  fetched_at: string;
}

export interface VoqalizeDataNoticePayload {
  kind: 'demo' | 'missing_data' | 'provider_unavailable' | 'safety_referral' | 'info';
  language: LanguageCode;
  title: string;
  message: string;
  referral_phone?: string | null;
}

export interface VoqalizeFollowupPayload {
  field: 'crop' | 'district' | 'sowing_date';
  language: LanguageCode;
  question: string;
  suggestions: string[];
}

export interface VoqalizeStartParams {
  language: LanguageCode;
  voice?: string;
  crop?: CropId;
  districtId?: string;
  districtName?: string;
  lat?: number;
  lon?: number;
  sowingDate?: string;
  demoMode?: boolean;
  demoWeather?: WeatherResponse | null;
  demoSoil?: SoilResponse | null;
  demoAdvisory?: AdvisoryResponse | null;
}

interface VoqalizeConnectResponse {
  webrtc_request_params?: {
    endpoint: string;
    headers?: Record<string, string>;
  };
  session_id?: string;
  ice_config?: Record<string, unknown>;
  error?: { code?: string; message?: string };
  info?: string;
}

/**
 * Mandatory Voqalize transport conversion:
 * `headers` from JSON must be a `Headers` instance before calling `client.connect(...)`.
 */
function withRealHeaders(params: VoqalizeConnectResponse) {
  const raw = params.webrtc_request_params;
  if (!raw) return params;
  return {
    ...params,
    webrtc_request_params: {
      ...raw,
      headers: new Headers(raw.headers ?? {}),
    },
  };
}

export function useVoqalizeSession() {
  const [status, setStatus] = useState<VoqalizeSessionStatus>('idle');
  const [muted, setMuted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [warmupAttempt, setWarmupAttempt] = useState(0);
  const [warmupMessage, setWarmupMessage] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<VoqalizeTranscriptEntry[]>([]);
  const [advisoryCard, setAdvisoryCard] = useState<VoqalizeAdvisoryCardPayload | null>(null);
  const [notice, setNotice] = useState<VoqalizeDataNoticePayload | null>(null);
  const [followup, setFollowup] = useState<VoqalizeFollowupPayload | null>(null);
  const [callHealth, setCallHealth] = useState<CallHealth | null>(null);
  const [botReady, setBotReady] = useState(false);

  const clientRef = useRef<PipecatClient | null>(null);
  const mediaManagerRef = useRef<VoqalizeMediaManager | null>(null);
  const stopHealthRef = useRef<(() => void) | null>(null);
  const seqRef = useRef(0);
  const warmupCancelledRef = useRef(false);

  const cleanup = useCallback(async () => {
    warmupCancelledRef.current = true;
    setWarmupAttempt(0);
    setWarmupMessage(null);
    if (stopHealthRef.current) {
      stopHealthRef.current();
      stopHealthRef.current = null;
    }
    const client = clientRef.current;
    clientRef.current = null;
    mediaManagerRef.current = null;
    setBotReady(false);
    if (client) {
      try {
        client.disconnectBot();
      } catch {
        // Ignore teardown errors
      }
      try {
        await client.disconnect();
      } catch {
        // Ignore teardown errors
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      void cleanup();
    };
  }, [cleanup]);

  const appendTranscript = useCallback(
    (role: 'user' | 'assistant', text: string, isFinal: boolean) => {
      const clean = text.trim();
      if (!clean) return;
      setTranscript((prev) => {
        if (prev.length > 0 && prev[prev.length - 1].role === role && !prev[prev.length - 1].final) {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            text: clean,
            final: isFinal,
          };
          return updated;
        }
        seqRef.current += 1;
        return [
          ...prev.slice(-30),
          {
            id: `vt-${seqRef.current}`,
            role,
            text: clean,
            final: isFinal,
            timestamp: new Date().toISOString(),
          },
        ];
      });
    },
    [],
  );

  const handleUICommand = useCallback((data: UICommandData) => {
    if (!data || typeof data.command !== 'string') return;
    if (data.command === 'show_advisory_card' && data.payload) {
      setAdvisoryCard(data.payload as VoqalizeAdvisoryCardPayload);
      setFollowup(null);
    } else if (data.command === 'show_data_notice' && data.payload) {
      setNotice(data.payload as VoqalizeDataNoticePayload);
    } else if (data.command === 'show_followup_prompt' && data.payload) {
      setFollowup(data.payload as VoqalizeFollowupPayload);
    }
  }, []);

  const startSession = useCallback(
    async (params: VoqalizeStartParams) => {
      await cleanup();
      setErrorMessage(null);
      setTranscript([]);
      setAdvisoryCard(null);
      setNotice(null);
      setFollowup(null);
      setMuted(false);
      setSessionId(null);
      warmupCancelledRef.current = false;
      setStatus('checking');

      // Request microphone permission up front so denied permission produces a clear state.
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach((track) => track.stop());
        } catch (err) {
          const name = err instanceof DOMException ? err.name : '';
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
            setStatus('mic_denied');
            setErrorMessage('Microphone permission was denied. You can allow mic access or use text/offline Q&A.');
            return;
          }
          setStatus('error');
          setErrorMessage('No working microphone was detected. Please use text or offline Q&A.');
          return;
        }
      } else {
        setStatus('unavailable');
        setErrorMessage('Live WebRTC audio is not supported in this browser. Please use text or offline Q&A.');
        return;
      }

      // On-demand health check & bounded wake-up for sleeping free-tier brain hosts.
      // Never calls /api/voice/start until remote brain reports ready (saves credits).
      try {
        const healthRes = await fetch(apiUrl('/api/voice/brain-health'), { method: 'GET' });
        const health = (await healthRes.json().catch(() => ({}))) as BrainHealthResponse;
        if (health.configured && health.state !== 'ready') {
          let woke = false;
          for (let attempt = 1; attempt <= WARMUP_MAX_ATTEMPTS; attempt += 1) {
            if (warmupCancelledRef.current) return;
            setStatus('warming');
            setWarmupAttempt(attempt);
            setWarmupMessage(
              health.message ||
                'Waking up free-tier voice brain (may take 30-60s after idle sleep).',
            );

            try {
              const wakeRes = await fetch(apiUrl('/api/voice/wake'), { method: 'POST' });
              const wakeBody = (await wakeRes.json().catch(() => ({}))) as BrainHealthResponse;
              if (wakeBody.state === 'ready') {
                woke = true;
                break;
              }
              if (wakeBody.message) {
                setWarmupMessage(wakeBody.message);
              }
            } catch {
              // Retry until bounded limit expires
            }

            if (attempt < WARMUP_MAX_ATTEMPTS) {
              await new Promise<void>((resolve) => {
                setTimeout(resolve, WARMUP_RETRY_DELAY_MS);
              });
            }
          }

          if (warmupCancelledRef.current) return;
          setWarmupAttempt(0);
          setWarmupMessage(null);
          if (!woke) {
            setStatus('unavailable');
            setErrorMessage(
              'The remote voice brain is still waking up or unavailable right now. Please try again in a moment, or continue with offline/text Q&A.',
            );
            return;
          }
        }
      } catch {
        // Proceed to /api/voice/start if health endpoint itself could not be polled
      }

      if (warmupCancelledRef.current) return;
      setStatus('connecting');

      let connectBody: VoqalizeConnectResponse;
      try {
        const res = await fetch(apiUrl('/api/voice/start'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            language: params.language,
            voice: params.voice,
            crop: params.crop,
            districtId: params.districtId,
            districtName: params.districtName,
            lat: params.lat,
            lon: params.lon,
            sowingDate: params.sowingDate,
            demoMode: Boolean(params.demoMode),
            ...(params.demoMode
              ? {
                  demoWeather: params.demoWeather ?? undefined,
                  demoSoil: params.demoSoil ?? undefined,
                  demoAdvisory: params.demoAdvisory ?? undefined,
                }
              : {}),
          }),
        });

        connectBody = (await res.json().catch(() => ({}))) as VoqalizeConnectResponse;
        if (!res.ok) {
          const code = connectBody?.error?.code;
          const msg =
            connectBody?.info ||
            connectBody?.error?.message ||
            `Voice service returned HTTP ${res.status}.`;
          setErrorMessage(msg);
          if (code === 'voqalize_not_configured' || res.status === 503) {
            setStatus('not_configured');
          } else if (code === 'voice_rate_limited' || code === 'voice_daily_limit_reached' || res.status === 429) {
            setStatus('unavailable');
          } else if (code === 'origin_not_allowed' || res.status === 403) {
            setStatus('error');
          } else if (code === 'signup_credits_unclaimed') {
            setErrorMessage(
              'Voqalize workspace credits have not been claimed yet. Claim the free signup credits in the Voqalize console Credits page, or continue with offline/text Q&A.',
            );
            setStatus('unavailable');
          } else if (res.status === 502 || res.status === 504 || code === 'voqalize_provider_unavailable') {
            setStatus('unavailable');
          } else {
            setStatus('error');
          }
          return;
        }
      } catch {
        setStatus('unavailable');
        setErrorMessage('Unable to reach the KisanMitra voice server. Offline and text Q&A remain available.');
        return;
      }

      if (!connectBody.webrtc_request_params?.endpoint) {
        setStatus('error');
        setErrorMessage('Voice server did not return valid WebRTC connection parameters.');
        return;
      }

      const mediaManager = new VoqalizeMediaManager();
      mediaManagerRef.current = mediaManager;
      stopHealthRef.current = mediaManager.onCallHealthChanged((health) => {
        setCallHealth(health);
        if (health.mic.state === 'failed') {
          const problem = 'problem' in health.mic ? String(health.mic.problem) : '';
          if (problem === 'permission-denied' || problem === 'blocked') {
            setStatus('mic_denied');
            setErrorMessage('Microphone permission denied. Check browser permissions or continue with text Q&A.');
          }
        }
      });

      const transport = createVoqalizeTransport({ mediaManager });
      const client = new PipecatClient({ transport, enableMic: true });
      clientRef.current = client;

      client.on(RTVIEvent.BotReady, () => {
        setBotReady(true);
        setErrorMessage(null);
        setStatus('listening');
      });

      client.on(RTVIEvent.BotStartedSpeaking, () => {
        setErrorMessage(null);
        setStatus('speaking');
      });

      client.on(RTVIEvent.BotStoppedSpeaking, () => {
        setStatus('listening');
      });

      client.on(RTVIEvent.UserTranscript, (data: TranscriptData) => {
        if (data?.text) {
          appendTranscript('user', data.text, Boolean(data.final));
        }
      });

      client.on(RTVIEvent.BotOutput, (data: BotOutputData) => {
        if (data?.text && data.spoken_status !== 'in-progress') {
          appendTranscript('assistant', data.text, data.spoken_status === 'completed' || !data.will_be_spoken);
        }
      });

      client.on(RTVIEvent.UICommand, handleUICommand);

      client.on(RTVIEvent.Disconnected, () => {
        setBotReady(false);
        setStatus((prev) =>
          prev === 'mic_denied' || prev === 'not_configured' || prev === 'unavailable' || prev === 'error'
            ? prev
            : 'ended',
        );
      });

      client.on(RTVIEvent.Error, (err) => {
        const msg =
          (err as { data?: { error?: string } })?.data?.error ||
          'Live voice session encountered an error.';
        setErrorMessage(msg);
        setStatus('error');
      });

      try {
        setSessionId(connectBody.session_id ?? null);
        await client.connect(withRealHeaders(connectBody));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to establish WebRTC voice connection.';
        setErrorMessage(msg);
        setStatus('unavailable');
        await cleanup();
      }
    },
    [appendTranscript, cleanup, handleUICommand],
  );

  const endSession = useCallback(async () => {
    await cleanup();
    setStatus('ended');
  }, [cleanup]);

  const toggleMute = useCallback(() => {
    const client = clientRef.current;
    if (!client) return;
    const nextMuted = !muted;
    client.enableMic(!nextMuted);
    setMuted(nextMuted);
  }, [muted]);

  const sendTextTurn = useCallback(
    async (text: string) => {
      const clean = text.trim();
      const client = clientRef.current;
      if (!clean || !client || !botReady) return;
      appendTranscript('user', clean, true);
      try {
        await client.sendText(clean);
      } catch {
        setErrorMessage('Failed to send message over live session.');
      }
    },
    [appendTranscript, botReady],
  );

  const sendLanguageSwitch = useCallback(
    (language: LanguageCode, voice?: string) => {
      const client = clientRef.current;
      if (!client || !botReady) return;
      try {
        client.sendUIEvent('language_switched', { language, ...(voice ? { voice } : {}) });
      } catch {
        // Ignore if channel closed
      }
    },
    [botReady],
  );

  const sendContextUpdate = useCallback(
    (payload: {
      crop?: string;
      district_id?: string;
      district_name?: string;
      lat?: number;
      lon?: number;
      sowing_date?: string;
      language?: LanguageCode;
      demo_mode?: boolean;
    }) => {
      const client = clientRef.current;
      if (!client || !botReady) return;
      try {
        client.sendUIEvent('farm_context_updated', payload);
      } catch {
        // Ignore if channel closed
      }
    },
    [botReady],
  );

  return {
    status,
    muted,
    botReady,
    sessionId,
    errorMessage,
    warmupAttempt,
    warmupMaxAttempts: WARMUP_MAX_ATTEMPTS,
    warmupMessage,
    transcript,
    advisoryCard,
    notice,
    followup,
    callHealth,
    startSession,
    endSession,
    toggleMute,
    sendTextTurn,
    sendLanguageSwitch,
    sendContextUpdate,
  };
}
