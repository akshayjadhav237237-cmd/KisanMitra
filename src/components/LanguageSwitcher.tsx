import type * as React from 'react';
import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import {
  changeAppLanguage,
  isSupportedLanguage,
  LANGUAGE_OPTIONS,
} from '../i18n';
import type { LanguageCode } from '../types/contract';

export interface LanguageSwitcherProps {
  compact?: boolean;
}

export function LanguageSwitcher({
  compact = false,
}: LanguageSwitcherProps): React.JSX.Element {
  const { t, i18n } = useTranslation();
  const { language, setLanguage, a11y } = useApp();

  const currentLanguage: LanguageCode = isSupportedLanguage(language)
    ? language
    : isSupportedLanguage(i18n.language)
      ? i18n.language
      : 'en';

  const highContrast = Boolean(a11y?.highContrast);

  const handleSelect = async (nextLang: LanguageCode): Promise<void> => {
    if (nextLang === currentLanguage) {
      return;
    }
    await changeAppLanguage(nextLang);
    await setLanguage(nextLang);
  };

  return (
    <div
      role="group"
      aria-label={t('onboarding.step_language')}
      className={
        compact
          ? `inline-flex items-center gap-1 rounded-full p-1 shadow-sm ${
              highContrast
                ? 'border-2 border-slate-950 bg-white'
                : 'border border-emerald-200 bg-white/95'
            }`
          : 'flex flex-wrap items-center gap-2'
      }
    >
      {!compact && (
        <span
          className={`inline-flex items-center justify-center rounded-lg p-2 ${
            highContrast
              ? 'border-2 border-slate-950 bg-slate-900 text-white'
              : 'bg-emerald-100 text-emerald-800'
          }`}
          aria-hidden="true"
        >
          <Languages className="h-5 w-5" />
        </span>
      )}

      {LANGUAGE_OPTIONS.map((option) => {
        const isActive = currentLanguage === option.code;

        const baseClass =
          'inline-flex items-center justify-center font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 cursor-pointer select-none';

        const sizeClass = compact
          ? 'min-h-[48px] min-w-[48px] rounded-full px-3 py-2 text-xs sm:text-sm'
          : 'min-h-[48px] min-w-[84px] rounded-xl border-2 px-4 py-2.5 text-base';

        const stateClass = isActive
          ? highContrast
            ? 'bg-slate-950 text-white border-slate-950 shadow-sm'
            : 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
          : compact
            ? highContrast
              ? 'bg-white text-slate-950 hover:bg-slate-100 border border-slate-900'
              : 'bg-transparent text-slate-800 hover:bg-emerald-50 border border-transparent'
            : highContrast
              ? 'bg-white text-slate-950 border-slate-900 hover:bg-slate-100'
              : 'bg-white text-slate-900 border-slate-300 hover:border-emerald-500 hover:bg-emerald-50';

        return (
          <button
            key={option.code}
            type="button"
            lang={option.code}
            aria-pressed={isActive}
            onClick={() => {
              void handleSelect(option.code);
            }}
            className={`${baseClass} ${sizeClass} ${stateClass}`}
          >
            {option.nativeLabel}
          </button>
        );
      })}
    </div>
  );
}

export default LanguageSwitcher;
