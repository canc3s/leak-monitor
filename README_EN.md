# 🛡️ Leak Monitor - Next-Gen Sensitive Info Monitoring

[简体中文](./README.md) | **English**

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Python](https://img.shields.io/badge/python-3.9+-yellow.svg)
![React](https://img.shields.io/badge/react-18+-61DAFB.svg)
![Docker](https://img.shields.io/badge/docker-ready-2496ED.svg)

> **Comprehensive, Real-time, Scalable Leak Detection Solution.**
> *Zero Blind Spots. Zero Compromise.*

---

## 🌟 Key Features

Leak Monitor is not just a scanner; it's a complete **Threat Intelligence & Response Center**.

### 🚀 Multi-Source Surveillance
Break data silos with real-time monitoring across the web:
- **GitHub**: Millisecond-level tracking of commits, issues, and gists with incremental scanning and smart deduplication.
- **Package Managers**: Watch **NPM** & **PyPI** for new releases to prevent typosquatting and accidental leaks.
- **IM & Chat**: Deep **Telegram** integration with OCR support for extracting text from images.
- **Pastebin**: Real-time monitoring of public code sharing platforms for sensitive leaks.

### ⚡ Intelligent Analysis Core
Say goodbye to false positives:
- **Rule Engine**: Advanced support for Regex, keyword combinations, and contextual analysis.
- **Entropy Detection**: Shannon entropy algorithms to automatically identify high-randomness strings (API Keys, Tokens).
- **Credential Validator**: **Key Differentiator**! Automatically verify the validity of leaked keys against provider APIs (GitHub, OpenAI, etc.).

### 🔔 Flexible Alerting & Response
- **Multi-Channel**: Webhook, Slack, Discord, DingTalk, Feishu, WeCom, Email.
- **Highly Customizable**: Custom JSON/Text Payloads and HTTP Headers.
- **Smart Deduplication**: Aggregate alerts to prevent fatigue.

### 🎨 Modern Visualization
- **React + TailwindCSS** powered geek-style dashboard.
- Real-time data streams, organization views, and rich statistics.
- Dark Mode support, designed for 24/7 SOC monitoring.

---

## 🛠️ Tech Stack

- **Backend**: FastAPI (Python), SQLAlchemy (Async), Celery/APScheduler
- **Frontend**: React, TypeScript, Vite, TailwindCSS, Recharts
- **Database**: MySQL 8.0, Redis (Optional)
- **Deployment**: Docker & Docker Compose

---

## 🚀 Quick Start

Build your monitoring center in 3 steps.

### Prerequisites
- Docker & Docker Compose installed.

### Deploy

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-repo/leak-monitor.git
   cd leak-monitor
   ```

2. **Configure Environment**
   Copy and edit the example config:
   ```bash
   cp .env.example .env
   # Edit .env with your DB credentials, API keys, etc.
   ```

3. **Launch**
   ```bash
   docker-compose up -d
   ```

Access the console at `http://localhost:3000`. API Documentation is available at `http://localhost:8000/docs`.

---

## 🔧 Configuration Guide

### Adding Rules
Navigate to the **Rules** page. Import Gitleaks presets or define your own custom YAML rules.

### Configuring GitHub Tokens
Go to **Settings** and add your GitHub Personal Access Tokens. The system automatically rotates tokens based on `X-RateLimit-Remaining` to ensure uninterrupted scanning.

### Setting up Alerts
Go to **Alerts** and configure your Webhook URL. Custom **JSON Payloads** are fully supported:
```json
{
  "text": "⚠️ **High Severity Leak Detected**\n**Rule**: {{ finding.rule_id }}\n**Source**: {{ finding.url }}"
}
```

---

## 🤝 Contribution

PRs and Issues are welcome! Let's build a safer digital world together.

---

<p align="center">Made with ❤️ by the Security Team</p>
