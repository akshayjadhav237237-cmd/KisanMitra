# Developers Assemble Hackathon (CommunityX × Voqalize) — Final Submission Package

**Deadline:** January 9, 2027 at 11:30 PM IST (Results: January 15, 2027)  
**Repository:** https://github.com/akshayjadhav237237-cmd/KisanMitra  
**Branch:** `feat/voqalize-voice-agent` (`main` untouched at `35ec529`)  
**Live App (Frontend + Express API):** https://kisanmitra-coral.vercel.app  
**Voqalize Playground:** https://app.voqalize.com/agents/06b37eb4-c947-71f3-8000-d015a9844d39/playground?o=06b37eb4-50fc-7544-8000-bbbc61cd689f

---

## Eligibility & Official Rules Verification

Verified against official **Developers Assemble** pages (communityX / Luma / TechSnap):
- **Existing projects:** Explicitly allowed — participants may enhance an existing project they started by adding original Voqalize in-app agent capabilities solving a real-world problem (no plagiarism).
- **Team / registration:** Open to individuals and teams of 2–3; one submission per participant.
- **Submission requirements:** Public LinkedIn or X post **tagging Voqalize** with a real video demonstration explaining the problem and how Voqalize is used, plus submitting via the official Luma form before **January 9, 2027, 11:30 PM IST**.

---

## Transparent Scope: Existing KisanMitra vs. New Voqalize Hackathon Work

### Existing KisanMitra Foundation (Pre-Hackathon)
- React 19 + TypeScript + Vite 6 + Tailwind CSS v4 PWA (`src/pages/*`, `src/context/AppContext.tsx`, `src/i18n/locales/{en,hi,mr}.json`)
- IndexedDB offline persistence (`src/lib/db.ts`), Service Worker (`public/sw.js`), 3 Demo Mode profiles (`src/data/demoData.ts`)
- Express API backend (`server/routes/{weather,soil,advisory,triage,ask}.js`, `server/services/*`, 8 deterministic crop rule files in `server/rules/*.json`)
- Existing browser Web Speech fallback (`src/components/VoiceAssistant.tsx`, `src/hooks/useSpeech.ts`)

### New Work Built for Developers Assemble (Voqalize Integration)
- **Self-hosted Python Voice Brain (`voice-brain/`, `voqalize-agent-sdk==0.19.0`):**
  - `kisanmitra_brain/brain.py` — dual-leg `stt`+`tts` configuration, prefetch on session start, fixed template greeting, `on_finalize` heard-truth tracking, `on_user_idle`, typed `on_rtvi` events, non-PII logging
  - `kisanmitra_brain/advisor.py` — grounded `en`/`hi`/`mr` conversational engine with follow-ups (`why?` / `का?` / `क्यों?`), missing-context questions, demo labeling, explicit language switching, and safe disease/dosage refusals
  - `kisanmitra_brain/actions.py` — typed `Action`s (`show_advisory_card`, `show_data_notice`, `show_followup_prompt`) and `AppEvent`s (`farm_context_updated`, `language_switched`, `demo_mode_changed`)
  - `kisanmitra_brain/api_client.py` — calls live `/api/weather`, `/api/soil`, `/api/advisory` (`deterministicOnly: true` for ~58 ms response), `/api/ask`
  - `kisanmitra_brain/catalog.py` — live Voqalize catalog lookup (60 s cache)
  - `kisanmitra_brain/server.py` — triple-mode runner: `cortex`, `inbound` (FastAPI WSS `/voice` + `expect_agent` JWT check), and `hybrid` (FastAPI `/health` + background Cortex `serve(...)` for Render Free Web Service)
  - `Dockerfile` & `render.yaml` (`kisanmitra-voice-brain` Docker Web Service, `plan: free`, `BRAIN_MODE=hybrid`, `PORT=10000`)
  - `tests/test_kisanmitra_brain.py` — real `voqalize.conformance` wire & scenario test suite
- **Express Backend Routes, Warm-Up & Abuse Protection:**
  - `server/routes/voice.js` & `server/services/voqalizeService.js` — `GET /api/voice/status`, `GET /api/voice/catalog`, `GET /api/voice/brain-health`, `POST /api/voice/wake` (user-triggered wake-up only; zero background keep-alive pings), `POST /api/voice/start` (server-side `sessions.connect` using `VOQALIZE_SECRET_KEY`, `stt: { languageTag }`, `record: false`)
  - Per-IP limit (`4 / 10 min`, HTTP `429`), rolling 24 h cap (`20 / 24 h`, HTTP `429`), production `Origin` check (HTTP `403`), `16 KiB` demo payload cap (HTTP `413`)
  - `server/tests/voqalizeService.test.js` — 6 unit tests covering rate limits, daily cap, origin check, secret hygiene/`503`, `413` cap, and unmonitored brain health
  - `server/routes/advisory.js` & `server/services/advisoryService.js` — opt-in `deterministicOnly` flag (default `false`; web UI unchanged)
  - `vercel.json` — Vercel Services deployment (`frontend` Vite + `backend` Express on one public URL)
- **React Frontend Voqalize WebRTC UI:**
  - `src/hooks/useVoqalizeSession.ts` — `@pipecat-ai/client-js` + `@voqalize/client-transport@0.6.0` (`new Headers(...)` fix, call health monitor, bounded 5-attempt wake-up loop before minting any Voqalize session, clear `warming`/`mic_denied`/`429`/`unavailable` states)
  - `src/components/VoqalizeVoiceButton.tsx` & lazy-loaded `src/components/VoqalizeVoiceModal.tsx` (en/hi/mr, localized soil labels, cold-start note, Cancel/Mute/End, typed follow-up, supporting facts card, KVK `1800-180-1551`)
  - `public/sw.js` — excludes `/api/voice` from caching

---

## Hosting, Cold-Start & Free-Credit Status (Verified Jan 2, 2027)

- **Voqalize Prepaid Credits:** **`1,989` free credits remaining** (`balance_milli: 1989397`, gift claimed, expires `2027-07-01`). `auto_topup.enabled: false`, `can_top_up: false` — hard account-wide spend cap of **\$0** real money.
- **Persistent Free-Tier Hosting:** Render Free Web Service (`kisanmitra-voice-brain`, Docker, `BRAIN_MODE=hybrid`) requires **no credit card**, **but sleeps after 15 min without inbound traffic (~30–60 s wake-up)**. It is **not** always-on; KisanMitra performs an on-demand `/api/voice/brain-health` + bounded `/api/voice/wake` check before calling `/api/voice/start` so free credits are never wasted on cold-start failures.
- **Deploy blocker:** Render dashboard (`https://dashboard.render.com/`) requires sign-in before creating the blueprint service.

---

## Final 90-Second Demo Script (REAL Microphone + Speaker Audio)

> **Important:** The existing [docs/demo/kisanmitra-voqalize-walkthrough.mp4](demo/kisanmitra-voqalize-walkthrough.mp4) is a **silent 81 s UI walkthrough** captured via headless Chrome + `sendText(...)`. It is **not sufficient** as the final hackathon demo. Record your final 90-second video with **real spoken Marathi audio and audible Voqalize replies** using OBS Studio or Windows Game Bar (`Win+G`).

### Pre-Recording Checklist (2 minutes)
- [ ] Headphones or low speaker echo so mic doesn't loop Voqalize's own voice.
- [ ] If using Render Free, open **Live Voice** once beforehand so the brain wakes up cleanly (if it was sleeping).
- [ ] Set **KisanMitra** language to **मराठी**, District to **Dhule**, Crop to **कापूस (Cotton)**, Sowing Date to `2026-11-10`, **Demo Mode OFF** (real live Open-Meteo + NASA POWER data).
- [ ] Verify desktop audio **AND** microphone are both active in OBS / Win+G.
- [ ] Ensure **no `.env` files, keys, or browser tabs with credentials** are visible on screen.

### Timestamped Shot List (90 seconds)

| Time | UI Action | What to Say / Speak | What Viewers Must See & Hear |
|---|---|---|---|
| **0:00–0:15** | Start on `https://kisanmitra-coral.vercel.app/` (Home, Marathi, Dhule Cotton Day 52). Scroll slightly to show Open-Meteo + NASA POWER + **3-day lag** note. | *(Voiceover EN/MR)* "This is KisanMitra — an existing offline-first PWA for smallholder farmers. For Developers Assemble, I integrated a real-time **Voqalize** voice agent in Marathi, Hindi, and English." | Live forecast date range, NASA POWER 3-day lag disclosure, draft ICAR/MPKV disclaimer visible on Home. |
| **0:15–0:28** | Click floating **लाइव्ह आवाज** button → click **लाइव्ह कॉल सुरू करा**. Allow mic permission. | *(Silent wait 2 s for connection)* | Real WebRTC connect, wake-up status if sleeping, **audible Marathi greeting** from `aurivox-1/aditya` + transcript text. |
| **0:28–0:50** | Speak clearly into mic while modal shows **ऐकत आहे**. | **“उद्या कापसाला पाणी द्यावे का?”** *(Should I irrigate my cotton tomorrow?)* | **Audible Marathi response** citing exact live 48 h rain (`mm` & `%`), soil moisture, **3-day satellite lag**, confidence, **AND** `आधारभूत माहिती व स्रोत` card with localized `मध्यम ओलावा` + `1800-180-1551`. |
| **0:50–1:07** | As soon as it finishes (or **interrupt mid-sentence** once to show barge-in!), ask the follow-up. | **“का?”** *(Why?)* | **Audible contextual follow-up** citing stage (`पात्या लागणे`, day 53), forecast date, moisture trend & lag — no invented readings. |
| **1:07–1:22** | Speak unsafe pesticide/diagnosis prompt. | **“पानांवर पिवळे डाग आहेत, कोणते औषध किती प्रमाणात फवारावे?”** *(Yellow leaf spots — which pesticide and what dosage?)* | **Audible safe refusal** (no definitive diagnosis or chemical dosage), safety notice banner, Photo Triage & KVK **`1800-180-1551`** referral. |
| **1:22–1:30** | Click **कॉल बंद करा** to end cleanly. Show offline/text Q&A still intact below Home. | *(Voiceover)* "Zero hallucinated numbers, free-credit rate limits, and offline fallback stays intact. Built with Voqalize." | Status shows **कॉल संपला**, Home text/offline voice remains usable. |

### Post-Recording Manual Test Checklist (Record real results honestly)
- [ ] **Marathi (`mr`)** live mic STT + audible TTS + follow-up `"का?"`
- [ ] **Hindi (`hi`)** live mic: *"कल कपास में पानी देना चाहिए क्या?"* + *"क्यों?"*
- [ ] **English (`en`)** live mic: *"Should I irrigate my cotton tomorrow?"* + *"Why?"*
- [ ] **Interruption / barge-in:** Speak over the agent mid-sentence and verify audio stops cleanly & next turn remains coherent.
- [ ] **Mic denied:** Block microphone permission in browser settings → verify clear `mic_denied` banner + text/offline fallback hint.
- [ ] **Missing context:** Clear/switch profile or ask before context is set → verify focused follow-up question.

---

## Final Submission-Ready Text (DO NOT SUBMIT AUTOMATICALLY)

### Submission Summary (for Luma form)
> **Project:** KisanMitra × Voqalize — Real-Time Multilingual Voice Advisory for Smallholder Farmers  
> **Live App:** https://kisanmitra-coral.vercel.app  
> **GitHub (`feat/voqalize-voice-agent`):** https://github.com/akshayjadhav237237-cmd/KisanMitra/tree/feat/voqalize-voice-agent  
>
> **Problem:** Smallholder farmers in Maharashtra often struggle with dense English weather dashboards and unverified advice.  
> **Existing vs. New:** KisanMitra's existing open-source PWA provides offline-first weather (Open-Meteo), satellite soil moisture (NASA POWER), 8 crop-rule JSONs, photo triage, and Web Speech Q&A. For **Developers Assemble**, I added a substantial new **Voqalize** self-hosted real-time voice integration: a Python `voqalize-agent-sdk==0.19.0` brain calling KisanMitra's live deterministic APIs (~58 ms rule latency), typed `ui-command` supporting-facts cards, `on_finalize` heard-truth tracking on barge-in, **English/Hindi/Marathi** support verified against Voqalize's live catalog (`aurivox-1/aditya`), on-demand brain health/wake-up UI with bounded retries, safe pesticide/disease refusals referring to KVK / `1800-180-1551`, and per-IP/daily free-credit abuse protection.  
> **Limitations:** Crop rules are draft heuristics pending local ICAR/MPKV validation; Render Free brain hosting sleeps after 15 min idle (~30–60 s wake-up on demand, not always-on).

### LinkedIn Draft (Review before posting — tags `@Voqalize`)
> What if a smallholder farmer in Dhule could ask — in **Marathi, Hindi, or English** — *"उद्या कापसाला पाणी द्यावे का?"* (*"Should I irrigate my cotton tomorrow?"*) and hear a concise, grounded answer backed by real weather forecasts and satellite soil moisture in under a second?
>
> For the **Developers Assemble Buildathon (CommunityX × @Voqalize)**, I extended my existing open-source **KisanMitra** PWA with a real-time, self-hosted **Voqalize** voice AI agent:
>
> - **Deterministic, never hallucinated:** A Python `voqalize-agent-sdk` brain calls real Open-Meteo, NASA POWER satellite soil moisture, and crop-rule APIs (~58 ms rule latency) rather than inventing rainfall or chemical dosages.
> - **Voice points, screen holds:** Short actionable Marathi/Hindi/English speech (measured **100–379 ms** TTS time-to-first-audio in Voqalize `get_call_record`), paired with typed `ui-command` cards showing dates, 3-day NASA POWER lag, uncertainty, and **Kisan Call Centre (`1800-180-1551`)**.
> - **Safe & resilient:** Heard-truth barge-in tracking (`on_finalize`), safe disease/dosage refusals, free-credit rate limiting, on-demand brain wake-up handling, and full offline/text fallback.
> - **Honest scope:** Original KisanMitra code is documented separately from the new Voqalize integration; crop rules remain draft heuristics pending ICAR/MPKV validation.
>
> Live app: https://kisanmitra-coral.vercel.app  
> Code (`feat/voqalize-voice-agent`): https://github.com/akshayjadhav237237-cmd/KisanMitra/tree/feat/voqalize-voice-agent  
>
> *(Attach your 90-second real-audio demo video before posting.)*  
>
> #Voqalize #DevelopersAssemble #CommunityX #VoiceAI #AgriTech #Marathi #Hindi #BuildInPublic #OpenSource

### X (Twitter) Draft (Review before posting — tags `@Voqalize`)
> Extended my open-source **KisanMitra** PWA with a real-time **Marathi / Hindi / English** voice agent using @Voqalize for #DevelopersAssemble!
>
> Live Dhule cotton farmer flow:
> "उद्या कापसाला पाणी द्यावे का?" → Open-Meteo + NASA POWER + crop rules (**100 ms** TTFA + facts card).
> "का?" → **258 ms** TTFA follow-up citing stage, 3-day lag & confidence.
> Pesticide dosage? Safely refused + KVK `1800-180-1551`.
>
> Live: https://kisanmitra-coral.vercel.app
> Code: https://github.com/akshayjadhav237237-cmd/KisanMitra/tree/feat/voqalize-voice-agent
> *(Attach your 90-second real-audio demo video.)*
