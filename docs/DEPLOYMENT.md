# VIGIL Production Deployment Guide (Public Demo + Local Police Intranet)

This guide covers deploying the existing VIGIL frontend, Node.js backend (including mirrored controlled test-site endpoints), and Python FastAPI AI service to public hosting for hackathon judging, plus local Docker Compose deployment.

---

## 1. Security, Secrets & Synthetic-Data Checklist (Before Deploying)

- **No real citizen PII:** Keep `VIGIL_MODE=demo` for public hosting so only the deterministic synthetic dataset is loaded and all demo banners/disclaimers remain active.
- **Secrets protected:** `.gitignore` excludes `.env`, `data/runtime/`, `data/evidence/`, and key files. **Never commit `.env`.**
- **Mandatory production secrets (set via hosting dashboard env vars):**
  - `JWT_SECRET`: Generate a strong 64-character random string (`openssl rand -hex 32`) — Render's `render.yaml` auto-generates this (`generateValue: true`).
  - `CORS_ORIGIN`: Set to your exact deployed Vercel frontend origin(s), comma-separated (e.g., `https://vigil-tn.vercel.app`), **not** `*` in production.
  - `PUBLIC_API_URL`: Set to your deployed backend HTTPS URL (e.g., `https://vigil-backend.onrender.com`) so the backend automatically allowlists its own `/sites/*` controlled test pages for live Cyber Patrol.

---

## 2. Public Demo Deployment (Recommended: Render Blueprint + Vercel)

### Step A — Initialize a Clean Git Repository & Push to GitHub
> Note: The parent user directory (`C:\Users\vishn`) currently contains an unrelated `.git` folder. Initialize a dedicated Git repository **inside** the VIGIL folder before pushing:

```powershell
cd "c:\Users\vishn\OneDrive\Desktop\TN police"
git init
git add .
git commit -m "VIGIL PS2 production-ready prototype"
git branch -M main
git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/vigil-tn-police.git
git push -u origin main
```

### Step B — Deploy Backend + Python AI Service on Render (`render.yaml`)
1. Log in to **Render** (`https://dashboard.render.com`) → **New +** → **Blueprint**.
2. Select your `vigil-tn-police` GitHub repository; Render reads [`render.yaml`](../render.yaml) automatically and provisions **two Docker web services**:
   - `vigil-ai-service` — Health check: `GET /health`
   - `vigil-backend` — Health check: `GET /api/health` (and `/healthz`), with controlled test sites served on the same HTTPS port at `/sites/finvest-vip`, `/sites/job-task-vip`, `/sites/tn-powerbill-pay`, and `/sites/kovai-textiles-legit`.
3. When prompted during Blueprint creation, provide:
   - `CORS_ORIGIN` = `https://<your-vercel-app>.vercel.app` (you can set `*` briefly until Vercel assigns the URL, then lock it down)
   - `PUBLIC_API_URL` = `https://<your-vigil-backend>.onrender.com`
4. Verify live backend health checks after deploy:
   - `https://<your-vigil-backend>.onrender.com/api/health` → `{"status":"ok","service":"vigil-backend",...}`
   - `https://<your-vigil-ai>.onrender.com/health` → `{"status":"ok","service":"vigil-ai-service",...}`
   - `https://<your-vigil-backend>.onrender.com/sites/finvest-vip` → HTTP 200 test site HTML

### Step C — Deploy Existing Frontend on Vercel (`vercel.json`)
1. Log in to **Vercel** (`https://vercel.com/new`) → import `vigil-tn-police`.
2. Vercel auto-detects [`vercel.json`](../vercel.json) (`buildCommand: cd frontend && npm install && npm run build`, `outputDirectory: frontend/dist`, SPA rewrites).
3. Add **Environment Variables** in Vercel Project Settings:
   - `VITE_API_BASE_URL` = `https://<your-vigil-backend>.onrender.com`
   - `VITE_SOCKET_URL` = `https://<your-vigil-backend>.onrender.com`
4. Click **Deploy**, copy the assigned `https://<your-app>.vercel.app` URL, and update `CORS_ORIGIN` on Render to that exact URL.

---

## 3. Alternative Backend Hosting (Railway)
If you prefer your existing Railway account:
1. Create a new Railway project from the GitHub repo and add **two services**:
   - **Service 1 (`ai-service`):** Root Directory = `ai-service`, Dockerfile detected automatically, Healthcheck Path = `/health`.
   - **Service 2 (`backend`):** Root Directory = `backend`, Dockerfile detected automatically, Healthcheck Path = `/api/health`.
2. Set env vars on `backend`:
   - `NODE_ENV=production`, `VIGIL_MODE=demo`, `DISABLE_STANDALONE_TEST_SITE_PORT=true`
   - `JWT_SECRET=<strong-random-secret>`
   - `AI_SERVICE_URL=http://${{ai-service.RAILWAY_PRIVATE_DOMAIN}}:${{ai-service.PORT}}` (or its public HTTPS URL)
   - `CORS_ORIGIN=https://<your-vercel-app>.vercel.app`
   - `PUBLIC_API_URL=https://<your-backend>.up.railway.app`
3. Attach a Railway Volume mounted at `/data` and set `LOCAL_DATA_DIR=/data/runtime` and `EVIDENCE_VAULT_DIR=/data/evidence` (or connect MongoDB Atlas via `MONGODB_URI`) so submitted complaints persist across container redeploys.

---

## 4. Local Police Intranet Deployment (Docker Compose)
```powershell
docker compose up --build -d
```
Connects real local **MongoDB** (`:27017`), **Neo4j** (`:7687`), **Ollama** (`:11434`), **FastAPI AI Service** (`:8001`), and **Node Backend** (`:4000`, `:4050`).

---

## 5. Manual Credentials & Accounts Required From You
Because no cloud CLI (`vercel`, `render`, `railway`, `gh`) or deployment token is authenticated in this environment, the following manual steps require your credentials:
1. **GitHub account** to push the `vigil-tn-police` repository.
2. **Render or Railway account** to deploy `vigil-backend` + `vigil-ai-service` (and optional MongoDB Atlas URI for multi-redeploy cloud persistence).
3. **Vercel account** to deploy the frontend and set `VITE_API_BASE_URL` + `VITE_SOCKET_URL`.
