import asyncio
import smtplib
import poplib
import imaplib
import ssl
import json
from urllib.parse import urlparse, unquote
from concurrent.futures import ThreadPoolExecutor
from app.validators.base import BaseValidator
from app.schemas.validation import ValidationResultBase

DEFAULT_PORTS = {
    "smtp":  587,
    "smtps": 465,
    "pop3":  110,
    "pop3s": 995,
    "imap":  143,
    "imaps": 993,
}
TIMEOUT = 10


class EmailValidator(BaseValidator):
    _executor = ThreadPoolExecutor(max_workers=5)

    async def validate(self, token: str) -> ValidationResultBase:
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(self._executor, self._validate_sync, token)

    def _parse(self, token: str) -> dict:
        """Parse URI or JSON into connection parameters."""
        token = token.strip()
        if token.startswith("{"):
            try:
                data = json.loads(token)
                protocol = data.get("protocol", "smtp").lower()
                return {
                    "protocol": protocol,
                    "host": data["host"],
                    "port": int(data.get("port", DEFAULT_PORTS.get(protocol, 587))),
                    "user": data.get("user", data.get("username", "")),
                    "password": data.get("password", data.get("pass", "")),
                }
            except Exception:
                pass
        parsed = urlparse(token)
        protocol = parsed.scheme.lower()
        host = parsed.hostname or ""
        port = parsed.port or DEFAULT_PORTS.get(protocol, 587)
        user = unquote(parsed.username or "")
        password = unquote(parsed.password or "")
        return {"protocol": protocol, "host": host, "port": port, "user": user, "password": password}

    def _validate_sync(self, token: str) -> ValidationResultBase:
        try:
            cfg = self._parse(token)
        except Exception as e:
            return ValidationResultBase(is_valid=False, raw_response=f"Parse error: {e}")

        protocol = cfg["protocol"]
        host, port = cfg["host"], cfg["port"]
        user, password = cfg["user"], cfg["password"]

        if not (host and user and password):
            return ValidationResultBase(is_valid=False, raw_response="Missing host, user, or password in credential")

        try:
            if protocol in ("smtp", "smtps"):
                return self._check_smtp(protocol, host, port, user, password)
            elif protocol in ("pop3", "pop3s"):
                return self._check_pop3(protocol, host, port, user, password)
            elif protocol in ("imap", "imaps"):
                return self._check_imap(protocol, host, port, user, password)
            else:
                return ValidationResultBase(is_valid=False, raw_response=f"Unsupported protocol: {protocol}")
        except Exception as e:
            return ValidationResultBase(is_valid=False, raw_response=str(e))

    def _check_smtp(self, protocol: str, host: str, port: int, user: str, password: str) -> ValidationResultBase:
        ctx = ssl.create_default_context()
        try:
            if protocol == "smtps":
                server = smtplib.SMTP_SSL(host, port, timeout=TIMEOUT, context=ctx)
            else:
                server = smtplib.SMTP(host, port, timeout=TIMEOUT)
                server.ehlo()
                server.starttls(context=ctx)
            server.login(user, password)
            server.quit()
            return ValidationResultBase(
                is_valid=True,
                identity=user,
                meta={"protocol": protocol, "host": host, "port": port},
            )
        except smtplib.SMTPAuthenticationError as e:
            return ValidationResultBase(is_valid=False, raw_response=f"Auth failed: {e}")
        except smtplib.SMTPException as e:
            return ValidationResultBase(is_valid=False, raw_response=f"SMTP error: {e}")

    def _check_pop3(self, protocol: str, host: str, port: int, user: str, password: str) -> ValidationResultBase:
        ctx = ssl.create_default_context()
        try:
            if protocol == "pop3s":
                conn = poplib.POP3_SSL(host, port, timeout=TIMEOUT, context=ctx)
            else:
                conn = poplib.POP3(host, port, timeout=TIMEOUT)
            conn.user(user)
            conn.pass_(password)
            stat = conn.stat()
            conn.quit()
            return ValidationResultBase(
                is_valid=True,
                identity=user,
                meta={"protocol": protocol, "host": host, "port": port, "message_count": stat[0]},
            )
        except poplib.error_proto as e:
            return ValidationResultBase(is_valid=False, raw_response=f"POP3 error: {e}")

    def _check_imap(self, protocol: str, host: str, port: int, user: str, password: str) -> ValidationResultBase:
        ctx = ssl.create_default_context()
        try:
            if protocol == "imaps":
                conn = imaplib.IMAP4_SSL(host, port, ssl_context=ctx)
            else:
                conn = imaplib.IMAP4(host, port)
            conn.login(user, password)
            conn.logout()
            return ValidationResultBase(
                is_valid=True,
                identity=user,
                meta={"protocol": protocol, "host": host, "port": port},
            )
        except imaplib.IMAP4.error as e:
            return ValidationResultBase(is_valid=False, raw_response=f"IMAP error: {e}")
