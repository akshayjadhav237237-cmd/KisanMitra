import type * as React from 'react';
import { useState } from 'react';
import { FlaskConical, LogOut, MapPin, Sprout } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { DEMO_PROFILES } from '../data/demoData';
import type { LanguageCode } from '../types/contract';

export function DemoBanner(): React.JSX.Element | null {
  const { t } = useTranslation();
  const {
    demoMode,
    demoProfileId,
    enableDemoMode,
    disableDemoMode,
    language,
    a11y,
  } = useApp();
  const [switching, setSwitching] = useState(false);

  if (!demoMode) {
    return null;
  }

  const lang: LanguageCode =
    language === 'hi' || language === 'mr' ? language : 'en';

  const bannerHeadline = t('demo.active_banner', {
    defaultValue: 'DEMO MODE — Sample Cached Data (Not Live Field Data)',
  });

  const switchLabel = t('demo.switch_profile', {
    defaultValue: 'Switch Sample Profile',
  });

  const exitLabel = t('demo.exit_demo', {
    defaultValue: 'Exit Demo Mode',
  });

  const handleSelectProfile = async (profileId: string): Promise<void> => {
    if (switching || profileId === demoProfileId) {
      return;
    }
    setSwitching(true);
    try {
      await enableDemoMode(profileId);
    } finally {
      setSwitching(false);
    }
  };

  const handleExitDemo = async (): Promise<void> => {
    if (switching) {
      return;
    }
    setSwitching(true);
    try {
      await disableDemoMode();
    } finally {
      setSwitching(false);
    }
  };

  return (
    <section
      role="region"
      aria-label={t('common.demo_badge', { defaultValue: 'Demo Mode' })}
      className={`w-full px-3 py-3 text-white shadow-md sm:px-4 ${
        a11y.highContrast
          ? 'border-b-4 border-yellow-300 bg-indigo-950'
          : 'border-b-2 border-purple-400 bg-gradient-to-r from-indigo-950 via-purple-900 to-indigo-950'
      }`}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-700/90 text-amber-300 ring-1 ring-purple-300/60">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-wide text-white sm:text-base">
                {bannerHeadline}
              </p>
              {lang !== 'en' && (
                <p className="mt-0.5 text-xs font-medium text-purple-100">
                  {t('demo.sample_notice')}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={switching}
            onClick={() => {
              void handleExitDemo();
            }}
            className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-purple-200 bg-purple-950/90 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-purple-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{exitLabel}</span>
          </button>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-purple-100">
            <MapPin className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{switchLabel}</span>
          </span>

          <div
            role="group"
            aria-label={switchLabel}
            className="flex flex-wrap gap-2"
          >
            {DEMO_PROFILES.map((bundle) => {
              const isSelected = bundle.id === demoProfileId;
              return (
                <button
                  key={bundle.id}
                  type="button"
                  disabled={switching}
                  aria-pressed={isSelected}
                  onClick={() => {
                    void handleSelectProfile(bundle.id);
                  }}
                  className={`inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 px-3.5 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:cursor-not-allowed disabled:opacity-60 ${
                    isSelected
                      ? 'border-amber-200 bg-amber-300 text-slate-950 shadow-sm'
                      : 'border-purple-400/70 bg-purple-900/75 text-white hover:border-purple-200 hover:bg-purple-800'
                  }`}
                >
                  <Sprout className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{bundle.label[lang] ?? bundle.label.en}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export default DemoBanner;
