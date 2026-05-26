import asyncio
import aiohttp
from collections import deque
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
        self._processed_events: deque = deque(maxlen=1000)
        self._processed_events_set: set = set()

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

    async def _refresh_tokens(self):
        from app.db.session import AsyncSessionLocal
        from app.db import crud_config
        async with AsyncSessionLocal() as session:
            gl_tokens = await crud_config.get_active_gitlab_tokens(session)
            self.tokens = [t.token for t in gl_tokens]
        if not self.tokens:
            print("GitLab Monitor: No active tokens found in DB.")

    async def process(self):
        await self._refresh_tokens()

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

            new_events = [e for e in events if e.get("id") not in self._processed_events_set]

            for e in new_events:
                eid = e.get("id")
                if len(self._processed_events) == self._processed_events.maxlen:
                    evicted = self._processed_events[0]
                    self._processed_events_set.discard(evicted)
                self._processed_events.append(eid)
                self._processed_events_set.add(eid)

            print(f"GitLab Monitor: Found {len(new_events)} new push events.")

            for event in new_events:
                if not self.running:
                    break
                await self._process_event(session, event)
                await asyncio.sleep(0.5)  # Respect GitLab rate limits (300 req/min)

    async def _process_event(self, session, event):
        project_id = event.get("project_id")
        push_data = event.get("push_data", {})
        commit_to = push_data.get("commit_to")

        if not project_id or not commit_to:
            return

        commit_url = f"{self.url}/projects/{project_id}/-/commit/{commit_to}"

        # Skip if already processed (DB-backed dedup, survives restarts)
        from app.db.session import AsyncSessionLocal
        from app.db.crud_scan import is_url_cached, cache_url
        async with AsyncSessionLocal() as db_session:
            if await is_url_cached(db_session, commit_url, source="gitlab"):
                return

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
                    return
                if resp.status != 200:
                    return
                diffs = await resp.json()
        except Exception:
            return

        skip_exts = {'.png', '.jpg', '.jpeg', '.gif', '.pdf', '.zip', '.tar', '.gz',
                     '.woff', '.woff2', '.ttf', '.eot', '.ico', '.svg', '.pyc', '.exe'}

        found_any = False
        for diff in diffs:
            new_path = diff.get("new_path")
            diff_content = diff.get("diff")

            if not new_path or not diff_content:
                continue

            if any(new_path.lower().endswith(ext) for ext in skip_exts):
                continue

            loop = asyncio.get_event_loop()
            matches = await loop.run_in_executor(None, self.matcher.match, diff_content, new_path)

            if matches:
                found_any = True
                await self._report_findings(event, new_path, matches, diff_content, commit_sha=commit_to)

        # Cache after processing regardless of findings (avoid re-scanning same commit)
        from app.core.config import settings
        async with AsyncSessionLocal() as db_session:
            await cache_url(db_session, commit_url, source="gitlab", ttl_hours=settings.GITHUB_CACHE_TTL_HOURS)

    async def _report_findings(self, event, file_path, matches, content="", commit_sha=None):
        from app.db.session import AsyncSessionLocal
        from app.db.crud import create_finding
        from app.core.state import state

        project_id = event.get("project_id")
        commit_url = (f"{self.url}/projects/{project_id}/-/commit/{commit_sha}"
                      if commit_sha else f"{self.url}/projects/{project_id}")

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
                    "url": commit_url,
                    "source": "gitlab",
                    "organization_id": organization_id,
                    "context": match.get('context')
                }

                new_finding = await create_finding(session, finding_data)

                if new_finding:
                    print(f"!!! LEAK DETECTED !!!")
                    print(f"Source: GitLab - {commit_url}")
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
