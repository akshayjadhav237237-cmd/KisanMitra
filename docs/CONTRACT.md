# KisanMitra — System Contract (Single Source of Truth)

**Every subagent MUST follow this contract verbatim.** Do not rename endpoints, JSON fields, TypeScript types, IndexedDB store names, exported function signatures, or owned file paths.

---

## 1. Folder Structure & Exclusive File Ownership

Each file has **exactly one owner** during Step 1 to prevent parallel write conflicts. Do **not** modify files owned by another subagent.

| Subagent | Role | Exclusive Files Owned |
|---|---|---|
| **1 — Scaffold** | App shell, Home, Advisory, Server bootstrap | `/package.json`, `/server/package.json`, `/server/.env.example`, `/.gitignore`, `/index.html`, `/vite.config.ts`, `/tsconfig.json`, `/eslint.config.js`, `/src/index.css`, `/src/main.tsx`, `/src/App.tsx`, `/src/types/contract.ts`, `/src/context/AppContext.tsx`, `/src/lib/api.ts`, `/src/components/Layout.tsx`, `/src/pages/Home.tsx`, `/src/pages/Advisory.tsx`, `/public/manifest.webmanifest`, `/public/icons/icon-192.svg`, `/public/icons/icon-512.svg`, `/server/index.js`, `/server/services/geminiClient.js` |
| **2 — i18n** | Translations & switcher | `/src/i18n/index.ts`, `/src/i18n/locales/en.json`, `/src/i18n/locales/hi.json`, `/src/i18n/locales/mr.json`, `/src/components/LanguageSwitcher.tsx` |
| **3 — Onboarding** | Farmer setup & consent | `/src/data/locations.ts`, `/src/pages/Onboarding.tsx` |
| **4 — Weather** | Open-Meteo API & cache | `/server/routes/weather.js`, `/server/services/weatherService.js` |
| **5 — Soil** | NASA POWER API & lag note | `/server/routes/soil.js`, `/server/services/soilService.js` |
| **6 — Advisory** | Crop rules + Gemini rewrite | `/server/rules/cotton.json`, `/server/rules/soybean.json`, `/server/rules/wheat.json`, `/server/rules/maize.json`, `/server/rules/bajra.json`, `/server/rules/onion.json`, `/server/rules/jowar.json`, `/server/rules/gram.json`, `/server/services/advisoryService.js`, `/server/routes/advisory.js` |
| **7 — Photo Triage** | Image compression & vision | `/server/routes/triage.js`, `/server/services/triageService.js`, `/src/lib/imageCompress.ts`, `/src/pages/Photo.tsx` |
| **8 — Calendar** | 8-crop stages & reminders | `/src/data/cropCalendar.json`, `/src/lib/reminders.ts`, `/src/pages/Calendar.tsx` |
| **9 — Voice** | Speech API & `/api/ask` | `/server/routes/ask.js`, `/server/services/askService.js`, `/src/hooks/useSpeech.ts`, `/src/components/VoiceAssistant.tsx` |
| **10 — Offline & Share** | IndexedDB, SW, Saved, Share | `/src/lib/db.ts`, `/public/sw.js`, `/src/components/OfflineBanner.tsx`, `/src/components/ShareButton.tsx`, `/src/pages/Saved.tsx` |
| **11 — Impact & About** | Counters, feedback, policy | `/src/components/AdvisoryFeedback.tsx`, `/src/pages/Impact.tsx`, `/src/pages/About.tsx` |
| **12 — Seed & Demo** | Demo profiles, fallback, docs | `/src/data/demoData.ts`, `/src/components/DemoBanner.tsx`, `/README.md` |

> **Dependency installation rule**: Only **Subagent 1** writes `package.json` / `server/package.json` and runs `npm install`. Subagents 2–12 must NOT edit `package.json` or run `npm install`.

---

## 2. Package Versions & Configuration

### Root `/package.json` (`"type": "module"`)
- Scripts:
  - `"dev"`: `"concurrently -n client,server -c green,cyan \"npm run dev:client\" \"npm run dev:server\""`
  - `"dev:client"`: `"vite"`
  - `"dev:server"`: `"node --watch server/index.js"`
  - `"build"`: `"vite build"`
  - `"preview"`: `"vite preview"`
  - `"typecheck"`: `"tsc --noEmit"`
  - `"lint"`: `"eslint ."`
  - `"install:all"`: `"npm install && npm --prefix server install"`
- Dependencies: `react` (`^19.0.0`), `react-dom` (`^19.0.0`), `react-router-dom` (`^7.18.7`), `idb` (`^8.0.4`), `i18next` (`^27.2.10`), `react-i18next` (`^18.0.3`), `lucide-react` (`^1.84.0`)
- DevDependencies: `@tailwindcss/vite` (`^4.3.5`), `tailwindcss` (`^4.3.5`), `vite` (`^6.2.0`), `typescript` (`^5.7.0`), `@types/react` (`^19.0.0`), `@types/react-dom` (`^19.0.0`), `@vitejs/plugin-react` (`^4.3.4`), `eslint` (`^9.21.0`), `@eslint/js` (`^9.21.0`), `globals` (`^25.14.0`), `eslint-plugin-react-hooks` (`^5.2.0`), `eslint-plugin-react-refresh` (`^0.4.19`), `typescript-eslint` (`^8.25.0`), `concurrently` (`^9.1.2`)

### `/server/package.json` (`"type": "module"`)
- Scripts: `"dev": "node --watch index.js"`, `"start": "node index.js"`
- Dependencies: `express` (`^4.21.2`), `cors` (`^2.8.5`), `dotenv` (`^16.4.7`), `@google/genai` (`^3.6.1`), `zod` (`^3.24.2`)

### `/vite.config.ts`
- Plugins: `react()`, `tailwindcss()`
- Server port: `5173`, proxy `/api` → `http://localhost:3001` (`changeOrigin: true`)

### `/server/.env.example`
```env
PORT=3001
GEMINI_API_KEY=
```

---

## 3. Shared TypeScript Types (`/src/types/contract.ts`)

```ts
export type LanguageCode = 'en' | 'hi' | 'mr';

export type SpeechLocale = 'en-IN' | 'hi-IN' | 'mr-IN';

export type CropId =
  | 'cotton'
  | 'soybean'
  | 'wheat'
  | 'maize'
  | 'bajra'
  | 'onion'
  | 'jowar'
  | 'gram';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface DistrictInfo {
  id: string;
  name: string;
  state: string;
  lat: number;
  lon: number;
  kvkName: string;
}

export interface FarmerProfile {
  id: 'current';
  language: LanguageCode;
  districtId: string;
  districtName: string;
  lat: number;
  lon: number;
  locationSource: 'geolocation' | 'manual' | 'demo';
  crop: CropId;
  sowingDate: string; // YYYY-MM-DD
  consentAccepted: boolean;
  consentTimestamp: string; // ISO string
  updatedAt: string; // ISO string
}

export interface WeatherDay {
  date: string; // YYYY-MM-DD
  tempMinC: number;
  tempMaxC: number;
  rainMm: number;
  rainProbPct: number;
  windMaxKmh: number;
  humidityMeanPct: number;
  dayConfidence: ConfidenceLevel;
}

export interface WeatherResponse {
  source: string; // "Open-Meteo"
  fetchedAt: string; // ISO string
  cached: boolean;
  location: { lat: number; lon: number };
  dataDateRange: { start: string; end: string };
  confidence: ConfidenceLevel;
  uncertaintyLabel: string;
  days: WeatherDay[];
  summary: {
    next48hRainMm: number;
    maxRainProb48h: number;
    maxWind48h: number;
    heavyRainRisk: boolean;
  };
  isDemo?: boolean;
}

export interface SoilPoint {
  date: string; // YYYY-MM-DD
  gwettop: number; // 0..1
  gwetroot: number; // 0..1
}

export interface SoilResponse {
  source: string; // "NASA POWER API (GEOS-IT)"
  fetchedAt: string; // ISO string
  cached: boolean;
  location: { lat: number; lon: number };
  dataDateRange: { start: string; end: string };
  lagDays: number;
  lagNote: string;
  latestTop: number;
  latestRoot: number;
  avgTop: number;
  avgRoot: number;
  trend: 'drying' | 'stable' | 'wetting';
  category: 'dry' | 'moderate' | 'wet';
  points: SoilPoint[];
  isDemo?: boolean;
}

export interface DataSourceAttribution {
  name: string;
  date: string;
  note?: string;
  validatedBy?: string;
}

export interface ExpertReferral {
  name: string;
  phone: string; // "1800-180-1551"
  note: string;
}

export interface AdvisoryAction {
  id: string;
  category: 'irrigation' | 'spray' | 'crop_stage' | 'weather_alert';
  title: string;
  detail: string;
  urgency: 'high' | 'medium' | 'low';
}

export interface AdvisoryRequest {
  crop: CropId;
  sowingDate: string; // YYYY-MM-DD
  weather: WeatherResponse;
  soil: SoilResponse;
  language: LanguageCode;
  districtName?: string;
}

export interface AdvisoryResponse {
  id: string;
  crop: CropId;
  stage: {
    id: string;
    name: string;
    daysAfterSowing: number;
  };
  language: LanguageCode;
  headline: string;
  spokenSummary: string;
  decisions: {
    irrigation: 'irrigate' | 'hold' | 'monitor';
    sprayWindow: 'safe' | 'caution' | 'avoid';
    timingNote: string;
    heavyRainAlert: 'none' | 'watch' | 'alert';
  };
  actions: AdvisoryAction[];
  reasons: string[];
  sources: DataSourceAttribution[];
  uncertainty: {
    confidence: ConfidenceLevel;
    label: string;
  };
  expertConfirmNote: string;
  referral: ExpertReferral;
  generatedAt: string;
  usedFallback: boolean;
  isDemo?: boolean;
}

export interface TriageIssue {
  name: string;
  confidence: number; // 0..1
  visible_symptoms: string;
}

export interface TriageRequest {
  imageBase64: string; // raw base64 or data URL
  mimeType: string;
  crop: CropId;
  language: LanguageCode;
  notes?: string;
}

export interface TriageResponse {
  id: string;
  crop: CropId;
  language: LanguageCode;
  preliminaryBanner: string;
  possible_issues: TriageIssue[];
  general_care_steps: string[];
  refer_to_expert: boolean;
  expert_contact_hint: string;
  sources: DataSourceAttribution[];
  uncertainty: {
    confidence: ConfidenceLevel;
    label: string;
  };
  generatedAt: string;
  usedFallback: boolean;
  isDemo?: boolean;
}

export interface AskRequest {
  question: string;
  crop: CropId;
  sowingDate?: string;
  weather?: WeatherResponse | null;
  soil?: SoilResponse | null;
  language: LanguageCode;
  districtName?: string;
}

export interface AskResponse {
  id: string;
  question: string;
  answer: string;
  language: LanguageCode;
  sources: DataSourceAttribution[];
  uncertainty: {
    confidence: ConfidenceLevel;
    label: string;
  };
  expertConfirmNote: string;
  referral: ExpertReferral;
  generatedAt: string;
  usedFallback: boolean;
  isDemo?: boolean;
}

export interface CropStageTemplate {
  id: string;
  name: Record<LanguageCode, string>;
  startDayAfterSowing: number;
  endDayAfterSowing: number;
  irrigationSensitivity: 'high' | 'medium' | 'low';
  tasks: Record<LanguageCode, string[]>;
}

export interface CropCalendarCrop {
  crop: CropId;
  totalDurationDays: number;
  stages: CropStageTemplate[];
}

export interface CalendarOverrideRecord {
  crop: CropId;
  stages: Record<string, { startDayAfterSowing: number; endDayAfterSowing: number }>;
  updatedAt: string;
}

export interface CropReminder {
  id: string;
  crop: CropId;
  stageId: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  enabled: boolean;
  dismissed: boolean;
  createdAt: string;
}

export interface SavedAdvisoryItem {
  id: string;
  type: 'advisory';
  createdAt: string;
  districtName: string;
  data: AdvisoryResponse;
  doneActionIds: string[];
}

export interface SavedTriageItem {
  id: string;
  type: 'triage';
  createdAt: string;
  thumbnailDataUrl?: string;
  data: TriageResponse;
}

export interface InputSavingsReport {
  id: string;
  note: string;
  createdAt: string;
}

export interface ImpactStats {
  id: 'stats';
  advisoriesViewed: number;
  actionsMarkedDone: number;
  voiceQueries: number;
  photoTriages: number;
  referralsShown: number;
  helpfulYes: number;
  helpfulNo: number;
  inputSavingsReports: InputSavingsReport[];
  updatedAt: string;
}

export interface A11yPreferences {
  largeText: boolean;
  highContrast: boolean;
}

export interface DemoProfileBundle {
  id: string;
  label: Record<LanguageCode, string>;
  profile: FarmerProfile;
  weather: WeatherResponse;
  soil: SoilResponse;
  advisory: Record<LanguageCode, AdvisoryResponse>;
  triageSample: TriageResponse;
  askSamples: Record<LanguageCode, AskResponse>;
}
```

---

## 4. Client Routes

- `/onboarding` → `Onboarding`
- `/` → `Home` (if `!profile?.consentAccepted && !demoMode`, navigate to `/onboarding`)
- `/advisory` → `Advisory`
- `/photo` → `Photo`
- `/calendar` → `Calendar`
- `/saved` → `Saved`
- `/impact` → `Impact`
- `/about` → `About`

Bottom Navigation tabs (5 large touch targets >= 48px height, icon + translated label):
1. `/` (`nav.home`)
2. `/advisory` (`nav.advisory`)
3. `/photo` (`nav.photo`)
4. `/calendar` (`nav.calendar`)
5. `/saved` (`nav.saved`)

Top Header bar controls:
- App logo/title (`KisanMitra`)
- `LanguageSwitcher`
- Demo Mode toggle (`DemoBanner` trigger / compact pill)
- Accessibility quick toggles (`A+` large text, contrast toggle)
- Quick links/menu icons to `/impact`, `/about`, and `/onboarding` (edit farm profile)

---

## 5. REST API Contracts (Express `/server`)

All JSON responses use HTTP `200` on success, `400` on invalid input (`{ error: string }`), `502` only when an upstream fails AND cannot degrade (weather/soil error returns `{ error: string, source: string }` so client can fall back to cached IndexedDB or Demo Mode). Note: `/api/advisory`, `/api/triage`, and `/api/ask` MUST degrade gracefully with `usedFallback: true` if Gemini fails or `GEMINI_API_KEY` is missing.

### `GET /api/health`
Response:
```json
{
  "ok": true,
  "service": "kisanmitra-api",
  "hasGeminiKey": false,
  "timestamp": "2026-11-29T06:45:00.000Z"
}
```

### `GET /api/weather?lat=<number>&lon=<number>`
- Validates `lat` (`-90..90`) and `lon` (`-180..180`). Returns `400` if missing/NaN.
- Cache key: `${lat.toFixed(2)},${lon.toFixed(2)}`, TTL: `30 * 60 * 1000` ms (30 minutes).
- Upstream URL: `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,relative_humidity_2m_mean&timezone=Asia%2FKolkata&forecast_days=7`
- Confidence calculation (`confidence: "high" | "medium" | "low"`):
  - Compute rain probability spread (`maxProb - minProb`) across days 1–3 (`nearSpread`) and days 1–7 (`fullSpread`), plus count of borderline days (`30 <= prob <= 70`).
  - `high`: `nearSpread <= 25` and borderline days `<= 1` and `fullSpread <= 40`
  - `low`: `nearSpread >= 50` or borderline days `>= 3` or `fullSpread >= 65`
  - `medium`: otherwise
  - `dayConfidence`: days 1–3 start `high` (or `medium` if `30 <= prob <= 70`), days 4–5 `medium`, days 6–7 `low`.
- Returns `WeatherResponse`.

### `GET /api/soil?lat=<number>&lon=<number>`
- Validates `lat`, `lon`. Cache key: `${lat.toFixed(2)},${lon.toFixed(2)}`, TTL: `30 * 60 * 1000` ms.
- Upstream URL: 14-day window ending today (UTC `YYYYMMDD`):
  `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=GWETTOP,GWETROOT&community=AG&longitude=${lon}&latitude=${lat}&start=${startYYYYMMDD}&end=${endYYYYMMDD}&format=JSON`
- Filter out fill values (`<= -990` or null/NaN) and keep up to the latest 7 valid dates (`points`).
- `latestTop`, `latestRoot` from most recent valid point; `avgTop`, `avgRoot` across valid points.
- `category`: based on `0.6 * latestRoot + 0.4 * latestTop`: `< 0.35` → `'dry'`, `<= 0.65` → `'moderate'`, `> 0.65` → `'wet'`.
- `trend`: compare average of newer half of valid points vs older half: delta `< -0.025` → `'drying'`, `> 0.025` → `'wetting'`, else `'stable'`.
- `lagDays`: integer days between `today` (UTC date) and `dataDateRange.end`.
- `lagNote`: e.g. `"NASA POWER satellite soil wetness has a ${lagDays}-day processing lag (latest valid data: ${dataDateRange.end})."`
- Returns `SoilResponse`.

### `POST /api/advisory`
- Body: `AdvisoryRequest`
- Step A: Load `/server/rules/${crop}.json`. Compute `daysAfterSowing` from `sowingDate` (clamp `>= 0`). Determine stage, irrigation decision (`irrigate`/`hold`/`monitor`), spray window (`safe`/`caution`/`avoid`), sowing/harvest timing note, and heavy rain alert (`none`/`watch`/`alert`).
- Step B: If `GEMINI_API_KEY` is configured, call `geminiClient.generateStructuredJson` (`GEMINI_MODEL`, default `gemini-3.8-flash`, `store: false`) to rewrite the deterministic rule output into natural, spoken-style text in `language` (`en`, `hi`, `mr`), strictly forbidden from changing decisions or inventing numbers. On error or missing key, generate clean rule-based text (`usedFallback: true`).
- Always attach:
  - `sources`: Open-Meteo (forecast date range), NASA POWER (soil date range + lagNote), Crop Rules (`${crop}.json`, `validatedBy` field from the rule JSON!)
  - `uncertainty`: derived from weather confidence + soil data lag
  - `expertConfirmNote`: `"Please confirm major irrigation or spray decisions with your local agriculture officer or Krishi Vigyan Kendra."`
  - `referral`: `{ name: "Kisan Call Centre / Krishi Vigyan Kendra", phone: "1800-180-1551", note: "Free agronomy helpline (6 AM – 10 PM)" }`
- Returns `AdvisoryResponse`.

### `POST /api/triage`
- Body: `TriageRequest` (`imageBase64`, `mimeType`, `crop`, `language`, `notes?`). Validate size (reject > 4MB decoded).
- Call `geminiClient.analyzeImageJson` (`GEMINI_MODEL`, default `gemini-3.8-flash`, `store: false`, `response_format` JSON schema) to return strict JSON:
  - `possible_issues[]`: `{ name, confidence (0..1), visible_symptoms }` (max 3)
  - `general_care_steps[]`: safe general agronomic hygiene steps (max 4, no banned chemical dosages or definitive diagnosis)
  - `refer_to_expert`: boolean (always `true` if top confidence `< 0.75` or symptoms are ambiguous/severe; encourage verification)
  - `expert_contact_hint`: string mentioning local Krishi Vigyan Kendra & Kisan Call Centre `1800-180-1551`
- Fallback if no key or error: generic visual inspection checklist, `refer_to_expert: true`, `usedFallback: true`.
- Returns `TriageResponse`.

### `POST /api/ask`
- Body: `AskRequest` (`question`, `crop`, `sowingDate?`, `weather?`, `soil?`, `language`, `districtName?`).
- Call `geminiClient.generateText` (`GEMINI_MODEL`, default `gemini-3.8-flash`, `store: false`) with system instructions enforcing:
  - Answer strictly in `language` (`en`, `hi`, `mr`) in 2–4 short spoken-friendly sentences.
  - Ground numbers ONLY in supplied `weather`, `soil`, and `crop` context. Never invent numbers, yields, or chemical prescriptions.
  - Remind user to confirm with local agriculture officer / KVK (`1800-180-1551`).
- Fallback if no key or error: deterministic context summary (`usedFallback: true`).
- Returns `AskResponse`.

---

## 6. Server Gemini Client Contract (`/server/services/geminiClient.js`)

Must use `@google/genai` (`new GoogleGenAI({ apiKey })`) and `ai.interactions.create(...)` with `store: false`, `model: process.env.GEMINI_MODEL || 'gemini-3.8-flash'`, timeout + retry once on transient errors (never deprecated `generateContent`, never `gemini-2.5-*`/`2.0-*`/`1.5-*`).

Exports:
- `DEFAULT_GEMINI_MODEL` (`'gemini-3.8-flash'`)
- `getGeminiModel(): string`
- `hasGeminiKey(): boolean`
- `verifyGeminiStartup(): Promise<{ configured: boolean; ok: boolean; model: string; message: string }>`
- `generateText({ systemInstruction, prompt, timeoutMs? }): Promise<string>`
- `generateStructuredJson({ systemInstruction, prompt, schema, timeoutMs? }): Promise<any>`
- `analyzeImageJson({ systemInstruction, prompt, imageBase64, mimeType, schema, timeoutMs? }): Promise<any>`

---

## 7. Server Crop Rule JSON Schema (`/server/rules/<crop>.json`)

8 files: `cotton.json`, `soybean.json`, `wheat.json`, `maize.json`, `bajra.json`, `onion.json`, `jowar.json`, `gram.json`.

```json
{
  "crop": "cotton",
  "version": "1.0.0",
  "validatedBy": "Validated by: [Agronomy Expert Placeholder — Pending local ICAR/MPKV verification]",
  "thresholds": {
    "drySoilThreshold": 0.35,
    "wetSoilThreshold": 0.65,
    "rainSkipMm48h": 10,
    "rainSkipProbPct": 60,
    "sprayMaxWindKmh": 15,
    "sprayMaxRainProbPct": 40,
    "heavyRainAlertMm": 35,
    "heavyRainWatchMm": 20
  },
  "stages": [
    {
      "id": "germination",
      "name": "Germination & Emergence",
      "startDay": 0,
      "endDay": 15,
      "irrigationSensitivity": "high",
      "timingNote": "Check field emergence and avoid waterlogging."
    }
  ]
}
```

---

## 8. IndexedDB Contract (`/src/lib/db.ts`)

- Database Name: `'kisanmitra-db'`
- Version: `1`
- Object Stores:
  1. `'profile'` (`keyPath: 'id'`)
  2. `'advisories'` (`keyPath: 'id'`)
  3. `'triages'` (`keyPath: 'id'`)
  4. `'calendarOverrides'` (`keyPath: 'crop'`)
  5. `'reminders'` (`keyPath: 'id'`)
  6. `'impact'` (`keyPath: 'id'`)
  7. `'cache'` (`keyPath: 'key'`)
  8. `'settings'` (`keyPath: 'key'`)

Required exported functions from `/src/lib/db.ts`:
- `getProfile(): Promise<FarmerProfile | null>`
- `saveProfile(profile: FarmerProfile): Promise<void>`
- `saveAdvisory(item: SavedAdvisoryItem): Promise<void>`
- `listAdvisories(): Promise<SavedAdvisoryItem[]>` (newest first)
- `updateAdvisoryDoneActions(id: string, doneActionIds: string[]): Promise<void>`
- `deleteAdvisory(id: string): Promise<void>`
- `saveTriage(item: SavedTriageItem): Promise<void>`
- `listTriages(): Promise<SavedTriageItem[]>` (newest first)
- `deleteTriage(id: string): Promise<void>`
- `getCalendarOverrides(crop: CropId): Promise<CalendarOverrideRecord | null>`
- `saveCalendarOverrides(record: CalendarOverrideRecord): Promise<void>`
- `listReminders(crop?: CropId): Promise<CropReminder[]>`
- `saveReminder(reminder: CropReminder): Promise<void>`
- `deleteReminder(id: string): Promise<void>`
- `getImpactStats(): Promise<ImpactStats>`
- `recordImpactEvent(event: 'advisoriesViewed' | 'actionsMarkedDone' | 'voiceQueries' | 'photoTriages' | 'referralsShown' | 'helpfulYes' | 'helpfulNo', savingsNote?: string): Promise<ImpactStats>`
- `getCachedData<T>(key: 'weather' | 'soil'): Promise<{ key: string; data: T; cachedAt: string } | null>`
- `setCachedData<T>(key: 'weather' | 'soil', data: T): Promise<void>`
- `getSetting<T>(key: 'language' | 'a11y' | 'demoMode' | 'demoProfileId'): Promise<T | null>`
- `setSetting<T>(key: 'language' | 'a11y' | 'demoMode' | 'demoProfileId', value: T): Promise<void>`
- `clearAllData(): Promise<void>` (clears all IndexedDB stores + `localStorage` keys)

---

## 9. Shared Frontend Contracts

### `/src/context/AppContext.tsx`
Exports `AppProvider` and `useApp()` returning:
```ts
{
  ready: boolean;
  profile: FarmerProfile | null;
  setProfile: (profile: FarmerProfile) => Promise<void>;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  a11y: A11yPreferences;
  setA11y: (prefs: A11yPreferences) => Promise<void>;
  isOnline: boolean;
  demoMode: boolean;
  demoProfileId: string;
  enableDemoMode: (profileId?: string) => Promise<void>;
  disableDemoMode: () => Promise<void>;
  weather: WeatherResponse | null;
  soil: SoilResponse | null;
  advisory: AdvisoryResponse | null;
  loadingData: boolean;
  dataError: string | null;
  refreshConditions: () => Promise<void>;
  generateAdvisory: () => Promise<AdvisoryResponse | null>;
  resetAllAppData: () => Promise<void>;
}
```

### `/src/lib/api.ts`
Exports:
- `fetchWeather(lat: number, lon: number, demoMode?: boolean, demoProfileId?: string): Promise<WeatherResponse>`
- `fetchSoil(lat: number, lon: number, demoMode?: boolean, demoProfileId?: string): Promise<SoilResponse>`
- `fetchAdvisory(req: AdvisoryRequest, demoMode?: boolean, demoProfileId?: string): Promise<AdvisoryResponse>`
- `fetchTriage(req: TriageRequest, demoMode?: boolean, demoProfileId?: string): Promise<TriageResponse>`
- `fetchAsk(req: AskRequest, demoMode?: boolean, demoProfileId?: string): Promise<AskResponse>`

### Shared Components Props
- `LanguageSwitcher`: `({ compact?: boolean }) => JSX.Element`
- `OfflineBanner`: `() => JSX.Element | null`
- `DemoBanner`: `() => JSX.Element | null`
- `VoiceAssistant`: `({ compact?: boolean }) => JSX.Element`
- `ShareButton`: `({ title: string, summaryText: string }) => JSX.Element`
- `AdvisoryFeedback`: `({ advisoryId: string }) => JSX.Element`

---

## 10. i18n Key Naming Rules (`/src/i18n/locales/{en,hi,mr}.json`)

- Use flat-or-2-level dot keys: `<namespace>.<snake_or_camel_key>`
- Required top-level namespaces in `en.json`, `hi.json`, `mr.json`:
  - `common`: `app_name`, `tagline`, `loading`, `retry`, `save`, `cancel`, `edit`, `delete`, `done`, `mark_done`, `marked_done`, `back`, `next`, `finish`, `close`, `yes`, `no`, `optional`, `listen`, `stop_listening`, `offline_badge`, `demo_badge`, `large_text`, `high_contrast`, `confirm_officer`, `kvk_referral`, `kisan_call_centre`, `call_now`, `source`, `date`, `confidence`, `confidence_high`, `confidence_medium`, `confidence_low`
  - `nav`: `home`, `advisory`, `photo`, `calendar`, `saved`, `impact`, `about`, `profile`
  - `crops`: `cotton`, `soybean`, `wheat`, `maize`, `bajra`, `onion`, `jowar`, `gram`
  - `onboarding`: `title`, `subtitle`, `step_language`, `step_location`, `use_gps`, `gps_loading`, `gps_failed`, `select_district`, `step_crop`, `step_sowing_date`, `consent_title`, `consent_summary`, `consent_bullets_1`, `consent_bullets_2`, `consent_bullets_3`, `consent_agree`, `start_app`
  - `home`: `greeting`, `day_after_sowing`, `weather_title`, `soil_title`, `advisory_title`, `view_full_advisory`, `next_task_title`, `open_calendar`, `quick_photo`, `refresh_data`, `setup_prompt`
  - `weather`: `rain_prob`, `rain_mm`, `temp_range`, `wind`, `humidity`, `forecast_7day`, `heavy_rain_alert`
  - `soil`: `surface_wetness`, `root_wetness`, `trend`, `trend_drying`, `trend_stable`, `trend_wetting`, `category_dry`, `category_moderate`, `category_wet`, `lag_notice`
  - `advisory`: `title`, `generate`, `regenerating`, `decisions_title`, `irrigation_label`, `spray_label`, `timing_label`, `rain_label`, `actions_title`, `reasons_title`, `sources_title`, `uncertainty_title`, `validated_by`, `fallback_notice`, `share_summary`
  - `photo`: `title`, `preliminary_banner`, `take_photo`, `upload_photo`, `notes_placeholder`, `analyze_btn`, `analyzing`, `compressed_info`, `possible_issues`, `confidence_label`, `symptoms_label`, `care_steps`, `expert_referral_title`, `always_confirm`
  - `calendar`: `title`, `days_since_sowing`, `current_stage`, `edit_dates`, `save_dates`, `reset_dates`, `tasks_label`, `reminders_title`, `enable_notifications`, `notifications_unsupported`, `add_reminder`, `reminder_due`, `no_reminders`
  - `voice`: `title`, `mic_tap`, `listening`, `ask_placeholder`, `send_btn`, `thinking`, `transcript_label`, `answer_label`, `read_aloud`, `stop_reading`, `unsupported_notice`, `sample_q1`, `sample_q2`
  - `saved`: `title`, `empty`, `filter_all`, `filter_advisory`, `filter_triage`, `saved_on`, `offline_ready`, `share_whatsapp`, `delete_confirm`
  - `impact`: `title`, `disclaimer`, `advisories_viewed`, `actions_done`, `voice_queries`, `photo_triages`, `referrals_shown`, `helpful_ratio`, `feedback_prompt`, `savings_placeholder`, `savings_submit`, `feedback_thanks`, `export_json`, `recent_savings`
  - `about`: `title`, `sources_heading`, `limitations_heading`, `privacy_heading`, `consent_heading`, `withdraw_delete_btn`, `delete_confirm_msg`, `deleted_done`
  - `demo`: `toggle_label`, `active_banner`, `switch_profile`, `exit_demo`, `sample_notice`
  - `errors`: `network_error`, `gps_denied`, `mic_denied`, `invalid_image`, `generic`

- Language switcher locales:
  - `'en'` → `en-IN` (`English`)
  - `'hi'` → `hi-IN` (`हिन्दी`)
  - `'mr'` → `mr-IN` (`मराठी`)
