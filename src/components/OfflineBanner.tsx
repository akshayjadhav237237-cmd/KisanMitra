import { useEffect, useState } from 'react';
import type * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookmarkCheck, WifiOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { LanguageCode } from '../types/contract';

const OFFLINE_DETAIL_COPY: Record<LanguageCode, string> = {
  en: 'Saved advisories, photo checks, crop calendar, and last cached weather & soil data remain available offline.',
  hi: 'सहेजी गई सलाह, फ़ोटो जाँच, फसल कैलेंडर और अंतिम कैश किया गया मौसम व मिट्टी डेटा ऑफ़लाइन भी उपलब्ध है।',
  mr: 'जतन केलेले सल्ले, फोटो तपासण्या, पीक दिनदर्शिका आणि शेवटची कॅश केलेली हवामान व माती माहिती ऑफलाइनही उपलब्ध आहे.',
};

export function OfflineBanner(): React.JSX.Element | null {
  const { t } = useTranslation();
  const { isOnline, language, a11y } = useApp();
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = (): void => setBrowserOnline(true);
    const onOffline = (): void => setBrowserOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const isOffline = !isOnline || !browserOnline;
  if (!isOffline) {
    return null;
  }

  const lang: LanguageCode = language === 'hi' || language === 'mr' ? language : 'en';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-banner"
      className={
        a11y.highContrast
          ? 'border-y-2 border-black bg-white px-3 py-2.5 text-black'
          : 'border-b-2 border-amber-500 bg-amber-100 px-3 py-2.5 text-slate-950'
      }
    >
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span
            aria-hidden="true"
            className={
              a11y.highContrast
                ? 'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-black bg-black text-yellow-300'
                : 'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-800 text-white'
            }
          >
            <WifiOff className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-snug">
              {t('common.offline_badge', { defaultValue: 'Offline Mode' })}
            </p>
            <p className="mt-0.5 text-xs font-medium leading-relaxed text-slate-900">
              {OFFLINE_DETAIL_COPY[lang]}
            </p>
          </div>
        </div>

        <Link
          to="/saved"
          className={
            a11y.highContrast
              ? 'touch-target inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-black bg-black px-3.5 py-2 text-xs font-bold text-yellow-300'
              : 'touch-target inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-slate-800'
          }
        >
          <BookmarkCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('nav.saved', { defaultValue: 'Saved' })}</span>
        </Link>
      </div>
    </div>
  );
}

export default OfflineBanner;
