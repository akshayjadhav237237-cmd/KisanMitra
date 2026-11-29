import type {
  AdvisoryResponse,
  AskResponse,
  DemoProfileBundle,
  FarmerProfile,
  LanguageCode,
  SoilResponse,
  TriageResponse,
  WeatherResponse,
} from '../types/contract';

const MS_PER_DAY = 86_400_000;

function isoDateOffset(offsetDays: number): string {
  const date = new Date(Date.now() + offsetDays * MS_PER_DAY);
  return date.toISOString().slice(0, 10);
}

const GENERATED_AT = new Date().toISOString();
const TODAY = isoDateOffset(0);
const RULE_VALIDATED_BY =
  'Validated by: [Agronomy Expert Placeholder — Pending local ICAR/MPKV verification]';

function makeFarmerProfile(params: {
  districtId: string;
  districtName: string;
  lat: number;
  lon: number;
  crop: FarmerProfile['crop'];
  daysAfterSowing: number;
}): FarmerProfile {
  return {
    id: 'current',
    language: 'en',
    districtId: params.districtId,
    districtName: params.districtName,
    lat: params.lat,
    lon: params.lon,
    locationSource: 'demo',
    crop: params.crop,
    sowingDate: isoDateOffset(-params.daysAfterSowing),
    consentAccepted: true,
    consentTimestamp: GENERATED_AT,
    updatedAt: GENERATED_AT,
  };
}

// ---------------------------------------------------------------------------
// 1. DHULE — COTTON (Day 48, Square Formation, Dry-to-Moderate Soil, Upcoming Rain Decision)
// ---------------------------------------------------------------------------

const dhuleWeather: WeatherResponse = {
  source: 'Open-Meteo',
  fetchedAt: GENERATED_AT,
  cached: true,
  location: { lat: 20.9042, lon: 74.7749 },
  dataDateRange: { start: isoDateOffset(0), end: isoDateOffset(6) },
  confidence: 'medium',
  uncertaintyLabel:
    'Medium confidence: scattered shower probability (62% tomorrow) makes exact rainfall totals uncertain.',
  days: [
    {
      date: isoDateOffset(0),
      tempMinC: 22,
      tempMaxC: 33,
      rainMm: 1.5,
      rainProbPct: 25,
      windMaxKmh: 11,
      humidityMeanPct: 58,
      dayConfidence: 'high',
    },
    {
      date: isoDateOffset(1),
      tempMinC: 21,
      tempMaxC: 31,
      rainMm: 9.5,
      rainProbPct: 62,
      windMaxKmh: 14,
      humidityMeanPct: 68,
      dayConfidence: 'medium',
    },
    {
      date: isoDateOffset(2),
      tempMinC: 21,
      tempMaxC: 32,
      rainMm: 4.0,
      rainProbPct: 45,
      windMaxKmh: 13,
      humidityMeanPct: 64,
      dayConfidence: 'medium',
    },
    {
      date: isoDateOffset(3),
      tempMinC: 22,
      tempMaxC: 32,
      rainMm: 1.0,
      rainProbPct: 25,
      windMaxKmh: 12,
      humidityMeanPct: 59,
      dayConfidence: 'medium',
    },
    {
      date: isoDateOffset(4),
      tempMinC: 22,
      tempMaxC: 33,
      rainMm: 0,
      rainProbPct: 15,
      windMaxKmh: 10,
      humidityMeanPct: 54,
      dayConfidence: 'medium',
    },
    {
      date: isoDateOffset(5),
      tempMinC: 22,
      tempMaxC: 34,
      rainMm: 0,
      rainProbPct: 10,
      windMaxKmh: 9,
      humidityMeanPct: 50,
      dayConfidence: 'low',
    },
    {
      date: isoDateOffset(6),
      tempMinC: 23,
      tempMaxC: 34,
      rainMm: 0,
      rainProbPct: 10,
      windMaxKmh: 10,
      humidityMeanPct: 49,
      dayConfidence: 'low',
    },
  ],
  summary: {
    next48hRainMm: 11.0,
    maxRainProb48h: 62,
    maxWind48h: 14,
    heavyRainRisk: false,
  },
  isDemo: true,
};

const dhuleSoilStart = isoDateOffset(-9);
const dhuleSoilEnd = isoDateOffset(-3);
const dhuleSoilLagNote = `NASA POWER satellite soil wetness has a 3-day processing lag (latest valid data: ${dhuleSoilEnd}).`;

const dhuleSoil: SoilResponse = {
  source: 'NASA POWER API (GEOS-IT)',
  fetchedAt: GENERATED_AT,
  cached: true,
  location: { lat: 20.9042, lon: 74.7749 },
  dataDateRange: { start: dhuleSoilStart, end: dhuleSoilEnd },
  lagDays: 3,
  lagNote: dhuleSoilLagNote,
  latestTop: 0.31,
  latestRoot: 0.36,
  avgTop: 0.36,
  avgRoot: 0.4,
  trend: 'drying',
  category: 'dry',
  points: [
    { date: isoDateOffset(-9), gwettop: 0.42, gwetroot: 0.44 },
    { date: isoDateOffset(-8), gwettop: 0.4, gwetroot: 0.43 },
    { date: isoDateOffset(-7), gwettop: 0.38, gwetroot: 0.41 },
    { date: isoDateOffset(-6), gwettop: 0.36, gwetroot: 0.4 },
    { date: isoDateOffset(-5), gwettop: 0.34, gwetroot: 0.39 },
    { date: isoDateOffset(-4), gwettop: 0.32, gwetroot: 0.37 },
    { date: isoDateOffset(-3), gwettop: 0.31, gwetroot: 0.36 },
  ],
  isDemo: true,
};

const dhuleAdvisorySources = [
  {
    name: 'Open-Meteo 7-Day Forecast',
    date: `${dhuleWeather.dataDateRange.start} to ${dhuleWeather.dataDateRange.end}`,
    note: '48h rain estimate: 11.0 mm (62% max probability), max wind 14 km/h',
  },
  {
    name: 'NASA POWER API (GEOS-IT)',
    date: `${dhuleSoilStart} to ${dhuleSoilEnd}`,
    note: dhuleSoilLagNote,
  },
  {
    name: 'KisanMitra Crop Rules (cotton.json)',
    date: TODAY,
    validatedBy: RULE_VALIDATED_BY,
  },
];

const dhuleAdvisory: Record<LanguageCode, AdvisoryResponse> = {
  en: {
    id: 'demo-adv-dhule-cotton-en',
    crop: 'cotton',
    stage: {
      id: 'squaring',
      name: 'Square Formation & Early Flowering',
      daysAfterSowing: 48,
    },
    language: 'en',
    headline: 'Hold irrigation for 48 hours and watch tomorrow’s rain.',
    spokenSummary:
      'Your Dhule cotton crop is at day 48 in square formation. Although soil moisture is drying at 0.31 surface and 0.36 root-zone, 11 mm of rain with 62 percent chance is forecast in the next 48 hours. Wait two days before irrigating, use caution on spraying, and check your field after tomorrow’s showers.',
    decisions: {
      irrigation: 'hold',
      sprayWindow: 'caution',
      timingNote:
        'Square initiation is moisture-sensitive; hold irrigation for 48 hours to see if the forecast 11 mm shower arrives before scheduling protective watering.',
      heavyRainAlert: 'none',
    },
    actions: [
      {
        id: 'dhule-act-1',
        category: 'irrigation',
        title: 'Pause irrigation for 48 hours',
        detail:
          'Save water and pumping effort while watching tomorrow’s 62% rain chance (9.5 mm forecast). Re-check soil wetness at 10 cm depth in 2 days.',
        urgency: 'high',
        evidence: [
          { label: 'Rain forecast 48h', value: '11.0 mm (62% peak prob)', source: 'Open-Meteo', date: TODAY },
          { label: 'Soil surface wetness', value: '0.31 (dry-to-moderate, drying trend)', source: 'NASA POWER', date: dhuleSoilEnd },
        ],
      },
      {
        id: 'dhule-act-2',
        category: 'spray',
        title: 'Hold non-urgent spraying until after rain',
        detail:
          'Day 2 rain probability (62%) can wash off foliar sprays. If urgent, consult KVK first and use only calm morning hours today (wind <= 11 km/h).',
        urgency: 'medium',
        evidence: [
          { label: 'Wind max 48h', value: '14 km/h', source: 'Open-Meteo', date: TODAY },
          { label: 'Rain probability day 2', value: '62%', source: 'Open-Meteo', date: TODAY },
        ],
      },
      {
        id: 'dhule-act-3',
        category: 'crop_stage',
        title: 'Scout squares & pheromone traps',
        detail:
          'Check 10–15 plants for square drop and maintain 2–3 pheromone traps per acre for pink bollworm monitoring.',
        urgency: 'medium',
        evidence: [
          { label: 'Crop stage day', value: 'Day 48 — Square Formation', source: 'KisanMitra Crop Rules', date: TODAY },
        ],
      },
    ],
    weeklyOutlook: {
      windowLabel: '7-day outlook',
      irrigationNote: 'Expect 11 mm rain in next 48 hours; re-evaluate irrigation need on Day 3 based on actual rainfall.',
      sprayNote: 'Avoid spraying Days 1–2 (rain risk); window opens Day 3 if wind stays below 15 km/h.',
      summary: 'Mixed week — shower risk early, drying mid-week. Monitor crop closely.',
    },
    alerts: {
      heavyRain: { active: false, level: 'none' as const, maxRainMm: 9.5, date: isoDateOffset(1), message: '' },
      heat: { active: false, maxTempC: 33, date: isoDateOffset(0), message: '' },
    },
    reasons: [
      'Open-Meteo forecasts 11.0 mm rain over the next 48 hours with 62% peak probability tomorrow, crossing the 10 mm / 60% rain-skip rule.',
      'NASA POWER shows dry-to-moderate root-zone wetness (0.36) and surface wetness (0.31) on a drying trend, lagged by 3 days — verify soil by hand before irrigating.',
      'Cotton at 48 days after sowing (square formation) has high moisture sensitivity, so irrigate promptly if expected showers miss your plot.',
    ],
    sources: dhuleAdvisorySources,
    uncertainty: {
      confidence: 'medium',
      label:
        'Medium certainty: scattered rain (62% probability) may vary across villages, and NASA satellite soil data lags by 3 days.',
    },
    expertConfirmNote:
      'Please confirm major irrigation or spray decisions with your local agriculture officer or Krishi Vigyan Kendra.',
    referral: {
      name: 'KVK Dhule / Kisan Call Centre',
      phone: '1800-180-1551',
      note: 'Free agronomy helpline (6 AM – 10 PM) — verify locally before chemical use.',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  hi: {
    id: 'demo-adv-dhule-cotton-hi',
    crop: 'cotton',
    stage: {
      id: 'squaring',
      name: 'कली (स्क्वेयर) एवं शुरुआती फूल अवस्था',
      daysAfterSowing: 48,
    },
    language: 'hi',
    headline: 'अगले 48 घंटे सिंचाई रोकें और कल की बारिश देखें।',
    spokenSummary:
      'धुले में आपकी कपास की फसल बुवाई के 48 दिन पर कली बनने की अवस्था में है। हालांकि मिट्टी सूख रही है (ऊपरी नमी 0.31 और जड़ नमी 0.36), लेकिन अगले 48 घंटों में 62 प्रतिशत संभावना के साथ लगभग 11 मिमी बारिश का अनुमान है। दो दिन रुककर खेत की नमी देखकर ही सिंचाई का फैसला लें।',
    decisions: {
      irrigation: 'hold',
      sprayWindow: 'caution',
      timingNote:
        'कली बनते समय फसल नमी के प्रति संवेदनशील होती है; कल की संभावित 11 मिमी बारिश के बाद ही सिंचाई तय करें।',
      heavyRainAlert: 'none',
    },
    actions: [
      {
        id: 'dhule-act-1',
        category: 'irrigation',
        title: '48 घंटे तक सिंचाई रोक कर रखें',
        detail:
          'कल 62% बारिश की संभावना (9.5 मिमी अनुमान) है। दो दिन बाद खेत में 10 सेमी गहराई पर नमी हाथ से जांचें।',
        urgency: 'high',
      },
      {
        id: 'dhule-act-2',
        category: 'spray',
        title: 'जरूरी न हो तो कल की बारिश से पहले छिड़काव टालें',
        detail:
          '62% बारिश संभावना के कारण दवा धुल सकती है। छिड़काव से पहले कृषि अधिकारी या केवीके से पुष्टि करें।',
        urgency: 'medium',
      },
      {
        id: 'dhule-act-3',
        category: 'crop_stage',
        title: 'कलियों और फेरोमोन ट्रैप की जांच करें',
        detail:
          '10–15 पौधों पर कली झड़ने की जांच करें और गुलाबी सुंडी निगरानी के लिए प्रति एकड़ 2–3 फेरोमोन ट्रैप देखें।',
        urgency: 'medium',
      },
    ],
    reasons: [
      'Open-Meteo पूर्वानुमान के अनुसार अगले 48 घंटों में 11.0 मिमी बारिश (62% संभावना) हो सकती है।',
      'NASA POWER उपग्रह डेटा में मिट्टी सूखती हुई (ऊपरी 0.31, जड़ 0.36) दिख रही है और डेटा 3 दिन पुराना है।',
      '48 दिन की कपास में कली बनना संवेदनशील अवस्था है; यदि आपके गांव में बारिश न हो तो तुरंत हल्की सिंचाई करें।',
    ],
    sources: dhuleAdvisorySources,
    uncertainty: {
      confidence: 'medium',
      label:
        'मध्यम भरोसा: छिटपुट बारिश (62% संभावना) हर गांव में एक जैसी नहीं होती, और उपग्रह मिट्टी डेटा 3 दिन पीछे है।',
    },
    expertConfirmNote:
      'सिंचाई या छिड़काव का कोई भी बड़ा निर्णय लेने से पहले अपने स्थानीय कृषि अधिकारी या कृषि विज्ञान केंद्र से पुष्टि करें।',
    referral: {
      name: 'केवीके धुले / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'निःशुल्क कृषि सलाह सेवा (सुबह 6 – रात 10 बजे)।',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  mr: {
    id: 'demo-adv-dhule-cotton-mr',
    crop: 'cotton',
    stage: {
      id: 'squaring',
      name: 'पात्या लागणे व सुरुवातीचा फुलोरा',
      daysAfterSowing: 48,
    },
    language: 'mr',
    headline: 'पुढील ४८ तास पाणी देणे थांबवा आणि उद्याच्या पावसाचा अंदाज पहा.',
    spokenSummary:
      'धुळे येथील तुमचे कापूस पीक पेरणीपासून ४८ दिवसांचे असून पात्या लागण्याच्या अवस्थेत आहे. जमिनीतील ओलावा कमी होत असला (वरचा थर ०.३१, मुळांजवळ ०.३६) तरी पुढील ४८ तासांत ६२ टक्के शक्यतेसह ११ मिमी पावसाचा अंदाज आहे. दोन दिवस थांबून पाऊस न पडल्यास पुढे पाणी द्या आणि फवारणीत काळजी घ्या.',
    decisions: {
      irrigation: 'hold',
      sprayWindow: 'caution',
      timingNote:
        'पात्या लागताना ओलाव्याची गरज जास्त असते; उद्याच्या अंदाजित ११ मिमी पावसाची वाट पाहूनच पुढील सिंचन ठरवा.',
      heavyRainAlert: 'none',
    },
    actions: [
      {
        id: 'dhule-act-1',
        category: 'irrigation',
        title: '४८ तास पाणी देणे पुढे ढकला',
        detail:
          'उद्या ६२% पावसाची शक्यता (९.५ मिमी अंदाज) असल्याने पाणी व वीज वाचवा. दोन दिवसांनी शेतात १० सेमी खोलीवर ओलावा तपासा.',
        urgency: 'high',
      },
      {
        id: 'dhule-act-2',
        category: 'spray',
        title: 'अतितातडीची नसल्यास फवारणी थांबवा',
        detail:
          'उद्याच्या ६२% पावसाच्या शक्यतेमुळे फवारणी धुवून जाऊ शकते. कोणत्याही फवारणीपूर्वी कृषी अधिकाऱ्यांचा सल्ला घ्या.',
        urgency: 'medium',
      },
      {
        id: 'dhule-act-3',
        category: 'crop_stage',
        title: 'पात्या गळ व कामगंध सापळे तपासा',
        detail:
          '१०–१५ झाडांची पाहणी करा आणि गुलाबी बोंडअळीच्या निरीक्षणासाठी एकरी २–३ कामगंध सापळे कार्यरत ठेवा.',
        urgency: 'medium',
      },
    ],
    reasons: [
      'Open-Meteo अंदाजानुसार पुढील ४८ तासांत ११.० मिमी पाऊस (कमाल शक्यता ६२%) अपेक्षित आहे.',
      'NASA POWER उपग्रह डेटानुसार जमिनीतील ओलावा कोरड्याकडे झुकत आहे (वर ०.३१, मुळांजवळ ०.३६) आणि हा डेटा ३ दिवसांनी मागे आहे.',
      '४८ दिवसांचा कापूस पात्या लागण्याच्या महत्त्वाच्या टप्प्यात आहे; तुमच्या शिवारात पाऊस हुकल्यास लगेच हलके पाणी द्या.',
    ],
    sources: dhuleAdvisorySources,
    uncertainty: {
      confidence: 'medium',
      label:
        'मध्यम विश्वासार्हता: ६२% पावसाची शक्यता गावनिहाय बदलू शकते आणि उपग्रह मातीची माहिती ३ दिवस जुनी आहे.',
    },
    expertConfirmNote:
      'पाणी देणे किंवा फवारणीचा कोणताही मोठा निर्णय घेण्यापूर्वी स्थानिक कृषी अधिकारी किंवा कृषी विज्ञान केंद्राशी खात्री करा.',
    referral: {
      name: 'KVK धुळे / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'मोफत कृषी सल्ला सेवा (सकाळी ६ ते रात्री १०).',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
};

const dhuleTriage: TriageResponse = {
  id: 'demo-triage-dhule-cotton',
  crop: 'cotton',
  language: 'en',
  preliminaryBanner:
    'Preliminary visual aid only — NOT a definitive diagnosis. Always verify with a local agronomy expert before taking action.',
  possible_issues: [
    {
      name: 'Possible early Alternaria / bacterial leaf spot',
      confidence: 0.62,
      visible_symptoms:
        'Small brown circular spots with pale margins seen on lower older cotton leaves.',
    },
    {
      name: 'Possible jassid / sucking pest or nutrient stress',
      confidence: 0.46,
      visible_symptoms:
        'Slight yellowing along leaf edges and mild upward cupping on newer foliage.',
    },
  ],
  general_care_steps: [
    'Inspect 10–15 plants across different rows to check whether symptoms are isolated or spreading.',
    'Remove heavily spotted older lower leaves and dispose of them outside the plot.',
    'Hold off spraying until rain passes and wind stays calm, and never mix sprays without expert guidance.',
    'Carry a fresh leaf sample or clear underside photo to KVK Dhule for accurate diagnosis.',
  ],
  refer_to_expert: true,
  expert_contact_hint:
    'Contact KVK Dhule or call Kisan Call Centre at 1800-180-1551 before purchasing or spraying any crop protection product.',
  sources: [
    {
      name: 'Sample Visual Crop Triage (Demo Cache)',
      date: TODAY,
      note: 'Preliminary visual inspection checklist only; not a laboratory or clinical diagnosis.',
      validatedBy: RULE_VALIDATED_BY,
    },
  ],
  uncertainty: {
    confidence: 'medium',
    label:
      'Moderate visual uncertainty (top match 62%): leaf spots and pest stress often look similar in field photos.',
  },
  generatedAt: GENERATED_AT,
  needsRetake: false,
  usedFallback: false,
  isDemo: true,
};

const dhuleAskSamples: Record<LanguageCode, AskResponse> = {
  en: {
    id: 'demo-ask-dhule-en',
    question: 'Should I irrigate my cotton crop today or wait for rain?',
    answer:
      'At day 48 in square formation, your satellite soil wetness is drying (0.31 surface, 0.36 root-zone, 3-day lag), but Open-Meteo shows a 62 percent rain chance with about 11 mm expected over the next 48 hours. Hold irrigation for two days, check soil moisture by hand after tomorrow’s rain window, and confirm with KVK Dhule or 1800-180-1551 if rainfall skips your farm.',
    language: 'en',
    sources: dhuleAdvisorySources,
    uncertainty: {
      confidence: 'medium',
      label: 'Forecast shower probability is 62%, and satellite soil moisture lags by 3 days.',
    },
    expertConfirmNote:
      'Please confirm major irrigation or spray decisions with your local agriculture officer or Krishi Vigyan Kendra.',
    referral: {
      name: 'KVK Dhule / Kisan Call Centre',
      phone: '1800-180-1551',
      note: 'Free agronomy helpline (6 AM – 10 PM).',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  hi: {
    id: 'demo-ask-dhule-hi',
    question: 'क्या मुझे आज कपास में सिंचाई करनी चाहिए या बारिश का इंतज़ार करूँ?',
    answer:
      'आपकी 48 दिन की कपास कली अवस्था में है और उपग्रह डेटा में नमी कम (ऊपरी 0.31, जड़ 0.36) दिख रही है, लेकिन अगले 48 घंटों में 62 प्रतिशत संभावना के साथ लगभग 11 मिमी बारिश का अनुमान है। इसलिए दो दिन सिंचाई रोकें, कल के बाद खेत की मिट्टी हाथ से जांचें और जरूरत होने पर केवीके धुले या 1800-180-1551 पर सलाह लें।',
    language: 'hi',
    sources: dhuleAdvisorySources,
    uncertainty: {
      confidence: 'medium',
      label: 'बारिश की 62% संभावना स्थानीय रूप से बदल सकती है और मिट्टी डेटा 3 दिन पीछे है।',
    },
    expertConfirmNote:
      'सिंचाई या छिड़काव का कोई भी बड़ा निर्णय लेने से पहले अपने स्थानीय कृषि अधिकारी या कृषि विज्ञान केंद्र से पुष्टि करें।',
    referral: {
      name: 'केवीके धुले / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'निःशुल्क कृषि सलाह सेवा (सुबह 6 – रात 10 बजे)।',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  mr: {
    id: 'demo-ask-dhule-mr',
    question: 'मी आज कापसाला पाणी देऊ का की पावसाची वाट पाहू?',
    answer:
      'तुमचे ४८ दिवसांचे कापूस पीक पात्या लागण्याच्या अवस्थेत आहे आणि जमिनीत ओलावा कमी होत आहे (वर ०.३१, मुळांजवळ ०.३६), पण पुढील ४८ तासांत ६२ टक्के शक्यतेसह ११ मिमी पावसाचा अंदाज आहे. म्हणून दोन दिवस पाणी देणे थांबवा, उद्याच्या पावसानंतर शेतातील ओलावा तपासा आणि गरज असल्यास KVK धुळे किंवा 1800-180-1551 वर संपर्क साधा.',
    language: 'mr',
    sources: dhuleAdvisorySources,
    uncertainty: {
      confidence: 'medium',
      label: 'पावसाची ६२% शक्यता गावनिहाय बदलू शकते आणि मातीचा डेटा ३ दिवस मागे आहे.',
    },
    expertConfirmNote:
      'पाणी देणे किंवा फवारणीचा निर्णय घेण्यापूर्वी स्थानिक कृषी अधिकारी किंवा कृषी विज्ञान केंद्राशी खात्री करा.',
    referral: {
      name: 'KVK धुळे / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'मोफत कृषी सल्ला सेवा (सकाळी ६ ते रात्री १०).',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
};

// ---------------------------------------------------------------------------
// 2. NASHIK — ONION (Day 38, Bulb Initiation, Moderate Moisture + High Wind Spray Caution)
// ---------------------------------------------------------------------------

const nashikWeather: WeatherResponse = {
  source: 'Open-Meteo',
  fetchedAt: GENERATED_AT,
  cached: true,
  location: { lat: 19.9975, lon: 73.7898 },
  dataDateRange: { start: isoDateOffset(0), end: isoDateOffset(6) },
  confidence: 'high',
  uncertaintyLabel:
    'High forecast confidence: dry skies with strong afternoon winds (up to 24 km/h) across the next 48 hours.',
  days: [
    {
      date: isoDateOffset(0),
      tempMinC: 18,
      tempMaxC: 30,
      rainMm: 0,
      rainProbPct: 10,
      windMaxKmh: 22,
      humidityMeanPct: 48,
      dayConfidence: 'high',
    },
    {
      date: isoDateOffset(1),
      tempMinC: 18,
      tempMaxC: 31,
      rainMm: 0,
      rainProbPct: 15,
      windMaxKmh: 24,
      humidityMeanPct: 46,
      dayConfidence: 'high',
    },
    {
      date: isoDateOffset(2),
      tempMinC: 17,
      tempMaxC: 30,
      rainMm: 0,
      rainProbPct: 10,
      windMaxKmh: 19,
      humidityMeanPct: 47,
      dayConfidence: 'high',
    },
    {
      date: isoDateOffset(3),
      tempMinC: 18,
      tempMaxC: 29,
      rainMm: 0.5,
      rainProbPct: 20,
      windMaxKmh: 14,
      humidityMeanPct: 50,
      dayConfidence: 'medium',
    },
    {
      date: isoDateOffset(4),
      tempMinC: 18,
      tempMaxC: 30,
      rainMm: 0,
      rainProbPct: 15,
      windMaxKmh: 13,
      humidityMeanPct: 49,
      dayConfidence: 'medium',
    },
    {
      date: isoDateOffset(5),
      tempMinC: 17,
      tempMaxC: 30,
      rainMm: 0,
      rainProbPct: 10,
      windMaxKmh: 12,
      humidityMeanPct: 47,
      dayConfidence: 'low',
    },
    {
      date: isoDateOffset(6),
      tempMinC: 17,
      tempMaxC: 30,
      rainMm: 0,
      rainProbPct: 10,
      windMaxKmh: 11,
      humidityMeanPct: 46,
      dayConfidence: 'low',
    },
  ],
  summary: {
    next48hRainMm: 0,
    maxRainProb48h: 15,
    maxWind48h: 24,
    heavyRainRisk: false,
  },
  isDemo: true,
};

const nashikSoilStart = isoDateOffset(-9);
const nashikSoilEnd = isoDateOffset(-3);
const nashikSoilLagNote = `NASA POWER satellite soil wetness has a 3-day processing lag (latest valid data: ${nashikSoilEnd}).`;

const nashikSoil: SoilResponse = {
  source: 'NASA POWER API (GEOS-IT)',
  fetchedAt: GENERATED_AT,
  cached: true,
  location: { lat: 19.9975, lon: 73.7898 },
  dataDateRange: { start: nashikSoilStart, end: nashikSoilEnd },
  lagDays: 3,
  lagNote: nashikSoilLagNote,
  latestTop: 0.45,
  latestRoot: 0.5,
  avgTop: 0.46,
  avgRoot: 0.51,
  trend: 'stable',
  category: 'moderate',
  points: [
    { date: isoDateOffset(-9), gwettop: 0.48, gwetroot: 0.52 },
    { date: isoDateOffset(-8), gwettop: 0.47, gwetroot: 0.52 },
    { date: isoDateOffset(-7), gwettop: 0.47, gwetroot: 0.51 },
    { date: isoDateOffset(-6), gwettop: 0.46, gwetroot: 0.51 },
    { date: isoDateOffset(-5), gwettop: 0.46, gwetroot: 0.51 },
    { date: isoDateOffset(-4), gwettop: 0.46, gwetroot: 0.5 },
    { date: isoDateOffset(-3), gwettop: 0.45, gwetroot: 0.5 },
  ],
  isDemo: true,
};

const nashikAdvisorySources = [
  {
    name: 'Open-Meteo 7-Day Forecast',
    date: `${nashikWeather.dataDateRange.start} to ${nashikWeather.dataDateRange.end}`,
    note: '48h rain: 0 mm (15% max probability), peak wind 24 km/h',
  },
  {
    name: 'NASA POWER API (GEOS-IT)',
    date: `${nashikSoilStart} to ${nashikSoilEnd}`,
    note: nashikSoilLagNote,
  },
  {
    name: 'KisanMitra Crop Rules (onion.json)',
    date: TODAY,
    validatedBy: RULE_VALIDATED_BY,
  },
];

const nashikAdvisory: Record<LanguageCode, AdvisoryResponse> = {
  en: {
    id: 'demo-adv-nashik-onion-en',
    crop: 'onion',
    stage: {
      id: 'bulb_initiation',
      name: 'Bulb Initiation',
      daysAfterSowing: 38,
    },
    language: 'en',
    headline: 'Soil moisture is moderate; use high-wind spray caution today.',
    spokenSummary:
      'Your Nashik onion crop is at day 38 during bulb initiation. Root-zone moisture is moderate and stable at 0.50 with zero rain expected in the next 48 hours, so monitor topsoil and schedule a light irrigation if needed. Avoid daytime spraying because winds reach 22 to 24 kilometres per hour — wait for calm winds below 15 kilometres per hour.',
    decisions: {
      irrigation: 'monitor',
      sprayWindow: 'caution',
      timingNote:
        'Bulb initiation needs even shallow moisture; avoid sudden dry-then-flood cycles that can split bulbs.',
      heavyRainAlert: 'none',
    },
    actions: [
      {
        id: 'nashik-act-1',
        category: 'spray',
        title: 'Spray caution: high wind (22–24 km/h) next 48h',
        detail:
          'Strong winds above 15 km/h cause spray drift and uneven leaf coverage. Wait until wind drops to <= 14 km/h around Day 4 or verify calm dawn air first.',
        urgency: 'high',
        evidence: [
          { label: 'Wind max 48h', value: '24 km/h', source: 'Open-Meteo', date: TODAY },
        ],
      },
      {
        id: 'nashik-act-2',
        category: 'irrigation',
        title: 'Monitor topsoil and plan light irrigation',
        detail:
          'Satellite moisture is moderate (0.45 surface / 0.50 root) with 0 mm rain ahead. Check 5–7 cm soil depth and give light drip/furrow water if drying.',
        urgency: 'medium',
        evidence: [
          { label: 'Soil category', value: 'moderate (0.50 root-zone)', source: 'NASA POWER', date: nashikSoilEnd },
          { label: 'Rain 48h', value: '0 mm (15% max prob)', source: 'Open-Meteo', date: TODAY },
        ],
      },
      {
        id: 'nashik-act-3',
        category: 'crop_stage',
        title: 'Monitor thrips on young central leaves',
        detail:
          'Dry, windy weather favors onion thrips. Place blue sticky traps and consult KVK Nashik before choosing any control measure.',
        urgency: 'medium',
        evidence: [
          { label: 'Crop stage day', value: 'Day 38 — Bulb Initiation', source: 'KisanMitra Crop Rules', date: TODAY },
        ],
      },
    ],
    weeklyOutlook: {
      windowLabel: '7-day outlook',
      irrigationNote: 'Dry week ahead — plan 2 irrigations (Days 2 and 5) for bulb-initiation water needs.',
      sprayNote: 'Spray window opens Days 2–3 when wind drops to 14 km/h; avoid high-wind mornings.',
      summary: 'Dry and windy week — prioritise irrigation schedule and choose low-wind spray windows.',
    },
    alerts: {
      heavyRain: { active: false, level: 'none' as const, maxRainMm: 0, date: isoDateOffset(0), message: '' },
      heat: { active: false, maxTempC: 31, date: isoDateOffset(1), message: '' },
    },
    reasons: [
      'Open-Meteo predicts peak wind speeds of 22 km/h today and 24 km/h tomorrow, exceeding the 15 km/h safe spray wind limit.',
      'NASA POWER shows stable moderate moisture (0.45 surface, 0.50 root-zone) with a 3-day lag and 0 mm rain forecast in 48 hours.',
      'At day 38 bulb initiation, onion feeder roots stay shallow and benefit from steady light moisture rather than heavy flooding.',
    ],
    sources: nashikAdvisorySources,
    uncertainty: {
      confidence: 'high',
      label:
        'High weather certainty for dry conditions, though local field gusts may exceed model averages and satellite soil data lags 3 days.',
    },
    expertConfirmNote:
      'Please confirm major irrigation or spray decisions with your local agriculture officer or Krishi Vigyan Kendra.',
    referral: {
      name: 'KVK Nashik / Kisan Call Centre',
      phone: '1800-180-1551',
      note: 'Free agronomy helpline (6 AM – 10 PM) — verify locally before spraying.',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  hi: {
    id: 'demo-adv-nashik-onion-hi',
    crop: 'onion',
    stage: {
      id: 'bulb_initiation',
      name: 'कंद बनना प्रारंभ अवस्था',
      daysAfterSowing: 38,
    },
    language: 'hi',
    headline: 'मिट्टी की नमी मध्यम है; तेज हवा के कारण छिड़काव में सावधानी रखें।',
    spokenSummary:
      'नासिक में आपकी प्याज की फसल 38 दिन पर कंद बनने की अवस्था में है। जड़ों की नमी 0.50 पर मध्यम और स्थिर है तथा अगले 48 घंटों में बारिश नहीं है, इसलिए मिट्टी देखकर हल्की सिंचाई की तैयारी रखें। आज और कल 22 से 24 किमी/घंटा तेज हवा के कारण दिन में छिड़काव न करें।',
    decisions: {
      irrigation: 'monitor',
      sprayWindow: 'caution',
      timingNote:
        'कंद बनते समय हल्की और नियमित नमी रखें; अचानक सूखे के बाद भारी पानी देने से कंद फटने का डर रहता है।',
      heavyRainAlert: 'none',
    },
    actions: [
      {
        id: 'nashik-act-1',
        category: 'spray',
        title: 'छिड़काव सावधानी: तेज हवा 22–24 किमी/घंटा',
        detail:
          '15 किमी/घंटा से तेज हवा में दवा उड़कर बर्बाद होती है। चौथे दिन हवा 14 किमी/घंटा से कम होने या शांत सुबह का इंतज़ार करें।',
        urgency: 'high',
      },
      {
        id: 'nashik-act-2',
        category: 'irrigation',
        title: 'ऊपरी मिट्टी जांचकर हल्की सिंचाई तय करें',
        detail:
          'नमी मध्यम (सतह 0.45, जड़ 0.50) है और 48 घंटे बारिश नहीं है। 5–7 सेमी गहराई पर नमी कम लगे तो हल्का पानी दें।',
        urgency: 'medium',
      },
      {
        id: 'nashik-act-3',
        category: 'crop_stage',
        title: 'थ्रिप्स कीट की निगरानी करें',
        detail:
          'सूखे और हवादार मौसम में थ्रिप्स बढ़ते हैं। नीले चिपचिपे जाल लगाएं और उपचार से पहले केवीके नासिक से पूछें।',
        urgency: 'medium',
      },
    ],
    reasons: [
      'Open-Meteo के अनुसार आज 22 किमी/घंटा और कल 24 किमी/घंटा हवा चलेगी, जो 15 किमी/घंटा सुरक्षित सीमा से अधिक है।',
      'NASA POWER डेटा में मध्यम स्थिर नमी (0.45 सतह, 0.50 जड़) दिख रही है और 3 दिन का उपग्रह अंतराल है।',
      '38 दिन के प्याज की जड़ें उथली होती हैं, इसलिए नियमित हल्की सिंचाई सबसे सुरक्षित रहती है।',
    ],
    sources: nashikAdvisorySources,
    uncertainty: {
      confidence: 'high',
      label:
        'अधिक भरोसा: साफ मौसम तय है, पर खुले खेत में हवा के झोंके अनुमान से तेज हो सकते हैं और मिट्टी डेटा 3 दिन पीछे है।',
    },
    expertConfirmNote:
      'सिंचाई या छिड़काव का कोई भी बड़ा निर्णय लेने से पहले अपने स्थानीय कृषि अधिकारी या कृषि विज्ञान केंद्र से पुष्टि करें।',
    referral: {
      name: 'केवीके नासिक / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'निःशुल्क कृषि सलाह सेवा (सुबह 6 – रात 10 बजे)।',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  mr: {
    id: 'demo-adv-nashik-onion-mr',
    crop: 'onion',
    stage: {
      id: 'bulb_initiation',
      name: 'कांदा पोसण्यास सुरुवात',
      daysAfterSowing: 38,
    },
    language: 'mr',
    headline: 'मातीत मध्यम ओलावा आहे; जोरदार वाऱ्यामुळे फवारणीत सावधगिरी बाळगा.',
    spokenSummary:
      'नाशिक येथील तुमचे कांदा पीक ३८ दिवसांचे असून कांदा पोसण्याच्या सुरुवातीच्या टप्प्यात आहे. जमिनीतील ओलावा मध्यम व स्थिर (०.५०) आहे आणि पुढील ४८ तासांत पाऊस नाही, त्यामुळे वरचा थर पाहून हलक्या पाण्याचे नियोजन करा. आज व उद्या ताशी २२ ते २४ किमी वेगाने वारा असल्याने फवारणी टाळा किंवा अत्यंत शांत वेळ पहा.',
    decisions: {
      irrigation: 'monitor',
      sprayWindow: 'caution',
      timingNote:
        'कांदा पोसताना उथळ थरात नियमित हलका ओलावा ठेवा; अचानक जास्त पाणी दिल्यास कांदा दुभंगू शकतो.',
      heavyRainAlert: 'none',
    },
    actions: [
      {
        id: 'nashik-act-1',
        category: 'spray',
        title: 'फवारणी सावधानता: ताशी २२–२४ किमी वेगवान वारा',
        detail:
          '१५ किमी/तास पेक्षा जास्त वाऱ्यात फवारणीचे थेंब वाहून जातात. चौथ्या दिवशी वारा १४ किमीखाली आल्यावर किंवा शांत सकाळीच काम करा.',
        urgency: 'high',
      },
      {
        id: 'nashik-act-2',
        category: 'irrigation',
        title: '५–७ सेमी खोलीवर ओलावा पाहून हलके पाणी द्या',
        detail:
          'जमिनीतील ओलावा मध्यम (वर ०.४५, मुळांजवळ ०.५०) असून ४८ तास पाऊस नाही. गरज भासल्यास ठिबक किंवा हलकी सरी द्या.',
        urgency: 'medium',
      },
      {
        id: 'nashik-act-3',
        category: 'crop_stage',
        title: 'फुलकिड्यांची (थ्रिप्स) पाहणी करा',
        detail:
          'कोरड्या व वाऱ्याच्या हवामानात फुलकिडे वाढतात. निळे चिकट सापळे लावा व फवारणीपूर्वी KVK नाशिकशी संपर्क साधा.',
        urgency: 'medium',
      },
    ],
    reasons: [
      'Open-Meteo नुसार आज २२ किमी/तास आणि उद्या २४ किमी/तास वारा राहील, जो १५ किमी/तास सुरक्षित मर्यादेपेक्षा जास्त आहे.',
      'NASA POWER डेटानुसार ओलावा मध्यम व स्थिर (वर ०.४५, मुळांजवळ ०.५०) आहे आणि हा डेटा ३ दिवसांनी मागे आहे.',
      '३८ दिवसांच्या कांद्याची मुळे उथळ असतात, त्यामुळे नियमित हलका ओलावा ठेवणे फायदेशीर ठरते.',
    ],
    sources: nashikAdvisorySources,
    uncertainty: {
      confidence: 'high',
      label:
        'उच्च विश्वासार्हता: कोरड्या हवामानाचा अंदाज स्पष्ट आहे, मात्र शेतातील वाऱ्याचे झोत थोडे अधिक असू शकतात आणि मातीची माहिती ३ दिवस जुनी आहे.',
    },
    expertConfirmNote:
      'पाणी देणे किंवा फवारणीचा कोणताही मोठा निर्णय घेण्यापूर्वी स्थानिक कृषी अधिकारी किंवा कृषी विज्ञान केंद्राशी खात्री करा.',
    referral: {
      name: 'KVK नाशिक / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'मोफत कृषी सल्ला सेवा (सकाळी ६ ते रात्री १०).',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
};

const nashikTriage: TriageResponse = {
  id: 'demo-triage-nashik-onion',
  crop: 'onion',
  language: 'en',
  preliminaryBanner:
    'Preliminary visual aid only — NOT a definitive diagnosis. Always verify with a local agronomy expert before taking action.',
  possible_issues: [
    {
      name: 'Possible early purple blotch / tip blight stress',
      confidence: 0.58,
      visible_symptoms:
        'Elongated pale-to-purplish lesions with dry leaf tips on older tubular onion leaves.',
    },
    {
      name: 'Possible onion thrips feeding streaks',
      confidence: 0.52,
      visible_symptoms:
        'Silvery-white longitudinal scratches and slight curling on young central leaves.',
    },
  ],
  general_care_steps: [
    'Scout across 10–15 spots in the field to see whether streaks or blotches are localized or spreading.',
    'Do not spray in winds above 15 km/h; wait for calm morning conditions after consulting KVK.',
    'Keep irrigation light and uniform to avoid splash-spread of fungal spores.',
    'Bring affected leaves to KVK Nashik or call 1800-180-1551 to confirm the exact pest/disease before treatment.',
  ],
  refer_to_expert: true,
  expert_contact_hint:
    'Confirm with KVK Nashik / Yashwantrao Chavan centre or call Kisan Call Centre at 1800-180-1551 before applying any spray.',
  sources: [
    {
      name: 'Sample Visual Crop Triage (Demo Cache)',
      date: TODAY,
      note: 'Preliminary visual inspection checklist only; not a definitive diagnosis.',
      validatedBy: RULE_VALIDATED_BY,
    },
  ],
  uncertainty: {
    confidence: 'medium',
    label:
      'Moderate uncertainty (top match 58%): thrips injury and early leaf blight often co-occur on onion.',
  },
  generatedAt: GENERATED_AT,
  needsRetake: false,
  usedFallback: false,
  isDemo: true,
};

const nashikAskSamples: Record<LanguageCode, AskResponse> = {
  en: {
    id: 'demo-ask-nashik-en',
    question: 'Is it safe to spray my onion crop today?',
    answer:
      'Avoid afternoon spraying today and tomorrow because Open-Meteo forecasts winds of 22 to 24 km/h, well above the 15 km/h drift limit. Your onion soil wetness is moderate at 0.50 root-zone with zero rain expected in 48 hours. Wait for wind below 15 km/h around Day 4 and confirm any treatment with KVK Nashik or 1800-180-1551.',
    language: 'en',
    sources: nashikAdvisorySources,
    uncertainty: {
      confidence: 'high',
      label: 'Dry weather forecast has high confidence; monitor local field gusts before spraying.',
    },
    expertConfirmNote:
      'Please confirm major irrigation or spray decisions with your local agriculture officer or Krishi Vigyan Kendra.',
    referral: {
      name: 'KVK Nashik / Kisan Call Centre',
      phone: '1800-180-1551',
      note: 'Free agronomy helpline (6 AM – 10 PM).',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  hi: {
    id: 'demo-ask-nashik-hi',
    question: 'क्या आज मेरी प्याज की फसल पर छिड़काव करना सुरक्षित है?',
    answer:
      'आज और कल छिड़काव से बचें क्योंकि Open-Meteo के अनुसार हवा 22 से 24 किमी/घंटा चलेगी, जो 15 किमी/घंटा की सुरक्षित सीमा से काफी तेज है। आपकी मिट्टी की नमी 0.50 मध्यम है और 48 घंटे बारिश नहीं है। चौथे दिन हवा धीमी होने का इंतज़ार करें और केवीके नासिक या 1800-180-1551 से सलाह लें।',
    language: 'hi',
    sources: nashikAdvisorySources,
    uncertainty: {
      confidence: 'high',
      label: 'साफ मौसम पर अधिक भरोसा है; खेत में हवा की गति देखकर ही छिड़काव करें।',
    },
    expertConfirmNote:
      'सिंचाई या छिड़काव का कोई भी बड़ा निर्णय लेने से पहले अपने स्थानीय कृषि अधिकारी या कृषि विज्ञान केंद्र से पुष्टि करें।',
    referral: {
      name: 'केवीके नासिक / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'निःशुल्क कृषि सलाह सेवा (सुबह 6 – रात 10 बजे)।',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  mr: {
    id: 'demo-ask-nashik-mr',
    question: 'आज कांद्यावर फवारणी करणे सुरक्षित आहे का?',
    answer:
      'आज आणि उद्या फवारणी टाळा, कारण Open-Meteo नुसार वारा ताशी २२ ते २४ किमी वेगाने वाहणार आहे, जो १५ किमी/तास मर्यादेपेक्षा खूप जास्त आहे. तुमच्या जमिनीतील ओलावा ०.५० मध्यम असून ४८ तास पाऊस नाही. चौथ्या दिवशी वारा शांत झाल्यावर आणि KVK नाशिक किंवा 1800-180-1551 चा सल्ला घेऊनच फवारणी करा.',
    language: 'mr',
    sources: nashikAdvisorySources,
    uncertainty: {
      confidence: 'high',
      label: 'कोरड्या हवामानाचा अंदाज विश्वासार्ह आहे; शेतातील प्रत्यक्ष वारा पाहून निर्णय घ्या.',
    },
    expertConfirmNote:
      'पाणी देणे किंवा फवारणीचा निर्णय घेण्यापूर्वी स्थानिक कृषी अधिकारी किंवा कृषी विज्ञान केंद्राशी खात्री करा.',
    referral: {
      name: 'KVK नाशिक / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'मोफत कृषी सल्ला सेवा (सकाळी ६ ते रात्री १०).',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
};

// ---------------------------------------------------------------------------
// 3. LATUR — SOYBEAN (Day 55, Pod Filling, Heavy Rain Watch & Fungal-Risk Caution)
// ---------------------------------------------------------------------------

const laturWeather: WeatherResponse = {
  source: 'Open-Meteo',
  fetchedAt: GENERATED_AT,
  cached: true,
  location: { lat: 18.4088, lon: 76.5604 },
  dataDateRange: { start: isoDateOffset(0), end: isoDateOffset(6) },
  confidence: 'low',
  uncertaintyLabel:
    'Low confidence on exact shower totals: heavy rain (28 mm tomorrow) is likely, though timing and intensity vary locally.',
  days: [
    {
      date: isoDateOffset(0),
      tempMinC: 22,
      tempMaxC: 29,
      rainMm: 6.0,
      rainProbPct: 65,
      windMaxKmh: 16,
      humidityMeanPct: 80,
      dayConfidence: 'medium',
    },
    {
      date: isoDateOffset(1),
      tempMinC: 21,
      tempMaxC: 27,
      rainMm: 28.0,
      rainProbPct: 85,
      windMaxKmh: 21,
      humidityMeanPct: 88,
      dayConfidence: 'high',
    },
    {
      date: isoDateOffset(2),
      tempMinC: 21,
      tempMaxC: 28,
      rainMm: 14.0,
      rainProbPct: 75,
      windMaxKmh: 17,
      humidityMeanPct: 85,
      dayConfidence: 'high',
    },
    {
      date: isoDateOffset(3),
      tempMinC: 22,
      tempMaxC: 29,
      rainMm: 8.0,
      rainProbPct: 55,
      windMaxKmh: 14,
      humidityMeanPct: 82,
      dayConfidence: 'medium',
    },
    {
      date: isoDateOffset(4),
      tempMinC: 22,
      tempMaxC: 30,
      rainMm: 4.0,
      rainProbPct: 40,
      windMaxKmh: 12,
      humidityMeanPct: 78,
      dayConfidence: 'medium',
    },
    {
      date: isoDateOffset(5),
      tempMinC: 21,
      tempMaxC: 30,
      rainMm: 2.0,
      rainProbPct: 30,
      windMaxKmh: 11,
      humidityMeanPct: 74,
      dayConfidence: 'low',
    },
    {
      date: isoDateOffset(6),
      tempMinC: 21,
      tempMaxC: 31,
      rainMm: 1.0,
      rainProbPct: 20,
      windMaxKmh: 10,
      humidityMeanPct: 70,
      dayConfidence: 'low',
    },
  ],
  summary: {
    next48hRainMm: 34.0,
    maxRainProb48h: 85,
    maxWind48h: 21,
    heavyRainRisk: true,
  },
  isDemo: true,
};

const laturSoilStart = isoDateOffset(-9);
const laturSoilEnd = isoDateOffset(-3);
const laturSoilLagNote = `NASA POWER satellite soil wetness has a 3-day processing lag (latest valid data: ${laturSoilEnd}).`;

const laturSoil: SoilResponse = {
  source: 'NASA POWER API (GEOS-IT)',
  fetchedAt: GENERATED_AT,
  cached: true,
  location: { lat: 18.4088, lon: 76.5604 },
  dataDateRange: { start: laturSoilStart, end: laturSoilEnd },
  lagDays: 3,
  lagNote: laturSoilLagNote,
  latestTop: 0.69,
  latestRoot: 0.66,
  avgTop: 0.62,
  avgRoot: 0.6,
  trend: 'wetting',
  category: 'wet',
  points: [
    { date: isoDateOffset(-9), gwettop: 0.55, gwetroot: 0.54 },
    { date: isoDateOffset(-8), gwettop: 0.57, gwetroot: 0.56 },
    { date: isoDateOffset(-7), gwettop: 0.6, gwetroot: 0.58 },
    { date: isoDateOffset(-6), gwettop: 0.63, gwetroot: 0.6 },
    { date: isoDateOffset(-5), gwettop: 0.65, gwetroot: 0.62 },
    { date: isoDateOffset(-4), gwettop: 0.67, gwetroot: 0.64 },
    { date: isoDateOffset(-3), gwettop: 0.69, gwetroot: 0.66 },
  ],
  isDemo: true,
};

const laturAdvisorySources = [
  {
    name: 'Open-Meteo 7-Day Forecast',
    date: `${laturWeather.dataDateRange.start} to ${laturWeather.dataDateRange.end}`,
    note: '48h rain: 34.0 mm (85% peak probability), humidity 80–88%, wind up to 21 km/h',
  },
  {
    name: 'NASA POWER API (GEOS-IT)',
    date: `${laturSoilStart} to ${laturSoilEnd}`,
    note: laturSoilLagNote,
  },
  {
    name: 'KisanMitra Crop Rules (soybean.json)',
    date: TODAY,
    validatedBy: RULE_VALIDATED_BY,
  },
];

const laturAdvisory: Record<LanguageCode, AdvisoryResponse> = {
  en: {
    id: 'demo-adv-latur-soybean-en',
    crop: 'soybean',
    stage: {
      id: 'pod_development',
      name: 'Pod Initiation & Seed Filling',
      daysAfterSowing: 55,
    },
    language: 'en',
    headline: 'Heavy rain watch (34 mm in 48h): clear drainage & watch for fungal stress.',
    spokenSummary:
      'Your Latur soybean crop is at day 55 in pod filling. Soil is already wet at 0.69 surface and 0.66 root-zone, and 34 mm of rain with 85 percent probability and high humidity up to 88 percent is forecast over 48 hours. Stop irrigation, clear drainage channels today, avoid spraying in rain and wind, and inspect lower leaves for fungal spots once showers pause.',
    decisions: {
      irrigation: 'hold',
      sprayWindow: 'avoid',
      timingNote:
        'Pod filling needs drainage protection during wet spells; standing water hurts root oxygen and increases fungal blight risk.',
      heavyRainAlert: 'watch',
    },
    actions: [
      {
        id: 'latur-act-1',
        category: 'weather_alert',
        title: 'Heavy rain watch: open field drainage channels today',
        detail:
          '28 mm rain is forecast tomorrow (34 mm in 48h) onto already wet soil (0.69 surface). Clear bund outlets so rainwater does not stagnate.',
        urgency: 'high',
        evidence: [
          { label: 'Rain forecast 48h', value: '34.0 mm (85% peak prob)', source: 'Open-Meteo', date: TODAY },
          { label: 'Soil surface wetness', value: '0.69 (wet, rising)', source: 'NASA POWER', date: laturSoilEnd },
        ],
      },
      {
        id: 'latur-act-2',
        category: 'spray',
        title: 'Avoid spraying over the next 72 hours',
        detail:
          'Rain probability is 65–85% with wind reaching 21 km/h, which will wash off sprays and reduce effectiveness.',
        urgency: 'high',
        evidence: [
          { label: 'Rain probability 48h', value: '65–85%', source: 'Open-Meteo', date: TODAY },
          { label: 'Wind max 48h', value: '21 km/h', source: 'Open-Meteo', date: TODAY },
        ],
      },
      {
        id: 'latur-act-3',
        category: 'crop_stage',
        title: 'Fungal-risk caution: check lower leaves & pods after rain',
        detail:
          'Prolonged 80–88% humidity favors rust and pod blight. Inspect leaves after showers stop and consult KVK Manjra Latur before choosing any fungicide.',
        urgency: 'medium',
        evidence: [
          { label: 'Crop stage day', value: 'Day 55 — Pod Filling', source: 'KisanMitra Crop Rules', date: TODAY },
          { label: 'Humidity 48h', value: '80–88%', source: 'Open-Meteo', date: TODAY },
        ],
      },
    ],
    weeklyOutlook: {
      windowLabel: '7-day outlook',
      irrigationNote: 'Stop irrigation entirely — soil is wet and 34 mm more rain is incoming. Resume only if 5+ dry days pass.',
      sprayNote: 'Avoid all spraying for 72+ hours; check for fungal spray window once rain stops and wind calms.',
      summary: 'High-risk week — drainage and fungal monitoring are top priorities.',
    },
    alerts: {
      heavyRain: { active: true, level: 'watch' as const, maxRainMm: 34.0, date: isoDateOffset(1), message: 'Heavy rain watch (34 mm in 48h): protect standing soybean and clear drainage today.' },
      heat: { active: false, maxTempC: 29, date: isoDateOffset(0), message: '' },
    },
    reasons: [
      'Open-Meteo forecasts 34.0 mm rain in 48 hours (28 mm tomorrow at 85% probability) and 80–88% humidity, triggering heavy rain watch and fungal caution.',
      'NASA POWER soil wetness is already wet (0.69 surface, 0.66 root-zone) and rising, with a 3-day processing lag.',
      'Avoid spraying due to both high rain probability (85% > 35% limit) and wind speed (21 km/h > 14 km/h limit).',
    ],
    sources: laturAdvisorySources,
    uncertainty: {
      confidence: 'low',
      label:
        'Low certainty on exact storm totals (convective rain varies by village), while wet soil and high humidity clearly warrant drainage readiness.',
    },
    expertConfirmNote:
      'Please confirm major irrigation, drainage, or fungicide spray decisions with your local agriculture officer or Krishi Vigyan Kendra.',
    referral: {
      name: 'KVK Manjra Latur / Kisan Call Centre',
      phone: '1800-180-1551',
      note: 'Free agronomy helpline (6 AM – 10 PM) — verify before any fungal treatment.',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  hi: {
    id: 'demo-adv-latur-soybean-hi',
    crop: 'soybean',
    stage: {
      id: 'pod_development',
      name: 'फली बनना एवं दाना भरना',
      daysAfterSowing: 55,
    },
    language: 'hi',
    headline: 'तेज़ बारिश की निगरानी (48 घंटे में 34 मिमी): जल निकासी साफ करें और फफूंद से सतर्क रहें।',
    spokenSummary:
      'लातूर में आपकी सोयाबीन की फसल 55 दिन पर दाना भरने की अवस्था में है। मिट्टी पहले से गीली है (ऊपरी नमी 0.69, जड़ 0.66) और अगले 48 घंटों में 85 प्रतिशत संभावना के साथ 34 मिमी बारिश और 88 प्रतिशत तक नमी का अनुमान है। आज खेत से पानी निकलने की नालियां साफ करें, छिड़काव टालें और बारिश के बाद निचली पत्तियों पर फफूंद के धब्बे देखें।',
    decisions: {
      irrigation: 'hold',
      sprayWindow: 'avoid',
      timingNote:
        'दाना भरते समय खेत में पानी भराव से जड़ें खराब होती हैं और फली सड़न व फफूंद का खतरा बढ़ता है।',
      heavyRainAlert: 'watch',
    },
    actions: [
      {
        id: 'latur-act-1',
        category: 'weather_alert',
        title: 'भारी बारिश निगरानी: आज जल निकासी नालियां खोलें',
        detail:
          'कल 28 मिमी (48 घंटे में 34 मिमी) बारिश गीली मिट्टी (0.69) पर हो सकती है। मेड़ से अतिरिक्त पानी निकलने का रास्ता साफ रखें।',
        urgency: 'high',
      },
      {
        id: 'latur-act-2',
        category: 'spray',
        title: 'अगले 3 दिन छिड़काव न करें',
        detail:
          'बारिश की संभावना 65–85% और हवा 21 किमी/घंटा तक है, जिससे छिड़काव बह जाएगा।',
        urgency: 'high',
      },
      {
        id: 'latur-act-3',
        category: 'crop_stage',
        title: 'फफूंद जोखिम सावधानी: बारिश रुकने पर निचली पत्तियां जांचें',
        detail:
          'लगातार 80–88% आर्द्रता से रतुआ और फली झुलसा बढ़ सकता है। किसी भी फफूंदनाशी से पहले केवीके लातूर से पुष्टि करें।',
        urgency: 'medium',
      },
    ],
    reasons: [
      'Open-Meteo अगले 48 घंटों में 34.0 मिमी बारिश (कल 28 मिमी, 85% संभावना) और 88% तक नमी दिखा रहा है।',
      'NASA POWER के अनुसार मिट्टी पहले से गीली (0.69 सतह, 0.66 जड़) होकर और नम हो रही है (डेटा 3 दिन पीछे)।',
      '85% बारिश संभावना और 21 किमी/घंटा हवा के कारण छिड़काव असुरक्षित है।',
    ],
    sources: laturAdvisorySources,
    uncertainty: {
      confidence: 'low',
      label:
        'कम निश्चितता: बारिश की सटीक मात्रा गांव के हिसाब से बदल सकती है, पर गीली मिट्टी में जल निकासी जरूरी है।',
    },
    expertConfirmNote:
      'सिंचाई या छिड़काव का कोई भी बड़ा निर्णय लेने से पहले अपने स्थानीय कृषि अधिकारी या कृषि विज्ञान केंद्र से पुष्टि करें।',
    referral: {
      name: 'केवीके मांजरा लातूर / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'निःशुल्क कृषि सलाह सेवा (सुबह 6 – रात 10 बजे)।',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  mr: {
    id: 'demo-adv-latur-soybean-mr',
    crop: 'soybean',
    stage: {
      id: 'pod_development',
      name: 'शेंगा धरणे व दाणे पोसणे',
      daysAfterSowing: 55,
    },
    language: 'mr',
    headline: 'मुसळधार पावसाकडे लक्ष (४८ तासांत ३४ मिमी): निचरा करा आणि बुरशी रोगापासून सावध रहा.',
    spokenSummary:
      'लातूर येथील तुमचे सोयाबीन पीक ५५ दिवसांचे असून दाणे भरण्याच्या अवस्थेत आहे. जमीन आधीच ओलसर आहे (वर ०.६९, मुळांजवळ ०.६६) आणि पुढील ४८ तासांत ८५ टक्के शक्यतेसह ३४ मिमी पाऊस व ८८ टक्के आर्द्रतेचा अंदाज आहे. आजच पाण्याचा निचरा मोकळा करा, फवारणी टाळा आणि पाऊस थांबल्यावर खालच्या पानांवर बुरशीजन्य डाग तपासा.',
    decisions: {
      irrigation: 'hold',
      sprayWindow: 'avoid',
      timingNote:
        'शेंगा भरताना शेतात पाणी साचून राहिल्यास मुळांना इजा होते आणि बुरशीजन्य करपा व तांबेरा वाढण्याचा धोका असतो.',
      heavyRainAlert: 'watch',
    },
    actions: [
      {
        id: 'latur-act-1',
        category: 'weather_alert',
        title: 'मुसळधार पाऊस दक्षता: आजच निचरा चारी मोकळी करा',
        detail:
          'उद्या २८ मिमी (४८ तासांत ३४ मिमी) पाऊस आधीच ओलसर जमिनीवर (०.६९) पडू शकतो. बांधातील पाण्याचा निचरा खुला ठेवा.',
        urgency: 'high',
      },
      {
        id: 'latur-act-2',
        category: 'spray',
        title: 'पुढील ३ दिवस फवारणी पूर्णपणे टाळा',
        detail:
          'पावसाची शक्यता ६५–८५% आणि वारा ताशी २१ किमी असल्याने फवारणी वाहून जाईल.',
        urgency: 'high',
      },
      {
        id: 'latur-act-3',
        category: 'crop_stage',
        title: 'बुरशी धोका सावधानता: पावसाच्या विश्रांतीनंतर पाने तपासा',
        detail:
          '८०–८८% दमट हवामानात तांबेरा व करपा वाढू शकतो. कोणत्याही बुरशीनाशकापूर्वी KVK मांजरा लातूरचा सल्ला घ्या.',
        urgency: 'medium',
      },
    ],
    reasons: [
      'Open-Meteo नुसार पुढील ४८ तासांत ३४.० मिमी पाऊस (उद्या २८ मिमी, ८५% शक्यता) आणि ८०–८८% आर्द्रता राहील.',
      'NASA POWER उपग्रह डेटानुसार जमीन आधीच ओलसर आहे (वर ०.६९, मुळांजवळ ०.६६) आणि हा डेटा ३ दिवसांनी मागे आहे.',
      '८५% पाऊस शक्यता व २१ किमी/तास वाऱ्यामुळे फवारणी टाळणे आवश्यक आहे.',
    ],
    sources: laturAdvisorySources,
    uncertainty: {
      confidence: 'low',
      label:
        'कमी निश्चितता: पावसाचे अचूक प्रमाण शिवारानुसार बदलू शकते, मात्र ओलसर शेतात निचरा करणे अत्यावश्यक आहे.',
    },
    expertConfirmNote:
      'पाणी निचरा किंवा फवारणीचा कोणताही मोठा निर्णय घेण्यापूर्वी स्थानिक कृषी अधिकारी किंवा कृषी विज्ञान केंद्राशी खात्री करा.',
    referral: {
      name: 'KVK मांजरा लातूर / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'मोफत कृषी सल्ला सेवा (सकाळी ६ ते रात्री १०).',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
};

const laturTriage: TriageResponse = {
  id: 'demo-triage-latur-soybean',
  crop: 'soybean',
  language: 'en',
  preliminaryBanner:
    'Preliminary visual aid only — NOT a definitive diagnosis. Always verify with a local agronomy expert before taking action.',
  possible_issues: [
    {
      name: 'Possible fungal leaf blight / Cercospora or Anthracnose risk',
      confidence: 0.64,
      visible_symptoms:
        'Irregular reddish-brown blotches and yellowing halos on leaves during high humidity.',
    },
    {
      name: 'Possible excess-moisture root aeration stress',
      confidence: 0.44,
      visible_symptoms:
        'Uniform pale yellowing on lower older soybean leaves in damp patches.',
    },
  ],
  general_care_steps: [
    'Open surface drainage outlets immediately so rainwater does not pond around stems.',
    'Check lower and middle canopy leaves in 3–4 corners of the field once rain stops.',
    'Do not apply any spray during wet or rainy hours; wait for dry foliage and verify the right product with KVK.',
    'Show an infected plant sample to KVK Manjra Latur or call 1800-180-1551 for confirmation.',
  ],
  refer_to_expert: true,
  expert_contact_hint:
    'Consult KVK Manjra Latur or call Kisan Call Centre at 1800-180-1551 before selecting any fungicide.',
  sources: [
    {
      name: 'Sample Visual Crop Triage (Demo Cache)',
      date: TODAY,
      note: 'Preliminary visual inspection checklist only; not a definitive diagnosis.',
      validatedBy: RULE_VALIDATED_BY,
    },
  ],
  uncertainty: {
    confidence: 'low',
    label:
      'Low-to-moderate certainty (64% top visual match): wet soil yellowing and fungal leaf diseases frequently overlap.',
  },
  generatedAt: GENERATED_AT,
  needsRetake: false,
  usedFallback: false,
  isDemo: true,
};

const laturAskSamples: Record<LanguageCode, AskResponse> = {
  en: {
    id: 'demo-ask-latur-en',
    question: 'What should I do before tomorrow’s heavy rain in my soybean field?',
    answer:
      'Your Latur soybean is at day 55 pod filling with wet soil (0.69 surface, 0.66 root-zone) and 34 mm of rain forecast over 48 hours (28 mm tomorrow, 85 percent chance). Open field drainage channels today, skip all spraying during high rain and 21 km/h wind, and scout for fungal leaf spots after showers clear while checking with KVK Manjra Latur or 1800-180-1551.',
    language: 'en',
    sources: laturAdvisorySources,
    uncertainty: {
      confidence: 'low',
      label: 'Exact storm rainfall totals can vary locally; prioritize drainage precaution.',
    },
    expertConfirmNote:
      'Please confirm major drainage or spray decisions with your local agriculture officer or Krishi Vigyan Kendra.',
    referral: {
      name: 'KVK Manjra Latur / Kisan Call Centre',
      phone: '1800-180-1551',
      note: 'Free agronomy helpline (6 AM – 10 PM).',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  hi: {
    id: 'demo-ask-latur-hi',
    question: 'कल की तेज़ बारिश से पहले मुझे सोयाबीन के खेत में क्या तैयारी करनी चाहिए?',
    answer:
      'आपकी 55 दिन की सोयाबीन दाना भरने की अवस्था में है, मिट्टी पहले ही गीली (0.69 सतह, 0.66 जड़) है और 48 घंटे में 34 मिमी बारिश (कल 28 मिमी, 85% संभावना) का अनुमान है। आज खेत की जल निकासी नालियां खोल दें, बारिश व तेज हवा में कोई छिड़काव न करें और बारिश रुकने के बाद फफूंद की जांच कर केवीके लातूर या 1800-180-1551 से सलाह लें।',
    language: 'hi',
    sources: laturAdvisorySources,
    uncertainty: {
      confidence: 'low',
      label: 'सटीक वर्षा मात्रा गांव के हिसाब से बदल सकती है; जल निकासी तैयारी सुरक्षित कदम है।',
    },
    expertConfirmNote:
      'सिंचाई या छिड़काव का कोई भी बड़ा निर्णय लेने से पहले अपने स्थानीय कृषि अधिकारी या कृषि विज्ञान केंद्र से पुष्टि करें।',
    referral: {
      name: 'केवीके मांजरा लातूर / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'निःशुल्क कृषि सलाह सेवा (सुबह 6 – रात 10 बजे)।',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
  mr: {
    id: 'demo-ask-latur-mr',
    question: 'उद्याच्या जोरदार पावसापूर्वी सोयाबीन शेतात मी काय काळजी घ्यावी?',
    answer:
      'तुमचे ५५ दिवसांचे सोयाबीन दाणे भरण्याच्या टप्प्यात आहे, जमीन आधीच ओलसर (०.६९ वर, ०.६६ मुळांजवळ) आहे आणि ४८ तासांत ३४ मिमी पावसाचा (उद्या २८ मिमी, ८५% शक्यता) अंदाज आहे. आजच बांधातील निचरा चारी मोकळी करा, पाऊस व २१ किमी वाऱ्यात फवारणी टाळा आणि पाऊस उघडल्यावर बुरशी तपासून KVK मांजरा लातूर किंवा 1800-180-1551 वर संपर्क करा.',
    language: 'mr',
    sources: laturAdvisorySources,
    uncertainty: {
      confidence: 'low',
      label: 'पावसाचे नेमके प्रमाण स्थानिक स्तरावर बदलू शकते; निचरा मोकळा ठेवणे आवश्यक आहे.',
    },
    expertConfirmNote:
      'पाणी निचरा किंवा फवारणीचा निर्णय घेण्यापूर्वी स्थानिक कृषी अधिकारी किंवा कृषी विज्ञान केंद्राशी खात्री करा.',
    referral: {
      name: 'KVK मांजरा लातूर / किसान कॉल सेंटर',
      phone: '1800-180-1551',
      note: 'मोफत कृषी सल्ला सेवा (सकाळी ६ ते रात्री १०).',
    },
    generatedAt: GENERATED_AT,
    usedFallback: false,
    isDemo: true,
  },
};

// ---------------------------------------------------------------------------
// Exported Demo Profile Bundles + Helper
// ---------------------------------------------------------------------------

export const DEMO_PROFILES: DemoProfileBundle[] = [
  {
    id: 'dhule-cotton',
    label: {
      en: 'Dhule — Cotton (Day 48)',
      hi: 'धुले — कपास (दिन 48)',
      mr: 'धुळे — कापूस (दिवस ४८)',
    },
    profile: makeFarmerProfile({
      districtId: 'dhule',
      districtName: 'Dhule',
      lat: 20.9042,
      lon: 74.7749,
      crop: 'cotton',
      daysAfterSowing: 48,
    }),
    weather: dhuleWeather,
    soil: dhuleSoil,
    advisory: dhuleAdvisory,
    triageSample: dhuleTriage,
    askSamples: dhuleAskSamples,
  },
  {
    id: 'nashik-onion',
    label: {
      en: 'Nashik — Onion (Day 38)',
      hi: 'नासिक — प्याज (दिन 38)',
      mr: 'नाशिक — कांदा (दिवस ३८)',
    },
    profile: makeFarmerProfile({
      districtId: 'nashik',
      districtName: 'Nashik',
      lat: 19.9975,
      lon: 73.7898,
      crop: 'onion',
      daysAfterSowing: 38,
    }),
    weather: nashikWeather,
    soil: nashikSoil,
    advisory: nashikAdvisory,
    triageSample: nashikTriage,
    askSamples: nashikAskSamples,
  },
  {
    id: 'latur-soybean',
    label: {
      en: 'Latur — Soybean (Day 55)',
      hi: 'लातूर — सोयाबीन (दिन 55)',
      mr: 'लातूर — सोयाबीन (दिवस ५५)',
    },
    profile: makeFarmerProfile({
      districtId: 'latur',
      districtName: 'Latur',
      lat: 18.4088,
      lon: 76.5604,
      crop: 'soybean',
      daysAfterSowing: 55,
    }),
    weather: laturWeather,
    soil: laturSoil,
    advisory: laturAdvisory,
    triageSample: laturTriage,
    askSamples: laturAskSamples,
  },
];

export function getDemoBundle(id?: string): DemoProfileBundle {
  if (!id) {
    return DEMO_PROFILES[0];
  }
  return DEMO_PROFILES.find((bundle) => bundle.id === id) ?? DEMO_PROFILES[0];
}
