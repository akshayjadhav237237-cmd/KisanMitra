import { useState, type FormEvent, type ReactElement } from 'react';
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneOff,
  Send,
  ShieldCheck,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useVoqalizeSession } from '../hooks/useVoqalizeSession';
import type { LanguageCode } from '../types/contract';

export interface VoqalizeVoiceModalProps {
  onClose: () => void;
}

const COPY: Record<
  LanguageCode,
  {
    title: string;
    subtitle: string;
    start: string;
    end: string;
    mute: string;
    unmute: string;
    close: string;
    language: string;
    statusIdle: string;
    statusChecking: string;
    statusWarming: string;
    statusConnecting: string;
    statusListening: string;
    statusSpeaking: string;
    statusEnded: string;
    statusMicDenied: string;
    statusNotConfigured: string;
    statusUnavailable: string;
    statusError: string;
    cancel: string;
    coldStartHint: string;
    fallbackHint: string;
    typePlaceholder: string;
    send: string;
    sourcesLabel: string;
    demoBadge: string;
    lagPrefix: string;
    rainLabel: string;
    soilLabel: string;
    soilValues: Record<string, string>;
    emptyTranscript: string;
  }
> = {
  en: {
    title: 'KisanMitra Live Voice (Voqalize)',
    subtitle: 'Real-time voice conversation backed by deterministic crop rules',
    start: 'Start Live Call',
    end: 'End Call',
    mute: 'Mute',
    unmute: 'Unmute',
    close: 'Close',
    language: 'Language',
    statusIdle: 'Ready to connect',
    statusChecking: 'Checking microphone...',
    statusWarming: 'Waking up voice brain...',
    statusConnecting: 'Connecting to Voqalize...',
    statusListening: 'Listening — speak naturally or interrupt anytime',
    statusSpeaking: 'Speaking — you can interrupt anytime',
    statusEnded: 'Call ended',
    statusMicDenied: 'Microphone permission denied',
    statusNotConfigured: 'Live voice not configured on server',
    statusUnavailable: 'Voice provider unavailable',
    statusError: 'Connection error',
    cancel: 'Cancel',
    coldStartHint: 'Free hosting sleeps after 15 min idle (~30-60s wake-up). Offline/text Q&A stays instant.',
    fallbackHint: 'Your existing offline Voice & Text Q&A remains available below on Home and Advisory.',
    typePlaceholder: 'Type a follow-up in this call...',
    send: 'Send',
    sourcesLabel: 'Supporting Facts & Sources',
    demoBadge: 'Demo Data (Not Live)',
    lagPrefix: 'Satellite lag',
    rainLabel: '48h Rain',
    soilLabel: 'Soil',
    soilValues: { dry: 'Dry', moderate: 'Moderate', wet: 'Wet' },
    emptyTranscript: 'Tap "Start Live Call" and ask about irrigation, rain, or spraying.',
  },
  hi: {
    title: 'किसानमित्र लाइव वॉइस (Voqalize)',
    subtitle: 'फसल नियमों और मौसम डेटा पर आधारित वास्तविक समय बातचीत',
    start: 'लाइव कॉल शुरू करें',
    end: 'कॉल समाप्त करें',
    mute: 'म्यूट',
    unmute: 'अनम्यूट',
    close: 'बंद करें',
    language: 'भाषा',
    statusIdle: 'कनेक्ट करने के लिए तैयार',
    statusChecking: 'माइक्रोफ़ोन जाँच रहे हैं...',
    statusWarming: 'वॉइस ब्रेन चालू हो रहा है...',
    statusConnecting: 'Voqalize से जुड़ रहे हैं...',
    statusListening: 'सुन रहे हैं — कभी भी बोलें या बीच में रोकें',
    statusSpeaking: 'बोल रहे हैं — आप कभी भी बीच में बोल सकते हैं',
    statusEnded: 'कॉल समाप्त हुई',
    statusMicDenied: 'माइक्रोफ़ोन की अनुमति नहीं मिली',
    statusNotConfigured: 'सर्वर पर लाइव वॉइस कॉन्फ़िगर नहीं है',
    statusUnavailable: 'वॉइस सेवा अभी उपलब्ध नहीं है',
    statusError: 'कनेक्शन में समस्या',
    cancel: 'रद्द करें',
    coldStartHint: 'मुफ़्त होस्टिंग 15 मिनट निष्क्रिय रहने पर सो जाती है (~30-60 सेकंड लग सकते हैं)। ऑफ़लाइन/टेक्स्ट Q&A तुरंत उपलब्ध है।',
    fallbackHint: 'होम और सलाह पेज पर आपका ऑफ़लाइन वॉइस और टेक्स्ट सवाल-जवाब पहले की तरह चालू है।',
    typePlaceholder: 'इस कॉल में लिखकर सवाल पूछें...',
    send: 'भेजें',
    sourcesLabel: 'सहायक तथ्य व स्रोत',
    demoBadge: 'डेमो डेटा (लाइव नहीं)',
    lagPrefix: 'उपग्रह डेटा अंतर',
    rainLabel: '48 घंटे बारिश',
    soilLabel: 'मिट्टी',
    soilValues: { dry: 'सूखी', moderate: 'मध्यम नमी', wet: 'गीली' },
    emptyTranscript: 'सिंचाई, बारिश या छिड़काव पूछने के लिए "लाइव कॉल शुरू करें" दबाएँ।',
  },
  mr: {
    title: 'किसानमित्र लाइव्ह व्हॉइस (Voqalize)',
    subtitle: 'पीक नियम व हवामान डेटावर आधारित थेट संवाद',
    start: 'लाइव्ह कॉल सुरू करा',
    end: 'कॉल बंद करा',
    mute: 'म्यूट',
    unmute: 'अनम्यूट',
    close: 'बंद करा',
    language: 'भाषा',
    statusIdle: 'जोडण्यासाठी तयार',
    statusChecking: 'मायक्रोफोन तपासत आहे...',
    statusWarming: 'व्हॉइस ब्रेन सुरू होत आहे...',
    statusConnecting: 'Voqalize शी जोडत आहे...',
    statusListening: 'ऐकत आहे — मोकळेपणाने बोला किंवा मध्येच थांबवा',
    statusSpeaking: 'बोलत आहे — तुम्ही मध्येच प्रश्न विचारू शकता',
    statusEnded: 'कॉल संपला',
    statusMicDenied: 'मायक्रोफोनची परवानगी नाकारली',
    statusNotConfigured: 'सर्व्हरवर लाइव्ह व्हॉइस सुरू नाही',
    statusUnavailable: 'व्हॉइस सेवा सध्या अनुपलब्ध',
    statusError: 'जोडणीत त्रुटी',
    cancel: 'रद्द करा',
    coldStartHint: 'मोफत होस्टिंग १५ मिनिटांनी विश्रांती घेते (~३०-६० सेकंद लागू शकतात). ऑफलाइन/लिखित प्रश्नोत्तर लगेच सुरू आहे.',
    fallbackHint: 'होम व सल्ला पानावरील तुमचे ऑफलाइन व्हॉइस व लिखित प्रश्नोत्तर नेहमीप्रमाणे चालू आहे.',
    typePlaceholder: 'या कॉलमध्ये पुढील प्रश्न लिहा...',
    send: 'पाठवा',
    sourcesLabel: 'आधारभूत माहिती व स्रोत',
    demoBadge: 'डेमो डेटा (थेट नाही)',
    lagPrefix: 'उपग्रह डेटा विलंब',
    rainLabel: '४८ तास पाऊस',
    soilLabel: 'माती',
    soilValues: { dry: 'कोरडी', moderate: 'मध्यम ओलावा', wet: 'ओलसर' },
    emptyTranscript: 'पाणी, पाऊस किंवा फवारणीबद्दल विचारण्यासाठी "लाइव्ह कॉल सुरू करा" दाबा.',
  },
};

export function VoqalizeVoiceModal({ onClose }: VoqalizeVoiceModalProps): ReactElement {
  const {
    language,
    setLanguage,
    profile,
    demoMode,
    weather,
    soil,
    advisory,
    a11y,
  } = useApp();

  const [typedInput, setTypedInput] = useState('');

  const {
    status,
    muted,
    botReady,
    errorMessage,
    warmupAttempt,
    warmupMaxAttempts,
    warmupMessage,
    transcript,
    advisoryCard,
    notice,
    followup,
    startSession,
    endSession,
    toggleMute,
    sendTextTurn,
    sendLanguageSwitch,
  } = useVoqalizeSession();

  const lang: LanguageCode = language === 'hi' || language === 'mr' ? language : 'en';
  const copy = COPY[lang];
  const hc = a11y.highContrast;
  const isActive =
    status === 'checking' ||
    status === 'warming' ||
    status === 'connecting' ||
    status === 'connected' ||
    status === 'listening' ||
    status === 'speaking';

  const statusText: Record<typeof status, string> = {
    idle: copy.statusIdle,
    checking: copy.statusChecking,
    warming:
      warmupAttempt > 0
        ? `${copy.statusWarming} (${warmupAttempt}/${warmupMaxAttempts})`
        : copy.statusWarming,
    connecting: copy.statusConnecting,
    connected: copy.statusListening,
    listening: copy.statusListening,
    speaking: copy.statusSpeaking,
    ended: copy.statusEnded,
    mic_denied: copy.statusMicDenied,
    not_configured: copy.statusNotConfigured,
    unavailable: copy.statusUnavailable,
    error: copy.statusError,
  };

  const handleStart = () => {
    void startSession({
      language: lang,
      crop: profile?.crop,
      districtId: profile?.districtId,
      districtName: profile?.districtName,
      lat: profile?.lat,
      lon: profile?.lon,
      sowingDate: profile?.sowingDate,
      demoMode,
      demoWeather: demoMode ? weather : null,
      demoSoil: demoMode ? soil : null,
      demoAdvisory: demoMode ? advisory : null,
    });
  };

  const handleClose = () => {
    if (isActive) {
      void endSession();
    }
    onClose();
  };

  const handleLanguageChange = (nextLang: LanguageCode) => {
    void setLanguage(nextLang);
    if (botReady) {
      sendLanguageSwitch(nextLang);
    }
  };

  const handleSendText = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!typedInput.trim()) return;
    void sendTextTurn(typedInput);
    setTypedInput('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
    >
      <div
        className={`flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl ${
          hc
            ? 'border-4 border-black bg-white text-black'
            : 'border border-emerald-200 bg-white text-slate-900 shadow-2xl'
        }`}
      >
        {/* Header */}
        <div
          className={
            hc
              ? 'flex items-center justify-between gap-2 border-b-2 border-black bg-black px-4 py-3 text-white'
              : 'flex items-center justify-between gap-2 bg-emerald-800 px-4 py-3 text-white'
          }
        >
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold">{copy.title}</h2>
            <p className="truncate text-xs text-emerald-100">{copy.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={copy.close}
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {/* Language Picker + Demo Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5" role="group" aria-label={copy.language}>
              {(['en', 'hi', 'mr'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleLanguageChange(code)}
                  aria-pressed={lang === code}
                  className={`min-h-[44px] rounded-xl px-3 text-xs font-bold cursor-pointer ${
                    lang === code
                      ? hc
                        ? 'border-2 border-black bg-yellow-300 text-black'
                        : 'bg-emerald-700 text-white'
                      : 'border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी' : 'मराठी'}
                </button>
              ))}
            </div>
            {demoMode && (
              <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-950">
                {copy.demoBadge}
              </span>
            )}
          </div>

          {/* Status Bar */}
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-950"
          >
            {status === 'checking' || status === 'warming' || status === 'connecting' ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : status === 'speaking' ? (
              <Volume2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            ) : status === 'listening' ? (
              <Mic className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            ) : (
              <PhoneCall className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            )}
            <span>{statusText[status]}</span>
          </div>

          {/* Warm-up explanation while waking a sleeping free-tier voice brain */}
          {status === 'warming' && (
            <div className="space-y-1 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950">
              <p className="font-bold">{warmupMessage || copy.statusWarming}</p>
              <p>{copy.coldStartHint}</p>
            </div>
          )}

          {/* Error / Unavailable / Mic Denied Banner */}
          {(status === 'mic_denied' ||
            status === 'not_configured' ||
            status === 'unavailable' ||
            status === 'error') && (
            <div
              role="alert"
              className="space-y-1.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
            >
              <div className="flex items-start gap-2 font-bold">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
                <span>{errorMessage || statusText[status]}</span>
              </div>
              <p className="text-xs text-amber-900">{copy.fallbackHint}</p>
            </div>
          )}

          {/* Data / Safety Notice from Brain */}
          {notice && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
              <p className="font-bold">{notice.title}</p>
              <p className="mt-1 text-xs">{notice.message}</p>
              {notice.referral_phone && (
                <a
                  href={`tel:${notice.referral_phone.replace(/[^0-9+]/g, '')}`}
                  className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-bold text-white"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{notice.referral_phone}</span>
                </a>
              )}
            </div>
          )}

          {/* Missing Context Follow-up Prompt */}
          {followup && (
            <div className="rounded-xl border border-sky-300 bg-sky-50 p-3 text-sm text-sky-950">
              <p className="font-bold">{followup.question}</p>
              {followup.suggestions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {followup.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={!botReady}
                      onClick={() => void sendTextTurn(suggestion)}
                      className="min-h-[40px] rounded-lg border border-sky-300 bg-white px-2.5 text-xs font-semibold text-sky-900 cursor-pointer disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Supporting Facts Card dispatched by Voqalize Brain */}
          {advisoryCard && (
            <div className="space-y-2 rounded-xl border border-emerald-200 bg-white p-3 text-xs shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-extrabold text-emerald-950">{copy.sourcesLabel}</span>
                <div className="flex flex-wrap gap-1">
                  {advisoryCard.is_demo && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-950">
                      {copy.demoBadge}
                    </span>
                  )}
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
                    {advisoryCard.confidence.toUpperCase()}
                  </span>
                </div>
              </div>
              <p className="text-sm font-bold text-slate-900">{advisoryCard.headline}</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-slate-50 p-2">
                  <span className="block text-[11px] text-slate-600">{copy.rainLabel}</span>
                  <span className="font-bold">
                    {advisoryCard.next_48h_rain_mm ?? '—'} mm ({advisoryCard.max_rain_prob_48h ?? '—'}%)
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <span className="block text-[11px] text-slate-600">{copy.soilLabel}</span>
                  <span className="font-bold">
                    {advisoryCard.soil_category
                      ? (copy.soilValues[advisoryCard.soil_category] ?? advisoryCard.soil_category)
                      : '—'}
                    {advisoryCard.soil_lag_days != null
                      ? ` • ${copy.lagPrefix}: ${advisoryCard.soil_lag_days}d`
                      : ''}
                  </span>
                </div>
              </div>
              {advisoryCard.uncertainty_label && (
                <p className="text-[11px] text-slate-700">{advisoryCard.uncertainty_label}</p>
              )}
              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  {advisoryCard.referral_name}
                </span>
                <a
                  href={`tel:${advisoryCard.referral_phone.replace(/[^0-9+]/g, '')}`}
                  className="font-bold text-emerald-800 underline"
                >
                  {advisoryCard.referral_phone}
                </a>
              </div>
            </div>
          )}

          {/* Live Transcript */}
          <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
            {transcript.length === 0 ? (
              <p className="text-xs text-slate-600">{copy.emptyTranscript}</p>
            ) : (
              transcript.map((entry) => (
                <div
                  key={entry.id}
                  className={`rounded-xl px-3 py-2 text-sm ${
                    entry.role === 'user'
                      ? 'ml-6 bg-emerald-700 text-white'
                      : 'mr-6 border border-slate-200 bg-white text-slate-900'
                  }`}
                >
                  {entry.text}
                </div>
              ))
            )}
          </div>

          {/* Typed Follow-up inside Live Call */}
          {botReady && (
            <form onSubmit={handleSendText} className="flex gap-2">
              <input
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder={copy.typePlaceholder}
                className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
              <button
                type="submit"
                disabled={!typedInput.trim()}
                aria-label={copy.send}
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-slate-900 px-3 text-white disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 p-3">
          {!isActive ? (
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800 cursor-pointer"
            >
              <PhoneCall className="h-5 w-5" aria-hidden="true" />
              <span>{copy.start}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMute}
                aria-pressed={muted}
                className={`inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-bold cursor-pointer ${
                  muted
                    ? 'border-amber-600 bg-amber-100 text-amber-950'
                    : 'border-slate-300 bg-white text-slate-900'
                }`}
              >
                {muted ? (
                  <>
                    <MicOff className="h-5 w-5" aria-hidden="true" />
                    <span>{copy.unmute}</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-5 w-5" aria-hidden="true" />
                    <span>{copy.mute}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => void endSession()}
                className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800 cursor-pointer"
              >
                <PhoneOff className="h-5 w-5" aria-hidden="true" />
                <span>{copy.end}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default VoqalizeVoiceModal;
