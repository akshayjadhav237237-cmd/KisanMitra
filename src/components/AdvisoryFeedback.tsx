import { useState, useEffect, type FormEvent, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { ThumbsUp, ThumbsDown, Check, Lock } from 'lucide-react';
import { recordImpactEvent } from '../lib/db';
import { useApp } from '../context/AppContext';
import type { LanguageCode } from '../types/contract';

export interface AdvisoryFeedbackProps {
  advisoryId: string;
}

interface StoredFeedbackEntry {
  vote: 'yes' | 'no';
  note?: string;
  savedAt: string;
}

const FEEDBACK_STORAGE_KEY = 'kisanmitra-advisory-feedback';

const COPY: Record<
  LanguageCode,
  {
    stepHint: string;
    selectedYesHint: string;
    selectedNoHint: string;
    selectRequired: string;
    savingsLabel: string;
    saveFeedbackBtn: string;
    localPrivacyNote: string;
    recordedVoteYes: string;
    recordedVoteNo: string;
    recordedNoteLabel: string;
    saveError: string;
  }
> = {
  en: {
    stepHint: 'Select Yes or No, optionally note any input saved below, then tap Save Feedback.',
    selectedYesHint: 'Selected: Yes — add optional note below or tap Save Feedback.',
    selectedNoHint: 'Selected: No — add optional note below or tap Save Feedback.',
    selectRequired: 'Please tap Yes or No first before saving.',
    savingsLabel: 'Estimated input saved (optional, self-reported — e.g. 1 irrigation skipped / 150 L)',
    saveFeedbackBtn: 'Save Feedback',
    localPrivacyNote:
      'Responses stay only on your device as anonymized self-reports. Estimates are for your own tracking and are never guaranteed savings or yield claims.',
    recordedVoteYes: 'Marked helpful (Yes)',
    recordedVoteNo: 'Marked not helpful (No)',
    recordedNoteLabel: 'Self-reported note',
    saveError: 'Could not save feedback locally. Please try again.',
  },
  hi: {
    stepHint: 'हाँ या नहीं चुनें, चाहें तो नीचे बचत लिखें, फिर प्रतिक्रिया सहेजें दबाएँ।',
    selectedYesHint: 'चयनित: हाँ — चाहें तो नोट लिखें या प्रतिक्रिया सहेजें दबाएँ।',
    selectedNoHint: 'चयनित: नहीं — चाहें तो नोट लिखें या प्रतिक्रिया सहेजें दबाएँ।',
    selectRequired: 'सहेजने से पहले कृपया ऊपर हाँ या नहीं चुनें।',
    savingsLabel: 'अनुमानित बचत (वैकल्पिक, स्व-रिपोर्ट — जैसे 1 सिंचाई रोकी / 150 लीटर)',
    saveFeedbackBtn: 'प्रतिक्रिया सहेजें',
    localPrivacyNote:
      'आपका जवाब केवल आपके फ़ोन में गुमनाम स्व-रिपोर्ट के रूप में रहता है। यह केवल व्यक्तिगत रिकॉर्ड है — उपज या बचत की कोई गारंटी नहीं है।',
    recordedVoteYes: 'उपयोगी के रूप में दर्ज (हाँ)',
    recordedVoteNo: 'अनुपयोगी के रूप में दर्ज (नहीं)',
    recordedNoteLabel: 'स्व-रिपोर्ट नोट',
    saveError: 'फ़ीडबैक सहेजा नहीं जा सका। कृपया फिर प्रयास करें।',
  },
  mr: {
    stepHint: 'होय किंवा नाही निवडा, हवे असल्यास खाली बचत नोंदवा आणि अभिप्राय जतन करा दाबा.',
    selectedYesHint: 'निवडले: होय — ऐच्छिक टीप लिहा किंवा अभिप्राय जतन करा दाबा.',
    selectedNoHint: 'निवडले: नाही — ऐच्छिक टीप लिहा किंवा अभिप्राय जतन करा दाबा.',
    selectRequired: 'जतन करण्यापूर्वी कृपया वर होय किंवा नाही निवडा.',
    savingsLabel: 'अंदाजे बचत (ऐच्छिक, स्व-नोंद — उदा. 1 पाणी देणे टाळले / 150 लिटर)',
    saveFeedbackBtn: 'अभिप्राय जतन करा',
    localPrivacyNote:
      'तुमचा प्रतिसाद फक्त तुमच्या डिव्हाइसवर अनामिक स्व-नोंद म्हणून राहतो. हे फक्त वैयक्तिक नोंदीसाठी आहे — उत्पादन किंवा बचतीची कोणतीही हमी नाही.',
    recordedVoteYes: 'उपयुक्त म्हणून नोंदवले (होय)',
    recordedVoteNo: 'उपयुक्त नाही म्हणून नोंदवले (नाही)',
    recordedNoteLabel: 'स्व-नोंदवलेली टीप',
    saveError: 'अभिप्राय स्थानिक पातळीवर जतन करता आला नाही. कृपया पुन्हा प्रयत्न करा.',
  },
};

function readStoredFeedback(advisoryId: string): StoredFeedbackEntry | null {
  try {
    const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, StoredFeedbackEntry>;
    return parsed[advisoryId] ?? null;
  } catch {
    return null;
  }
}

function writeStoredFeedback(advisoryId: string, entry: StoredFeedbackEntry): void {
  try {
    const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
    const parsed: Record<string, StoredFeedbackEntry> = raw
      ? (JSON.parse(raw) as Record<string, StoredFeedbackEntry>)
      : {};
    parsed[advisoryId] = entry;
    window.localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota or private browsing errors; IndexedDB remains authoritative.
  }
}

export function AdvisoryFeedback({ advisoryId }: AdvisoryFeedbackProps): ReactElement {
  const { t } = useTranslation();
  const { language, a11y } = useApp();
  const lang: LanguageCode = language === 'hi' || language === 'mr' ? language : 'en';
  const copy = COPY[lang];

  const [selectedVote, setSelectedVote] = useState<'yes' | 'no' | null>(null);
  const [savingsNote, setSavingsNote] = useState('');
  const [submitted, setSubmitted] = useState<StoredFeedbackEntry | null>(() =>
    readStoredFeedback(advisoryId)
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const existing = readStoredFeedback(advisoryId);
    setSubmitted(existing);
    setSelectedVote(existing?.vote ?? null);
    setSavingsNote(existing?.note ?? '');
    setErrorMsg(null);
    setSubmitting(false);
  }, [advisoryId]);

  const cardBorderClass = a11y.highContrast
    ? 'border-2 border-slate-900 bg-white'
    : 'border border-slate-200 bg-white shadow-sm';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (submitted || submitting) return;

    if (!selectedVote) {
      setErrorMsg(copy.selectRequired);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const trimmedNote = savingsNote.trim();
    const eventName = selectedVote === 'yes' ? 'helpfulYes' : 'helpfulNo';

    try {
      await recordImpactEvent(eventName, trimmedNote || undefined);
      const entry: StoredFeedbackEntry = {
        vote: selectedVote,
        note: trimmedNote || undefined,
        savedAt: new Date().toISOString(),
      };
      writeStoredFeedback(advisoryId, entry);
      setSubmitted(entry);
    } catch {
      setErrorMsg(copy.saveError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby={`advisory-feedback-title-${advisoryId}`}
      className={`rounded-2xl p-4 sm:p-5 ${cardBorderClass}`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3
          id={`advisory-feedback-title-${advisoryId}`}
          className="text-base font-bold text-slate-900 sm:text-lg"
        >
          {t('impact.feedback_prompt', { defaultValue: 'Did this advisory help?' })}
        </h3>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('common.optional', { defaultValue: 'Optional' })}</span>
        </span>
      </div>

      {submitted ? (
        <div
          role="status"
          className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-emerald-950"
        >
          <div className="flex items-center gap-2 font-semibold">
            <Check className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>
              {t('impact.feedback_thanks', {
                defaultValue: 'Thank you! Saved locally on your device.',
              })}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-emerald-900">
            {submitted.vote === 'yes' ? copy.recordedVoteYes : copy.recordedVoteNo}
            {submitted.note ? ` • ${copy.recordedNoteLabel}: "${submitted.note}"` : ''}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-3 space-y-3.5" noValidate>
          <div className="grid grid-cols-2 gap-3" role="group" aria-label={t('impact.feedback_prompt', { defaultValue: 'Did this advisory help?' })}>
            <button
              type="button"
              onClick={() => {
                setSelectedVote('yes');
                setErrorMsg(null);
              }}
              aria-pressed={selectedVote === 'yes'}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 ${
                selectedVote === 'yes'
                  ? 'border-emerald-800 bg-emerald-700 text-white'
                  : 'border-slate-300 bg-slate-50 text-slate-900 hover:border-emerald-600 hover:bg-emerald-50'
              }`}
            >
              <ThumbsUp className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t('common.yes', { defaultValue: 'Yes' })}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedVote('no');
                setErrorMsg(null);
              }}
              aria-pressed={selectedVote === 'no'}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-amber-600 focus:ring-offset-2 ${
                selectedVote === 'no'
                  ? 'border-amber-900 bg-amber-700 text-white'
                  : 'border-slate-300 bg-slate-50 text-slate-900 hover:border-amber-600 hover:bg-amber-50'
              }`}
            >
              <ThumbsDown className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t('common.no', { defaultValue: 'No' })}</span>
            </button>
          </div>

          <p className="text-xs font-medium text-slate-700">
            {selectedVote === 'yes'
              ? copy.selectedYesHint
              : selectedVote === 'no'
                ? copy.selectedNoHint
                : copy.stepHint}
          </p>

          <div>
            <label
              htmlFor={`savings-note-${advisoryId}`}
              className="block text-sm font-medium text-slate-800"
            >
              {copy.savingsLabel}
            </label>
            <input
              id={`savings-note-${advisoryId}`}
              type="text"
              maxLength={160}
              value={savingsNote}
              onChange={(e) => setSavingsNote(e.target.value)}
              placeholder={t('impact.savings_placeholder', {
                defaultValue:
                  'Estimated input saved (optional, self-reported — e.g. 1 irrigation skipped / 150 L)',
              })}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 ${
              selectedVote
                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                : 'border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200'
            } disabled:cursor-not-allowed disabled:opacity-60`}
          >
            <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {submitting
                ? t('common.loading', { defaultValue: 'Saving...' })
                : savingsNote.trim()
                  ? t('impact.savings_submit', { defaultValue: copy.saveFeedbackBtn })
                  : copy.saveFeedbackBtn}
            </span>
          </button>
        </form>
      )}

      <p className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
        <span>{copy.localPrivacyNote}</span>
      </p>
    </section>
  );
}

export default AdvisoryFeedback;
