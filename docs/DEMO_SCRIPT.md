# KisanMitra — 2-Minute Live Demo Script

**Target Duration:** 120 seconds  
**Recommended Setup:** Open `http://localhost:5173/` (or production URL) in mobile viewport (`390×844` or Chrome DevTools Device Mode). Keep `Demo` ready in one tap if venue Wi-Fi drops.

---

## 0:00 – 0:20 | Problem & User Insight (20s)
**Say:**
> "Smallholder farmers in Maharashtra make high-stakes irrigation and spraying decisions every week—often losing money to unexpected rain after spraying or watering before showers—because weather apps show raw numbers, not crop-stage actions in spoken Marathi or Hindi. KisanMitra is an offline-first, no-login PWA built for low-bandwidth rural phones with strict responsible-AI guardrails."

**Do:** Show the opening Onboarding screen (`/onboarding`). Point out the **Language Switcher** (`English / हिन्दी / मराठी`), plain-language **local-only consent** (no account/password), and the **one-tap Demo Mode** button at the top.

---

## 0:20 – 0:45 | One-Tap Setup + Live Local Weather & Satellite Soil (25s)
**Do:**
1. Tap **One-Tap Demo (Dhule Cotton Farmer)** (or select Dhule + Cotton + Consent -> **Save & Open Home**).
2. Switch language to **मराठी** in the top header and toggle **High Contrast** briefly to show outdoor sunlight accessibility.

**Say:**
> "With one tap, a Dhule cotton farmer sees today's Open-Meteo 7-day rain bar with an uncertainty badge, NASA POWER satellite soil moisture gauge—explicitly disclosing its satellite processing lag—and any heavy rain or heat alert banners."

---

## 0:45 – 1:15 | Explainable Crop Advisory + Voice Q&A (30s)
**Do:**
1. Tap **Advisory** in the bottom nav (`/advisory`).
2. Tap **Today / This Week** toggle, then expand **"Why this advice"** on the irrigation/spray action to reveal the exact rainfall mm, soil category, and crop-stage day with source and date.
3. Tap **Listen** to trigger native Marathi/Hindi read-aloud (`speechSynthesis`).
4. In **Ask in Your Voice**, tap the pulsing mic (or quick question chip `"Should I irrigate?"`) to show live transcript and a short 3-sentence grounded response.

**Say:**
> "Rule thresholds are deterministic per crop—Gemini never invents numbers and only translates verified rule outputs into simple village Marathi or Hindi. Every action shows exact data evidence, source, date, one-sentence uncertainty, and a confirmation reminder."

---

## 1:15 – 1:35 | Preliminary Photo Triage & Expert Referral (20s)
**Do:**
1. Tap **Photo** (`/photo`). Upload/capture a crop leaf image (note client-side compression badge for 2G/3G networks) and tap **Run Preliminary Check**.
2. Point to the **"Preliminary aid — NOT a diagnosis"** banner, calibrated confidence bars, and the always-visible **KVK & Kisan Call Centre `1800-180-1551`** referral button.

**Say:**
> "Photo triage is intentionally non-diagnostic: blurry or non-plant photos ask for a retake, results show calibrated possibilities rather than prescriptions, and farmers always get a one-tap call to their local KVK or Kisan Call Centre."

---

## 1:35 – 1:50 | Offline Persistence, Crop Calendar & WhatsApp Share (15s)
**Do:**
1. Open **Calendar** (`/calendar`) to show the visual growth stage timeline.
2. Open **Saved** (`/saved`), switch browser to **Offline**, show the **Offline Mode** banner while saved advisories and photo checks continue opening, and tap **Share on WhatsApp** (`wa.me`).

---

## 1:50 – 2:00 | Responsible Design, Impact & Scale (10s)
**Do:** Quick glance at **Impact** (`/impact` bar charts + Export JSON) and **About** (`/about` data sources + `Withdraw Consent & Delete All Data`).

**Say:**
> "Zero server tracking, one-tap data deletion, and an agronomy validation checklist ready for KVKs and FPOs to license at scale while keeping the core farmer app free."

---

## Contingency Plan (Zero Wi-Fi / No API Key)
- Tap **Demo** on any screen -> preloads **Dhule Cotton**, **Nashik Onion**, or **Latur Soybean** completely offline from browser state.
- If live server runs without `GEMINI_API_KEY`, `/api/advisory`, `/api/triage`, and `/api/ask` automatically serve deterministic multilingual responses with zero errors.
