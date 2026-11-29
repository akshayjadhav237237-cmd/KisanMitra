# KisanMitra — Engineering & Responsible Design Guide

KisanMitra is a multilingual, mobile-first Progressive Web App (PWA) for small farmers providing localized farm decision support (weather, NASA POWER satellite soil moisture, crop-rule + Gemini advisories, preliminary photo triage, crop calendar, voice Q&A, offline persistence, and local impact tracking).

## Tech Stack

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 (`@tailwindcss/vite`)
- **Offline / PWA**: Custom Service Worker (`/public/sw.js`), Web App Manifest (`/public/manifest.webmanifest`), IndexedDB via `idb`
- **i18n**: `i18next` + `react-i18next` (`en`, `hi`, `mr`)
- **Voice**: Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition` + `speechSynthesis`), locales `mr-IN`, `hi-IN`, `en-IN`
- **Backend**: Node.js (ESM) + Express (`server/`)
- **AI**: Google Gemini API via official `@google/genai` SDK (`interactions.create`, model from `GEMINI_MODEL`, default `gemini-3.8-flash`, `store: false`), key loaded strictly on server from `server/.env` (`GEMINI_API_KEY`)
- **Weather Data**: Open-Meteo Forecast API (no API key)
- **Soil Moisture Data**: NASA POWER Daily AG API (`GWETTOP`, `GWETROOT`, no API key)

## Folder Map

```text
KisanMitra/
├── CLAUDE.md
├── README.md
├── package.json                  # Frontend + workspace orchestrator scripts
├── index.html
├── vite.config.ts                # Vite + Tailwind v4 + /api proxy -> :3001
├── tsconfig.json
├── public/
│   ├── manifest.webmanifest
│   ├── sw.js                     # Offline app-shell & weather/soil cache
│   └── icons/
│       ├── icon-192.svg
│       └── icon-512.svg
├── docs/
│   ├── CONTRACT.md               # Single source of truth: schemas, types, routes, DB, i18n
│   └── ASSUMPTIONS.md            # Documented architectural & domain assumptions
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css                 # Tailwind + high-contrast & large-text accessibility tokens
│   ├── types/
│   │   └── contract.ts           # Shared TypeScript interfaces matching CONTRACT.md
│   ├── context/
│   │   └── AppContext.tsx        # Profile, weather/soil/advisory state, demo mode, a11y prefs
│   ├── i18n/
│   │   ├── index.ts
│   │   └── locales/
│   │       ├── en.json
│   │       ├── hi.json
│   │       └── mr.json
│   ├── lib/
│   │   ├── api.ts                # Typed API client with offline & demo fallback
│   │   ├── db.ts                 # IndexedDB (idb) wrapper for all 8 stores
│   │   ├── imageCompress.ts      # Client-side image resize/compression before upload
│   │   └── reminders.ts          # Notification API + in-app reminder fallback
│   ├── hooks/
│   │   └── useSpeech.ts          # SpeechRecognition + speechSynthesis hook
│   ├── data/
│   │   ├── locations.ts          # District coordinates (default: Dhule, Maharashtra)
│   │   ├── cropCalendar.json     # 8-crop stage timelines & tasks
│   │   └── demoData.ts           # 3 farmer profiles + cached sample API payloads
│   ├── components/
│   │   ├── Layout.tsx            # Header, accessibility toggles, offline/demo banners, bottom nav
│   │   ├── LanguageSwitcher.tsx
│   │   ├── OfflineBanner.tsx
│   │   ├── DemoBanner.tsx
│   │   ├── VoiceAssistant.tsx
│   │   ├── ShareButton.tsx
│   │   └── AdvisoryFeedback.tsx
│   └── pages/
│       ├── Onboarding.tsx
│       ├── Home.tsx
│       ├── Advisory.tsx
│       ├── Photo.tsx
│       ├── Calendar.tsx
│       ├── Saved.tsx
│       ├── Impact.tsx
│       └── About.tsx
└── server/
    ├── package.json
    ├── .env.example
    ├── index.js                  # Express entrypoint (PORT=3001)
    ├── rules/                    # Deterministic per-crop agronomic rule JSONs (8 crops)
    │   ├── cotton.json
    │   ├── soybean.json
    │   ├── wheat.json
    │   ├── maize.json
    │   ├── bajra.json
    │   ├── onion.json
    │   ├── jowar.json
    │   └── gram.json
    ├── routes/
    │   ├── weather.js
    │   ├── soil.js
    │   ├── advisory.js
    │   ├── triage.js
    │   └── ask.js
    └── services/
        ├── geminiClient.js       # @google/genai Interactions API wrapper
        ├── weatherService.js
        ├── soilService.js
        ├── advisoryService.js
        ├── triageService.js
        └── askService.js
```

## Run Commands

- **Install all dependencies**: `npm run install:all` (installs root client + `server/` dependencies)
- **Run dev (client + server concurrently)**: `npm run dev`
  - Client (Vite): `http://localhost:5173` (proxies `/api/*` to `http://localhost:3001`)
  - Server (Express): `http://localhost:3001`
- **Run server only**: `npm run dev:server`
- **Run client only**: `npm run dev:client`
- **Type check**: `npm run typecheck`
- **Lint**: `npm run lint`
- **Production build**: `npm run build`
- **Run production server + built client check**: `npm run preview`

## Coding Rules

1. **Contract-first**: Follow `/docs/CONTRACT.md` strictly for all endpoint URLs, request/response shapes, TypeScript interfaces, IndexedDB store names, and i18n key namespaces.
2. **Server-only Secrets**: `GEMINI_API_KEY` lives strictly in `server/.env`. Never read or bundle `GEMINI_API_KEY` in `src/` or `VITE_*` variables.
3. **Current Gemini SDK Only**: Use `@google/genai` with `client.interactions.create({ model: getGeminiModel(), store: false, ... })` (configured via `GEMINI_MODEL`, defaulting to `gemini-3.8-flash`). Never use deprecated `@google/generative-ai` or deprecated `gemini-1.5-*`/`gemini-2.0-*`/`gemini-2.5-*` models.
4. **No Hallucinated Numbers**: In `/api/advisory` and `/api/ask`, Gemini only rewrites or explains the deterministic rules and observed weather/soil JSON supplied in context. Never invent measurements, dates, or probabilities.
5. **Graceful Degradation**: Every external integration (Open-Meteo, NASA POWER, Gemini, Web Speech API, Geolocation, Notification API) must have a clean fallback so the farmer is never stuck on a blank or crashed screen.
6. **Low-Bandwidth Mobile-First**: Touch targets at least `48px × 48px`, high contrast, concise text, minimal payload sizes, client-side photo compression before upload.

## Responsible Design Rules (Mandatory Everywhere)

1. **No definitive diagnosis. No guaranteed yield or savings claims.**
   - Photo triage is strictly labeled *"Preliminary aid, not a diagnosis"* with confidence bars and possible issues only.
   - Impact metrics are explicitly labeled as local, anonymized self-reported estimates.
2. **Every advisory shows source, data date, and uncertainty.**
   - Display data source names, observation/forecast date ranges, NASA POWER data lag disclosure, rule validation placeholder (`validatedBy`), and plain-language confidence (`high` / `medium` / `low`).
3. **Minimize data. Store locally. No accounts. No tracking of exact location server-side beyond the request.**
   - Farmer profile, sowing date, saved advisories, triages, and impact counters stay in browser IndexedDB (`kisanmitra-db`).
   - Express endpoints are stateless (only short-lived weather/soil coordinate caches rounded to 2 decimals; never log or persist farmer profiles or raw photos).
   - Provide explicit consent before saving data and a one-tap consent withdrawal / delete-all-data button in About.
4. **Always offer a human expert referral.**
   - Every advisory, triage result, and voice response surfaces Krishi Vigyan Kendra (KVK) / Kisan Call Centre (`1800-180-1551`) and "confirm with local agriculture officer" guidance.
5. **Accessible by default.**
   - Large text toggle, high-contrast toggle, voice read-aloud (`speechSynthesis` in `mr-IN`/`hi-IN`/`en-IN`), and clear icons paired with text labels.
