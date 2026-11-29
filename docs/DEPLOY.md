# Deploying KisanMitra

KisanMitra supports two clean deployment architectures:
1. **Option A (Recommended Split Stack):** Static React PWA on **Vercel** + Express API on **Render**.
2. **Option B (Single-Service Blueprint):** One **Render** Web Service serving both the built Vite `dist/` bundle and `/api/*`.

> **Security check:** Never commit `.env` or `server/.env`. Keep `GEMINI_API_KEY` strictly in Render server environment variables (never in Vercel `VITE_*` variables).

---

## Option A: Split Deploy (Vercel Frontend + Render Backend)

### Step 1 — Deploy Backend API on Render
1. Push your repository to GitHub (confirm `.gitignore` excludes `server/.env` and `dist/`).
2. Open [Render Dashboard](https://dashboard.render.com/) -> **New +** -> **Blueprint** (or **Web Service**).
3. Select the repository. If using `render.yaml`, Render detects `kisanmitra-api` automatically (root directory: `server`).
4. If configuring manually:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
5. Set Environment Variables in Render:
   - `NODE_ENV` = `production`
   - `PORT` = `10000`
   - `GEMINI_API_KEY` = `<your Google AI Studio Gemini API key>` *(optional: app falls back deterministically if omitted)*
   - `GEMINI_MODEL` = `gemini-3.8-flash`
   - `CORS_ORIGIN` = `https://<your-vercel-domain>.vercel.app` *(comma-separate multiple origins if needed)*
   - `SERVE_CLIENT` = `false`
6. Deploy and verify `https://<your-render-service>.onrender.com/api/health` returns `{ "ok": true, ... }`.

### Step 2 — Deploy Frontend PWA on Vercel
1. Open [Vercel Dashboard](https://vercel.com/new) -> Import the GitHub repository.
2. Vercel reads [vercel.json](../vercel.json) automatically:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Under **Environment Variables**, add:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com` *(no trailing slash)*
4. Click **Deploy**.
5. Once live, copy the Vercel production URL (`https://kisanmitra-xxx.vercel.app`) back into Render's `CORS_ORIGIN` variable and trigger a quick Render restart/deploy.

---

## Option B: Single-Service Deploy on Render

If you prefer a single URL with zero CORS configuration:
1. In Render -> **New +** -> **Web Service** (Root Directory: `.` repository root).
2. Set:
   - **Build Command:** `npm run install:all && npm run build`
   - **Start Command:** `SERVE_CLIENT=true NODE_ENV=production node server/index.js`
   - **Health Check Path:** `/api/health`
3. Set Environment Variables:
   - `NODE_ENV` = `production`
   - `SERVE_CLIENT` = `true`
   - `PORT` = `10000`
   - `GEMINI_API_KEY` = `<your Gemini API key>`
   - `GEMINI_MODEL` = `gemini-3.8-flash`
4. Leave `VITE_API_BASE_URL` unset (requests go directly to same-origin `/api/*`).

---

## Pre-Deploy Verification Checklist
- [ ] `npm run typecheck` exits `0`
- [ ] `npm run lint` exits `0`
- [ ] `npm run build` produces `dist/` cleanly
- [ ] `GET /api/health` returns `ok: true` and expected `geminiModel`
- [ ] Tested Demo Mode offline (`navigator.onLine = false`) on `/saved` and `/calendar`
- [ ] Confirmed `server/.env` and `.env` are absent from `git status`
