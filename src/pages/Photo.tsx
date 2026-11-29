import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Info,
  Loader2,
  Minimize2,
  Phone,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  Sprout,
  Square,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { findNearestDistrict, getDistrictById } from '../data/locations';
import { fetchTriage } from '../lib/api';
import { recordImpactEvent, saveTriage } from '../lib/db';
import {
  compressCropImage,
  type CompressedCropImage,
} from '../lib/imageCompress';
import ShareButton from '../components/ShareButton';
import { useSpeech } from '../hooks/useSpeech';
import type {
  ConfidenceLevel,
  CropId,
  TriageResponse,
} from '../types/contract';

const SUPPORTED_CROPS: CropId[] = [
  'cotton',
  'soybean',
  'wheat',
  'maize',
  'bajra',
  'onion',
  'jowar',
  'gram',
];

// Minimal valid 1x1 JPEG base64 used solely when running Demo Mode without a local file.
const DEMO_PLACEHOLDER_JPEG_BASE64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

function formatKilobytes(bytes: number): string {
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb} KB`;
}

function getConfidenceBarColor(confidence: number): string {
  if (confidence >= 0.7) return 'bg-emerald-600';
  if (confidence >= 0.45) return 'bg-amber-500';
  return 'bg-slate-500';
}

function getUncertaintyBadgeClasses(level: ConfidenceLevel): string {
  switch (level) {
    case 'high':
      return 'bg-emerald-100 text-emerald-950 border-emerald-400';
    case 'medium':
      return 'bg-amber-100 text-amber-950 border-amber-400';
    case 'low':
      return 'bg-slate-200 text-slate-900 border-slate-400';
  }
}

export function Photo() {
  const { t } = useTranslation();
  const { profile, language, isOnline, demoMode, demoProfileId } = useApp();
  const { speaking, ttsSupported, speak, stopSpeaking } = useSpeech(language);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const [selectedCrop, setSelectedCrop] = useState<CropId>(
    profile?.crop ?? 'cotton'
  );
  const [cropManuallyChanged, setCropManuallyChanged] = useState(false);

  const [notes, setNotes] = useState('');
  const [compressed, setCompressed] = useState<CompressedCropImage | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<TriageResponse | null>(null);
  const [savedOffline, setSavedOffline] = useState(false);

  // Sync default crop from farmer profile unless manually overridden on this screen.
  useEffect(() => {
    if (!cropManuallyChanged && profile?.crop) {
      setSelectedCrop(profile.crop);
    }
  }, [profile?.crop, cropManuallyChanged]);

  const kvkInfo = useMemo(() => {
    if (!profile) {
      return getDistrictById('dhule');
    }
    if (profile.locationSource === 'geolocation') {
      return findNearestDistrict(profile.lat, profile.lon);
    }
    return getDistrictById(profile.districtId);
  }, [profile]);

  const localKvkLabel = useMemo(() => {
    if (profile?.districtName && !kvkInfo.kvkName.includes(profile.districtName)) {
      return `${kvkInfo.kvkName} (${profile.districtName})`;
    }
    return kvkInfo.kvkName;
  }, [kvkInfo.kvkName, profile?.districtName]);

  const savingsPct = useMemo(() => {
    if (!compressed || compressed.originalBytes <= 0) return 0;
    const rawPct = Math.round(
      ((compressed.originalBytes - compressed.compressedBytes) /
        compressed.originalBytes) *
        100
    );
    return Math.max(0, rawPct);
  }, [compressed]);

  const previewUrl = useMemo(() => {
    if (!compressed) return null;
    return `data:${compressed.mimeType};base64,${compressed.base64}`;
  }, [compressed]);

  const handleFileSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input value so re-selecting the same photo still triggers onChange.
    event.target.value = '';
    if (!file) return;

    stopSpeaking();
    setErrorMsg(null);
    setResult(null);
    setSavedOffline(false);
    setCompressing(true);

    try {
      const processed = await compressCropImage(file);
      setCompressed(processed);
    } catch {
      setCompressed(null);
      setErrorMsg(t('errors.invalid_image'));
    } finally {
      setCompressing(false);
    }
  };

  const handleClearPhoto = () => {
    stopSpeaking();
    setCompressed(null);
    setResult(null);
    setErrorMsg(null);
    setSavedOffline(false);
  };

  const handleAnalyze = async () => {
    if (analyzing || compressing) return;
    if (!compressed && !demoMode) return;

    stopSpeaking();
    setAnalyzing(true);
    setErrorMsg(null);
    setSavedOffline(false);

    try {
      const triageResult = await fetchTriage(
        {
          imageBase64: compressed?.base64 ?? DEMO_PLACEHOLDER_JPEG_BASE64,
          mimeType: compressed?.mimeType ?? 'image/jpeg',
          crop: selectedCrop,
          language,
          notes: notes.trim() || undefined,
        },
        demoMode,
        demoProfileId
      );

      setResult(triageResult);

      try {
        await saveTriage({
          id: triageResult.id,
          type: 'triage',
          createdAt: triageResult.generatedAt || new Date().toISOString(),
          thumbnailDataUrl: compressed?.thumbnailDataUrl,
          data: triageResult,
        });
        setSavedOffline(true);
      } catch {
        // Offline storage failure should not block showing the triage output.
      }

      try {
        await recordImpactEvent('photoTriages');
        await recordImpactEvent('referralsShown');
      } catch {
        // Local impact counter failure is non-fatal.
      }

      setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 100);
    } catch {
      setErrorMsg(
        !isOnline && !demoMode
          ? t('errors.network_error')
          : t('errors.generic')
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const spokenSummaryText = useMemo(() => {
    if (!result) return '';
    const cropLabel = t(`crops.${result.crop}`);
    const issuesText = result.possible_issues
      .map(
        (issue) =>
          `${issue.name} (${Math.round(issue.confidence * 100)}%). ${issue.visible_symptoms}`
      )
      .join(' ');
    const stepsText = result.general_care_steps.join(' ');
    return [
      result.preliminaryBanner || t('photo.preliminary_banner'),
      `${cropLabel}.`,
      issuesText,
      stepsText,
      `${localKvkLabel}. ${result.expert_contact_hint}`,
    ]
      .filter(Boolean)
      .join(' ');
  }, [result, localKvkLabel, t]);

  const handleToggleReadAloud = () => {
    if (!result || !ttsSupported) return;
    if (speaking) {
      stopSpeaking();
      return;
    }
    speak(spokenSummaryText);
  };

  const shareSummaryText = useMemo(() => {
    if (!result) return '';
    const cropLabel = t(`crops.${result.crop}`);
    const issueLines = result.possible_issues
      .map(
        (issue, idx) =>
          `${idx + 1}. ${issue.name} (${Math.round(issue.confidence * 100)}%) — ${issue.visible_symptoms}`
      )
      .join('\n');
    const stepLines = result.general_care_steps
      .map((step, idx) => `${idx + 1}. ${step}`)
      .join('\n');

    return [
      `[${result.preliminaryBanner || t('photo.preliminary_banner')}]`,
      `${t('common.app_name')} — ${cropLabel}`,
      '',
      `${t('photo.possible_issues')}:`,
      issueLines,
      '',
      `${t('photo.care_steps')}:`,
      stepLines,
      '',
      `${t('photo.expert_referral_title')}: ${localKvkLabel}`,
      `${t('common.kisan_call_centre')}`,
    ].join('\n');
  }, [result, localKvkLabel, t]);

  const uncertaintyLevel: ConfidenceLevel = result?.uncertainty?.confidence ?? 'low';

  return (
    <div className="space-y-4 pb-6">
      {/* Top prominent high-contrast preliminary disclaimer banner */}
      <div
        role="alert"
        className="flex items-start gap-3 rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 text-amber-950 shadow-sm"
      >
        <ShieldAlert
          className="mt-0.5 h-6 w-6 shrink-0 text-amber-800"
          aria-hidden="true"
        />
        <p className="text-sm font-bold leading-snug sm:text-base">
          {t('photo.preliminary_banner')}
        </p>
      </div>

      {/* Main Photo Capture & Upload Card */}
      <section className="km-card space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <ScanSearch className="h-6 w-6 text-emerald-700" aria-hidden="true" />
            <span>{t('photo.title')}</span>
          </h1>
          {demoMode && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-300 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-900">
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              {t('common.demo_badge')}
            </span>
          )}
        </div>

        {/* Crop Selection */}
        <div className="space-y-1.5">
          <label
            htmlFor="photo-crop-select"
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-800"
          >
            <Sprout className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <span>{t('onboarding.step_crop')}</span>
          </label>
          <select
            id="photo-crop-select"
            value={selectedCrop}
            onChange={(e) => {
              setSelectedCrop(e.target.value as CropId);
              setCropManuallyChanged(true);
            }}
            className="touch-target w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
          >
            {SUPPORTED_CROPS.map((cropId) => (
              <option key={cropId} value={cropId}>
                {t(`crops.${cropId}`)}
              </option>
            ))}
          </select>
        </div>

        {/* Hidden file inputs for Camera & Gallery */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileSelection}
          className="sr-only"
          aria-label={t('photo.take_photo')}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelection}
          className="sr-only"
          aria-label={t('photo.upload_photo')}
        />

        {/* Large >=48px Camera & Gallery buttons */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={compressing || analyzing}
            className="touch-target-lg flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-emerald-700 bg-emerald-700 px-4 py-3 text-base font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
          >
            <Camera className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t('photo.take_photo')}</span>
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            disabled={compressing || analyzing}
            className="touch-target-lg flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-slate-700 bg-white px-4 py-3 text-base font-semibold text-slate-900 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <ImagePlus className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{t('photo.upload_photo')}</span>
          </button>
        </div>

        {/* Compressing Spinner */}
        {compressing && (
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium text-slate-800">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-700" aria-hidden="true" />
            <span>{t('common.loading')}</span>
          </div>
        )}

        {/* Selected Image Preview + Compression Bandwidth Savings */}
        {compressed && previewUrl && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-white">
              <img
                src={previewUrl}
                alt={t('photo.title')}
                className="mx-auto max-h-64 w-full object-contain"
              />
              <button
                type="button"
                onClick={handleClearPhoto}
                className="touch-target absolute right-2 top-2 inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-900 shadow-sm hover:bg-slate-100"
                aria-label={t('common.cancel')}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>{t('common.cancel')}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-950">
              <div className="flex items-center gap-2 font-medium">
                <Minimize2
                  className="h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span>{t('photo.compressed_info')}</span>
              </div>
              <span className="font-bold tabular-nums">
                {formatKilobytes(compressed.originalBytes)} &rarr;{' '}
                {formatKilobytes(compressed.compressedBytes)}
                {savingsPct > 0 ? ` (-${savingsPct}%)` : ''}
              </span>
            </div>
          </div>
        )}

        {/* Demo Mode Sample Hint when no photo uploaded yet */}
        {!compressed && demoMode && (
          <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-950">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">{t('demo.active_banner')}</p>
              <p className="mt-0.5 text-xs text-indigo-900">
                {t('demo.sample_notice')}
              </p>
            </div>
          </div>
        )}

        {/* Offline Banner */}
        {!isOnline && !demoMode && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden="true" />
            <p className="font-medium">{t('errors.network_error')}</p>
          </div>
        )}

        {/* Optional Short Symptom Notes */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="photo-symptom-notes"
              className="text-sm font-semibold text-slate-800"
            >
              {t('photo.symptoms_label')}
            </label>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              {t('common.optional')}
            </span>
          </div>
          <textarea
            id="photo-symptom-notes"
            rows={2}
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('photo.notes_placeholder')}
            className="touch-target w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-emerald-700 focus:outline-none"
          />
        </div>

        {/* Error Display */}
        {errorMsg && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-950"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
            {(compressed || demoMode) && (
              <button
                type="button"
                onClick={handleAnalyze}
                className="touch-target inline-flex items-center gap-1.5 rounded-lg border border-red-400 bg-white px-3 py-2 text-xs font-semibold text-red-900 hover:bg-red-100"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{t('common.retry')}</span>
              </button>
            )}
          </div>
        )}

        {/* Primary Analyze Crop Photo Button */}
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={analyzing || compressing || (!compressed && !demoMode)}
          className="km-btn-primary touch-target-lg flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-800 px-5 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {analyzing ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
              <span>{t('photo.analyzing')}</span>
            </>
          ) : (
            <>
              <ScanSearch className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t('photo.analyze_btn')}</span>
            </>
          )}
        </button>
      </section>

      {/* Results View */}
      {result && (
        <div ref={resultsRef} className="space-y-4">
          {result.needsRetake ? (
            /* Retake flow — blurry / non-plant image */
            <section className="km-card space-y-4 rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 shadow-sm sm:p-5">
              <div className="flex items-start gap-3">
                <RotateCcw className="mt-0.5 h-6 w-6 shrink-0 text-amber-800" aria-hidden="true" />
                <div className="space-y-2">
                  <h2 className="text-lg font-bold text-amber-950">
                    {t('photo.retake_title')}
                  </h2>
                  <p className="text-sm leading-relaxed text-amber-900">
                    {result.retakeReason || t('photo.retake_hint')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => { handleClearPhoto(); cameraInputRef.current?.click(); }}
                  className="touch-target-lg flex items-center justify-center gap-2.5 rounded-xl border-2 border-amber-700 bg-amber-700 px-5 py-3 text-base font-semibold text-white hover:bg-amber-800"
                >
                  <Camera className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{t('photo.retake_btn')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearPhoto}
                  className="touch-target inline-flex items-center gap-2 rounded-xl border border-slate-400 bg-white px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>{t('common.cancel')}</span>
                </button>
              </div>
              <a
                href="tel:18001801551"
                className="touch-target inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-900 sm:w-auto"
              >
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('common.kisan_call_centre')}</span>
              </a>
            </section>
          ) : (
            <>
              {/* Preliminary + Uncertainty + Read-Aloud / Share Header Card */}
              <section className="km-card space-y-3 rounded-2xl border-2 border-amber-400 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-950">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {result.preliminaryBanner || t('photo.preliminary_banner')}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${getUncertaintyBadgeClasses(uncertaintyLevel)}`}
                  >
                    {t('common.confidence')}:{' '}
                    {t(`common.confidence_${uncertaintyLevel}`)}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-slate-800">
                  {result.uncertainty.label}
                </p>

                {result.usedFallback && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{result.sources[0]?.note || t('advisory.fallback_notice')}</span>
                  </div>
                )}

                {result.isDemo && (
                  <div className="flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs font-medium text-indigo-950">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t('demo.sample_notice')}</span>
                  </div>
                )}

                {savedOffline && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-950">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>{t('saved.offline_ready')}</span>
                  </div>
                )}

                {/* Read-Aloud & Share Actions */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleToggleReadAloud}
                    disabled={!ttsSupported}
                    className="touch-target flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-slate-800 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial"
                  >
                    {speaking ? (
                      <>
                        <Square className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                        <span>{t('voice.stop_reading')}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                        <span>{t('voice.read_aloud')}</span>
                      </>
                    )}
                  </button>
                  <div className="flex-1 sm:flex-initial">
                    <ShareButton
                      title={`${t('common.app_name')} — ${t('photo.title')} (${t(`crops.${result.crop}`)})`}
                      summaryText={shareSummaryText}
                    />
                  </div>
                </div>
              </section>

              {/* Possible Issues with Horizontal Confidence Progress Bars */}
              <section className="km-card space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="text-lg font-bold text-slate-900">
                  {t('photo.possible_issues')}
                </h2>
                <div className="space-y-3">
                  {result.possible_issues.map((issue, idx) => {
                    const pct = Math.max(0, Math.min(100, Math.round(issue.confidence * 100)));
                    return (
                      <article
                        key={`${issue.name}-${idx}`}
                        className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-base font-bold text-slate-900">{issue.name}</h3>
                          <span className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm font-bold tabular-nums text-slate-900">
                            {pct}%
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                            <span>{t('photo.confidence_label')}</span>
                            <span className="tabular-nums">{pct}%</span>
                          </div>
                          <div
                            role="progressbar"
                            aria-label={`${issue.name} ${t('photo.confidence_label')}`}
                            aria-valuenow={pct}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className="h-3 w-full overflow-hidden rounded-full bg-slate-200"
                          >
                            <div
                              className={`h-full rounded-full transition-all ${getConfidenceBarColor(issue.confidence)}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <p className="text-sm leading-relaxed text-slate-800">
                          <span className="font-semibold">{t('photo.symptoms_label')}:{' '}</span>
                          {issue.visible_symptoms}
                        </p>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* General Care Steps */}
              <section className="km-card space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="text-lg font-bold text-slate-900">
                  {t('photo.care_steps')}
                </h2>
                <ol className="space-y-2.5">
                  {result.general_care_steps.map((step, idx) => (
                    <li
                      key={`step-${idx}`}
                      className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm leading-relaxed text-slate-900"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </section>

              {/* Always-visible Expert Referral Card (KVK + Kisan Call Centre 1800-180-1551) */}
              <section className="km-card space-y-3 rounded-2xl border-2 border-emerald-700 bg-emerald-50 p-4 shadow-sm sm:p-5">
                <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-950">
                  <Phone className="h-5 w-5 shrink-0 text-emerald-800" aria-hidden="true" />
                  <span>{t('photo.expert_referral_title')}</span>
                </h2>
                <div className="rounded-xl border border-emerald-300 bg-white p-3 text-sm text-slate-900">
                  <p className="font-bold text-emerald-900">{localKvkLabel}</p>
                  <p className="mt-1 leading-relaxed text-slate-800">
                    {result.expert_contact_hint}
                  </p>
                </div>
                <p className="text-sm font-medium leading-relaxed text-emerald-950">
                  {t('photo.always_confirm')}
                </p>
                <a
                  href="tel:18001801551"
                  className="touch-target-lg flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-800 px-5 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-emerald-900"
                >
                  <Phone className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{t('common.kisan_call_centre')}</span>
                </a>
              </section>

              {/* Data Source & Date Attribution */}
              <section className="km-card rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700 shadow-sm">
                {result.sources.map((src, idx) => (
                  <div key={`${src.name}-${idx}`} className="space-y-1">
                    <p className="font-semibold text-slate-900">
                      {t('common.source')}: {src.name}
                    </p>
                    <p>{t('common.date')}: {src.date}</p>
                    {src.note && <p className="km-text-muted">{src.note}</p>}
                  </div>
                ))}
              </section>
            </>
          )}
        </div>
      )}

      {/* Always-visible compact KVK / Helpline card even before running a check */}
      {!result && (
        <section className="km-card space-y-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-sm">
          <p className="text-sm font-bold text-emerald-950">
            {t('photo.expert_referral_title')}: {localKvkLabel}
          </p>
          <p className="text-xs leading-relaxed text-slate-800">
            {t('photo.always_confirm')}
          </p>
          <a
            href="tel:18001801551"
            className="touch-target inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-900 sm:w-auto"
          >
            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('common.call_now')}</span>
          </a>
        </section>
      )}
    </div>
  );
}

export default Photo;
