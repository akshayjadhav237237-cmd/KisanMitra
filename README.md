# KisanMitra

**KisanMitra** is a multilingual, mobile-first, low-bandwidth Progressive Web App (PWA) designed for Indian smallholder farmers (**PS03 — Localized Farm Decision Support**). It brings together hyper-local 7-day weather forecasts, satellite root-zone soil moisture, stage-aware crop rules for 8 Indian crops, preliminary crop photo triage, voice Q&A in **English, Hindi (हिन्दी), and Marathi (मराठी)**, offline persistence, and strict Responsible Design safeguards.

---

## Key Capabilities & PS03 Alignment

- **Localized Onboarding Without Accounts**: Choose language (`en`, `hi`, `mr`), auto-detect GPS or pick from 25 Indian agricultural districts (default: **Dhule, Maharashtra**), select primary crop & sowing date, and review plain-language local-storage consent.
- **Weather & Satellite Soil Moisture Dashboard**:
  - **Open-Meteo 7-Day Forecast**: Rainfall (mm & %), min/max temperature, wind speed, humidity, and a transparent deterministic confidence badge (`high` / `medium` / `low`).
  - **NASA POWER AG Soil Wetness (`GWETTOP`, `GWETROOT`)**: Surface and root-zone wetness indices (`dry` / `moderate` / `wet`), drying/stable/wetting trend, and explicit satellite processing-lag disclosure (`lagDays` + `lagNote`).
- **Stage-Specific Crop Advisories (8 Crops)**:
  - Supports **Cotton, Soybean, Wheat, Maize, Bajra, Onion, Jowar, and Gram** via deterministic agronomic rule files (`/server/rules/<crop>.json`).
  - Optionally uses Google Gemini (`@google/genai` Interactions API) on the server to rewrite deterministic rule decisions into natural, spoken-friendly language without altering agronomic decisions or inventing numbers.
- **Voice & Text Q&A (`en-IN`, `hi-IN`, `mr-IN`)**: Tap-to-speak Web Speech API (`SpeechRecognition` + `speechSynthesis`) with automatic text-input fallback on unsupported browsers.
- **NEW — Real-Time Live Voice Agent (Voqalize — Developers Assemble Hackathon)**: Self-hosted Python `voqalize-agent-sdk` brain + `@voqalize/client-transport` WebRTC live call UI in **English, Hindi, and Marathi**, grounded strictly in KisanMitra's live Open-Meteo, NASA POWER, and deterministic crop-rule APIs. See the dedicated hackathon section below.
- **Preliminary Crop Photo Check**: Client-side Canvas compression (`<= 1024px`, JPEG `0.75`) for rural low-bandwidth uploads, returning preliminary possible issues with confidence scores, safe general hygiene steps, and mandatory expert referral.
- **Crop Calendar & Field Reminders**: Editable stage timelines across all 8 crops with Browser Notification API + persistent in-app reminder fallback.
- **Offline-First & Shareable**: Custom Service Worker (`/public/sw.js`) + IndexedDB (`kisanmitra-db` across 8 object stores) + one-tap WhatsApp / Web Share formatted advisory summaries.
- **3 Built-in Demo Profiles**: Instant offline/cached exploration via the header **Demo** toggle for **Dhule Cotton (Day 48)**, **Nashik Onion (Day 38)**, and **Latur Soybean (Day 55)**.

---

## Tech Stack & Architecture

```text
KisanMitra/
├── public/
│   ├── manifest.webmanifest      # Installable PWA metadata
│   ├── sw.js                     # Offline app-shell & weather/soil cache
│   └── icons/                    # PWA app icons
├── src/
│   ├── types/contract.ts         # Shared TypeScript interfaces
│   ├── context/AppContext.tsx    # Profile, weather/soil/advisory, demo mode, a11y state
│   ├── i18n/locales/{en,hi,mr}.json
│   ├── data/
│   │   ├── locations.ts          # 25 districts + KVK names + Haversine lookup
│   │   ├── cropCalendar.json     # 8-crop stage timelines & tasks
│   │   └── demoData.ts           # 3 smallholder demo bundles (en/hi/mr, isDemo: true)
│   ├── lib/
│   │   ├── db.ts                 # IndexedDB (idb) wrapper for 8 stores
│   │   ├── api.ts                # Typed API client with demo & offline fallbacks
│   │   ├── imageCompress.ts      # Client-side image resize/compression
│   │   └── reminders.ts          # Notification API + local reminder fallback
│   ├── hooks/useSpeech.ts        # SpeechRecognition + speechSynthesis hook
│   ├── components/               # Layout, DemoBanner, OfflineBanner, VoiceAssistant, ShareButton, etc.
│   └── pages/                    # Onboarding, Home, Advisory, Photo, Calendar, Saved, Impact, About
└── server/
    ├── index.js                  # Express entrypoint (PORT=3001)
    ├── rules/*.json              # Deterministic agronomic rules for 8 crops
    ├── routes/                   # /api/weather, /api/soil, /api/advisory, /api/triage, /api/ask
    └── services/                 # geminiClient (@google/genai), weatherService, soilService, etc.
```

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, `i18next`, `idb`, `lucide-react`.
- **Backend**: Node.js (ESM) + Express (`PORT=3001`), stateless APIs with 30-minute in-memory coordinate caches (rounded to 2 decimal places).
- **AI**: `@google/genai` (`client.interactions.create`, configurable `GEMINI_MODEL` defaulting to `gemini-3.8-flash`, `store: false`) invoked strictly server-side.
- **External Open Data**: Open-Meteo Forecast API & NASA POWER Daily AG API (neither requires an API key).

---

## Prerequisites & Environment Setup

- **Node.js**: `20+`
- **npm**: `10+`

### Environment Variables (`server/.env`)

Copy the example environment file before starting:

```bash
cp server/.env.example server/.env
```

On Windows PowerShell:

```powershell
Copy-Item server\.env.example server\.env
```

Edit `server/.env`:

```env
PORT=3001
GEMINI_API_KEY=
```

> **Works Without a Gemini Key:** `GEMINI_API_KEY` is optional. Open-Meteo weather forecasts, NASA POWER soil moisture, all 8 deterministic crop-rule advisories, Crop Calendar, Offline Saved Packs, Demo Mode, and deterministic fallbacks for `/api/advisory`, `/api/triage`, and `/api/ask` (`usedFallback: true`) all work cleanly even when `GEMINI_API_KEY` is blank.
>
> **Security Note:** Never put `GEMINI_API_KEY` in `src/` or any `VITE_*` variable; it is read exclusively on the Express server.

---

## Install & Run Commands

1. **Install all client and server dependencies:**
   ```bash
   npm run install:all
   ```

2. **Start development mode (Vite client + Express server concurrently):**
   ```bash
   npm run dev
   ```
   - Frontend (Vite): `http://localhost:5173` (proxies `/api/*` to `http://localhost:3001`)
   - Backend (Express): `http://localhost:3001` (health check: `GET /api/health`)

3. **Type-check & lint:**
   ```bash
   npm run typecheck
   npm run lint
   ```

4. **Production build & preview:**
   ```bash
   npm run build
   npm run preview
   ```

---

## Responsible Design Principles Built Into KisanMitra

1. **No Definitive Diagnosis**: Photo triage displays a prominent *"Preliminary visual aid only — NOT a diagnosis"* banner, lists possible issues with confidence scores, offers only safe general hygiene steps, and avoids chemical dosage prescriptions.
2. **No Guaranteed Yield or Savings Claims**: Local usage counters and optional savings notes are explicitly labeled as anonymized, self-reported device logs rather than promised outcomes.
3. **Full Source, Date & Uncertainty Transparency**: Every advisory surfaces Open-Meteo forecast dates, NASA POWER observation dates + satellite lag (`lagDays` / `lagNote`), draft rule validation metadata (`validatedBy`), and plain-language confidence levels (`high` / `medium` / `low`).
4. **Always Offer a Human Expert Referral**: Advisories, photo checks, and Q&A answers display local Krishi Vigyan Kendra (KVK) guidance alongside the toll-free **Kisan Call Centre (`1800-180-1551`)**.
5. **Privacy-by-Design & Consent Control**: Zero accounts or logins. Profiles, saved items, reminders, and feedback live only in browser IndexedDB (`kisanmitra-db`). Users give explicit consent during onboarding and can clear all local storage in one tap on the **About** page.
6. **Accessible by Default**: `>= 48px` touch targets, icon + label navigation, `A+` Large Text toggle, High-Contrast sunlight mode, and one-tap spoken read-aloud in English, Hindi, and Marathi.

---

## 2-Minute Live Demo Script

Use this script for a live walkthrough (works both online and offline via Demo Mode):

- **`0:00 – 0:20` | Onboarding & Demo Mode Toggle**
  - Open `http://localhost:5173`. Show the language switcher (`English` / `हिन्दी` / `मराठी`), GPS + offline district selector, and plain-language consent notice.
  - Tap the **Demo** pill in the top header to enter **Demo Mode** (`DEMO MODE — Sample Cached Data (Not Live Field Data)`), starting on **Dhule — Cotton (Day 48)**.
  - Briefly toggle **Nashik — Onion (Day 38)** (high-wind spray caution) and **Latur — Soybean (Day 55)** (heavy rain watch & fungal-risk caution), or switch language to **मराठी / हिन्दी** to show full localization.

- **`0:20 – 0:40` | Home Weather & Satellite Soil Moisture**
  - On **Home (`/`)**, highlight the 7-day Open-Meteo forecast with uncertainty badge and the NASA POWER surface/root-zone soil wetness card displaying the explicit **processing lag disclosure** (`3-day lag`).

- **`0:40 – 1:00` | Crop Advisory + Read Aloud & Share**
  - Open **Advisory (`/advisory`)**. Point out the deterministic decision pills (**Hold Irrigation**, **Spray Caution**, **Heavy Rain Watch**), checklist actions, **Sources & Uncertainty** breakdown, **KVK / `1800-180-1551`** referral, tap **Listen** (`speechSynthesis`), and tap **Share Advisory** to show WhatsApp-ready summary formatting.

- **`1:00 – 1:20` | Voice / Text Query (`/api/ask`)**
  - Open the Voice Assistant on Home or Advisory. Tap the mic (or pick a sample question) to see a concise, spoken-friendly response grounded strictly in current weather/soil numbers with expert confirmation guidance.

- **`1:20 – 1:35` | Photo Triage (`/photo`)**
  - Open **Photo (`/photo`)**, select or upload a crop leaf image (showing client-side compression info), and run a preliminary check. Highlight the *"Preliminary visual aid only — NOT a diagnosis"* banner, confidence bars, and KVK referral.

- **`1:35 – 1:48` | Offline Saved & Crop Calendar (`/saved`, `/calendar`)**
  - Visit **Calendar (`/calendar`)** to inspect stage tasks and local reminders, then **Saved (`/saved`)** to demonstrate offline-ready saved advisories and action check-offs (toggle browser Offline mode in DevTools to verify zero blank screens).

- **`1:48 – 2:00` | Local Impact & One-Tap Data Deletion (`/impact`, `/about`)**
  - Open **Impact (`/impact`)** to show anonymized local self-reported counters + JSON export, and finish on **About (`/about`)** demonstrating **Withdraw Consent & Delete All Data** for full farmer privacy control.

---

## Developers Assemble Hackathon (CommunityX × Voqalize) — Real-Time Voice AI

**Submission Branch:** `feat/voqalize-voice-agent`  
**Hackathon Due:** January 9, 2027 at 11:30 PM IST  
**Hackathon Details & Draft Post:** [docs/HACKATHON_SUBMISSION.md](docs/HACKATHON_SUBMISSION.md)

### What Is New vs. Existing KisanMitra Code

| Layer | Existing KisanMitra (Pre-Hackathon) | New for Developers Assemble (Voqalize) |
|---|---|---|
| Frontend | React 19 PWA, 8 pages, Demo Mode, IndexedDB, Web Speech fallback (`VoiceAssistant.tsx`) | Floating [VoqalizeVoiceButton.tsx](src/components/VoqalizeVoiceButton.tsx), lazy-loaded [VoqalizeVoiceModal.tsx](src/components/VoqalizeVoiceModal.tsx), [useVoqalizeSession.ts](src/hooks/useVoqalizeSession.ts) (`@pipecat-ai/client-js` + `@voqalize/client-transport@0.6.0`), `/api/voice` excluded from [sw.js](public/sw.js) |
| Backend API | `/api/weather`, `/api/soil`, `/api/advisory`, `/api/triage`, `/api/ask`, 8 deterministic rule JSONs | [server/routes/voice.js](server/routes/voice.js), [server/services/voqalizeService.js](server/services/voqalizeService.js), opt-in `deterministicOnly` flag in `POST /api/advisory` (default `false`; web UI unchanged), Vercel Services config in [vercel.json](vercel.json) |
| Voice Brain | None (previously browser Web Speech API only) | Self-hosted Python brain (`voice-brain/`) using pinned `voqalize-agent-sdk==0.19.0`, dual-mode (`cortex` relay / `inbound` FastAPI WSS), [Dockerfile](voice-brain/Dockerfile), conformance test suite ([test_kisanmitra_brain.py](voice-brain/tests/test_kisanmitra_brain.py)) |

### Voqalize Architecture

```text
Browser (React PWA + @voqalize/client-transport@0.6.0)
  ├── POST /api/voice/start  ──▶  Express / Vercel Backend (holds VOQALIZE_SECRET_KEY)
  │                                  └── POST https://signal.voqalize.com/api/v1/sessions.connect
  │                                      (config: tts.voice, tts.language, stt.languageTag, record: false)
  └── WebRTC audio + RTVI data channel  ◀──▶  Voqalize Runtime
                                                   └── Cortex Relay (wss://cortex.prod.voqalize.com/agent)
                                                         └── Python KisanMitraBrain (voqalize-agent-sdk==0.19.0)
                                                               ├── GET /api/weather (Open-Meteo)
                                                               ├── GET /api/soil (NASA POWER + lagDays)
                                                               ├── POST /api/advisory (deterministicOnly: true)
                                                               └── ui-command: show_advisory_card / show_data_notice / show_followup_prompt
```

### Live Catalog Verification (`en`, `hi`, `mr`)
Verified directly against `GET https://app.voqalize.com/api/v1/catalog.get` on January 1, 2027:
- **STT Languages confirmed (`stt: true`):** `en` (English), `hi` (Hindi), `mr` (Marathi)
- **Voices supporting all 3 locales:** 9 `aurivox-1/*` voices (default: `aurivox-1/aditya`)
- **Note on SDK runtime:** `@voqalize/agent-sdk@0.1.0` requires Node `>=26.15.1` (local Node is `v24.13.1`), so the self-hosted brain runs on `voqalize-agent-sdk==0.19.0` with Python `3.13`.

### Local Setup for Voqalize Voice Brain

1. **Install Python dependencies (via `uv`):**
   ```bash
   cd voice-brain
   uv venv --python 3.13
   uv pip install -r requirements.txt
   cp .env.example .env
   ```
2. **Configure server secrets (never commit `.env`):**
   - `server/.env`: `VOQALIZE_SECRET_KEY=sk_...`, `VOQALIZE_AGENT_ID=...`, `VOQALIZE_VOICE=aurivox-1/aditya`
   - `voice-brain/.env`: `VOQALIZE_CORTEX_URL=wss://cortex.prod.voqalize.com/agent`, `VOQALIZE_AGENT_SECRET=sk_...`, `KISANMITRA_API_BASE_URL=http://localhost:3001`
3. **Run all 3 services locally:**
   - Express API: `npm run dev:server` (`http://localhost:3001`)
   - Vite client: `npm run dev:client` (`http://localhost:5173`)
   - Python Voqalize brain (Cortex):
     ```bash
     cd voice-brain && PYTHONPATH=. .venv/Scripts/python -m kisanmitra_brain.server --mode cortex
     ```
4. **Run Voqalize conformance & scenario tests:**
   ```bash
   cd voice-brain && PYTHONPATH=. .venv/Scripts/pytest -v tests/test_kisanmitra_brain.py
   ```

### Live Test Results & Verified Metrics (Jan 1, 2027)
- **Python `voqalize.conformance` + scenario suite (`6 passed in 48.86s`):** official wire conformance suite, Marathi Dhule cotton irrigation + `"का?"` follow-up, barge-in heard-truth (`on_finalize`), missing-context follow-up, provider-unavailable (no invented readings), pest/pesticide safety refusal, demo labeling, mid-call language switch (`language_switched`), and bad-token JWT rejection.
- **Live local Express API + real Open-Meteo + real NASA POWER:** `POST /api/advisory` with `deterministicOnly: true` returned in **`58 ms`** (down from `30,407 ms` when an unreachable/slow LLM rewrite timed out twice).
- **Real end-to-end Voqalize WebRTC session (`14f870f6-0cc9-4220-a98b-a5ac53f20f5e`):**
  - Agent verified via Voqalize MCP (`stage: "embedded"`, `brain_verified_at` set, `getting_started.done: true`).
  - Official `get_call_record` results:
    - Turn 1 (Marathi greeting): `outcome: "spoken"`, `streaming_ms: 29.2 ms`
    - Turn 2 (`"उद्या कापसाला पाणी द्यावे का?"`): `show_advisory_card` action at **`41.2 ms`**, speech start **`71.7 ms`**, TTS first audio byte (`UnitTTFA`) **`302.3 ms`**, `outcome: "spoken"`
    - Turn 3 (`"का?"`): action at **`33.6 ms`**, speech start **`68.6 ms`**, TTS first audio byte (`UnitTTFA`) **`256.0 ms`**, `outcome: "spoken"`
- **Frontend build checks:** `npm run typecheck`, `npm run lint`, and `npm run build` all exited `0` (lazy-loaded `VoqalizeVoiceModal` chunk: `74.66 kB` gzip; initial bundle: `102.40 kB` gzip).

### Known Limitations & Honest Disclosure
1. **Persistent free-tier brain hosting blocker (verified Jan 2, 2027):** No major cloud provider currently offers a genuinely free, no-credit-card, never-sleeping persistent Python outbound-WebSocket worker. Render Free Web Service requires no card and supports `BRAIN_MODE=hybrid` (`/health` + background Cortex via [Dockerfile](voice-brain/Dockerfile) and [render.yaml](render.yaml)), **but sleeps after 15 minutes of inactivity (~50 s cold start)** — it is **not** always online. Hugging Face Spaces free Docker compute is restricted/48 h sleep; Fly.io, Oracle Cloud Always Free, and GCP require a card; Koyeb deprecated its free tier for new sign-ups. While the brain runs on the developer machine for live demos, stopping/sleeping that machine disconnects Cortex until deployed to a persistent container host.
2. **Abuse protection scope:** `POST /api/voice/start` enforces per-IP rate limiting (`4 / 10 min`), rolling 24 h cap (`20 / 24 h`), `Origin` validation (HTTP `403` on unknown origins), and a `16 KiB` demo payload cap (HTTP `413`). Because Vercel serverless instances do not share process memory, these counters are best-effort per warm instance — pair them with Voqalize workspace credit limits for hard account-wide caps.
3. **Live WebRTC test input:** Automated end-to-end verification drove the real Voqalize WebRTC session via `client.sendText(...)` (with real `aurivox-1/aditya` Marathi TTS synthesis metrics confirmed via `get_call_record`). Live human microphone STT accuracy in noisy outdoor conditions across Marathi, Hindi, and English must be verified directly with a real mic.
4. **Optional Gemini rewrite latency:** With `GEMINI_API_KEY` set in an environment where Gemini calls time out or throttle, `/api/advisory` falls back deterministically after retrying (~30 s). The voice brain passes `deterministicOnly: true` (~58 ms) to avoid stalling live calls.
5. **Agronomy validation:** Crop rule JSONs remain explicitly marked as draft heuristics pending local ICAR/MPKV agronomy officer sign-off. Always confirm major decisions with KVK / Kisan Call Centre (`1800-180-1551`).
6. **Eligibility transparency:** Developers Assemble (CommunityX × Voqalize) explicitly permits enhancing an existing project you started with new original Voqalize agent capabilities. All pre-hackathon KisanMitra code is documented separately above and in [docs/HACKATHON_SUBMISSION.md](docs/HACKATHON_SUBMISSION.md).

### Public Deployment & Security
- **Live Vercel URL:** https://kisanmitra-coral.vercel.app (frontend + same-origin Express API via Vercel Services; `VOQALIZE_SECRET_KEY`, `VOQALIZE_AGENT_ID`, and `VOQALIZE_VOICE` stored as encrypted Vercel Secrets)
- **On-Demand Brain Warm-Up:** `GET /api/voice/brain-health` and `POST /api/voice/wake` (configured via optional `VOQALIZE_BRAIN_HEALTH_URL`, e.g., `https://kisanmitra-voice-brain.onrender.com/health`). When configured, the UI displays a localized warm-up indicator (`warming`, bounded 5 attempts × 10 s) and **never calls `/api/voice/start` until the remote brain reports `ready`**, avoiding wasted Voqalize credits on cold-start failures. No background keep-alive pings are used.
- **Voqalize Playground (`test_url`):** https://app.voqalize.com/agents/06b37eb4-c947-71f3-8000-d015a9844d39/playground?o=06b37eb4-50fc-7544-8000-bbbc61cd689f
- **Account-Wide Free-Credit Protection:** Prepaid free credits only (`1,989` credits remaining as of Jan 2, 2027, `auto_topup: false`, `can_top_up: false`, expires `2027-07-01`) plus per-IP/daily limits in Express.
- **Security tests:** `node --test server/tests/voqalizeService.test.js` (`6/6 passed` — per-IP limit, 24 h cap, origin check, secret hygiene/`503`, `413` payload cap, unmonitored brain health)
- **Live production checks:** `GET /api/voice/status` returns active `protection` config and `hardSpendCap`; cross-origin `POST /api/voice/start` from `https://evil.example.com` returns HTTP `403`.
