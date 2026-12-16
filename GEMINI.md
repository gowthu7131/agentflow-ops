# AgentFlow Ops — Project & Coding Rules (`GEMINI.md`)

## 1. Platform Overview
**AgentFlow Ops** is a Multi-Agent Workflow & MCP (Model Context Protocol) Governance Platform with Human-in-the-Loop (HITL) approval gates, LLMOps/FinOps observability, and `pgvector` agent memory.

## 2. Tech Stack & Strict Rules
- **OS & Shell:** Windows PowerShell (`venv\Scripts\activate`). All documented commands must be PowerShell-compatible.
- **Backend (`/backend`):**
  - Python 3.12+ (verified on 3.13), Django 5.2+, Django REST Framework, `djangorestframework-simplejwt`, `django-cors-headers`, Celery, Redis, `psycopg[binary]`, `pgvector`, `python-dotenv`, `gunicorn`.
  - **Gemini SDK Rule:** Use `google-genai>=3.10.0` and import **ONLY**:
    ```python
    from google import genai
    from google.genai import types
    ```
    Never import or use the legacy `google-generativeai` package.
  - **Model:** Use `gemini-3.5-flash-lite` for tool-calling and reasoning.
  - **Database:** PostgreSQL with `pgvector` (`VectorField(dimensions=768)` on `AgentMemory.embedding`). Include a SQLite-compatible fallback only for local offline testing when `DATABASE_URL` is not configured.
- **Frontend (`/frontend`):**
  - React 19, TypeScript (`strict: true`, **zero `any`**), Vite, Tailwind CSS, Redux Toolkit + RTK Query, Lucide Icons.
  - All API requests go through `src/app/api.ts` with JWT `Authorization: Bearer <token>` header and cache invalidation tags (`Tools`, `Runs`, `Metrics`).

## 3. Governance & Orchestration Rules
- `MCPTool` risk levels:
  - `LOW`: Auto-executed immediately during `execute_agent_step(run_id)`.
  - `HIGH`: Halts execution, logs an `ExecutionStep` with `step_type="APPROVAL_GATE"` and `is_approved=None`, and sets `AgentRun.status="AWAITING_APPROVAL"`.
- `resume_agent_run(run_id, approved: bool)`:
  - `approved=True`: Approves the pending gate, executes the queued tool call, and resumes orchestration.
  - `approved=False`: Marks the gate rejected and sets `AgentRun.status="REJECTED"`.
