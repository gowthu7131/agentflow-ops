# AgentFlow Ops — Imperial Governance Edition

**Enterprise Multi-Agent Workflow & MCP (Model Context Protocol) Governance Platform**

> **The 2027 Agentic Governance Thesis:** Autonomous LLM agents are rapidly moving from read-only copilots into production infrastructure operators. Enterprises cannot deploy autonomous tool-calling without deterministic policy boundaries, auditable execution traces, token/latency FinOps telemetry, and **Human-in-the-Loop (HITL)** sign-off gates for destructive operations. **AgentFlow Ops** enforces zero-trust MCP governance across every Gemini reasoning loop.

---

## 1-Click Reviewer Demo Access

Want to inspect the live Sovereign Governance Dashboard without configuring an API key or registering from scratch?

| Field | Value |
| --- | --- |
| **Operator Handle / Email** | `demo@agentflow.io` |
| **Password** | `Demo@1234` |
| **Quick Login** | Click **"Fill Demo Credentials"** on the Vault Entry screen |

Seeded locally (and automatically during Render deploys via `python manage.py seed_demo`) with 3 MCP tools (`query_production_logs` [LOW], `fetch_compliance_policy` [LOW], `deploy_hotfix_pr` [HIGH]), 1 completed audit run, and 1 live `AWAITING_APPROVAL` decree card.

---

## System Architecture

```text
+------------------------------------------------------------------------------+
|  Cloudflare Pages — React 19 + TypeScript + Tailwind + Redux Toolkit / RTKQ  |
|  [Auth Vault]  [Executive Telemetry]  [Sign-Off Chamber]  [MCP Armory Matrix] |
+--------------------------------------+---------------------------------------+
                                       | HTTPS + JWT Bearer
                                       v
+------------------------------------------------------------------------------+
|  Render (Singapore) — Django 5.2 + DRF + SimpleJWT + WhiteNoise + Gunicorn   |
|                                                                              |
|  GET  /api/health/                  ──► Public liveness & cold-start probe   |
|  POST /api/auth/register|login/     ──► JWT access & refresh issuance        |
|  CRUD /api/tools/                   ──► MCPTool Registry (LOW | HIGH risk)   |
|  POST /api/runs/ & /approve|reject/ ──► Celery Orchestrator & HITL Gate      |
|  GET  /api/observability/metrics/   ──► FinOps tokens & latency aggregates   |
+------------------+-----------------------------------+-----------------------+
                   |                                   |
                   v                                   v
+--------------------------------------+  +------------------------------------+
|  agents/engine.py (Orchestrator)     |  |  Infrastructure Backing Services   |
|  - Compiles active MCPTools into     |  |  - Supabase PostgreSQL (Mumbai)    |
|    google.genai FunctionDeclarations |  |    with pgvector(dimensions=768)   |
|  - Calls gemini-3.5-flash-lite       |  |  - Upstash Redis (Mumbai)          |
|  - LOW  -> Auto-execute & log step   |  |    Celery broker & result backend  |
|  - HIGH -> Pause at APPROVAL_GATE    |  |  - Google AI Studio (Gemini API)   |
+--------------------------------------+  +------------------------------------+
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript (`strict: true`, zero `any`), Vite 6, Tailwind CSS, Redux Toolkit, RTK Query, Lucide Icons |
| **Backend API** | Python 3.13, Django 5.2+, Django REST Framework, `djangorestframework-simplejwt`, `django-cors-headers`, WhiteNoise, Gunicorn |
| **Agent Engine** | `google-genai>=3.10.0` (`from google import genai` & `from google.genai import types`), `gemini-3.5-flash-lite` |
| **Database & Memory** | PostgreSQL + `pgvector` (`VectorField(dimensions=768)` on `AgentMemory`) with SQLite fallback for offline tests |
| **Async Queue** | Celery + Redis (automatic `CELERY_TASK_ALWAYS_EAGER=True` fallback when `REDIS_URL` is unset) |

---

## Local Setup (Windows PowerShell)

### 1. Configure Environment
```powershell
Copy-Item .env.example .env
Copy-Item frontend\.env.example frontend\.env
```
Add your `GEMINI_API_KEY` from Google AI Studio to `.env` if you want to run live LLM workflows (unit tests and the seeded demo dashboard work even without a key).

### 2. Backend (`/backend`)
```powershell
cd d:\Agentflow\backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py check
python manage.py test
python manage.py runserver 8000
```

### 3. Frontend (`/frontend`)
```powershell
cd d:\Agentflow\frontend
npm install
npm run build
npm run dev
```
Open `http://localhost:5173`.

### 4. Docker Compose (Full Local `pgvector` + Redis Stack)
```powershell
cd d:\Agentflow
docker compose up --build
```

---

## Free-Tier Cloud Deployment Guide

Follow these steps to host **AgentFlow Ops** at **$0/month**:

### Step 1: Database — Supabase (Mumbai `ap-south-1`)
1. Create a new free-tier project on [Supabase](https://supabase.com) in **Mumbai (`ap-south-1`)**.
2. Open **SQL Editor** and ensure `pgvector` is enabled:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
3. Copy the **Connection String (URI)** (`postgresql://postgres.<ref>:<password>@aws-0-ap-south-1.pooler.supabase.com:6543/postgres`).

### Step 2: Redis Broker — Upstash (Mumbai `ap-south-1`)
1. Create a free Redis database on [Upstash](https://upstash.com) in **Mumbai (`ap-south-1`)**.
2. Copy the `rediss://...` TLS connection URL.

### Step 3: Backend — Render (Singapore)
1. Push this repository to GitHub.
2. In [Render](https://render.com), click **New + -> Blueprint** and select this repository (uses [`render.yaml`](file:///d:/Agentflow/render.yaml) automatically: `rootDir: backend`, `region: singapore`, `healthCheckPath: /api/health/`).
3. Fill in the prompted environment variables:
   - `DATABASE_URL`: Your Supabase Mumbai PostgreSQL URI
   - `REDIS_URL`: Your Upstash Mumbai `rediss://...` URI *(or leave blank to run Celery eagerly inside the free web service)*
   - `GEMINI_API_KEY`: Your Google AI Studio API key
   - `CORS_ALLOWED_ORIGINS`: Your Cloudflare Pages URL (e.g. `https://agentflow-ops.pages.dev`)
4. Render's build command automatically runs `collectstatic`, `migrate`, and `seed_demo`. Verify `https://<your-service>.onrender.com/api/health/` returns `{"status": "ok", "engine": "AgentFlow Ops"}`.

### Step 4: Frontend — Cloudflare Pages
1. In [Cloudflare Pages](https://pages.cloudflare.com), connect your GitHub repository.
2. Configure build settings:
   - **Root directory:** `frontend`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Add environment variable:
   - `VITE_API_BASE_URL`: `https://<your-service>.onrender.com` *(no trailing slash needed)*
4. Deploy. SPA routes are handled via [`frontend/public/_redirects`](file:///d:/Agentflow/frontend/public/_redirects).
5. Ensure your final `https://<project>.pages.dev` origin is listed in `CORS_ALLOWED_ORIGINS` on Render.
