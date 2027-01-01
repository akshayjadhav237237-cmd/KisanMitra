"""Grounded conversational agronomy engine for KisanMitra's Voqalize voice brain.

Design rules (strictly enforced):
- Never invent weather, soil moisture, rainfall, wind, dates, or crop stage readings.
- Call KisanMitra's deterministic Express APIs (/api/weather, /api/soil, /api/advisory)
  for irrigation/spray/weather guidance; never override deterministic decisions.
- If crop, district/coordinates, or sowing date is missing, ask one focused follow-up.
- State data freshness (forecast date range, NASA POWER lag days) and uncertainty clearly.
- Keep spoken replies concise (1-3 short sentences); dispatch detailed facts to the UI.
- Never diagnose diseases definitively or prescribe pesticide dosages.
- Label demo data explicitly whenever demo_mode or payload.isDemo is true.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Literal

from .actions import ShowAdvisoryCard, ShowDataNotice, ShowFollowupPrompt, SourceItem

Lang = Literal["en", "hi", "mr"]

CROP_LABELS: dict[str, dict[Lang, str]] = {
    "cotton": {"en": "cotton", "hi": "कपास", "mr": "कापूस"},
    "soybean": {"en": "soybean", "hi": "सोयाबीन", "mr": "सोयाबीन"},
    "wheat": {"en": "wheat", "hi": "गेहूँ", "mr": "गहू"},
    "maize": {"en": "maize", "hi": "मक्का", "mr": "मका"},
    "bajra": {"en": "bajra", "hi": "बाजरा", "mr": "बाजरी"},
    "onion": {"en": "onion", "hi": "प्याज", "mr": "कांदा"},
    "jowar": {"en": "jowar", "hi": "ज्वार", "mr": "ज्वारी"},
    "gram": {"en": "gram", "hi": "चना", "mr": "हरभरा"},
}

CROP_SYNONYMS: list[tuple[str, tuple[str, ...]]] = [
    ("cotton", ("cotton", "kapas", "कपास", "कापूस", "कापसाला", "कापसा")),
    ("soybean", ("soybean", "soya", "सोयाबीन")),
    ("wheat", ("wheat", "gehu", "gahu", "गेहूं", "गेहूँ", "गहू", "गव्हाला")),
    ("maize", ("maize", "corn", "makka", "maka", "मक्का", "मका")),
    ("bajra", ("bajra", "bajri", "millet", "बाजरा", "बाजरी")),
    ("onion", ("onion", "pyaz", "kanda", "प्याज", "कांदा", "कांद्याला")),
    ("jowar", ("jowar", "jwari", "sorghum", "ज्वार", "ज्वारी")),
    ("gram", ("gram", "chana", "harbhara", "chickpea", "चना", "हरभरा")),
]

# Exact coordinates matching src/data/locations.ts
KNOWN_DISTRICTS: dict[str, tuple[str, float, float]] = {
    "dhule": ("Dhule", 20.90, 74.77),
    "nashik": ("Nashik", 20.00, 73.79),
    "latur": ("Latur", 18.41, 76.56),
    "jalgaon": ("Jalgaon", 21.01, 75.56),
    "nandurbar": ("Nandurbar", 21.37, 74.24),
    "ahmednagar": ("Ahmednagar", 19.09, 74.75),
    "pune": ("Pune", 18.52, 73.86),
    "solapur": ("Solapur", 17.66, 75.91),
    "satara": ("Satara", 17.68, 74.02),
    "sangli": ("Sangli", 16.85, 74.58),
    "kolhapur": ("Kolhapur", 16.71, 74.24),
    "chhatrapati-sambhajinagar": ("Chhatrapati Sambhajinagar", 19.88, 75.34),
    "jalna": ("Jalna", 19.83, 75.88),
    "parbhani": ("Parbhani", 19.26, 76.77),
    "nanded": ("Nanded", 19.14, 77.32),
    "beed": ("Beed", 18.99, 75.76),
    "amravati": ("Amravati", 20.93, 77.75),
    "akola": ("Akola", 20.70, 77.01),
    "buldhana": ("Buldhana", 20.53, 76.18),
    "yavatmal": ("Yavatmal", 20.39, 78.12),
    "nagpur": ("Nagpur", 21.15, 79.09),
    "wardha": ("Wardha", 20.75, 78.60),
    "burhanpur": ("Burhanpur", 21.31, 76.22),
    "belagavi": ("Belagavi", 15.85, 74.50),
    "tapi": ("Tapi (Vyara)", 21.11, 73.39),
}

DISTRICT_SYNONYMS: dict[str, tuple[str, ...]] = {
    "dhule": ("dhule", "धुले", "धुळे", "धुळ्या"),
    "nashik": ("nashik", "nasik", "नाशिक", "नासिक"),
    "latur": ("latur", "लातूर", "लातुर"),
    "jalgaon": ("jalgaon", "जलगांव", "जळगाव"),
    "pune": ("pune", "पुणे", "पुना"),
    "nagpur": ("nagpur", "नागपुर", "नागपूर"),
    "solapur": ("solapur", "सोलापुर", "सोलापूर"),
    "amravati": ("amravati", "अमरावती"),
    "akola": ("akola", "अकोला"),
    "satara": ("satara", "सातारा"),
    "sangli": ("sangli", "सांगली"),
    "kolhapur": ("kolhapur", "कोल्हापुर", "कोल्हापूर"),
    "ahmednagar": ("ahmednagar", "ahilyanagar", "अहमदनगर", "अहिल्यानगर"),
    "nandurbar": ("nandurbar", "नंदुरबार"),
    "jalna": ("jalna", "जालना"),
    "parbhani": ("parbhani", "परभणी"),
    "nanded": ("nanded", "नांदेड"),
    "beed": ("beed", "बीड"),
    "buldhana": ("buldhana", "बुलढाणा"),
    "yavatmal": ("yavatmal", "यवतमाल"),
    "wardha": ("wardha", "वर्धा"),
    "chhatrapati-sambhajinagar": ("aurangabad", "sambhajinagar", "संभाजीनगर", "औरंगाबाद"),
    "burhanpur": ("burhanpur", "बुरहानपुर", "बऱ्हाणपूर"),
    "belagavi": ("belagavi", "belgaum", "बेलगावी", "बेळगाव"),
    "tapi": ("tapi", "vyara", "तापी", "व्यारा"),
}

SOIL_LABELS: dict[str, dict[Lang, str]] = {
    "dry": {"en": "dry", "hi": "सूखी", "mr": "कोरडी"},
    "moderate": {"en": "moderate moisture", "hi": "मध्यम नमी", "mr": "मध्यम ओलावा"},
    "wet": {"en": "wet", "hi": "गीली", "mr": "ओलसर"},
}

TREND_LABELS: dict[str, dict[Lang, str]] = {
    "drying": {"en": "drying", "hi": "सूख रही है", "mr": "वाळत आहे"},
    "stable": {"en": "stable", "hi": "स्थिर है", "mr": "स्थिर आहे"},
    "wetting": {"en": "wetting", "hi": "नमी बढ़ रही है", "mr": "ओलावा वाढत आहे"},
}

CONF_LABELS: dict[str, dict[Lang, str]] = {
    "high": {"en": "high", "hi": "अधिक", "mr": "जास्त"},
    "medium": {"en": "medium", "hi": "मध्यम", "mr": "मध्यम"},
    "low": {"en": "low", "hi": "कम", "mr": "कमी"},
}

DATE_RE = re.compile(r"\b(\d{4}-\d{2}-\d{2})\b")


@dataclass
class FarmContext:
    language: Lang = "en"
    voice: str = "aurivox-1/aditya"
    crop: str | None = None
    district_id: str | None = None
    district_name: str | None = None
    lat: float | None = None
    lon: float | None = None
    sowing_date: str | None = None
    demo_mode: bool = False
    weather: dict[str, Any] | None = None
    soil: dict[str, Any] | None = None
    advisory: dict[str, Any] | None = None
    last_topic: str | None = None
    pending_field: Literal["crop", "district", "sowing_date"] | None = None
    pending_question_text: str | None = None
    last_error: str | None = None
    history: list[dict[str, str]] = field(default_factory=list)


@dataclass
class TurnPlan:
    spoken_text: str
    advisory_card: ShowAdvisoryCard | None = None
    notice: ShowDataNotice | None = None
    followup: ShowFollowupPrompt | None = None
    switch_language: Lang | None = None
    should_end: bool = False
    topic: str | None = None


def normalize_lang(value: str | None) -> Lang:
    if not value:
        return "en"
    base = value.split("-")[0].split("_")[0].strip().lower()
    if base in ("hi", "mr"):
        return base  # type: ignore[return-value]
    return "en"


def extract_crop(text: str) -> str | None:
    low = text.lower()
    for crop_id, terms in CROP_SYNONYMS:
        if any(term in low for term in terms):
            return crop_id
    return None


def extract_district(text: str) -> tuple[str, str, float, float] | None:
    low = text.lower()
    for dist_id, terms in DISTRICT_SYNONYMS.items():
        if any(term in low for term in terms):
            name, lat, lon = KNOWN_DISTRICTS[dist_id]
            return dist_id, name, lat, lon
    return None


def extract_sowing_date(text: str) -> str | None:
    match = DATE_RE.search(text)
    if match:
        return match.group(1)
    return None


def detect_explicit_language_request(text: str) -> Lang | None:
    """Switch language only on explicit user request (follows Voqalize language-evidence rule)."""
    low = text.lower().strip()
    if re.search(r"\b(in marathi|speak marathi|switch to marathi)\b|मराठीत बोला|मराठीमध्ये सांगा|मराठी भाषा", low):
        return "mr"
    if re.search(r"\b(in hindi|speak hindi|switch to hindi)\b|हिंदी में बोलो|हिंदी में बताओ|हिन्दी में", low):
        return "hi"
    if re.search(r"\b(in english|speak english|switch to english)\b|इंग्रजीत बोला|अंग्रेजी में बोलो", low):
        return "en"
    return None


def detect_goodbye(text: str) -> bool:
    low = text.lower().strip()
    return bool(
        re.search(
            r"^\s*(bye|goodbye|exit|hang up|end call|thank you bye|अलविदा|बाय|कॉल बंद|फोन ठेवा|धन्यवाद बाय)\b",
            low,
        )
        or re.search(r"\b(goodbye|end the call|stop call|बाय बाय|बंद करा|फोन बंद)\b", low)
    )


def classify_intent(text: str) -> str:
    low = text.lower().strip()

    # Follow-up "why?" checks MUST precede broader keywords
    if re.search(
        r"^\s*(why|why\?|reason|explain|how come|ka\?|ka|का\?|का|कारण|क्यों\?|क्यों|वजह)\s*$",
        low,
    ) or re.search(
        r"\b(why should|why not|why hold|why wait|what is the reason|tell me why)\b|का थांबवा|का द्यावे|कारण सांगा|क्यों रोकें|कारण बताइए|वजह क्या",
        low,
    ):
        return "why"

    if re.search(
        r"\b(pest|disease|leaf|spot|spots|yellow|worm|caterpillar|borer|fungus|blight|wilt|rot|insect|aphid|thrips|whitefly|dosage|dose|ml per|how much pesticide|which chemical)\b|"
        r"कीट|रोग|बीमारी|पत्ती|पीली|धब्ब|इल्ली|सुंडी|फफूंद|दवाई कितनी|मात्रा|कीड|पाने|पिवळ|ठिपके|डाग|अळी|बुरशी|मर|किती औषध|प्रमाण",
        low,
    ):
        return "pest_safety"

    if re.search(
        r"\b(spray|spraying|pesticide|fungicide|herbicide|insecticide|drift)\b|छिड़काव|स्प्रे|फवारणी|औषध|तणनाशक|कीटकनाशक",
        low,
    ):
        return "spray"

    if re.search(
        r"\b(irrigat|water|watering|tomorrow|dry|wet|drip|furrow)\b|सिंचाई|पानी|सिंचन|पाणी|उद्या|कल|ओल",
        low,
    ):
        return "irrigation"

    if re.search(
        r"\b(soil|moisture|root|satellite|nasa)\b|मिट्टी|नमी|जड़|माती|ओलावा|मुळां",
        low,
    ):
        return "soil"

    if re.search(
        r"\b(rain|rainfall|weather|forecast|wind|temp|temperature|storm|humidity)\b|बारिश|वर्षा|मौसम|हवा|तापमान|पाऊस|हवामान|वारा",
        low,
    ):
        return "weather"

    if re.search(r"\b(stage|days|calendar|sowing|age)\b|अवस्था|बुवाई|पेरण|दिवस", low):
        return "stage"

    return "general"


def build_greeting(ctx: FarmContext) -> str:
    """Fixed template greeting (zero LLM call, concise, grounded in init context)."""
    lang = ctx.language
    crop = CROP_LABELS.get(ctx.crop or "", {}).get(lang)
    place = ctx.district_name

    if lang == "mr":
        if ctx.demo_mode and crop and place:
            return f"नमस्कार, मी किसानमित्र. सध्या डेमो मोडमध्ये {place} येथील {crop} पिकाची नमुना माहिती आहे. काय मदत करू?"
        if crop and place:
            return f"नमस्कार, मी किसानमित्र. {place} येथील {crop} पिकासाठी विचारा—पाणी, पाऊस किंवा फवारणीबद्दल सांगू शकेन."
        return "नमस्कार, मी किसानमित्र. तुमचे पीक आणि जिल्हा सांगितल्यास मी ताज्या हवामान व मातीच्या आधारे सल्ला देईन."

    if lang == "hi":
        if ctx.demo_mode and crop and place:
            return f"नमस्ते, मैं किसानमित्र हूँ। अभी डेमो मोड में {place} की {crop} फसल का नमूना डेटा है। क्या मदद करूँ?"
        if crop and place:
            return f"नमस्ते, मैं किसानमित्र हूँ। {place} की {crop} फसल के लिए सिंचाई, बारिश या छिड़काव पर पूछें।"
        return "नमस्ते, मैं किसानमित्र हूँ। अपनी फसल और ज़िला बताएँ तो ताज़ा मौसम व मिट्टी के आधार पर सलाह दूँगा।"

    if ctx.demo_mode and crop and place:
        return f"Namaste, I am KisanMitra. Demo mode is on with sample data for {crop} in {place}. How can I help?"
    if crop and place:
        return f"Namaste, I am KisanMitra. Ask about irrigation, rain, or spraying for your {crop} crop in {place}."
    return "Namaste, I am KisanMitra. Tell me your crop and district, and I will check the latest forecast and soil data."


def build_idle_prompt(ctx: FarmContext) -> str:
    if ctx.language == "mr":
        return "तुम्हाला पाणी देणे, पाऊस किंवा फवारणीबद्दल आणखी काही विचारायचे आहे का?"
    if ctx.language == "hi":
        return "क्या आप सिंचाई, बारिश या छिड़काव के बारे में कुछ और पूछना चाहते हैं?"
    return "Would you like to ask anything else about irrigation, rain, or spraying?"


def build_advisory_card(ctx: FarmContext) -> ShowAdvisoryCard | None:
    adv = ctx.advisory
    weather = ctx.weather
    soil = ctx.soil
    if not adv:
        return None

    decisions = adv.get("decisions") or {}
    stage = adv.get("stage") or {}
    summary = (weather or {}).get("summary") or {}
    uncertainty = adv.get("uncertainty") or {}
    referral = adv.get("referral") or {}

    sources = [
        SourceItem(
            name=str(s.get("name", "")),
            date=str(s.get("date", "")),
            note=s.get("note"),
            validated_by=s.get("validatedBy"),
        )
        for s in (adv.get("sources") or [])
        if isinstance(s, dict)
    ]

    is_demo = bool(ctx.demo_mode or adv.get("isDemo") or (weather or {}).get("isDemo") or (soil or {}).get("isDemo"))
    is_cached = bool((weather or {}).get("cached") or (soil or {}).get("cached"))

    return ShowAdvisoryCard(
        crop=str(adv.get("crop") or ctx.crop or "cotton"),
        district_name=str(ctx.district_name or ""),
        stage_name=stage.get("name"),
        days_after_sowing=stage.get("daysAfterSowing"),
        language=ctx.language,
        headline=str(adv.get("headline") or ""),
        spoken_summary=str(adv.get("spokenSummary") or ""),
        irrigation_decision=decisions.get("irrigation", "monitor"),
        spray_decision=decisions.get("sprayWindow", "caution"),
        heavy_rain_alert=decisions.get("heavyRainAlert", "none"),
        timing_note=str(decisions.get("timingNote") or ""),
        next_48h_rain_mm=_opt_float(summary.get("next48hRainMm")),
        max_rain_prob_48h=_opt_float(summary.get("maxRainProb48h")),
        max_wind_48h=_opt_float(summary.get("maxWind48h")),
        soil_category=(soil or {}).get("category"),
        soil_trend=(soil or {}).get("trend"),
        soil_lag_days=_opt_int((soil or {}).get("lagDays")),
        soil_lag_note=(soil or {}).get("lagNote"),
        reasons=[str(r) for r in (adv.get("reasons") or [])],
        confidence=uncertainty.get("confidence", "low"),
        uncertainty_label=str(uncertainty.get("label") or ""),
        sources=sources,
        referral_name=str(referral.get("name") or "Kisan Call Centre / Krishi Vigyan Kendra"),
        referral_phone=str(referral.get("phone") or "1800-180-1551"),
        expert_confirm_note=str(adv.get("expertConfirmNote") or ""),
        is_demo=is_demo,
        is_cached=is_cached,
        used_fallback=bool(adv.get("usedFallback")),
        fetched_at=str((weather or {}).get("fetchedAt") or adv.get("generatedAt") or ""),
    )


def plan_turn(ctx: FarmContext, user_text: str) -> TurnPlan:
    """Pure turn planner operating strictly on fetched deterministic data in `ctx`."""
    text = (user_text or "").strip()
    lang = ctx.language

    if detect_goodbye(text):
        bye = {
            "mr": "धन्यवाद. मोठ्या निर्णयापूर्वी स्थानिक कृषी अधिकारी किंवा 1800-180-1551 वर नक्की खात्री करा. नमस्कार!",
            "hi": "धन्यवाद। बड़े निर्णय से पहले स्थानीय कृषि अधिकारी या 1800-180-1551 से पुष्टि करें। नमस्ते!",
            "en": "Thank you. Please confirm major decisions with your local agriculture officer or 1800-180-1551. Goodbye!",
        }[lang]
        return TurnPlan(spoken_text=bye, should_end=True, topic="goodbye")

    switch_to = detect_explicit_language_request(text)
    if switch_to and switch_to != lang:
        msg = {
            "mr": "ठीक आहे, मी आता मराठीत बोलेन.",
            "hi": "ठीक है, अब मैं हिंदी में बात करूँगा।",
            "en": "Sure, I will continue in English.",
        }[switch_to]
        return TurnPlan(spoken_text=msg, switch_language=switch_to, topic="language_switch")

    intent = classify_intent(text)
    if intent == "pest_safety":
        spoken = {
            "mr": "फक्त बोलण्यावरून रोग किंवा किडीचे अंतिम निदान करता येत नाही आणि औषधाची मात्रा देणे सुरक्षित नाही. कृपया फोटो तपासणी वापरा व KVK किंवा 1800-180-1551 वर खात्री करा.",
            "hi": "केवल बातचीत से रोग या कीट की पक्की पहचान और दवा की मात्रा बताना सुरक्षित नहीं है। कृपया फोटो जाँच टूल उपयोग करें और KVK या 1800-180-1551 से पूछें।",
            "en": "I cannot diagnose diseases definitively or give pesticide dosages by voice. Please use Photo Triage and confirm with your local KVK or 1800-180-1551.",
        }[lang]
        notice = ShowDataNotice(
            kind="safety_referral",
            language=lang,
            title={"mr": "तज्ज्ञ सल्ला आवश्यक", "hi": "विशेषज्ञ सलाह आवश्यक", "en": "Expert Referral Required"}[lang],
            message=spoken,
            referral_phone="1800-180-1551",
        )
        return TurnPlan(spoken_text=spoken, notice=notice, topic="pest_safety")

    # Missing context check for farm-specific queries
    missing = _missing_field(ctx)
    if missing and intent in ("irrigation", "spray", "weather", "soil", "stage", "general"):
        return _build_missing_context_plan(ctx, missing)

    if intent == "why":
        return _build_why_plan(ctx)

    # Any data-dependent intent when backend data failed to load
    if ctx.last_error or (intent in ("irrigation", "spray", "soil") and (not ctx.weather or not ctx.soil)):
        return _build_unavailable_plan(ctx)

    if intent == "irrigation":
        return _build_irrigation_plan(ctx)

    if intent == "spray":
        return _build_spray_plan(ctx)

    if intent == "weather":
        return _build_weather_plan(ctx)

    if intent == "soil":
        return _build_soil_plan(ctx)

    if intent == "stage":
        return _build_stage_plan(ctx)

    # General: summarize current advisory if present, otherwise guide user
    if ctx.advisory:
        return _build_irrigation_plan(ctx)

    fallback = {
        "mr": "तुम्ही पाणी देणे, पाऊस, मातीचा ओलावा किंवा फवारणीबद्दल विचारू शकता.",
        "hi": "आप सिंचाई, बारिश, मिट्टी की नमी या छिड़काव के बारे में पूछ सकते हैं।",
        "en": "You can ask about irrigation, rainfall, soil moisture, or spraying windows.",
    }[lang]
    return TurnPlan(spoken_text=fallback, topic="general")


def _missing_field(ctx: FarmContext) -> Literal["crop", "district", "sowing_date"] | None:
    if not ctx.crop:
        return "crop"
    if not ctx.district_name or ctx.lat is None or ctx.lon is None:
        return "district"
    if not ctx.sowing_date:
        return "sowing_date"
    return None


def _build_missing_context_plan(
    ctx: FarmContext, field_name: Literal["crop", "district", "sowing_date"]
) -> TurnPlan:
    lang = ctx.language
    if field_name == "crop":
        q = {
            "mr": "तुमचे पीक कोणते आहे—कापूस, सोयाबीन, कांदा की दुसरे?",
            "hi": "आपकी फसल कौन सी है—कपास, सोयाबीन, प्याज या कोई और?",
            "en": "Which crop are you growing—cotton, soybean, onion, or another?",
        }[lang]
        suggestions = ["Cotton", "Soybean", "Onion", "Wheat"]
    elif field_name == "district":
        q = {
            "mr": "तुमचे शेत कोणत्या जिल्ह्यात आहे, जसे की धुळे, नाशिक किंवा लातूर?",
            "hi": "आपका खेत किस ज़िले में है, जैसे धुले, नाशिक या लातूर?",
            "en": "Which district is your farm in, such as Dhule, Nashik, or Latur?",
        }[lang]
        suggestions = ["Dhule", "Nashik", "Latur", "Pune"]
    else:
        q = {
            "mr": "पिकाची पेरणी अंदाजे कोणत्या तारखेला केली आहे?",
            "hi": "आपकी बुवाई लगभग किस तारीख़ को हुई थी?",
            "en": "Roughly what date did you sow the crop? You can share YYYY-MM-DD.",
        }[lang]
        suggestions = ["2026-11-15", "2026-10-20"]

    return TurnPlan(
        spoken_text=q,
        followup=ShowFollowupPrompt(field=field_name, language=lang, question=q, suggestions=suggestions),
        topic=f"ask_{field_name}",
    )


def _build_unavailable_plan(ctx: FarmContext) -> TurnPlan:
    lang = ctx.language
    spoken = {
        "mr": "सध्या थेट हवामान किंवा मातीचा डेटा उपलब्ध नाही, त्यामुळे मी अंदाज बांधत नाही. कृपया शेतात मुळांजवळील ओलावा तपासा आणि 1800-180-1551 वर खात्री करा.",
        "hi": "अभी लाइव मौसम या मिट्टी डेटा उपलब्ध नहीं है, इसलिए मैं कोई अनुमान नहीं बता रहा। कृपया खेत में जड़ के पास नमी जाँचें और 1800-180-1551 से पूछें।",
        "en": "Live weather or soil data is currently unavailable, so I will not guess any readings. Please check root-zone moisture in the field or call 1800-180-1551.",
    }[lang]
    notice = ShowDataNotice(
        kind="provider_unavailable",
        language=lang,
        title={"mr": "डेटा तात्पुरता अनुपलब्ध", "hi": "डेटा अस्थायी रूप से अनुपलब्ध", "en": "Data Temporarily Unavailable"}[lang],
        message=spoken,
        referral_phone="1800-180-1551",
    )
    return TurnPlan(spoken_text=spoken, notice=notice, topic="unavailable")


def _demo_prefix(ctx: FarmContext) -> str:
    if not (ctx.demo_mode or (ctx.advisory or {}).get("isDemo") or (ctx.weather or {}).get("isDemo")):
        return ""
    return {
        "mr": "डेमो माहितीनुसार: ",
        "hi": "डेमो डेटा के अनुसार: ",
        "en": "Using sample demo data: ",
    }[ctx.language]


def _build_irrigation_plan(ctx: FarmContext) -> TurnPlan:
    lang = ctx.language
    adv = ctx.advisory or {}
    card = build_advisory_card(ctx)
    decision = (adv.get("decisions") or {}).get("irrigation", "monitor")
    stage = adv.get("stage") or {}
    stage_name = stage.get("name") or ""
    das = stage.get("daysAfterSowing")
    crop_label = CROP_LABELS.get(ctx.crop or "", {}).get(lang, ctx.crop or "")
    place = ctx.district_name or ""
    weather_summary = (ctx.weather or {}).get("summary") or {}
    rain_mm = _opt_float(weather_summary.get("next48hRainMm"))
    rain_prob = _opt_float(weather_summary.get("maxRainProb48h"))
    soil = ctx.soil or {}
    soil_cat = SOIL_LABELS.get(str(soil.get("category", "")), {}).get(lang, str(soil.get("category", "")))
    lag_days = _opt_int(soil.get("lagDays"))
    conf_label = CONF_LABELS.get(str((adv.get("uncertainty") or {}).get("confidence", "medium")), {}).get(lang, "medium")

    prefix = _demo_prefix(ctx)

    if lang == "mr":
        action = {
            "irrigate": "हलके पाणी देणे योग्य राहील.",
            "hold": "उद्या पाणी देणे थांबवा.",
            "monitor": "पाणी देण्यापूर्वी शेतात मुळांजवळील ओलावा तपासा.",
        }.get(decision, "शेतातील ओलावा तपासा.")
        facts = []
        if rain_mm is not None and rain_prob is not None:
            facts.append(f"पुढील ४८ तासांत {rain_mm:.1f} मिमी पाऊस ({rain_prob:.0f}% शक्यता)")
        if soil_cat:
            lag_txt = f" ({lag_days} दिवस जुना उपग्रह डेटा)" if lag_days is not None else ""
            facts.append(f"माती {soil_cat}{lag_txt}")
        fact_line = f"{' आणि '.join(facts)}." if facts else ""
        spoken = f"{prefix}{place} येथील {crop_label} पिकासाठी {action} {fact_line} खात्री {conf_label} आहे; कारण हवे असल्यास 'का?' विचारा."
    elif lang == "hi":
        action = {
            "irrigate": "हल्की सिंचाई करना उचित रहेगा।",
            "hold": "अभी सिंचाई रोकें।",
            "monitor": "सिंचाई से पहले खेत में जड़ की नमी जाँचें।",
        }.get(decision, "खेत की नमी जाँचें।")
        facts = []
        if rain_mm is not None and rain_prob is not None:
            facts.append(f"अगले 48 घंटे में {rain_mm:.1f} मिमी बारिश ({rain_prob:.0f}% संभावना)")
        if soil_cat:
            lag_txt = f" ({lag_days} दिन पुराना उपग्रह डेटा)" if lag_days is not None else ""
            facts.append(f"मिट्टी {soil_cat}{lag_txt}")
        fact_line = f"{' और '.join(facts)}।" if facts else ""
        spoken = f"{prefix}{place} की {crop_label} फसल के लिए {action} {fact_line} भरोसा {conf_label} है; वजह जानने के लिए 'क्यों?' पूछें।"
    else:
        action = {
            "irrigate": "light irrigation is recommended.",
            "hold": "hold off on irrigation tomorrow.",
            "monitor": "check root-zone soil moisture before irrigating.",
        }.get(decision, "monitor field moisture.")
        stage_part = f" ({stage_name}, day {das})" if stage_name and das is not None else ""
        facts = []
        if rain_mm is not None and rain_prob is not None:
            facts.append(f"{rain_mm:.1f} mm rain forecast over 48 hours ({rain_prob:.0f}% chance)")
        if soil_cat:
            lag_txt = f" ({lag_days}-day satellite lag)" if lag_days is not None else ""
            facts.append(f"soil is {soil_cat}{lag_txt}")
        fact_line = f" {' and '.join(facts)}." if facts else ""
        spoken = f"{prefix}For {crop_label} in {place}{stage_part}, {action}{fact_line} Confidence is {conf_label}. Ask why for the details."

    return TurnPlan(spoken_text=spoken.strip(), advisory_card=card, topic="irrigation")


def _build_why_plan(ctx: FarmContext) -> TurnPlan:
    lang = ctx.language
    adv = ctx.advisory
    if not adv:
        return _build_unavailable_plan(ctx)

    card = build_advisory_card(ctx)
    stage = adv.get("stage") or {}
    stage_name = stage.get("name") or ""
    das = stage.get("daysAfterSowing")
    weather = ctx.weather or {}
    summary = weather.get("summary") or {}
    soil = ctx.soil or {}
    rain_mm = _opt_float(summary.get("next48hRainMm"))
    rain_prob = _opt_float(summary.get("maxRainProb48h"))
    wind_kmh = _opt_float(summary.get("maxWind48h"))
    soil_cat = SOIL_LABELS.get(str(soil.get("category", "")), {}).get(lang, str(soil.get("category", "")))
    soil_trend = TREND_LABELS.get(str(soil.get("trend", "")), {}).get(lang, str(soil.get("trend", "")))
    lag_days = _opt_int(soil.get("lagDays"))
    w_range = weather.get("dataDateRange") or {}
    w_start = w_range.get("start", "")
    uncertainty_label = str((adv.get("uncertainty") or {}).get("label") or "")
    conf_label = CONF_LABELS.get(str((adv.get("uncertainty") or {}).get("confidence", "medium")), {}).get(lang, "medium")
    prefix = _demo_prefix(ctx)

    if lang == "mr":
        parts = [f"{prefix}हा निर्णय पिकाच्या {stage_name} ({das} दिवस) अवस्थेनुसार आहे."]
        if rain_mm is not None and rain_prob is not None:
            date_part = f" ({w_start} पासूनचा अंदाज)" if w_start else ""
            parts.append(f"पुढील ४८ तासांत {rain_mm:.1f} मिमी पाऊस आणि {rain_prob:.0f}% शक्यता आहे{date_part}.")
        if soil_cat:
            lag_txt = f", हा डेटा {lag_days} दिवस मागे आहे" if lag_days is not None else ""
            parts.append(f"उपग्रह माहितीनुसार माती {soil_cat} असून ओलावा {soil_trend}{lag_txt}.")
        parts.append(f"खात्री {conf_label} आहे; तपशील स्क्रीनवर दाखवला आहे.")
        spoken = " ".join(parts)
    elif lang == "hi":
        parts = [f"{prefix}यह फ़ैसला फसल की {stage_name} ({das} दिन) अवस्था पर आधारित है।"]
        if rain_mm is not None and rain_prob is not None:
            date_part = f" ({w_start} से पूर्वानुमान)" if w_start else ""
            parts.append(f"अगले 48 घंटे में {rain_mm:.1f} मिमी बारिश और {rain_prob:.0f}% संभावना है{date_part}।")
        if soil_cat:
            lag_txt = f", यह डेटा {lag_days} दिन पुराना है" if lag_days is not None else ""
            parts.append(f"उपग्रह के अनुसार मिट्टी {soil_cat} है और {soil_trend}{lag_txt}।")
        parts.append(f"भरोसा {conf_label} है; पूरा विवरण स्क्रीन पर दिख रहा है।")
        spoken = " ".join(parts)
    else:
        parts = [f"{prefix}This comes from the {stage_name} stage (day {das}) rules."]
        if rain_mm is not None and rain_prob is not None:
            wind_part = f" and wind up to {wind_kmh:.0f} km/h" if wind_kmh is not None else ""
            date_part = f" (forecast from {w_start})" if w_start else ""
            parts.append(f"The 48-hour forecast shows {rain_mm:.1f} mm rain with {rain_prob:.0f}% chance{wind_part}{date_part}.")
        if soil_cat:
            lag_txt = f" with a {lag_days}-day satellite lag" if lag_days is not None else ""
            parts.append(f"Satellite soil moisture is {soil_cat} and {soil_trend}{lag_txt}.")
        if uncertainty_label:
            parts.append(f"Confidence is {conf_label}. Details are shown on screen.")
        spoken = " ".join(parts)

    return TurnPlan(spoken_text=spoken.strip(), advisory_card=card, topic="why")


def _build_spray_plan(ctx: FarmContext) -> TurnPlan:
    lang = ctx.language
    adv = ctx.advisory or {}
    card = build_advisory_card(ctx)
    spray = (adv.get("decisions") or {}).get("sprayWindow", "caution")
    summary = (ctx.weather or {}).get("summary") or {}
    wind = _opt_float(summary.get("maxWind48h"))
    rain_prob = _opt_float(summary.get("maxRainProb48h"))
    prefix = _demo_prefix(ctx)

    if lang == "mr":
        line = {
            "avoid": "सध्या फवारणी टाळा.",
            "caution": "फवारणी करताना काळजी घ्या आणि शांत वाऱ्याची वेळ निवडा.",
            "safe": "सध्या फवारणीसाठी सुरक्षित वेळ दिसत आहे.",
        }.get(spray, "हवामानानुसार काळजी घ्या.")
        facts = f"कमाल वारा {wind:.0f} किमी/तास आणि पावसाची शक्यता {rain_prob:.0f}%." if wind is not None and rain_prob is not None else ""
        spoken = f"{prefix}{line} {facts} औषधाची निवड कृषी अधिकाऱ्यांकडून निश्चित करा."
    elif lang == "hi":
        line = {
            "avoid": "अभी छिड़काव टालें।",
            "caution": "छिड़काव में सावधानी रखें और शांत हवा का समय चुनें।",
            "safe": "छिड़काव के लिए अभी अनुकूल समय दिख रहा है।",
        }.get(spray, "मौसम देखकर सावधानी रखें।")
        facts = f"अधिकतम हवा {wind:.0f} किमी/घंटा और बारिश की संभावना {rain_prob:.0f}% है।" if wind is not None and rain_prob is not None else ""
        spoken = f"{prefix}{line} {facts} किसी भी दवा से पहले कृषि अधिकारी से पुष्टि करें।"
    else:
        line = {
            "avoid": "Avoid spraying right now.",
            "caution": "Use caution and wait for calm wind hours before spraying.",
            "safe": "Current conditions look suitable for spraying.",
        }.get(spray, "Use caution.")
        facts = f"Max wind is {wind:.0f} km/h with {rain_prob:.0f}% rain chance." if wind is not None and rain_prob is not None else ""
        spoken = f"{prefix}{line} {facts} Always confirm product choice with your local agriculture officer."

    return TurnPlan(spoken_text=spoken.strip(), advisory_card=card, topic="spray")


def _build_weather_plan(ctx: FarmContext) -> TurnPlan:
    lang = ctx.language
    weather = ctx.weather
    if not weather:
        return _build_unavailable_plan(ctx)
    card = build_advisory_card(ctx)
    summary = weather.get("summary") or {}
    rain_mm = _opt_float(summary.get("next48hRainMm")) or 0.0
    rain_prob = _opt_float(summary.get("maxRainProb48h")) or 0.0
    wind = _opt_float(summary.get("maxWind48h")) or 0.0
    conf_label = CONF_LABELS.get(str(weather.get("confidence", "medium")), {}).get(lang, "medium")
    prefix = _demo_prefix(ctx)

    if lang == "mr":
        spoken = f"{prefix}{ctx.district_name} साठी पुढील ४८ तासांत {rain_mm:.1f} मिमी पाऊस, {rain_prob:.0f}% शक्यता आणि कमाल वारा {wind:.0f} किमी/तास अंदाज आहे. खात्री {conf_label} आहे."
    elif lang == "hi":
        spoken = f"{prefix}{ctx.district_name} में अगले 48 घंटे में {rain_mm:.1f} मिमी बारिश, {rain_prob:.0f}% संभावना और अधिकतम हवा {wind:.0f} किमी/घंटा का अनुमान है। भरोसा {conf_label} है।"
    else:
        spoken = f"{prefix}For {ctx.district_name}, the 48-hour forecast shows {rain_mm:.1f} mm rain, {rain_prob:.0f}% rain chance, and wind up to {wind:.0f} km/h. Confidence is {conf_label}."
    return TurnPlan(spoken_text=spoken, advisory_card=card, topic="weather")


def _build_soil_plan(ctx: FarmContext) -> TurnPlan:
    lang = ctx.language
    soil = ctx.soil
    if not soil:
        return _build_unavailable_plan(ctx)
    card = build_advisory_card(ctx)
    cat = SOIL_LABELS.get(str(soil.get("category", "")), {}).get(lang, str(soil.get("category", "")))
    trend = TREND_LABELS.get(str(soil.get("trend", "")), {}).get(lang, str(soil.get("trend", "")))
    lag = _opt_int(soil.get("lagDays"))
    top = _opt_float(soil.get("latestTop"))
    root = _opt_float(soil.get("latestRoot"))
    prefix = _demo_prefix(ctx)

    if lang == "mr":
        lag_txt = f" हा उपग्रह डेटा {lag} दिवस मागे आहे." if lag is not None else ""
        pct = f" (वरच्या थरात {round(top * 100)}%, मुळांजवळ {round(root * 100)}%)" if top is not None and root is not None else ""
        spoken = f"{prefix}{ctx.district_name} ची माती {cat} असून ओलावा {trend}{pct}.{lag_txt}"
    elif lang == "hi":
        lag_txt = f" यह उपग्रह डेटा {lag} दिन पुराना है।" if lag is not None else ""
        pct = f" (ऊपरी परत {round(top * 100)}%, जड़ क्षेत्र {round(root * 100)}%)" if top is not None and root is not None else ""
        spoken = f"{prefix}{ctx.district_name} की मिट्टी {cat} है और {trend}{pct}।{lag_txt}"
    else:
        lag_txt = f" Satellite data has a {lag}-day lag." if lag is not None else ""
        pct = f" (surface {round(top * 100)}%, root zone {round(root * 100)}%)" if top is not None and root is not None else ""
        spoken = f"{prefix}Soil moisture in {ctx.district_name} is {cat} and {trend}{pct}.{lag_txt}"
    return TurnPlan(spoken_text=spoken.strip(), advisory_card=card, topic="soil")


def _build_stage_plan(ctx: FarmContext) -> TurnPlan:
    lang = ctx.language
    adv = ctx.advisory
    if not adv:
        return _build_unavailable_plan(ctx)
    card = build_advisory_card(ctx)
    stage = adv.get("stage") or {}
    stage_name = stage.get("name") or ""
    das = stage.get("daysAfterSowing")
    timing_note = str((adv.get("decisions") or {}).get("timingNote") or "")
    prefix = _demo_prefix(ctx)
    if lang == "mr":
        spoken = f"{prefix}तुमचे पीक पेरणीनंतर {das} व्या दिवशी '{stage_name}' अवस्थेत आहे. {timing_note}"
    elif lang == "hi":
        spoken = f"{prefix}आपकी फसल बुवाई के {das}वें दिन '{stage_name}' अवस्था में है। {timing_note}"
    else:
        spoken = f"{prefix}Your crop is in the {stage_name} stage (day {das} after sowing). {timing_note}"
    return TurnPlan(spoken_text=spoken.strip(), advisory_card=card, topic="stage")


def _opt_float(val: Any) -> float | None:
    if isinstance(val, (int, float)) and not isinstance(val, bool):
        return float(val)
    return None


def _opt_int(val: Any) -> int | None:
    if isinstance(val, (int, float)) and not isinstance(val, bool):
        return int(round(val))
    return None
