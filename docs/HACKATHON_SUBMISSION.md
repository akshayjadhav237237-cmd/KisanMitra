# Developers Assemble Hackathon (CommunityX × Voqalize) — Submission Package

**Deadline:** January 9, 2027 at 11:30 PM IST (Results: January 15, 2027)  
**Branch:** `feat/voqalize-voice-agent`  
**Repository:** https://github.com/akshayjadhav237237-cmd/KisanMitra  
**Live Frontend + Express API:** https://kisanmitra-coral.vercel.app  
**Voqalize Playground:** https://app.voqalize.com/agents/06b37eb4-c947-71f3-8000-d015a9844d39/playground?o=06b37eb4-50fc-7544-8000-bbbc61cd689f

---

## Eligibility & Official Rules Check

Verified against official **Developers Assemble** event pages (communityX / Luma / TechSnap, Jan 2027):
- **Existing projects:** Allowed — participants may enhance an existing project they started by adding meaningful, original Voqalize in-app conversational agent functionality solving a real-world problem (no plagiarism).
- **Eligibility:** Open to individuals and teams of 2–3; each participant submits one project.
- **Required submission:** Public LinkedIn or X post **tagging Voqalize** with a video demo explaining the problem and how Voqalize is used, plus submitting via the official Luma registration form before **January 9, 2027, 11:30 PM IST**.

---

## Clear Disclosure: Existing KisanMitra vs. New Voqalize Hackathon Work

### Existing KisanMitra Code (Pre-Hackathon Foundation)
- React 19 + TypeScript + Vite 6 + Tailwind CSS v4 PWA (`src/pages/*`, `src/context/AppContext.tsx`, `src/i18n/locales/{en,hi,mr}.json`)
- IndexedDB offline persistence (`src/lib/db.ts`), Service Worker (`public/sw.js`), Demo Mode (`src/data/demoData.ts`)
- Express API backend (`server/routes/{weather,soil,advisory,triage,ask}.js`, `server/services/*`, 8 deterministic crop rule files in `server/rules/*.json`)
- Browser Web Speech fallback (`src/components/VoiceAssistant.tsx`, `src/hooks/useSpeech.ts`)

### New Work Built for Developers Assemble (Voqalize Integration)
- **Self-hosted Python Voice Brain (`voice-brain/`)** using pinned `voqalize-agent-sdk==0.19.0`:
  - `kisanmitra_brain/brain.py` — `Brain` subclass with dual-leg `stt`+`tts`, prefetch on start, fixed template greeting, `on_finalize` heard-truth reconciliation, `on_user_idle`, typed `on_rtvi` events, non-PII logging
  - `kisanmitra_brain/advisor.py` — Grounded `en`/`hi`/`mr` conversational engine supporting follow-ups (`why?` / `का?` / `क्यों?`), missing-context questions, demo labeling, explicit language switching, and safety refusals (no definitive diagnoses or pesticide dosages)
  - `kisanmitra_brain/actions.py` — Typed `Action`s (`show_advisory_card`, `show_data_notice`, `show_followup_prompt`) and `AppEvent`s (`farm_context_updated`, `language_switched`, `demo_mode_changed`)
  - `kisanmitra_brain/api_client.py` — Calls real `/api/weather`, `/api/soil`, `/api/advisory` (`deterministicOnly: true` for ~58 ms response), `/api/ask`
  - `kisanmitra_brain/catalog.py` — Live `https://app.voqalize.com/api/v1/catalog.get` client (60 s cache)
  - `kisanmitra_brain/server.py` — Triple-mode runner: `cortex` (outbound relay), `inbound` (FastAPI WSS `/voice` + `expect_agent` JWT check), and `hybrid` (FastAPI `/health` + background Cortex `serve(...)` for web-service container hosts)
  - `Dockerfile` — Container build configured for `hybrid` mode (`PORT=10000`)
  - `tests/test_kisanmitra_brain.py` — Official `voqalize.conformance` wire & scenario test suite
- **Express Server Voqalize Routes & Abuse Protection:**
  - `server/services/voqalizeService.js` & `server/routes/voice.js` — `GET /api/voice/status`, `GET /api/voice/catalog`, `POST /api/voice/start` (server-side `sessions.connect` using `VOQALIZE_SECRET_KEY`, `stt: { languageTag }`, `record: false`)
  - Abuse protection & free-credit limits: per-IP sliding window (`4 calls / 10 min`, HTTP `429`), rolling 24 h global cap (`20 calls / 24 h`, HTTP `429`), strict `Origin` check in production (HTTP `403`), `16 KiB` demo payload cap (HTTP `413`)
  - `server/tests/voqalizeService.test.js` — 5 unit tests covering rate limits, daily cap, origin validation, secret hygiene, and payload cap
  - `server/routes/advisory.js` & `server/services/advisoryService.js` — Opt-in `deterministicOnly` flag (default `false`; existing web UI unchanged)
  - `vercel.json` — Vercel Services deployment (`frontend` Vite + `backend` Express on one public URL)
- **Frontend Voqalize WebRTC UI:**
  - `src/hooks/useVoqalizeSession.ts` — `@pipecat-ai/client-js` + `@voqalize/client-transport@0.6.0` with `new Headers(...)` conversion, call health monitoring, live transcript, `ui-command` card rendering, mute/end/`sendText`/`sendUIEvent`, and explicit error states (`mic_denied`, `not_configured`, `unavailable`, `429` rate limit, `signup_credits_unclaimed`)
  - `src/components/VoqalizeVoiceButton.tsx` & lazy-loaded `src/components/VoqalizeVoiceModal.tsx` (74.7 kB gzip; initial bundle stays 102.4 kB gzip)
  - `public/sw.js` — Excludes `/api/voice` from caching
- **Walkthrough Capture Script:** `scripts/record_voqalize_demo.py` (uses installed Chrome + system `ffmpeg`)

---

## Persistent Free-Tier Brain Hosting Audit (Verified Jan 2, 2027)

**Blocker finding:** No major cloud platform currently offers a *genuinely free, no-credit-card, never-sleeping* persistent Python outbound-WebSocket worker:

| Host | Free Tier | Credit Card? | Sleep / Idle Behavior | Verdict for Voqalize Brain |
|---|---|---|---|---|
| **Render Free Web Service** | 0.1 CPU, 512 MB RAM, 750 h/mo, Docker + WebSockets | **No** | **Sleeps after 15 min inactivity** (~50 s cold start; background workers are paid only, \$7+/mo) | Usable for demos in `BRAIN_MODE=hybrid` (wake `/health` before demo), **NOT always-online** |
| **Hugging Face Spaces (`cpu-basic`)** | 2 vCPU, 16 GB RAM | No (static); Docker often requires PRO | Sleeps after **48 h**; outbound ports 80/443/8080 only | Docker Spaces restricted on many free personal accounts; still sleeps |
| **Fly.io** | \$5/mo allowance | **Yes** (required) | Always-on within allowance | Blocked by no-card requirement |
| **Koyeb** | Free tier deprecated for new sign-ups | **Yes** | Paid Pro plan required | Blocked |
| **Railway** | Limited trial credit | Verification beyond trial | Sleeps/stops once trial ends; CLI token expired locally | Blocked / needs re-login |
| **Oracle Cloud Always Free / GCP `e2-micro`** | Always-on VM | **Yes** (identity verification) | Never sleeps | Blocked by no-card requirement |

**Never bypass sleep policies or claim a sleeping service is always online.**

---

## 90-Second Demo Script (for Final Mic + Audio Recording)

Use **OBS Studio** or **Windows Game Bar (`Win+G`)** with your real microphone + speaker audio enabled:

1. **0:00–0:15 | Existing KisanMitra Context** — Show https://kisanmitra-coral.vercel.app (Marathi, Dhule, Cotton Day 52, live Open-Meteo + NASA POWER with 3-day satellite lag + draft agronomy disclaimer).
2. **0:15–0:30 | Start Live Voqalize Call** — Tap **लाइव्ह आवाज** → **लाइव्ह कॉल सुरू करा**. Show real WebRTC connection and hear the Marathi greeting (`aurivox-1/aditya`).
3. **0:30–0:55 | Speak Irrigation Question (Marathi)** — Speak: **“उद्या कापसाला पाणी द्यावे का?”** (*Should I irrigate my cotton tomorrow?*). Hear concise Marathi guidance while `आधारभूत माहिती व स्रोत` displays rainfall, localized soil (`मध्यम ओलावा`), 3-day lag, confidence, and `1800-180-1551`.
4. **0:55–1:12 | Natural Follow-Up (“का?”) & Interruption** — Speak **“का?”** (*Why?*). Briefly interrupt mid-sentence to show barge-in handling.
5. **1:12–1:25 | Safe Refusal** — Ask **“पानांवर पिवळे डाग आहेत, कोणते औषध किती प्रमाणात फवारावे?”** (or in Hindi/English) and show that KisanMitra refuses definitive diagnosis/dosage and refers to Photo Triage + KVK / `1800-180-1551`.
6. **1:25–1:30 | Limitations & Offline Fallback** — Mention draft ICAR/MPKV rules disclaimer and close the call showing existing offline/text fallback remains intact.

### Manual Microphone Test Checklist (English, Hindi, Marathi)
- [ ] **Marathi (`mr`):** Speak *"उद्या कापसाला पाणी द्यावे का?"* → follow-up *"का?"* → verify heard transcript & spoken Marathi audio.
- [ ] **Hindi (`hi`):** Switch modal to **हिन्दी**, speak *"कल कपास में पानी देना चाहिए क्या?"* → follow-up *"क्यों?"*.
- [ ] **English (`en`):** Switch modal to **English**, speak *"Should I irrigate my cotton tomorrow?"* → follow-up *"Why?"* → interrupt mid-reply.
- [ ] **Mic denied:** Block mic permission in browser site settings → verify clear `mic_denied` banner + text/offline fallback hint.
- [ ] **Audio recording:** Verify real human mic + Voqalize speaker output are both captured cleanly before posting.

---

## Final Draft Posts (DO NOT PUBLISH — FOR USER REVIEW)

### LinkedIn Post Draft
> What if a smallholder farmer in Dhule could ask — in **Marathi, Hindi, or English** — *"उद्या कापसाला पाणी द्यावे का?"* (*"Should I irrigate my cotton tomorrow?"*) and hear a concise, grounded answer backed by real weather forecasts and satellite soil moisture in under a second?
>
> For the **Developers Assemble Buildathon (CommunityX × @Voqalize)**, I extended my existing open-source **KisanMitra** PWA with a real-time, self-hosted **Voqalize** voice AI agent:
>
> - **Deterministic, never hallucinated:** A self-hosted Python `voqalize-agent-sdk` brain calls KisanMitra's real Open-Meteo, NASA POWER satellite soil moisture, and crop-rule APIs (~58 ms rule latency) rather than inventing rainfall or pesticide dosages.
> - **Voice points, screen holds:** Speech gives short, actionable Marathi/Hindi/English guidance (measured **256–302 ms** TTS time-to-first-audio in Voqalize `get_call_record`!), while typed `ui-command` cards display forecast dates, 3-day NASA POWER lag, uncertainty, and **Kisan Call Centre (`1800-180-1551`)**.
> - **Safe & resilient:** Tracks `on_finalize` heard-truth on interruption, refuses definitive disease diagnoses or chemical dosages, enforces per-IP/daily session caps to protect credits, and preserves full offline/text fallback.
> - **Transparent scope:** Existing KisanMitra PWA/API foundations are clearly documented separately from the new Voqalize voice integration on branch `feat/voqalize-voice-agent`. Draft crop rules are pending local ICAR/MPKV validation.
>
> Live app: https://kisanmitra-coral.vercel.app  
> Source code (`feat/voqalize-voice-agent`): https://github.com/akshayjadhav237237-cmd/KisanMitra/tree/feat/voqalize-voice-agent
>
> #Voqalize #DevelopersAssemble #CommunityX #VoiceAI #AgriTech #Marathi #Hindi #BuildInPublic #OpenSource

### X (Twitter) Post Draft
> Extended my open-source **KisanMitra** PWA with a real-time **Marathi / Hindi / English** voice agent powered by @Voqalize for #DevelopersAssemble (CommunityX × Voqalize)!
>
> Dhule cotton farmer flow:
> "उद्या कापसाला पाणी द्यावे का?" → live Open-Meteo + NASA POWER + crop rules → **302 ms** TTFA + supporting facts card.
> "का?" → **256 ms** TTFA follow-up citing stage, 3-day satellite lag & confidence.
>
> Safe pesticide refusals, abuse protection & offline fallback intact.
> Live: https://kisanmitra-coral.vercel.app
> Code: https://github.com/akshayjadhav237237-cmd/KisanMitra/tree/feat/voqalize-voice-agent
