# 🛡️ Leak Monitor - 企业级敏感信息监控平台

**简体中文** | [English](./README_EN.md)

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Python](https://img.shields.io/badge/python-3.9+-yellow.svg)
![React](https://img.shields.io/badge/react-18+-61DAFB.svg)
![Docker](https://img.shields.io/badge/docker-ready-2496ED.svg)

> **全方位、实时、可扩展的敏感信息泄露检测解决方案。**
> *让安全不再有死角，让泄露无处遁形。*

---

## 🌟 核心亮点

Leak Monitor 不仅仅是一个扫描工具，它是一个完整的**威胁情报与泄露响应中心**。

### 🚀 多源监控引擎
打破数据孤岛，全网实时监听：
- **GitHub**: 毫秒级监控代码提交、Issues、Gists，支持增量扫描与智能去重。
- **Package Managers**: 实时监听 **NPM**、**PyPI** 新包发布，防止投毒与误传。
- **IM & Chat**: 深度集成 **Telegram** 监控，支持 OCR 图片文字提取。
- **Pastebin**: 实时监控代码分享平台，捕获潜在的敏感信息投递。

### ⚡ 智能分析内核
告别误报，精准打击：
- **规则引擎**: 支持 Regex 正则、关键词组合、上下文分析。
- **熵值检测 (Entropy)**: 基于香农熵算法，自动识别高随机性字符串（如 API Keys、Tokens）。
- **凭证验证 (Validator)**: **核心优势**！自动调用 API 验证泄露密钥的有效性（支持 GitHub、OpenAI 等），去伪存真。

### 🔔 灵活报警与响应
- **多通道触达**: Webhook, DingTalk (钉钉), Feishu (飞书), WeCom (企业微信), Email。
- **高度自定义**: 支持自定义 Payload 模版 (JSON/Text) 与 HTTP Headers。
- **去重机制**: 智能聚合报警，避免信息轰炸。

### 🎨 现代化可视化大屏
- **React + TailwindCSS** 打造的极客风仪表盘。
- 实时数据流、组织架构视图、丰富的统计图表。
- 深色模式支持，专为长时间监控设计。

---

## 🛠️ 技术栈

- **后端**: FastAPI (Python), SQLAlchemy (Async), Celery/APScheduler
- **前端**: React, TypeScript, Vite, TailwindCSS, Recharts
- **数据**: MySQL 8.0, Redis (Optional)
- **部署**: Docker & Docker Compose

---

## 🚀 快速开始

只需三步，立即构建您的监控中心。

### 前置要求
- Docker & Docker Compose installed.

### 部署

1. **克隆仓库**
   ```bash
   git clone https://github.com/your-repo/leak-monitor.git
   cd leak-monitor
   ```

2. **配置环境**
   复制示例配置并根据需要修改：
   ```bash
   cp .env.example .env
   # 编辑 .env 文件，配置数据库密码、API Keys 等
   ```

3. **一键启动**
   ```bash
   docker-compose up -d
   ```

访问 `http://localhost:3000` 即可进入控制台！后端 API 文档位于 `http://localhost:8000/docs`。

---

## 🔧 配置指南

### 添加监控规则
进入 **Rules** 页面，支持导入 Gitleaks 规则集或自定义 YAML 规则。

### 配置 GitHub Token
进入 **Settings**，添加 GitHub Personal Access Token。系统会自动轮询使用，并在 Rate Limit 耗尽前自动切换，确保持续监控不中断。

### 开启报警
进入 **Alerts**，配置 Webhook URL。支持自定义 **JSON Payload**，例如：
```json
{
  "msgtype": "markdown",
  "markdown": {
    "title": "泄露警报",
    "text": "## ⚠️ 发现高危泄露\n**规则**: {{ finding.rule_id }}\n**来源**: {{ finding.url }}"
  }
}
```

---

## 🤝 贡献与支持

欢迎提交 PR 或 Issue！让我们一起构建更安全的数字世界。

---

<p align="center">Made with ❤️ by the Security Team</p>
