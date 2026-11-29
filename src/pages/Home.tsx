import type * as React from 'react';
import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Camera,
  CloudRain,
  Droplets,
  FileCheck2,
  FlaskConical,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sprout,
  Sun,
  Wind,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { WeatherAlertBanners } from '../components/WeatherAlertBanners';
import { SoilGauge } from '../components/ui/SoilGauge';
import { RainBar } from '../components/ui/RainBar';
import { VoiceAssistant } from '../components/VoiceAssistant';
import { useApp } from '../context/AppContext';
import cropCalendarRaw from '../data/cropCalendar.json';
import type {
  ConfidenceLevel,
  CropCalendarCrop,
  CropStageTemplate,
} from '../types/contract';

const CROP_CALENDAR = cropCalendarRaw as CropCalendarCrop[];

function computeDaysAfterSowing(sowingDate: string): number {
  const parsed = Date.parse(`${sowingDate}T00:00:00Z`);
  if (Number.isNaN(parsed)) return 0;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.floor((todayUtc - parsed) / 86_400_000);
  return Math.max(0, diffDays);
}

function getNextOrCurrentStage(
  cropId: string,
  das: number,
): CropStageTemplate | null {
  const cropData = CROP_CALENDAR.find((item) => item.crop === cropId);
  if (!cropData || cropData.stages.length === 0) return null;

  const current = cropData.stages.find(
    (s) => das >= s.startDayAfterSowing && das <= s.endDayAfterSowing,
  );
  if (current) return current;

  const upcoming = cropData.stages.find((s) => s.startDayAfterSowing > das);
  if (upcoming) return upcoming;

  return cropData.stages[cropData.stages.length - 1];
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function confidenceBadgeClass(level: ConfidenceLevel, hc: boolean): string {
  if (hc) {
    return 'border-2 border-black bg-yellow-300 text-black';
  }
  switch (level) {
    case 'high':
      return 'border border-emerald-300 bg-emerald-100 text-emerald-900';
    case 'medium':
      return 'border border-amber-300 bg-amber-100 text-amber-900';
    case 'low':
    default:
      return 'border border-red-300 bg-red-100 text-red-900';
  }
}

export function Home(): React.JSX.Element {
  const { t } = useTranslation();
  const {
    profile,
    language,
    a11y,
    demoMode,
    enableDemoMode,
    weather,
    soil,
    advisory,
    loadingData,
    dataError,
    refreshConditions,
  } = useApp();

  const hc = a11y.highContrast;

  const daysAfterSowing = useMemo(
    () => (profile ? computeDaysAfterSowing(profile.sowingDate) : 0),
    [profile],
  );

  const stagePreview = useMemo(
    () => (profile ? getNextOrCurrentStage(profile.crop, daysAfterSowing) : null),
    [profile, daysAfterSowing],
  );

  const cardClass = hc
    ? 'km-card rounded-2xl border-2 border-black bg-white p-4 text-black'
    : 'km-card rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs';

  if (!profile) {
    return (
      <div className="space-y-4">
        <section className={cardClass}>
          <div className="flex items-start gap-3">
            <Sprout
              className="mt-1 h-7 w-7 shrink-0 text-emerald-700"
              aria-hidden={true}
            />
            <div className="space-y-3">
              <h1 className="text-xl font-extrabold">{t('home.greeting')}</h1>
              <p className="text-sm text-slate-700">{t('home.setup_prompt')}</p>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/onboarding"
                  className="touch-target km-btn-primary inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800"
                >
                  <span>{t('onboarding.title')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden={true} />
                </Link>
                <button
                  type="button"
                  onClick={() => void enableDemoMode()}
                  className="touch-target inline-flex items-center gap-2 rounded-xl border-2 border-emerald-700 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
                >
                  <FlaskConical className="h-4 w-4" aria-hidden={true} />
                  <span>{t('demo.toggle_label')}</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const cropLabel = t(`crops.${profile.crop}`);
  const stageName =
    stagePreview?.name[language] ?? stagePreview?.name.en ?? '';
  const stageTasks =
    stagePreview?.tasks[language] ?? stagePreview?.tasks.en ?? [];

  return (
    <div className="space-y-4">
      {/* Farmer Greeting & Farm Summary Card */}
      <section
        className={
          hc
            ? 'km-card rounded-2xl border-2 border-black bg-white p-4 text-black'
            : 'km-card rounded-2xl border border-emerald-300 bg-gradient-to-br from-emerald-800 to-emerald-900 p-4 text-white shadow-sm'
        }
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold tracking-tight">
              {t('home.greeting')}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              <span
                className={
                  hc
                    ? 'inline-flex items-center gap-1 rounded-full border-2 border-black bg-yellow-300 px-3 py-1 text-black'
                    : 'inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-white'
                }
              >
                <Sprout className="h-4 w-4" aria-hidden={true} />
                <span>{cropLabel}</span>
              </span>

              <span
                className={
                  hc
                    ? 'inline-flex items-center gap-1 rounded-full border-2 border-black bg-white px-3 py-1 text-black'
                    : 'inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-white'
                }
              >
                <span>
                  {t('home.day_after_sowing')}: {daysAfterSowing}
                </span>
              </span>

              <span
                className={
                  hc
                    ? 'inline-flex items-center gap-1 rounded-full border-2 border-black bg-white px-3 py-1 text-black'
                    : 'inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-white'
                }
              >
                <MapPin className="h-4 w-4" aria-hidden={true} />
                <span>{profile.districtName}</span>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void refreshConditions()}
            disabled={loadingData}
            className={
              hc
                ? 'touch-target inline-flex items-center gap-2 rounded-xl border-2 border-black bg-yellow-300 px-3.5 py-2.5 text-sm font-extrabold text-black cursor-pointer disabled:opacity-60'
                : 'touch-target inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-sm font-bold text-emerald-950 shadow-xs hover:bg-emerald-50 cursor-pointer disabled:opacity-60'
            }
          >
            {loadingData ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden={true} />
            )}
            <span>{t('home.refresh_data')}</span>
          </button>
        </div>

        {dataError && (
          <div
            role="status"
            className={
              hc
                ? 'mt-3 rounded-xl border-2 border-black bg-white p-2.5 text-xs font-bold text-black'
                : 'mt-3 rounded-xl bg-amber-100 p-2.5 text-xs font-semibold text-amber-950'
            }
          >
            {dataError}
          </div>
        )}
      </section>

      {weather && <WeatherAlertBanners weather={weather} highContrast={hc} />}

      {/* Today's Advisory Summary Card + CTA */}
      <section className={cardClass} aria-labelledby="home-advisory-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileCheck2
              className="h-5 w-5 text-emerald-700"
              aria-hidden={true}
            />
            <h2 id="home-advisory-heading" className="text-lg font-extrabold">
              {t('home.advisory_title')}
            </h2>
          </div>
          {advisory && (
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-bold ${confidenceBadgeClass(
                advisory.uncertainty.confidence,
                hc,
              )}`}
            >
              {t('common.confidence')}:{' '}
              {t(`common.confidence_${advisory.uncertainty.confidence}`)}
            </span>
          )}
        </div>

        {advisory ? (
          <div className="mt-3 space-y-3">
            <p className="text-base font-bold leading-snug">{advisory.headline}</p>
            <p className="text-sm text-slate-700">{advisory.spokenSummary}</p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
                <div className="text-xs font-semibold text-slate-600">
                  {t('advisory.irrigation_label')}
                </div>
                <div className="mt-0.5 text-sm font-extrabold text-emerald-950">
                  {t(`advisory.decision_${advisory.decisions.irrigation}`)}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
                <div className="text-xs font-semibold text-slate-600">
                  {t('advisory.spray_label')}
                </div>
                <div className="mt-0.5 text-sm font-extrabold text-emerald-950">
                  {t(`advisory.decision_${advisory.decisions.sprayWindow}`)}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
                <div className="text-xs font-semibold text-slate-600">
                  {t('advisory.rain_label')}
                </div>
                <div className="mt-0.5 text-sm font-extrabold text-emerald-950">
                  {t(`advisory.decision_${advisory.decisions.heavyRainAlert}`)}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 text-xs text-slate-700">
              <div className="font-semibold text-slate-800">
                {t('advisory.uncertainty_title')}: {advisory.uncertainty.label}
              </div>
              {advisory.sources.length > 0 && (
                <ul className="space-y-1">
                  {advisory.sources.map((src, idx) => (
                    <li key={`${src.name}-${idx}`}>
                      <span className="font-bold">{src.name}</span> ({src.date})
                      {src.validatedBy ? ` — ${src.validatedBy}` : ''}
                    </li>
                  ))}
                </ul>
              )}
              <div className="font-semibold text-amber-950">
                {advisory.expertConfirmNote || t('common.confirm_officer')}
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            {loadingData
              ? t('common.loading')
              : dataError
                ? t('errors.network_error')
                : t('advisory.regenerating')}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to="/advisory"
            className="touch-target km-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 sm:w-auto"
          >
            <span>{t('home.view_full_advisory')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden={true} />
          </Link>
        </div>
      </section>

      {/* Weather Summary Card with 7-Day Strip & Confidence */}
      <section className={cardClass} aria-labelledby="home-weather-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CloudRain className="h-5 w-5 text-sky-700" aria-hidden={true} />
            <h2 id="home-weather-heading" className="text-lg font-extrabold">
              {t('home.weather_title')}
            </h2>
          </div>

          {weather && (
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-bold ${confidenceBadgeClass(
                weather.confidence,
                hc,
              )}`}
            >
              {t('common.confidence')}:{' '}
              {t(`common.confidence_${weather.confidence}`)}
            </span>
          )}
        </div>

        {weather ? (
          <div className="mt-3 space-y-3">
            {weather.summary.heavyRainRisk && (
              <div
                role="alert"
                className={
                  hc
                    ? 'flex items-center gap-2 rounded-xl border-2 border-black bg-yellow-300 p-2.5 text-sm font-extrabold text-black'
                    : 'flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-2.5 text-sm font-bold text-red-900'
                }
              >
                <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden={true} />
                <span>{t('weather.heavy_rain_alert')}</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5">
                <div className="text-xs font-semibold text-slate-600">
                  {t('weather.rain_prob')} (48h)
                </div>
                <div className="mt-1 text-base font-extrabold text-sky-950">
                  {Math.round(weather.summary.maxRainProb48h)}%
                </div>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5">
                <div className="text-xs font-semibold text-slate-600">
                  {t('weather.rain_mm')} (48h)
                </div>
                <div className="mt-1 text-base font-extrabold text-sky-950">
                  {weather.summary.next48hRainMm.toFixed(1)} mm
                </div>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5">
                <div className="flex items-center justify-center gap-1 text-xs font-semibold text-slate-600">
                  <Wind className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>{t('weather.wind')}</span>
                </div>
                <div className="mt-1 text-base font-extrabold text-sky-950">
                  {Math.round(weather.summary.maxWind48h)} km/h
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                {t('weather.forecast_7day')}
              </div>
              <div className="grid grid-cols-7 gap-1 overflow-x-auto pb-1">
                {weather.days.slice(0, 7).map((day) => (
                  <div
                    key={day.date}
                    className={
                      hc
                        ? 'flex min-w-[64px] flex-col items-center rounded-xl border-2 border-black bg-white p-1.5 text-center text-xs'
                        : 'flex min-w-[64px] flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-1.5 text-center text-xs'
                    }
                  >
                    <span className="font-bold">{formatShortDate(day.date)}</span>
                    <Sun className="my-1 h-4 w-4 text-amber-600" aria-hidden={true} />
                    <span className="font-extrabold">
                      {Math.round(day.tempMaxC)}°/{Math.round(day.tempMinC)}°
                    </span>
                    <span className="text-[11px] font-semibold text-sky-800">
                      {Math.round(day.rainProbPct)}%
                    </span>
                    <span className="text-[10px] text-slate-600">
                      {day.rainMm.toFixed(0)}mm
                    </span>
                    <RainBar
                      rainProbPct={day.rainProbPct}
                      rainMm={day.rainMm}
                      confidence={day.dayConfidence as ConfidenceLevel}
                      highContrast={hc}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1 border-t border-slate-200 pt-2 text-xs text-slate-600">
              <p className="font-medium">{weather.uncertaintyLabel}</p>
              <p>
                {t('common.source')}: {weather.source} ({weather.dataDateRange.start} →{' '}
                {weather.dataDateRange.end})
                {weather.cached ? ' • Cached' : ''}
                {demoMode || weather.isDemo ? ` • ${t('common.demo_badge')}` : ''}
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            {loadingData ? t('common.loading') : t('errors.network_error')}
          </p>
        )}
      </section>

      {/* Soil Moisture Card (NASA POWER GWETTOP / GWETROOT + Trend + Lag Note) */}
      <section className={cardClass} aria-labelledby="home-soil-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Droplets className="h-5 w-5 text-emerald-700" aria-hidden={true} />
            <h2 id="home-soil-heading" className="text-lg font-extrabold">
              {t('home.soil_title')}
            </h2>
          </div>

          {soil && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900">
                {t(`soil.category_${soil.category}`)}
              </span>
              <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                {t('soil.trend')}: {t(`soil.trend_${soil.trend}`)}
              </span>
            </div>
          )}
        </div>

        {soil ? (
          <div className="mt-3 space-y-3">
            <SoilGauge
              category={soil.category}
              topValue={soil.latestTop}
              rootValue={soil.latestRoot}
              trend={soil.trend}
              highContrast={hc}
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <div className="text-xs font-semibold text-slate-600">
                  {t('soil.surface_wetness')} (GWETTOP)
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-xl font-extrabold text-emerald-950">
                    {Math.round(soil.latestTop * 100)}%
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    ({soil.latestTop.toFixed(2)})
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-emerald-200">
                  <div
                    className="h-full rounded-full bg-emerald-700"
                    style={{
                      width: `${Math.min(100, Math.max(0, Math.round(soil.latestTop * 100)))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <div className="text-xs font-semibold text-slate-600">
                  {t('soil.root_wetness')} (GWETROOT)
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-xl font-extrabold text-emerald-950">
                    {Math.round(soil.latestRoot * 100)}%
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    ({soil.latestRoot.toFixed(2)})
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-emerald-200">
                  <div
                    className="h-full rounded-full bg-emerald-700"
                    style={{
                      width: `${Math.min(100, Math.max(0, Math.round(soil.latestRoot * 100)))}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-slate-700">
              <p className="font-semibold">
                {soil.lagNote || t('soil.lag_notice')}
              </p>
              <p>
                {t('common.source')}: {soil.source} ({soil.dataDateRange.start} →{' '}
                {soil.dataDateRange.end})
                {soil.cached ? ' • Cached' : ''}
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            {loadingData ? t('common.loading') : t('errors.network_error')}
          </p>
        )}
      </section>

      {/* Compact Voice Assistant Widget */}
      <VoiceAssistant compact />

      {/* Next Crop Calendar Stage Preview */}
      {stagePreview && (
        <section className={cardClass} aria-labelledby="home-stage-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays
                className="h-5 w-5 text-emerald-700"
                aria-hidden={true}
              />
              <h2 id="home-stage-heading" className="text-lg font-extrabold">
                {t('home.next_task_title')}
              </h2>
            </div>
            <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900">
              Day {stagePreview.startDayAfterSowing}–{stagePreview.endDayAfterSowing}
            </span>
          </div>

          <p className="mt-2 text-base font-bold text-emerald-950">{stageName}</p>
          {stageTasks.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {stageTasks.slice(0, 2).map((task, idx) => (
                <li key={idx}>{task}</li>
              ))}
            </ul>
          )}

          <div className="mt-3">
            <Link
              to="/calendar"
              className="touch-target inline-flex items-center gap-2 rounded-xl border-2 border-emerald-700 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-950 hover:bg-emerald-100"
            >
              <CalendarDays className="h-4 w-4" aria-hidden={true} />
              <span>{t('home.open_calendar')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden={true} />
            </Link>
          </div>
        </section>
      )}

      {/* Quick CTA to Photo Triage */}
      <section className={cardClass}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-base font-extrabold">{t('home.quick_photo')}</h2>
            <p className="text-xs text-slate-600">{t('photo.preliminary_banner')}</p>
          </div>
          <Link
            to="/photo"
            className="touch-target km-btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800"
          >
            <Camera className="h-5 w-5" aria-hidden={true} />
            <span>{t('home.quick_photo')}</span>
          </Link>
        </div>
      </section>

      {/* Expert Referral Reminder */}
      <section className={cardClass}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
              aria-hidden={true}
            />
            <div className="text-xs text-slate-700">
              <p className="font-bold">{t('common.kvk_referral')}</p>
              <p className="mt-0.5">{t('common.confirm_officer')}</p>
            </div>
          </div>
          <a
            href="tel:18001801551"
            className="touch-target inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-emerald-700 bg-white px-4 py-2.5 text-sm font-extrabold text-emerald-900 hover:bg-emerald-50"
          >
            <Phone className="h-4 w-4" aria-hidden={true} />
            <span>{t('common.call_now')}</span>
          </a>
        </div>
      </section>
    </div>
  );
}

export default Home;
