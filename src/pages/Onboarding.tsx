import type * as React from 'react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
  Sprout,
} from 'lucide-react';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useApp } from '../context/AppContext';
import {
  DEFAULT_DISTRICT_ID,
  DISTRICTS,
  findNearestDistrict,
  getDistrictById,
} from '../data/locations';
import type {
  CropId,
  DistrictInfo,
  FarmerProfile,
  LanguageCode,
} from '../types/contract';

interface CropMeta {
  id: CropId;
  season: Record<LanguageCode, string>;
  accentBg: string;
}

const CROP_OPTIONS: CropMeta[] = [
  {
    id: 'cotton',
    season: { en: 'Kharif', hi: 'खरीफ', mr: 'खरीप' },
    accentBg: 'bg-emerald-50 text-emerald-800',
  },
  {
    id: 'soybean',
    season: { en: 'Kharif', hi: 'खरीफ', mr: 'खरीप' },
    accentBg: 'bg-lime-50 text-lime-800',
  },
  {
    id: 'wheat',
    season: { en: 'Rabi', hi: 'रबी', mr: 'रब्बी' },
    accentBg: 'bg-amber-50 text-amber-800',
  },
  {
    id: 'maize',
    season: { en: 'Kharif / Rabi', hi: 'खरीफ / रबी', mr: 'खरीप / रब्बी' },
    accentBg: 'bg-yellow-50 text-yellow-800',
  },
  {
    id: 'bajra',
    season: { en: 'Kharif', hi: 'खरीफ', mr: 'खरीप' },
    accentBg: 'bg-stone-100 text-stone-800',
  },
  {
    id: 'onion',
    season: { en: 'Rabi / Kharif', hi: 'रबी / खरीफ', mr: 'रब्बी / खरीप' },
    accentBg: 'bg-rose-50 text-rose-800',
  },
  {
    id: 'jowar',
    season: { en: 'Kharif / Rabi', hi: 'खरीफ / रबी', mr: 'खरीप / रब्बी' },
    accentBg: 'bg-orange-50 text-orange-800',
  },
  {
    id: 'gram',
    season: { en: 'Rabi', hi: 'रबी', mr: 'रब्बी' },
    accentBg: 'bg-teal-50 text-teal-800',
  },
];

const UI_COPY: Record<
  LanguageCode,
  {
    editingBadge: string;
    demoHeading: string;
    demoAction: string;
    gpsMatched: string;
    gpsCoordsLabel: string;
    kvkSupportLabel: string;
    daysSuffix: string;
    futureDateError: string;
    invalidDateError: string;
    consentIndexedDbNote: string;
    consentRequiredAlert: string;
    maharashtraGroup: string;
    neighboringGroup: string;
  }
> = {
  en: {
    editingBadge: 'Updating saved farm profile',
    demoHeading: 'Want to preview first?',
    demoAction: 'Explore Demo Mode (Sample Farmers)',
    gpsMatched: 'Matched nearest district via GPS:',
    gpsCoordsLabel: 'Coordinates used transiently for weather & soil:',
    kvkSupportLabel: 'Nearest KVK:',
    daysSuffix: 'days',
    futureDateError: 'Sowing date cannot be in the future.',
    invalidDateError: 'Please select a valid sowing date.',
    consentIndexedDbNote:
      'Stored locally on this phone in IndexedDB (no login needed). Only district/coordinates are sent transiently for Open-Meteo weather and NASA soil moisture. You can withdraw consent and erase all data anytime in About.',
    consentRequiredAlert:
      'Please tick the agreement checkbox above to save your farm setup.',
    maharashtraGroup: 'Maharashtra Districts',
    neighboringGroup: 'Neighboring Agricultural Belts',
  },
  hi: {
    editingBadge: 'सहेजी गई खेत प्रोफ़ाइल संपादित की जा रही है',
    demoHeading: 'पहले ऐप देखना चाहते हैं?',
    demoAction: 'डेमो मोड देखें (नमूना किसान)',
    gpsMatched: 'GPS से निकटतम ज़िला चुना गया:',
    gpsCoordsLabel: 'मौसम व मिट्टी डेटा के लिए अस्थायी निर्देशांक:',
    kvkSupportLabel: 'निकटतम KVK:',
    daysSuffix: 'दिन',
    futureDateError: 'बुवाई की तारीख भविष्य की नहीं हो सकती।',
    invalidDateError: 'कृपया बुवाई की सही तारीख चुनें।',
    consentIndexedDbNote:
      'डेटा आपके फ़ोन में IndexedDB में स्थानीय रूप से रहता है (लॉगिन की आवश्यकता नहीं)। केवल ज़िला/निर्देशांक मौसम और NASA मिट्टी नमी लाने के लिए अस्थायी रूप से भेजे जाते हैं। आप About पेज से कभी भी सहमति वापस लेकर पूरा डेटा हटा सकते हैं।',
    consentRequiredAlert:
      'कृपया आगे बढ़ने के लिए ऊपर दिए सहमति बॉक्स पर टिक करें।',
    maharashtraGroup: 'महाराष्ट्र के ज़िले',
    neighboringGroup: 'आस-पास के कृषि क्षेत्र',
  },
  mr: {
    editingBadge: 'जतन केलेली शेत माहिती अद्ययावत करत आहात',
    demoHeading: 'प्रथम नमुना पाहायचा आहे का?',
    demoAction: 'डेमो मोड पहा (नमुना शेतकरी)',
    gpsMatched: 'GPS द्वारे जवळचा जिल्हा निवडला:',
    gpsCoordsLabel: 'हवामान व माती माहितीसाठी तात्पुरते अक्षांश/रेखांश:',
    kvkSupportLabel: 'जवळचे KVK:',
    daysSuffix: 'दिवस',
    futureDateError: 'पेरणीची तारीख भविष्यातील असू शकत नाही.',
    invalidDateError: 'कृपया पेरणीची योग्य तारीख निवडा.',
    consentIndexedDbNote:
      'माहिती फक्त तुमच्या फोनवरील IndexedDB मध्ये राहते (लॉगिनची गरज नाही). हवामान आणि NASA मातीचा ओलावा मिळवण्यासाठी फक्त जिल्हा/ठिकाण तात्पुरते पाठवले जाते. तुम्ही About पानावरून कधीही संमती मागे घेऊन सर्व माहिती मिटवू शकता.',
    consentRequiredAlert:
      'कृपया पुढे जाण्यासाठी वरील संमतीच्या चौकोनावर खूण करा.',
    maharashtraGroup: 'महाराष्ट्रातील जिल्हे',
    neighboringGroup: 'शेजारील कृषी पट्टे',
  },
};

function formatLocalDateYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDaysAgoDate(daysAgo: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return formatLocalDateYYYYMMDD(d);
}

function computeDaysSinceSowing(sowingDateStr: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sowingDateStr)) {
    return null;
  }
  const parts = sowingDateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return null;
  }
  const [year, month, day] = parts;
  const sowDate = new Date(year, month - 1, day, 12, 0, 0, 0);
  const now = new Date();
  const todayNoon = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    12,
    0,
    0,
    0
  );
  return Math.round(
    (todayNoon.getTime() - sowDate.getTime()) / (1000 * 60 * 60 * 24)
  );
}

function isValidLanguage(lang: string): lang is LanguageCode {
  return lang === 'en' || lang === 'hi' || lang === 'mr';
}

function CropIllustration({ crop }: { crop: CropId }): React.JSX.Element {
  switch (crop) {
    case 'cotton':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden="true">
          <path
            d="M20 35V24M14 28c2-2 4-4 6-4s4 2 6 4"
            stroke="#15803d"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="15" cy="18" r="6" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
          <circle cx="25" cy="18" r="6" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
          <circle cx="20" cy="12" r="6.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.5" />
          <path d="M13 24l7 3 7-3" stroke="#166534" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'soybean':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden="true">
          <path
            d="M9 28c4-11 13-17 22-18-1 10-7 18-18 22-2 .7-4.7-2-4-4z"
            fill="#65a30d"
            stroke="#365314"
            strokeWidth="1.6"
          />
          <circle cx="16" cy="23" r="3" fill="#ecfccb" />
          <circle cx="22" cy="18" r="3" fill="#ecfccb" />
          <circle cx="27" cy="14" r="2.6" fill="#ecfccb" />
        </svg>
      );
    case 'wheat':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden="true">
          <path d="M20 35V9" stroke="#a16207" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="15" cy="13" rx="3.2" ry="5" transform="rotate(-25 15 13)" fill="#eab308" stroke="#854d0e" strokeWidth="1.2" />
          <ellipse cx="25" cy="13" rx="3.2" ry="5" transform="rotate(25 25 13)" fill="#eab308" stroke="#854d0e" strokeWidth="1.2" />
          <ellipse cx="15" cy="21" rx="3.2" ry="5" transform="rotate(-25 15 21)" fill="#facc15" stroke="#854d0e" strokeWidth="1.2" />
          <ellipse cx="25" cy="21" rx="3.2" ry="5" transform="rotate(25 25 21)" fill="#facc15" stroke="#854d0e" strokeWidth="1.2" />
          <ellipse cx="20" cy="7.5" rx="2.6" ry="4" fill="#eab308" stroke="#854d0e" strokeWidth="1.2" />
        </svg>
      );
    case 'maize':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden="true">
          <ellipse cx="20" cy="18" rx="6" ry="11" fill="#facc15" stroke="#a16207" strokeWidth="1.5" />
          <path d="M16 12h8M15 17h10M15 22h10" stroke="#ca8a04" strokeWidth="1.2" />
          <path d="M11 22c1 8 5 12 9 13-3-5-4-9-4-14z" fill="#16a34a" stroke="#14532d" strokeWidth="1.3" />
          <path d="M29 22c-1 8-5 12-9 13 3-5 4-9 4-14z" fill="#22c55e" stroke="#14532d" strokeWidth="1.3" />
        </svg>
      );
    case 'bajra':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden="true">
          <path d="M20 36V23" stroke="#4d7c0f" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="16" y="7" width="8" height="18" rx="4" fill="#a8a29e" stroke="#57534e" strokeWidth="1.5" />
          <path d="M17 12h6M17 16h6M17 20h6" stroke="#78716c" strokeWidth="1.3" />
          <path d="M20 30c-4-2-7-4-9-8M20 32c4-2 7-4 9-8" stroke="#15803d" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'onion':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden="true">
          <path d="M19 14l-3-7M21 14l3-7M20 14V5" stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M20 13c6 3 10 8 10 13 0 5.5-4.5 9-10 9s-10-3.5-10-9c0-5 4-10 10-13z"
            fill="#be185d"
            stroke="#831843"
            strokeWidth="1.5"
          />
          <path d="M20 14c-3 4-4 10 0 20M20 14c3 4 4 10 0 20" stroke="#fbcfe8" strokeWidth="1.1" fill="none" opacity="0.7" />
        </svg>
      );
    case 'jowar':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden="true">
          <path d="M20 35V22" stroke="#15803d" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="20" cy="14" r="7" fill="#fb923c" stroke="#9a3412" strokeWidth="1.5" />
          <circle cx="17" cy="12" r="2" fill="#fed7aa" />
          <circle cx="22.5" cy="11.5" r="2" fill="#fed7aa" />
          <circle cx="20" cy="16.5" r="2" fill="#fed7aa" />
          <path d="M20 29c-4-1-8-4-9-7M20 29c4-1 8-4 9-7" stroke="#16a34a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'gram':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden="true">
          <path d="M12 29c3-8 8-14 16-18" stroke="#15803d" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <ellipse cx="18" cy="24" rx="5" ry="3.8" transform="rotate(-20 18 24)" fill="#84cc16" stroke="#3f6212" strokeWidth="1.4" />
          <ellipse cx="26" cy="16" rx="5" ry="3.8" transform="rotate(-25 26 16)" fill="#a3e635" stroke="#3f6212" strokeWidth="1.4" />
          <circle cx="18" cy="24" r="1.5" fill="#fef08a" />
          <circle cx="26" cy="16" r="1.5" fill="#fef08a" />
        </svg>
      );
  }
}

interface OnboardingFormProps {
  initialProfile: FarmerProfile | null;
}

function OnboardingForm({
  initialProfile,
}: OnboardingFormProps): React.JSX.Element {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const {
    language,
    a11y,
    demoMode,
    setProfile,
    enableDemoMode,
    disableDemoMode,
  } = useApp();

  const activeLanguage: LanguageCode = isValidLanguage(language)
    ? language
    : isValidLanguage(i18n.language)
      ? i18n.language
      : 'en';

  const copy = UI_COPY[activeLanguage];

  const isExistingRealProfile = Boolean(
    initialProfile &&
      initialProfile.locationSource !== 'demo' &&
      initialProfile.consentAccepted
  );

  const defaultDistrict = getDistrictById(DEFAULT_DISTRICT_ID);
  const resolvedInitialDistrict: DistrictInfo = initialProfile
    ? DISTRICTS.some((d) => d.id === initialProfile.districtId)
      ? getDistrictById(initialProfile.districtId)
      : findNearestDistrict(initialProfile.lat, initialProfile.lon)
    : defaultDistrict;

  const [districtId, setDistrictId] = useState<string>(
    resolvedInitialDistrict.id
  );
  const [coords, setCoords] = useState<{ lat: number; lon: number }>(() =>
    initialProfile
      ? { lat: initialProfile.lat, lon: initialProfile.lon }
      : { lat: defaultDistrict.lat, lon: defaultDistrict.lon }
  );
  const [locationSource, setLocationSource] = useState<
    'geolocation' | 'manual'
  >(
    initialProfile?.locationSource === 'geolocation' ? 'geolocation' : 'manual'
  );
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsMessage, setGpsMessage] = useState<{
    kind: 'success' | 'info';
    text: string;
  } | null>(null);

  const [crop, setCrop] = useState<CropId>(initialProfile?.crop ?? 'cotton');
  const [sowingDate, setSowingDate] = useState<string>(
    initialProfile?.sowingDate &&
      /^\d{4}-\d{2}-\d{2}$/.test(initialProfile.sowingDate)
      ? initialProfile.sowingDate
      : getDaysAgoDate(35)
  );
  const [dateError, setDateError] = useState<string | null>(null);

  const [consentChecked, setConsentChecked] = useState<boolean>(
    isExistingRealProfile
  );
  const [consentError, setConsentError] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [startingDemo, setStartingDemo] = useState<boolean>(false);

  const dateInputRef = useRef<HTMLInputElement>(null);
  const consentCheckboxRef = useRef<HTMLInputElement>(null);

  const todayStr = formatLocalDateYYYYMMDD(new Date());
  const selectedDistrict = getDistrictById(districtId);
  const daysSinceSowing = computeDaysSinceSowing(sowingDate);

  const maharashtraDistricts = DISTRICTS.filter(
    (d) => d.state === 'Maharashtra'
  );
  const neighboringDistricts = DISTRICTS.filter(
    (d) => d.state !== 'Maharashtra'
  );

  const handleUseGps = (): void => {
    setGpsMessage(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsMessage({
        kind: 'info',
        text: t('onboarding.gps_failed'),
      });
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(4));
        const lon = Number(position.coords.longitude.toFixed(4));
        const nearest = findNearestDistrict(lat, lon);

        setDistrictId(nearest.id);
        setCoords({ lat, lon });
        setLocationSource('geolocation');
        setGpsMessage({
          kind: 'success',
          text: `${copy.gpsMatched} ${nearest.name}, ${nearest.state}`,
        });
        setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        setGpsMessage({
          kind: 'info',
          text:
            err.code === 1
              ? t('errors.gps_denied')
              : t('onboarding.gps_failed'),
        });
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  };

  const handleDistrictChange = (nextDistrictId: string): void => {
    const nextDistrict = getDistrictById(nextDistrictId);
    setDistrictId(nextDistrict.id);
    setCoords({ lat: nextDistrict.lat, lon: nextDistrict.lon });
    setLocationSource('manual');
    setGpsMessage(null);
  };

  const handleSowingDateChange = (nextDate: string): void => {
    setSowingDate(nextDate);
    setDateError(null);
  };

  const handleEnableDemo = async (): Promise<void> => {
    setStartingDemo(true);
    setSubmitError(null);
    try {
      await enableDemoMode();
      navigate('/');
    } catch {
      setSubmitError(t('errors.generic'));
    } finally {
      setStartingDemo(false);
    }
  };

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    setSubmitError(null);
    setDateError(null);
    setConsentError(false);

    const days = computeDaysSinceSowing(sowingDate);
    if (days === null) {
      setDateError(copy.invalidDateError);
      dateInputRef.current?.focus();
      return;
    }
    if (days < 0) {
      setDateError(copy.futureDateError);
      dateInputRef.current?.focus();
      return;
    }

    if (!consentChecked) {
      setConsentError(true);
      consentCheckboxRef.current?.focus();
      return;
    }

    setSaving(true);
    try {
      if (demoMode) {
        await disableDemoMode();
      }

      const nowIso = new Date().toISOString();
      const profileToSave: FarmerProfile = {
        id: 'current',
        language: activeLanguage,
        districtId: selectedDistrict.id,
        districtName: `${selectedDistrict.name}, ${selectedDistrict.state}`,
        lat: locationSource === 'geolocation' ? coords.lat : selectedDistrict.lat,
        lon: locationSource === 'geolocation' ? coords.lon : selectedDistrict.lon,
        locationSource,
        crop,
        sowingDate,
        consentAccepted: true,
        consentTimestamp:
          isExistingRealProfile && initialProfile?.consentTimestamp
            ? initialProfile.consentTimestamp
            : nowIso,
        updatedAt: nowIso,
      };

      await setProfile(profileToSave);
      navigate('/');
    } catch {
      setSubmitError(t('errors.generic'));
    } finally {
      setSaving(false);
    }
  };

  const hc = a11y.highContrast;
  const cardClass = hc
    ? 'rounded-2xl border-2 border-black bg-white p-4 sm:p-5 text-black'
    : 'rounded-2xl border border-emerald-200/80 bg-white p-4 sm:p-5 shadow-xs text-slate-900';

  const stepBadgeClass = hc
    ? 'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black text-yellow-300 text-sm font-bold'
    : 'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white text-sm font-bold';

  const textScaleClass = a11y.largeText ? 'text-lg' : 'text-base';

  return (
    <div
      className={`mx-auto w-full max-w-2xl px-4 py-5 pb-28 space-y-5 ${textScaleClass}`}
    >
      {/* Top Hero Header */}
      <header
        className={
          hc
            ? 'rounded-2xl border-2 border-black bg-white p-5 text-black'
            : 'rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-lime-50 p-5 shadow-xs'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          {isExistingRealProfile ? (
            <button
              type="button"
              onClick={() => navigate('/')}
              className={
                hc
                  ? 'inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-black bg-white px-4 py-2 font-semibold text-black hover:bg-yellow-100 cursor-pointer'
                  : 'inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer'
              }
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              <span>{t('common.back')}</span>
            </button>
          ) : (
            <span
              className={
                hc
                  ? 'inline-flex items-center gap-2 rounded-full border-2 border-black bg-yellow-200 px-3 py-1 text-sm font-bold text-black'
                  : 'inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-900'
              }
            >
              <Sprout className="h-4 w-4" aria-hidden="true" />
              <span>{t('common.app_name')}</span>
            </span>
          )}

          {isExistingRealProfile && (
            <span
              className={
                hc
                  ? 'inline-flex items-center rounded-full border-2 border-black px-3 py-1 text-xs font-bold'
                  : 'inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900'
              }
            >
              {copy.editingBadge}
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          {t('onboarding.title')}
        </h1>
        <p
          className={`mt-1.5 leading-relaxed ${
            hc ? 'text-black font-medium' : 'text-slate-600'
          }`}
        >
          {t('onboarding.subtitle')}
        </p>

        {/* Quick Demo Mode CTA */}
        <div
          className={
            hc
              ? 'mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border-2 border-black bg-yellow-100 p-3.5'
              : 'mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5'
          }
        >
          <div className="space-y-0.5">
            <p className="text-sm font-bold">{copy.demoHeading}</p>
            <p
              className={`text-xs ${
                hc ? 'text-black' : 'text-amber-900/90'
              }`}
            >
              {t('demo.sample_notice')}
            </p>
          </div>
          <button
            type="button"
            disabled={startingDemo}
            onClick={() => {
              void handleEnableDemo();
            }}
            className={
              hc
                ? 'inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-black bg-black px-4 py-2.5 text-sm font-bold text-yellow-300 hover:opacity-90 cursor-pointer disabled:opacity-60'
                : 'inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-400 bg-white px-4 py-2.5 text-sm font-bold text-amber-950 shadow-xs hover:bg-amber-100 cursor-pointer disabled:opacity-60'
            }
          >
            {startingDemo ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copy.demoAction}</span>
          </button>
        </div>
      </header>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5" noValidate>
        {/* Step 1: Language Selection */}
        <section className={cardClass} aria-labelledby="step-language-heading">
          <div className="flex items-center gap-3 mb-4">
            <span className={stepBadgeClass} aria-hidden="true">
              1
            </span>
            <h2
              id="step-language-heading"
              className="text-lg sm:text-xl font-bold"
            >
              {t('onboarding.step_language')}
            </h2>
          </div>

          <LanguageSwitcher compact={false} />
        </section>

        {/* Step 2: Location Selection */}
        <section className={cardClass} aria-labelledby="step-location-heading">
          <div className="flex items-center gap-3 mb-4">
            <span className={stepBadgeClass} aria-hidden="true">
              2
            </span>
            <h2
              id="step-location-heading"
              className="text-lg sm:text-xl font-bold flex items-center gap-2"
            >
              <MapPin className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              <span>{t('onboarding.step_location')}</span>
            </h2>
          </div>

          <div className="space-y-4">
            <button
              type="button"
              disabled={gpsLoading}
              onClick={handleUseGps}
              className={
                hc
                  ? 'w-full min-h-[52px] inline-flex items-center justify-center gap-2.5 rounded-xl border-2 border-black bg-yellow-300 px-4 py-3 font-bold text-black hover:bg-yellow-200 cursor-pointer disabled:opacity-60'
                  : 'w-full min-h-[52px] inline-flex items-center justify-center gap-2.5 rounded-xl border-2 border-emerald-600 bg-emerald-50 px-4 py-3 font-bold text-emerald-950 hover:bg-emerald-100 cursor-pointer disabled:opacity-60'
              }
            >
              {gpsLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Navigation className="h-5 w-5" aria-hidden="true" />
              )}
              <span>
                {gpsLoading
                  ? t('onboarding.gps_loading')
                  : t('onboarding.use_gps')}
              </span>
            </button>

            {gpsMessage && (
              <div
                role="status"
                className={
                  gpsMessage.kind === 'success'
                    ? hc
                      ? 'rounded-xl border-2 border-black bg-yellow-100 p-3 text-sm font-semibold text-black'
                      : 'rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-950'
                    : hc
                      ? 'rounded-xl border-2 border-black bg-white p-3 text-sm font-semibold text-black'
                      : 'rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-950'
                }
              >
                <div className="flex items-start gap-2">
                  {gpsMessage.kind === 'success' ? (
                    <Check
                      className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="h-5 w-5 shrink-0 text-amber-700 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p>{gpsMessage.text}</p>
                    {gpsMessage.kind === 'success' && (
                      <p className="mt-1 text-xs opacity-85">
                        {copy.gpsCoordsLabel} {coords.lat.toFixed(2)},{' '}
                        {coords.lon.toFixed(2)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="district-select"
                className="block text-sm font-bold mb-1.5"
              >
                {t('onboarding.select_district')}
              </label>
              <select
                id="district-select"
                value={districtId}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className={
                  hc
                    ? 'w-full min-h-[52px] rounded-xl border-2 border-black bg-white px-4 py-3 text-base font-semibold text-black focus:outline-none focus:ring-2 focus:ring-black'
                    : 'w-full min-h-[52px] rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200'
                }
              >
                <optgroup label={copy.maharashtraGroup}>
                  {maharashtraDistricts.map((district) => (
                    <option key={district.id} value={district.id}>
                      {district.name}, {district.state}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={copy.neighboringGroup}>
                  {neighboringDistricts.map((district) => (
                    <option key={district.id} value={district.id}>
                      {district.name}, {district.state}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div
              className={
                hc
                  ? 'rounded-xl border-2 border-black bg-white p-3 text-sm space-y-1'
                  : 'rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 space-y-1'
              }
            >
              <p className="font-semibold">
                {copy.kvkSupportLabel} {selectedDistrict.kvkName}
              </p>
              <p className="flex items-center gap-1.5 text-xs">
                <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('common.kisan_call_centre')}</span>
              </p>
            </div>
          </div>
        </section>

        {/* Step 3: Crop Selection */}
        <section className={cardClass} aria-labelledby="step-crop-heading">
          <div className="flex items-center gap-3 mb-4">
            <span className={stepBadgeClass} aria-hidden="true">
              3
            </span>
            <h2
              id="step-crop-heading"
              className="text-lg sm:text-xl font-bold flex items-center gap-2"
            >
              <Sprout className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              <span>{t('onboarding.step_crop')}</span>
            </h2>
          </div>

          <div
            role="radiogroup"
            aria-labelledby="step-crop-heading"
            className="grid grid-cols-2 sm:grid-cols-4 gap-3"
          >
            {CROP_OPTIONS.map((option) => {
              const isSelected = crop === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setCrop(option.id)}
                  className={`relative flex min-h-[108px] flex-col items-center justify-center gap-2 rounded-2xl border-2 p-3 text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 ${
                    isSelected
                      ? hc
                        ? 'border-black bg-black text-yellow-300'
                        : 'border-emerald-700 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500/30 shadow-xs'
                      : hc
                        ? 'border-black bg-white text-black hover:bg-yellow-100'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/40'
                  }`}
                >
                  {isSelected && (
                    <span
                      className={
                        hc
                          ? 'absolute top-2 right-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-yellow-300 text-black'
                          : 'absolute top-2 right-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-white'
                      }
                      aria-hidden="true"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}

                  <span
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-full ${
                      hc ? 'bg-white' : option.accentBg
                    }`}
                  >
                    <CropIllustration crop={option.id} />
                  </span>

                  <div>
                    <div className="font-bold leading-tight">
                      {t(`crops.${option.id}`)}
                    </div>
                    <div
                      className={`mt-0.5 text-xs ${
                        isSelected
                          ? hc
                            ? 'text-yellow-200'
                            : 'text-emerald-800'
                          : hc
                            ? 'text-black'
                            : 'text-slate-500'
                      }`}
                    >
                      {option.season[activeLanguage]}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 4: Sowing Date */}
        <section className={cardClass} aria-labelledby="step-sowing-heading">
          <div className="flex items-center gap-3 mb-4">
            <span className={stepBadgeClass} aria-hidden="true">
              4
            </span>
            <h2
              id="step-sowing-heading"
              className="text-lg sm:text-xl font-bold flex items-center gap-2"
            >
              <Calendar
                className="h-5 w-5 text-emerald-700"
                aria-hidden="true"
              />
              <span>{t('onboarding.step_sowing_date')}</span>
            </h2>
          </div>

          <div className="space-y-3">
            <label htmlFor="sowing-date-input" className="sr-only">
              {t('onboarding.step_sowing_date')}
            </label>
            <input
              ref={dateInputRef}
              id="sowing-date-input"
              type="date"
              max={todayStr}
              value={sowingDate}
              onChange={(e) => handleSowingDateChange(e.target.value)}
              className={
                hc
                  ? 'w-full min-h-[52px] rounded-xl border-2 border-black bg-white px-4 py-3 text-base font-bold text-black focus:outline-none focus:ring-2 focus:ring-black'
                  : 'w-full min-h-[52px] rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200'
              }
            />

            {daysSinceSowing !== null && daysSinceSowing >= 0 && (
              <p
                className={
                  hc
                    ? 'inline-flex items-center gap-2 rounded-lg border border-black bg-yellow-100 px-3 py-1.5 text-sm font-bold'
                    : 'inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-900'
                }
              >
                <span>
                  {t('home.day_after_sowing')}: {daysSinceSowing}{' '}
                  {copy.daysSuffix}
                </span>
              </p>
            )}

            {dateError && (
              <p
                role="alert"
                className="flex items-center gap-2 text-sm font-bold text-red-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{dateError}</span>
              </p>
            )}
          </div>
        </section>

        {/* Step 5: Plain-Language Consent & Submit */}
        <section className={cardClass} aria-labelledby="step-consent-heading">
          <div className="flex items-center gap-3 mb-4">
            <span className={stepBadgeClass} aria-hidden="true">
              5
            </span>
            <h2
              id="step-consent-heading"
              className="text-lg sm:text-xl font-bold flex items-center gap-2"
            >
              <ShieldCheck
                className="h-5 w-5 text-emerald-700"
                aria-hidden="true"
              />
              <span>{t('onboarding.consent_title')}</span>
            </h2>
          </div>

          <p className="font-medium leading-relaxed mb-3">
            {t('onboarding.consent_summary')}
          </p>

          <ul
            className={`space-y-2.5 rounded-xl p-3.5 text-sm leading-relaxed mb-4 ${
              hc
                ? 'border-2 border-black bg-yellow-50 text-black'
                : 'border border-emerald-200 bg-emerald-50/60 text-slate-800'
            }`}
          >
            <li className="flex items-start gap-2">
              <Check
                className="h-4 w-4 shrink-0 text-emerald-700 mt-1"
                aria-hidden="true"
              />
              <span>{t('onboarding.consent_bullets_1')}</span>
            </li>
            <li className="flex items-start gap-2">
              <Check
                className="h-4 w-4 shrink-0 text-emerald-700 mt-1"
                aria-hidden="true"
              />
              <span>{t('onboarding.consent_bullets_2')}</span>
            </li>
            <li className="flex items-start gap-2">
              <Check
                className="h-4 w-4 shrink-0 text-emerald-700 mt-1"
                aria-hidden="true"
              />
              <span>{t('onboarding.consent_bullets_3')}</span>
            </li>
            <li className="flex items-start gap-2">
              <Check
                className="h-4 w-4 shrink-0 text-emerald-700 mt-1"
                aria-hidden="true"
              />
              <span>{copy.consentIndexedDbNote}</span>
            </li>
          </ul>

          <label
            htmlFor="consent-checkbox"
            className={`flex min-h-[56px] items-start gap-3 rounded-xl border-2 p-3.5 cursor-pointer transition-colors ${
              consentChecked
                ? hc
                  ? 'border-black bg-yellow-200'
                  : 'border-emerald-700 bg-emerald-50'
                : consentError
                  ? 'border-red-600 bg-red-50'
                  : hc
                    ? 'border-black bg-white'
                    : 'border-slate-300 bg-white hover:border-emerald-500'
            }`}
          >
            <input
              ref={consentCheckboxRef}
              id="consent-checkbox"
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => {
                setConsentChecked(e.target.checked);
                if (e.target.checked) {
                  setConsentError(false);
                }
              }}
              className="mt-0.5 h-6 w-6 shrink-0 accent-emerald-700 cursor-pointer"
            />
            <span className="font-semibold leading-snug">
              {t('onboarding.consent_agree')}
            </span>
          </label>

          {consentError && (
            <p
              role="alert"
              className="mt-2.5 flex items-center gap-2 text-sm font-bold text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.consentRequiredAlert}</span>
            </p>
          )}

          {submitError && (
            <p
              role="alert"
              className="mt-2.5 flex items-center gap-2 text-sm font-bold text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </p>
          )}

          <p
            className={`mt-3 text-xs leading-relaxed ${
              hc ? 'text-black font-medium' : 'text-slate-600'
            }`}
          >
            {t('common.confirm_officer')}
          </p>

          <button
            type="submit"
            disabled={saving}
            className={
              hc
                ? 'mt-4 w-full min-h-[56px] inline-flex items-center justify-center gap-2.5 rounded-xl border-2 border-black bg-black px-5 py-3.5 text-lg font-extrabold text-yellow-300 hover:opacity-90 cursor-pointer disabled:opacity-60'
                : 'mt-4 w-full min-h-[56px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-emerald-700 px-5 py-3.5 text-lg font-bold text-white shadow-sm hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 cursor-pointer disabled:opacity-60'
            }
          >
            {saving ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            )}
            <span>
              {saving ? t('common.loading') : t('onboarding.start_app')}
            </span>
          </button>
        </section>
      </form>
    </div>
  );
}

export function Onboarding(): React.JSX.Element {
  const { t } = useTranslation();
  const { ready, profile } = useApp();

  if (!ready) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-2xl items-center justify-center px-4 py-12">
        <div className="inline-flex items-center gap-3 rounded-2xl border border-emerald-200 bg-white px-6 py-4 text-base font-semibold text-emerald-900 shadow-xs">
          <Loader2
            className="h-5 w-5 animate-spin text-emerald-700"
            aria-hidden="true"
          />
          <span>{t('common.loading')}</span>
        </div>
      </div>
    );
  }

  return (
    <OnboardingForm
      key={profile?.updatedAt ?? 'initial'}
      initialProfile={profile}
    />
  );
}

export default Onboarding;
