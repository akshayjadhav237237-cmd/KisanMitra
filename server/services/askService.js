import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateText, hasGeminiKey } from './geminiClient.js';
import { SPOKEN_STYLE_GUIDANCE } from './geminiPrompts.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RULES_DIR = join(__dirname, '..', 'rules');

const CROP_LABELS = {
  cotton: { en: 'Cotton', hi: 'कपास', mr: 'कापूस' },
  soybean: { en: 'Soybean', hi: 'सोयाबीन', mr: 'सोयाबीन' },
  wheat: { en: 'Wheat', hi: 'गेहूँ', mr: 'गहू' },
  maize: { en: 'Maize', hi: 'मक्का', mr: 'मका' },
  bajra: { en: 'Bajra', hi: 'बाजरा', mr: 'बाजरी' },
  onion: { en: 'Onion', hi: 'प्याज', mr: 'कांदा' },
  jowar: { en: 'Jowar', hi: 'ज्वार', mr: 'ज्वारी' },
  gram: { en: 'Gram', hi: 'चना', mr: 'हरभरा' },
};

const SOIL_CATEGORY_LABELS = {
  dry: { en: 'dry', hi: 'सूखी', mr: 'कोरडी' },
  moderate: { en: 'moderate', hi: 'मध्यम नमी वाली', mr: 'मध्यम ओलाव्याची' },
  wet: { en: 'wet', hi: 'गीली', mr: 'ओलसर' },
};

const SOIL_TREND_LABELS = {
  drying: { en: 'drying', hi: 'सूख रही है', mr: 'वाळत आहे' },
  stable: { en: 'stable', hi: 'स्थिर है', mr: 'स्थिर आहे' },
  wetting: { en: 'wetting', hi: 'नमी बढ़ रही है', mr: 'ओलावा वाढत आहे' },
};

const EXPERT_CONFIRM_NOTE = {
  en: 'Please confirm major irrigation, spray, or pest control decisions with your local agriculture officer or Krishi Vigyan Kendra.',
  hi: 'सिंचाई, छिड़काव या कीट प्रबंधन का कोई भी बड़ा निर्णय लेने से पहले कृपया अपने स्थानीय कृषि अधिकारी या कृषि विज्ञान केंद्र से पुष्टि करें।',
  mr: 'पाणी देणे, फवारणी किंवा कीड व्यवस्थापनाचा कोणताही मोठा निर्णय घेण्यापूर्वी कृपया आपल्या स्थानिक कृषी अधिकारी किंवा कृषी विज्ञान केंद्राशी खात्री करा.',
};

const REFERRAL_NOTE = {
  en: 'Free agronomy helpline (6 AM - 10 PM)',
  hi: 'निःशुल्क कृषि हेल्पलाइन (सुबह 6 – रात 10)',
  mr: 'मोफत कृषी हेल्पलाइन (सकाळी 6 – रात्री 10)',
};

const LANGUAGE_NAMES = {
  en: 'English',
  hi: 'Hindi (Devanagari script)',
  mr: 'Marathi (Devanagari script)',
};

function normalizeLanguage(language) {
  return language === 'hi' || language === 'mr' ? language : 'en';
}

function getTodayIST() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return parts;
}

function computeDaysAfterSowing(sowingDate) {
  if (typeof sowingDate !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(sowingDate.trim());
  if (!match) return null;

  const [, yStr, mStr, dStr] = match;
  const sowingUtc = Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr));
  if (!Number.isFinite(sowingUtc)) return null;

  const todayMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(getTodayIST());
  if (!todayMatch) return null;
  const [, ty, tm, td] = todayMatch;
  const todayUtc = Date.UTC(Number(ty), Number(tm) - 1, Number(td));

  const diffDays = Math.floor((todayUtc - sowingUtc) / 86400000);
  return Math.max(0, diffDays);
}

async function loadCropRuleOptional(crop) {
  if (!Object.hasOwn(CROP_LABELS, crop)) return null;
  try {
    const raw = await readFile(join(RULES_DIR, `${crop}.json`), 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function findStageForDays(rule, daysAfterSowing) {
  if (!rule || !Array.isArray(rule.stages) || rule.stages.length === 0) {
    return null;
  }
  if (daysAfterSowing === null) {
    return null;
  }
  const match = rule.stages.find(
    (s) =>
      typeof s.startDay === 'number' &&
      typeof s.endDay === 'number' &&
      daysAfterSowing >= s.startDay &&
      daysAfterSowing <= s.endDay
  );
  if (match) return match;
  return daysAfterSowing > (rule.stages[rule.stages.length - 1]?.endDay ?? 0)
    ? rule.stages[rule.stages.length - 1]
    : rule.stages[0];
}

function hasFiniteNumber(val) {
  return typeof val === 'number' && Number.isFinite(val);
}

function formatNumber(val, decimals = 1) {
  if (!hasFiniteNumber(val)) return null;
  const factor = 10 ** decimals;
  return String(Math.round(val * factor) / factor);
}

function sanitizeSpokenText(text) {
  const cleaned = String(text || '')
    .replace(/[*_`#>]/g, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  return trimToMaxSentences(cleaned, 3);
}

function trimToMaxSentences(text, maxSentences = 3) {
  if (!text) return '';
  const parts = text.match(/[^.!?।]+(?:[.!?।]+|$)/g);
  if (!parts || parts.length <= maxSentences) {
    return text;
  }
  return parts
    .slice(0, maxSentences)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyQuestionIntent(question) {
  const q = question.toLowerCase();

  if (
    /(pest|disease|leaf|spot|spots|yellow|worm|caterpillar|borer|fungus|blight|wilt|rot|insect|aphid|thrips|whitefly|कीट|रोग|बीमारी|पत्ती|पीला|पीली|धब्बा|धब्बे|इल्ली|सुंडी|फफूंद|कीड|पाने|पानांवर|पिवळ|ठिपके|डाग|अळी|बुरशी|मर|कीटक)/i.test(
      q
    )
  ) {
    return 'pest';
  }

  if (
    /(spray|spraying|pesticide|fungicide|herbicide|insecticide|wind|drift|छिड़काव|दवा|स्प्रे|फवारणी|औषध|तणनाशक|कीटकनाशक)/i.test(
      q
    )
  ) {
    return 'spray';
  }

  if (
    /(irrigat|water|watering|moisture|dry|wet|drip|furrow|सिंचाई|पानी|नमी|सूखा|सिंचन|पाणी|ओलावा|कोरड)/i.test(
      q
    )
  ) {
    return 'irrigation';
  }

  if (
    /(rain|rainfall|weather|forecast|storm|heat|temp|temperature|humidity|wind|बारिश|वर्षा|मौसम|तापमान|पाऊस|हवामान|वादळ)/i.test(
      q
    )
  ) {
    return 'weather';
  }

  return 'general';
}

function buildFallbackAnswer({
  question,
  crop,
  daysAfterSowing,
  stageName,
  weather,
  soil,
  language,
  districtName,
}) {
  const cropName = CROP_LABELS[crop]?.[language] || crop;
  const intent = classifyQuestionIntent(question);
  const place = districtName ? (language === 'en' ? ` in ${districtName}` : ` (${districtName})`) : '';

  const hasWeatherSummary = Boolean(weather && weather.summary);
  const rain48h = hasWeatherSummary ? formatNumber(weather.summary.next48hRainMm, 1) : null;
  const rainProb48h = hasWeatherSummary ? formatNumber(weather.summary.maxRainProb48h, 0) : null;
  const wind48h = hasWeatherSummary ? formatNumber(weather.summary.maxWind48h, 1) : null;
  const heavyRainRisk = Boolean(weather?.summary?.heavyRainRisk);
  const todayWeather = Array.isArray(weather?.days) && weather.days.length > 0 ? weather.days[0] : null;

  const hasSoil = Boolean(soil && typeof soil.category === 'string');
  const soilCat = hasSoil ? SOIL_CATEGORY_LABELS[soil.category]?.[language] || soil.category : null;
  const soilTrend = hasSoil ? SOIL_TREND_LABELS[soil.trend]?.[language] || soil.trend : null;
  const soilLag = hasSoil && hasFiniteNumber(soil.lagDays) ? String(Math.round(soil.lagDays)) : null;

  if (intent === 'pest') {
    if (language === 'hi') {
      return `मैं केवल सवाल के आधार पर ${cropName} के किसी रोग या कीट की पक्की पहचान नहीं कर सकता। कृपया प्रभावित पत्ते या पौधे की स्पष्ट फ़ोटो लेकर ऐप के फ़ोटो जाँच (Photo Triage) टूल से प्रारंभिक जाँच करें। किसी भी दवा के छिड़काव से पहले स्थानीय कृषि विज्ञान केंद्र या किसान कॉल सेंटर 1800-180-1551 से पुष्टि ज़रूर करें।`;
    }
    if (language === 'mr') {
      return `फक्त प्रश्नावरून ${cropName} पिकावरील रोग किंवा किडीचे अंतिम निदान करता येत नाही. कृपया बाधित पानाचा किंवा रोपाचा स्पष्ट फोटो काढून अ‍ॅपमधील फोटो तपासणी (Photo Triage) साधनाने प्राथमिक तपासणी करा. कोणतीही फवारणी करण्यापूर्वी स्थानिक कृषी विज्ञान केंद्र किंवा किसान कॉल सेंटर 1800-180-1551 वर संपर्क साधून खात्री करा.`;
    }
    return `I cannot give a definitive pest or disease diagnosis for your ${cropName} crop from text alone. Please take a clear photo of the affected leaf or plant in KisanMitra's Photo Triage tool for a preliminary check. Always confirm with your local Krishi Vigyan Kendra or Kisan Call Centre at 1800-180-1551 before spraying.`;
  }

  if (intent === 'irrigation') {
    if (hasWeatherSummary && hasSoil) {
      const shouldHold =
        heavyRainRisk ||
        (hasFiniteNumber(weather.summary.next48hRainMm) && weather.summary.next48hRainMm >= 10) ||
        (hasFiniteNumber(weather.summary.maxRainProb48h) && weather.summary.maxRainProb48h >= 60) ||
        soil.category === 'wet';

      if (language === 'hi') {
        const actionLine = shouldHold
          ? `अभी सिंचाई रोकना और खेत में जल निकासी की जांच करना बेहतर रहेगा।`
          : soil.category === 'dry'
            ? `जड़ क्षेत्र की मिट्टी छूकर जांचें और ज़रूरत होने पर हल्की सिंचाई की योजना बनाएं।`
            : `सिंचाई से पहले खेत में जड़ के पास की मिट्टी की नमी की जांच कर लें।`;
        return `${cropName}${place} के लिए अगले 48 घंटों में लगभग ${rain48h} मिमी बारिश और ${rainProb48h}% बारिश की संभावना का पूर्वानुमान है। उपग्रह डेटा${soilLag ? ` (${soilLag} दिन पहले का)` : ''} के अनुसार मिट्टी ${soilCat} है और ${soilTrend}। ${actionLine} बड़े निर्णय से पहले स्थानीय कृषि अधिकारी या 1800-180-1551 से सलाह लें।`;
      }
      if (language === 'mr') {
        const actionLine = shouldHold
          ? `सध्या पाणी देणे थांबवणे आणि शेतातील निचरा तपासणे योग्य राहील.`
          : soil.category === 'dry'
            ? `मुळांजवळील माती हाताने तपासून गरजेनुसार हलके पाणी देण्याचे नियोजन करा.`
            : `पाणी देण्यापूर्वी शेतात मुळांजवळील ओलावा प्रत्यक्ष तपासून पहा.`;
        return `${cropName}${place} साठी पुढील 48 तासांत सुमारे ${rain48h} मिमी पाऊस आणि ${rainProb48h}% पावसाची शक्यता आहे. उपग्रह नोंदीनुसार${soilLag ? ` (${soilLag} दिवसांपूर्वीच्या)` : ''} माती ${soilCat} असून ओलावा ${soilTrend}. ${actionLine} मोठ्या निर्णयासाठी स्थानिक कृषी अधिकारी किंवा 1800-180-1551 वर खात्री करा.`;
      }
      const actionLine = shouldHold
        ? `Consider holding irrigation and checking field drainage.`
        : soil.category === 'dry'
          ? `Check root-zone moisture by hand in your field and plan light irrigation if needed.`
          : `Check soil moisture near the roots before deciding whether to irrigate.`;
      return `For ${cropName}${place}, the 48-hour forecast shows ${rain48h} mm rain with up to ${rainProb48h}% rain chance. Satellite soil moisture${soilLag ? ` (${soilLag} days lagged)` : ''} is ${soilCat} and ${soilTrend}. ${actionLine} Confirm major irrigation choices with your local agriculture officer or 1800-180-1551.`;
    }

    if (hasWeatherSummary) {
      if (language === 'hi') {
        return `${cropName}${place} के लिए अगले 48 घंटों में ${rain48h} मिमी बारिश और ${rainProb48h}% संभावना का अनुमान है, लेकिन अभी लाइव मिट्टी नमी डेटा उपलब्ध नहीं है। खेत में जड़ क्षेत्र की मिट्टी हाथ से जांचकर ही सिंचाई तय करें। किसी बड़े कदम से पहले कृषि अधिकारी या 1800-180-1551 से संपर्क करें।`;
      }
      if (language === 'mr') {
        return `${cropName}${place} साठी पुढील 48 तासांत ${rain48h} मिमी पाऊस आणि ${rainProb48h}% शक्यता वर्तवली आहे, मात्र सध्या उपग्रह माती ओलावा डेटा उपलब्ध नाही. शेतात मुळांजवळील माती हाताने तपासूनच पाणी देण्याचा निर्णय घ्या. कृषी अधिकारी किंवा 1800-180-1551 वर खात्री करा.`;
      }
      return `For ${cropName}${place}, the 48-hour forecast shows ${rain48h} mm rain and ${rainProb48h}% rain chance, while live satellite soil data is not currently loaded. Check root-zone soil moisture in your field before irrigating. Please confirm with your local agriculture officer or 1800-180-1551.`;
    }

    if (language === 'hi') {
      return `${cropName}${place} के लिए अभी लाइव मौसम और मिट्टी डेटा उपलब्ध नहीं है, इसलिए मैं सिंचाई का पक्का सुझाव नहीं दे सकता। कृपया ऑनलाइन आकर डेटा ताज़ा करें और खेत में जड़ के पास की मिट्टी की नमी देखकर सिंचाई तय करें। सलाह के लिए किसान कॉल सेंटर 1800-180-1551 पर कॉल करें।`;
    }
    if (language === 'mr') {
      return `${cropName}${place} साठी सध्या हवामान आणि मातीचा थेट डेटा उपलब्ध नाही, त्यामुळे मी पाण्याबाबत निश्चित सल्ला देऊ शकत नाही. कृपया डेटा अद्ययावत करा आणि शेतात मुळांजवळील ओलावा पाहून निर्णय घ्या. मार्गदर्शनासाठी 1800-180-1551 वर संपर्क साधा.`;
    }
    return `Live weather and soil data are not currently loaded for ${cropName}${place}, so I cannot give a rainfall-based irrigation reading right now. Please refresh conditions when online and inspect root-zone soil moisture in the field. You can also call the Kisan Call Centre at 1800-180-1551.`;
  }

  if (intent === 'spray') {
    if (hasWeatherSummary) {
      const avoidSpray =
        heavyRainRisk ||
        (hasFiniteNumber(weather.summary.maxWind48h) && weather.summary.maxWind48h > 15) ||
        (hasFiniteNumber(weather.summary.maxRainProb48h) && weather.summary.maxRainProb48h >= 40);

      if (language === 'hi') {
        const windowLine = avoidSpray
          ? `तेज़ हवा या बारिश में दवा बहने का खतरा रहता है, इसलिए अभी छिड़काव टालना सुरक्षित रहेगा।`
          : `हवा और बारिश की संभावना अभी अपेक्षाकृत कम है, फिर भी सुबह या शांत हवा के समय ही सावधानी से छिड़काव करें।`;
        return `${cropName}${place} के लिए अगले 48 घंटों में अधिकतम हवा ${wind48h} किमी/घंटा और बारिश की संभावना ${rainProb48h}% है। ${windowLine} किसी भी छिड़काव से पहले स्थानीय कृषि अधिकारी या 1800-180-1551 से पुष्टि करें।`;
      }
      if (language === 'mr') {
        const windowLine = avoidSpray
          ? `जोराचा वारा किंवा पावसामुळे औषध वाया जाण्याची शक्यता असल्याने सध्या फवारणी टाळणे सुरक्षित राहील.`
          : `सध्या वारा व पावसाची शक्यता तुलनात्मकदृष्ट्या कमी दिसते, तरीही सकाळी किंवा शांत वाऱ्यातच काळजीपूर्वक फवारणी करा.`;
        return `${cropName}${place} साठी पुढील 48 तासांत कमाल वारा ${wind48h} किमी/तास आणि पावसाची शक्यता ${rainProb48h}% आहे. ${windowLine} फवारणीपूर्वी स्थानिक कृषी अधिकारी किंवा 1800-180-1551 शी खात्री करा.`;
      }
      const windowLine = avoidSpray
        ? `It is safer to postpone spraying because higher wind or rain chance can cause drift or wash-off.`
        : `Conditions look relatively calm, so if spraying is necessary, choose calm morning hours and check local wind on the field.`;
      return `For ${cropName}${place}, forecast wind over the next 48 hours reaches ${wind48h} km/h with up to ${rainProb48h}% rain chance. ${windowLine} Confirm spray timing and product choice with your local agriculture officer or 1800-180-1551.`;
    }

    if (language === 'hi') {
      return `${cropName}${place} के लिए अभी लाइव हवा और बारिश का पूर्वानुमान उपलब्ध नहीं है। तेज़ हवा या बारिश के आसार में छिड़काव न करें और डेटा ताज़ा करके मौसम की जांच करें। मार्गदर्शन के लिए 1800-180-1551 पर कॉल करें।`;
    }
    if (language === 'mr') {
      return `${cropName}${place} साठी सध्या वारा आणि पावसाचा थेट अंदाज उपलब्ध नाही. जोराचा वारा किंवा पावसाची शक्यता असताना फवारणी टाळा आणि डेटा अद्ययावत करून हवामान तपासा. मदतीसाठी 1800-180-1551 वर कॉल करा.`;
    }
    return `Live wind and rain forecast data are not currently loaded for ${cropName}${place}. Avoid spraying during gusty winds or before rain, and refresh weather data when online. Confirm any spray plan with your local agriculture officer or 1800-180-1551.`;
  }

  if (intent === 'weather' && hasWeatherSummary) {
    const tempNote =
      todayWeather && hasFiniteNumber(todayWeather.tempMinC) && hasFiniteNumber(todayWeather.tempMaxC)
        ? {
            en: ` Today's temperature range is ${formatNumber(todayWeather.tempMinC, 1)}°C to ${formatNumber(todayWeather.tempMaxC, 1)}°C.`,
            hi: ` आज तापमान ${formatNumber(todayWeather.tempMinC, 1)}°C से ${formatNumber(todayWeather.tempMaxC, 1)}°C के बीच रहने का अनुमान है।`,
            mr: ` आज तापमान ${formatNumber(todayWeather.tempMinC, 1)}°C ते ${formatNumber(todayWeather.tempMaxC, 1)}°C दरम्यान राहण्याचा अंदाज आहे.`,
          }[language]
        : '';

    if (language === 'hi') {
      return `${cropName}${place} के लिए अगले 48 घंटों में कुल ${rain48h} मिमी बारिश, ${rainProb48h}% बारिश की संभावना और ${wind48h} किमी/घंटा तक हवा का पूर्वानुमान है।${tempNote} मौसम में बदलाव संभव है, इसलिए खेत के बड़े काम से पहले स्थानीय कृषि अधिकारी या 1800-180-1551 से सलाह लें।`;
    }
    if (language === 'mr') {
      return `${cropName}${place} साठी पुढील 48 तासांत एकूण ${rain48h} मिमी पाऊस, ${rainProb48h}% पावसाची शक्यता आणि कमाल ${wind48h} किमी/तास वाऱ्याचा अंदाज आहे.${tempNote} हवामानात बदल होऊ शकतो, त्यामुळे मोठ्या कामापूर्वी स्थानिक कृषी अधिकारी किंवा 1800-180-1551 शी संपर्क साधा.`;
    }
    return `For ${cropName}${place}, the 48-hour forecast indicates ${rain48h} mm rainfall, up to ${rainProb48h}% rain chance, and wind up to ${wind48h} km/h.${tempNote} Forecasts carry uncertainty, so confirm major field work with your local agriculture officer or 1800-180-1551.`;
  }

  const stageTextEn =
    daysAfterSowing !== null
      ? ` (around day ${daysAfterSowing} after sowing${stageName ? `, ${stageName}` : ''})`
      : '';
  const stageTextHi =
    daysAfterSowing !== null
      ? ` (बुवाई के लगभग ${daysAfterSowing} दिन बाद)`
      : '';
  const stageTextMr =
    daysAfterSowing !== null
      ? ` (पेरणीनंतर सुमारे ${daysAfterSowing} दिवसांचा टप्पा)`
      : '';

  if (hasWeatherSummary || hasSoil) {
    if (language === 'hi') {
      const wPart = hasWeatherSummary
        ? `अगले 48 घंटों में ${rain48h} मिमी बारिश (${rainProb48h}% संभावना) और ${wind48h} किमी/घंटा हवा का अनुमान है।`
        : `लाइव मौसम डेटा अभी लोड नहीं है।`;
      const sPart = hasSoil
        ? ` उपग्रह डेटा के अनुसार मिट्टी ${soilCat} है और ${soilTrend}।`
        : '';
      return `आपकी ${cropName} की फसल${place}${stageTextHi} के लिए ${wPart}${sPart} खेत की वास्तविक स्थिति देखकर और स्थानीय कृषि अधिकारी या किसान कॉल सेंटर 1800-180-1551 से पुष्टि करके ही बड़े निर्णय लें।`;
    }
    if (language === 'mr') {
      const wPart = hasWeatherSummary
        ? `पुढील 48 तासांत ${rain48h} मिमी पाऊस (${rainProb48h}% शक्यता) आणि ${wind48h} किमी/तास वाऱ्याचा अंदाज आहे.`
        : `सध्या थेट हवामान डेटा उपलब्ध नाही.`;
      const sPart = hasSoil
        ? ` उपग्रह माहितीनुसार माती ${soilCat} असून ओलावा ${soilTrend}.`
        : '';
      return `तुमच्या ${cropName} पिकासाठी${place}${stageTextMr} ${wPart}${sPart} शेतातील प्रत्यक्ष परिस्थिती पाहून आणि स्थानिक कृषी अधिकारी किंवा 1800-180-1551 वर खात्री करूनच मोठे निर्णय घ्या.`;
    }
    const wPart = hasWeatherSummary
      ? `the 48-hour forecast shows ${rain48h} mm rain (${rainProb48h}% chance) and wind up to ${wind48h} km/h.`
      : `live weather data is not currently loaded.`;
    const sPart = hasSoil ? ` Satellite soil moisture is ${soilCat} and ${soilTrend}.` : '';
    return `For your ${cropName} crop${place}${stageTextEn}, ${wPart}${sPart} Always inspect field conditions directly and confirm major decisions with your local agriculture officer or Kisan Call Centre at 1800-180-1551.`;
  }

  if (language === 'hi') {
    return `आपकी ${cropName} की फसल${place}${stageTextHi} के लिए अभी लाइव मौसम या मिट्टी डेटा लोड नहीं है। कृपया ऑनलाइन होने पर होम पेज से डेटा ताज़ा करें और खेत की जांच के बाद ही सिंचाई या छिड़काव करें। मदद के लिए कृषि अधिकारी या 1800-180-1551 से बात करें।`;
  }
  if (language === 'mr') {
    return `तुमच्या ${cropName} पिकासाठी${place}${stageTextMr} सध्या हवामान किंवा मातीचा थेट डेटा लोड केलेला नाही. कृपया ऑनलाइन झाल्यावर मुख्यपृष्ठावरून माहिती अद्ययावत करा आणि शेत पाहूनच पुढील कामे ठरवा. मार्गदर्शनासाठी कृषी अधिकारी किंवा 1800-180-1551 वर कॉल करा.`;
  }
  return `Live weather and soil data are not currently loaded for your ${cropName} crop${place}${stageTextEn}. Refresh your farm conditions when online and inspect the crop in the field before major irrigation or spraying. For tailored advice, contact your local Krishi Vigyan Kendra or call 1800-180-1551.`;
}

function buildSources({ crop, cropLabel, sowingDate, daysAfterSowing, weather, soil, districtName, validatedBy }) {
  const sources = [];
  const today = getTodayIST();

  if (weather) {
    const weatherDate =
      weather.dataDateRange?.start && weather.dataDateRange?.end
        ? `${weather.dataDateRange.start} to ${weather.dataDateRange.end}`
        : String(weather.fetchedAt || today).slice(0, 10);
    sources.push({
      name: weather.source || 'Open-Meteo',
      date: weatherDate,
      note: weather.uncertaintyLabel || '7-day daily weather forecast',
    });
  }

  if (soil) {
    const soilDate =
      soil.dataDateRange?.start && soil.dataDateRange?.end
        ? `${soil.dataDateRange.start} to ${soil.dataDateRange.end}`
        : String(soil.fetchedAt || today).slice(0, 10);
    sources.push({
      name: soil.source || 'NASA POWER API (GEOS-IT)',
      date: soilDate,
      note:
        soil.lagNote ||
        (hasFiniteNumber(soil.lagDays)
          ? `Satellite soil wetness data has a ${Math.round(soil.lagDays)}-day processing lag.`
          : 'Satellite root-zone and surface soil wetness'),
    });
  }

  const contextNotes = [];
  if (districtName) contextNotes.push(districtName);
  if (daysAfterSowing !== null) contextNotes.push(`Day ${daysAfterSowing} after sowing`);

  sources.push({
    name: `Crop Context (${cropLabel || crop})`,
    date: sowingDate || today,
    note: contextNotes.length > 0 ? contextNotes.join(' • ') : 'Selected crop profile context',
    validatedBy:
      validatedBy ||
      'Pending local agronomy expert review (draft ICAR/MPKV-aligned heuristics)',
  });

  return sources;
}

function buildUncertainty({ weather, soil, language }) {
  let confidence = 'low';

  if (weather?.confidence === 'high' || weather?.confidence === 'medium' || weather?.confidence === 'low') {
    confidence = weather.confidence;
    if (confidence === 'high' && soil && hasFiniteNumber(soil.lagDays) && soil.lagDays >= 4) {
      confidence = 'medium';
    }
  } else if (soil) {
    confidence = hasFiniteNumber(soil.lagDays) && soil.lagDays > 5 ? 'low' : 'medium';
  }

  const hasLag = Boolean(soil && hasFiniteNumber(soil.lagDays));
  const lagDays = hasLag ? Math.round(soil.lagDays) : null;

  let label;
  if (!weather && !soil) {
    label = {
      en: 'Low certainty: live weather and satellite soil data were not available for this question.',
      hi: 'कम भरोसा स्तर: इस सवाल के समय लाइव मौसम और उपग्रह मिट्टी डेटा उपलब्ध नहीं था।',
      mr: 'कमी विश्वासार्हता: या प्रश्नावेळी थेट हवामान आणि उपग्रह माती डेटा उपलब्ध नव्हता.',
    }[language];
  } else if (confidence === 'high') {
    label = {
      en: `Higher short-term forecast certainty${hasLag ? `; NASA POWER soil data has a ${lagDays}-day satellite lag` : ''}.`,
      hi: `अल्पकालिक मौसम पूर्वानुमान पर अधिक भरोसा${hasLag ? `; NASA POWER मिट्टी डेटा ${lagDays} दिन पुराना है` : ''}।`,
      mr: `अल्पकालीन हवामान अंदाजाची विश्वासार्हता अधिक आहे${hasLag ? `; NASA POWER माती डेटा ${lagDays} दिवस मागे आहे` : ''}.`,
    }[language];
  } else if (confidence === 'medium') {
    label = {
      en: `Moderate forecast certainty${hasLag ? ` with ${lagDays}-day satellite soil lag` : ''}; always verify field moisture before acting.`,
      hi: `मौसम अनुमान पर मध्यम भरोसा${hasLag ? ` और मिट्टी डेटा ${lagDays} दिन पुराना है` : ''}; खेत की स्थिति देखकर ही निर्णय लें।`,
      mr: `हवामान अंदाजाची विश्वासार्हता मध्यम आहे${hasLag ? ` व माती डेटा ${lagDays} दिवस मागे आहे` : ''}; शेतातील स्थिती पाहूनच निर्णय घ्या.`,
    }[language];
  } else {
    label = {
      en: `Lower certainty due to variable forecast conditions${hasLag ? ` or ${lagDays}-day satellite soil lag` : ''}; check local conditions carefully.`,
      hi: `बदलते मौसम${hasLag ? ` या ${lagDays} दिन पुराने उपग्रह मिट्टी डेटा` : ''} के कारण भरोसा स्तर कम है; स्थानीय स्थिति ज़रूर जांचें।`,
      mr: `बदलते हवामान${hasLag ? ` किंवा ${lagDays} दिवसांच्या उपग्रह माती डेटा विलंबा` : ''}मुळे विश्वासार्हता कमी आहे; स्थानिक स्थिती तपासा.`,
    }[language];
  }

  return { confidence, label };
}

function buildCompactGeminiContext({
  question,
  crop,
  cropLabel,
  sowingDate,
  daysAfterSowing,
  stageName,
  weather,
  soil,
  language,
  districtName,
}) {
  return {
    language,
    question,
    crop,
    cropLocalName: cropLabel,
    districtName: districtName || null,
    sowingDate: sowingDate || null,
    daysAfterSowing,
    currentStageName: stageName || null,
    weather: weather
      ? {
          source: weather.source || 'Open-Meteo',
          dataDateRange: weather.dataDateRange || null,
          confidence: weather.confidence || null,
          summary: weather.summary || null,
          next3Days: Array.isArray(weather.days) ? weather.days.slice(0, 3) : [],
        }
      : null,
    soil: soil
      ? {
          source: soil.source || 'NASA POWER API (GEOS-IT)',
          dataDateRange: soil.dataDateRange || null,
          lagDays: soil.lagDays ?? null,
          latestTop: soil.latestTop ?? null,
          latestRoot: soil.latestRoot ?? null,
          category: soil.category ?? null,
          trend: soil.trend ?? null,
        }
      : null,
  };
}

/**
 * Answers a farmer's voice or text question using the configured Gemini model (`store: false`)
 * strictly grounded in the supplied weather, soil, and crop context, with a deterministic
 * multilingual fallback when Gemini is unavailable or unconfigured.
 */
export async function answerFarmerQuestion({
  question,
  crop,
  sowingDate,
  weather = null,
  soil = null,
  language = 'en',
  districtName,
}) {
  const lang = normalizeLanguage(language);
  const cleanQuestion = String(question || '').trim();
  const cleanCrop = String(crop || 'cotton').trim().toLowerCase();
  const cleanSowingDate =
    typeof sowingDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sowingDate.trim())
      ? sowingDate.trim()
      : undefined;
  const cleanDistrict =
    typeof districtName === 'string' && districtName.trim() ? districtName.trim() : undefined;

  const cropLabel = CROP_LABELS[cleanCrop]?.[lang] || cleanCrop;
  const daysAfterSowing = computeDaysAfterSowing(cleanSowingDate);
  const rule = await loadCropRuleOptional(cleanCrop);
  const stage = findStageForDays(rule, daysAfterSowing);
  const stageName = stage?.name || null;

  let answer = '';
  let usedFallback = false;

  if (hasGeminiKey()) {
    const spokenGuidance = SPOKEN_STYLE_GUIDANCE?.[lang] || '';
    const systemInstruction = [
      `You are KisanMitra, a responsible agricultural assistant for small farmers in India.`,
      `Respond strictly in ${LANGUAGE_NAMES[lang]} using AT MOST 3 short, clear, spoken-style sentences easy for browser speechSynthesis read-aloud.`,
      spokenGuidance,
      `Do NOT use markdown bullets, asterisks, headers, numbered lists, or emojis.`,
      `Base every quantitative reference (rain mm, rain probability %, wind km/h, temperatures, dates, soil moisture category/values, days after sowing) strictly on the JSON context provided in the user prompt.`,
      `NEVER invent rainfall amounts, dates, soil moisture readings, chemical prescription dosages, or guaranteed yield/savings claims. If weather or soil is null in the context, state clearly that live data is not loaded.`,
      `NEVER diagnose plant diseases or pests definitively. If asked about pests, diseases, leaf spots, or yellowing, advise using KisanMitra's Photo Triage tool for a preliminary check and contacting the local Krishi Vigyan Kendra (KVK) or Kisan Call Centre 1800-180-1551.`,
      `End with a brief reminder to confirm with a local agriculture officer or KVK (1800-180-1551).`,
    ]
      .filter(Boolean)
      .join(' ');

    const contextPayload = buildCompactGeminiContext({
      question: cleanQuestion,
      crop: cleanCrop,
      cropLabel,
      sowingDate: cleanSowingDate,
      daysAfterSowing,
      stageName,
      weather,
      soil,
      language: lang,
      districtName: cleanDistrict,
    });

    const prompt = `Farmer question and verified local context JSON:\n${JSON.stringify(contextPayload)}`;

    try {
      const rawText = await generateText({ systemInstruction, prompt });
      const cleaned = sanitizeSpokenText(rawText);
      if (cleaned.length >= 10) {
        answer = cleaned;
      } else {
        usedFallback = true;
      }
    } catch {
      usedFallback = true;
    }
  } else {
    usedFallback = true;
  }

  if (usedFallback || !answer) {
    usedFallback = true;
    answer = trimToMaxSentences(
      buildFallbackAnswer({
        question: cleanQuestion,
        crop: cleanCrop,
        daysAfterSowing,
        stageName,
        weather,
        soil,
        language: lang,
        districtName: cleanDistrict,
      }),
      3
    );
  }

  const sources = buildSources({
    crop: cleanCrop,
    cropLabel,
    sowingDate: cleanSowingDate,
    daysAfterSowing,
    weather,
    soil,
    districtName: cleanDistrict,
    validatedBy: rule?.validatedBy,
  });

  const uncertainty = buildUncertainty({
    weather,
    soil,
    language: lang,
  });

  const isDemo = Boolean(weather?.isDemo || soil?.isDemo);

  return {
    id: `ask-${randomUUID()}`,
    question: cleanQuestion,
    answer,
    language: lang,
    sources,
    uncertainty,
    expertConfirmNote: EXPERT_CONFIRM_NOTE[lang],
    referral: {
      name: 'Kisan Call Centre / Krishi Vigyan Kendra',
      phone: '1800-180-1551',
      note: REFERRAL_NOTE[lang],
    },
    generatedAt: new Date().toISOString(),
    usedFallback,
    ...(isDemo ? { isDemo: true } : {}),
  };
}
