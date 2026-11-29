import type * as React from 'react';
import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export function InstallPrompt(): React.JSX.Element | null {
  const { t } = useTranslation();
  const { a11y } = useApp();
  const hc = a11y.highContrast;
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => { window.removeEventListener('beforeinstallprompt', handler); };
  }, []);

  if (!deferredPrompt || dismissed) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    if (result.outcome === 'accepted' || result.outcome === 'dismissed') {
      setDeferredPrompt(null);
    }
  };

  return (
    <div
      role="banner"
      className={`flex items-center justify-between gap-3 px-4 py-3 text-sm ${
        hc
          ? 'border-b-2 border-black bg-yellow-200 text-black'
          : 'border-b border-emerald-200 bg-emerald-50 text-emerald-950'
      }`}
    >
      <div className="flex items-center gap-2 font-semibold">
        <Download className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden={true} />
        <span>{t('pwa.install_title', { defaultValue: 'Install KisanMitra on your phone for offline use' })}</span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => { void handleInstall(); }}
          className={`touch-target inline-flex min-h-[48px] items-center rounded-xl px-3.5 py-2 text-sm font-bold cursor-pointer ${
            hc
              ? 'border-2 border-black bg-black text-yellow-200'
              : 'bg-emerald-700 text-white hover:bg-emerald-800'
          }`}
        >
          {t('pwa.install_cta', { defaultValue: 'Install' })}
        </button>
        <button
          type="button"
          aria-label={t('pwa.install_dismiss', { defaultValue: 'Dismiss install prompt' })}
          onClick={() => setDismissed(true)}
          className="touch-target inline-flex min-h-[48px] items-center justify-center rounded-xl p-2 text-slate-500 hover:text-slate-800 cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden={true} />
        </button>
      </div>
    </div>
  );
}

export default InstallPrompt;
