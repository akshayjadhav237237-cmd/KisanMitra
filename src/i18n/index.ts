import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getSetting, setSetting } from '../lib/db';
import type { LanguageCode, SpeechLocale } from '../types/contract';
import en from './locales/en.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';

const STORAGE_KEY = 'kisanmitra_lang';

const SPEECH_LOCALES: Record<LanguageCode, SpeechLocale> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

export interface LanguageOption {
  code: LanguageCode;
  speechLocale: SpeechLocale;
  nativeLabel: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: 'en', speechLocale: 'en-IN', nativeLabel: 'English' },
  { code: 'hi', speechLocale: 'hi-IN', nativeLabel: 'हिन्दी' },
  { code: 'mr', speechLocale: 'mr-IN', nativeLabel: 'मराठी' },
] as const;

export function isSupportedLanguage(value: unknown): value is LanguageCode {
  return value === 'en' || value === 'hi' || value === 'mr';
}

function readLocalLanguage(): LanguageCode | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isSupportedLanguage(saved)) {
        return saved;
      }
    }
  } catch {
    // Ignore storage access restrictions
  }
  return null;
}

function writeLocalLanguage(lang: LanguageCode): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, lang);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

function applyDocumentLang(lang: LanguageCode): void {
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = lang;
    }
  } catch {
    // Ignore non-DOM environments
  }
}

const resources = {
  en: { translation: en },
  hi: { translation: hi },
  mr: { translation: mr },
};

let initSyncDone = false;
let initDbPromise: Promise<typeof i18n> | null = null;
let manualLanguageOverride = false;

function ensureSyncInit(): void {
  if (initSyncDone && i18n.isInitialized) {
    return;
  }

  const initialLang = readLocalLanguage() ?? 'en';
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources,
      lng: initialLang,
      fallbackLng: 'en',
      supportedLngs: ['en', 'hi', 'mr'],
      interpolation: {
        escapeValue: false,
      },
      react: {
        useSuspense: false,
      },
    });
  }

  applyDocumentLang(initialLang);
  initSyncDone = true;
}

// Initialize synchronously on module load so translations work on first render
ensureSyncInit();

export function initI18n(): Promise<typeof i18n> {
  ensureSyncInit();

  if (initDbPromise) {
    return initDbPromise;
  }

  initDbPromise = (async () => {
    try {
      const dbLang = await getSetting<LanguageCode>('language');
      if (
        !manualLanguageOverride &&
        isSupportedLanguage(dbLang) &&
        dbLang !== i18n.language
      ) {
        await i18n.changeLanguage(dbLang);
        writeLocalLanguage(dbLang);
        applyDocumentLang(dbLang);
      } else if (!dbLang && isSupportedLanguage(i18n.language)) {
        await setSetting('language', i18n.language);
      }
    } catch {
      // IndexedDB unavailable or not yet opened; localStorage/default stays active
    }
    return i18n;
  })();

  return initDbPromise;
}

export async function changeAppLanguage(lang: LanguageCode): Promise<void> {
  ensureSyncInit();
  const nextLang: LanguageCode = isSupportedLanguage(lang) ? lang : 'en';
  manualLanguageOverride = true;

  if (i18n.language !== nextLang) {
    await i18n.changeLanguage(nextLang);
  }
  writeLocalLanguage(nextLang);
  applyDocumentLang(nextLang);

  try {
    await setSetting('language', nextLang);
  } catch {
    // Allow language switch even if IndexedDB is blocked
  }
}

export function getSpeechLocale(lang: LanguageCode): SpeechLocale {
  return SPEECH_LOCALES[lang] ?? 'en-IN';
}

export default i18n;
