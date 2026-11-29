# KisanMitra — Pune Switch Audit

> Generated: 2026-11-29. Documents every file containing "Dhule", "Nashik", "Latur", "Dhulia".
> Total: 192 matches across 12 files.

---

## File Ownership by Subagent

| Subagent | Role | Files owned |
|----------|------|-------------|
| **SA1** | Location data | `src/data/locations.ts`, `src/pages/Photo.tsx`, `src/context/AppContext.tsx` |
| **SA2** | Demo data | `src/data/demoData.ts` |
| **SA3** | Crop rules | `server/rules/*.json`, `src/data/cropCalendar.json` |
| **SA4** | UI & i18n text | `src/i18n/locales/en.json`, `src/i18n/locales/hi.json`, `src/i18n/locales/mr.json` |
| **SA5** | Docs | `docs/DEMO_SCRIPT.md`, `docs/PITCH_DECK.md`, `docs/FARMER_INTERVIEW_GUIDE.md`, `docs/EXPERT_VALIDATION.md`, `docs/ASSUMPTIONS.md`, `README.md`, `CLAUDE.md` |
| **SA6** | Tests | `e2e/` or `playwright.config.ts`, any test files |

---

## File-by-File Reference List

### CLAUDE.md
- L57 [dhule]: locations.ts default comment → update to Pune

### README.md
- L9 [dhule]: "default: Dhule, Maharashtra" → Pune, Maharashtra
- L20 [dhule]: "Dhule Cotton (Day 48)" demo profile → Junnar Onion
- L139 [dhule]: Demo pill text → Junnar profile
- L140 [nashik/latur]: "Nashik Onion / Latur Soybean" → Baramati Jowar / Shirur Wheat

### docs/ASSUMPTIONS.md
- L3 [dhule]: Default location → Pune, Maharashtra (lat 18.5204, lon 73.8567)

### docs/DEMO_SCRIPT.md
- L18 [dhule]: "One-Tap Demo (Dhule Cotton Farmer)" → "One-Tap Demo (Junnar Onion Farmer)"
- L22 [dhule]: demo narrative → Junnar onion narrative
- L64 [dhule]: "Dhule Cotton / Nashik Onion / Latur Soybean" → Junnar Onion / Baramati Jowar / Shirur Wheat

### docs/EXPERT_VALIDATION.md
- L61 [dhule]: KVK contact → KVK Narayangaon or KVK Baramati

### docs/FARMER_INTERVIEW_GUIDE.md
- L51 [dhule]: Example village → Junnar, Pune, Maharashtra

### docs/PITCH_DECK.md
- L30 [dhule]: "default Dhule" → "default Pune"
- L40 [dhule]: demo narrative → Junnar Onion Demo
- L75 [dhule]: "Field interviews in Dhule, Nashik & Latur" → Pune district talukas
- L85 [dhule]: "FPO Dhule / Nashik / Latur" → Pune district FPOs

### docs/REMAINING.md
- L61, L100 [dhule/nashik/latur]: historical done/WIP items — leave as historical record (do not update)

### src/context/AppContext.tsx
- L86 [dhule]: `'dhule-cotton'` fallback → `'junnar-onion'`
- L275 [dhule]: same fallback string → `'junnar-onion'`
- L546 [dhule]: same fallback string → `'junnar-onion'`

### src/data/demoData.ts (complete replacement)
- 160+ lines referencing dhule/nashik/latur → replace all 3 profiles:
  - Profile 1: `junnar-onion` (Junnar, Pune — onion Day 42, kharif, moderate soil)
  - Profile 2: `baramati-jowar` (Baramati, Pune — jowar Day 55, rabi, dry soil)
  - Profile 3: `shirur-wheat` (Shirur, Pune — wheat Day 60, rabi, moderate soil)

### src/data/locations.ts
- L3: `DEFAULT_DISTRICT_ID = 'dhule'` → `'pune'`
- L7–13: dhule district entry → move below pune talukas, keep it
- L15–21: nashik entry → keep, stays in list
- L23–29: latur entry → keep, stays in list
- Add Pune talukas as sub-entries or move `pune` district to top of DISTRICTS array

### src/pages/Photo.tsx
- L111: `getDistrictById('dhule')` → `getDistrictById('pune')`

---

## Assumptions (Pune Focus)
1. Default fallback location: **Pune, Maharashtra** (lat 18.5204, lon 73.8567)
2. Demo Profile 1 (default): **Junnar — Onion** (Junnar taluka, Pune dist; KVK Narayangaon)
3. Demo Profile 2: **Baramati — Jowar** (Baramati taluka; KVK Baramati)
4. Demo Profile 3: **Shirur — Wheat** (Shirur taluka; KVK Baramati)
5. Expert contacts: KVK Narayangaon, KVK Baramati, MPKV Rahuri, College of Agriculture Pune
6. Crop rules unchanged — Pune region uses same kharif/rabi seasons as western Maharashtra
7. Existing Dhule/Nashik/Latur entries remain in DISTRICTS list (farmers anywhere can use them)
8. No new crop types added
