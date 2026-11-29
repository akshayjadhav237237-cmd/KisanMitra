import { useState, useEffect, useCallback, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Eye,
  CheckCheck,
  Mic,
  Camera,
  Users,
  ThumbsUp,
  ThumbsDown,
  Download,
  Sprout,
  Lock,
  RefreshCw,
  Shield,
  ChevronRight,
} from 'lucide-react';
import { getImpactStats } from '../lib/db';
import { useApp } from '../context/AppContext';
import type { ImpactStats, LanguageCode } from '../types/contract';

const EMPTY_STATS: ImpactStats = {
  id: 'stats',
  advisoriesViewed: 0,
  actionsMarkedDone: 0,
  voiceQueries: 0,
  photoTriages: 0,
  referralsShown: 0,
  helpfulYes: 0,
  helpfulNo: 0,
  inputSavingsReports: [],
  updatedAt: '',
};

const COPY: Record<
  LanguageCode,
  {
    subtitle: string;
    disclaimerTitle: string;
    disclaimerExtra: string;
    countersHeading: string;
    helpfulEmpty: string;
    helpfulRateLabel: string;
    emptySavings: string;
    openAdvisoryBtn: string;
    lastUpdated: string;
    exportDescription: string;
    exportDone: string;
    exportBtnLabel: string;
    refreshBtn: string;
    privacyLink: string;
  }
> = {
  en: {
    subtitle: 'Local, anonymized activity counters saved strictly on this device.',
    disclaimerTitle: 'Important Notice — Self-Reported Local Estimates Only',
    disclaimerExtra:
      'No guaranteed yield or input savings are claimed. Counters stay in your browser IndexedDB and are never sent to a central database.',
    countersHeading: 'Activity & Feedback Counters',
    helpfulEmpty: 'No helpfulness responses recorded yet',
    helpfulRateLabel: 'helpful',
    emptySavings:
      'No self-reported input savings recorded yet. After viewing an advisory, you can optionally note estimated savings.',
    openAdvisoryBtn: 'Open Today’s Advisory',
    lastUpdated: 'Last updated',
    exportDescription:
      'Download a copy of your local anonymized counters and self-reported notes as a JSON file.',
    exportDone: 'Downloaded file:',
    exportBtnLabel: 'Export Counters as JSON',
    refreshBtn: 'Refresh',
    privacyLink: 'View Privacy Policy & Delete Data in About',
  },
  hi: {
    subtitle: 'केवल आपके इस डिवाइस पर सहेजे गए गुमनाम उपयोग आँकड़े।',
    disclaimerTitle: 'महत्वपूर्ण सूचना — केवल स्थानीय स्व-रिपोर्ट अनुमान',
    disclaimerExtra:
      'उपज या संसाधन बचत की कोई गारंटी नहीं है। ये आँकड़े केवल आपके ब्राउज़र में रहते हैं और किसी सर्वर पर नहीं भेजे जाते।',
    countersHeading: 'उपयोग और प्रतिक्रिया आँकड़े',
    helpfulEmpty: 'अभी तक कोई प्रतिक्रिया दर्ज नहीं की गई है',
    helpfulRateLabel: 'उपयोगी',
    emptySavings:
      'अभी कोई स्व-रिपोर्ट बचत दर्ज नहीं है। सलाह देखने के बाद आप वैकल्पिक नोट जोड़ सकते हैं।',
    openAdvisoryBtn: 'आज की सलाह खोलें',
    lastUpdated: 'अंतिम अपडेट',
    exportDescription:
      'अपने स्थानीय गुमनाम आँकड़ों और स्व-दर्ज नोट्स की JSON फ़ाइल डाउनलोड करें।',
    exportDone: 'फ़ाइल डाउनलोड हुई:',
    exportBtnLabel: 'काउंटर JSON के रूप में निर्यात करें',
    refreshBtn: 'ताज़ा करें',
    privacyLink: 'जानकारी पेज में गोपनीयता नीति देखें या डेटा हटाएँ',
  },
  mr: {
    subtitle: 'फक्त तुमच्या या डिव्हाइसवर जतन केलेली अनामिक वापर आकडेवारी.',
    disclaimerTitle: 'महत्त्वाची सूचना — फक्त स्थानिक स्व-नोंदवलेले अंदाज',
    disclaimerExtra:
      'उत्पादन किंवा बचतीची कोणतीही हमी दिली जात नाही. सर्व नोंदी फक्त तुमच्या ब्राउझरमध्ये राहतात आणि कोणत्याही सर्व्हरवर पाठवल्या जात नाहीत.',
    countersHeading: 'वापर आणि अभिप्राय आकडेवारी',
    helpfulEmpty: 'अद्याप कोणताही प्रतिसाद नोंदवला गेलेला नाही',
    helpfulRateLabel: 'उपयुक्त',
    emptySavings:
      'अद्याप कोणतीही स्व-नोंदवलेली बचत नाही. सल्ला पाहिल्यानंतर तुम्ही ऐच्छिक नोंद जोडू शकता.',
    openAdvisoryBtn: 'आजचा सल्ला पहा',
    lastUpdated: 'शेवटचे अद्यतन',
    exportDescription:
      'तुमची स्थानिक अनामिक आकडेवारी आणि स्व-नोंदवलेल्या टिपा JSON फाइल म्हणून डाउनलोड करा.',
    exportDone: 'फाइल डाउनलोड झाली:',
    exportBtnLabel: 'आकडेवारी JSON म्हणून डाउनलोड करा',
    refreshBtn: 'ताजे करा',
    privacyLink: 'माहिती पृष्ठावर गोपनीयता धोरण पहा किंवा डेटा हटवा',
  },
};

function WarningTriangleIcon({ className }: { className?: string }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

function formatDateTime(iso: string, lang: LanguageCode): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  const locale = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';
  return parsed.toLocaleString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function Impact(): ReactElement {
  const { t } = useTranslation();
  const { language, a11y } = useApp();
  const lang: LanguageCode = language === 'hi' || language === 'mr' ? language : 'en';
  const copy = COPY[lang];

  const [stats, setStats] = useState<ImpactStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportedFilename, setExportedFilename] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getImpactStats();
      setStats(data);
    } catch {
      setError(
        t('errors.generic', {
          defaultValue: 'Something went wrong. Please retry or check offline mode.',
        })
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const handleExportJson = (): void => {
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `kisanmitra-impact-${dateStr}.json`;
    const payload = {
      app: 'KisanMitra',
      exportedAt: new Date().toISOString(),
      disclaimer:
        'Local anonymized usage counters and self-reported input savings only. No guaranteed yield or savings claims.',
      ...stats,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportedFilename(filename);
  };

  const totalFeedback = stats.helpfulYes + stats.helpfulNo;
  const helpfulPct = totalFeedback > 0 ? Math.round((stats.helpfulYes / totalFeedback) * 100) : null;

  const cardClass = a11y.highContrast
    ? 'border-2 border-slate-900 bg-white'
    : 'border border-slate-200 bg-white shadow-sm';

  const counterCards = [
    {
      key: 'advisoriesViewed',
      label: t('impact.advisories_viewed', { defaultValue: 'Advisories Viewed' }),
      value: stats.advisoriesViewed,
      icon: Eye,
      accent: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    {
      key: 'actionsMarkedDone',
      label: t('impact.actions_done', { defaultValue: 'Actions Marked Done' }),
      value: stats.actionsMarkedDone,
      icon: CheckCheck,
      accent: 'bg-teal-50 text-teal-800 border-teal-200',
    },
    {
      key: 'voiceQueries',
      label: t('impact.voice_queries', { defaultValue: 'Voice Queries' }),
      value: stats.voiceQueries,
      icon: Mic,
      accent: 'bg-sky-50 text-sky-800 border-sky-200',
    },
    {
      key: 'photoTriages',
      label: t('impact.photo_triages', { defaultValue: 'Photo Triages' }),
      value: stats.photoTriages,
      icon: Camera,
      accent: 'bg-amber-50 text-amber-900 border-amber-200',
    },
    {
      key: 'referralsShown',
      label: t('impact.referrals_shown', { defaultValue: 'Expert Referrals Shown' }),
      value: stats.referralsShown,
      icon: Users,
      accent: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            {t('impact.title', { defaultValue: 'Local Usage & Impact' })}
          </h1>
          <p className="mt-1 text-sm text-slate-700">{copy.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => void loadStats()}
          disabled={loading}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{copy.refreshBtn}</span>
        </button>
      </header>

      {/* Prominent Disclaimer Banner */}
      <section
        role="note"
        aria-label={copy.disclaimerTitle}
        className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-950"
      >
        <div className="flex items-start gap-3">
          <WarningTriangleIcon className="mt-0.5 h-6 w-6 shrink-0 text-amber-800" />
          <div className="space-y-1">
            <h2 className="text-base font-bold">{copy.disclaimerTitle}</h2>
            <p className="text-sm font-medium leading-relaxed">
              {t('impact.disclaimer', {
                defaultValue:
                  'These figures are local, self-reported counts stored only on your device — not guaranteed savings or yield outcomes.',
              })}
            </p>
            <p className="text-xs leading-relaxed text-amber-900">{copy.disclaimerExtra}</p>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-900"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadStats()}
            className="min-h-[48px] rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
          >
            {t('common.retry', { defaultValue: 'Retry' })}
          </button>
        </div>
      )}

      {/* Counters Grid */}
      <section aria-labelledby="impact-counters-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="impact-counters-heading" className="text-lg font-bold text-slate-900">
            {copy.countersHeading}
          </h2>
          {stats.updatedAt && (
            <span className="text-xs font-medium text-slate-600">
              {copy.lastUpdated}: {formatDateTime(stats.updatedAt, lang)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {counterCards.map(({ key, label, value, icon: Icon, accent }) => (
            <div key={key} className={`rounded-2xl p-4 ${cardClass}`}>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${accent}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-3xl font-extrabold tabular-nums text-slate-900">
                  {loading ? '—' : value}
                </span>
              </div>
              <p className="mt-3 text-sm font-semibold leading-snug text-slate-800">{label}</p>
            </div>
          ))}

          {/* Helpfulness Ratio Card */}
          <div className={`col-span-2 rounded-2xl p-4 sm:col-span-1 ${cardClass}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800">
                <ThumbsUp className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-2xl font-extrabold tabular-nums text-slate-900">
                {loading ? '—' : helpfulPct !== null ? `${helpfulPct}%` : '0 / 0'}
              </span>
            </div>
            <p className="mt-3 text-sm font-semibold leading-snug text-slate-800">
              {t('impact.helpful_ratio', { defaultValue: 'Helpful Feedback' })}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-700">
              <span className="inline-flex items-center gap-1 text-emerald-800">
                <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                {t('common.yes', { defaultValue: 'Yes' })}: {stats.helpfulYes}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-800">
                <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                {t('common.no', { defaultValue: 'No' })}: {stats.helpfulNo}
              </span>
            </div>
            {totalFeedback === 0 ? (
              <p className="mt-1 text-xs text-slate-600">{copy.helpfulEmpty}</p>
            ) : (
              <p className="mt-1 text-xs text-slate-600">
                {helpfulPct}% {copy.helpfulRateLabel} ({totalFeedback}{' '}
                {t('impact.total_responses', { defaultValue: 'responses' })})
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Recent Self-Reported Input Savings */}
      <section
        aria-labelledby="recent-savings-heading"
        className={`rounded-2xl p-4 sm:p-5 ${cardClass}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="recent-savings-heading"
            className="flex items-center gap-2 text-lg font-bold text-slate-900"
          >
            <Sprout className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <span>
              {t('impact.recent_savings', {
                defaultValue: 'Recent Self-Reported Input Savings',
              })}
            </span>
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {t('impact.self_report_note', { defaultValue: 'Self-reported on this device' })}
            </span>
          </span>
        </div>

        {stats.inputSavingsReports.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <p className="text-sm text-slate-700">{copy.emptySavings}</p>
            <Link
              to="/advisory"
              className="mt-3 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <span>{copy.openAdvisoryBtn}</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200">
            {stats.inputSavingsReports.map((item) => (
              <li key={item.id} className="flex flex-col gap-1 py-3 first:pt-1 last:pb-1">
                <p className="break-words text-base font-medium text-slate-900">{item.note}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span>{formatDateTime(item.createdAt, lang)}</span>
                  <span aria-hidden="true">•</span>
                  <span>
                    {t('impact.self_report_note', {
                      defaultValue: 'Self-reported on this device',
                    })}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Export Counters as JSON */}
      <section aria-labelledby="export-json-heading" className={`rounded-2xl p-4 sm:p-5 ${cardClass}`}>
        <h2 id="export-json-heading" className="text-lg font-bold text-slate-900">
          {copy.exportBtnLabel}
        </h2>
        <p className="mt-1 text-sm text-slate-700">{copy.exportDescription}</p>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={handleExportJson}
            disabled={loading}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-base font-semibold text-white hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 disabled:opacity-60"
          >
            <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {t('impact.export_json', { defaultValue: 'Export Counters as JSON' })}
            </span>
          </button>

          {exportedFilename && (
            <span role="status" className="text-sm font-medium text-emerald-800">
              {copy.exportDone} <code className="font-mono">{exportedFilename}</code>
            </span>
          )}
        </div>
      </section>

      {/* Link to Privacy & Data Control in About */}
      <Link
        to="/about"
        className={`flex min-h-[48px] items-center justify-between gap-3 rounded-2xl p-4 font-semibold text-slate-900 hover:bg-slate-50 ${cardClass}`}
      >
        <span className="flex items-center gap-2.5 text-sm sm:text-base">
          <Shield className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{copy.privacyLink}</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-slate-600" aria-hidden="true" />
      </Link>
    </div>
  );
}

export default Impact;
