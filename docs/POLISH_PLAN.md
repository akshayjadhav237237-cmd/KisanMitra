# KisanMitra — Hardening & Submission Polish Plan

This plan defines the exact architecture, shared interfaces, and **strictly disjoint file ownership** for all 12 parallel Step 1 subagents so edits never collide.

---

## 1. Exclusive File Ownership Matrix (Zero Overlap)

| Subagent | Role | Exclusive Files Owned |
|---|---|---|
| **1 — Gemini Config** | Env model, timeout, retry, startup check | `/server/services/geminiClient.js`, `/server/.env.example`, `/CLAUDE.md`, `/docs/CONTRACT.md`, `/README.md` |
| **2 — Photo Triage Hardening** | Strict JSON, blur/non-plant retake, cap | `/server/services/triageService.js`, `/server/routes/triage.js`, `/src/lib/imageCompress.ts` |
| **3 — UI Polish A** | Palette + Home, Onboarding polish | `/src/index.css`, `/src/pages/Home.tsx`, `/src/pages/Onboarding.tsx` |
| **4 — UI Polish B** | Shared UI kit + Photo/Calendar/Saved/Impact/About | `/src/components/ui/Card.tsx`, `/src/components/ui/Badge.tsx`, `/src/components/ui/Skeleton.tsx`, `/src/components/ui/EmptyState.tsx`, `/src/components/ui/SoilGauge.tsx`, `/src/components/ui/RainBar.tsx`, `/src/components/ui/index.ts`, `/src/pages/Photo.tsx`, `/src/pages/Calendar.tsx`, `/src/pages/Saved.tsx`, `/src/pages/Impact.tsx`, `/src/pages/About.tsx` |
| **5 — Marathi & Hindi Review** | Natural rural copy & Gemini prompts | `/src/i18n/locales/en.json`, `/src/i18n/locales/hi.json`, `/src/i18n/locales/mr.json`, `/server/services/geminiPrompts.js` |
| **6 — Voice Polish** | Pulsing mic, live transcript, max 3 sentences | `/src/hooks/useSpeech.ts`, `/src/components/VoiceAssistant.tsx`, `/server/services/askService.js` |
| **7 — Advisory Quality** | Evidence drawer, Today/Week, alerts, 1-line uncertainty | `/src/types/contract.ts`, `/server/services/advisoryService.js`, `/src/components/WeatherAlertBanners.tsx`, `/src/components/AdvisoryDetailsPanel.tsx`, `/src/pages/Advisory.tsx` |
| **8 — Responsible Design** | Full compliance audit & mapping doc | `/docs/RESPONSIBLE_DESIGN.md` (read-only audit of code; report any new gaps for Step 2) |
| **9 — Deploy Prep** | Vercel + Render + single-service + CORS + MIT | `/vercel.json`, `/render.yaml`, `/server/index.js`, `/docs/DEPLOY.md`, `/.gitignore`, `/LICENSE`, `/src/lib/apiBase.ts` |
| **10 — Demo & Judging Assets** | Pitch, demo script, farmer guide, KVK validation | `/docs/DEMO_SCRIPT.md`, `/docs/PITCH_DECK.md`, `/docs/FARMER_INTERVIEW_GUIDE.md`, `/docs/EXPERT_VALIDATION.md` |
| **11 — Performance & PWA** | Code-splitting, chunking, SW precache, install UI | `/src/App.tsx`, `/vite.config.ts`, `/src/components/InstallPrompt.tsx`, `/src/components/Layout.tsx`, `/public/sw.js` |
| **12 — Demo Mode Reliability** | One-tap demo, resilient mid-demo degradation | `/src/data/demoData.ts`, `/src/lib/api.ts`, `/src/context/AppContext.tsx`, `/src/components/DemoBanner.tsx` |

> **Strict rule**: Every subagent MUST ONLY create/modify the files in its row above. Do NOT run `npm install` or edit `package.json` unless strictly unavoidable (none of the 12 tasks require new npm packages).

---

## 2. Shared Cross-Subagent Contracts

### A. Gemini Model & Client (`/server/services/geminiClient.js` — Subagent 1)
- Check `aistudio.google.com/docs/models.md`: default stable Flash model ID is **`gemini-3.8-flash`**.
- Read `process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash'`. Never hardcode `'gemini-4-hydrogen'`.
- Add `GEMINI_MODEL=gemini-3.8-flash` to `/server/.env.example`.
- Keep `store: false` on all `client.interactions.create(...)` calls.
- Timeout (`15000` ms default, configurable via `timeoutMs`) + **retry once** (`maxRetries = 1`) on timeout/transient network/5xx errors before throwing so callers fall back deterministically.
- Export:
  - `DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash'`
  - `getGeminiModel(): string`
  - `hasGeminiKey(): boolean`
  - `verifyGeminiStartup(): Promise<{ configured: boolean; ok: boolean; model: string; message: string }>` (logs startup status cleanly without printing the secret key; called non-blocking on Express startup by `server/index.js`)
  - `generateText({ systemInstruction, prompt, timeoutMs? })`
  - `generateStructuredJson({ systemInstruction, prompt, schema, timeoutMs? })`
  - `analyzeImageJson({ systemInstruction, prompt, imageBase64, mimeType, schema, timeoutMs? })`

### B. Multilingual Prompt Helper (`/server/services/geminiPrompts.js` — Subagent 5)
Exports:
- `SPOKEN_STYLE_GUIDANCE`: `Record<LanguageCode, string>` with simple rural everyday phrasing (`sinchan`/`paani`, `favarni`, `pik`, `kid`, `rog`, `paus`) and max-3-sentence guidance.
- `TRIAGE_SAFETY_GUIDANCE`: `Record<LanguageCode, string>` reinforcing non-diagnostic visual triage + retake request when blurry/dark/non-plant.

### C. Type Extensions (`/src/types/contract.ts` — Subagent 7)
Add these backward-compatible optional fields:
- `AdvisoryAction`:
  ```ts
  evidence?: Array<{
    label: string;
    value: string;
    source: string;
    date: string;
  }>;
  ```
- `AdvisoryResponse`:
  ```ts
  weeklyOutlook?: {
    windowLabel: string;
    irrigationNote: string;
    sprayNote: string;
    summary: string;
  };
  alerts?: {
    heavyRain: {
      active: boolean;
      level: 'none' | 'watch' | 'alert';
      maxRainMm: number;
      date: string;
      message: string;
    };
    heat: {
      active: boolean;
      maxTempC: number;
      date: string;
      message: string;
    };
  };
  ```
- `TriageResponse`:
  ```ts
  needsRetake?: boolean;
  retakeReason?: string;
  ```

### D. Shared UI Design System (`/src/components/ui/*` — Subagent 4)
Palette: Deep agricultural green (`#166534` / `#15803d`), warm earth/soil tones (`#f6f4ee` page background, `#fefce8`/`#fffbeb` warm amber accents, `#78350f` earth headings/borders), high-contrast AA slate text (`#142217`), preserving `[data-contrast="high"]` black/white/yellow-300 sunlight overrides and `>= 48px` touch targets.

Exported from `/src/components/ui/index.ts`:
- `Card`: `({ children, className?, tone?: 'default' | 'earth' | 'emerald' | 'amber' | 'danger' | 'sky', as?: 'section' | 'div' | 'article', ariaLabelledBy? }) => JSX.Element`
- `Badge`: `({ children, variant?: 'emerald' | 'earth' | 'amber' | 'danger' | 'sky' | 'neutral' | 'purple', className? }) => JSX.Element`
- `Skeleton`: `({ className?, lines?: number }) => JSX.Element`
- `EmptyState`: `({ icon?: React.ReactNode, title: string, description: string, action?: React.ReactNode, className? }) => JSX.Element`
- `SoilGauge`: `({ topValue: number, rootValue: number, category: 'dry' | 'moderate' | 'wet', trend: 'drying' | 'stable' | 'wetting', highContrast?: boolean }) => JSX.Element`
- `RainBar`: `({ rainProbPct: number, rainMm: number, confidence: ConfidenceLevel, label?: string, highContrast?: boolean }) => JSX.Element`

### E. Shared Advisory & Alert Components (Subagent 7)
- `/src/components/WeatherAlertBanners.tsx`:
  `export function WeatherAlertBanners({ weather, highContrast }: { weather: WeatherResponse | null; highContrast?: boolean }): React.JSX.Element | null`
- `/src/components/AdvisoryDetailsPanel.tsx`:
  `export function AdvisoryDetailsPanel({ advisory, doneActionIds, onToggleAction, highContrast }: { advisory: AdvisoryResponse; doneActionIds: string[]; onToggleAction: (actionId: string) => void; highContrast?: boolean }): React.JSX.Element`

### F. Deploy API Base Helper (`/src/lib/apiBase.ts` — Subagent 9)
- `export function getApiBaseUrl(): string` (reads `import.meta.env.VITE_API_BASE_URL ?? ''` and strips trailing `/`)
- `export function apiUrl(path: string): string` (returns `${getApiBaseUrl()}${path}`)

### G. New i18n Keys Added Across `en.json`, `hi.json`, `mr.json` (Subagent 5)
- `advisory.today_tab`
- `advisory.week_tab`
- `advisory.why_this_advice`
- `advisory.hide_details`
- `advisory.data_point`
- `advisory.heavy_rain_banner`
- `advisory.heat_alert_banner`
- `advisory.read_aloud`
- `photo.retake_title`
- `photo.retake_hint`
- `photo.retake_btn`
- `pwa.install_title`
- `pwa.install_desc`
- `pwa.install_btn`
- `pwa.ios_hint`
- `pwa.dismiss`
- `demo.one_tap_cta`
- `demo.fallback_cta`
- `calendar.timeline_title`
- `calendar.completed_stage`
- `calendar.active_stage`
- `calendar.upcoming_stage`

### H. Server Entrypoint (`/server/index.js` — Subagent 9)
- Calls `verifyGeminiStartup()` non-blocking right after `app.listen(PORT, ...)` (safe if `GEMINI_API_KEY` is blank).
- Configures `cors` using `process.env.CORS_ORIGIN` comma-separated allowlist (or permissive localhost/dev default if unset).
- Serves built `../dist` when `process.env.SERVE_CLIENT === 'true' || process.env.NODE_ENV === 'production'` if `dist/` exists (single-service Render deployment support).
- `GET /api/health` includes `{ ok: true, service: 'kisanmitra-api', hasGeminiKey, geminiModel, timestamp }`.
