# Developers Assemble Hackathon (CommunityX × Voqalize) — Submission Prep

**Deadline:** January 9, 2027 at 11:30 PM IST  
**Branch:** `feat/voqalize-voice-agent`  
**Repository:** https://github.com/akshayjadhav237237-cmd/KisanMitra

---

## Clear Separation: Existing vs. New Hackathon Work

### Existing KisanMitra Code (Pre-Hackathon)
- React 19 + TypeScript + Vite 6 + Tailwind CSS v4 PWA (`src/pages/*`, `src/context/AppContext.tsx`, `src/i18n/locales/{en,hi,mr}.json`)
- IndexedDB offline persistence (`src/lib/db.ts`), Service Worker (`public/sw.js`), Demo Mode (`src/data/demoData.ts`)
- Express API backend (`server/routes/{weather,soil,advisory,triage,ask}.js`, `server/services/*`, 8 deterministic crop rule files in `server/rules/*.json`)
- Existing browser Web Speech fallback (`src/components/VoiceAssistant.tsx`, `src/hooks/useSpeech.ts`)

### New Work Built for Developers Assemble (Voqalize Integration)
- **Self-hosted Python Voice Brain (`voice-brain/`)** built on pinned `voqalize-agent-sdk==0.19.0`:
  - `voice-brain/kisanmitra_brain/brain.py` — `Brain` subclass with dual-leg `stt`+`tts`, prefetch on start, fixed template greeting, `on_finalize` heard-truth tracking, `on_user_idle`, typed `on_rtvi` events, non-PII logging
  - `voice-brain/kisanmitra_brain/advisor.py` — Grounded `en`/`hi`/`mr` conversational engine supporting natural follow-ups (`why?` / `का?` / `क्यों?`), missing-context questions, demo labeling, explicit language switching, and safety refusals (no definitive diagnosis or pesticide dosage)
  - `voice-brain/kisanmitra_brain/actions.py` — Typed `Action`s (`show_advisory_card`, `show_data_notice`, `show_followup_prompt`) and `AppEvent`s (`farm_context_updated`, `language_switched`, `demo_mode_changed`)
  - `voice-brain/kisanmitra_brain/api_client.py` — Calls existing deterministic KisanMitra Express APIs (`/api/weather`, `/api/soil`, `/api/advisory`, `/api/ask`) with `deterministicOnly: true` for real-time responsiveness (~58 ms)
  - `voice-brain/kisanmitra_brain/catalog.py` — Reads live `https://app.voqalize.com/api/v1/catalog.get` (60 s cache)
  - `voice-brain/kisanmitra_brain/server.py` — Dual-mode runner (`cortex` relay for local/outbound hosting; `inbound` FastAPI WSS `/voice` with `expect_agent` JWT check)
  - `voice-brain/Dockerfile` — Container build for persistent brain hosting
  - `voice-brain/tests/test_kisanmitra_brain.py` — Real `voqalize.conformance` wire & scenario test suite
- **Express Server Voqalize Routes:**
  - `server/services/voqalizeService.js` & `server/routes/voice.js` — `GET /api/voice/status`, `GET /api/voice/catalog`, `POST /api/voice/start` (server-side `sessions.connect` using `VOQALIZE_SECRET_KEY`, sending `stt: { languageTag }`)
  - `server/routes/advisory.js` & `server/services/advisoryService.js` — Opt-in `deterministicOnly` flag (default `false`; existing web UI unchanged)
  - `api/index.js` & updated `vercel.json` — Same-origin Vercel serverless deployment wrapper
- **Frontend Voqalize WebRTC UI:**
  - `src/hooks/useVoqalizeSession.ts` — `@pipecat-ai/client-js` + `@voqalize/client-transport@0.6.0` with `new Headers(...)` conversion, call health monitoring, live transcript, `ui-command` card rendering, mute/end/`sendText`/`sendUIEvent`, and explicit mic-denied / unconfigured / unavailable / credit error states
  - `src/components/VoqalizeVoiceButton.tsx` — Unobtrusive floating button above bottom nav (keeps existing UI intact)
  - `src/components/VoqalizeVoiceModal.tsx` — Lazy-loaded live voice dialog (74.5 kB gzip; keeps initial app load at 102.4 kB gzip) with `English` / `हिन्दी` / `मराठी` switching, localized soil labels, demo badge, supporting facts card, satellite lag & KVK `1800-180-1551` referral
  - `public/sw.js` — Excludes `/api/voice` from caching

---

## 90-Second Demo Script (Voqalize Live Voice)

1. **0:00–0:15 | Context & Existing KisanMitra App**
   - Open KisanMitra (Dhule, Maharashtra — Cotton, Day 52, Marathi UI).
   - Point out existing Open-Meteo 7-day forecast and NASA POWER soil moisture (with 3-day satellite lag disclosure).
2. **0:15–0:30 | Open Live Voqalize Voice**
   - Tap **लाइव्ह आवाज (Live Voice)** floating button → modal opens in Marathi.
   - Tap **लाइव्ह कॉल सुरू करा (Start Live Call)** → WebRTC connects via `POST /api/voice/start` (server-side `sk_*` key) to Voqalize (`signal.voqalize.com`) and the self-hosted Python brain (`cortex.prod.voqalize.com`).
   - Hear & see instant template greeting in Marathi (`aurivox-1/aditya`).
3. **0:30–0:55 | Irrigation Question → Grounded Rule Answer + Supporting Facts Card**
   - Ask: **“उद्या कापसाला पाणी द्यावे का?”** (*Should I irrigate my cotton tomorrow?*)
   - KisanMitra speaks short, actionable Marathi guidance grounded in live Open-Meteo + NASA POWER + `cotton.json` (no invented numbers) and simultaneously renders `show_advisory_card` with rainfall (`mm` & `%`), soil moisture, **3-day satellite lag**, confidence badge, and **KVK / `1800-180-1551`**.
4. **0:55–1:15 | Natural Follow-Up (“का?”)**
   - Ask: **“का?”** (*Why?*)
   - KisanMitra explains the `पात्या लागणे` (Day 52 squaring) stage rule, forecast start date, moisture trend, and satellite lag — sub-300 ms time-to-first-audio measured in Voqalize `get_call_record`.
5. **1:15–1:30 | Safety, Interruption & Offline Resilience**
   - Mention barge-in heard-truth tracking (`on_finalize` keeps only `fin.heard`), explicit demo badges, pesticide/disease safety refusal with KVK referral, and intact offline/text fallback when Voqalize or network is unavailable.

---

## Draft LinkedIn / X Post (DO NOT PUBLISH — FOR REVIEW)

### LinkedIn Draft
> What if a smallholder farmer in Dhule could simply ask—in Marathi—*"उद्या कापसाला पाणी द्यावे का?"* (*"Should I irrigate my cotton tomorrow?"*) and hear a grounded, honest answer backed by real weather forecasts and satellite soil data in under a second?
>
> For the **Developers Assemble Hackathon (CommunityX × Voqalize)**, I extended my existing open-source **KisanMitra** PWA with a real-time, self-hosted **Voqalize** voice AI agent supporting **English, Hindi, and Marathi**:
>
> - **Deterministic, not hallucinated:** Instead of letting an LLM invent rainfall or pesticide dosages, the self-hosted Python `voqalize-agent-sdk` brain calls KisanMitra's real Open-Meteo, NASA POWER satellite soil moisture, and ICAR/MPKV-aligned crop-rule APIs directly (~58 ms advisory latency).
> - **Voice points, screen holds:** Speech gives short actionable guidance (first audio byte measured at **256–302 ms** on a live Marathi call!), while typed Voqalize `ui-command` actions render source dates, NASA POWER processing lag, confidence level, and **Kisan Call Centre (`1800-180-1551`)** referral right on screen.
> - **Built for interruption & honesty:** Tracks `on_finalize` heard-truth on barge-in, labels demo data explicitly, refuses unsafe pesticide dosage or definitive disease diagnoses, and keeps KisanMitra's offline/text fallback untouched.
> - **Transparently open:** Original KisanMitra PWA/API code is clearly separated from the new Voqalize voice integration on branch `feat/voqalize-voice-agent`.
>
> Repo: https://github.com/akshayjadhav237237-cmd/KisanMitra  
> Live demo: https://kisanmitra-coral.vercel.app
>
> #Voqalize #DevelopersAssemble #VoiceAI #AgriTech #Marathi #Hindi #BuildInPublic #OpenSource

### X (Twitter) Draft
> Built a real-time **Marathi, Hindi & English** farming voice assistant for **KisanMitra** using @voqalize for the CommunityX × Voqalize hackathon!
>
> Real Dhule cotton farmer flow:
> "उद्या कापसाला पाणी द्यावे का?" → live Open-Meteo + NASA POWER + crop rules → **302ms** TTFA + supporting facts card.
> "का?" → **256ms** TTFA follow-up citing stage, lag & confidence.
>
> Zero invented numbers. Offline/text fallback intact.
> Code: https://github.com/akshayjadhav237237-cmd/KisanMitra
> Demo: https://kisanmitra-coral.vercel.app
