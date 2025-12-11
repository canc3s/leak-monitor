import asyncio
import aiohttp
from typing import Dict, Any, List
from app.monitors.base import BaseMonitor
from app.engine.matcher import RuleMatcher

class GitLabMonitor(BaseMonitor):
    def __init__(self, config: Dict[str, Any], matcher: RuleMatcher):
        super().__init__(config)
        self.matcher = matcher
        from app.core.config import settings
        self.interval = config.get("interval", settings.MONITOR_INTERVAL_GITLAB)
        self.url = config.get("url", "https://gitlab.com")
        self.tokens = config.get("tokens", [])
        self.current_token_index = 0
        self.processed_events = set()
        self.max_processed_events = 1000

    async def start(self):
        self.running = True
        print("GitLab Monitor started.")
        while self.running:
            try:
                await self.process()
            except Exception as e:
                print(f"Error in GitLab Monitor: {e}")
            
            await asyncio.sleep(self.interval)

    async def stop(self):
        self.running = False
        print("GitLab Monitor stopped.")

    def _get_token(self):
        if not self.tokens:
            return None
        return self.tokens[self.current_token_index]

    def _rotate_token(self):
        if not self.tokens:
            return
        self.current_token_index = (self.current_token_index + 1) % len(self.tokens)
        print(f"Rotating GitLab Token to index {self.current_token_index}")

    async def process(self):
        # Poll public events or project events
        # For MVP, let's poll public events if no specific projects configured
        # API: /api/v4/events
        
        api_url = f"{self.url}/api/v4/events"
        headers = {}
        token = self._get_token()
        if token:
            headers["PRIVATE-TOKEN"] = token

        async with aiohttp.ClientSession() as session:
            try:
                print(f"GitLab Monitor: Polling {api_url}...")
                async with session.get(api_url, headers=headers, params={"action": "pushed"}) as resp:
                    print(f"GitLab Monitor: API Response Status: {resp.status}")
                    if resp.status != 200:
                        print(f"GitLab Monitor: Failed to fetch events: {resp.status} - {await resp.text()}")
                        return
                    
                    events = await resp.json()
                    print(f"GitLab Monitor: Fetched {len(events)} raw events.")
            except Exception as e:
                print(f"GitLab Monitor: API Error: {e}")
                return

            new_events = [e for e in events if e.get("id") not in self.processed_events]
            
            # Update processed list
            for e in new_events:
                self.processed_events.add(e.get("id"))
            
            # Cleanup
            if len(self.processed_events) > self.max_processed_events:
                self.processed_events = {e.get("id") for e in events}

            print(f"GitLab Monitor: Found {len(new_events)} new push events.")

            for event in new_events:
                if not self.running:
                    break
                await self._process_event(session, event)

    async def _process_event(self, session, event):
        project_id = event.get("project_id")
        push_data = event.get("push_data", {})
        commit_to = push_data.get("commit_to")
        
        if not project_id or not commit_to:
            return

        # Fetch commit details (diff)
        # API: /api/v4/projects/:id/repository/commits/:sha/diff
        # Fetch commit details (diff)
        # API: /api/v4/projects/:id/repository/commits/:sha/diff
        diff_url = f"{self.url}/api/v4/projects/{project_id}/repository/commits/{commit_to}/diff"
        headers = {}
        token = self._get_token()
        if token:
            headers["PRIVATE-TOKEN"] = token

        try:
            async with session.get(diff_url, headers=headers) as resp:
                if resp.status == 401 or resp.status == 403:
                    print(f"GitLab API {resp.status}, rotating token...")
                    self._rotate_token()
                    # Retry once with new token? For now just return and let next cycle handle if we want robust retry logic
                    return 
                if resp.status != 200:
                    return
                diffs = await resp.json()
        except Exception:
            return

        for diff in diffs:
            new_path = diff.get("new_path")
            diff_content = diff.get("diff")
            
            if not new_path or not diff_content:
                continue
                
            # Skip binary/irrelevant files (basic check)
            if any(new_path.endswith(ext) for ext in ['.png', '.jpg', '.pdf', '.zip']):
                continue

            # Run Matcher
            loop = asyncio.get_event_loop()
            matches = await loop.run_in_executor(None, self.matcher.match, diff_content, new_path)
            
            if matches:
                await self._report_findings(event, new_path, matches, diff_content)

    async def _report_findings(self, event, file_path, matches, content=""):
        from app.db.session import AsyncSessionLocal
        from app.db.crud import create_finding
        from app.core.state import state
        
        project_id = event.get("project_id")
        author = event.get("author", {}).get("name", "Unknown")
        project_url = f"{self.url}/projects/{project_id}" # Rough guess, better if we had project info
        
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
                    "file_path": file_path,
                    "url": f"{self.url}/projects/{project_id}", # Ideally deep link to commit
                    "source": "gitlab",
                    "organization_id": organization_id,
                    "context": match.get('context')
                }
                
                new_finding = await create_finding(session, finding_data)
                
                if new_finding:
                    print(f"!!! LEAK DETECTED !!!")
                    print(f"Source: GitLab - Project {project_id}")
                    print(f"File: {file_path}")
                    print(f"Rule: {match['rule_id']}")
                    print("-" * 30)
                    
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
