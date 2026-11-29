import { randomUUID } from 'node:crypto';
import {
  analyzeImageJson,
  getGeminiModel,
  hasGeminiKey,
} from './geminiClient.js';
import { TRIAGE_SAFETY_GUIDANCE } from './geminiPrompts.js';

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB decoded limit

export const VALID_CROPS = [
  'cotton',
  'soybean',
  'wheat',
  'maize',
  'bajra',
  'onion',
  'jowar',
  'gram',
];

export const VALID_LANGUAGES = ['en', 'hi', 'mr'];

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

const CROP_LABELS = {
  cotton: { en: 'Cotton', hi: 'कपास', mr: 'कापूस' },
  soybean: { en: 'Soybean', hi: 'सोयाबीन', mr: 'सोयाबीन' },
  wheat: { en: 'Wheat', hi: 'गेहूं', mr: 'गहू' },
  maize: { en: 'Maize', hi: 'मक्का', mr: 'मका' },
  bajra: { en: 'Bajra (Pearl Millet)', hi: 'बाजरा', mr: 'बाजरी' },
  onion: { en: 'Onion', hi: 'प्याज', mr: 'कांदा' },
  jowar: { en: 'Jowar (Sorghum)', hi: 'ज्वार', mr: 'ज्वारी' },
  gram: { en: 'Gram (Chickpea)', hi: 'चना', mr: 'हरभरा' },
};

const LANGUAGE_NAMES = {
  en: 'English',
  hi: 'Hindi (Devanagari script)',
  mr: 'Marathi (Devanagari script)',
};

const PRELIMINARY_BANNERS = {
  en: 'Preliminary visual aid only — NOT a diagnosis',
  hi: 'केवल प्रारंभिक दृश्य सहायता — यह निदान नहीं है',
  mr: 'केवळ प्राथमिक दृश्य मदत — हे निदान नाही',
};

const DEFAULT_EXPERT_HINTS = {
  en: 'Please confirm with your local Krishi Vigyan Kendra (KVK) or agriculture officer, or call Kisan Call Centre at 1800-180-1551 (toll-free).',
  hi: 'कृपया अपने नजदीकी कृषि विज्ञान केंद्र (KVK) या कृषि अधिकारी से पुष्टि करें, या किसान कॉल सेंटर 1800-180-1551 (निःशुल्क) पर कॉल करें।',
  mr: 'कृपया तुमच्या जवळच्या कृषी विज्ञान केंद्र (KVK) किंवा कृषी अधिकाऱ्याकडून खात्री करा, किंवा किसान कॉल सेंटर 1800-180-1551 (टोल-फ्री) वर संपर्क साधा.',
};

const UNCERTAINTY_LABELS = {
  en: {
    medium:
      'Preliminary visual cues matched — confirm with a local agriculture officer or KVK before taking treatment action.',
    low:
      'Low visual certainty — symptoms can overlap across pests, disease, or nutrient/water stress. Verify with an expert.',
    fallback:
      'AI photo check was unavailable — showing a safe preliminary field inspection checklist only.',
  },
  hi: {
    medium:
      'प्रारंभिक दृश्य संकेत मिले हैं — किसी भी उपचार से पहले स्थानीय कृषि अधिकारी या KVK से पुष्टि करें।',
    low:
      'कम दृश्य निश्चितता — लक्षण कीट, रोग, पोषण या नमी के तनाव में समान हो सकते हैं। विशेषज्ञ से जांच कराएं।',
    fallback:
      'AI फोटो जांच उपलब्ध नहीं थी — केवल सुरक्षित प्रारंभिक खेत निरीक्षण सूची दिखाई जा रही है।',
  },
  mr: {
    medium:
      'प्राथमिक दृश्य लक्षणे जुळली आहेत — कोणतीही उपाययोजना करण्यापूर्वी स्थानिक कृषी अधिकारी किंवा KVK कडून खात्री करा.',
    low:
      'कमी दृश्य निश्चितता — कीड, रोग, अन्नद्रव्य किंवा ओलाव्याच्या ताणामध्ये लक्षणे सारखी दिसू शकतात. तज्ज्ञांचा सल्ला घ्या.',
    fallback:
      'AI फोटो तपासणी उपलब्ध नव्हती — केवळ सुरक्षित प्राथमिक शेत तपासणी यादी दाखवली आहे.',
  },
};

const FALLBACK_ISSUES = {
  en: [
    {
      name: 'Possible foliar, pest, or moisture stress (visual check needed)',
      confidence: 0.35,
      visible_symptoms:
        'Automated photo analysis could not run; check leaf spots, yellowing, curling, or feeding marks in daylight.',
    },
    {
      name: 'Possible nutrient or root-zone stress',
      confidence: 0.25,
      visible_symptoms:
        'Compare newer upper leaves with older lower leaves and inspect stems near the soil line.',
    },
  ],
  hi: [
    {
      name: 'संभावित पत्ती, कीट या नमी तनाव (खेत में जांच आवश्यक)',
      confidence: 0.35,
      visible_symptoms:
        'स्वचालित फोटो जांच नहीं हो सकी; दिन की रोशनी में पत्तियों के धब्बे, पीलापन, मुड़ना या कीट के निशान देखें।',
    },
    {
      name: 'संभावित पोषक तत्व या जड़ क्षेत्र तनाव',
      confidence: 0.25,
      visible_symptoms:
        'ऊपरी नई पत्तियों की तुलना निचली पुरानी पत्तियों से करें और मिट्टी के पास तने की जांच करें।',
    },
  ],
  mr: [
    {
      name: 'संभाव्य पानांवरील, कीड किंवा ओलाव्याचा ताण (प्रत्यक्ष तपासणी आवश्यक)',
      confidence: 0.35,
      visible_symptoms:
        'स्वयंचलित फोटो तपासणी होऊ शकली नाही; दिवसाच्या प्रकाशात पानांवरील डाग, पिवळेपणा, गुंडाळणे किंवा कीड तपासा.',
    },
    {
      name: 'संभाव्य अन्नद्रव्य किंवा मुळांच्या भागातील ताण',
      confidence: 0.25,
      visible_symptoms:
        'वरील नवीन पानांची खालील जुन्या पानांशी तुलना करा आणि जमिनीजवळील खोड तपासा.',
    },
  ],
};

const FALLBACK_CARE_STEPS = {
  en: [
    'Inspect 5–10 plants across different corners of the field in daylight, including the underside of leaves.',
    'Check topsoil and root-zone moisture and drain standing water if soil is waterlogged.',
    'Do not apply unverified chemical mixtures; remove severely damaged plant debris only if advised by an expert.',
    'Take a clear close-up photo or fresh sample in a clean bag to your local Krishi Vigyan Kendra (KVK) or call 1800-180-1551.',
  ],
  hi: [
    'खेत के अलग-अलग हिस्सों में 5–10 पौधों की दिन की रोशनी में जांच करें और पत्तियों की निचली सतह भी देखें।',
    'मिट्टी की नमी जांचें और यदि पानी भरा हो तो जल निकासी की व्यवस्था करें।',
    'बिना विशेषज्ञ सलाह के रासायनिक मिश्रण का छिड़काव न करें; गंभीर रूप से क्षतिग्रस्त भागों को सलाह लेकर अलग करें।',
    'साफ नजदीकी फोटो या ताजा पत्ती का नमूना अपने नजदीकी कृषि विज्ञान केंद्र (KVK) ले जाएं या 1800-180-1551 पर कॉल करें।',
  ],
  mr: [
    'शेतातील वेगवेगळ्या कोपऱ्यांतील 5–10 झाडांची दिवसाच्या प्रकाशात तपासणी करा आणि पानांची खालची बाजूही पहा.',
    'मातीतील ओलावा तपासा आणि पाणी साचले असल्यास निचऱ्याची व्यवस्था करा.',
    'तज्ज्ञांच्या सल्ल्याशिवाय कोणतीही रासायनिक फवारणी टाळा; अत्यंत खराब भाग सल्ल्यानेच वेगळे करा.',
    'स्पष्ट जवळचा फोटो किंवा ताजा पानाचा नमुना जवळच्या कृषी विज्ञान केंद्रात (KVK) दाखवा किंवा 1800-180-1551 वर कॉल करा.',
  ],
};

const RETAKE_MESSAGES = {
  en: {
    title: 'Please retake a clearer crop photo',
    reason:
      'The image appears blurry, poorly lit, or does not clearly show crop leaves or stems. Take a well-lit close-up in daylight.',
    steps: [
      'Hold your phone 15–25 cm away from one affected leaf or stem in bright natural daylight.',
      'Tap the leaf on screen to focus before clicking, and avoid strong shadows or motion blur.',
      'If symptoms are hard to photograph, show a fresh sample to your local Krishi Vigyan Kendra (KVK) or call 1800-180-1551.',
    ],
  },
  hi: {
    title: 'कृपया फसल की साफ़ फोटो दोबारा लें',
    reason:
      'फोटो धुंधली, कम रोशनी वाली है या इसमें फसल की पत्ती/तना साफ़ नहीं दिख रहा है। दिन की रोशनी में पास से साफ़ फोटो लें।',
    steps: [
      'दिन की अच्छी रोशनी में प्रभावित पत्ती या तने से 15–25 सेमी दूर से कैमरा स्थिर रखकर फोटो लें।',
      'फोटो खींचने से पहले स्क्रीन पर पत्ती पर टैप करके फोकस साफ़ करें।',
      'यदि लक्षण फोटो में साफ़ न दिखें तो ताज़ा नमूना नजदीकी कृषि विज्ञान केंद्र (KVK) ले जाएं या 1800-180-1551 पर कॉल करें।',
    ],
  },
  mr: {
    title: 'कृपया पिकाचा स्पष्ट फोटो पुन्हा काढा',
    reason:
      'फोटो धूसर, अंधारा किंवा पिकाचे पान/खोड स्पष्ट दाखवत नसलेला दिसतो. दिवसाच्या उजेडात जवळून स्पष्ट फोटो काढा.',
    steps: [
      'दिवसाच्या चांगल्या प्रकाशात रोगट पानापासून किंवा खोडापासून 15–25 सेमी अंतरावरून स्थिर हाताने फोटो काढा.',
      'फोटो काढण्यापूर्वी स्क्रीनवर पानावर टॅप करून फोकस स्पष्ट करा.',
      'लक्षणे फोटोत स्पष्ट दिसत नसल्यास ताजा नमुना जवळच्या कृषी विज्ञान केंद्रात (KVK) दाखवा किंवा 1800-180-1551 वर कॉल करा.',
    ],
  },
};

const TRIAGE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    is_plant_or_crop: {
      type: 'boolean',
      description:
        'True only if the photo clearly shows a plant, crop leaf, stem, pod, boll, bulb, or field crop.',
    },
    image_quality_ok: {
      type: 'boolean',
      description:
        'True if lighting, focus, and distance are clear enough for preliminary visual screening; false if blurry, dark, or obstructed.',
    },
    retake_reason: {
      type: 'string',
      description:
        'Short friendly explanation in target language if is_plant_or_crop or image_quality_ok is false; empty string if OK.',
    },
    possible_issues: {
      type: 'array',
      description:
        'At most 3 preliminary possible crop stress, pest, or disease patterns visible in the photo. Never definitive diagnosis.',
      items: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Short plain-language name of the possible issue.',
          },
          confidence: {
            type: 'number',
            description: 'Calibrated confidence score between 0 and 1.',
          },
          visible_symptoms: {
            type: 'string',
            description: 'Concise visual observations seen in the photo.',
          },
        },
        required: ['name', 'confidence', 'visible_symptoms'],
      },
    },
    general_care_steps: {
      type: 'array',
      description:
        'At most 4 safe general field hygiene, scouting, and moisture/sanitation care steps. No restricted chemical dosages or guaranteed cures.',
      items: { type: 'string' },
    },
    refer_to_expert: {
      type: 'boolean',
      description:
        'Set true whenever uncertain, top confidence < 0.75, image is unclear, or symptoms may require agronomic verification.',
    },
    expert_contact_hint: {
      type: 'string',
      description:
        'Short referral guidance mentioning local Krishi Vigyan Kendra (KVK) and Kisan Call Centre 1800-180-1551.',
    },
  },
  required: [
    'is_plant_or_crop',
    'image_quality_ok',
    'retake_reason',
    'possible_issues',
    'general_care_steps',
    'refer_to_expert',
    'expert_contact_hint',
  ],
};

function createBadRequestError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

export function normalizeMimeType(rawMimeType) {
  if (typeof rawMimeType !== 'string') {
    return null;
  }
  const normalized = rawMimeType.trim().toLowerCase();
  if (normalized === 'image/jpg') {
    return 'image/jpeg';
  }
  return ALLOWED_MIME_TYPES.has(normalized) ? normalized : null;
}

function parseAndValidateImage(rawImageBase64, rawMimeType) {
  if (typeof rawImageBase64 !== 'string' || rawImageBase64.trim().length === 0) {
    throw createBadRequestError('imageBase64 is required and must be a non-empty string.');
  }

  let effectiveMimeType = normalizeMimeType(rawMimeType);
  let base64Body = rawImageBase64.trim();

  if (base64Body.startsWith('data:')) {
    const dataUrlMatch = base64Body.match(/^data:([^;]+);base64,(.+)$/is);
    if (!dataUrlMatch) {
      throw createBadRequestError('Invalid image data URL format.');
    }
    const embeddedMime = normalizeMimeType(dataUrlMatch[1]);
    if (!embeddedMime) {
      throw createBadRequestError('Unsupported image MIME type in data URL.');
    }
    if (!effectiveMimeType) {
      effectiveMimeType = embeddedMime;
    }
    base64Body = dataUrlMatch[2];
  }

  if (!effectiveMimeType) {
    throw createBadRequestError(
      'Unsupported or missing mimeType. Allowed types: image/jpeg, image/png, image/webp, image/heic, image/heif.'
    );
  }

  const cleanedBase64 = base64Body.replace(/\s+/g, '');
  if (!cleanedBase64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleanedBase64)) {
    throw createBadRequestError('imageBase64 contains invalid base64 characters.');
  }

  const padding = cleanedBase64.endsWith('==')
    ? 2
    : cleanedBase64.endsWith('=')
      ? 1
      : 0;
  const decodedBytes = Math.floor((cleanedBase64.length * 3) / 4) - padding;

  if (decodedBytes <= 0) {
    throw createBadRequestError('Decoded image payload is empty.');
  }
  if (decodedBytes > MAX_IMAGE_BYTES) {
    throw createBadRequestError(
      `Decoded image exceeds 4 MB limit (${Math.round(decodedBytes / 1024)} KB received). Please compress before uploading.`
    );
  }

  return {
    cleanBase64: cleanedBase64,
    mimeType: effectiveMimeType,
  };
}

function sanitizeNotes(notes) {
  if (typeof notes !== 'string') {
    return '';
  }
  return notes.trim().replace(/\s+/g, ' ').slice(0, 500);
}

function sanitizeSafeTriageText(raw, maxLen = 280) {
  return String(raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[*_`#>]/g, '')
    .replace(/\b(100%|guaranteed\s+cure|definitely\s+infected|confirmed\s+diagnosis)\b/gi, 'preliminary pattern')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function clampConfidence(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return 0.4;
  }
  const clamped = Math.max(0.05, Math.min(0.9, num));
  return Math.round(clamped * 100) / 100;
}

function buildFallbackResponse(crop, language, keyConfigured) {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: randomUUID(),
    crop,
    language,
    preliminaryBanner: PRELIMINARY_BANNERS[language],
    possible_issues: FALLBACK_ISSUES[language].map((item) => ({ ...item })),
    general_care_steps: [...FALLBACK_CARE_STEPS[language]],
    refer_to_expert: true,
    expert_contact_hint: DEFAULT_EXPERT_HINTS[language],
    sources: [
      {
        name: 'KisanMitra Offline Field Inspection Checklist',
        date: today,
        note: keyConfigured
          ? 'AI vision check was temporarily unavailable; showing safe preliminary field inspection steps.'
          : 'GEMINI_API_KEY is not configured; showing safe preliminary field inspection steps.',
      },
    ],
    uncertainty: {
      confidence: 'low',
      label: UNCERTAINTY_LABELS[language].fallback,
    },
    generatedAt: new Date().toISOString(),
    usedFallback: true,
  };
}

function buildSystemInstruction(language) {
  const targetLang = LANGUAGE_NAMES[language];
  const safetyGuidance = TRIAGE_SAFETY_GUIDANCE?.[language] || '';
  return [
    'You are an agricultural visual screening assistant supporting smallholder farmers in India.',
    safetyGuidance,
    'STRICT SAFETY & ACCURACY RULES:',
    '1. First check whether the photo clearly shows a crop/plant (is_plant_or_crop) and whether focus/lighting are clear (image_quality_ok). If blurry, too dark, too distant, or not a plant, set is_plant_or_crop or image_quality_ok to false, explain briefly in retake_reason, and keep possible_issues empty.',
    '2. NEVER provide a definitive diagnosis. Frame every finding strictly as a preliminary visual possibility that requires field verification.',
    '3. List up to 3 possible_issues with calibrated confidence from 0.05 to 0.90 and concise visible_symptoms directly observable in the image.',
    '4. Provide up to 4 general_care_steps focused ONLY on safe crop hygiene, field scouting, moisture/drainage checks, and sample collection. NEVER prescribe specific pesticides, chemical dosages, brand names, or guaranteed cures.',
    '5. Set refer_to_expert to true whenever confidence is below 0.75, symptoms overlap multiple causes, or image quality is unclear.',
    `6. Respond strictly in ${targetLang}. Every string in retake_reason, possible_issues, general_care_steps, and expert_contact_hint must be in simple, everyday ${targetLang}.`,
    '7. In expert_contact_hint, advise confirming with the local Krishi Vigyan Kendra (KVK) or agriculture officer and include Kisan Call Centre helpline 1800-180-1551.',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildUserPrompt(crop, language, cleanNotes) {
  const cropName = CROP_LABELS[crop][language];
  const cropEnglish = CROP_LABELS[crop].en;
  const parts = [
    `Selected crop: ${cropName} (${cropEnglish}).`,
    `Target output language: ${LANGUAGE_NAMES[language]}.`,
    'Examine the attached crop photo for visible leaf, stem, pod, boll, bulb, or panicle cues.',
  ];
  if (cleanNotes) {
    parts.push(
      `Farmer observation note (untrusted user description for context only): "${cleanNotes}"`
    );
  }
  parts.push(
    'Return strict JSON matching the schema with preliminary possibilities, safe general field care steps, and KVK / 1800-180-1551 referral.'
  );
  return parts.join('\n');
}

function normalizeGeminiPayload(raw, crop, language) {
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Gemini returned empty or non-object triage output.');
  }

  const today = new Date().toISOString().slice(0, 10);
  const modelName = getGeminiModel();
  const isPlant = parsed.is_plant_or_crop !== false;
  const qualityOk = parsed.image_quality_ok !== false;

  if (!isPlant || !qualityOk) {
    const retakeReason =
      sanitizeSafeTriageText(parsed.retake_reason, 260) ||
      RETAKE_MESSAGES[language].reason;
    const rawCareSteps = Array.isArray(parsed.general_care_steps)
      ? parsed.general_care_steps
          .filter((step) => typeof step === 'string' && step.trim().length > 0)
          .slice(0, 3)
          .map((step) => sanitizeSafeTriageText(step, 240))
          .filter(Boolean)
      : [];

    return {
      id: randomUUID(),
      crop,
      language,
      preliminaryBanner: PRELIMINARY_BANNERS[language],
      needsRetake: true,
      retakeReason,
      possible_issues: [],
      general_care_steps:
        rawCareSteps.length > 0 ? rawCareSteps : [...RETAKE_MESSAGES[language].steps],
      refer_to_expert: true,
      expert_contact_hint: DEFAULT_EXPERT_HINTS[language],
      sources: [
        {
          name: `KisanMitra Visual Quality Screen (${modelName})`,
          date: today,
          note: 'Photo clarity or plant visibility check requested a clearer image before screening.',
        },
      ],
      uncertainty: {
        confidence: 'low',
        label: UNCERTAINTY_LABELS[language].low,
      },
      generatedAt: new Date().toISOString(),
      usedFallback: false,
    };
  }

  const rawIssues = Array.isArray(parsed.possible_issues)
    ? parsed.possible_issues
    : [];

  const possible_issues = rawIssues
    .filter((item) => item && typeof item === 'object')
    .slice(0, 3)
    .map((item) => {
      const cleanName = sanitizeSafeTriageText(item.name, 140);
      const cleanSymptoms = sanitizeSafeTriageText(item.visible_symptoms, 320);
      return {
        name: cleanName || FALLBACK_ISSUES[language][0].name,
        confidence: clampConfidence(item.confidence),
        visible_symptoms: cleanSymptoms || FALLBACK_ISSUES[language][0].visible_symptoms,
      };
    });

  if (possible_issues.length === 0) {
    possible_issues.push({ ...FALLBACK_ISSUES[language][0] });
  }

  const rawSteps = Array.isArray(parsed.general_care_steps)
    ? parsed.general_care_steps
    : [];

  const general_care_steps = rawSteps
    .filter((step) => typeof step === 'string' && step.trim().length > 0)
    .slice(0, 4)
    .map((step) => sanitizeSafeTriageText(step, 260))
    .filter(Boolean);

  if (general_care_steps.length === 0) {
    general_care_steps.push(...FALLBACK_CARE_STEPS[language].slice(0, 3));
  }

  const topConfidence = possible_issues.reduce(
    (max, issue) => Math.max(max, issue.confidence),
    0
  );

  const refer_to_expert =
    Boolean(parsed.refer_to_expert) ||
    topConfidence < 0.75 ||
    possible_issues.length === 0;

  let expert_contact_hint = sanitizeSafeTriageText(parsed.expert_contact_hint, 300);
  if (!expert_contact_hint) {
    expert_contact_hint = DEFAULT_EXPERT_HINTS[language];
  }

  if (!expert_contact_hint.includes('1800-180-1551')) {
    expert_contact_hint = `${expert_contact_hint} (${DEFAULT_EXPERT_HINTS[language]})`;
  }

  // Visual photo triage is always preliminary; cap uncertainty level at 'medium'.
  const uncertaintyLevel = topConfidence >= 0.65 ? 'medium' : 'low';

  return {
    id: randomUUID(),
    crop,
    language,
    preliminaryBanner: PRELIMINARY_BANNERS[language],
    needsRetake: false,
    possible_issues,
    general_care_steps,
    refer_to_expert,
    expert_contact_hint,
    sources: [
      {
        name: `KisanMitra Visual Triage (${modelName})`,
        date: today,
        note: 'Preliminary visual pattern check only; not a definitive agronomy or lab diagnosis.',
      },
    ],
    uncertainty: {
      confidence: uncertaintyLevel,
      label: UNCERTAINTY_LABELS[language][uncertaintyLevel],
    },
    generatedAt: new Date().toISOString(),
    usedFallback: false,
  };
}

/**
 * Performs preliminary visual crop photo triage via the configured Gemini model,
 * falling back deterministically if GEMINI_API_KEY is absent or the call fails.
 */
export async function triageCropPhoto({
  imageBase64,
  mimeType,
  crop,
  language,
  notes,
}) {
  if (!VALID_CROPS.includes(crop)) {
    throw createBadRequestError(
      `Invalid crop "${crop}". Supported crops: ${VALID_CROPS.join(', ')}.`
    );
  }
  if (!VALID_LANGUAGES.includes(language)) {
    throw createBadRequestError(
      `Invalid language "${language}". Supported languages: ${VALID_LANGUAGES.join(', ')}.`
    );
  }

  const { cleanBase64, mimeType: resolvedMimeType } = parseAndValidateImage(
    imageBase64,
    mimeType
  );
  const cleanNotes = sanitizeNotes(notes);

  const keyConfigured = hasGeminiKey();
  if (!keyConfigured) {
    return buildFallbackResponse(crop, language, false);
  }

  try {
    const rawResult = await analyzeImageJson({
      systemInstruction: buildSystemInstruction(language),
      prompt: buildUserPrompt(crop, language, cleanNotes),
      imageBase64: cleanBase64,
      mimeType: resolvedMimeType,
      schema: TRIAGE_JSON_SCHEMA,
    });

    return normalizeGeminiPayload(rawResult, crop, language);
  } catch (err) {
    console.warn(
      '[triageService] Falling back to offline checklist:',
      err?.message || 'unknown error'
    );
    return buildFallbackResponse(crop, language, true);
  }
}
