import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasGeminiKey, generateStructuredJson } from './geminiClient.js';
import { SPOKEN_STYLE_GUIDANCE } from './geminiPrompts.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RULES_DIR = join(__dirname, '..', 'rules');
const MS_PER_DAY = 86_400_000;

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

const HARVEST_STAGE_IDS = new Set([
  'boll_opening_harvest',
  'maturity_harvest',
  'neck_fall_harvest',
]);

const EARLY_SHALLOW_STAGE_IDS = new Set(['germination', 'establishment']);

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

const LANGUAGE_NAMES = {
  en: 'English',
  hi: 'Hindi (Devanagari script)',
  mr: 'Marathi (Devanagari script)',
};

const SOIL_CATEGORY_LABELS = {
  dry: { en: 'dry', hi: 'सूखी', mr: 'कोरडी' },
  moderate: { en: 'moderate', hi: 'मध्यम नमी', mr: 'मध्यम ओलावा' },
  wet: { en: 'wet', hi: 'गीली', mr: 'ओलसर' },
};

const SOIL_TREND_LABELS = {
  drying: { en: 'drying', hi: 'सूख रही है', mr: 'वाळत आहे' },
  stable: { en: 'stable', hi: 'स्थिर', mr: 'स्थिर' },
  wetting: { en: 'wetting', hi: 'नमी बढ़ रही है', mr: 'ओलावा वाढत आहे' },
};

const SENSITIVITY_LABELS = {
  high: { en: 'high', hi: 'अधिक', mr: 'जास्त' },
  medium: { en: 'medium', hi: 'मध्यम', mr: 'मध्यम' },
  low: { en: 'low', hi: 'कम', mr: 'कमी' },
};

const EXPERT_CONFIRM_NOTE = {
  en: 'Please confirm major irrigation or spray decisions with your local agriculture officer or Krishi Vigyan Kendra.',
  hi: 'कृपया सिंचाई या छिड़काव का कोई भी बड़ा निर्णय लेने से पहले अपने स्थानीय कृषि अधिकारी या कृषि विज्ञान केंद्र से पुष्टि करें।',
  mr: 'पाणी देणे किंवा फवारणीचा कोणताही मोठा निर्णय घेण्यापूर्वी कृपया आपल्या स्थानिक कृषी अधिकारी किंवा कृषी विज्ञान केंद्राशी खात्री करा.',
};

const REFERRAL_INFO = {
  name: 'Kisan Call Centre / Krishi Vigyan Kendra',
  phone: '1800-180-1551',
  note: {
    en: 'Free agronomy helpline (6 AM – 10 PM)',
    hi: 'निःशुल्क कृषि हेल्पलाइन (सुबह 6 – रात 10)',
    mr: 'मोफत कृषी हेल्पलाइन (सकाळी 6 – रात्री 10)',
  },
};

const STAGE_TRANSLATIONS = {
  cotton: {
    germination: {
      hi: {
        name: 'अंकुरण एवं उगाव',
        timingNote: 'खेत में समान उगाव देखें और कुंडों में जलभराव न होने दें।',
      },
      mr: {
        name: 'उगवण व अंकुरण',
        timingNote: 'शेतात एकसमान उगवण तपासा आणि सऱ्यांमध्ये पाणी साचू देऊ नका.',
      },
    },
    vegetative: {
      hi: {
        name: 'वानस्पतिक वृद्धि एवं शाखा विस्तार',
        timingNote: 'निराई-गुड़ाई पूरी करें और वर्षा जल संरक्षण के लिए कुंड-मेड़ बनाएं।',
      },
      mr: {
        name: 'शाखीय वाढ व फांद्या फुटणे',
        timingNote: 'खुरपणी पूर्ण करा आणि पावसाचा ओलावा मुरवण्यासाठी सरी-वरंबे मोकळे करा.',
      },
    },
    squaring: {
      hi: {
        name: 'कली (स्क्वेयर) बनना',
        timingNote: 'कली बनते समय नमी के तनाव से बचाएं और गुलाबी सुंडी के फेरोमोन ट्रैप देखें।',
      },
      mr: {
        name: 'पात्या लागणे',
        timingNote: 'पात्या लागताना ओलाव्याचा ताण टाळा आणि गुलाबी बोंडअळीचे सापळे तपासा.',
      },
    },
    flowering: {
      hi: {
        name: 'फूल आना एवं टिंडे बनना',
        timingNote: 'टिंडे बनने के लिए जड़ क्षेत्र में संतुलित नमी रखें और तेज बारिश होने पर जल निकासी करें।',
      },
      mr: {
        name: 'फुलोरा व बोंडे धरणे',
        timingNote: 'बोंडे धरण्यासाठी मुळांजवळ समतोल ओलावा राखा व जोरदार पावसात निचरा करा.',
      },
    },
    boll_development: {
      hi: {
        name: 'टिंडों का विकास',
        timingNote: 'जड़ की नमी काफी कम होने पर ही हल्की सिंचाई दें; निचले टिंडों में सड़न देखें।',
      },
      mr: {
        name: 'बोंडांची वाढ',
        timingNote: 'मुळांजवळील ओलावा खूप कमी झाल्यासच हलके पाणी द्या; खालच्या बोंडांवरील सड पहा.',
      },
    },
    boll_opening_harvest: {
      hi: {
        name: 'टिंडे खिलना एवं चुनाई',
        timingNote: 'साफ टिंडे खिलने के लिए सिंचाई बंद करें और ओस सूखने पर सूखे कपास की चुनाई करें।',
      },
      mr: {
        name: 'बोंडे फुटणे व वेचणी',
        timingNote: 'बोंडे स्वच्छ फुटण्यासाठी पाणी बंद करा आणि दव उडाल्यावर कोरडा कापूस वेचा.',
      },
    },
  },
  soybean: {
    germination: {
      hi: {
        name: 'अंकुरण एवं पौध अवस्था',
        timingNote: 'कतारों में समान उगाव देखें और निचले हिस्सों से अतिरिक्त बारिश का पानी निकालें।',
      },
      mr: {
        name: 'उगवण व रोप अवस्था',
        timingNote: 'ओळींमध्ये एकसमान उगवण तपासा व सखल भागातून जादा पावसाचे पाणी काढा.',
      },
    },
    vegetative: {
      hi: {
        name: 'वानस्पतिक वृद्धि',
        timingNote: 'फसल घनी होने से पहले डोरा/कोड़नी पूरी करें और जल निकासी की नालियां खुली रखें।',
      },
      mr: {
        name: 'शाखीय वाढ',
        timingNote: 'पीक दाट होण्यापूर्वी कोळपणी पूर्ण करा आणि निचऱ्याच्या सऱ्या मोकळ्या ठेवा.',
      },
    },
    flowering: {
      hi: {
        name: 'फूल आना',
        timingNote: 'फूल आते समय नमी की कमी न होने दें; पक्षी बैठने के खूंटे लगाएं और पत्तियों की जांच करें।',
      },
      mr: {
        name: 'फुलोरा अवस्था',
        timingNote: 'फुलोऱ्यात पाण्याचा ताण पडू देऊ नका; पक्षी थांबे उभारा व पानांची पाहणी करा.',
      },
    },
    pod_development: {
      hi: {
        name: 'फली बनना एवं दाना भरना',
        timingNote: 'फली भरते समय जड़ क्षेत्र में मध्यम नमी रखें और जलभराव से बचाएं।',
      },
      mr: {
        name: 'शेंगा धरणे व दाणे पोसणे',
        timingNote: 'शेंगा भरताना मुळांजवळ मध्यम ओलावा राखा आणि पाणी साचू देऊ नका.',
      },
    },
    maturity_harvest: {
      hi: {
        name: 'फली पकना एवं कटाई',
        timingNote: '85–90% फलियां पीली-भूरी होने पर समय पर कटाई करें और गहाई से पहले बारिश अनुमान देखें।',
      },
      mr: {
        name: 'शेंगा पक्व होणे व काढणी',
        timingNote: '85–90% शेंगा पिवळसर-तपकिरी होताच काढणी करा व मळणीपूर्वी पावसाचा अंदाज पहा.',
      },
    },
  },
  wheat: {
    germination: {
      hi: {
        name: 'अंकुरण एवं उगाव',
        timingNote: 'क्यारियों में समान उगाव जांचें और खेत की मेड़ों को खरपतवार मुक्त रखें।',
      },
      mr: {
        name: 'उगवण व प्रारंभिक वाढ',
        timingNote: 'वाफ्यांमध्ये एकसमान उगवण तपासा आणि शेताचे बांध तणमुक्त ठेवा.',
      },
    },
    crown_root_initiation: {
      hi: {
        name: 'शिखर जड़ (सीआरआई) अवस्था',
        timingNote: 'मिट्टी सूखी होने पर लगभग 21 दिन की सीआरआई अवस्था सिंचाई के लिए सबसे महत्वपूर्ण है।',
      },
      mr: {
        name: 'मुकुटमुळे फुटणे (CRI)',
        timingNote: 'जमीन कोरडी असल्यास सुमारे 21 दिवसांची मुकुटमुळे फुटण्याची अवस्था पाण्यासाठी अत्यंत महत्त्वाची आहे.',
      },
    },
    tillering_jointing: {
      hi: {
        name: 'कल्ले निकलना एवं गांठ बनना',
        timingNote: 'जड़ की नमी कम होने पर ही हल्की सिंचाई दें; चौड़ी पत्ती के खरपतवार निकालें।',
      },
      mr: {
        name: 'फुटवे येणे व कांडे धरणे',
        timingNote: 'मुळांजवळील ओलावा कमी झाल्यावरच हलके पाणी द्या; रुंद पानांचे तण काढा.',
      },
    },
    booting_flowering: {
      hi: {
        name: 'बाली निकलना एवं फूल आना',
        timingNote: 'बाली निकलते समय नमी की कमी न होने दें; फसल गिरने से बचाने के लिए शांत हवा में ही सिंचाई करें।',
      },
      mr: {
        name: 'ओंब्या येणे व फुलोरा',
        timingNote: 'ओंब्या येताना पाण्याचा ताण टाळा; पीक लोळू नये म्हणून वारा शांत असतानाच पाणी द्या.',
      },
    },
    milking_dough: {
      hi: {
        name: 'दुधिया एवं दाना भरने की अवस्था',
        timingNote: 'मिट्टी सूखी हो और हवा शांत हो तभी दुधिया अवस्था में अंतिम हल्की सिंचाई दें।',
      },
      mr: {
        name: 'दाणे दुधाळ व चीक भरण्याची अवस्था',
        timingNote: 'जमीन कोरडी व वारा शांत असल्यासच दाणे दुधाळ असताना शेवटचे हलके पाणी द्या.',
      },
    },
    maturity_harvest: {
      hi: {
        name: 'पकना एवं कटाई',
        timingNote: 'दाने सख्त होने के लिए कटाई से लगभग 15 दिन पहले सिंचाई बंद करें और सूखे दिनों में मड़ाई करें।',
      },
      mr: {
        name: 'पीक पक्व होणे व काढणी',
        timingNote: 'दाणे कडक होण्यासाठी काढणीपूर्वी सुमारे 15 दिवस पाणी बंद करा आणि कोरड्या हवामानात मळणी करा.',
      },
    },
  },
  maize: {
    germination: {
      hi: {
        name: 'अंकुरण एवं उगाव',
        timingNote: 'कुंडों से पानी की अच्छी निकासी रखें क्योंकि मक्का के छोटे पौधे जलभराव नहीं सह पाते।',
      },
      mr: {
        name: 'उगवण व रोप अवस्था',
        timingNote: 'सऱ्यांमधून पाण्याचा चांगला निचरा ठेवा कारण मक्याची कोवळी रोपे साचलेले पाणी सहन करत नाहीत.',
      },
    },
    knee_high: {
      hi: {
        name: 'घुटने तक की वृद्धि अवस्था',
        timingNote: 'निराई पूरी करें और पौधों को सहारा व जल निकासी के लिए हल्की मिट्टी चढ़ाएं।',
      },
      mr: {
        name: 'गुडघ्याएवढी वाढ अवस्था',
        timingNote: 'तण काढून रोपांच्या बुंध्याशी निचरा व आधारासाठी हलकी माती लावा.',
      },
    },
    tasseling_silking: {
      hi: {
        name: 'मंजर (टैसल) एवं रेशे (सिल्क) निकलना',
        timingNote: 'मंजर और रेशे निकलना पानी के लिए अत्यंत संवेदनशील अवस्था है; सुबह परागण के समय छिड़काव न करें।',
      },
      mr: {
        name: 'तुरा व कणीस केस येण्याची अवस्था',
        timingNote: 'तुरा व कणीस केस येताना पाण्याची सर्वाधिक गरज असते; सकाळी परागीभवनाच्या वेळेत फवारणी टाळा.',
      },
    },
    cob_grain_filling: {
      hi: {
        name: 'भुट्टा बनना एवं दाना भरना',
        timingNote: 'अच्छे दाने भरने के लिए जड़ों में संतुलित नमी बनाए रखें, खेत में पानी न भरें।',
      },
      mr: {
        name: 'कणीस भरणे व दाणे पोसणे',
        timingNote: 'दाणे टपोरे भरण्यासाठी मुळांजवळ समतोल ओलावा राखा, पण सऱ्यांत पाणी साचू देऊ नका.',
      },
    },
    maturity_harvest: {
      hi: {
        name: 'पकना एवं कटाई',
        timingNote: 'भुट्टे के छिलके सूखने पर सिंचाई रोक दें और साफ मौसम में भुट्टे तोड़कर सुखाएं।',
      },
      mr: {
        name: 'कणीस पक्व होणे व काढणी',
        timingNote: 'कणसाची पाने वाळताच पाणी बंद करा आणि स्वच्छ हवामानात कणसे काढून वाळवा.',
      },
    },
  },
  bajra: {
    germination: {
      hi: {
        name: 'अंकुरण एवं उगाव',
        timingNote: 'हल्की नमी होने पर 10–12 दिन में घने पौधों की छंटाई करें और पपड़ी तोड़ें।',
      },
      mr: {
        name: 'उगवण व रोप अवस्था',
        timingNote: 'जमिनीत हलका ओलावा असताना 10–12 दिवसांत दाट रोपांची विरळणी करा व वरचा थर मोकळा करा.',
      },
    },
    vegetative_tillering: {
      hi: {
        name: 'कल्ले फूटना एवं वानस्पतिक वृद्धि',
        timingNote: 'वर्षा नमी बचाने के लिए 25 दिन से पहले गुड़ाई पूरी करें; बाजरा हल्का सूखा सहन कर लेता है।',
      },
      mr: {
        name: 'फुटवे येणे व शाखीय वाढ',
        timingNote: 'पावसाचा ओलावा टिकवण्यासाठी 25 दिवसांच्या आत कोळपणी करा; बाजरी हलका ताण सहन करते.',
      },
    },
    booting_flowering: {
      hi: {
        name: 'सिरा निकलना एवं फूल आना',
        timingNote: 'फूल आते समय लंबा सूखा पड़े और बारिश न हो तभी एक जीवनरक्षक सिंचाई दें।',
      },
      mr: {
        name: 'कणीस बाहेर पडणे व फुलोरा',
        timingNote: 'फुलोऱ्यात मोठा पावसाचा खंड पडल्यास आणि पावसाची शक्यता नसल्यासच एक संरक्षित पाणी द्या.',
      },
    },
    grain_filling: {
      hi: {
        name: 'दुधिया एवं दाना भरना',
        timingNote: 'पकती बालियों की पक्षियों से रक्षा करें और देर की भारी बारिश का पानी तुरंत निकालें।',
      },
      mr: {
        name: 'दाणे भरणे',
        timingNote: 'दाणे भरणाऱ्या कणसांचे पक्ष्यांपासून रक्षण करा आणि परतीच्या जोरदार पावसाचा निचरा करा.',
      },
    },
    maturity_harvest: {
      hi: {
        name: 'पकना एवं कटाई',
        timingNote: 'सख्त बालियों की कटाई करें और मड़ाई से पहले 3 दिन का सूखा मौसम देखें।',
      },
      mr: {
        name: 'पीक पक्व होणे व काढणी',
        timingNote: 'दाणे टणक झाल्यावर कणसे कापा आणि मळणीपूर्वी 3 दिवसांचा कोरडा हवामान अंदाज तपासा.',
      },
    },
  },
  onion: {
    establishment: {
      hi: {
        name: 'रोपाई स्थापना एवं शुरुआती पत्तियां',
        timingNote: 'उथली जड़ों की अच्छी पकड़ के लिए ऊपरी मिट्टी में हल्की नमी रखें, जलभराव न होने दें।',
      },
      mr: {
        name: 'रोप लागवड व स्थिरावणे',
        timingNote: 'उथळ मुळे चांगली रुजण्यासाठी वरच्या थरात हलका ओलावा राखा; पाणी साचू देऊ नका.',
      },
    },
    vegetative: {
      hi: {
        name: 'पत्तियों की सक्रिय वृद्धि',
        timingNote: 'पत्तियों की बढ़वार के लिए नियमित हल्की नमी रखें, उथली निराई करें और थ्रिप्स या बैंगनी धब्बा देखें।',
      },
      mr: {
        name: 'पातीची सक्रिय वाढ',
        timingNote: 'पातीच्या वाढीसाठी नियमित हलका ओलावा राखा, हलकी खुरपणी करा आणि फुलकिडे व करपा तपासा.',
      },
    },
    bulb_initiation: {
      hi: {
        name: 'कंद बनना प्रारंभ',
        timingNote: 'नियमित हल्की सिंचाई बनाए रखें; अचानक सूखे के बाद तेज सिंचाई करने से कंद फट सकते हैं।',
      },
      mr: {
        name: 'कांदा पोसण्यास सुरुवात',
        timingNote: 'नियमित व हलके पाणी द्या; अचानक कोरड्या स्थितीनंतर भरपूर पाणी दिल्यास कांदा दुभंगू शकतो.',
      },
    },
    bulb_development: {
      hi: {
        name: 'कंद का विकास',
        timingNote: 'कंद बढ़ने पर सिंचाई अंतराल थोड़ा बढ़ाएं और बेमौसम बारिश का पानी तुरंत निकालें।',
      },
      mr: {
        name: 'कांदा मोठा होण्याची अवस्था',
        timingNote: 'कांदा मोठा होत असताना पाण्याच्या पाळ्यांतील अंतर वाढवा आणि अवकाळी पावसाचा निचरा करा.',
      },
    },
    neck_fall_harvest: {
      hi: {
        name: 'गर्दन झुकना, सुखाई एवं खुदाई',
        timingNote: 'लगभग 50% गर्दन झुकने पर खुदाई से 12–15 दिन पहले पानी बंद करें और कंदों को बारिश से बचाकर सुखाएं।',
      },
      mr: {
        name: 'माना पडणे, सुकवणी व काढणी',
        timingNote: 'सुमारे 50% माना पडल्यानंतर काढणीपूर्वी 12–15 दिवस पाणी बंद करा व कांदा पावसापासून वाचवून सुकवा.',
      },
    },
  },
  jowar: {
    germination: {
      hi: {
        name: 'अंकुरण एवं पौध अवस्था',
        timingNote: 'मुख्य तने में शूट फ्लाई (सूखी गोभ) के लक्षण देखें और कतारों में जल निकासी रखें।',
      },
      mr: {
        name: 'उगवण व रोप अवस्था',
        timingNote: 'खोडमाशीमुळे पोंगा सुकतो का ते तपासा आणि रोपांच्या ओळींतून पाण्याचा निचरा ठेवा.',
      },
    },
    vegetative: {
      hi: {
        name: 'वानस्पतिक वृद्धि एवं नमी संरक्षण',
        timingNote: 'मिट्टी की दरारें बंद कर नमी बचाने के लिए समय पर कोड़नी/गुड़ाई करें।',
      },
      mr: {
        name: 'शाखीय वाढ व ओलावा संवर्धन',
        timingNote: 'जमिनीतील भेगा बुजवून ओलावा टिकवण्यासाठी वेळेत कोळपणी करा.',
      },
    },
    booting_flowering: {
      hi: {
        name: 'भुट्टा बनना एवं फूल आना',
        timingNote: 'जड़ मिट्टी सूखी हो और बारिश न हो तो भुट्टा निकलते व फूल आते समय जीवनरक्षक सिंचाई दें।',
      },
      mr: {
        name: 'कणीस पोटरीत येणे व फुलोरा',
        timingNote: 'मुळांजवळ जमीन कोरडी असून पाऊस नसेल तर कणीस पोटरीत येताना व फुलोऱ्यात पाणी द्या.',
      },
    },
    grain_filling: {
      hi: {
        name: 'दुधिया एवं दाना भरना',
        timingNote: 'दुधिया बालियों की पक्षियों से रक्षा करें और शुरुआत में तेज सूखा हो तभी हल्की सिंचाई दें।',
      },
      mr: {
        name: 'दाणे भरणे व हुरडा अवस्था',
        timingNote: 'दाणे दुधाळ असताना पक्ष्यांपासून संरक्षण करा आणि सुरुवातीला तीव्र ताण असल्यासच हलके पाणी द्या.',
      },
    },
    maturity_harvest: {
      hi: {
        name: 'पकना एवं कटाई',
        timingNote: 'दाने काले पड़ने से बचाने के लिए बारिश से पहले सख्त बालियों की कटाई करें और साफ तिरपाल पर मड़ाई करें।',
      },
      mr: {
        name: 'कणसे पक्व होणे व काढणी',
        timingNote: 'दाण्यांवर काळी बुरशी येऊ नये म्हणून पावसापूर्वी टणक कणसांची काढणी करा व ताडपत्रीवर मळणी करा.',
      },
    },
  },
  gram: {
    germination: {
      hi: {
        name: 'अंकुरण एवं उगाव',
        timingNote: 'नई बोई गई चना फसल में पानी न भरने दें; अधिक पानी से उकठा और जड़ गलन बढ़ता है।',
      },
      mr: {
        name: 'उगवण व प्रारंभिक अवस्था',
        timingNote: 'नवीन पेरलेल्या हरभऱ्यात पाणी साचू देऊ नका; जादा पाण्यामुळे मर व मूळकुजवा रोग वाढतो.',
      },
    },
    vegetative_branching: {
      hi: {
        name: 'शाखा विस्तार एवं वानस्पतिक वृद्धि',
        timingNote: 'मध्यम नमी होने पर सिंचाई टालें; अच्छी बढ़वार हो तो 30–35 दिन पर ऊपरी कोपल तोड़ें (खुटवाई)।',
      },
      mr: {
        name: 'फांद्या फुटणे व शाखीय वाढ',
        timingNote: 'जमिनीत मध्यम ओलावा असल्यास पाणी देणे टाळा; जोमदार वाढ असल्यास 30–35 दिवसांनी शेंडे खुडून घ्या.',
      },
    },
    pre_flowering_flowering: {
      hi: {
        name: 'फूल पूर्व एवं फूल अवस्था',
        timingNote: 'जड़ मिट्टी सूखी होने पर ही फूल से पहले एक हल्की सिंचाई दें; खेत में पानी न भरें और फली छेदक देखें।',
      },
      mr: {
        name: 'कळी व फुलोरा अवस्था',
        timingNote: 'मुळांजवळ जमीन कोरडी असल्यासच फुलोऱ्यापूर्वी एक हलके पाणी द्या; पाणी साचू देऊ नका व घाटेअळी पहा.',
      },
    },
    pod_development: {
      hi: {
        name: 'घेंटे (फली) बनना एवं दाना भरना',
        timingNote: 'फली भरते समय जड़ क्षेत्र सूखने और बारिश न होने पर ही एक हल्की सिंचाई दें।',
      },
      mr: {
        name: 'घाटे भरणे व दाणे पोसणे',
        timingNote: 'घाटे भरताना मुळांजवळ जमीन कोरडी असून पावसाचा अंदाज नसल्यासच हलके पाणी द्या.',
      },
    },
    maturity_harvest: {
      hi: {
        name: 'पकना एवं कटाई',
        timingNote: 'फलियां एक साथ सूखने के लिए सिंचाई बंद करें और सूखे मौसम में कटाई व मड़ाई करें।',
      },
      mr: {
        name: 'घाटे पक्व होणे व काढणी',
        timingNote: 'घाटे एकसमान वाळण्यासाठी पाणी बंद करा आणि कोरड्या हवामानात काढणी व मळणी करा.',
      },
    },
  },
};

const ADVISORY_REWRITE_SCHEMA = {
  type: 'object',
  properties: {
    headline: {
      type: 'string',
      description:
        'Short, warm, farmer-friendly headline (max 14 words) reflecting the exact deterministic decisions.',
    },
    spokenSummary: {
      type: 'string',
      description:
        '2 to 4 short spoken-style sentences suitable for read-aloud TTS in the target language, citing only supplied numbers and decisions.',
    },
    actionTexts: {
      type: 'array',
      description:
        'Rewritten title and detail for each action id provided, preserving exact ids and meaning.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          detail: { type: 'string' },
        },
        required: ['id', 'title', 'detail'],
      },
    },
    reasons: {
      type: 'array',
      description:
        'Plain-language reasons preserving exact observed weather/soil numbers and lag disclosure.',
      items: { type: 'string' },
    },
  },
  required: ['headline', 'spokenSummary', 'actionTexts', 'reasons'],
};

function createBadRequestError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function hasFiniteNumber(val) {
  return typeof val === 'number' && Number.isFinite(val);
}

function roundValue(val, decimals = 2) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  const factor = 10 ** decimals;
  const rounded = Math.round(num * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

function cleanSpokenText(text, maxLength = 700) {
  return String(text || '')
    .replace(/[*_`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function parseCalendarDateUtc(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const dt = new Date(utcMs);

  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }

  return { isoDate: trimmed, utcMs };
}

function getTodayISTUtcMs() {
  const todayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const parsed = parseCalendarDateUtc(todayStr);
  return parsed ? parsed.utcMs : Date.now();
}

export function computeDaysAfterSowing(sowingDate) {
  const parsed = parseCalendarDateUtc(sowingDate);
  if (!parsed) {
    throw createBadRequestError(
      'Invalid sowingDate. Expected a valid YYYY-MM-DD calendar date.'
    );
  }
  const todayUtcMs = getTodayISTUtcMs();
  const diffDays = Math.floor((todayUtcMs - parsed.utcMs) / MS_PER_DAY);
  return Math.max(0, diffDays);
}

async function loadCropRule(crop) {
  if (!VALID_CROPS.includes(crop)) {
    throw createBadRequestError(
      `Invalid crop "${crop}". Supported crops: ${VALID_CROPS.join(', ')}.`
    );
  }
  const rulePath = join(RULES_DIR, `${crop}.json`);
  const raw = await readFile(rulePath, 'utf8');
  return JSON.parse(raw);
}

function matchCropStage(stages, daysAfterSowing) {
  const exact = stages.find(
    (s) => daysAfterSowing >= s.startDay && daysAfterSowing <= s.endDay
  );
  if (exact) return exact;
  if (daysAfterSowing < (stages[0]?.startDay ?? 0)) {
    return stages[0];
  }
  return stages[stages.length - 1];
}

function getStageText(crop, stage, language) {
  if (language === 'en') {
    return {
      name: stage.name,
      timingNote: stage.timingNote,
    };
  }
  const translated = STAGE_TRANSLATIONS[crop]?.[stage.id]?.[language];
  return {
    name: translated?.name || stage.name,
    timingNote: translated?.timingNote || stage.timingNote,
  };
}

function evaluateDeterministicRules({
  crop,
  rule,
  stage,
  daysAfterSowing,
  weather,
  soil,
  language,
}) {
  const t = rule.thresholds;
  const days = Array.isArray(weather.days) ? weather.days : [];
  const next72hDays = days.slice(0, 3);
  const day1 = days[0] || {};

  const next48hRainMm = roundValue(weather.summary?.next48hRainMm ?? 0, 1);
  const maxRainProb48h = Math.round(
    Number(weather.summary?.maxRainProb48h ?? 0)
  );
  const maxWind48h = roundValue(weather.summary?.maxWind48h ?? 0, 1);

  const next72hRainMm = roundValue(
    next72hDays.reduce((sum, d) => sum + (Number(d.rainMm) || 0), 0),
    1
  );

  let peakRainDay = null;
  let maxDailyRain72h = 0;
  for (const d of next72hDays) {
    const rain = roundValue(d?.rainMm ?? 0, 1);
    if (peakRainDay === null || rain > maxDailyRain72h) {
      maxDailyRain72h = rain;
      peakRainDay = d;
    }
  }
  const peakRainDate =
    typeof peakRainDay?.date === 'string' ? peakRainDay.date : '';

  const day1Wind = roundValue(
    hasFiniteNumber(day1.windMaxKmh) ? day1.windMaxKmh : maxWind48h,
    1
  );
  const day1RainProb = Math.round(
    hasFiniteNumber(day1.rainProbPct) ? day1.rainProbPct : maxRainProb48h
  );
  const day1RainMm = roundValue(
    hasFiniteNumber(day1.rainMm) ? day1.rainMm : 0,
    1
  );
  const day1Humidity = hasFiniteNumber(day1.humidityMeanPct)
    ? Math.round(day1.humidityMeanPct)
    : null;

  const latestTop = roundValue(soil.latestTop ?? 0.4, 3);
  const latestRoot = roundValue(soil.latestRoot ?? 0.4, 3);
  const soilCategory =
    soil.category === 'dry' || soil.category === 'wet'
      ? soil.category
      : 'moderate';
  const soilTrend =
    soil.trend === 'drying' || soil.trend === 'wetting'
      ? soil.trend
      : 'stable';
  const lagDays = Math.max(0, Math.round(Number(soil.lagDays ?? 0)));

  const isShallowOrEarly =
    crop === 'onion' ||
    EARLY_SHALLOW_STAGE_IDS.has(stage.id) ||
    daysAfterSowing <= 15;
  const effectiveWetness = roundValue(
    isShallowOrEarly
      ? 0.65 * latestTop + 0.35 * latestRoot
      : 0.65 * latestRoot + 0.35 * latestTop,
    3
  );

  // 1. Heavy rain alert across next 72h
  let heavyRainAlert = 'none';
  if (maxDailyRain72h >= t.heavyRainAlertMm) {
    heavyRainAlert = 'alert';
  } else if (
    maxDailyRain72h >= t.heavyRainWatchMm ||
    weather.summary?.heavyRainRisk === true
  ) {
    heavyRainAlert = 'watch';
  }

  // 2. Irrigation decision
  let irrigation = 'monitor';
  let irrigationCode = 'soil_adequate';
  const isHarvestStage = HARVEST_STAGE_IDS.has(stage.id);
  const rainExpected48h =
    next48hRainMm >= t.rainSkipMm48h || maxRainProb48h >= t.rainSkipProbPct;
  const soilIsWet =
    soilCategory === 'wet' || effectiveWetness >= t.wetSoilThreshold;
  const soilIsDry =
    soilCategory === 'dry' || effectiveWetness < t.drySoilThreshold;

  if (heavyRainAlert === 'alert' || rainExpected48h) {
    irrigation = 'hold';
    irrigationCode = 'rain_forecast';
  } else if (soilIsWet) {
    irrigation = 'hold';
    irrigationCode = 'soil_wet';
  } else if (isHarvestStage) {
    irrigation = 'hold';
    irrigationCode = 'harvest_drydown';
  } else if (soilIsDry) {
    if (stage.irrigationSensitivity === 'high') {
      irrigation = 'irrigate';
      irrigationCode = 'dry_sensitive_stage';
    } else if (stage.irrigationSensitivity === 'medium') {
      if (effectiveWetness < t.drySoilThreshold || soilTrend === 'drying') {
        irrigation = 'irrigate';
        irrigationCode = 'dry_moderate_stage';
      } else {
        irrigation = 'monitor';
        irrigationCode = 'dry_watch';
      }
    } else {
      irrigation = 'monitor';
      irrigationCode = 'dry_hardy_stage';
    }
  } else if (
    stage.irrigationSensitivity === 'high' &&
    soilTrend === 'drying' &&
    effectiveWetness < t.drySoilThreshold + 0.08
  ) {
    irrigation = 'monitor';
    irrigationCode = 'moderate_drying_sensitive';
  }

  // 3. Spray window decision
  const sprayFlags = {
    windyDay1: day1Wind > t.sprayMaxWindKmh,
    windy48h: maxWind48h > t.sprayMaxWindKmh,
    windy48hSevere: maxWind48h > t.sprayMaxWindKmh + 4,
    nearWindLimit: day1Wind >= t.sprayMaxWindKmh * 0.8,
    rainRiskDay1: day1RainProb >= t.sprayMaxRainProbPct || day1RainMm >= 2,
    rainRisk48h: maxRainProb48h >= t.sprayMaxRainProbPct,
    rainRisk48hSevere: maxRainProb48h >= t.sprayMaxRainProbPct + 15,
    nearRainLimit: day1RainProb >= t.sprayMaxRainProbPct * 0.7,
    highHumidity: day1Humidity !== null && day1Humidity >= 85,
    lowHumidity: day1Humidity !== null && day1Humidity <= 30,
  };

  let sprayWindow = 'safe';
  if (
    heavyRainAlert === 'alert' ||
    sprayFlags.windyDay1 ||
    sprayFlags.windy48hSevere ||
    sprayFlags.rainRiskDay1 ||
    sprayFlags.rainRisk48hSevere
  ) {
    sprayWindow = 'avoid';
  } else if (
    heavyRainAlert === 'watch' ||
    sprayFlags.windy48h ||
    sprayFlags.nearWindLimit ||
    sprayFlags.rainRisk48h ||
    sprayFlags.nearRainLimit ||
    sprayFlags.highHumidity ||
    sprayFlags.lowHumidity
  ) {
    sprayWindow = 'caution';
  }

  // 4. Localized stage timing note combining DAS + upcoming rain
  const stageText = getStageText(crop, stage, language);
  const timingNote = buildTimingNote({
    language,
    stageName: stageText.name,
    baseTimingNote: stageText.timingNote,
    daysAfterSowing,
    isHarvestStage,
    isEarlyStage: EARLY_SHALLOW_STAGE_IDS.has(stage.id),
    heavyRainAlert,
    next48hRainMm,
    next72hRainMm,
    soilIsWet,
  });

  // 5. Combined uncertainty (weather confidence + soil lag)
  const weatherConf =
    weather.confidence === 'high' || weather.confidence === 'low'
      ? weather.confidence
      : 'medium';
  let combinedConfidence = weatherConf;
  if (lagDays >= 7 || weatherConf === 'low') {
    combinedConfidence = 'low';
  } else if (lagDays >= 4 && weatherConf === 'high') {
    combinedConfidence = 'medium';
  }

  return {
    stageText,
    weatherRangeLabel:
      weather.dataDateRange?.start && weather.dataDateRange?.end
        ? `${weather.dataDateRange.start} to ${weather.dataDateRange.end}`
        : new Date().toISOString().slice(0, 10),
    decisions: {
      irrigation,
      sprayWindow,
      timingNote,
      heavyRainAlert,
    },
    irrigationCode,
    sprayFlags,
    metrics: {
      daysAfterSowing,
      next48hRainMm,
      maxRainProb48h,
      maxWind48h,
      next72hRainMm,
      maxDailyRain72h,
      peakRainDate,
      day1Wind,
      day1RainProb,
      day1RainMm,
      day1Humidity,
      latestTop,
      latestRoot,
      effectiveWetness,
      soilCategory,
      soilTrend,
      lagDays,
      isShallowOrEarly,
      isHarvestStage,
    },
    combinedConfidence,
  };
}

function buildTimingNote({
  language,
  stageName,
  baseTimingNote,
  daysAfterSowing,
  isHarvestStage,
  isEarlyStage,
  heavyRainAlert,
  next48hRainMm,
  next72hRainMm,
  soilIsWet,
}) {
  if (language === 'hi') {
    let rainSuffix = `अगले 48 घंटों में लगभग ${next48hRainMm} मिमी वर्षा का अनुमान है।`;
    if (isHarvestStage && next72hRainMm >= 5) {
      rainSuffix = `अगले 72 घंटों में ${next72hRainMm} मिमी बारिश की संभावना को देखते हुए कटाई और सुखाने की सुरक्षित योजना बनाएं।`;
    } else if (
      (isEarlyStage || soilIsWet) &&
      (heavyRainAlert !== 'none' || next48hRainMm >= 10)
    ) {
      rainSuffix = `आने वाली ${next48hRainMm} मिमी संभावित बारिश से पहले खेत में जल निकासी नालियां साफ रखें।`;
    }
    return `बुवाई के ${daysAfterSowing} दिन बाद (${stageName}): ${baseTimingNote} ${rainSuffix}`;
  }

  if (language === 'mr') {
    let rainSuffix = `पुढील 48 तासांत सुमारे ${next48hRainMm} मिमी पावसाचा अंदाज आहे.`;
    if (isHarvestStage && next72hRainMm >= 5) {
      rainSuffix = `पुढील 72 तासांत ${next72hRainMm} मिमी पावसाची शक्यता लक्षात घेता काढणी व वाळवणीचे सुरक्षित नियोजन करा.`;
    } else if (
      (isEarlyStage || soilIsWet) &&
      (heavyRainAlert !== 'none' || next48hRainMm >= 10)
    ) {
      rainSuffix = `पुढील 48 तासांतील ${next48hRainMm} मिमी संभाव्य पावसापूर्वी शेतातील निचऱ्याच्या सऱ्या मोकळ्या ठेवा.`;
    }
    return `पेरणीपासून ${daysAfterSowing} दिवस (${stageName}): ${baseTimingNote} ${rainSuffix}`;
  }

  let rainSuffix = `Forecast rainfall over the next 48 hours is ${next48hRainMm} mm.`;
  if (isHarvestStage && next72hRainMm >= 5) {
    rainSuffix = `With ${next72hRainMm} mm rain forecast over the next 72 hours, plan harvesting and drying carefully to protect produce.`;
  } else if (
    (isEarlyStage || soilIsWet) &&
    (heavyRainAlert !== 'none' || next48hRainMm >= 10)
  ) {
    rainSuffix = `Keep drainage furrows clear ahead of ${next48hRainMm} mm expected rain in the next 48 hours.`;
  }
  return `Day ${daysAfterSowing} after sowing (${stageName}): ${baseTimingNote} ${rainSuffix}`;
}

function buildDeterministicContent({
  crop,
  rule,
  stage,
  evalResult,
  soil,
  language,
  districtName,
}) {
  const cropName = CROP_LABELS[crop][language];
  const { decisions, irrigationCode, sprayFlags, metrics, stageText } =
    evalResult;
  const t = rule.thresholds;
  const soilDateEnd = soil.dataDateRange?.end || 'latest available date';
  const placeText = districtName ? ` (${districtName})` : '';

  const irrigationAction = buildIrrigationAction({
    language,
    cropName,
    stageName: stageText.name,
    sensitivity: stage.irrigationSensitivity,
    irrigation: decisions.irrigation,
    irrigationCode,
    metrics,
  });

  const sprayAction = buildSprayAction({
    language,
    sprayWindow: decisions.sprayWindow,
    sprayFlags,
    metrics,
    thresholds: t,
  });

  const stageAction = {
    id: 'act_stage',
    category: 'crop_stage',
    title:
      language === 'hi'
        ? `फसल अवस्था: ${stageText.name} (दिन ${metrics.daysAfterSowing})`
        : language === 'mr'
          ? `पीक अवस्था: ${stageText.name} (दिवस ${metrics.daysAfterSowing})`
          : `Crop stage: ${stageText.name} (Day ${metrics.daysAfterSowing})`,
    detail: decisions.timingNote,
    urgency:
      (metrics.isHarvestStage && metrics.next72hRainMm >= 10) ||
      (EARLY_SHALLOW_STAGE_IDS.has(stage.id) &&
        (decisions.heavyRainAlert !== 'none' || metrics.soilCategory === 'dry'))
        ? 'high'
        : 'medium',
  };

  const actions = [irrigationAction, sprayAction, stageAction];

  if (decisions.heavyRainAlert !== 'none') {
    actions.push(
      buildRainAlertAction({
        language,
        heavyRainAlert: decisions.heavyRainAlert,
        metrics,
      })
    );
  }

  const weatherDateRange =
    evalResult.weatherRangeLabel || new Date().toISOString().slice(0, 10);
  const soilDateStr = soil.dataDateRange?.end || soilDateEnd;
  const cropRuleLabel = `KisanMitra Crop Rules (${crop}.json)`;
  const ruleVer = `v${rule.version || '1.0.0'}`;
  const catLabel = SOIL_CATEGORY_LABELS[metrics.soilCategory][language];

  const evidenceById = {
    act_irrigation: [
      {
        label:
          language === 'hi'
            ? 'मिट्टी नमी श्रेणी (सतह / जड़)'
            : language === 'mr'
              ? 'माती ओलावा श्रेणी (वरचा / मुळे)'
              : 'Soil category (surface / root)',
        value: `${catLabel} (${metrics.latestTop} / ${metrics.latestRoot})`,
        source: 'NASA POWER API (GEOS-IT)',
        date: soilDateStr,
      },
      {
        label:
          language === 'hi'
            ? '48 घंटे संभावित बारिश'
            : language === 'mr'
              ? 'पुढील 48 तास संभाव्य पाऊस'
              : '48h rain forecast',
        value: `${metrics.next48hRainMm} mm (${metrics.maxRainProb48h}%)`,
        source: 'Open-Meteo',
        date: weatherDateRange,
      },
      {
        label:
          language === 'hi'
            ? 'फसल अवस्था व दिन'
            : language === 'mr'
              ? 'पीक अवस्था व दिवस'
              : 'Crop stage day',
        value: `Day ${metrics.daysAfterSowing} (${stageText.name})`,
        source: cropRuleLabel,
        date: ruleVer,
      },
    ],
    act_spray: [
      {
        label:
          language === 'hi'
            ? 'दिन 1 / 48 घंटे हवा'
            : language === 'mr'
              ? 'दिवस 1 / 48 तास वारा'
              : 'Day 1 / 48h max wind',
        value: `${metrics.day1Wind} / ${metrics.maxWind48h} km/h`,
        source: 'Open-Meteo',
        date: weatherDateRange,
      },
      {
        label:
          language === 'hi'
            ? 'वर्षा संभावना'
            : language === 'mr'
              ? 'पावसाची शक्यता'
              : 'Rain probability',
        value: `${metrics.day1RainProb}% (48h max ${metrics.maxRainProb48h}%)`,
        source: 'Open-Meteo',
        date: weatherDateRange,
      },
    ],
    act_stage: [
      {
        label:
          language === 'hi'
            ? 'बुवाई के बाद दिन'
            : language === 'mr'
              ? 'पेरणीपासून दिवस'
              : 'Days after sowing',
        value: `Day ${metrics.daysAfterSowing} (${stageText.name})`,
        source: cropRuleLabel,
        date: ruleVer,
      },
      {
        label:
          language === 'hi'
            ? '72 घंटे बारिश कुल'
            : language === 'mr'
              ? 'पुढील 72 तास एकूण पाऊस'
              : '72h rain total',
        value: `${metrics.next72hRainMm} mm`,
        source: 'Open-Meteo',
        date: weatherDateRange,
      },
    ],
    act_rain: [
      {
        label:
          language === 'hi'
            ? '72 घंटे में सर्वाधिक दैनिक बारिश'
            : language === 'mr'
              ? '72 तासांतील कमाल दैनिक पाऊस'
              : 'Peak daily rain (72h)',
        value: `${metrics.maxDailyRain72h} mm`,
        source: 'Open-Meteo',
        date: metrics.peakRainDate || weatherDateRange,
      },
      {
        label:
          language === 'hi'
            ? 'वर्तमान मिट्टी स्थिति'
            : language === 'mr'
              ? 'सध्याची माती स्थिती'
              : 'Current soil status',
        value: `${catLabel} (${metrics.latestTop})`,
        source: 'NASA POWER API (GEOS-IT)',
        date: soilDateStr,
      },
    ],
  };

  for (const act of actions) {
    act.evidence = evidenceById[act.id] || [];
  }

  const reasons = buildDeterministicReasons({
    language,
    cropName,
    stageName: stageText.name,
    sensitivity: stage.irrigationSensitivity,
    thresholds: t,
    metrics,
    soilDateEnd,
  });

  const { headline, spokenSummary } = buildDeterministicSummary({
    language,
    cropName,
    placeText,
    stageName: stageText.name,
    decisions,
    metrics,
  });

  return { headline, spokenSummary, actions, reasons };
}

function buildIrrigationAction({
  language,
  cropName,
  stageName,
  sensitivity,
  irrigation,
  irrigationCode,
  metrics,
}) {
  const { latestTop, latestRoot, next48hRainMm, maxRainProb48h, soilCategory } =
    metrics;
  const catLabel = SOIL_CATEGORY_LABELS[soilCategory][language];
  const sensLabel = SENSITIVITY_LABELS[sensitivity][language];

  if (language === 'hi') {
    if (irrigation === 'irrigate') {
      return {
        id: 'act_irrigation',
        category: 'irrigation',
        title: 'हल्की सिंचाई की तैयारी करें',
        detail: `${cropName} की ${stageName} अवस्था में पानी की संवेदनशीलता ${sensLabel} है। मिट्टी की नमी ${catLabel} (सतह ${latestTop}, जड़ क्षेत्र ${latestRoot}) है और अगले 48 घंटों में केवल ${next48hRainMm} मिमी वर्षा (${maxRainProb48h}% संभावना) अनुमानित है। पहले खेत की नमी हाथ से जांचकर हल्की सिंचाई दें।`,
        urgency: sensitivity === 'high' ? 'high' : 'medium',
      };
    }
    if (irrigation === 'hold') {
      const reasonText =
        irrigationCode === 'rain_forecast'
          ? `अगले 48 घंटों में ${next48hRainMm} मिमी बारिश (${maxRainProb48h}% संभावना) का अनुमान है।`
          : irrigationCode === 'soil_wet'
            ? `मिट्टी पहले से गीली है (सतह ${latestTop}, जड़ क्षेत्र ${latestRoot})। जलभराव से बचाव करें।`
            : `${stageName} अवस्था में एक समान पकने के लिए सिंचाई रोकना उपयुक्त है।`;
      return {
        id: 'act_irrigation',
        category: 'irrigation',
        title: 'अभी सिंचाई रोकें',
        detail: `${reasonText} जड़ क्षेत्र की नमी ${latestRoot} है; मेड़ और नालियों का निरीक्षण करें।`,
        urgency: irrigationCode === 'soil_wet' ? 'high' : 'medium',
      };
    }
    return {
      id: 'act_irrigation',
      category: 'irrigation',
      title: 'खेत की नमी की निगरानी करें',
      detail: `मिट्टी की नमी ${catLabel} (सतह ${latestTop}, जड़ क्षेत्र ${latestRoot}) है और अगले 48 घंटों में ${next48hRainMm} मिमी वर्षा (${maxRainProb48h}% संभावना) है। सिंचाई से पहले खेत में मिट्टी छूकर जांच करें।`,
      urgency: 'low',
    };
  }

  if (language === 'mr') {
    if (irrigation === 'irrigate') {
      return {
        id: 'act_irrigation',
        category: 'irrigation',
        title: 'हलके पाणी देण्याचे नियोजन करा',
        detail: `${cropName} पिकाच्या ${stageName} अवस्थेत पाण्याची गरज ${sensLabel} आहे. मातीतील ओलावा ${catLabel} (वरचा थर ${latestTop}, मुळांचा थर ${latestRoot}) असून पुढील 48 तासांत फक्त ${next48hRainMm} मिमी पाऊस (${maxRainProb48h}% शक्यता) आहे. प्रत्यक्ष शेतातील ओलावा पाहून हलके पाणी द्या.`,
        urgency: sensitivity === 'high' ? 'high' : 'medium',
      };
    }
    if (irrigation === 'hold') {
      const reasonText =
        irrigationCode === 'rain_forecast'
          ? `पुढील 48 तासांत ${next48hRainMm} मिमी पावसाचा (${maxRainProb48h}% शक्यता) अंदाज आहे.`
          : irrigationCode === 'soil_wet'
            ? `जमिनीत आधीच जास्त ओलावा आहे (वरचा थर ${latestTop}, मुळांचा थर ${latestRoot}). पाणी साचू देऊ नका.`
            : `${stageName} अवस्थेत पीक एकसमान पक्व होण्यासाठी पाणी बंद ठेवणे योग्य आहे.`;
      return {
        id: 'act_irrigation',
        category: 'irrigation',
        title: 'सध्या पाणी देणे थांबवा',
        detail: `${reasonText} मुळांजवळील ओलावा ${latestRoot} आहे; सऱ्या आणि निचऱ्याची तपासणी करा.`,
        urgency: irrigationCode === 'soil_wet' ? 'high' : 'medium',
      };
    }
    return {
      id: 'act_irrigation',
      category: 'irrigation',
      title: 'शेतातील ओलाव्यावर लक्ष ठेवा',
      detail: `मातीतील ओलावा ${catLabel} (वरचा थर ${latestTop}, मुळांचा थर ${latestRoot}) असून पुढील 48 तासांत ${next48hRainMm} मिमी पाऊस (${maxRainProb48h}% शक्यता) अपेक्षित आहे. पाणी देण्यापूर्वी हाताने माती तपासा.`,
      urgency: 'low',
    };
  }

  if (irrigation === 'irrigate') {
    return {
      id: 'act_irrigation',
      category: 'irrigation',
      title: 'Plan a light irrigation',
      detail: `${cropName} is in ${stageName} (${sensLabel} sensitivity). Soil wetness is ${catLabel} (surface ${latestTop}, root ${latestRoot}) with only ${next48hRainMm} mm rain (${maxRainProb48h}% chance) expected in 48h. Verify field moisture by hand before irrigating lightly.`,
      urgency: sensitivity === 'high' ? 'high' : 'medium',
    };
  }
  if (irrigation === 'hold') {
    const reasonText =
      irrigationCode === 'rain_forecast'
        ? `Rain of ${next48hRainMm} mm (${maxRainProb48h}% chance) is forecast over the next 48h.`
        : irrigationCode === 'soil_wet'
          ? `Soil is already wet (surface ${latestTop}, root ${latestRoot}); avoid waterlogging.`
          : `Withholding irrigation during ${stageName} supports clean ripening and harvest.`;
    return {
      id: 'act_irrigation',
      category: 'irrigation',
      title: 'Hold irrigation for now',
      detail: `${reasonText} Latest root-zone index is ${latestRoot}; keep drainage channels clear.`,
      urgency: irrigationCode === 'soil_wet' ? 'high' : 'medium',
    };
  }
  return {
    id: 'act_irrigation',
    category: 'irrigation',
    title: 'Monitor field soil moisture',
    detail: `Soil wetness is ${catLabel} (surface ${latestTop}, root ${latestRoot}) with ${next48hRainMm} mm rain (${maxRainProb48h}% chance) in 48h. Check topsoil moisture directly in the field before deciding.`,
    urgency: 'low',
  };
}

function buildSprayAction({
  language,
  sprayWindow,
  sprayFlags,
  metrics,
  thresholds,
}) {
  const { day1Wind, maxWind48h, day1RainProb, maxRainProb48h, day1Humidity } =
    metrics;
  const humTextEn = day1Humidity !== null ? `, humidity ${day1Humidity}%` : '';
  const humTextHi = day1Humidity !== null ? `, नमी ${day1Humidity}%` : '';
  const humTextMr = day1Humidity !== null ? `, आर्द्रता ${day1Humidity}%` : '';

  if (language === 'hi') {
    if (sprayWindow === 'avoid') {
      return {
        id: 'act_spray',
        category: 'spray',
        title: 'आज छिड़काव न करें',
        detail: `हवा की गति (दिन 1: ${day1Wind} किमी/घंटा, 48 घंटे अधिकतम: ${maxWind48h} किमी/घंटा) या वर्षा संभावना (दिन 1: ${day1RainProb}%, 48 घंटे अधिकतम: ${maxRainProb48h}%${humTextHi}) सुरक्षित सीमा (${thresholds.sprayMaxWindKmh} किमी/घंटा हवा, ${thresholds.sprayMaxRainProbPct}% वर्षा) से अधिक है। किसी भी छिड़काव से पहले कृषि अधिकारी से सलाह लें।`,
        urgency: 'high',
      };
    }
    if (sprayWindow === 'caution') {
      return {
        id: 'act_spray',
        category: 'spray',
        title: 'छिड़काव में सावधानी रखें',
        detail: `दिन 1 हवा ${day1Wind} किमी/घंटा (48 घंटे अधिकतम ${maxWind48h} किमी/घंटा), वर्षा संभावना ${day1RainProb}% (48 घंटे ${maxRainProb48h}%${humTextHi}) है। यदि कृषि अधिकारी ने आवश्यकता बताई हो, तो केवल शांत सुबह या शाम को ही छिड़काव करें।`,
        urgency: 'medium',
      };
    }
    return {
      id: 'act_spray',
      category: 'spray',
      title: 'मौसम छिड़काव के अनुकूल (शांत समय चुनें)',
      detail: `दिन 1 हवा ${day1Wind} किमी/घंटा, 48 घंटे वर्षा संभावना ${maxRainProb48h}%${humTextHi} सीमा के भीतर है। केवल विशेषज्ञ से पुष्टि के बाद सुबह या शाम शांत हवा में छिड़काव करें।`,
      urgency: 'low',
    };
  }

  if (language === 'mr') {
    if (sprayWindow === 'avoid') {
      return {
        id: 'act_spray',
        category: 'spray',
        title: 'आज फवारणी टाळा',
        detail: `वाऱ्याचा वेग (दिवस 1: ${day1Wind} किमी/तास, 48 तास कमाल: ${maxWind48h} किमी/तास) किंवा पावसाची शक्यता (दिवस 1: ${day1RainProb}%, 48 तास कमाल: ${maxRainProb48h}%${humTextMr}) मर्यादेबाहेर (${thresholds.sprayMaxWindKmh} किमी/तास वारा, ${thresholds.sprayMaxRainProbPct}% पाऊस) आहे. फवारणीपूर्वी कृषी अधिकाऱ्याचा सल्ला घ्या.`,
        urgency: 'high',
      };
    }
    if (sprayWindow === 'caution') {
      return {
        id: 'act_spray',
        category: 'spray',
        title: 'फवारणीसाठी सावधगिरी बाळगा',
        detail: `दिवस 1 वारा ${day1Wind} किमी/तास (48 तास कमाल ${maxWind48h} किमी/तास), पावसाची शक्यता ${day1RainProb}% (48 तास ${maxRainProb48h}%${humTextMr}) आहे. तज्ज्ञांच्या सल्ल्यानुसार गरज असल्यासच शांत सकाळी किंवा संध्याकाळी फवारणी करा.`,
        urgency: 'medium',
      };
    }
    return {
      id: 'act_spray',
      category: 'spray',
      title: 'हवामान फवारणीसाठी अनुकूल (शांत वेळ निवडा)',
      detail: `दिवस 1 वारा ${day1Wind} किमी/तास, 48 तास पावसाची शक्यता ${maxRainProb48h}%${humTextMr} मर्यादेत आहे. केवळ कृषी तज्ज्ञांच्या खात्रीनंतर सकाळी किंवा संध्याकाळी फवारणी करा.`,
      urgency: 'low',
    };
  }

  const cautionHints = [];
  if (sprayFlags.highHumidity) cautionHints.push('high humidity slows drying');
  if (sprayFlags.lowHumidity) cautionHints.push('low humidity increases evaporation');
  if (sprayFlags.windy48h || sprayFlags.nearWindLimit) {
    cautionHints.push('wind near limit');
  }
  if (sprayFlags.rainRisk48h || sprayFlags.nearRainLimit) {
    cautionHints.push('rain chance later in 48h');
  }

  if (sprayWindow === 'avoid') {
    return {
      id: 'act_spray',
      category: 'spray',
      title: 'Avoid spraying right now',
      detail: `Day 1 wind (${day1Wind} km/h, 48h max ${maxWind48h} km/h) or rain probability (Day 1: ${day1RainProb}%, 48h max ${maxRainProb48h}%${humTextEn}) exceeds safe spray limits (${thresholds.sprayMaxWindKmh} km/h wind, ${thresholds.sprayMaxRainProbPct}% rain chance). Confirm any spray plan with your local officer.`,
      urgency: 'high',
    };
  }
  if (sprayWindow === 'caution') {
    const hintStr =
      cautionHints.length > 0 ? ` Watch for ${cautionHints.join(', ')}.` : '';
    return {
      id: 'act_spray',
      category: 'spray',
      title: 'Spray only with caution',
      detail: `Day 1 wind is ${day1Wind} km/h (48h max ${maxWind48h} km/h) with ${day1RainProb}% Day 1 rain chance (48h max ${maxRainProb48h}%${humTextEn}).${hintStr} Spray only in calm early morning or evening hours if an officer confirms it is needed.`,
      urgency: 'medium',
    };
  }
  return {
    id: 'act_spray',
    category: 'spray',
    title: 'Weather suitable for spraying if needed',
    detail: `Day 1 wind is ${day1Wind} km/h and 48h max rain chance is ${maxRainProb48h}%${humTextEn}, within safe limits (${thresholds.sprayMaxWindKmh} km/h, ${thresholds.sprayMaxRainProbPct}%). Spray during calm morning or evening hours only after confirming need with an expert.`,
    urgency: 'low',
  };
}

function buildRainAlertAction({ language, heavyRainAlert, metrics }) {
  const { maxDailyRain72h, peakRainDate, next72hRainMm } = metrics;
  const dateSuffixEn = peakRainDate ? ` on ${peakRainDate}` : '';
  const dateSuffixHi = peakRainDate ? ` (${peakRainDate} को)` : '';
  const dateSuffixMr = peakRainDate ? ` (${peakRainDate} रोजी)` : '';

  if (language === 'hi') {
    return {
      id: 'act_rain',
      category: 'weather_alert',
      title:
        heavyRainAlert === 'alert'
          ? 'तेज बारिश की चेतावनी — जल निकासी तैयार रखें'
          : 'भारी बारिश निगरानी — नालियां साफ रखें',
      detail: `अगले 72 घंटों में एक दिन में अधिकतम ${maxDailyRain72h} मिमी${dateSuffixHi} (कुल ${next72hRainMm} मिमी) वर्षा का अनुमान है। खेत की मेड़ और नालियां खोलें तथा कटी हुई उपज को ढककर सुरक्षित रखें।`,
      urgency: heavyRainAlert === 'alert' ? 'high' : 'medium',
    };
  }

  if (language === 'mr') {
    return {
      id: 'act_rain',
      category: 'weather_alert',
      title:
        heavyRainAlert === 'alert'
          ? 'मुसळधार पावसाचा इशारा — निचरा सज्ज ठेवा'
          : 'पावसाची दक्षता — निचऱ्याचे मार्ग मोकळे ठेवा',
      detail: `पुढील 72 तासांत एका दिवसात कमाल ${maxDailyRain72h} मिमी${dateSuffixMr} (एकूण ${next72hRainMm} मिमी) पावसाचा अंदाज आहे. शेतातील निचऱ्याच्या सऱ्या मोकळ्या करा आणि काढलेला माल झाकून सुरक्षित ठेवा.`,
      urgency: heavyRainAlert === 'alert' ? 'high' : 'medium',
    };
  }

  return {
    id: 'act_rain',
    category: 'weather_alert',
    title:
      heavyRainAlert === 'alert'
        ? 'Heavy rain alert — prepare field drainage'
        : 'Rain watch — check field drainage',
    detail: `Peak daily rain over the next 72 hours is ${maxDailyRain72h} mm${dateSuffixEn} (${next72hRainMm} mm 72h total). Clear drainage channels, strengthen bunds, and cover harvested produce.`,
    urgency: heavyRainAlert === 'alert' ? 'high' : 'medium',
  };
}

function buildDeterministicReasons({
  language,
  cropName,
  stageName,
  sensitivity,
  thresholds,
  metrics,
  soilDateEnd,
}) {
  const {
    daysAfterSowing,
    latestTop,
    latestRoot,
    soilCategory,
    soilTrend,
    lagDays,
    next48hRainMm,
    maxRainProb48h,
    day1Wind,
    maxWind48h,
    day1Humidity,
    maxDailyRain72h,
    peakRainDate,
  } = metrics;

  const catLabel = SOIL_CATEGORY_LABELS[soilCategory][language];
  const trendLabel = SOIL_TREND_LABELS[soilTrend][language];
  const sensLabel = SENSITIVITY_LABELS[sensitivity][language];

  if (language === 'hi') {
    const humNote =
      day1Humidity !== null ? `, दिन 1 नमी ${day1Humidity}%` : '';
    const dateNote = peakRainDate ? ` (${peakRainDate})` : '';
    return [
      `${cropName} बुवाई के ${daysAfterSowing} दिन बाद ${stageName} अवस्था में है (सिंचाई संवेदनशीलता: ${sensLabel})।`,
      `NASA POWER मिट्टी नमी (${soilDateEnd}, ${lagDays} दिन की डेटा देरी): ऊपरी सतह ${latestTop}, जड़ क्षेत्र ${latestRoot} (${catLabel}, रुझान: ${trendLabel}); फसल सीमा ${thresholds.drySoilThreshold}–${thresholds.wetSoilThreshold} है।`,
      `अगले 48 घंटों में ${next48hRainMm} मिमी वर्षा और अधिकतम ${maxRainProb48h}% वर्षा संभावना है (फसल सिंचाई रोक सीमा: ${thresholds.rainSkipMm48h} मिमी / ${thresholds.rainSkipProbPct}%)।`,
      `छिड़काव मौसम: दिन 1 हवा ${day1Wind} किमी/घंटा, 48 घंटे अधिकतम ${maxWind48h} किमी/घंटा${humNote}, 48 घंटे वर्षा संभावना ${maxRainProb48h}% (सुरक्षित सीमा: ${thresholds.sprayMaxWindKmh} किमी/घंटा, ${thresholds.sprayMaxRainProbPct}%)।`,
      `अगले 72 घंटों में अधिकतम दैनिक बारिश ${maxDailyRain72h} मिमी${dateNote} है (निगरानी: ${thresholds.heavyRainWatchMm} मिमी, चेतावनी: ${thresholds.heavyRainAlertMm} मिमी)।`,
    ];
  }

  if (language === 'mr') {
    const humNote =
      day1Humidity !== null ? `, दिवस 1 आर्द्रता ${day1Humidity}%` : '';
    const dateNote = peakRainDate ? ` (${peakRainDate})` : '';
    return [
      `${cropName} पेरणीपासून ${daysAfterSowing} दिवसांनी ${stageName} अवस्थेत आहे (पाण्याची संवेदनशीलता: ${sensLabel}).`,
      `NASA POWER मातीचा ओलावा (${soilDateEnd}, ${lagDays} दिवसांचा डेटा विलंब): वरचा थर ${latestTop}, मुळांचा थर ${latestRoot} (${catLabel}, कल: ${trendLabel}); पीक मर्यादा ${thresholds.drySoilThreshold}–${thresholds.wetSoilThreshold} आहे.`,
      `पुढील 48 तासांत ${next48hRainMm} मिमी पाऊस आणि कमाल ${maxRainProb48h}% पावसाची शक्यता आहे (पाणी थांबवण्याची मर्यादा: ${thresholds.rainSkipMm48h} मिमी / ${thresholds.rainSkipProbPct}%).`,
      `फवारणी हवामान: दिवस 1 वारा ${day1Wind} किमी/तास, 48 तास कमाल ${maxWind48h} किमी/तास${humNote}, 48 तास पावसाची शक्यता ${maxRainProb48h}% (सुरक्षित मर्यादा: ${thresholds.sprayMaxWindKmh} किमी/तास, ${thresholds.sprayMaxRainProbPct}%).`,
      `पुढील 72 तासांत कमाल दैनिक पाऊस ${maxDailyRain72h} मिमी${dateNote} आहे (दक्षता: ${thresholds.heavyRainWatchMm} मिमी, इशारा: ${thresholds.heavyRainAlertMm} मिमी).`,
    ];
  }

  const humNote =
    day1Humidity !== null ? `, Day 1 humidity ${day1Humidity}%` : '';
  const dateNote = peakRainDate ? ` on ${peakRainDate}` : '';
  return [
    `${cropName} is at ${stageName} (${daysAfterSowing} days after sowing, irrigation sensitivity: ${sensLabel}).`,
    `NASA POWER soil wetness (${soilDateEnd}, ${lagDays}-day satellite lag): surface ${latestTop}, root zone ${latestRoot} (${catLabel}, trend: ${trendLabel}) vs crop dry/wet thresholds ${thresholds.drySoilThreshold}/${thresholds.wetSoilThreshold}.`,
    `Next 48h weather forecast shows ${next48hRainMm} mm rain and up to ${maxRainProb48h}% rain probability (crop rain-skip thresholds: ${thresholds.rainSkipMm48h} mm / ${thresholds.rainSkipProbPct}%).`,
    `Spray conditions: Day 1 wind ${day1Wind} km/h, 48h max wind ${maxWind48h} km/h${humNote}, 48h max rain chance ${maxRainProb48h}% (limits: ${thresholds.sprayMaxWindKmh} km/h wind, ${thresholds.sprayMaxRainProbPct}% rain chance).`,
    `Peak daily rain in the next 72h is ${maxDailyRain72h} mm${dateNote} (watch: ${thresholds.heavyRainWatchMm} mm, alert: ${thresholds.heavyRainAlertMm} mm).`,
  ];
}

function buildDeterministicSummary({
  language,
  cropName,
  placeText,
  stageName,
  decisions,
  metrics,
}) {
  const {
    daysAfterSowing,
    next48hRainMm,
    maxRainProb48h,
    day1Wind,
    latestRoot,
    maxDailyRain72h,
  } = metrics;

  if (language === 'hi') {
    const irrPhrase =
      decisions.irrigation === 'irrigate'
        ? 'हल्की सिंचाई पर विचार करें'
        : decisions.irrigation === 'hold'
          ? 'अभी सिंचाई रोकें'
          : 'खेत की नमी की निगरानी करें';
    const sprayPhrase =
      decisions.sprayWindow === 'avoid'
        ? 'आज छिड़काव से बचें'
        : decisions.sprayWindow === 'caution'
          ? 'छिड़काव केवल शांत समय में सावधानी से करें'
          : 'शांत समय में छिड़काव के लिए मौसम अनुकूल है';
    const rainPhrase =
      decisions.heavyRainAlert === 'alert'
        ? `अगले 72 घंटों में ${maxDailyRain72h} मिमी तक तेज बारिश की चेतावनी है, जल निकासी तैयार रखें।`
        : decisions.heavyRainAlert === 'watch'
          ? `अगले 72 घंटों में ${maxDailyRain72h} मिमी तक बारिश पर नजर रखें।`
          : '';
    return {
      headline: `${cropName}${placeText}: ${irrPhrase}; ${sprayPhrase}`,
      spokenSummary: `${cropName} बुवाई के ${daysAfterSowing} दिन बाद ${stageName} अवस्था में है। जड़ क्षेत्र नमी ${latestRoot} और अगले 48 घंटों में ${next48hRainMm} मिमी वर्षा (${maxRainProb48h}% संभावना) के आधार पर सलाह है कि ${irrPhrase}। दिन 1 हवा ${day1Wind} किमी/घंटा रहने से ${sprayPhrase}। ${rainPhrase} कृपया बड़े निर्णय से पहले स्थानीय कृषि अधिकारी या 1800-180-1551 से पुष्टि करें।`
        .replace(/\s+/g, ' ')
        .trim(),
    };
  }

  if (language === 'mr') {
    const irrPhrase =
      decisions.irrigation === 'irrigate'
        ? 'हलके पाणी देण्याचे नियोजन करा'
        : decisions.irrigation === 'hold'
          ? 'सध्या पाणी देणे थांबवा'
          : 'शेतातील ओलाव्याची पाहणी करा';
    const sprayPhrase =
      decisions.sprayWindow === 'avoid'
        ? 'आज फवारणी टाळा'
        : decisions.sprayWindow === 'caution'
          ? 'केवळ शांत वेळेत सावधगिरीने फवारणी करा'
          : 'गरज असल्यास शांत वेळेत फवारणीसाठी हवामान अनुकूल आहे';
    const rainPhrase =
      decisions.heavyRainAlert === 'alert'
        ? `पुढील 72 तासांत ${maxDailyRain72h} मिमी पर्यंत जोरदार पावसाचा इशारा आहे, निचरा सज्ज ठेवा.`
        : decisions.heavyRainAlert === 'watch'
          ? `पुढील 72 तासांत ${maxDailyRain72h} मिमी पर्यंत पावसावर लक्ष ठेवा.`
          : '';
    return {
      headline: `${cropName}${placeText}: ${irrPhrase}; ${sprayPhrase}`,
      spokenSummary: `${cropName} पेरणीपासून ${daysAfterSowing} दिवसांनी ${stageName} अवस्थेत आहे. मुळांचा ओलावा ${latestRoot} आणि पुढील 48 तासांत ${next48hRainMm} मिमी पाऊस (${maxRainProb48h}% शक्यता) पाहता ${irrPhrase}. दिवस 1 वारा ${day1Wind} किमी/तास असल्याने ${sprayPhrase}. ${rainPhrase} मोठ्या निर्णयापूर्वी कृपया कृषी अधिकारी किंवा 1800-180-1551 वर खात्री करा.`
        .replace(/\s+/g, ' ')
        .trim(),
    };
  }

  const irrPhrase =
    decisions.irrigation === 'irrigate'
      ? 'plan a light irrigation'
      : decisions.irrigation === 'hold'
        ? 'hold irrigation'
        : 'monitor soil moisture';
  const sprayPhrase =
    decisions.sprayWindow === 'avoid'
      ? 'avoid spraying'
      : decisions.sprayWindow === 'caution'
        ? 'spray with caution in calm hours'
        : 'spray window is open in calm hours';
  const rainPhrase =
    decisions.heavyRainAlert === 'alert'
      ? `Heavy rain up to ${maxDailyRain72h} mm is forecast in the next 72 hours, so prepare drainage.`
      : decisions.heavyRainAlert === 'watch'
        ? `Keep watch for up to ${maxDailyRain72h} mm rain over the next 72 hours.`
        : '';

  const irrTitle = irrPhrase.charAt(0).toUpperCase() + irrPhrase.slice(1);
  return {
    headline: `${cropName}${placeText}: ${irrTitle}; ${sprayPhrase}`,
    spokenSummary: `${cropName} is at ${stageName} on day ${daysAfterSowing} after sowing. With root-zone moisture at ${latestRoot} and ${next48hRainMm} mm rain (${maxRainProb48h}% chance) expected over 48 hours, the guidance is to ${irrPhrase}. With Day 1 wind up to ${day1Wind} km/h, ${sprayPhrase}. ${rainPhrase} Confirm major steps with your local agriculture officer or call 1800-180-1551.`
      .replace(/\s+/g, ' ')
      .trim(),
  };
}

function buildSources({ crop, rule, weather, soil, language }) {
  const weatherStart = weather.dataDateRange?.start || '';
  const weatherEnd = weather.dataDateRange?.end || '';
  const weatherDateRange =
    weatherStart && weatherEnd
      ? `${weatherStart} to ${weatherEnd}`
      : new Date().toISOString().slice(0, 10);

  const soilStart = soil.dataDateRange?.start || '';
  const soilEnd = soil.dataDateRange?.end || '';
  const soilDateRange =
    soilStart && soilEnd
      ? `${soilStart} to ${soilEnd}`
      : new Date().toISOString().slice(0, 10);

  const lagDays = Math.max(0, Math.round(Number(soil.lagDays ?? 0)));
  const weatherConf = weather.confidence || 'medium';

  const weatherNote =
    language === 'hi'
      ? `7-दिवसीय दैनिक पूर्वानुमान (विश्वसनीयता: ${weatherConf})`
      : language === 'mr'
        ? `7-दिवसीय दैनिक अंदाज (विश्वासार्हता: ${weatherConf})`
        : `7-day daily forecast (confidence: ${weatherConf})`;

  const fallbackLagNote =
    language === 'hi'
      ? `NASA POWER उपग्रह मिट्टी नमी में ${lagDays} दिन की देरी है (नवीनतम तिथि: ${soilEnd || soilDateRange})।`
      : language === 'mr'
        ? `NASA POWER उपग्रह माती ओलावा डेटामध्ये ${lagDays} दिवसांचा विलंब आहे (ताजी नोंद: ${soilEnd || soilDateRange}).`
        : `NASA POWER satellite soil wetness has a ${lagDays}-day processing lag.`;

  return [
    {
      name: weather.source || 'Open-Meteo',
      date: weatherDateRange,
      note: weatherNote,
    },
    {
      name: soil.source || 'NASA POWER API (GEOS-IT)',
      date: soilDateRange,
      note: soil.lagNote || fallbackLagNote,
    },
    {
      name: `KisanMitra Crop Rules (${crop}.json)`,
      date: `v${rule.version || '1.0.0'}`,
      validatedBy: rule.validatedBy,
    },
  ];
}

function buildUncertainty({ combinedConfidence, soil, language }) {
  const lagDays = Math.max(0, Math.round(Number(soil.lagDays ?? 0)));

  let label;
  if (language === 'hi') {
    const confWord =
      combinedConfidence === 'high'
        ? 'अधिक'
        : combinedConfidence === 'low'
          ? 'कम'
          : 'मध्यम';
    label = `${confWord} भरोसा: मौसम पूर्वानुमान में बदलाव संभव है और उपग्रह मिट्टी नमी ${lagDays} दिन पुरानी है, इसलिए पानी देने से पहले खेत की मिट्टी हाथ से जरूर जांचें।`;
  } else if (language === 'mr') {
    const confWord =
      combinedConfidence === 'high'
        ? 'जास्त'
        : combinedConfidence === 'low'
          ? 'कमी'
          : 'मध्यम';
    label = `${confWord} विश्वासार्हता: हवामान अंदाज बदलू शकतो आणि उपग्रह माती ओलावा ${lagDays} दिवस मागील आहे, त्यामुळे पाणी देण्यापूर्वी शेतात हाताने माती तपासा.`;
  } else {
    const confWord =
      combinedConfidence === 'high'
        ? 'Higher'
        : combinedConfidence === 'low'
          ? 'Lower'
          : 'Moderate';
    label = `${confWord} certainty because rain forecasts can shift locally and satellite soil moisture has a ${lagDays}-day lag, so check your topsoil by hand before irrigating.`;
  }

  return {
    confidence: combinedConfidence,
    label,
  };
}

function buildWeeklyOutlookAndAlerts({ weather, rule, evalResult, soil, language }) {
  const days = Array.isArray(weather.days) ? weather.days : [];
  const next72 = days.slice(0, 3);
  const laterDays = days.slice(2);

  let weekRainMm = 0;
  let weekMaxProb = 0;
  let weekMaxWind = 0;
  for (const d of laterDays) {
    weekRainMm += Number(d?.rainMm || 0);
    weekMaxProb = Math.max(weekMaxProb, Number(d?.rainProbPct || 0));
    weekMaxWind = Math.max(weekMaxWind, Number(d?.windMaxKmh || 0));
  }
  weekRainMm = Math.round(weekRainMm * 10) / 10;
  weekMaxProb = Math.round(weekMaxProb);
  weekMaxWind = Math.round(weekMaxWind * 10) / 10;

  let maxTemp72 = -Infinity;
  let heatDate = '';
  for (const d of next72) {
    const tMax = Number(d?.tempMaxC);
    if (Number.isFinite(tMax) && tMax > maxTemp72) {
      maxTemp72 = tMax;
      heatDate = d?.date || '';
    }
  }
  if (!Number.isFinite(maxTemp72)) {
    maxTemp72 = 0;
  }
  maxTemp72 = Math.round(maxTemp72 * 10) / 10;

  const heatActive = maxTemp72 >= 40;
  const heavyRainLevel = evalResult.decisions.heavyRainAlert || 'none';
  const heavyRainActive = heavyRainLevel !== 'none';
  const maxRain72 = evalResult.metrics.maxDailyRain72h;
  const peakRainDate = evalResult.metrics.peakRainDate || next72[0]?.date || '';

  const startDate = weather.dataDateRange?.start || days[0]?.date || '';
  const endDate = weather.dataDateRange?.end || days[days.length - 1]?.date || '';
  const windowLabel = startDate && endDate ? `${startDate} → ${endDate}` : 'Days 3–7';

  let irrigationNote;
  let sprayNote;
  let summary;
  let rainAlertMsg = '';
  let heatAlertMsg = '';

  if (language === 'hi') {
    irrigationNote =
      weekRainMm >= rule.thresholds.rainSkipMm48h || weekMaxProb >= rule.thresholds.rainSkipProbPct
        ? `इस सप्ताह आगे ${weekRainMm} मिमी बारिश (${weekMaxProb}% संभावना) दिख रही है — सिंचाई की ज़रूरत कम रह सकती है।`
        : soil.category === 'dry'
          ? `आगे बारिश कम (${weekRainMm} मिमी) है और मिट्टी सूखी है — हल्की सिंचाई की योजना रखें।`
          : `आगे ${weekRainMm} मिमी वर्षा संभावना है — सप्ताह में मिट्टी की नमी देखकर निर्णय लें।`;
    sprayNote =
      weekMaxWind > rule.thresholds.sprayMaxWindKmh || weekMaxProb >= rule.thresholds.sprayMaxRainProbPct
        ? `सप्ताह में तेज हवा (${weekMaxWind} किमी/घंटा तक) या बारिश संभावना (${weekMaxProb}%) है — शांत सुबह ही चुनें।`
        : `सप्ताह के कई दिनों में हवा ${weekMaxWind} किमी/घंटा से नीचे रहने की उम्मीद है।`;
    summary = `अगले 7 दिनों में कुल संभावित बारिश ${weekRainMm} मिमी (अधिकतम ${weekMaxProb}% संभावना) और अधिकतम हवा ${weekMaxWind} किमी/घंटा रहने का अनुमान है।`;
    if (heavyRainActive) {
      rainAlertMsg = `तेज बारिश चेतावनी: ${peakRainDate} के आसपास ${maxRain72} मिमी तक बारिश हो सकती है — खेत में जल निकासी साफ़ रखें।`;
    }
    if (heatActive) {
      heatAlertMsg = `तेज गर्मी चेतावनी: ${heatDate || 'अगले 3 दिनों'} को तापमान ${maxTemp72}°C तक जा सकता है — हल्की सिंचाई शाम को करें।`;
    }
  } else if (language === 'mr') {
    irrigationNote =
      weekRainMm >= rule.thresholds.rainSkipMm48h || weekMaxProb >= rule.thresholds.rainSkipProbPct
        ? `या आठवड्यात पुढे ${weekRainMm} मिमी पाऊस (${weekMaxProb}% शक्यता) दिसतो — पाणी देणे पुढे ढकलता येऊ शकते.`
        : soil.category === 'dry'
          ? `पुढील दिवसांत पाऊस कमी (${weekRainMm} मिमी) आणि माती कोरडी आहे — हलक्या पाण्याचे नियोजन ठेवा.`
          : `पुढील दिवसांत ${weekRainMm} मिमी पावसाचा अंदाज आहे — आठवडाभर मातीचा ओलावा पाहून निर्णय घ्या.`;
    sprayNote =
      weekMaxWind > rule.thresholds.sprayMaxWindKmh || weekMaxProb >= rule.thresholds.sprayMaxRainProbPct
        ? `आठवड्यात वारा (${weekMaxWind} किमी/तास) किंवा पावसाची शक्यता (${weekMaxProb}%) आहे — शांत सकाळची वेळ निवडा.`
        : `आठवड्यात वारा ${weekMaxWind} किमी/तास पेक्षा कमी राहण्याची शक्यता आहे.`;
    summary = `पुढील 7 दिवसांत पुढे सुमारे ${weekRainMm} मिमी पाऊस (कमाल ${weekMaxProb}% शक्यता) आणि कमाल वारा ${weekMaxWind} किमी/तास अपेक्षित आहे.`;
    if (heavyRainActive) {
      rainAlertMsg = `मुसळधार पावसाची दक्षता: ${peakRainDate} रोजी ${maxRain72} मिमी पर्यंत पाऊस शक्य आहे — शेतातील निचरा मोकळा ठेवा.`;
    }
    if (heatActive) {
      heatAlertMsg = `तीव्र उष्णतेचा इशारा: ${heatDate || 'पुढील 3 दिवसांत'} तापमान ${maxTemp72}°C पर्यंत जाऊ शकते — संध्याकाळी हलके पाणी द्या.`;
    }
  } else {
    irrigationNote =
      weekRainMm >= rule.thresholds.rainSkipMm48h || weekMaxProb >= rule.thresholds.rainSkipProbPct
        ? `Later this week shows ${weekRainMm} mm rain (${weekMaxProb}% chance) — irrigation may not be needed.`
        : soil.category === 'dry'
          ? `Low rain (${weekRainMm} mm) later this week with dry soil — keep light irrigation ready.`
          : `${weekRainMm} mm rain is forecast later this week — check topsoil moisture mid-week.`;
    sprayNote =
      weekMaxWind > rule.thresholds.sprayMaxWindKmh || weekMaxProb >= rule.thresholds.sprayMaxRainProbPct
        ? `Watch for wind up to ${weekMaxWind} km/h or ${weekMaxProb}% rain chance later this week — pick calm mornings.`
        : `Later-week wind stays below ${weekMaxWind} km/h, giving calmer spray slots if needed.`;
    summary = `Days 3–7 outlook estimates ${weekRainMm} mm rain (up to ${weekMaxProb}% probability) and peak wind ${weekMaxWind} km/h.`;
    if (heavyRainActive) {
      rainAlertMsg = `Heavy rain ${heavyRainLevel}: up to ${maxRain72} mm forecast around ${peakRainDate} — clear field drainage furrows.`;
    }
    if (heatActive) {
      heatAlertMsg = `Heat stress alert: daytime peak up to ${maxTemp72}°C around ${heatDate || 'next 72h'} — avoid midday work and irrigate in cool evening hours if needed.`;
    }
  }

  return {
    weeklyOutlook: {
      windowLabel,
      irrigationNote,
      sprayNote,
      summary,
    },
    alerts: {
      heavyRain: {
        active: heavyRainActive,
        level: heavyRainLevel,
        maxRainMm: maxRain72,
        date: peakRainDate,
        message: rainAlertMsg,
      },
      heat: {
        active: heatActive,
        maxTempC: maxTemp72,
        date: heatDate,
        message: heatAlertMsg,
      },
    },
  };
}

function buildRewritePrompts({
  crop,
  language,
  districtName,
  rule,
  stage,
  evalResult,
  deterministic,
}) {
  const targetLang = LANGUAGE_NAMES[language];
  const spokenGuidance = SPOKEN_STYLE_GUIDANCE?.[language] || '';
  const systemInstruction = [
    'You are KisanMitra, an empathetic agricultural communication assistant for smallholder farmers in India.',
    `Rewrite ONLY the supplied deterministic crop advisory decisions, actions, and reasons into warm, simple, clear spoken-style text in ${targetLang}.`,
    spokenGuidance,
    'STRICT SAFETY AND GROUNDING RULES:',
    '1. NEVER change, soften, or contradict any deterministic decision (irrigation, sprayWindow, heavyRainAlert, timingNote).',
    '2. NEVER invent any numbers, percentages, rainfall totals, wind speeds, dates, soil indices, chemical dosages, or brand names. Use ONLY numbers present in the supplied JSON context.',
    '3. NEVER promise guaranteed yields, income, or water/input savings.',
    '4. NEVER give a definitive pest or disease diagnosis.',
    '5. Keep spokenSummary concise (2 to 4 short sentences), plain text without markdown, bullets, or symbols so text-to-speech reads it smoothly.',
    '6. Preserve all action id strings exactly and return one actionTexts entry per supplied action id.',
  ].join('\n');

  const safeDistrict = districtName
    ? cleanSpokenText(districtName, 80)
    : undefined;

  const contextPayload = {
    crop,
    cropLabel: CROP_LABELS[crop][language],
    districtName: safeDistrict,
    language,
    stage: {
      id: stage.id,
      name: evalResult.stageText.name,
      daysAfterSowing: evalResult.metrics.daysAfterSowing,
      irrigationSensitivity: stage.irrigationSensitivity,
    },
    decisions: evalResult.decisions,
    observedMetrics: {
      next48hRainMm: evalResult.metrics.next48hRainMm,
      maxRainProb48h: evalResult.metrics.maxRainProb48h,
      maxWind48h: evalResult.metrics.maxWind48h,
      next72hRainMm: evalResult.metrics.next72hRainMm,
      maxDailyRain72h: evalResult.metrics.maxDailyRain72h,
      peakRainDate: evalResult.metrics.peakRainDate,
      day1Wind: evalResult.metrics.day1Wind,
      day1RainProb: evalResult.metrics.day1RainProb,
      day1Humidity: evalResult.metrics.day1Humidity,
      latestTop: evalResult.metrics.latestTop,
      latestRoot: evalResult.metrics.latestRoot,
      soilCategory: evalResult.metrics.soilCategory,
      soilTrend: evalResult.metrics.soilTrend,
      soilLagDays: evalResult.metrics.lagDays,
    },
    ruleThresholds: rule.thresholds,
    draftAdvisory: {
      headline: deterministic.headline,
      spokenSummary: deterministic.spokenSummary,
      actions: deterministic.actions.map((a) => ({
        id: a.id,
        category: a.category,
        urgency: a.urgency,
        title: a.title,
        detail: a.detail,
      })),
      reasons: deterministic.reasons,
    },
  };

  const prompt = [
    `Rewrite the draftAdvisory below into natural, respectful, spoken-friendly ${targetLang} strictly matching the JSON schema.`,
    'Do not alter decisions or invent any measurements.',
    JSON.stringify(contextPayload, null, 2),
  ].join('\n\n');

  return { systemInstruction, prompt };
}

function mergeGeminiRewrite(rawRewrite, deterministic) {
  const parsed =
    typeof rawRewrite === 'string' ? JSON.parse(rawRewrite) : rawRewrite;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Gemini rewrite did not return a JSON object.');
  }

  const headline = cleanSpokenText(parsed.headline, 160);
  const spokenSummary = cleanSpokenText(parsed.spokenSummary, 700);
  if (!headline || !spokenSummary) {
    throw new Error('Gemini rewrite returned empty headline or spokenSummary.');
  }

  const rewriteMap = new Map();
  if (Array.isArray(parsed.actionTexts)) {
    for (const item of parsed.actionTexts) {
      if (
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.detail === 'string'
      ) {
        const cleanTitle = cleanSpokenText(item.title, 140);
        const cleanDetail = cleanSpokenText(item.detail, 450);
        if (cleanTitle && cleanDetail) {
          rewriteMap.set(item.id, { title: cleanTitle, detail: cleanDetail });
        }
      }
    }
  }

  const actions = deterministic.actions.map((action) => {
    const rewritten = rewriteMap.get(action.id);
    if (!rewritten) return action;
    return {
      ...action,
      title: rewritten.title,
      detail: rewritten.detail,
    };
  });

  const rawReasons = Array.isArray(parsed.reasons) ? parsed.reasons : [];
  const cleanedReasons = rawReasons
    .filter((r) => typeof r === 'string')
    .map((r) => cleanSpokenText(r, 320))
    .filter(Boolean)
    .slice(0, 6);

  const reasons =
    cleanedReasons.length > 0 ? cleanedReasons : deterministic.reasons;

  return { headline, spokenSummary, actions, reasons };
}

/**
 * Generates a crop advisory combining deterministic agronomy rules with
 * optional Gemini 4 Hydrogen spoken-style rewriting and graceful fallback.
 */
export async function generateAdvisory({
  crop,
  sowingDate,
  weather,
  soil,
  language = 'en',
  districtName,
  deterministicOnly = false,
}) {
  const normalizedLang = VALID_LANGUAGES.includes(language) ? language : null;
  if (!normalizedLang) {
    throw createBadRequestError(
      `Invalid language "${language}". Supported languages: ${VALID_LANGUAGES.join(', ')}.`
    );
  }

  if (!weather || typeof weather !== 'object' || !weather.summary) {
    throw createBadRequestError(
      'Missing or invalid weather payload (weather.summary is required).'
    );
  }
  if (!soil || typeof soil !== 'object' || !soil.category) {
    throw createBadRequestError(
      'Missing or invalid soil payload (soil.category is required).'
    );
  }

  const rule = await loadCropRule(crop);
  const daysAfterSowing = computeDaysAfterSowing(sowingDate);
  const stage = matchCropStage(rule.stages, daysAfterSowing);

  const evalResult = evaluateDeterministicRules({
    crop,
    rule,
    stage,
    daysAfterSowing,
    weather,
    soil,
    language: normalizedLang,
  });

  const deterministic = buildDeterministicContent({
    crop,
    rule,
    stage,
    evalResult,
    soil,
    language: normalizedLang,
    districtName,
  });

  let finalContent = deterministic;
  let usedFallback = true;

  if (!deterministicOnly && hasGeminiKey()) {
    try {
      const { systemInstruction, prompt } = buildRewritePrompts({
        crop,
        language: normalizedLang,
        districtName,
        rule,
        stage,
        evalResult,
        deterministic,
      });

      const rewrittenRaw = await generateStructuredJson({
        systemInstruction,
        prompt,
        schema: ADVISORY_REWRITE_SCHEMA,
      });

      finalContent = mergeGeminiRewrite(rewrittenRaw, deterministic);
      usedFallback = false;
    } catch (err) {
      console.warn(
        '[advisoryService] Falling back to deterministic rule text:',
        err?.message || 'unknown error'
      );
      finalContent = deterministic;
      usedFallback = true;
    }
  }

  const { weeklyOutlook, alerts } = buildWeeklyOutlookAndAlerts({
    weather,
    rule,
    evalResult,
    soil,
    language: normalizedLang,
  });

  const response = {
    id: randomUUID(),
    crop,
    stage: {
      id: stage.id,
      name: evalResult.stageText.name,
      daysAfterSowing,
    },
    language: normalizedLang,
    headline: finalContent.headline,
    spokenSummary: finalContent.spokenSummary,
    decisions: evalResult.decisions,
    actions: finalContent.actions,
    reasons: finalContent.reasons,
    weeklyOutlook,
    alerts,
    sources: buildSources({
      crop,
      rule,
      weather,
      soil,
      language: normalizedLang,
    }),
    uncertainty: buildUncertainty({
      combinedConfidence: evalResult.combinedConfidence,
      soil,
      language: normalizedLang,
    }),
    expertConfirmNote: EXPERT_CONFIRM_NOTE[normalizedLang],
    referral: {
      name: REFERRAL_INFO.name,
      phone: REFERRAL_INFO.phone,
      note: REFERRAL_INFO.note[normalizedLang],
    },
    generatedAt: new Date().toISOString(),
    usedFallback,
  };

  if (weather.isDemo === true || soil.isDemo === true) {
    response.isDemo = true;
  }

  return response;
}
