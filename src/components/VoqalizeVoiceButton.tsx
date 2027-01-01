import { lazy, Suspense, useState, type ReactElement } from 'react';
import { Loader2, PhoneCall } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { LanguageCode } from '../types/contract';

const VoqalizeVoiceModal = lazy(() => import('./VoqalizeVoiceModal'));

const FAB_LABELS: Record<LanguageCode, { label: string; aria: string }> = {
  en: { label: 'Live Voice', aria: 'Open KisanMitra Live Voice (Voqalize)' },
  hi: { label: 'लाइव आवाज़', aria: 'किसानमित्र लाइव वॉइस (Voqalize) खोलें' },
  mr: { label: 'लाइव्ह आवाज', aria: 'किसानमित्र लाइव्ह व्हॉइस (Voqalize) उघडा' },
};

export function VoqalizeVoiceButton(): ReactElement {
  const { language, a11y } = useApp();
  const [open, setOpen] = useState(false);

  const lang: LanguageCode = language === 'hi' || language === 'mr' ? language : 'en';
  const copy = FAB_LABELS[lang];
  const hc = a11y.highContrast;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={copy.aria}
          className={
            hc
              ? 'fixed bottom-24 right-4 z-50 inline-flex min-h-[52px] items-center gap-2 rounded-full border-2 border-black bg-yellow-300 px-4 py-3 text-sm font-extrabold text-black shadow-lg cursor-pointer'
              : 'fixed bottom-24 right-4 z-50 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-lg ring-2 ring-white hover:bg-emerald-800 cursor-pointer'
          }
        >
          <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{copy.label}</span>
        </button>
      )}

      {open && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
              <div className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-emerald-950 shadow-lg">
                <Loader2 className="h-5 w-5 animate-spin text-emerald-700" aria-hidden="true" />
                <span>Voqalize...</span>
              </div>
            </div>
          }
        >
          <VoqalizeVoiceModal onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}

export default VoqalizeVoiceButton;
