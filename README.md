# Leak Monitor

**简体中文** | [English](./README_EN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Python](https://img.shields.io/badge/Python-3.9%2B-yellow.svg)](https://www.python.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED.svg)](https://www.docker.com/)

企业级敏感信息泄露实时监控与响应平台。多源监控、智能规则引擎、凭证自动验证，帮助安全团队在第一时间发现并处置泄露事件。

---

## 功能特性

### 多源监控引擎

| 来源 | 能力 |
|------|------|
| **GitHub** | 监控代码提交、Issues、Gists；支持增量扫描与智能去重 |
| **GitLab** | 监控 GitLab 实例上的代码推送与 Snippets |
| **Telegram** | 监听指定频道/群组，支持图片 OCR 文字提取 |
| **NPM / PyPI** | 实时监听新包发布，防止供应链投毒 |
| **Pastebin** | 监控公开代码分享平台 |

### 智能规则引擎

- **正则规则**：完整兼容 [Gitleaks](https://github.com/gitleaks/gitleaks) 规则格式，开箱即用
- **关键词过滤**：结合关键词组合降低误报率
- **熵值检测**：基于香农熵自动识别高随机性字符串（API Key、Token 等）
- **白名单机制**：支持全局与规则级白名单，精细化过滤

### 凭证自动验证

发现潜在泄露后，自动调用对应服务 API 验证密钥是否仍然有效：

- GitHub Personal Access Token
- OpenAI API Key
- OpenRouter API Key
- 邮箱协议（SMTP / IMAP / POP3）

### 多通道报警

支持 Webhook、钉钉、飞书、企业微信、Email，自定义 JSON/Text Payload 模板与 HTTP Headers，内置智能去重避免报警轰炸。

### 现代化管理界面

React + TailwindCSS 构建的管理后台，支持中英文切换，提供实时数据大屏、规则管理、组织视图、报警配置等完整功能。

---

## 技术栈

| 层级 | 技术 |
|------|------|
| 后端 | FastAPI · SQLAlchemy (Async) · APScheduler · Telethon |
| 前端 | React 19 · TypeScript · Vite · TailwindCSS · Recharts |
| 数据库 | MySQL 8.0 |
| 部署 | Docker · Docker Compose · Nginx |

---

## 快速开始

### 前提条件

- Docker & Docker Compose

### 部署步骤

**1. 克隆仓库**

```bash
git clone https://github.com/canc3s/leak-monitor.git
cd leak-monitor
```

**2. 配置环境变量**

```bash
cp .env.example .env
# 根据需要修改数据库密码等配置
```

**3. 启动所有服务**

```bash
docker-compose up -d
```

服务启动后：

- 控制台：`http://localhost`
- 后端 API 文档：`http://localhost:8000/docs`

### 本地开发

<details>
<summary>后端（Python / FastAPI）</summary>

```bash
cd backend
pip install -r requirements.txt
# 确保 MySQL 在 localhost:3306 运行，并已应用 schema.sql
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

</details>

<details>
<summary>前端（React / Vite）</summary>

```bash
cd frontend
npm install
npm run dev   # 开发服务器运行在 http://localhost:5173，自动代理到 :8000
```

</details>

---

## 配置说明

### 初始化数据库

使用 `schema.sql` 初始化数据库结构：

```bash
mysql -u root -p leak_monitor < schema.sql
```

首次启动后端时，会自动从 `backend/gitleaks.toml` 同步内置规则。

### 添加 GitHub Token

进入 **Settings → GitHub**，添加 Personal Access Token（建议添加多个以自动轮换应对 Rate Limit）。

### 配置 Telegram 监控

1. 在 [my.telegram.org](https://my.telegram.org) 获取 API ID 和 API Hash
2. 在 **Settings → Telegram** 填写配置
3. 运行认证脚本生成 Session 文件：

```bash
cd backend
python auth_telegram.py
```

### 配置报警

进入 **Alerts** 页面创建报警规则，支持自定义 Payload 模板（使用 Jinja2 语法）：

```json
{
  "msgtype": "markdown",
  "markdown": {
    "title": "泄露警报",
    "text": "## ⚠️ {{ finding.severity | upper }} 级泄露\n**规则**: {{ finding.rule_id }}\n**来源**: {{ finding.source }}\n**地址**: {{ finding.url }}"
  }
}
```

---

## 项目结构

```
leak-monitor/
├── backend/
│   ├── app/
│   │   ├── api/endpoints/    # REST API 路由
│   │   ├── core/             # 配置与全局状态
│   │   ├── db/               # 数据库 ORM 与 CRUD
│   │   ├── engine/           # 监控管理器、规则引擎、报警分发
│   │   ├── models/           # SQLAlchemy 模型
│   │   ├── monitors/         # 各平台监控器实现
│   │   ├── schemas/          # Pydantic 请求/响应模型
│   │   └── validators/       # 凭证验证器
│   ├── gitleaks.toml         # 内置规则集
│   ├── scripts/              # 辅助脚本
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── components/       # 公共组件
│       ├── pages/            # 页面组件
│       └── i18n/             # 国际化
├── schema.sql                # 数据库初始化脚本
├── docker-compose.yml
└── .env.example
```

---

## 贡献

欢迎 PR 和 Issue！

1. Fork 本仓库
2. 创建功能分支：`git checkout -b feat/your-feature`
3. 提交更改：`git commit -m 'feat: add your feature'`
4. 推送分支：`git push origin feat/your-feature`
5. 提交 Pull Request

---

## License

[MIT](./LICENSE) © 2025 canc3s
