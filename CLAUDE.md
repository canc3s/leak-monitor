# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Leak Monitor is an enterprise-grade sensitive information leak detection platform. It monitors multiple sources (GitHub, GitLab, Telegram, NPM, PyPI, Pastebin) for leaked credentials using regex rules, keyword filtering, and Shannon entropy detection. Validated credentials are persisted to MySQL and optionally alerted via Webhook, DingTalk, Feishu, WeCom, or Email.

## Commands

### Backend (Python / FastAPI)

```bash
# Run locally (requires MySQL on localhost:3306)
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# There is no test suite yet; use scripts/ utilities to verify DB schema / API
python scripts/verify_api.py
python scripts/check_schema.py
```

### Frontend (React / Vite)

```bash
cd frontend
npm install
npm run dev        # Dev server on http://localhost:5173 (proxied to :8000)
npm run build      # TypeScript compile + Vite bundle
npm run lint       # ESLint
npm run preview    # Preview production build
```

### Full Stack (Docker)

```bash
# Build and start all services (MySQL + backend + frontend)
docker-compose up -d

# Access: http://localhost (nginx, port 80 → frontend)
# Backend API docs: http://localhost:8000/docs
```

## Architecture

### Backend (`backend/app/`)

The application follows a layered structure:

- **`main.py`** — FastAPI app with lifespan that boots `MonitorManager` asynchronously, wires CORS, and registers all routers under `/api/`.
- **`core/config.py`** — Pydantic `Settings` loaded from `.env`. Key settings: `DATABASE_URL`, `MONITOR_INTERVAL_*`, `MAX_FILE_SIZE_BYTES`.
- **`core/state.py`** — Singleton `state` object that holds live references to `MonitorManager`, `RuleMatcher`, `OrganizationMatcher`, and `AlertManager` so they can be shared across monitors and API endpoints without re-querying.
- **`engine/monitor_manager.py`** — Orchestrates all monitors. On startup: loads rules/orgs/alerts from DB, seeds rules from `gitleaks.toml` if empty, initializes each monitor, then restores previously-running monitor states from DB.
- **`engine/matcher.py`** — `RuleMatcher` compiles Gitleaks-compatible rules (Go regex → Python via `_sanitize_regex`), handles keyword pre-filtering, entropy checks, and per-rule / global allowlist suppression.
- **`engine/alert_manager.py`** — Dispatches findings to configured alert channels. Supports Jinja2 templates for payload rendering; webhook payloads can be JSON (with template → `json.loads`) or plain text.
- **`monitors/`** — Each monitor extends `BaseMonitor` (`start`, `stop`, `process`). Monitors run as asyncio tasks on configurable intervals. GitHub monitor performs incremental code search using the Search API; Telegram uses Telethon; others poll RSS/API feeds.
- **`validators/`** — `BaseValidator` subclasses (`github.py`, `openai.py`, `openrouter.py`) validate whether a found credential is actually active by calling the provider's API. Registered in `registry.py`.
- **`db/`** — Async SQLAlchemy (aiomysql). `session.py` creates the engine with connection pool settings. `crud_*.py` files correspond to each domain entity.
- **`models/`** — SQLAlchemy ORM models. `schemas/` — Pydantic request/response models.
- **`api/endpoints/`** — One file per resource: `findings`, `rules`, `control`, `config`, `history`, `organizations`, `alerts`, `maintenance`, `allowlists`, `validators`.

### Frontend (`frontend/src/`)

React 19 + TypeScript SPA using React Router v7.

- **`App.tsx`** — Router root; all routes wrapped in `I18nProvider` and `ToastProvider`.
- **`components/ModernLayout.tsx`** — Main shell with `Sidebar` and `<Outlet>`.
- **`pages/`** — One page per route: `Dashboard`, `Findings`, `Rules`, `Organizations`, `Alerts`, `Settings`, `Allowlists`, `Validators`, `ValidationResults`.
- **`i18n/`** — Custom i18n with `I18nContext`, `LanguageSwitcher`, and `translations.ts` (zh/en).
- All API calls go to `/api/` — in development, `vite.config.ts` should proxy to `localhost:8000`.

### Data Flow

1. A monitor scans its source and extracts raw content.
2. Content is passed to `RuleMatcher.match()` which returns a list of findings.
3. Each finding is checked against the `OrganizationMatcher` to assign org ownership.
4. The finding is persisted to MySQL via `crud.py`.
5. `AlertManager.process_finding()` dispatches notifications based on severity/org/rule filters.
6. Optionally, a validator is invoked to verify if the credential is live.

### Rule Engine Notes

- Rules are seeded from `backend/gitleaks.toml` on first run if the DB is empty.
- `RuleMatcher._sanitize_regex()` translates Go regex syntax to Python (removes `(?i)`/`(?m)`, maps `\z` → `\Z`, translates POSIX classes).
- Entropy threshold (`rule.entropy`) filters low-randomness false positives using Shannon entropy.
- Allowlists operate at three levels: rule JSON allowlists → rule-specific DB allowlists → global DB allowlists.
