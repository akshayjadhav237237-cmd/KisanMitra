# KisanMitra — Pitch Deck (Slide-by-Slide Content)

---

### Slide 1: Title
**KisanMitra — Localized Farm Decision Support**  
*Voice-first, offline-ready, responsible AI co-pilot for Indian smallholder farmers*  
- Track: Nerds Room Hackathon PS03 (Localized Farm Decision Support)  
- Stack: Offline PWA (React + IndexedDB) · Open-Meteo · NASA POWER · Rule-Grounded Gemini

---

### Slide 2: The Problem (Real Smallholder Pain Points)
- **Wasted sprays & mistimed irrigation:** Smallholders frequently lose ₹2,000–₹5,000 per spray cycle when unpredicted rain washes away inputs or irrigate hours before rainfall.
- **Data without decisions:** Generic weather apps show raw temperatures and icons, not crop-stage-specific *"irrigate vs hold"* or *"spray window"* guidance.
- **Language, literacy & connectivity barriers:** Rural 2G/3G drops, small fonts, glare in sunlit fields, and English/jargon-heavy interfaces exclude older farmers.
- **Unsafe AI chatbots:** Unconstrained LLMs hallucinate rainfall numbers, invent pesticide dosages, and offer dangerous overconfident "diagnoses."

---

### Slide 3: User Insight
- Farmers don't want another dashboard—they want **one clear action in their mother tongue**, spoken aloud, backed by **why** (`"Wait — 18 mm rain expected tomorrow"`).
- Trust requires **honesty about uncertainty** (forecast spread + satellite lag) and **connection to trusted local humans** (Krishi Vigyan Kendra / Kisan Call Centre `1800-180-1551`), not replacing agronomists.
- Farmers distrust sign-ups and data collection—**no-account local-first storage** removes friction immediately.

---

### Slide 4: Solution — KisanMitra
A mobile-first multilingual PWA (**Marathi, Hindi, English**):
1. **30-Second No-Login Onboarding:** Language, GPS/district fallback (default Dhule), 8 local crops, sowing date, plain-language local consent.
2. **Weather + Satellite Soil Fusion:** Open-Meteo 7-day forecast + NASA POWER root/surface wetness (`GWETTOP`/`GWETROOT`).
3. **Rule-Grounded Advisory + Spoken Summary:** Deterministic crop-stage JSON rules decide; Gemini translates strictly without inventing numbers.
4. **Preliminary Photo Triage:** Client-compressed leaf photos screened with strict JSON, quality/retake checks, confidence bars, and KVK referral.
5. **Voice Q&A + Crop Calendar + Offline Saved & WhatsApp Share:** Works in low connectivity and saves history in IndexedDB.

---

### Slide 5: Live Demo Walkthrough
*(Paired with `docs/DEMO_SCRIPT.md`)*
- Onboarding / One-tap Dhule Cotton Demo -> Home soil gauge, rain bar & heat/rain alert banners -> Advisory **"Why this advice"** evidence & **Today / This Week** toggle -> Marathi voice read-aloud & mic Q&A -> Photo triage retake & preliminary safety flow -> Offline Saved + WhatsApp share.

---

### Slide 6: Technical & Responsible AI Innovation
- **Deterministic First, LLM Second:** Agronomic thresholds live in auditable JSON (`/server/rules/*.json`) with explicit `validatedBy` expert sign-off metadata; Gemini only rewrites grounded outputs (`store: false`, configurable `GEMINI_MODEL`).
- **Lag-Aware Satellite Handling:** Automatically looks back 14 days in NASA POWER to skip `-999` satellite assimilation gaps and discloses exact `lagDays` to the farmer.
- **Low-Bandwidth Engineering:** Client-side iterative Canvas JPEG compression, Service Worker app-shell/API caching, route code-splitting, and zero-network Demo fallback.

---

### Slide 7: Impact Tracking (Local & Honest)
- Tracks **local, anonymized self-reported usage**: advisories viewed, actions marked done, voice queries, photo checks, KVK referrals shown, helpfulness feedback (`Yes/No`), and optional input-saved notes.
- **No fabricated ROI claims:** All impact screens explicitly label metrics as self-reported local estimates exportable as JSON for pilot evaluations.

---

### Slide 8: Sustainability & SaaS Business Model
- **Individual Farmers — Free Forever:** Zero ads, zero paywall, zero login barrier for smallholders.
- **B2B / Institutional SaaS Licensing:**
  - **FPOs (Farmer Producer Organizations) & Cooperatives:** Per-member/year dashboard licensing (anonymized aggregate advisory trends, custom FPO input-calendar packs, verified expert rule pushes).
  - **Agri-Input Retailers & NGOs:** White-label localized extension companion with KVK-approved advisories.
  - **State Agri-Extension / KVK Partnerships:** Sponsored regional crop packs for Maharashtra/MP/Karnataka districts.

---

### Slide 9: Responsible Design Guardrails
- **No definitive diagnosis** (preliminary photo banner + quality/retake gate + low-confidence fallback).
- **No guaranteed yield or savings claims** (prompt constraints + UI disclaimers).
- **Full provenance on every advisory** (source + date + 1-line uncertainty + `validatedBy` + KVK `1800-180-1551`).
- **Privacy by architecture** (IndexedDB on-device, `store: false` on Gemini, stateless Express, one-tap `Delete All Data`).

---

### Slide 10: Roadmap
- **Phase 1 (Weeks 1–4):** Field interviews in Dhule, Nashik & Latur using our Marathi guide + KVK agronomist sign-off on all 8 crop rule JSONs.
- **Phase 2 (Months 2–3):** FPO pilot with 200 cotton/onion/soybean growers; mandi price alerts & Marathi WhatsApp bot opt-in.
- **Phase 3 (Months 4–6):** Regional expansion (Kannada, Gujarati, Telugu), soil-health-card OCR import, and FPO multi-tenant rule management.

---

### Slide 11: Team & Ask
- **Built for Nerds Room Hackathon PS03**
- **Next Milestones Seeking Mentorship/Partners:**
  1. KVK / ICAR agronomist review of `server/rules/*.json`
  2. Pilot introduction to a Maharashtra FPO (Dhule / Nashik / Latur)
  3. Field usability testing on sub-₹8,000 Android phones in rural networks
