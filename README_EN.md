# Leak Monitor

[简体中文](./README.md) | **English**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Python](https://img.shields.io/badge/Python-3.9%2B-yellow.svg)](https://www.python.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED.svg)](https://www.docker.com/)

An enterprise-grade platform for real-time detection and response to sensitive information leaks. Multi-source monitoring, intelligent rule engine, and automated credential validation — built for security teams who need to act fast.

---

## Features

### Multi-Source Monitoring

| Source | Capability |
|--------|------------|
| **GitHub** | Monitor commits, issues, and gists with incremental scanning and smart deduplication |
| **GitLab** | Monitor code pushes and snippets on self-hosted or cloud GitLab instances |
| **Telegram** | Listen to channels/groups with OCR support for extracting text from images |
| **NPM / PyPI** | Watch new package releases to detect supply chain attacks |
| **Pastebin** | Monitor public code-sharing platforms |

### Intelligent Rule Engine

- **Regex Rules**: Full compatibility with [Gitleaks](https://github.com/gitleaks/gitleaks) rule format — works out of the box
- **Keyword Filtering**: Combine keyword groups with regex to reduce false positives
- **Entropy Detection**: Shannon entropy algorithm to automatically identify high-randomness strings (API keys, tokens)
- **Allowlists**: Global and per-rule allowlists for fine-grained suppression

### Automated Credential Validation

After a potential leak is detected, Leak Monitor automatically calls the provider's API to verify whether the credential is still active:

- GitHub Personal Access Token
- OpenAI API Key
- OpenRouter API Key
- Email protocols (SMTP / IMAP / POP3)

### Multi-Channel Alerting

Supports Webhook, DingTalk, Feishu, WeCom, and Email. Fully customizable JSON/Text payload templates (Jinja2) and HTTP headers. Built-in smart deduplication to prevent alert fatigue.

### Modern Management UI

React + TailwindCSS admin dashboard with Chinese/English language switching, real-time data overview, rule management, organization view, and alert configuration.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Backend | FastAPI · SQLAlchemy (Async) · APScheduler · Telethon |
| Frontend | React 19 · TypeScript · Vite · TailwindCSS · Recharts |
| Database | MySQL 8.0 |
| Deployment | Docker · Docker Compose · Nginx |

---

## Quick Start

### Prerequisites

- Docker & Docker Compose

### Deploy

**1. Clone the repository**

```bash
git clone https://github.com/canc3s/leak-monitor.git
cd leak-monitor
```

**2. Configure environment**

```bash
cp .env.example .env
# Edit .env — at minimum set your database password
```

**3. Start all services**

```bash
docker-compose up -d
```

Once running:

- Dashboard: `http://localhost`
- Backend API docs: `http://localhost:8000/docs`

### Local Development

<details>
<summary>Backend (Python / FastAPI)</summary>

```bash
cd backend
pip install -r requirements.txt
# Ensure MySQL is running on localhost:3306 and schema.sql has been applied
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

</details>

<details>
<summary>Frontend (React / Vite)</summary>

```bash
cd frontend
npm install
npm run dev   # Dev server on http://localhost:5173, proxied to :8000
```

</details>

---

## Configuration

### Initialize the Database

Apply the schema to your MySQL instance:

```bash
mysql -u root -p leak_monitor < schema.sql
```

On first backend startup, built-in rules are automatically seeded from `backend/gitleaks.toml`.

### Add GitHub Tokens

Go to **Settings → GitHub** and add Personal Access Tokens. Adding multiple tokens enables automatic rotation when the rate limit is reached.

### Set Up Telegram Monitoring

1. Obtain your API ID and API Hash from [my.telegram.org](https://my.telegram.org)
2. Fill in the credentials under **Settings → Telegram**
3. Run the authentication script to create a session file:

```bash
cd backend
python auth_telegram.py
```

### Configure Alerts

Open the **Alerts** page to create alert rules. Payload templates use Jinja2 syntax:

```json
{
  "text": "⚠️ **{{ finding.severity | upper }} Leak Detected**\n**Rule**: {{ finding.rule_id }}\n**Source**: {{ finding.source }}\n**URL**: {{ finding.url }}"
}
```

---

## Project Structure

```
leak-monitor/
├── backend/
│   ├── app/
│   │   ├── api/endpoints/    # REST API routes
│   │   ├── core/             # Config & global state
│   │   ├── db/               # ORM models & CRUD
│   │   ├── engine/           # Monitor manager, rule engine, alert dispatcher
│   │   ├── models/           # SQLAlchemy models
│   │   ├── monitors/         # Per-platform monitor implementations
│   │   ├── schemas/          # Pydantic request/response schemas
│   │   └── validators/       # Credential validators
│   ├── gitleaks.toml         # Built-in rule set
│   ├── scripts/              # Utility scripts
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── components/       # Shared components
│       ├── pages/            # Page components
│       └── i18n/             # Internationalization
├── schema.sql                # Database initialization script
├── docker-compose.yml
└── .env.example
```

---

## Contributing

PRs and Issues are welcome!

1. Fork this repository
2. Create a feature branch: `git checkout -b feat/your-feature`
3. Commit your changes: `git commit -m 'feat: add your feature'`
4. Push the branch: `git push origin feat/your-feature`
5. Open a Pull Request

---

## License

[MIT](./LICENSE) © 2025 canc3s
