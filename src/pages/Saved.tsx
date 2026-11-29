import { useCallback, useEffect, useMemo, useState } from 'react';
import type * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  BookmarkCheck,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  HardDrive,
  Info,
  MapPin,
  Phone,
  ShieldAlert,
  Sprout,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { ShareButton } from '../components/ShareButton';
import { useApp } from '../context/AppContext';
import { useSpeech } from '../hooks/useSpeech';
import {
  deleteAdvisory,
  deleteTriage,
  listAdvisories,
  listTriages,
  recordImpactEvent,
  updateAdvisoryDoneActions,
} from '../lib/db';
import type {
  AdvisoryResponse,
  ConfidenceLevel,
  LanguageCode,
  SavedAdvisoryItem,
  SavedTriageItem,
  TriageResponse,
} from '../types/contract';

type FilterTab = 'all' | 'advisory' | 'triage';
type SavedTimelineItem = SavedAdvisoryItem | SavedTriageItem;

interface SavedUiCopy {
  subtitle: string;
  showDetails: string;
  hideDetails: string;
  doneBadgeSuffix: string;
  noAdvisories: string;
  noTriages: string;
  goAdvisory: string;
  goPhoto: string;
  stageLabel: string;
  daysLabel: string;
  preliminaryTag: string;
  advisoryTag: string;
  confirmDeleteBtn: string;
  loadError: string;
  deleteError: string;
  ttsUnsupported: string;
  demoTag: string;
  fallbackTag: string;
}

const SAVED_COPY: Record<LanguageCode, SavedUiCopy> = {
  en: {
    subtitle: 'Stored locally on your device — accessible anytime without internet.',
    showDetails: 'View Full Details',
    hideDetails: 'Hide Details',
    doneBadgeSuffix: 'actions done',
    noAdvisories: 'No saved crop advisories yet. Open Advisory to save today’s guidance.',
    noTriages: 'No saved crop photo checks yet. Open Photo to check a leaf or plant.',
    goAdvisory: 'Open Advisory',
    goPhoto: 'Check Crop Photo',
    stageLabel: 'Stage',
    daysLabel: 'DAS',
    preliminaryTag: 'Preliminary Photo Check',
    advisoryTag: 'Crop Advisory',
    confirmDeleteBtn: 'Confirm Delete',
    loadError: 'Could not read saved items from device storage.',
    deleteError: 'Could not delete saved item. Please try again.',
    ttsUnsupported: 'Voice read-aloud is not available in this browser.',
    demoTag: 'Sample Demo',
    fallbackTag: 'Rule-Based',
  },
  hi: {
    subtitle: 'आपके फ़ोन में स्थानीय रूप से सहेजा गया — बिना इंटरनेट के कभी भी देखें।',
    showDetails: 'पूरा विवरण देखें',
    hideDetails: 'विवरण छुपाएँ',
    doneBadgeSuffix: 'कार्य पूरे',
    noAdvisories: 'अभी कोई फसल सलाह सहेजी नहीं गई है। आज की सलाह सहेजने के लिए सलाह पेज खोलें।',
    noTriages: 'अभी कोई फ़ोटो जाँच सहेजी नहीं गई है। पौधे की फ़ोटो जाँचने के लिए फ़ोटो पेज खोलें।',
    goAdvisory: 'सलाह खोलें',
    goPhoto: 'फ़ोटो जाँच करें',
    stageLabel: 'अवस्था',
    daysLabel: 'बुवाई के दिन',
    preliminaryTag: 'प्रारंभिक फ़ोटो जाँच',
    advisoryTag: 'फसल सलाह',
    confirmDeleteBtn: 'हटाने की पुष्टि करें',
    loadError: 'फ़ोन स्टोरेज से सहेजी गई सामग्री लोड नहीं हो सकी।',
    deleteError: 'आइटम हटाया नहीं जा सका। कृपया पुनः प्रयास करें।',
    ttsUnsupported: 'इस ब्राउज़र में पढ़कर सुनाने की सुविधा उपलब्ध नहीं है।',
    demoTag: 'नमूना डेमो',
    fallbackTag: 'नियम-आधारित',
  },
  mr: {
    subtitle: 'तुमच्या डिव्हाइसवर स्थानिक पातळीवर जतन — इंटरनेटशिवाय कधीही पहा.',
    showDetails: 'संपूर्ण तपशील पहा',
    hideDetails: 'तपशील लपवा',
    doneBadgeSuffix: 'कामे पूर्ण',
    noAdvisories: 'अद्याप कोणताही पीक सल्ला जतन केलेला नाही. आजचा सल्ला जतन करण्यासाठी सल्ला पान उघडा.',
    noTriages: 'अद्याप कोणतीही फोटो तपासणी जतन केलेली नाही. पानाचा फोटो तपासण्यासाठी फोटो पान उघडा.',
    goAdvisory: 'सल्ला उघडा',
    goPhoto: 'फोटो तपासणी करा',
    stageLabel: 'अवस्था',
    daysLabel: 'पेरणीचे दिवस',
    preliminaryTag: 'प्राथमिक फोटो तपासणी',
    advisoryTag: 'पीक सल्ला',
    confirmDeleteBtn: 'हटवण्याची खात्री करा',
    loadError: 'डिव्हाइस स्टोरेजमधून जतन केलेल्या नोंदी वाचता आल्या नाहीत.',
    deleteError: 'नोंद हटवता आली नाही. कृपया पुन्हा प्रयत्न करा.',
    ttsUnsupported: 'या ब्राउझरमध्ये वाचून दाखवण्याची सुविधा उपलब्ध नाही.',
    demoTag: 'नमुना डेमो',
    fallbackTag: 'नियम-आधारित',
  },
};

const DATE_LOCALES: Record<LanguageCode, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

function formatSavedTimestamp(isoString: string, lang: LanguageCode): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString;
  }
  try {
    return new Intl.DateTimeFormat(DATE_LOCALES[lang] ?? 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  } catch {
    return parsed.toLocaleString();
  }
}

function getConfidenceBadgeClasses(level: ConfidenceLevel, highContrast: boolean): string {
  if (highContrast) {
    return 'border-2 border-black bg-white text-black';
  }
  switch (level) {
    case 'high':
      return 'border border-emerald-300 bg-emerald-100 text-emerald-900';
    case 'low':
      return 'border border-amber-400 bg-amber-100 text-amber-950';
    default:
      return 'border border-sky-300 bg-sky-100 text-sky-900';
  }
}

function buildAdvisoryShareText(
  item: SavedAdvisoryItem,
  cropName: string,
  decisionsText: { irrigation: string; spray: string; rain: string }
): string {
  const adv = item.data;
  const sourceSummary = adv.sources
    .map((src) => `${src.name} (${src.date})`)
    .join(', ');
  const lines = [
    `${cropName} (${item.districtName}) — ${adv.stage.name}`,
    adv.headline,
    adv.spokenSummary,
    `${decisionsText.irrigation} | ${decisionsText.spray} | ${decisionsText.rain}`,
    sourceSummary ? `Sources: ${sourceSummary}` : '',
    `Confidence: ${adv.uncertainty.confidence.toUpperCase()} (${adv.uncertainty.label})`,
    `${adv.expertConfirmNote} (${adv.referral.name}: ${adv.referral.phone})`,
  ];
  return lines.filter(Boolean).join('\n');
}

function buildTriageShareText(item: SavedTriageItem, cropName: string): string {
  const tri = item.data;
  const issues = tri.possible_issues
    .map((issue) => `• ${issue.name} (${Math.round(issue.confidence * 100)}%): ${issue.visible_symptoms}`)
    .join('\n');
  const steps = tri.general_care_steps.map((step, i) => `${i + 1}. ${step}`).join('\n');
  return [
    `${cropName} — ${tri.preliminaryBanner}`,
    issues,
    steps,
    `Confidence: ${tri.uncertainty.confidence.toUpperCase()} (${tri.uncertainty.label})`,
    tri.expert_contact_hint,
  ]
    .filter(Boolean)
    .join('\n\n');
}

function buildAdvisorySpeechText(item: SavedAdvisoryItem, cropName: string): string {
  const adv: AdvisoryResponse = item.data;
  const actionsText = adv.actions.map((a) => `${a.title}: ${a.detail}`).join('. ');
  return [
    `${cropName}, ${item.districtName}.`,
    adv.headline,
    adv.spokenSummary,
    adv.decisions.timingNote,
    actionsText,
    adv.expertConfirmNote,
  ]
    .filter(Boolean)
    .join(' ');
}

function buildTriageSpeechText(item: SavedTriageItem, cropName: string): string {
  const tri: TriageResponse = item.data;
  const issuesText = tri.possible_issues
    .map((issue) => `${issue.name}, ${Math.round(issue.confidence * 100)} percent: ${issue.visible_symptoms}`)
    .join('. ');
  const careText = tri.general_care_steps.join('. ');
  return [
    `${cropName}.`,
    tri.preliminaryBanner,
    issuesText,
    careText,
    tri.expert_contact_hint,
  ]
    .filter(Boolean)
    .join(' ');
}

interface SavedCardControlsProps {
  cropLabel: string;
  isExpanded: boolean;
  isConfirmingDelete: boolean;
  isItemSpeaking: boolean;
  isDeleting: boolean;
  ttsSupported: boolean;
  shareTitle: string;
  shareText: string;
  copy: SavedUiCopy;
  onToggleExpand: () => void;
  onReadAloud: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}

function SavedCardControls({
  cropLabel,
  isExpanded,
  isConfirmingDelete,
  isItemSpeaking,
  isDeleting,
  ttsSupported,
  shareTitle,
  shareText,
  copy,
  onToggleExpand,
  onReadAloud,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: SavedCardControlsProps): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={onToggleExpand}
          className="touch-target inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer"
        >
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{isExpanded ? copy.hideDetails : copy.showDetails}</span>
        </button>

        {ttsSupported && (
          <button
            type="button"
            onClick={onReadAloud}
            aria-pressed={isItemSpeaking}
            className={`touch-target inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              isItemSpeaking
                ? 'border-amber-800 bg-amber-700 text-white'
                : 'border-slate-300 bg-white text-slate-900 hover:bg-emerald-50'
            }`}
          >
            {isItemSpeaking ? (
              <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {isItemSpeaking
                ? t('common.stop_listening', { defaultValue: 'Stop' })
                : t('common.listen', { defaultValue: 'Listen' })}
            </span>
          </button>
        )}

        <ShareButton title={shareTitle} summaryText={shareText} />

        <button
          type="button"
          onClick={onRequestDelete}
          aria-label={`${t('common.delete', { defaultValue: 'Delete' })} ${cropLabel}`}
          className="touch-target ml-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
        >
          <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('common.delete', { defaultValue: 'Delete' })}</span>
        </button>
      </div>

      {isConfirmingDelete && (
        <div
          role="alertdialog"
          aria-label={t('saved.delete_confirm', {
            defaultValue: 'Remove this saved item?',
          })}
          className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border-2 border-red-400 bg-red-50 p-3"
        >
          <p className="text-sm font-semibold text-red-950">
            {t('saved.delete_confirm', {
              defaultValue: 'Remove this saved item?',
            })}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCancelDelete}
              className="touch-target rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              {t('common.cancel', { defaultValue: 'Cancel' })}
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={onConfirmDelete}
              className="touch-target rounded-xl bg-red-700 px-4 py-2 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-60 cursor-pointer"
            >
              {copy.confirmDeleteBtn}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function Saved(): React.JSX.Element {
  const { t } = useTranslation();
  const { language, a11y } = useApp();
  const lang: LanguageCode = language === 'hi' || language === 'mr' ? language : 'en';
  const copy = SAVED_COPY[lang];

  const { ttsSupported, speaking, speak, stopSpeaking } = useSpeech(lang);

  const [advisories, setAdvisories] = useState<SavedAdvisoryItem[]>([]);
  const [triages, setTriages] = useState<SavedTriageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [speakingItemId, setSpeakingItemId] = useState<string | null>(null);

  const loadSavedItems = useCallback(async (): Promise<void> => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [loadedAdvisories, loadedTriages] = await Promise.all([
        listAdvisories(),
        listTriages(),
      ]);
      setAdvisories(loadedAdvisories);
      setTriages(loadedTriages);
    } catch {
      setErrorMsg(copy.loadError);
    } finally {
      setLoading(false);
    }
  }, [copy.loadError]);

  useEffect(() => {
    void loadSavedItems();
  }, [loadSavedItems]);

  useEffect(() => {
    if (!speaking && speakingItemId !== null) {
      setSpeakingItemId(null);
    }
  }, [speaking, speakingItemId]);

  const timelineItems = useMemo<SavedTimelineItem[]>(() => {
    let combined: SavedTimelineItem[];
    if (filter === 'advisory') {
      combined = advisories;
    } else if (filter === 'triage') {
      combined = triages;
    } else {
      combined = [...advisories, ...triages];
    }

    return [...combined].sort((a, b) => {
      const timeA = Date.parse(a.createdAt);
      const timeB = Date.parse(b.createdAt);
      if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
        return timeB - timeA;
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [advisories, filter, triages]);

  const toggleExpanded = (id: string): void => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleReadAloud = (item: SavedTimelineItem): void => {
    if (!ttsSupported) return;

    if (speaking && speakingItemId === item.id) {
      stopSpeaking();
      setSpeakingItemId(null);
      return;
    }

    const cropName = t(`crops.${item.data.crop}`, { defaultValue: item.data.crop });
    const text =
      item.type === 'advisory'
        ? buildAdvisorySpeechText(item, cropName)
        : buildTriageSpeechText(item, cropName);

    setSpeakingItemId(item.id);
    speak(text);
  };

  const handleToggleActionDone = async (
    item: SavedAdvisoryItem,
    actionId: string
  ): Promise<void> => {
    const alreadyDone = item.doneActionIds.includes(actionId);
    const nextDoneIds = alreadyDone
      ? item.doneActionIds.filter((id) => id !== actionId)
      : [...item.doneActionIds, actionId];

    setAdvisories((prev) =>
      prev.map((entry) =>
        entry.id === item.id ? { ...entry, doneActionIds: nextDoneIds } : entry
      )
    );

    try {
      await updateAdvisoryDoneActions(item.id, nextDoneIds);
      if (!alreadyDone) {
        await recordImpactEvent('actionsMarkedDone');
      }
    } catch {
      // Revert optimistic state if IndexedDB write fails
      setAdvisories((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, doneActionIds: item.doneActionIds } : entry
        )
      );
    }
  };

  const handleConfirmDelete = async (item: SavedTimelineItem): Promise<void> => {
    setDeletingId(item.id);
    setErrorMsg(null);
    try {
      if (item.type === 'advisory') {
        await deleteAdvisory(item.id);
        setAdvisories((prev) => prev.filter((entry) => entry.id !== item.id));
      } else {
        await deleteTriage(item.id);
        setTriages((prev) => prev.filter((entry) => entry.id !== item.id));
      }
      if (speakingItemId === item.id) {
        stopSpeaking();
        setSpeakingItemId(null);
      }
      setConfirmDeleteId(null);
    } catch {
      setErrorMsg(copy.deleteError);
    } finally {
      setDeletingId(null);
    }
  };

  const getConfidenceLabel = (level: ConfidenceLevel): string =>
    t(`common.confidence_${level}`, { defaultValue: level });

  const renderDecisionBadges = (adv: AdvisoryResponse) => {
    const irrigationText = t(`advisory.decision_${adv.decisions.irrigation}`, {
      defaultValue: adv.decisions.irrigation,
    });
    const sprayText = t(`advisory.decision_${adv.decisions.sprayWindow}`, {
      defaultValue: adv.decisions.sprayWindow,
    });
    const rainText = t(`advisory.decision_${adv.decisions.heavyRainAlert}`, {
      defaultValue: adv.decisions.heavyRainAlert,
    });
    return { irrigationText, sprayText, rainText };
  };

  const cardSurfaceClass = a11y.highContrast
    ? 'km-card rounded-2xl border-2 border-black bg-white p-4 sm:p-5 text-black'
    : 'km-card rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs text-slate-900';

  const totalCount = advisories.length + triages.length;

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-6">
      {/* Header Banner */}
      <section className={cardSurfaceClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BookmarkCheck
                className="h-6 w-6 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <h1 className="text-xl font-bold sm:text-2xl">
                {t('saved.title', { defaultValue: 'Saved Offline' })}
              </h1>
            </div>
            <p className="km-text-muted text-sm text-slate-600">{copy.subtitle}</p>
          </div>

          <span
            className={
              a11y.highContrast
                ? 'inline-flex items-center gap-1.5 rounded-full border-2 border-black bg-white px-3 py-1.5 text-xs font-bold text-black'
                : 'inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900'
            }
          >
            <HardDrive className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('saved.offline_ready', { defaultValue: 'Available Offline' })}</span>
          </span>
        </div>

        {/* Filter Tabs */}
        <div
          role="tablist"
          aria-label={t('saved.title', { defaultValue: 'Saved Offline' })}
          className="mt-4 grid grid-cols-3 gap-2"
        >
          {(
            [
              {
                key: 'all',
                label: t('saved.filter_all', { defaultValue: 'All' }),
                count: totalCount,
              },
              {
                key: 'advisory',
                label: t('saved.filter_advisory', { defaultValue: 'Advisories' }),
                count: advisories.length,
              },
              {
                key: 'triage',
                label: t('saved.filter_triage', { defaultValue: 'Photo Checks' }),
                count: triages.length,
              },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.key)}
                className={`touch-target flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? a11y.highContrast
                      ? 'border-2 border-black bg-black text-yellow-300'
                      : 'border-emerald-800 bg-emerald-700 text-white shadow-xs'
                    : a11y.highContrast
                      ? 'border-2 border-black bg-white text-black hover:bg-slate-100'
                      : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-emerald-500 hover:bg-emerald-50'
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <span
                  className={`inline-flex min-w-[24px] items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold ${
                    active
                      ? a11y.highContrast
                        ? 'bg-yellow-300 text-black'
                        : 'bg-emerald-900 text-white'
                      : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-900"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!ttsSupported && totalCount > 0 && (
        <p className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700">
          <Info className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
          <span>{copy.ttsUnsupported}</span>
        </p>
      )}

      {/* Loading State */}
      {loading && (
        <div className={cardSurfaceClass} role="status" aria-live="polite">
          <p className="text-center text-base font-medium text-slate-700">
            {t('common.loading', { defaultValue: 'Loading...' })}
          </p>
        </div>
      )}

      {/* Empty State */}
      {!loading && timelineItems.length === 0 && (
        <section className={`${cardSurfaceClass} text-center`}>
          <BookmarkCheck
            className="mx-auto h-10 w-10 text-slate-400"
            aria-hidden="true"
          />
          <p className="mt-3 text-base font-semibold text-slate-800">
            {filter === 'advisory'
              ? copy.noAdvisories
              : filter === 'triage'
                ? copy.noTriages
                : t('saved.empty', {
                    defaultValue: 'No saved advisories or photo checks yet.',
                  })}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {filter !== 'triage' && (
              <Link
                to="/advisory"
                className="km-btn-primary touch-target inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-800"
              >
                <Sprout className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{copy.goAdvisory}</span>
              </Link>
            )}
            {filter !== 'advisory' && (
              <Link
                to="/photo"
                className="touch-target inline-flex items-center justify-center gap-2 rounded-xl border-2 border-emerald-700 bg-white px-5 py-3 text-sm font-bold text-emerald-900 hover:bg-emerald-50"
              >
                <Camera className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{copy.goPhoto}</span>
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Saved Items List */}
      {!loading && timelineItems.length > 0 && (
        <div className="space-y-4">
          {timelineItems.map((item) => {
            const isExpanded = Boolean(expandedIds[item.id]);
            const isConfirmingDelete = confirmDeleteId === item.id;
            const isItemSpeaking = speaking && speakingItemId === item.id;
            const cropLabel = t(`crops.${item.data.crop}`, {
              defaultValue: item.data.crop,
            });
            const formattedDate = formatSavedTimestamp(item.createdAt, lang);

            if (item.type === 'advisory') {
              const adv = item.data;
              const totalActions = adv.actions.length;
              const doneCount = item.doneActionIds.filter((doneId) =>
                adv.actions.some((a) => a.id === doneId)
              ).length;
              const decisions = renderDecisionBadges(adv);
              const shareTitle = `${t('common.app_name', { defaultValue: 'KisanMitra' })} — ${cropLabel} (${item.districtName})`;
              const shareText = buildAdvisoryShareText(item, cropLabel, {
                irrigation: `${t('advisory.irrigation_label')}: ${decisions.irrigationText}`,
                spray: `${t('advisory.spray_label')}: ${decisions.sprayText}`,
                rain: `${t('advisory.rain_label')}: ${decisions.rainText}`,
              });

              return (
                <article
                  key={item.id}
                  aria-label={`${copy.advisoryTag}: ${cropLabel}`}
                  className={cardSurfaceClass}
                >
                  {/* Top Metadata Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                        <Sprout className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{cropLabel}</span>
                      </span>

                      {item.districtName && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{item.districtName}</span>
                        </span>
                      )}

                      {totalActions > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                            doneCount === totalActions
                              ? 'bg-emerald-700 text-white'
                              : 'bg-amber-100 text-amber-950'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {doneCount}/{totalActions} {copy.doneBadgeSuffix}
                          </span>
                        </span>
                      )}

                      {adv.isDemo && (
                        <span className="rounded-full bg-purple-100 px-2.5 py-1 text-xs font-semibold text-purple-900">
                          {copy.demoTag}
                        </span>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${getConfidenceBadgeClasses(
                        adv.uncertainty.confidence,
                        a11y.highContrast
                      )}`}
                    >
                      {t('common.confidence', { defaultValue: 'Confidence' })}:{' '}
                      {getConfidenceLabel(adv.uncertainty.confidence)}
                    </span>
                  </div>

                  {/* Timestamp & Stage */}
                  <p className="km-text-muted mt-2 text-xs text-slate-600">
                    {t('saved.saved_on', { defaultValue: 'Saved on' })} {formattedDate} •{' '}
                    {copy.stageLabel}: {adv.stage.name} ({adv.stage.daysAfterSowing}{' '}
                    {copy.daysLabel})
                  </p>

                  {/* Summary */}
                  <h2 className="mt-2.5 text-lg font-bold leading-snug">{adv.headline}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                    {adv.spokenSummary}
                  </p>

                  {/* Quick Decisions Strip */}
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                      <span className="font-semibold text-slate-600">
                        {t('advisory.irrigation_label', { defaultValue: 'Irrigation' })}:
                      </span>{' '}
                      <span className="font-bold text-slate-900">
                        {decisions.irrigationText}
                      </span>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                      <span className="font-semibold text-slate-600">
                        {t('advisory.spray_label', { defaultValue: 'Spray Window' })}:
                      </span>{' '}
                      <span className="font-bold text-slate-900">{decisions.sprayText}</span>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                      <span className="font-semibold text-slate-600">
                        {t('advisory.rain_label', { defaultValue: 'Heavy Rain Status' })}:
                      </span>{' '}
                      <span className="font-bold text-slate-900">{decisions.rainText}</span>
                    </div>
                  </div>

                  {/* Always-visible source, date & officer confirmation summary */}
                  <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-700">
                    {adv.sources.length > 0 && (
                      <p>
                        <span className="font-semibold">{t('common.source')}:</span>{' '}
                        {adv.sources.map((s) => `${s.name} (${s.date})`).join(' • ')}
                      </p>
                    )}
                    <p className="mt-1 font-medium text-amber-950">
                      {adv.expertConfirmNote} • {adv.referral.phone}
                    </p>
                  </div>

                  {/* Action Controls & Delete Confirmation */}
                  <SavedCardControls
                    cropLabel={cropLabel}
                    isExpanded={isExpanded}
                    isConfirmingDelete={isConfirmingDelete}
                    isItemSpeaking={isItemSpeaking}
                    isDeleting={deletingId === item.id}
                    ttsSupported={ttsSupported}
                    shareTitle={shareTitle}
                    shareText={shareText}
                    copy={copy}
                    onToggleExpand={() => toggleExpanded(item.id)}
                    onReadAloud={() => handleReadAloud(item)}
                    onRequestDelete={() =>
                      setConfirmDeleteId((curr) => (curr === item.id ? null : item.id))
                    }
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => {
                      void handleConfirmDelete(item);
                    }}
                  />

                  {/* Expanded Full Details */}
                  {isExpanded && (
                    <div className="mt-4 space-y-4 border-t border-slate-200 pt-4">
                      {/* Timing note */}
                      <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-950">
                        <span className="font-bold">
                          {t('advisory.timing_label', { defaultValue: 'Stage Timing' })}:{' '}
                        </span>
                        <span>{adv.decisions.timingNote}</span>
                      </div>

                      {/* Recommended Actions with Interactive Done Checkboxes */}
                      {adv.actions.length > 0 && (
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {t('advisory.actions_title', {
                              defaultValue: 'Recommended Actions',
                            })}
                          </h3>
                          <ul className="mt-2 space-y-2">
                            {adv.actions.map((action) => {
                              const isDone = item.doneActionIds.includes(action.id);
                              return (
                                <li
                                  key={action.id}
                                  className={`rounded-xl border p-3 ${
                                    isDone
                                      ? 'border-emerald-300 bg-emerald-50/70'
                                      : 'border-slate-200 bg-white'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0 flex-1">
                                      <p
                                        className={`text-sm font-bold ${
                                          isDone ? 'line-through text-slate-600' : 'text-slate-900'
                                        }`}
                                      >
                                        {action.title}
                                      </p>
                                      <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                                        {action.detail}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      aria-pressed={isDone}
                                      onClick={() => {
                                        void handleToggleActionDone(item, action.id);
                                      }}
                                      className={`touch-target inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                                        isDone
                                          ? 'border-emerald-700 bg-emerald-700 text-white'
                                          : 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-emerald-50'
                                      }`}
                                    >
                                      {isDone ? (
                                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                                      ) : (
                                        <Circle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                      )}
                                      <span>
                                        {isDone
                                          ? t('common.marked_done', {
                                              defaultValue: 'Marked Done',
                                            })
                                          : t('common.mark_done', {
                                              defaultValue: 'Mark as Done',
                                            })}
                                      </span>
                                    </button>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}

                      {/* Reasons */}
                      {adv.reasons.length > 0 && (
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {t('advisory.reasons_title', {
                              defaultValue: 'Why This Advice',
                            })}
                          </h3>
                          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-800">
                            {adv.reasons.map((reason, idx) => (
                              <li key={`${item.id}-reason-${idx}`}>{reason}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Sources, Uncertainty & Validation */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2">
                        <p className="font-bold text-slate-900">
                          {t('advisory.sources_title', {
                            defaultValue: 'Data Sources & Dates',
                          })}
                        </p>
                        <ul className="space-y-1.5 text-slate-800">
                          {adv.sources.map((src, idx) => (
                            <li key={`${item.id}-src-${idx}`}>
                              <span className="font-semibold">{src.name}</span> — {src.date}
                              {src.note ? ` (${src.note})` : ''}
                              {src.validatedBy ? (
                                <div className="mt-0.5 font-medium text-amber-900">
                                  {t('advisory.validated_by', {
                                    defaultValue: 'Rule Validation',
                                  })}
                                  : {src.validatedBy}
                                </div>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                        <p className="pt-1 text-slate-800">
                          <span className="font-semibold">
                            {t('advisory.uncertainty_title', {
                              defaultValue: 'Uncertainty & Confidence',
                            })}
                            :
                          </span>{' '}
                          {getConfidenceLabel(adv.uncertainty.confidence)} —{' '}
                          {adv.uncertainty.label}
                        </p>
                        {adv.usedFallback && (
                          <p className="font-medium text-slate-700">{copy.fallbackTag}</p>
                        )}
                      </div>

                      {/* Mandatory Human Expert Referral */}
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-slate-900">
                        <p className="font-bold">{adv.referral.name}</p>
                        <p className="mt-1 leading-relaxed">{adv.expertConfirmNote}</p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <a
                            href={`tel:${adv.referral.phone.replace(/[^0-9+]/g, '')}`}
                            className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
                          >
                            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              {t('common.call_now', {
                                defaultValue: 'Call 1800-180-1551',
                              })}
                            </span>
                          </a>
                          <span className="text-slate-700">{adv.referral.note}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            }

            // Saved Photo Triage Card
            const tri = item.data;
            const shareTitle = `${t('common.app_name', { defaultValue: 'KisanMitra' })} — ${t(
              'photo.title',
              { defaultValue: 'Crop Photo Check' }
            )} (${cropLabel})`;
            const shareText = buildTriageShareText(item, cropLabel);

            return (
              <article
                key={item.id}
                aria-label={`${copy.preliminaryTag}: ${cropLabel}`}
                className={cardSurfaceClass}
              >
                {/* Mandatory Preliminary Warning Banner */}
                <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
                  <ShieldAlert
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-800"
                    aria-hidden="true"
                  />
                  <span>
                    {tri.preliminaryBanner ||
                      t('photo.preliminary_banner', {
                        defaultValue:
                          'Preliminary visual aid only — NOT a diagnosis. Always verify before taking action.',
                      })}
                  </span>
                </div>

                {/* Main Row with Thumbnail */}
                <div className="flex items-start gap-3.5">
                  {item.thumbnailDataUrl ? (
                    <img
                      src={item.thumbnailDataUrl}
                      alt={`${cropLabel} ${copy.preliminaryTag}`}
                      className="h-20 w-20 shrink-0 rounded-xl border border-slate-300 object-cover"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-emerald-50 text-emerald-700"
                    >
                      <Camera className="h-8 w-8" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-900">
                          <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{cropLabel}</span>
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
                          {copy.preliminaryTag}
                        </span>
                        {tri.isDemo && (
                          <span className="rounded-full bg-purple-100 px-2.5 py-1 text-xs font-semibold text-purple-900">
                            {copy.demoTag}
                          </span>
                        )}
                      </div>

                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${getConfidenceBadgeClasses(
                          tri.uncertainty.confidence,
                          a11y.highContrast
                        )}`}
                      >
                        {t('common.confidence', { defaultValue: 'Confidence' })}:{' '}
                        {getConfidenceLabel(tri.uncertainty.confidence)}
                      </span>
                    </div>

                    <p className="km-text-muted mt-1.5 text-xs text-slate-600">
                      {t('saved.saved_on', { defaultValue: 'Saved on' })} {formattedDate}
                    </p>

                    {/* Top Possible Issues Preview */}
                    {tri.possible_issues.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {tri.possible_issues.slice(0, 2).map((issue, idx) => (
                          <div
                            key={`${item.id}-preview-issue-${idx}`}
                            className="flex items-center justify-between gap-2 text-sm"
                          >
                            <span className="truncate font-bold text-slate-900">
                              {issue.name}
                            </span>
                            <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800">
                              {Math.round(issue.confidence * 100)}%
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Controls & Delete Confirmation */}
                <SavedCardControls
                  cropLabel={cropLabel}
                  isExpanded={isExpanded}
                  isConfirmingDelete={isConfirmingDelete}
                  isItemSpeaking={isItemSpeaking}
                  isDeleting={deletingId === item.id}
                  ttsSupported={ttsSupported}
                  shareTitle={shareTitle}
                  shareText={shareText}
                  copy={copy}
                  onToggleExpand={() => toggleExpanded(item.id)}
                  onReadAloud={() => handleReadAloud(item)}
                  onRequestDelete={() =>
                    setConfirmDeleteId((curr) => (curr === item.id ? null : item.id))
                  }
                  onCancelDelete={() => setConfirmDeleteId(null)}
                  onConfirmDelete={() => {
                    void handleConfirmDelete(item);
                  }}
                />

                {/* Expanded Triage Full Details */}
                {isExpanded && (
                  <div className="mt-4 space-y-4 border-t border-slate-200 pt-4">
                    {/* Possible Issues */}
                    {tri.possible_issues.length > 0 && (
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {t('photo.possible_issues', {
                            defaultValue: 'Possible Issues (Preliminary)',
                          })}
                        </h3>
                        <ul className="mt-2 space-y-2.5">
                          {tri.possible_issues.map((issue, idx) => {
                            const pct = Math.max(
                              0,
                              Math.min(100, Math.round(issue.confidence * 100))
                            );
                            return (
                              <li
                                key={`${item.id}-issue-${idx}`}
                                className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sm font-bold text-slate-900">
                                    {issue.name}
                                  </span>
                                  <span className="text-xs font-bold text-slate-800">
                                    {t('photo.confidence_label', {
                                      defaultValue: 'Visual Match Confidence',
                                    })}
                                    : {pct}%
                                  </span>
                                </div>
                                <div
                                  role="progressbar"
                                  aria-valuenow={pct}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-label={issue.name}
                                  className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200"
                                >
                                  <div
                                    className="h-full rounded-full bg-emerald-700"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                                  <span className="font-semibold">
                                    {t('photo.symptoms_label', {
                                      defaultValue: 'Visible Symptoms',
                                    })}
                                    :
                                  </span>{' '}
                                  {issue.visible_symptoms}
                                </p>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}

                    {/* General Care Steps */}
                    {tri.general_care_steps.length > 0 && (
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {t('photo.care_steps', {
                            defaultValue: 'General Field Care Steps',
                          })}
                        </h3>
                        <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-slate-800">
                          {tri.general_care_steps.map((step, idx) => (
                            <li key={`${item.id}-care-${idx}`}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* Sources & Uncertainty */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
                      <p className="font-bold text-slate-900">
                        {t('common.source', { defaultValue: 'Source' })} &{' '}
                        {t('common.confidence', { defaultValue: 'Confidence' })}
                      </p>
                      {tri.sources.map((src, idx) => (
                        <p key={`${item.id}-tsrc-${idx}`} className="text-slate-800">
                          <span className="font-semibold">{src.name}</span> — {src.date}
                          {src.note ? ` (${src.note})` : ''}
                        </p>
                      ))}
                      <p className="text-slate-800">
                        <span className="font-semibold">
                          {getConfidenceLabel(tri.uncertainty.confidence)}:
                        </span>{' '}
                        {tri.uncertainty.label}
                      </p>
                    </div>

                    {/* Mandatory Expert Referral */}
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-slate-900">
                      <p className="font-bold">
                        {t('photo.expert_referral_title', {
                          defaultValue: 'Confirm with KVK / Agriculture Officer',
                        })}
                      </p>
                      <p className="mt-1 leading-relaxed">{tri.expert_contact_hint}</p>
                      <p className="mt-1 leading-relaxed text-slate-700">
                        {t('photo.always_confirm', {
                          defaultValue:
                            'Do not spray chemicals solely from a photo check. Show the leaf or plant sample to your local agriculture officer or call 1800-180-1551.',
                        })}
                      </p>
                      <div className="mt-2.5">
                        <a
                          href="tel:18001801551"
                          className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
                        >
                          <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            {t('common.call_now', {
                              defaultValue: 'Call 1800-180-1551',
                            })}
                          </span>
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Saved;
