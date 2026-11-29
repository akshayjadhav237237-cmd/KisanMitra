import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import i18next from 'i18next';
import { DEMO_PROFILES } from '../data/demoData';
import { fetchAdvisory, fetchSoil, fetchWeather } from '../lib/api';
import {
  clearAllData,
  getCachedData,
  getProfile,
  getSetting,
  listAdvisories,
  saveProfile,
  setCachedData,
  setSetting,
} from '../lib/db';
import type {
  A11yPreferences,
  AdvisoryResponse,
  DemoProfileBundle,
  FarmerProfile,
  LanguageCode,
  SoilResponse,
  WeatherResponse,
} from '../types/contract';

export interface AppContextValue {
  ready: boolean;
  profile: FarmerProfile | null;
  setProfile: (profile: FarmerProfile) => Promise<void>;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  a11y: A11yPreferences;
  setA11y: (prefs: A11yPreferences) => Promise<void>;
  isOnline: boolean;
  demoMode: boolean;
  demoProfileId: string;
  enableDemoMode: (profileId?: string) => Promise<void>;
  disableDemoMode: () => Promise<void>;
  weather: WeatherResponse | null;
  soil: SoilResponse | null;
  advisory: AdvisoryResponse | null;
  loadingData: boolean;
  dataError: string | null;
  refreshConditions: () => Promise<void>;
  generateAdvisory: () => Promise<AdvisoryResponse | null>;
  resetAllAppData: () => Promise<void>;
}

const DEFAULT_A11Y: A11yPreferences = {
  largeText: false,
  highContrast: false,
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

function resolveDemoBundle(profileId?: string): DemoProfileBundle {
  if (!DEMO_PROFILES || DEMO_PROFILES.length === 0) {
    throw new Error('No demo profiles configured');
  }
  return DEMO_PROFILES.find((item) => item.id === profileId) ?? DEMO_PROFILES[0];
}

function applyHtmlPreferences(lang: LanguageCode, a11y: A11yPreferences): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dataset.textSize = a11y.largeText ? 'large' : 'normal';
  document.documentElement.dataset.contrast = a11y.highContrast ? 'high' : 'normal';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [savedProfile, setSavedProfile] = useState<FarmerProfile | null>(null);
  const [language, setLanguageState] = useState<LanguageCode>('en');
  const [a11y, setA11yState] = useState<A11yPreferences>(DEFAULT_A11Y);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [demoMode, setDemoMode] = useState(false);
  const [demoProfileId, setDemoProfileId] = useState<string>(
    () => DEMO_PROFILES[0]?.id ?? 'dhule-cotton',
  );
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [soil, setSoil] = useState<SoilResponse | null>(null);
  const [advisory, setAdvisory] = useState<AdvisoryResponse | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const activeDemoBundle = useMemo(
    () => resolveDemoBundle(demoProfileId),
    [demoProfileId],
  );

  const effectiveProfile = useMemo<FarmerProfile | null>(() => {
    if (demoMode) {
      return {
        ...activeDemoBundle.profile,
        language,
      };
    }
    return savedProfile;
  }, [demoMode, activeDemoBundle, language, savedProfile]);

  const syncLanguage = useCallback(async (lang: LanguageCode) => {
    setLanguageState(lang);
    if (i18next.language !== lang) {
      await i18next.changeLanguage(lang);
    }
    await setSetting('language', lang);
  }, []);

  // Online / offline listeners
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Keep html attributes and i18next language synchronized
  useEffect(() => {
    applyHtmlPreferences(language, a11y);
    if (i18next.language !== language) {
      void i18next.changeLanguage(language);
    }
  }, [language, a11y]);

  const loadConditionsForProfile = useCallback(
    async (
      targetProfile: FarmerProfile,
      lang: LanguageCode,
      isDemo: boolean,
      activeDemoId: string,
    ) => {
      if (isDemo) {
        const bundle = resolveDemoBundle(activeDemoId);
        setWeather({ ...bundle.weather, isDemo: true });
        setSoil({ ...bundle.soil, isDemo: true });
        setAdvisory({
          ...(bundle.advisory[lang] ?? bundle.advisory.en),
          isDemo: true,
        });
        setDataError(null);
        return;
      }

      setLoadingData(true);
      setDataError(null);

      try {
        const [weatherRes, soilRes] = await Promise.allSettled([
          fetchWeather(targetProfile.lat, targetProfile.lon, false),
          fetchSoil(targetProfile.lat, targetProfile.lon, false),
        ]);

        let nextWeather: WeatherResponse | null = null;
        let nextSoil: SoilResponse | null = null;
        const errors: string[] = [];

        if (weatherRes.status === 'fulfilled') {
          nextWeather = weatherRes.value;
          setWeather(nextWeather);
          await setCachedData('weather', nextWeather);
        } else {
          const cachedWeather = await getCachedData<WeatherResponse>('weather');
          if (cachedWeather?.data) {
            nextWeather = { ...cachedWeather.data, cached: true };
            setWeather(nextWeather);
          } else {
            errors.push(
              weatherRes.reason instanceof Error
                ? weatherRes.reason.message
                : 'Weather unavailable',
            );
          }
        }

        if (soilRes.status === 'fulfilled') {
          nextSoil = soilRes.value;
          setSoil(nextSoil);
          await setCachedData('soil', nextSoil);
        } else {
          const cachedSoil = await getCachedData<SoilResponse>('soil');
          if (cachedSoil?.data) {
            nextSoil = { ...cachedSoil.data, cached: true };
            setSoil(nextSoil);
          } else {
            errors.push(
              soilRes.reason instanceof Error
                ? soilRes.reason.message
                : 'Soil moisture unavailable',
            );
          }
        }

        if (errors.length > 0) {
          setDataError(errors.join(' | '));
        }

        if (nextWeather && nextSoil) {
          try {
            const generated = await fetchAdvisory(
              {
                crop: targetProfile.crop,
                sowingDate: targetProfile.sowingDate,
                weather: nextWeather,
                soil: nextSoil,
                language: lang,
                districtName: targetProfile.districtName,
              },
              false,
            );
            setAdvisory(generated);
          } catch {
            // Keep existing matching non-demo cached advisory if offline or unavailable
            const savedAdvisories = await listAdvisories().catch(() => []);
            const matching = savedAdvisories.find(
              (item) => !item.data.isDemo && item.data.crop === targetProfile.crop,
            );
            if (matching) {
              setAdvisory(matching.data);
            }
          }
        }
      } finally {
        setLoadingData(false);
      }
    },
    [],
  );

  // Initial IndexedDB hydration
  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const [
          storedProfile,
          storedLang,
          storedA11y,
          storedDemoMode,
          storedDemoProfileId,
          cachedWeather,
          cachedSoil,
          savedAdvisories,
        ] = await Promise.all([
          getProfile(),
          getSetting<LanguageCode>('language'),
          getSetting<A11yPreferences>('a11y'),
          getSetting<boolean>('demoMode'),
          getSetting<string>('demoProfileId'),
          getCachedData<WeatherResponse>('weather'),
          getCachedData<SoilResponse>('soil'),
          listAdvisories(),
        ]);

        if (!active) return;

        const initialLang: LanguageCode =
          storedLang ?? storedProfile?.language ?? 'en';
        const initialA11y: A11yPreferences = storedA11y ?? DEFAULT_A11Y;
        const initialDemo = Boolean(storedDemoMode);
        const initialDemoId =
          storedDemoProfileId || DEMO_PROFILES[0]?.id || 'dhule-cotton';

        setSavedProfile(storedProfile);
        setLanguageState(initialLang);
        setA11yState(initialA11y);
        setDemoMode(initialDemo);
        setDemoProfileId(initialDemoId);
        applyHtmlPreferences(initialLang, initialA11y);
        if (i18next.language !== initialLang) {
          await i18next.changeLanguage(initialLang);
        }

        if (initialDemo) {
          const bundle = resolveDemoBundle(initialDemoId);
          setWeather({ ...bundle.weather, isDemo: true });
          setSoil({ ...bundle.soil, isDemo: true });
          setAdvisory({
            ...(bundle.advisory[initialLang] ?? bundle.advisory.en),
            isDemo: true,
          });
        } else {
          if (cachedWeather?.data) {
            setWeather({ ...cachedWeather.data, cached: true });
          }
          if (cachedSoil?.data) {
            setSoil({ ...cachedSoil.data, cached: true });
          }
          if (savedAdvisories.length > 0 && storedProfile) {
            const matching = savedAdvisories.find(
              (item) => !item.data.isDemo && item.data.crop === storedProfile.crop,
            );
            if (matching) {
              setAdvisory(matching.data);
            }
          }
        }

        setReady(true);

        if (!initialDemo && storedProfile) {
          await loadConditionsForProfile(
            storedProfile,
            initialLang,
            false,
            initialDemoId,
          );
        }
      } catch (err) {
        if (!active) return;
        setDataError(
          err instanceof Error ? err.message : 'Failed to initialize local storage',
        );
        setReady(true);
      }
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, [loadConditionsForProfile]);

  const setProfile = useCallback(
    async (nextProfile: FarmerProfile) => {
      await saveProfile(nextProfile);
      setSavedProfile(nextProfile);
      setAdvisory(null);
      await setSetting('demoMode', false);
      setDemoMode(false);
      await syncLanguage(nextProfile.language);
      await loadConditionsForProfile(
        nextProfile,
        nextProfile.language,
        false,
        demoProfileId,
      );
    },
    [demoProfileId, loadConditionsForProfile, syncLanguage],
  );

  const setLanguage = useCallback(
    async (lang: LanguageCode) => {
      await syncLanguage(lang);
      if (savedProfile && savedProfile.language !== lang) {
        const updated: FarmerProfile = {
          ...savedProfile,
          language: lang,
          updatedAt: new Date().toISOString(),
        };
        await saveProfile(updated);
        setSavedProfile(updated);
      }
      if (demoMode) {
        const bundle = resolveDemoBundle(demoProfileId);
        setAdvisory({
          ...(bundle.advisory[lang] ?? bundle.advisory.en),
          isDemo: true,
        });
      } else if (savedProfile && weather && soil) {
        try {
          const generated = await fetchAdvisory(
            {
              crop: savedProfile.crop,
              sowingDate: savedProfile.sowingDate,
              weather,
              soil,
              language: lang,
              districtName: savedProfile.districtName,
            },
            false,
          );
          setAdvisory(generated);
        } catch {
          // Offline or advisory API error: keep current advisory without failing language switch
        }
      }
    },
    [demoMode, demoProfileId, savedProfile, soil, syncLanguage, weather],
  );

  const setA11y = useCallback(async (prefs: A11yPreferences) => {
    setA11yState(prefs);
    await setSetting('a11y', prefs);
  }, []);

  const enableDemoMode = useCallback(
    async (profileId?: string) => {
      const targetId = profileId || demoProfileId || DEMO_PROFILES[0]?.id;
      const bundle = resolveDemoBundle(targetId);
      setDemoProfileId(bundle.id);
      setDemoMode(true);
      setDataError(null);
      await setSetting('demoMode', true);
      await setSetting('demoProfileId', bundle.id);
      setWeather({ ...bundle.weather, isDemo: true });
      setSoil({ ...bundle.soil, isDemo: true });
      setAdvisory({
        ...(bundle.advisory[language] ?? bundle.advisory.en),
        isDemo: true,
      });
    },
    [demoProfileId, language],
  );

  const disableDemoMode = useCallback(async () => {
    setDemoMode(false);
    setDataError(null);
    await setSetting('demoMode', false);

    if (savedProfile) {
      setAdvisory(null);
      await loadConditionsForProfile(
        savedProfile,
        language,
        false,
        demoProfileId,
      );
    } else {
      setWeather(null);
      setSoil(null);
      setAdvisory(null);
    }
  }, [demoProfileId, language, loadConditionsForProfile, savedProfile]);

  const refreshConditions = useCallback(async () => {
    if (demoMode) {
      const bundle = resolveDemoBundle(demoProfileId);
      setWeather({ ...bundle.weather, isDemo: true });
      setSoil({ ...bundle.soil, isDemo: true });
      setAdvisory({
        ...(bundle.advisory[language] ?? bundle.advisory.en),
        isDemo: true,
      });
      return;
    }

    if (!savedProfile) {
      return;
    }

    await loadConditionsForProfile(
      savedProfile,
      language,
      false,
      demoProfileId,
    );
  }, [demoMode, demoProfileId, language, loadConditionsForProfile, savedProfile]);

  const generateAdvisory = useCallback(async (): Promise<AdvisoryResponse | null> => {
    if (demoMode) {
      const bundle = resolveDemoBundle(demoProfileId);
      const demoAdvisory: AdvisoryResponse = {
        ...(bundle.advisory[language] ?? bundle.advisory.en),
        isDemo: true,
      };
      setAdvisory(demoAdvisory);
      return demoAdvisory;
    }

    if (!savedProfile) {
      return null;
    }

    setLoadingData(true);
    setDataError(null);

    try {
      let currentWeather = weather;
      let currentSoil = soil;

      if (!currentWeather) {
        try {
          currentWeather = await fetchWeather(savedProfile.lat, savedProfile.lon, false);
          setWeather(currentWeather);
          await setCachedData('weather', currentWeather);
        } catch {
          const cached = await getCachedData<WeatherResponse>('weather');
          if (cached?.data) {
            currentWeather = { ...cached.data, cached: true };
            setWeather(currentWeather);
          }
        }
      }

      if (!currentSoil) {
        try {
          currentSoil = await fetchSoil(savedProfile.lat, savedProfile.lon, false);
          setSoil(currentSoil);
          await setCachedData('soil', currentSoil);
        } catch {
          const cached = await getCachedData<SoilResponse>('soil');
          if (cached?.data) {
            currentSoil = { ...cached.data, cached: true };
            setSoil(currentSoil);
          }
        }
      }

      if (!currentWeather || !currentSoil) {
        setDataError('Weather and soil data are needed to generate an advisory.');
        return null;
      }

      const generated = await fetchAdvisory(
        {
          crop: savedProfile.crop,
          sowingDate: savedProfile.sowingDate,
          weather: currentWeather,
          soil: currentSoil,
          language,
          districtName: savedProfile.districtName,
        },
        false,
      );

      setAdvisory(generated);
      return generated;
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Unable to generate advisory right now.',
      );
      return null;
    } finally {
      setLoadingData(false);
    }
  }, [demoMode, demoProfileId, language, savedProfile, soil, weather]);

  const resetAllAppData = useCallback(async () => {
    await clearAllData();
    setSavedProfile(null);
    setDemoMode(false);
    setDemoProfileId(DEMO_PROFILES[0]?.id ?? 'dhule-cotton');
    setA11yState(DEFAULT_A11Y);
    setLanguageState('en');
    setWeather(null);
    setSoil(null);
    setAdvisory(null);
    setDataError(null);
    applyHtmlPreferences('en', DEFAULT_A11Y);
    await i18next.changeLanguage('en');
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      profile: effectiveProfile,
      setProfile,
      language,
      setLanguage,
      a11y,
      setA11y,
      isOnline,
      demoMode,
      demoProfileId,
      enableDemoMode,
      disableDemoMode,
      weather,
      soil,
      advisory,
      loadingData,
      dataError,
      refreshConditions,
      generateAdvisory,
      resetAllAppData,
    }),
    [
      ready,
      effectiveProfile,
      setProfile,
      language,
      setLanguage,
      a11y,
      setA11y,
      isOnline,
      demoMode,
      demoProfileId,
      enableDemoMode,
      disableDemoMode,
      weather,
      soil,
      advisory,
      loadingData,
      dataError,
      refreshConditions,
      generateAdvisory,
      resetAllAppData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
