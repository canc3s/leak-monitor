import aiohttp
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from jinja2 import Template
import logging
from typing import List, Dict, Any
from app.models.alert import AlertConfigModel
from app.models.finding import FindingModel

logger = logging.getLogger(__name__)

DEFAULT_TEMPLATE = """
🚨 **检测到泄露！** 🚨

**规则：** {{ finding.rule_id }}

**严重程度：** {{ finding.severity }}

**来源：** {{ finding.source }}

**组织：** {{ organization_name }}

**描述：**
{{ finding.description }}

**匹配内容：**
```
{{ finding.match_content }}
```

**链接：** {{ finding.url }}

**文件路径：** {{ finding.file_path }}
"""

class AlertManager:
    def __init__(self):
        self.alerts: List[AlertConfigModel] = []

    def set_alerts(self, alerts: List[AlertConfigModel]):
        self.alerts = alerts

    async def process_finding(self, finding: FindingModel, organization_name: str = "Unknown"):
        for alert in self.alerts:
            if not alert.enabled:
                continue
            
            if self._match_filters(alert, finding):
                try:
                    await self._send_alert(alert, finding, organization_name)
                except Exception as e:
                    logger.error(f"Failed to send alert '{alert.name}': {e}")

    def _match_filters(self, alert: AlertConfigModel, finding: FindingModel) -> bool:
        if not alert.filters:
            return True
        
        filters = alert.filters
        
        # Severity Filter
        if "severities" in filters and filters["severities"]:
            if finding.severity not in filters["severities"]:
                return False
        
        # Organization Filter
        if "org_ids" in filters and filters["org_ids"]:
            # If finding has no org but filter requires one, skip? 
            # Or if finding.organization_id is None, it only matches if None is in list?
            # Assuming filters["org_ids"] is list of ints.
            if finding.organization_id not in filters["org_ids"]:
                return False
                
        # Rule Filter
        if "rule_ids" in filters and filters["rule_ids"]:
            if finding.rule_id not in filters["rule_ids"]:
                return False
                
        return True

    async def _send_alert(self, alert: AlertConfigModel, finding: FindingModel, organization_name: str):
        template_str = alert.template or DEFAULT_TEMPLATE
        template = Template(template_str)
        content = template.render(finding=finding, organization_name=organization_name)
        
        if alert.provider == "webhook":
            await self._send_webhook(alert, content)
        elif alert.provider == "email":
            await self._send_email(alert, content)
        elif alert.provider == "dingtalk":
            await self._send_dingtalk(alert, content)
        elif alert.provider == "feishu":
            await self._send_feishu(alert, content)
        elif alert.provider == "wecom":
            await self._send_wecom(alert, content)

    async def _send_webhook(self, alert: AlertConfigModel, content: str):
        url = alert.config.get("url")
        content_type = alert.config.get("content_type", "json") # json or text
        custom_headers = alert.config.get("headers", {}) # Custom headers dict
        
        if not url:
            return
        
        async with aiohttp.ClientSession() as session:
            if content_type == "text":
                # Send as plain text body
                headers = {"Content-Type": "text/plain"}
                if custom_headers:
                    headers.update(custom_headers)
                await session.post(url, data=content.encode('utf-8'), headers=headers)
            else:
                # Default to JSON
                try:
                    # Try to parse the rendered template as JSON
                    import json
                    payload = json.loads(content)
                except Exception:
                    # Fallback to wrapping in text field if not valid JSON
                    payload = {"text": content}
                
                # For JSON, aiohttp sets Content-Type automatically, but we can allow overrides
                headers = {}
                if custom_headers:
                    headers.update(custom_headers)
                    
                await session.post(url, json=payload, headers=headers)

    async def _send_email(self, alert: AlertConfigModel, content: str):
        smtp_host = alert.config.get("smtp_host")
        smtp_port = alert.config.get("smtp_port", 587)
        smtp_user = alert.config.get("smtp_user")
        smtp_pass = alert.config.get("smtp_pass")
        from_addr = alert.config.get("from_addr")
        to_addr = alert.config.get("to_addr") # Can be list or string

        if not (smtp_host and smtp_user and smtp_pass and from_addr and to_addr):
            logger.error("Missing SMTP config")
            return

        msg = MIMEMultipart()
        msg['From'] = from_addr
        msg['To'] = to_addr if isinstance(to_addr, str) else ", ".join(to_addr)
        msg['Subject'] = f"Leak Alert: {alert.name}"
        msg.attach(MIMEText(content, 'plain'))

        import asyncio
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(None, self._send_email_sync, smtp_host, smtp_port, smtp_user, smtp_pass, msg)

    def _send_email_sync(self, smtp_host, smtp_port, smtp_user, smtp_pass, msg):
        server = smtplib.SMTP(smtp_host, smtp_port)
        server.starttls()
        server.login(smtp_user, smtp_pass)
        server.send_message(msg)
        server.quit()

    async def _send_dingtalk(self, alert: AlertConfigModel, content: str):
        url = alert.config.get("url") # Webhook URL
        secret = alert.config.get("secret") # Optional secret for signed mode
        if not url:
            return
        
        if secret:
            import time
            import hmac
            import hashlib
            import base64
            import urllib.parse
            
            timestamp = str(round(time.time() * 1000))
            secret_enc = secret.encode('utf-8')
            string_to_sign = '{}\n{}'.format(timestamp, secret)
            string_to_sign_enc = string_to_sign.encode('utf-8')
            hmac_code = hmac.new(secret_enc, string_to_sign_enc, digestmod=hashlib.sha256).digest()
            sign = urllib.parse.quote_plus(base64.b64encode(hmac_code))
            
            if "?" in url:
                url = f"{url}&timestamp={timestamp}&sign={sign}"
            else:
                url = f"{url}?timestamp={timestamp}&sign={sign}"
        
        payload = {
            "msgtype": "markdown",
            "markdown": {
                "title": "Leak Alert",
                "text": content
            }
        }
        async with aiohttp.ClientSession() as session:
            await session.post(url, json=payload)

    async def _send_feishu(self, alert: AlertConfigModel, content: str):
        url = alert.config.get("url")
        if not url:
            return
            
        payload = {
            "msg_type": "text",
            "content": {
                "text": content
            }
        }
        async with aiohttp.ClientSession() as session:
            await session.post(url, json=payload)

    async def _send_wecom(self, alert: AlertConfigModel, content: str):
        url = alert.config.get("url")
        if not url:
            return
            
        payload = {
            "msgtype": "markdown",
            "markdown": {
                "content": content
            }
        }
        async with aiohttp.ClientSession() as session:
            await session.post(url, json=payload)
