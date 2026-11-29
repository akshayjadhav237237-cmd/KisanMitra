import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Info,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  Send,
  ShieldCheck,
  Square,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useSpeech } from '../hooks/useSpeech';
import { fetchAsk } from '../lib/api';
import { recordImpactEvent } from '../lib/db';
import type {
  AskRequest,
  AskResponse,
  ConfidenceLevel,
  LanguageCode,
} from '../types/contract';

export interface VoiceAssistantProps {
  compact?: boolean;
}

const EXTRA_COPY: Record<
  LanguageCode,
  {
    noSpeech: string;
    noMicDevice: string;
    fallbackUsed: string;
    sourcesTitle: string;
    samplePromptLabel: string;
    askContextPrefix: string;
  }
> = {
  en: {
    noSpeech: 'No speech was detected. Please tap the mic again or type your question below.',
    noMicDevice: 'No working microphone was detected. You can type your question below.',
    fallbackUsed: 'Answered using local weather, soil, and crop context (AI text service unavailable).',
    sourcesTitle: 'Data Sources & Dates',
    samplePromptLabel: 'Quick questions:',
    askContextPrefix: 'Crop context:',
  },
  hi: {
    noSpeech: 'कोई आवाज़ सुनाई नहीं दी। कृपया फिर से माइक दबाएँ या नीचे सवाल लिखें।',
    noMicDevice: 'माइक्रोफ़ोन उपलब्ध नहीं मिला। कृपया नीचे अपना सवाल लिखें।',
    fallbackUsed: 'स्थानीय मौसम, मिट्टी और फसल डेटा के आधार पर उत्तर दिया गया है (AI सेवा अभी उपलब्ध नहीं है)।',
    sourcesTitle: 'डेटा स्रोत व तारीख',
    samplePromptLabel: 'त्वरित सवाल:',
    askContextPrefix: 'फसल संदर्भ:',
  },
  mr: {
    noSpeech: 'आवाज ऐकू आला नाही. कृपया पुन्हा माइक दाबा किंवा खाली प्रश्न लिहा.',
    noMicDevice: 'मायक्रोफोन आढळला नाही. कृपया तुमचा प्रश्न खाली लिहा.',
    fallbackUsed: 'स्थानिक हवामान, माती आणि पीक माहितीच्या आधारे उत्तर दिले आहे (AI सेवा सध्या उपलब्ध नाही).',
    sourcesTitle: 'माहितीचे स्रोत व दिनांक',
    samplePromptLabel: 'झटपट प्रश्न:',
    askContextPrefix: 'पीक संदर्भ:',
  },
};

function getConfidenceBadgeClasses(
  confidence: ConfidenceLevel,
  highContrast: boolean
): string {
  if (highContrast) {
    return 'border-2 border-slate-950 bg-white text-slate-950';
  }
  switch (confidence) {
    case 'high':
      return 'border border-emerald-300 bg-emerald-100 text-emerald-950';
    case 'medium':
      return 'border border-amber-300 bg-amber-100 text-amber-950';
    case 'low':
    default:
      return 'border border-rose-300 bg-rose-100 text-rose-950';
  }
}

export function VoiceAssistant({ compact = false }: VoiceAssistantProps): ReactElement {
  const { t } = useTranslation();
  const { profile, language, weather, soil, demoMode, demoProfileId, a11y, isOnline } = useApp();

  const lang: LanguageCode = language === 'hi' || language === 'mr' ? language : 'en';
  const extraCopy = EXTRA_COPY[lang];
  const headingId = useId();
  const inputId = useId();

  const {
    sttSupported,
    ttsSupported,
    listening,
    speaking,
    transcript,
    sttError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    resetTranscript,
  } = useSpeech(lang);

  const [inputText, setInputText] = useState('');
  const [submittedQuestion, setSubmittedQuestion] = useState('');
  const [response, setResponse] = useState<AskResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const prevListeningRef = useRef(false);
  const lastAutoSubmittedRef = useRef('');
  const activeRequestIdRef = useRef(0);

  const activeCrop = profile?.crop ?? 'cotton';

  const submitQuestion = useCallback(
    async (rawQuestion: string) => {
      const trimmed = rawQuestion.trim();
      if (!trimmed) return;

      const requestId = activeRequestIdRef.current + 1;
      activeRequestIdRef.current = requestId;

      stopSpeaking();
      setInputText(trimmed);
      setSubmittedQuestion(trimmed);
      setSubmitError(null);
      setLoading(true);

      const req: AskRequest = {
        question: trimmed,
        crop: activeCrop,
        sowingDate: profile?.sowingDate,
        weather: weather ?? null,
        soil: soil ?? null,
        language: lang,
        districtName: profile?.districtName,
      };

      try {
        const res = await fetchAsk(req, demoMode, demoProfileId);
        if (activeRequestIdRef.current !== requestId) return;

        setResponse(res);

        // Sequential impact recording avoids IndexedDB read-modify-write race conditions.
        try {
          await recordImpactEvent('voiceQueries');
          await recordImpactEvent('referralsShown');
        } catch {
          // Non-fatal: do not interrupt farmer guidance if local stats write fails.
        }

        if (ttsSupported && res.answer) {
          speak(res.answer);
        }
      } catch {
        if (activeRequestIdRef.current !== requestId) return;
        setSubmitError(isOnline ? t('errors.generic') : t('errors.network_error'));
      } finally {
        if (activeRequestIdRef.current === requestId) {
          setLoading(false);
        }
      }
    },
    [
      activeCrop,
      demoMode,
      demoProfileId,
      isOnline,
      lang,
      profile?.districtName,
      profile?.sowingDate,
      soil,
      speak,
      stopSpeaking,
      t,
      ttsSupported,
      weather,
    ]
  );

  // Auto-submit once speech dictation ends with a captured transcript.
  useEffect(() => {
    const wasListening = prevListeningRef.current;
    prevListeningRef.current = listening;

    if (wasListening && !listening) {
      const spoken = transcript.trim();
      if (spoken && spoken !== lastAutoSubmittedRef.current) {
        lastAutoSubmittedRef.current = spoken;
        void submitQuestion(spoken);
      }
    }
  }, [listening, submitQuestion, transcript]);

  const handleMicToggle = (): void => {
    if (!sttSupported || loading) return;

    if (listening) {
      stopListening();
      return;
    }

    lastAutoSubmittedRef.current = '';
    setSubmitError(null);
    resetTranscript();
    startListening();
  };

  const handleFormSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (loading) return;
    const textToAsk = (listening && transcript ? transcript : inputText).trim();
    if (!textToAsk) return;
    if (listening) {
      lastAutoSubmittedRef.current = textToAsk;
      stopListening();
    }
    void submitQuestion(textToAsk);
  };

  const handleSampleChip = (sampleText: string): void => {
    if (loading) return;
    if (listening) {
      lastAutoSubmittedRef.current = sampleText;
      stopListening();
    }
    void submitQuestion(sampleText);
  };

  const handleSpeakToggle = (): void => {
    if (!response?.answer || !ttsSupported) return;
    if (speaking) {
      stopSpeaking();
    } else {
      speak(response.answer);
    }
  };

  const getSttErrorMessage = (code: string | null): string | null => {
    if (!code) return null;
    switch (code) {
      case 'mic_denied':
        return t('errors.mic_denied');
      case 'network_error':
        return t('errors.network_error');
      case 'unsupported':
        return t('voice.unsupported_notice');
      case 'no_speech':
        return extraCopy.noSpeech;
      case 'audio_capture':
        return extraCopy.noMicDevice;
      default:
        return t('errors.generic');
    }
  };

  const sttErrorMessage = getSttErrorMessage(sttError);
  const displayedInputValue = listening ? transcript || inputText : inputText;

  const containerClasses = a11y.highContrast
    ? 'border-2 border-slate-950 bg-white text-slate-950'
    : 'border border-slate-200 bg-white text-slate-900 shadow-sm';

  const sampleQuestions = [t('voice.sample_q1'), t('voice.sample_q2')];
  const telHref = `tel:${(response?.referral.phone || '1800-180-1551').replace(/[^+\d]/g, '')}`;

  return (
    <section
      aria-labelledby={headingId}
      className={`rounded-2xl ${compact ? 'p-4' : 'p-4 sm:p-5'} ${containerClasses}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              a11y.highContrast
                ? 'border-2 border-slate-950 bg-white text-slate-950'
                : 'bg-emerald-100 text-emerald-800'
            }`}
            aria-hidden="true"
          >
            <MessageSquare className="h-5 w-5" />
          </span>
          <div>
            <h2
              id={headingId}
              className={`${compact ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'} font-bold text-slate-900`}
            >
              {t('voice.title')}
            </h2>
            <p className="text-xs text-slate-600">
              {extraCopy.askContextPrefix} {t(`crops.${activeCrop}`)}
              {profile?.districtName ? ` • ${profile.districtName}` : ''}
            </p>
          </div>
        </div>

        {response?.isDemo && (
          <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-950">
            {t('common.demo_badge')}
          </span>
        )}
      </div>

      {/* Primary Mic Control + Unsupported Notice */}
      <div className="mt-3.5 space-y-2.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={handleMicToggle}
            disabled={!sttSupported || loading}
            aria-pressed={listening}
            aria-disabled={!sttSupported}
            className={`relative flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3 text-base font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 sm:w-auto sm:min-w-[240px] ${
              !sttSupported
                ? 'cursor-not-allowed border border-slate-300 bg-slate-100 text-slate-500'
                : listening
                  ? 'animate-pulse bg-red-700 text-white ring-4 ring-red-200 hover:bg-red-800 focus:ring-red-600'
                  : 'bg-emerald-700 text-white hover:bg-emerald-800 focus:ring-emerald-600'
            } disabled:opacity-70`}
          >
            {listening ? (
              <>
                <span
                  className="inline-flex h-3 w-3 shrink-0 rounded-full bg-white animate-ping"
                  aria-hidden="true"
                />
                <MicOff className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {t('voice.listening')} ({t('common.stop_listening')})
                </span>
              </>
            ) : (
              <>
                <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t('voice.mic_tap')}</span>
              </>
            )}
          </button>

          {listening && (
            <div
              role="status"
              aria-live="polite"
              className="flex-1 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-900"
            >
              {transcript ? transcript : t('voice.listening')}
            </div>
          )}
        </div>

        {!sttSupported && (
          <div
            role="note"
            className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
            <span>{t('voice.unsupported_notice')}</span>
          </div>
        )}

        {sttErrorMessage && sttError !== 'unsupported' && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
            <span>{sttErrorMessage}</span>
          </div>
        )}
      </div>

      {/* Quick Question Chips */}
      <div className="mt-3">
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
          {extraCopy.samplePromptLabel}
        </p>
        <div className="flex flex-wrap gap-2">
          {sampleQuestions.map((sampleQ, idx) => (
            <button
              key={idx}
              type="button"
              disabled={loading}
              onClick={() => handleSampleChip(sampleQ)}
              className={`min-h-[48px] rounded-xl border px-3.5 py-2 text-left text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 ${
                a11y.highContrast
                  ? 'border-2 border-slate-950 bg-white text-slate-950 hover:bg-slate-100'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-950 hover:border-emerald-400 hover:bg-emerald-100'
              }`}
            >
              {sampleQ}
            </button>
          ))}
        </div>
      </div>

      {/* Text Input + Send Fallback (always visible) */}
      <form onSubmit={handleFormSubmit} className="mt-3.5 flex flex-col gap-2 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">
          {t('voice.ask_placeholder')}
        </label>
        <input
          id={inputId}
          type="text"
          value={displayedInputValue}
          onChange={(e) => setInputText(e.target.value)}
          readOnly={listening}
          maxLength={500}
          placeholder={t('voice.ask_placeholder')}
          className={`min-h-[48px] flex-1 rounded-xl border px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
            a11y.highContrast
              ? 'border-2 border-slate-950 bg-white'
              : 'border-slate-300 bg-white focus:border-emerald-700'
          }`}
        />
        <button
          type="submit"
          disabled={loading || !displayedInputValue.trim()}
          className="flex min-h-[48px] min-w-[100px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-base font-semibold text-white transition-colors hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
              <span>{t('voice.thinking')}</span>
            </>
          ) : (
            <>
              <Send className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t('voice.send_btn')}</span>
            </>
          )}
        </button>
      </form>

      {submitError && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm font-medium text-rose-950"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Answer & Responsible Design Attribution Card */}
      {response && (
        <div
          aria-live="polite"
          className={`mt-4 space-y-3 rounded-xl p-3.5 sm:p-4 ${
            a11y.highContrast
              ? 'border-2 border-slate-950 bg-slate-50'
              : 'border border-emerald-200 bg-emerald-50/50'
          }`}
        >
          {submittedQuestion && (
            <div className="rounded-lg bg-white px-3 py-2 text-sm text-slate-700 border border-slate-200">
              <span className="font-semibold text-slate-900">{t('voice.transcript_label')}: </span>
              <span>{submittedQuestion}</span>
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold uppercase tracking-wide text-emerald-950">
                {t('voice.answer_label')}
              </h3>

              {ttsSupported && (
                <button
                  type="button"
                  onClick={handleSpeakToggle}
                  className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-1 ${
                    speaking
                      ? 'border-amber-700 bg-amber-700 text-white hover:bg-amber-800'
                      : 'border-emerald-700 bg-white text-emerald-900 hover:bg-emerald-100'
                  }`}
                >
                  {speaking ? (
                    <>
                      <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t('voice.stop_reading')}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t('voice.read_aloud')}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <p className="mt-2 text-base leading-relaxed text-slate-950">{response.answer}</p>

            {response.usedFallback && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-700">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
                <span>{extraCopy.fallbackUsed}</span>
              </p>
            )}
          </div>

          {/* Uncertainty & Sources */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${getConfidenceBadgeClasses(
                  response.uncertainty.confidence,
                  a11y.highContrast
                )}`}
              >
                {t('common.confidence')}: {t(`common.confidence_${response.uncertainty.confidence}`)}
              </span>
              <span className="text-xs text-slate-700">{response.uncertainty.label}</span>
            </div>

            <div className="border-t border-slate-100 pt-2">
              <p className="text-xs font-semibold text-slate-700">{extraCopy.sourcesTitle}</p>
              <ul className="mt-1 space-y-1 text-xs text-slate-700">
                {response.sources.map((src, index) => (
                  <li key={`${src.name}-${index}`} className="leading-snug">
                    <span className="font-semibold text-slate-900">{src.name}</span>
                    <span> ({t('common.date')}: {src.date})</span>
                    {src.note ? <span> — {src.note}</span> : null}
                    {src.validatedBy ? (
                      <span className="block text-[11px] text-slate-600">{src.validatedBy}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Expert Confirmation & KVK / Kisan Call Centre Referral */}
          <div
            className={`rounded-xl p-3 ${
              a11y.highContrast
                ? 'border-2 border-slate-950 bg-white'
                : 'border border-amber-300 bg-amber-50'
            }`}
          >
            <div className="flex items-start gap-2">
              <ShieldCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-900"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-sm font-semibold text-slate-900">
                  {response.expertConfirmNote || t('common.confirm_officer')}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-800">
                    <p className="font-bold">{response.referral.name || t('common.kvk_referral')}</p>
                    <p>{response.referral.note}</p>
                  </div>
                  <a
                    href={telHref}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-1"
                  >
                    <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t('common.call_now')}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default VoiceAssistant;
