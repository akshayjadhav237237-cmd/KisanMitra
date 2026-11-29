# KisanMitra — REMAINING Work Registry

> Generated: 2026-11-29. Reflects state after multiple polish sessions.
> Do NOT redo items in the "Already Done" section.

---

## Shared Design Token Names (src/components/ui/)

| Component | File | Key props |
|-----------|------|-----------|
| `Card` | `ui/Card.tsx` | `tone?: CardTone`, `ariaLabelledBy?` |
| `Badge` | `ui/Badge.tsx` | `variant?: BadgeVariant` |
| `Skeleton` | `ui/Skeleton.tsx` | `className?` |
| `EmptyState` | `ui/EmptyState.tsx` | `icon, title, description, action?` |
| `SoilGauge` | `ui/SoilGauge.tsx` | `category: 'dry'\|'moderate'\|'wet'`, `highContrast?` |
| `RainBar` | `ui/RainBar.tsx` | `rainProbPct: number`, `confidence: ConfidenceLevel`, `highContrast?` |
| Re-exports | `ui/index.ts` | All above |

CSS design tokens (src/index.css):
- `--km-green-900`, `--km-green-700`, `--km-earth-100`, `--km-earth-200`
- `touch-target` class = `min-h-[48px] min-w-[48px]`
- `km-card`, `km-btn-primary`

---

## Already Done ✅ (DO NOT REDO)

| Item | Status |
|------|--------|
| geminiClient.js — env GEMINI_MODEL, timeout, retry, store:false | ✅ DONE |
| server/.env.example has GEMINI_MODEL=gemini-3.8-flash | ✅ DONE |
| server/index.js — CORS from env, health check, single-service mode | ✅ DONE |
| triageService.js — strict JSON, needsRetake gate, sanitize | ✅ DONE |
| advisoryService.js — evidence[], weeklyOutlook, alerts in server response | ✅ DONE |
| askService.js — 3-sentence trimmer, spoken style | ✅ DONE |
| src/types/contract.ts — AdvisoryEvidence, AdvisoryWeeklyOutlook, AdvisoryAlerts | ✅ DONE |
| src/lib/apiBase.ts — getApiBaseUrl(), apiUrl() | ✅ DONE |
| src/lib/api.ts — all 5 endpoints use apiUrl() | ✅ DONE |
| src/lib/imageCompress.ts — 20MB cap, 1.5MB target | ✅ DONE |
| src/components/ui/ — Card, Badge, Skeleton, EmptyState, SoilGauge, RainBar, index.ts | ✅ DONE |
| src/components/WeatherAlertBanners.tsx | ✅ DONE |
| src/components/AdvisoryDetailsPanel.tsx | ✅ DONE |
| src/index.css — green+earth palette, CSS vars, touch-target | ✅ DONE |
| en/hi/mr.json — 226+ keys all in parity | ✅ DONE |
| src/pages/Photo.tsx — needsRetake flow, retake card | ✅ DONE |
| src/pages/About.tsx — GEMINI_MODEL env text in en/hi/mr | ✅ DONE |
| src/App.tsx — React.lazy() + Suspense code splitting | ✅ DONE |
| vite.config.ts — manualChunks for 4 vendor bundles | ✅ DONE |
| vercel.json — SPA rewrite, cache headers | ✅ DONE |
| render.yaml — Option A + B | ✅ DONE |
| docs/DEPLOY.md | ✅ DONE |
| docs/RESPONSIBLE_DESIGN.md — 11-rule audit table | ✅ DONE |
| docs/POLISH_PLAN.md | ✅ DONE |
| docs/DEMO_SCRIPT.md | ✅ DONE |
| docs/PITCH_DECK.md | ✅ DONE |
| docs/FARMER_INTERVIEW_GUIDE.md | ✅ DONE |
| docs/EXPERT_VALIDATION.md | ✅ DONE |
| LICENSE (MIT 2026) | ✅ DONE |
| .gitignore tightened | ✅ DONE |
| src/components/DemoBanner.tsx — profile switcher (Dhule/Nashik/Latur) | ✅ DONE |
| Onboarding.tsx — one-tap Demo Mode button | ✅ DONE |
| Calendar.tsx — stage timeline with node indicators | ✅ DONE |
| Impact.tsx — SVG bar charts | ✅ DONE |
| Saved.tsx — ui kit Card, Badge, EmptyState | ✅ DONE |
| VoiceAssistant.tsx — stop button, interimResults | ✅ DONE |

---

## Remaining Items 🔄 (in progress)

### SA1: Home + Advisory page wiring
**Owner:** bb070616 subagent  
**Files:** src/pages/Home.tsx, src/pages/Advisory.tsx

| Item | Status |
|------|--------|
| Home.tsx — mount `<WeatherAlertBanners>` after greeting card | 🔄 In progress |
| Home.tsx — mount `<SoilGauge>` in soil card | 🔄 In progress |
| Home.tsx — mount `<RainBar>` in 7-day weather strip | 🔄 In progress |
| Advisory.tsx — mount `<WeatherAlertBanners>` from context weather | 🔄 In progress |
| Advisory.tsx — replace actions list with `<AdvisoryDetailsPanel>` | 🔄 In progress |

### SA2: InstallPrompt + SW v2
**Owner:** 536c9685 subagent  
**Files:** src/components/InstallPrompt.tsx (new), src/components/Layout.tsx, public/sw.js

| Item | Status |
|------|--------|
| Create InstallPrompt.tsx | 🔄 In progress |
| Mount InstallPrompt in Layout.tsx | 🔄 In progress |
| Bump sw.js cache names to v2 + add cropCalendar.json precache | 🔄 In progress |

### SA3: Demo data evidence fields
**Owner:** a23de741 subagent  
**Files:** src/data/demoData.ts

| Item | Status |
|------|--------|
| Add evidence[] to all actions in dhule/nashik/latur advisories | 🔄 In progress |
| Add weeklyOutlook to all 3 profiles (en/hi/mr) | 🔄 In progress |
| Add alerts to all 3 profiles | 🔄 In progress |
| Add needsRetake: false to all 3 triage responses | 🔄 In progress |

---

## File Ownership Map (new 10-SA plan from user's latest message)

| SA | Role | Owns |
|----|------|------|
| SA1 | UI Polish A | Home.tsx, Onboarding.tsx, Advisory.tsx |
| SA2 | UI Polish B | Calendar.tsx, Saved.tsx, Impact.tsx, About.tsx |
| SA3 | Shared UI kit + Layout | ui/*, Layout.tsx, InstallPrompt.tsx |
| SA4 | i18n copy | en/hi/mr.json, geminiPrompts.js |
| SA5 | Voice | useSpeech.ts, VoiceAssistant.tsx |
| SA6 | Advisory quality | Advisory.tsx, AdvisoryDetailsPanel.tsx, WeatherAlertBanners.tsx |
| SA7 | Deploy prep | vercel.json, render.yaml, server/index.js, DEPLOY.md |
| SA8 | Demo mode | demoData.ts, api.ts, AppContext.tsx, DemoBanner.tsx |
| SA9 | PWA install | sw.js, InstallPrompt.tsx, Layout.tsx |
| SA10 | Submission docs | DEMO_SCRIPT.md, PITCH_DECK.md, FARMER_INTERVIEW_GUIDE.md, EXPERT_VALIDATION.md |

---

## Verification Checklist

- [x] `npm run typecheck` → exit 0
- [x] `npm run lint` → exit 0
- [x] `npm run build` → exit 0 (all chunks healthy)
- [ ] Final typecheck after all subagent changes
- [ ] Final build after all subagent changes
- [ ] Dev server starts (frontend + backend)
