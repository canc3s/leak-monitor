import asyncio
import aiohttp
from bs4 import BeautifulSoup
from typing import Dict, Any, Set
from app.monitors.base import BaseMonitor
from app.engine.matcher import RuleMatcher

class PastebinMonitor(BaseMonitor):
    def __init__(self, config: Dict[str, Any], matcher: RuleMatcher):
        super().__init__(config)
        self.matcher = matcher
        from app.core.config import settings
        self.interval = config.get("interval", settings.MONITOR_INTERVAL_PASTEBIN) # Poll every 60 seconds
        self.base_url = "https://pastebin.com"
        self.archive_url = "https://pastebin.com/archive"
        self.processed_pastes: Set[str] = set()
        
    async def start(self):
        self.running = True
        print("Pastebin Monitor started.")
        
        while self.running:
            try:
                await self.process()
            except Exception as e:
                print(f"Error in Pastebin Monitor: {e}")
            
            await asyncio.sleep(self.interval)

    async def stop(self):
        self.running = False
        print("Pastebin Monitor stopped.")

    async def process(self):
        # Note: Pastebin blocks automated requests without a Pro account / IP whitelisting.
        # This is a best-effort implementation that might get 403 Forbidden.
        
        headers = {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Safari/537.36"
        }

        async with aiohttp.ClientSession(headers=headers) as session:
            try:
                print(f"Pastebin Monitor: Fetching {self.archive_url}...")
                async with session.get(self.archive_url) as resp:
                    print(f"Pastebin Monitor: Response Status: {resp.status}")
                    if resp.status != 200:
                        print(f"Pastebin Monitor: Failed to fetch archive ({resp.status})")
                        return
                    
                    html = await resp.text()
                    
                    # Offload HTML parsing to thread pool
                    loop = asyncio.get_event_loop()
                    new_pastes = await loop.run_in_executor(None, self._parse_html_sync, html)
                    print(f"Pastebin Monitor: Found {len(new_pastes)} pastes.")
                    
                    # Process new pastes
                    for paste_id in new_pastes:
                        if not self.running:
                            break
                            
                        await self._process_paste(session, paste_id)
                        self.processed_pastes.add(paste_id)
                        
                        # Cleanup set if too large
                        if len(self.processed_pastes) > 1000:
                            self.processed_pastes = set(list(self.processed_pastes)[-500:])
                            
                        # Be gentle
                        await asyncio.sleep(2) 

            except Exception as e:
                print(f"Pastebin Monitor request error: {e}")
                    
    def _parse_html_sync(self, html: str):
        soup = BeautifulSoup(html, 'html.parser')
        
        # Find recent pastes table
        table = soup.find('table', class_='maintable')
        if not table:
            return []

        rows = table.find_all('tr')
        new_pastes = []
        
        for row in rows:
            # Skip header
            if row.find('th'):
                continue
                
            link = row.find('a')
            if link:
                href = link.get('href') # e.g. /AbCdEf
                if href and href.startswith('/'):
                    paste_id = href[1:]
                    if paste_id not in self.processed_pastes:
                        new_pastes.append(paste_id)
        return new_pastes




    async def _process_paste(self, session, paste_id):
        raw_url = f"{self.base_url}/raw/{paste_id}"
        
        try:
            async with session.get(raw_url) as resp:
                if resp.status != 200:
                    return
                
                content = await resp.text()
                
                # Run Matcher
                # Offload to thread pool if content is large, but usually pastes are small-ish
                # For consistency with other monitors, let's offload
                loop = asyncio.get_event_loop()
                matches = await loop.run_in_executor(None, self.matcher.match, content)
                
                if matches:
                    await self._report_findings(paste_id, matches, content=content)
                    
        except Exception as e:
            print(f"Failed to process paste {paste_id}: {e}")

    async def _report_findings(self, paste_id, matches, content: str = ""):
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
                    "file_path": f"Paste {paste_id}",
                    "url": f"https://pastebin.com/{paste_id}",
                    "source": "pastebin",
                    "organization_id": organization_id,
                    "context": match.get('context')
                }
                
                new_finding = await create_finding(session, finding_data)
                
                if new_finding:
                    print(f"!!! PASTEBIN LEAK DETECTED !!!")
                    print(f"ID: {paste_id}")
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
