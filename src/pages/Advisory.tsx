import type * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CloudRain,
  Database,
  Droplets,
  Info,
  Loader2,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Square,
  Volume2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AdvisoryDetailsPanel } from '../components/AdvisoryDetailsPanel';
import { AdvisoryFeedback } from '../components/AdvisoryFeedback';
import { ShareButton } from '../components/ShareButton';
import { VoiceAssistant } from '../components/VoiceAssistant';
import { WeatherAlertBanners } from '../components/WeatherAlertBanners';
import { useApp } from '../context/AppContext';
import { useSpeech } from '../hooks/useSpeech';
import {
  listAdvisories,
  recordImpactEvent,
  saveAdvisory,
  updateAdvisoryDoneActions,
} from '../lib/db';
import type { AdvisoryResponse, ConfidenceLevel } from '../types/contract';

function confidenceStyle(level: ConfidenceLevel, hc: boolean): string {
  if (hc) {
    return 'border-2 border-black bg-yellow-300 text-black';
  }
  switch (level) {
    case 'high':
      return 'border border-emerald-300 bg-emerald-100 text-emerald-950';
    case 'medium':
      return 'border border-amber-300 bg-amber-100 text-amber-950';
    case 'low':
    default:
      return 'border border-red-300 bg-red-100 text-red-950';
  }
}

function decisionCardTone(
  value: string,
  hc: boolean,
): string {
  if (hc) return 'border-2 border-black bg-white text-black';
  if (value === 'avoid' || value === 'alert') {
    return 'border-red-300 bg-red-50 text-red-950';
  }
  if (value === 'caution' || value === 'watch' || value === 'irrigate') {
    return 'border-amber-300 bg-amber-50 text-amber-950';
  }
  return 'border-emerald-300 bg-emerald-50 text-emerald-950';
}

export function Advisory(): React.JSX.Element {
  const { t } = useTranslation();
  const {
    profile,
    language,
    a11y,
    weather,
    advisory,
    loadingData,
    dataError,
    generateAdvisory,
  } = useApp();

  const hc = a11y.highContrast;
  const { ttsSupported, speaking, speak, stopSpeaking } = useSpeech(language);

  const [generating, setGenerating] = useState(false);
  const [doneActionIds, setDoneActionIds] = useState<string[]>([]);
  const recordedIdsRef = useRef<Set<string>>(new Set());
  const persistingIdsRef = useRef<Set<string>>(new Set());
  const autoRequestedRef = useRef(false);

  const persistAndTrackAdvisory = useCallback(
    async (adv: AdvisoryResponse) => {
      if (persistingIdsRef.current.has(adv.id)) {
        return;
      }
      persistingIdsRef.current.add(adv.id);
      const shouldRecordImpact = !recordedIdsRef.current.has(adv.id);
      if (shouldRecordImpact) {
        recordedIdsRef.current.add(adv.id);
      }

      try {
        const existingList = await listAdvisories();
        const existing = existingList.find((item) => item.id === adv.id);

        if (existing) {
          setDoneActionIds(existing.doneActionIds ?? []);
        } else {
          setDoneActionIds([]);
          await saveAdvisory({
            id: adv.id,
            type: 'advisory',
            createdAt: adv.generatedAt || new Date().toISOString(),
            districtName: profile?.districtName || '',
            data: adv,
            doneActionIds: [],
          });
        }

        if (shouldRecordImpact) {
          await recordImpactEvent('advisoriesViewed');
          await recordImpactEvent('referralsShown');
        }
      } catch {
        // Local storage persistence failure should not block rendering
      } finally {
        persistingIdsRef.current.delete(adv.id);
      }
    },
    [profile?.districtName],
  );

  // Auto-generate once if user opens /advisory without an advisory loaded
  useEffect(() => {
    if (!advisory && profile && !autoRequestedRef.current && !loadingData) {
      autoRequestedRef.current = true;
      setGenerating(true);
      void generateAdvisory().finally(() => setGenerating(false));
    }
  }, [advisory, generateAdvisory, loadingData, profile]);

  // Auto-save & record impact whenever advisory changes
  useEffect(() => {
    if (advisory) {
      void persistAndTrackAdvisory(advisory);
    }
  }, [advisory, persistAndTrackAdvisory]);

  const handleRefreshAdvisory = async () => {
    setGenerating(true);
    try {
      const next = await generateAdvisory();
      if (next) {
        await persistAndTrackAdvisory(next);
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleAction = async (actionId: string) => {
    if (!advisory) return;

    const alreadyDone = doneActionIds.includes(actionId);
    const nextDoneIds = alreadyDone
      ? doneActionIds.filter((id) => id !== actionId)
      : [...doneActionIds, actionId];

    setDoneActionIds(nextDoneIds);

    try {
      await updateAdvisoryDoneActions(advisory.id, nextDoneIds);
      if (!alreadyDone) {
        await recordImpactEvent('actionsMarkedDone');
      }
    } catch {
      // Ignore storage error
    }
  };

  const shareSummaryText = useMemo(() => {
    if (!advisory) return '';
    const sourceLine = advisory.sources
      .map((s) => `${s.name} (${s.date})`)
      .join('; ');
    return [
      advisory.headline,
      advisory.spokenSummary,
      `${t('advisory.irrigation_label')}: ${t(`advisory.decision_${advisory.decisions.irrigation}`)}`,
      `${t('advisory.spray_label')}: ${t(`advisory.decision_${advisory.decisions.sprayWindow}`)}`,
      `${t('common.confidence')}: ${t(`common.confidence_${advisory.uncertainty.confidence}`)}`,
      sourceLine ? `${t('common.source')}: ${sourceLine}` : '',
      advisory.expertConfirmNote || t('common.confirm_officer'),
      `${advisory.referral.name}: ${advisory.referral.phone}`,
    ]
      .filter(Boolean)
      .join('\n');
  }, [advisory, t]);

  const cardClass = hc
    ? 'km-card rounded-2xl border-2 border-black bg-white p-4 text-black'
    : 'km-card rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs';

  if (!profile) {
    return (
      <section className={cardClass}>
        <h1 className="text-xl font-extrabold">{t('advisory.title')}</h1>
        <p className="mt-2 text-sm text-slate-700">{t('home.setup_prompt')}</p>
        <Link
          to="/onboarding"
          className="touch-target km-btn-primary mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white"
        >
          <span>{t('onboarding.title')}</span>
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header + Generate / Refresh */}
      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-xl font-extrabold">{t('advisory.title')}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <Sprout className="h-4 w-4 text-emerald-700" aria-hidden={true} />
                {t(`crops.${profile.crop}`)}
              </span>
              {advisory && (
                <span>
                  • {advisory.stage.name} ({advisory.stage.daysAfterSowing}d)
                </span>
              )}
              <span>• {profile.districtName}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleRefreshAdvisory()}
            disabled={generating || loadingData}
            className="touch-target km-btn-primary inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-60"
          >
            {generating || loadingData ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden={true} />
            )}
            <span>
              {generating || loadingData
                ? t('advisory.regenerating')
                : t('advisory.generate')}
            </span>
          </button>
        </div>

        {dataError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-950"
          >
            {dataError}
          </div>
        )}
      </section>

      {!advisory ? (
        <section className={cardClass}>
          <div className="flex items-center gap-3 text-sm font-semibold text-slate-700">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-700" aria-hidden={true} />
            <span>{t('advisory.regenerating')}</span>
          </div>
        </section>
      ) : (
        <>
          {/* Fallback Notice if deterministic rewrite fallback used */}
          {advisory.usedFallback && (
            <div
              role="status"
              className={
                hc
                  ? 'flex items-start gap-2 rounded-2xl border-2 border-black bg-white p-3 text-sm font-bold text-black'
                  : 'flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-950'
              }
            >
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden={true} />
              <span>{t('advisory.fallback_notice')}</span>
            </div>
          )}

          {/* Weather alert banners — heavy rain / heat */}
          {weather && <WeatherAlertBanners weather={weather} highContrast={hc} />}

          {/* Spoken Summary + Listen Button + Share Button */}
          <section className={cardClass}>
            <h2 className="text-lg font-extrabold leading-snug text-emerald-950">
              {advisory.headline}
            </h2>
            <p className="mt-2 text-base leading-relaxed text-slate-800">
              {advisory.spokenSummary}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {ttsSupported && (
                <button
                  type="button"
                  onClick={() =>
                    speaking
                      ? stopSpeaking()
                      : speak(`${advisory.headline}. ${advisory.spokenSummary}`)
                  }
                  className={
                    hc
                      ? 'touch-target inline-flex items-center gap-2 rounded-xl border-2 border-black bg-yellow-300 px-4 py-3 text-sm font-extrabold text-black cursor-pointer'
                      : 'touch-target inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-900 cursor-pointer'
                  }
                >
                  {speaking ? (
                    <Square className="h-4 w-4" aria-hidden={true} />
                  ) : (
                    <Volume2 className="h-5 w-5" aria-hidden={true} />
                  )}
                  <span>
                    {speaking ? t('common.stop_listening') : t('common.listen')}
                  </span>
                </button>
              )}

              <ShareButton title={advisory.headline} summaryText={shareSummaryText} />
            </div>
          </section>

          {/* 4 Decision Cards */}
          <section className={cardClass} aria-labelledby="decisions-heading">
            <h2 id="decisions-heading" className="text-lg font-extrabold">
              {t('advisory.decisions_title')}
            </h2>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div
                className={`rounded-xl border p-3.5 ${decisionCardTone(
                  advisory.decisions.irrigation,
                  hc,
                )}`}
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide opacity-80">
                  <Droplets className="h-4 w-4" aria-hidden={true} />
                  <span>{t('advisory.irrigation_label')}</span>
                </div>
                <div className="mt-1 text-lg font-extrabold">
                  {t(`advisory.decision_${advisory.decisions.irrigation}`)}
                </div>
              </div>

              <div
                className={`rounded-xl border p-3.5 ${decisionCardTone(
                  advisory.decisions.sprayWindow,
                  hc,
                )}`}
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide opacity-80">
                  <Sprout className="h-4 w-4" aria-hidden={true} />
                  <span>{t('advisory.spray_label')}</span>
                </div>
                <div className="mt-1 text-lg font-extrabold">
                  {t(`advisory.decision_${advisory.decisions.sprayWindow}`)}
                </div>
              </div>

              <div
                className={`rounded-xl border p-3.5 ${decisionCardTone(
                  'timing',
                  hc,
                )}`}
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide opacity-80">
                  <CalendarClock className="h-4 w-4" aria-hidden={true} />
                  <span>{t('advisory.timing_label')}</span>
                </div>
                <div className="mt-1 text-sm font-bold leading-snug">
                  {advisory.decisions.timingNote}
                </div>
              </div>

              <div
                className={`rounded-xl border p-3.5 ${decisionCardTone(
                  advisory.decisions.heavyRainAlert,
                  hc,
                )}`}
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide opacity-80">
                  <CloudRain className="h-4 w-4" aria-hidden={true} />
                  <span>{t('advisory.rain_label')}</span>
                </div>
                <div className="mt-1 text-lg font-extrabold">
                  {t(`advisory.decision_${advisory.decisions.heavyRainAlert}`)}
                </div>
              </div>
            </div>
          </section>

          {/* Recommended Actions — Today/Week toggle + expandable evidence drawer */}
          <AdvisoryDetailsPanel
            advisory={advisory}
            doneActionIds={doneActionIds}
            onToggleAction={handleToggleAction}
            highContrast={hc}
          />

          {/* Reasons List */}
          <section className={cardClass} aria-labelledby="reasons-heading">
            <h2 id="reasons-heading" className="text-lg font-extrabold">
              {t('advisory.reasons_title')}
            </h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm text-slate-800">
              {advisory.reasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          </section>

          {/* Uncertainty Badge & Label */}
          <section className={cardClass} aria-labelledby="uncertainty-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className="h-5 w-5 text-amber-600"
                  aria-hidden={true}
                />
                <h2 id="uncertainty-heading" className="text-lg font-extrabold">
                  {t('advisory.uncertainty_title')}
                </h2>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold ${confidenceStyle(
                  advisory.uncertainty.confidence,
                  hc,
                )}`}
              >
                {t('common.confidence')}:{' '}
                {t(`common.confidence_${advisory.uncertainty.confidence}`)}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-700">{advisory.uncertainty.label}</p>
          </section>

          {/* Data Sources & Validation Card */}
          <section className={cardClass} aria-labelledby="sources-heading">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-emerald-700" aria-hidden={true} />
              <h2 id="sources-heading" className="text-lg font-extrabold">
                {t('advisory.sources_title')}
              </h2>
            </div>

            <div className="mt-3 space-y-2.5">
              {advisory.sources.map((src, idx) => (
                <div
                  key={`${src.name}-${idx}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 font-bold text-slate-900">
                    <span>{src.name}</span>
                    <span className="text-xs font-semibold text-slate-600">
                      {t('common.date')}: {src.date}
                    </span>
                  </div>
                  {src.note && (
                    <p className="mt-1 text-xs text-slate-700">{src.note}</p>
                  )}
                  {src.validatedBy && (
                    <p className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-950">
                      {t('advisory.validated_by')}: {src.validatedBy}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Confirm with Local Agriculture Officer Banner + KVK / KCC 1800-180-1551 */}
          <section
            className={
              hc
                ? 'km-card rounded-2xl border-2 border-black bg-yellow-300 p-4 text-black'
                : 'km-card rounded-2xl border-2 border-emerald-700 bg-emerald-50 p-4 text-emerald-950'
            }
          >
            <div className="flex items-start gap-3">
              <ShieldAlert
                className="mt-0.5 h-6 w-6 shrink-0"
                aria-hidden={true}
              />
              <div className="space-y-2">
                <p className="text-sm font-extrabold">
                  {advisory.expertConfirmNote || t('common.confirm_officer')}
                </p>
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden={true} />
                  <span>
                    {advisory.referral.name} — {advisory.referral.note}
                  </span>
                </div>
                <a
                  href={`tel:${advisory.referral.phone.replace(/[^0-9+]/g, '')}`}
                  className="touch-target km-btn-primary inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-extrabold text-white hover:bg-emerald-900"
                >
                  <Phone className="h-4 w-4" aria-hidden={true} />
                  <span>
                    {t('common.kisan_call_centre')} ({t('common.call_now')})
                  </span>
                </a>
              </div>
            </div>
          </section>

          {/* Advisory Feedback */}
          <AdvisoryFeedback advisoryId={advisory.id} />

          {/* Voice Assistant */}
          <VoiceAssistant />
        </>
      )}
    </div>
  );
}

export default Advisory;
