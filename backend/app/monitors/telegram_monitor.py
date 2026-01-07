import asyncio
import os
from typing import Dict, Any
from telethon import TelegramClient, events
from app.monitors.base import BaseMonitor
from app.engine.matcher import RuleMatcher
try:
    import pytesseract
    from PIL import Image
    HAS_OCR = True
except ImportError:
    HAS_OCR = False

class TelegramMonitor(BaseMonitor):
    def __init__(self, config: Dict[str, Any], matcher: RuleMatcher):
        super().__init__(config)
        self.matcher = matcher
        self.api_id = config.get("api_id")
        self.api_hash = config.get("api_hash")
        self.session_name = config.get("session_name", "leak_monitor_session")
        self.channels = config.get("channels", []) # List of channel usernames/IDs
        self.client = None
        
        # Config will be loaded from DB on start

    async def start(self):
        # Load Config from DB
        from app.db.session import AsyncSessionLocal
        from app.db import crud_config
        
        async with AsyncSessionLocal() as session:
            db_config = await crud_config.get_telegram_config(session)
            if db_config and db_config.is_active:
                if not db_config.api_id or not db_config.api_id.strip():
                    print("Telegram Monitor: API ID is missing or empty.")
                    return
                try:
                    self.api_id = int(db_config.api_id)
                except ValueError:
                    print(f"Telegram Monitor: Invalid API ID format: {db_config.api_id}")
                    return
                self.api_hash = db_config.api_hash
                self.session_name = db_config.session_name
            else:
                print("Telegram Monitor: No active configuration found in DB.")
                return

        if not self.api_id or not self.api_hash:
            return

        self.running = True
        print("Telegram Monitor starting...")
        
        # Initialize Client
        # Session name will be saved in current dir
        self.client = TelegramClient(self.session_name, self.api_id, self.api_hash)
        
        # Register Event Handler
        @self.client.on(events.NewMessage(chats=self.channels if self.channels else None))
        async def handler(event):
            if not self.running:
                return
            await self._process_message(event)

        try:
            # Just connect. We assume session is already authorized via auth_telegram.py
            await self.client.connect()
            
            if not await self.client.is_user_authorized():
                print("Telegram Monitor Error: Session not authorized. Please run auth_telegram.py first.")
                self.running = False
                return

            if self.channels:
                print(f"Telegram Monitor connected. Monitoring {len(self.channels)} specific channels/groups.")
            else:
                print("Telegram Monitor connected. Monitoring ALL joined channels and groups.")
                
            # Keep running until stopped
            await self.client.run_until_disconnected()
        except Exception as e:
            print(f"Telegram Monitor Error: {e}")
            self.running = False

    async def stop(self):
        self.running = False
        if self.client:
            await self.client.disconnect()
        print("Telegram Monitor stopped.")

    async def process(self):
        # Telegram Monitor uses event-driven architecture (push) via Telethon.
        # This method is required by BaseMonitor but doesn't need a polling loop.
        # We can use it to check connection status or just pass.
        while self.running:
            await asyncio.sleep(60)

    async def _process_message(self, event):
        try:
            content = event.message.message or ""
            source_url = f"https://t.me/c/{event.chat_id}/{event.id}"
            
            # 1. Check Text
            if content:
                matches = self.matcher.match(content)
                if matches:
                    await self._report_findings(event, matches, "text", source_url, content=content)

            # 2. Check Images (OCR)
            if HAS_OCR and event.message.photo:
                # Download photo to memory or temp file
                path = await event.message.download_media(file="tmp_telegram_media/")
                if path:
                    try:
                        # Run OCR in thread pool to avoid blocking
                        loop = asyncio.get_event_loop()
                        text = await loop.run_in_executor(None, pytesseract.image_to_string, Image.open(path))
                        
                        if text:
                            matches = self.matcher.match(text)
                            if matches:
                                await self._report_findings(event, matches, "image-ocr", source_url, content=text)
                    finally:
                        # Cleanup
                        if os.path.exists(path):
                            os.remove(path)
                            
        except Exception as e:
            print(f"Error processing Telegram message: {e}")

    async def _report_findings(self, event, matches, source_type, url, content: str = ""):
        from app.db.session import AsyncSessionLocal
        from app.db.crud import create_finding
        from app.core.state import state
        
        # Match Organization
        organization_id = None
        if state.organization_matcher and content:
            organization_id = state.organization_matcher.match(content)
        
        async with AsyncSessionLocal() as session:
            for match in matches:
                finding_data = {
                    "rule_id": match['rule_id'],
                    "description": match.get('description'),
                    "severity": match.get('severity', 'medium'),
                    "match_content": match['match'],
                    "file_path": f"Telegram {source_type}",
                    "url": url,
                    "source": "telegram",
                    "organization_id": organization_id,
                    "context": match.get('context')
                }
                
                new_finding = await create_finding(session, finding_data)
                
                if new_finding:
                    print(f"!!! TELEGRAM LEAK DETECTED !!!")
                    print(f"Source: {url}")
                    print(f"Rule: {match['rule_id']}")
                    print("-" * 30)

                    # Trigger Alerts
                    if state.alert_manager:
                        org_name = "Unknown"
                        if organization_id:
                            from app.models.organization import OrganizationModel
                            org = await session.get(OrganizationModel, organization_id)
                            if org:
                                org_name = org.name
                        
                        await state.alert_manager.process_finding(new_finding, org_name)
            
            try:
                await session.commit()
            except Exception as e:
                print(f"Failed to save findings to DB: {e}")
                await session.rollback()
