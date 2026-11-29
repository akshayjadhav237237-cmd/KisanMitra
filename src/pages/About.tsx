import { useState, useEffect, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CloudRain,
  Droplets,
  FileText,
  Sparkles,
  Lock,
  ShieldCheck,
  Phone,
  Trash2,
  X,
  Info,
  Check,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { LanguageCode } from '../types/contract';

interface SourceInfo {
  id: string;
  title: string;
  cadenceLabel: string;
  cadence: string;
  dateLagLabel: string;
  dateLag: string;
  limitationLabel: string;
  limitation: string;
  badge?: string;
}

const VALIDATED_BY_TEXT =
  'Validated by: [Agronomy Expert Placeholder — Pending local ICAR/MPKV verification]';

const COPY: Record<
  LanguageCode,
  {
    subtitle: string;
    sourcesSubtitle: string;
    sources: SourceInfo[];
    liveWeatherLabel: string;
    liveSoilLabel: string;
    daysSuffix: string;
    privacySubtitle: string;
    privacyBullets: { title: string; detail: string }[];
    referralHeading: string;
    referralBody: string;
    referralHours: string;
    consentActivePrefix: string;
    consentDemoOrNone: string;
    consentDescription: string;
    modalTitle: string;
    modalItemsTitle: string;
    modalItems: string[];
    modalConfirmBtn: string;
    deletingLabel: string;
    deleteError: string;
  }
> = {
  en: {
    subtitle: 'Transparent data sources, limitations, local-only privacy, and consent controls.',
    sourcesSubtitle:
      'Every recommendation shows where the numbers came from, how fresh they are, and where automated rules or AI stop.',
    sources: [
      {
        id: 'open-meteo',
        title: 'Open-Meteo 7-Day Weather Forecast',
        cadenceLabel: 'Update cadence',
        cadence:
          'Live 7-day daily forecast (Asia/Kolkata timezone), cached in short-lived server memory for 30 minutes per ~1.1 km rounded coordinate.',
        dateLagLabel: 'Date window',
        dateLag: 'Current day through +6 forecast days (dataDateRange shown on each forecast).',
        limitationLabel: 'Limitations',
        limitation:
          'Weather forecast uncertainty varies by rain spread across forecast days and lead time (days 1–3 are more certain than days 4–7; 30%–70% convective rain probabilities carry higher uncertainty). No plot-level rain gauge.',
      },
      {
        id: 'nasa-power',
        title: 'NASA POWER GWETTOP & GWETROOT Soil Wetness',
        cadenceLabel: 'Update cadence',
        cadence:
          'Daily satellite-assimilated agricultural soil wetness indices (0.0–1.0) for surface (GWETTOP) and root zone (GWETROOT), cached for 30 minutes.',
        dateLagLabel: 'Processing lag',
        dateLag:
          'Typically has a 2–5 day satellite/assimilation processing lag. KisanMitra fetches a 14-day window, ignores -999 fill values, and displays the latest valid observation dates and lag days.',
        limitationLabel: 'Limitations',
        limitation:
          'Regional grid resolution (~0.5° satellite/model grid cell), not a field sensor. It does not reflect localized drip irrigation, bund retention, or specific plot drainage.',
      },
      {
        id: 'crop-rules',
        title: 'Deterministic Crop Rules (/server/rules/*.json)',
        cadenceLabel: 'Update cadence',
        cadence:
          'Versioned stage-and-threshold rules stored locally on the server for 8 crops (cotton, soybean, wheat, maize, bajra, onion, jowar, gram).',
        dateLagLabel: 'Expert validation status',
        dateLag: VALIDATED_BY_TEXT,
        limitationLabel: 'Limitations',
        limitation:
          'Representative smallholder Kharif/Rabi heuristics (dry/wet soil thresholds, rain-skip rules, wind/rain spray safety). Always verify against your crop variety, soil type, and local KVK advice.',
        badge: VALIDATED_BY_TEXT,
      },
      {
        id: 'gemini',
        title: 'Gemini AI (Flash — configurable via GEMINI_MODEL env)',
        cadenceLabel: 'Usage & retention',
        cadence:
          'Stateless on-demand calls via @google/genai Interactions API with store: false. Automatically falls back to deterministic rule/template text (usedFallback: true) when offline or unconfigured.',
        dateLagLabel: 'Strict scope',
        dateLag:
          'Used strictly for local-language (English, Hindi, Marathi) advisory rewriting, voice Q&A grounded in supplied weather/soil context, and preliminary visual crop photo triage.',
        limitationLabel: 'Limitations',
        limitation:
          'Never a definitive diagnosis. AI is blocked from changing rule decisions or inventing yields, dates, or chemical prescriptions. Always confirm with a human agronomist.',
      },
    ],
    liveWeatherLabel: 'Currently loaded weather window',
    liveSoilLabel: 'Currently loaded soil window',
    daysSuffix: 'day lag',
    privacySubtitle: 'Built with data minimization and local-first storage by default.',
    privacyBullets: [
      {
        title: 'No accounts or server-side farmer database',
        detail:
          'There is no login, phone number signup, or central profile database tracking your farm.',
      },
      {
        title: 'Transient coordinates only',
        detail:
          'Your coordinates are used transiently only for weather and soil queries (cached in memory for 30 minutes rounded to 2 decimal places, ~1.1 km grid) and are never linked to your identity.',
      },
      {
        title: 'All saved data stays locally in IndexedDB',
        detail:
          'Your farm setup, sowing date, saved advisories, photo checks, crop calendar edits, reminders, and impact counters stay exclusively inside your browser’s IndexedDB (kisanmitra-db).',
      },
      {
        title: 'No photo or voice retention on server',
        detail:
          'Compressed photos and voice/text questions are processed statelessly (store: false) and discarded after responding.',
      },
    ],
    referralHeading: 'Human Expert Referral & Helpline',
    referralBody:
      'KisanMitra is an informational aid only. Before major irrigation, sowing, or spray decisions, please consult your local Krishi Vigyan Kendra (KVK), agriculture officer, or the free Kisan Call Centre.',
    referralHours: 'Kisan Call Centre • 1800-180-1551 (Toll-free, 6 AM – 10 PM)',
    consentActivePrefix: 'Consent recorded locally on',
    consentDemoOrNone:
      'No personal farm profile is currently saved on this device (or Demo Mode is active). You can still clear all cached local data anytime.',
    consentDescription:
      'You can withdraw your consent at any time. Deleting local data permanently erases all stored farm preferences, advisories, photo checks, reminders, cached weather/soil data, and impact counters from this device.',
    modalTitle: 'Confirm Consent Withdrawal & Data Deletion',
    modalItemsTitle: 'This will permanently delete from this browser:',
    modalItems: [
      'Your farm profile, district, crop, sowing date, and consent record',
      'All saved offline advisories and crop photo triages',
      'Crop calendar overrides and local reminders',
      'Cached weather/soil data and anonymized impact counters',
    ],
    modalConfirmBtn: 'Yes, Delete All Local Data',
    deletingLabel: 'Deleting local data...',
    deleteError: 'Could not delete local data cleanly. Please try again.',
  },
  hi: {
    subtitle: 'डेटा स्रोत, उनकी सीमाएँ, स्थानीय गोपनीयता और सहमति नियंत्रण की पूरी जानकारी।',
    sourcesSubtitle:
      'हर सलाह में डेटा स्रोत, तारीख़/विलंब और नियमों या AI की सीमाएँ साफ़ दिखाई जाती हैं।',
    sources: [
      {
        id: 'open-meteo',
        title: 'Open-Meteo 7-दिवसीय मौसम पूर्वानुमान',
        cadenceLabel: 'अपडेट अंतराल',
        cadence:
          'लाइव 7-दिन का पूर्वानुमान (Asia/Kolkata समय), जिसे सर्वर मेमोरी में 30 मिनट तक (~1.1 किमी गोल निर्देशांक पर) कैश किया जाता है।',
        dateLagLabel: 'तिथि सीमा',
        dateLag: 'आज से +6 दिन तक (प्रत्येक सलाह में dataDateRange दिखाया जाता है)।',
        limitationLabel: 'सीमाएँ',
        limitation:
          'मौसम पूर्वानुमान की अनिश्चितता बारिश के फैलाव और दिन की दूरी के साथ बदलती है (दिन 1–3 का भरोसा दिन 4–7 से अधिक होता है; 30%–70% बारिश संभावना में अधिक अनिश्चितता रहती है)। खेत स्तर का वर्षा मापक नहीं है।',
      },
      {
        id: 'nasa-power',
        title: 'NASA POWER GWETTOP व GWETROOT मिट्टी की नमी',
        cadenceLabel: 'अपडेट अंतराल',
        cadence:
          'दैनिक उपग्रह-आधारित ऊपरी सतह (GWETTOP) और जड़ क्षेत्र (GWETROOT) नमी सूचकांक (0.0–1.0), 30 मिनट कैश।',
        dateLagLabel: 'डेटा विलंब (Lag)',
        dateLag:
          'उपग्रह प्रोसेसिंग के कारण आम तौर पर 2–5 दिन की देरी होती है। ऐप 14 दिन का डेटा लेकर -999 खाली मान हटाता है और नवीनतम वैध तारीख़ व विलंब दिन दिखाता है।',
        limitationLabel: 'सीमाएँ',
        limitation:
          'यह क्षेत्रीय ग्रिड स्तर का अनुमान है, खेत का सेंसर नहीं। यह ड्रिप सिंचाई या मेड़ में रुके पानी को नहीं मापता।',
      },
      {
        id: 'crop-rules',
        title: 'फसल नियम (/server/rules/*.json)',
        cadenceLabel: 'अपडेट स्थिति',
        cadence:
          '8 फसलों (कपास, सोयाबीन, गेहूँ, मक्का, बाजरा, प्याज, ज्वार, चना) के लिए अवस्था और सीमा-आधारित नियम।',
        dateLagLabel: 'विशेषज्ञ सत्यापन स्थिति',
        dateLag: VALIDATED_BY_TEXT,
        limitationLabel: 'सीमाएँ',
        limitation:
          'ये प्रतिनिधि कृषि नियम हैं। बुवाई, किस्म और मिट्टी के अनुसार स्थानीय कृषि विज्ञान केंद्र (KVK) से पुष्टि अवश्य करें।',
        badge: VALIDATED_BY_TEXT,
      },
      {
        id: 'gemini',
        title: 'Gemini AI (Flash — GEMINI_MODEL env द्वारा)',
        cadenceLabel: 'उपयोग व गोपनीयता',
        cadence:
          '@google/genai Interactions API द्वारा store: false के साथ। ऑफ़लाइन होने या कुंजी न होने पर स्वचालित रूप से नियम-आधारित पाठ (usedFallback: true) चलता है।',
        dateLagLabel: 'सीमित उपयोग',
        dateLag:
          'इसका उपयोग केवल स्थानीय भाषा (हिन्दी/मराठी/अंग्रेज़ी) में सलाह लिखने, मौसम/मिट्टी संदर्भ पर आधारित वॉयस प्रश्नोत्तर और प्रारंभिक फ़ोटो जाँच के लिए होता है।',
        limitationLabel: 'सीमाएँ',
        limitation:
          'यह कभी भी अंतिम निदान नहीं है। AI को नियम निर्णय बदलने या रासायनिक खुराक/उपज गारंटी बनाने की अनुमति नहीं है।',
      },
    ],
    liveWeatherLabel: 'वर्तमान लोड की गई मौसम अवधि',
    liveSoilLabel: 'वर्तमान लोड की गई मिट्टी अवधि',
    daysSuffix: 'दिन विलंब',
    privacySubtitle: 'न्यूनतम डेटा और केवल-स्थानीय स्टोरेज के सिद्धांत पर निर्मित।',
    privacyBullets: [
      {
        title: 'कोई अकाउंट या सर्वर किसान डेटाबेस नहीं',
        detail: 'कोई लॉगिन, फ़ोन नंबर पंजीकरण या केंद्रीय सर्वर डेटाबेस नहीं है।',
      },
      {
        title: 'निर्देशांक केवल अस्थायी उपयोग के लिए',
        detail:
          'आपके निर्देशांक केवल मौसम और मिट्टी की जानकारी मंगाने के लिए (30 मिनट के 2-दशमलव अस्थायी कैश के साथ) उपयोग होते हैं और किसी पहचान से नहीं जुड़ते।',
      },
      {
        title: 'सारा सहेजा डेटा केवल IndexedDB में',
        detail:
          'आपकी प्रोफ़ाइल, बुवाई तारीख़, सहेजी गई सलाह, फ़ोटो जाँच, कैलेंडर बदलाव, अनुस्मारक और प्रभाव आँकड़े केवल आपके ब्राउज़र के IndexedDB (kisanmitra-db) में रहते हैं।',
      },
      {
        title: 'फ़ोटो और सवाल सर्वर पर सेव नहीं होते',
        detail: 'संपीड़ित फ़ोटो और सवाल store: false के साथ प्रोसेस होकर तुरंत हटा दिए जाते हैं।',
      },
    ],
    referralHeading: 'कृषि विशेषज्ञ सहायता व हेल्पलाइन',
    referralBody:
      'किसानमित्र केवल सहायक जानकारी देता है। सिंचाई, बुवाई या छिड़काव के बड़े निर्णय से पहले स्थानीय कृषि विज्ञान केंद्र (KVK), कृषि अधिकारी या किसान कॉल सेंटर से सलाह लें।',
    referralHours: 'किसान कॉल सेंटर • 1800-180-1551 (निःशुल्क, सुबह 6 – रात 10 बजे)',
    consentActivePrefix: 'सहमति इस डिवाइस पर दर्ज की गई:',
    consentDemoOrNone:
      'इस डिवाइस पर अभी कोई व्यक्तिगत प्रोफ़ाइल सहेजी नहीं है (या डेमो मोड चालू है)। आप फिर भी सारा कैश डेटा साफ़ कर सकते हैं।',
    consentDescription:
      'आप कभी भी अपनी सहमति वापस ले सकते हैं। डेटा हटाने से आपके फ़ोन से खेत सेटअप, सहेजी गई सलाह, फ़ोटो जाँच, अनुस्मारक, मौसम/मिट्टी कैश और प्रभाव आँकड़े स्थायी रूप से मिट जाएंगे।',
    modalTitle: 'सहमति वापसी और डेटा हटाने की पुष्टि करें',
    modalItemsTitle: 'इस ब्राउज़र से निम्नलिखित जानकारी स्थायी रूप से हट जाएगी:',
    modalItems: [
      'खेत प्रोफ़ाइल, ज़िला, फसल, बुवाई तारीख़ और सहमति रिकॉर्ड',
      'सभी ऑफ़लाइन सहेजी गई सलाह और फ़ोटो जाँच',
      'फसल कैलेंडर बदलाव और स्थानीय अनुस्मारक',
      'कैश मौसम/मिट्टी डेटा और गुमनाम प्रभाव आँकड़े',
    ],
    modalConfirmBtn: 'हाँ, सारा स्थानीय डेटा हटाएँ',
    deletingLabel: 'डेटा हटाया जा रहा है...',
    deleteError: 'स्थानीय डेटा हटाने में समस्या आई। कृपया पुनः प्रयास करें।',
  },
  mr: {
    subtitle: 'माहिती स्रोत, मर्यादा, स्थानिक गोपनीयता आणि संमती नियंत्रणाची स्पष्ट माहिती.',
    sourcesSubtitle:
      'प्रत्येक सल्ल्यासोबत माहितीचा स्रोत, दिनांक/विलंब आणि नियम व AI च्या मर्यादा स्पष्टपणे दाखवल्या जातात.',
    sources: [
      {
        id: 'open-meteo',
        title: 'Open-Meteo ७ दिवसांचा हवामान अंदाज',
        cadenceLabel: 'अद्यतन वारंवारता',
        cadence:
          'थेट ७ दिवसांचा अंदाज (Asia/Kolkata वेळ), सर्व्हर मेमरीमध्ये ३० मिनिटांसाठी (~१.१ किमी गोलाकार समन्वयांकावर) तात्पुरते जतन.',
        dateLagLabel: 'दिनांक मर्यादा',
        dateLag: 'आजपासून +६ दिवसांपर्यंत (प्रत्येक अंदाजात dataDateRange दाखवला जातो).',
        limitationLabel: 'मर्यादा',
        limitation:
          'हवामान अंदाजाची अनिश्चितता पावसाच्या प्रमाणातील फरक आणि दिवसांच्या अंतरावर अवलंबून असते (१–३ दिवसांचा अंदाज ४–७ दिवसांपेक्षा अधिक अचूक असतो; ३०%–७०% शक्यतेत अनिश्चितता जास्त असते). शेतातील पर्जन्यमापक नाही.',
      },
      {
        id: 'nasa-power',
        title: 'NASA POWER GWETTOP व GWETROOT मातीचा ओलावा',
        cadenceLabel: 'अद्यतन वारंवारता',
        cadence:
          'दैनिक उपग्रह-आधारित पृष्ठभाग (GWETTOP) आणि मुळांजवळील (GWETROOT) ओलावा निर्देशांक (०.०–१.०), ३० मिनिटे कॅश.',
        dateLagLabel: 'प्रक्रिया विलंब (Lag)',
        dateLag:
          'उपग्रह प्रक्रियेमुळे साधारण २–५ दिवसांचा विलंब असतो. अ‍ॅप १४ दिवसांचा डेटा मागवून -९९९ रिकामी मूल्ये वगळते आणि सर्वात अलीकडील वैध तारीख व विलंब दिवस दाखवते.',
        limitationLabel: 'मर्यादा',
        limitation:
          'हा प्रादेशिक ग्रिड पातळीवरील अंदाज आहे, शेतातील सेन्सर नाही. ठिबक सिंचन किंवा बांधातील साचलेले पाणी यातून मोजले जात नाही.',
      },
      {
        id: 'crop-rules',
        title: 'पीक नियम (/server/rules/*.json)',
        cadenceLabel: 'अद्यतन स्थिती',
        cadence:
          '८ पिकांसाठी (कापूस, सोयाबीन, गहू, मका, बाजरी, कांदा, ज्वारी, हरभरा) अवस्था व मर्यादेवर आधारित नियम.',
        dateLagLabel: 'तज्ज्ञ पडताळणी स्थिती',
        dateLag: VALIDATED_BY_TEXT,
        limitationLabel: 'मर्यादा',
        limitation:
          'हे प्रातिनिधिक नियम आहेत. वाण, जमिनीचा प्रकार आणि स्थानिक परिस्थितीनुसार कृषी विज्ञान केंद्र (KVK) कडून खात्री करा.',
        badge: VALIDATED_BY_TEXT,
      },
      {
        id: 'gemini',
        title: 'Gemini AI (Flash — GEMINI_MODEL env द्वारे)',
        cadenceLabel: 'वापर व गोपनीयता',
        cadence:
          '@google/genai Interactions API द्वारे store: false सह. ऑफलाइन असल्यास किंवा की नसल्यास आपोआप नियम-आधारित मजकूर (usedFallback: true) वापरला जातो.',
        dateLagLabel: 'मर्यादित वापर',
        dateLag:
          'याचा वापर फक्त स्थानिक भाषेत (मराठी/हिंदी/इंग्रजी) सल्ला लिहिण्यासाठी, हवामान/माती संदर्भावर आधारित आवाज प्रश्नोत्तरांसाठी आणि प्राथमिक फोटो तपासणीसाठी होतो.',
        limitationLabel: 'मर्यादा',
        limitation:
          'हे कधीही अंतिम निदान नाही. AI ला नियम बदलण्याची किंवा रासायनिक मात्रा/उत्पादनाची हमी देण्याची परवानगी नाही.',
      },
    ],
    liveWeatherLabel: 'सध्या लोड केलेला हवामान कालावधी',
    liveSoilLabel: 'सध्या लोड केलेला माती कालावधी',
    daysSuffix: 'दिवस विलंब',
    privacySubtitle: 'किमान डेटा आणि फक्त-स्थानिक साठवणुकीच्या तत्त्वावर आधारित.',
    privacyBullets: [
      {
        title: 'कोणतेही खाते किंवा सर्व्हर डेटाबेस नाही',
        detail: 'लॉगिन, फोन नंबर नोंदणी किंवा शेतकरी माहिती साठवणारा केंद्रीय डेटाबेस नाही.',
      },
      {
        title: 'स्थान माहिती फक्त तात्पुरत्या वापरासाठी',
        detail:
          'हवामान व मातीची माहिती मिळवण्यासाठीच निर्देशांक तात्पुरते वापरले जातात (२ दशांशापर्यंत ३० मिनिटे कॅश) आणि ते कोणत्याही ओळखीशी जोडले जात नाहीत.',
      },
      {
        title: 'सर्व माहिती फक्त IndexedDB मध्ये राहते',
        detail:
          'शेत सेटअप, पेरणीची तारीख, जतन केलेले सल्ले, फोटो तपासण्या, कॅलेंडर बदल, स्मरणपत्रे आणि परिणाम आकडेवारी फक्त तुमच्या ब्राउझरच्या IndexedDB (kisanmitra-db) मध्ये राहते.',
      },
      {
        title: 'फोटो व प्रश्न सर्व्हरवर साठवले जात नाहीत',
        detail: 'लहान केलेले फोटो व प्रश्न store: false सह प्रक्रिया होऊन लगेच टाकून दिले जातात.',
      },
    ],
    referralHeading: 'कृषी तज्ज्ञ सल्ला व हेल्पलाइन',
    referralBody:
      'किसानमित्र हे फक्त सहाय्यक साधन आहे. सिंचन, पेरणी किंवा फवारणीच्या मोठ्या निर्णयापूर्वी स्थानिक कृषी विज्ञान केंद्र (KVK), कृषी अधिकारी किंवा किसान कॉल सेंटरचा सल्ला घ्या.',
    referralHours: 'किसान कॉल सेंटर • 1800-180-1551 (मोफत, सकाळी ६ – रात्री १०)',
    consentActivePrefix: 'या डिव्हाइसवर संमती नोंदवली:',
    consentDemoOrNone:
      'सध्या या डिव्हाइसवर वैयक्तिक शेत प्रोफाइल जतन केलेले नाही (किंवा डेमो मोड सुरू आहे). तरीही तुम्ही सर्व कॅश डेटा पुसू शकता.',
    consentDescription:
      'तुम्ही कधीही तुमची संमती मागे घेऊ शकता. स्थानिक डेटा हटवल्यास शेत सेटअप, जतन केलेले सल्ले, फोटो तपासण्या, स्मरणपत्रे, हवामान/माती कॅश आणि परिणाम नोंदी कायमच्या पुसल्या जातील.',
    modalTitle: 'संमती मागे घेणे व सर्व डेटा पुसण्याची खात्री करा',
    modalItemsTitle: 'या ब्राउझरमधून खालील माहिती कायमची पुसली जाईल:',
    modalItems: [
      'शेत प्रोफाइल, जिल्हा, पीक, पेरणी तारीख आणि संमती नोंद',
      'सर्व ऑफलाइन जतन केलेले सल्ले आणि पीक फोटो तपासण्या',
      'पीक कॅलेंडर बदल आणि स्थानिक स्मरणपत्रे',
      'कॅश केलेला हवामान/माती डेटा आणि अनामिक परिणाम आकडेवारी',
    ],
    modalConfirmBtn: 'होय, सर्व स्थानिक डेटा पुसा',
    deletingLabel: 'स्थानिक डेटा पुसला जात आहे...',
    deleteError: 'स्थानिक डेटा पुसताना अडचण आली. कृपया पुन्हा प्रयत्न करा.',
  },
};

function formatTimestamp(iso: string, lang: LanguageCode): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  const locale = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';
  return parsed.toLocaleString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function About(): ReactElement {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { language, a11y, profile, weather, soil, resetAllAppData } = useApp();
  const lang: LanguageCode = language === 'hi' || language === 'mr' ? language : 'en';
  const copy = COPY[lang];

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletedSuccess, setDeletedSuccess] = useState(false);

  useEffect(() => {
    if (!confirmOpen) return;
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !deleting) {
        setConfirmOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmOpen, deleting]);

  const handleConfirmDelete = async (): Promise<void> => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await resetAllAppData();
      setDeletedSuccess(true);
      setConfirmOpen(false);
      navigate('/onboarding', { replace: true });
    } catch {
      setDeleteError(copy.deleteError);
      setDeleting(false);
    }
  };

  const cardClass = a11y.highContrast
    ? 'border-2 border-slate-900 bg-white'
    : 'border border-slate-200 bg-white shadow-sm';

  const getSourceIcon = (id: string): ReactElement => {
    switch (id) {
      case 'open-meteo':
        return <CloudRain className="h-5 w-5 text-sky-700" aria-hidden="true" />;
      case 'nasa-power':
        return <Droplets className="h-5 w-5 text-teal-700" aria-hidden="true" />;
      case 'crop-rules':
        return <FileText className="h-5 w-5 text-emerald-700" aria-hidden="true" />;
      default:
        return <Sparkles className="h-5 w-5 text-amber-700" aria-hidden="true" />;
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-8">
      <header className="space-y-1">
        <div className="flex items-center gap-2.5">
          <Info className="h-7 w-7 shrink-0 text-emerald-700" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            {t('about.title', { defaultValue: 'About, Data Sources & Privacy' })}
          </h1>
        </div>
        <p className="text-sm text-slate-700">{copy.subtitle}</p>
      </header>

      {deletedSuccess && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 font-semibold text-emerald-950"
        >
          <Check className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{t('about.deleted_done', { defaultValue: 'All local data cleared.' })}</span>
        </div>
      )}

      {/* Data Sources & Limitations */}
      <section aria-labelledby="about-sources-heading" className="space-y-3">
        <div>
          <h2 id="about-sources-heading" className="text-lg font-bold text-slate-900 sm:text-xl">
            {t('about.sources_heading', { defaultValue: 'Data Sources' })} &amp;{' '}
            {t('about.limitations_heading', { defaultValue: 'Limitations' })}
          </h2>
          <p className="mt-1 text-sm text-slate-700">{copy.sourcesSubtitle}</p>
        </div>

        <div className="space-y-3">
          {copy.sources.map((src) => (
            <article key={src.id} className={`rounded-2xl p-4 sm:p-5 ${cardClass}`}>
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                  {getSourceIcon(src.id)}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <h3 className="text-base font-bold text-slate-900 sm:text-lg">{src.title}</h3>

                  {src.badge && (
                    <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950 sm:text-sm">
                      {src.badge}
                    </p>
                  )}

                  <dl className="space-y-1.5 text-sm leading-relaxed text-slate-800">
                    <div>
                      <dt className="inline font-semibold text-slate-900">{src.cadenceLabel}: </dt>
                      <dd className="inline">{src.cadence}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-slate-900">{src.dateLagLabel}: </dt>
                      <dd className="inline">{src.dateLag}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-slate-900">
                        {src.limitationLabel}:{' '}
                      </dt>
                      <dd className="inline">{src.limitation}</dd>
                    </div>
                  </dl>

                  {src.id === 'open-meteo' && weather && (
                    <p className="rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-950">
                      {copy.liveWeatherLabel}: {weather.dataDateRange.start} →{' '}
                      {weather.dataDateRange.end} ({t('common.confidence', { defaultValue: 'Confidence' })}:{' '}
                      {t(`common.confidence_${weather.confidence}`)})
                    </p>
                  )}

                  {src.id === 'nasa-power' && soil && (
                    <p className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-950">
                      {copy.liveSoilLabel}: {soil.dataDateRange.start} → {soil.dataDateRange.end} (
                      {soil.lagDays} {copy.daysSuffix})
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Plain-Language Privacy Policy */}
      <section
        aria-labelledby="about-privacy-heading"
        className={`rounded-2xl p-4 sm:p-5 ${cardClass}`}
      >
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" aria-hidden="true" />
          <div className="space-y-3">
            <div>
              <h2
                id="about-privacy-heading"
                className="text-lg font-bold text-slate-900 sm:text-xl"
              >
                {t('about.privacy_heading', { defaultValue: 'Plain-Language Privacy Policy' })}
              </h2>
              <p className="mt-1 text-sm text-slate-700">{copy.privacySubtitle}</p>
            </div>

            <ul className="space-y-2.5">
              {copy.privacyBullets.map((item) => (
                <li key={item.title} className="rounded-xl bg-slate-50 p-3">
                  <p className="text-sm font-bold text-slate-900">{item.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-slate-700">{item.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Expert Referral Block */}
      <section
        aria-labelledby="about-referral-heading"
        className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 text-emerald-950 sm:p-5"
      >
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-emerald-800" aria-hidden="true" />
          <div className="flex-1 space-y-2.5">
            <h2 id="about-referral-heading" className="text-lg font-bold">
              {copy.referralHeading}
            </h2>
            <p className="text-sm leading-relaxed">{copy.referralBody}</p>
            <p className="text-sm font-semibold">
              {t('common.kvk_referral', {
                defaultValue: 'Krishi Vigyan Kendra (KVK) / Agriculture Officer',
              })}{' '}
              • {copy.referralHours}
            </p>
            <p className="text-xs text-emerald-900">
              {t('common.confirm_officer', {
                defaultValue:
                  'Confirm major irrigation or spray decisions with your local agriculture officer or Krishi Vigyan Kendra.',
              })}
            </p>
            <div className="pt-1">
              <a
                href="tel:18001801551"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-base font-semibold text-white hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2"
              >
                <Phone className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t('common.call_now', { defaultValue: 'Call 1800-180-1551' })}</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Consent Withdrawal & Delete All Local Data */}
      <section
        aria-labelledby="about-consent-heading"
        className={`rounded-2xl p-4 sm:p-5 ${
          a11y.highContrast
            ? 'border-2 border-red-900 bg-white'
            : 'border border-red-200 bg-red-50/40'
        }`}
      >
        <h2 id="about-consent-heading" className="text-lg font-bold text-slate-900 sm:text-xl">
          {t('about.consent_heading', { defaultValue: 'Consent Withdrawal & Local Data Control' })}
        </h2>

        <p className="mt-2 rounded-xl bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 ring-1 ring-slate-200">
          {profile?.consentAccepted
            ? `${copy.consentActivePrefix} ${formatTimestamp(profile.consentTimestamp, lang)}${
                profile.districtName ? ` (${profile.districtName})` : ''
              }`
            : copy.consentDemoOrNone}
        </p>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-800">{copy.consentDescription}</p>

        <div className="mt-4">
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setConfirmOpen(true);
            }}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-base font-semibold text-white hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-600 focus:ring-offset-2 sm:w-auto"
          >
            <Trash2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {t('about.withdraw_delete_btn', {
                defaultValue: 'Withdraw Consent & Delete All Local Data',
              })}
            </span>
          </button>
        </div>
      </section>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => {
            if (!deleting) setConfirmOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-confirm-modal-title"
            className="w-full max-w-md rounded-2xl border-2 border-slate-900 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="delete-confirm-modal-title" className="text-lg font-bold text-slate-900">
                {copy.modalTitle}
              </h3>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmOpen(false)}
                aria-label={t('common.close', { defaultValue: 'Close' })}
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-slate-800">
              {t('about.delete_confirm_msg', {
                defaultValue:
                  'This will permanently erase your farm setup, saved advisories, photo checks, reminders, and feedback from this device. Continue?',
              })}
            </p>

            <div className="mt-3 rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
                {copy.modalItemsTitle}
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-700">
                {copy.modalItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            {deleteError && (
              <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
                {deleteError}
              </p>
            )}

            <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmOpen(false)}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-base font-semibold text-slate-900 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:opacity-50"
              >
                {t('common.cancel', { defaultValue: 'Cancel' })}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-base font-semibold text-white hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-600 focus:ring-offset-2 disabled:opacity-60"
              >
                <Trash2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{deleting ? copy.deletingLabel : copy.modalConfirmBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default About;
