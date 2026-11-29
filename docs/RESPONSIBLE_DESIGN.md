# KisanMitra — Responsible Design Audit

**Last updated:** 2026-11-29  
**Scope:** Every responsible-design rule is mapped to the exact code location(s) that enforce it.

---

## 1. No Guaranteed Yield or Savings Claims

| Rule | Enforcement |
|------|-------------|
| Advisory output never claims a specific yield, profit, or guaranteed saving | `server/services/advisoryService.js` → `buildRewritePrompts()` injects: *"Never guarantee yield quantities, specific prices, or exact savings"* |
| Impact screen carries a prominent disclaimer | `src/pages/Impact.tsx` lines 57–60 — `disclaimerTitle` / `disclaimerExtra` shown in bold amber banner above all counters |
| Self-reported savings clearly labeled as self-reported | `src/pages/Impact.tsx` — "Recent Self-Reported Input Savings" section with `Lock` icon and label "Self-reported on this device" |
| JSON export includes disclaimer | `src/pages/Impact.tsx` → `handleExportJson()` — payload contains `"disclaimer": "Local anonymized usage counters and self-reported input savings only. No guaranteed yield or savings claims."` |

---

## 2. No Definitive Diagnosis

| Rule | Enforcement |
|------|-------------|
| Photo triage always marked as preliminary | `server/services/triageService.js` → `TRIAGE_SAFETY_GUIDANCE` imported from `geminiPrompts.js`, injected into every Gemini system prompt; `sanitizeSafeTriageText()` strips any sentences containing definitive words |
| `refer_to_expert: boolean` always present in triage output | `server/services/triageService.js` → `TRIAGE_JSON_SCHEMA` includes `refer_to_expert` as required field |
| Prominent amber "preliminary aid, not diagnosis" banner on Photo page | `src/pages/Photo.tsx` lines 296–307 — `role="alert"` div always rendered at top of page |
| Confidence bars shown per issue, not a single diagnosis | `src/pages/Photo.tsx` lines 609–656 — each issue shows `<progressbar>` with percentage |

---

## 3. Source and Date on Every Advisory

| Rule | Enforcement |
|------|-------------|
| Every advisory response includes `sources[]` with `name`, `date`, and optional `note` | `server/services/advisoryService.js` → `buildSources()` function; `docs/CONTRACT.md` §4 schema |
| Sources displayed in Advisory page | `src/pages/Advisory.tsx` lines 519–541 — "Data Sources & Validation" section with per-source date and validatedBy |
| Sources displayed in Home advisory summary | `src/pages/Home.tsx` lines 302–314 — source list with dates |
| Soil data lag note always returned and shown | `server/services/soilService.js` → `lagNote` field; `src/pages/Home.tsx` lines 522–531 |
| Weather confidence label returned and shown | `server/services/weatherService.js` → `uncertaintyLabel`; `src/pages/Home.tsx` lines 435–443 |
| Advisory `evidence[]` per action with exact data points | `server/services/advisoryService.js` → `buildDeterministicContent()` builds `evidence[]` for each action with `metric`, `value`, `source`, `date` |

---

## 4. Minimal Data Collection

| Rule | Enforcement |
|------|-------------|
| No login or phone-number signup | `src/pages/Onboarding.tsx` — no credentials collected, only crop/location/sowing date + consent |
| Coordinates rounded to 2 d.p. for cache key | `server/services/weatherService.js` and `soilService.js` — cache key uses `lat.toFixed(2)` |
| No coordinates stored server-side | Server is stateless; cache is in-memory only, cleared on restart |
| All farmer data stored locally in IndexedDB | `src/lib/db.ts` — `kisanmitra-db` IndexedDB; no server-side farmer DB |
| Photos not stored server-side | `server/services/triageService.js` — image is passed to Gemini inline and not persisted; `store: false` on all Gemini calls via `geminiClient.js` |
| `store: false` on all Gemini Interactions API calls | `server/services/geminiClient.js` → `generateText()`, `generateStructuredJson()`, `analyzeImageJson()` all set `store: false` |

---

## 5. Consent Honored — Collect Minimum

| Rule | Enforcement |
|------|-------------|
| Explicit consent screen before any data use | `src/pages/Onboarding.tsx` — Step 4 "Consent" screen explains data use in plain language before `saveProfile()` |
| App does not function without consent (or demo mode) | `src/App.tsx` → `ConsentGuard` — redirects to `/onboarding` if `!profile?.consentAccepted && !demoMode` |
| Consent timestamp stored with profile | `src/types/contract.ts` → `FarmerProfile.consentTimestamp`; `src/pages/Onboarding.tsx` sets it on submit |

---

## 6. Delete-All Works

| Rule | Enforcement |
|------|-------------|
| "Delete All Data" button on About page | `src/pages/About.tsx` — consent withdrawal section with two-step confirm modal |
| Delete action clears all IndexedDB stores | `src/lib/db.ts` → `deleteAllData()` deletes from all stores: `farmerProfile`, `savedItems`, `calendarOverrides`, `reminders`, `impactStats` |
| After deletion, app resets to onboarding | `src/pages/About.tsx` → after `deleteAllData()`, navigates to `/onboarding` |

---

## 7. Expert Referral Always Visible

| Rule | Enforcement |
|------|-------------|
| KVK referral section on every Advisory | `src/pages/Advisory.tsx` lines 544–578 — "Confirm with Local Agriculture Officer" always rendered; `tel:` link to Kisan Call Centre 1800-180-1551 |
| Referral section on every Photo triage result | `src/pages/Photo.tsx` lines 681–706 — "Expert Referral" section with KVK name + 1800-180-1551 |
| Compact referral visible even before triage is run | `src/pages/Photo.tsx` lines 726–741 — referral card shown when `!result` |
| Home page expert reminder card | `src/pages/Home.tsx` lines 600–621 — `ShieldCheck` card with `tel:18001801551` |
| `expertConfirmNote` always in advisory response | `server/services/advisoryService.js` → `expertConfirmNote` field injected by `buildGeminiRewrite()` / deterministic fallback |
| Referral on Voice Q&A responses | `server/services/askService.js` → answer always appended with KVK/KCC note |

---

## 8. Uncertainty Label — Plain Sentence

| Rule | Enforcement |
|------|-------------|
| Every advisory has `uncertainty.label` — one plain sentence | `server/services/advisoryService.js` → `buildUncertainty()` returns a single human-readable sentence |
| Confidence badge shown on advisory and home | `src/pages/Advisory.tsx` lines 496–505; `src/pages/Home.tsx` lines 254–263 |
| Weather uncertainty label shown | `src/pages/Home.tsx` lines 435–437 |
| Soil lag note shown | `src/pages/Home.tsx` lines 522–526 |

---

## 9. No Hardcoded Model Name

| Rule | Enforcement |
|------|-------------|
| Gemini model read from `GEMINI_MODEL` env, default `gemini-3.8-flash` | `server/services/geminiClient.js` → `DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash'`; `getGeminiModel()` reads `process.env.GEMINI_MODEL` |
| No `gemini-4-hydrogen` anywhere in codebase | Replaced in `server/services/geminiClient.js`, `CLAUDE.md`, `README.md`, `docs/CONTRACT.md`, `src/pages/About.tsx` (all 3 locales) |
| `GEMINI_MODEL` in `.env.example` | `server/.env.example` line `GEMINI_MODEL=gemini-3.8-flash` |

---

## 10. Voice Safety

| Rule | Enforcement |
|------|-------------|
| Voice answers trimmed to max 3 sentences | `server/services/askService.js` → `trimToMaxSentences(text, 3)` applied to both Gemini and fallback answers |
| Voice system prompt includes spoken-language guidance | `server/services/askService.js` → `SPOKEN_STYLE_GUIDANCE` imported from `geminiPrompts.js` and injected into `systemInstruction` |
| Voice answers include same KVK referral note | `server/services/askService.js` → referral appended to every answer |

---

## 11. Photo Retake Safety Gate

| Rule | Enforcement |
|------|-------------|
| Blurry or non-plant images trigger friendly retake flow | `server/services/triageService.js` → `is_plant_or_crop` and `image_quality_ok` gates in schema; `normalizeGeminiPayload()` returns `needsRetake: true` if either is false |
| Retake UI shown instead of false analysis | `src/pages/Photo.tsx` → `{result.needsRetake ? <RetakeSection> : <ResultSection>}` |

---

> **Note:** This document should be re-verified by a human reviewer before any public release. Each code location should be re-confirmed against the final deployed version.
