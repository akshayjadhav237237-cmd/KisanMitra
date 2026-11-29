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
