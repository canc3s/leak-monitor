import asyncio
import time
from typing import List, Dict, Any
from github import Github, GithubException, BadCredentialsException
from app.monitors.base import BaseMonitor
from app.engine.matcher import RuleMatcher

class GitHubMonitor(BaseMonitor):
    def __init__(self, config: Dict[str, Any], matcher: RuleMatcher):
        super().__init__(config)
        self.matcher = matcher
        self.client = None # Will be initialized per request/token
        self.tokens = []
        self.current_token_index = 0
        self.keywords = config.get("keywords", ["password", "secret", "key", "token"])
        self.interval = config.get("interval", 60)
        self.keywords = config.get("keywords", ["password", "secret", "key", "token"])
        from app.core.config import settings
        self.interval = config.get("interval", settings.MONITOR_INTERVAL_GITHUB)
        # self.findings = [] # Removed in-memory storage
        
        # Scanning Options
        self.repos = config.get("repos", [])
        self.orgs = config.get("orgs", [])
        self.include_forks = config.get("include_forks", False)
        self.exclude_repos = config.get("exclude_repos", [])
        
        # Comment Scanning
        self.include_issue_comments = config.get("include_issue_comments", False)
        self.include_pr_comments = config.get("include_pr_comments", False)
        
        # Wiki
        self.include_wikis = config.get("include_wikis", False)

    async def start(self):
        self.running = True
        print("GitHub Monitor started.")
        while self.running:
            try:
                await self.process()
            except Exception as e:
                print(f"Error in GitHub Monitor: {e}")
            
            # Sleep for interval
            await asyncio.sleep(self.interval)

    async def _refresh_tokens(self):
        from app.db.session import AsyncSessionLocal
        from app.db import crud_config
        
        async with AsyncSessionLocal() as session:
            configs = await crud_config.get_active_github_configs(session)
            self.tokens = [c.token for c in configs]
            
        if not self.tokens:
            print("GitHub Monitor: No active tokens found in DB.")
            
    def _get_client(self):
        if not self.tokens:
            return Github() # Anonymous
        
        token = self.tokens[self.current_token_index]
        return Github(token)

    def _rotate_token(self):
        if not self.tokens:
            return
        self.current_token_index = (self.current_token_index + 1) % len(self.tokens)
        print(f"Rotating GitHub Token to index {self.current_token_index}")

    async def stop(self):
        self.running = False
        print("GitHub Monitor stopped.")

    async def _invalidate_current_token(self, error: str):
        if not self.tokens:
            return
        
        token = self.tokens[self.current_token_index]
        print(f"Invalidating token {token[:10]}... due to {error}")
        
        from app.db.session import AsyncSessionLocal
        from app.db import crud_config
        
        async with AsyncSessionLocal() as session:
            await crud_config.invalidate_github_token(session, token, error)
            
        # Remove from local list and rotate
        self.tokens.pop(self.current_token_index)
        if hasattr(self, 'current_token_index'):
             # adjust index if needed, but since we pop, the next one slides down?
             # actually strictly rotating:
             if self.tokens:
                 self.current_token_index = self.current_token_index % len(self.tokens)
             else:
                 self.current_token_index = 0
        
        self.client = self._get_client()

    async def process(self):
        await self._refresh_tokens()
        self.client = self._get_client()

        # 1. Build Search Queries based on Scope
        # If no scope is defined, we default to global search (careful!)
        # For MVP, if no repos/orgs, we do global search.
        
        scopes = []
        if self.repos:
            for repo in self.repos:
                scopes.append(f"repo:{repo}")
        
        if self.orgs:
            for org in self.orgs:
                scopes.append(f"org:{org}")
                
        # If no specific scope, use global (empty string)
        if not scopes:
            scopes = [""]

        for keyword in self.keywords:
            if not self.running:
                break
            
            for scope in scopes:
                # --- Code Search ---
                await self._search_code(keyword, scope)
                
                # --- Issue/PR Comment Search ---
                if self.include_issue_comments or self.include_pr_comments:
                    await self._search_issues(keyword, scope)
                
                # --- Commit Search ---
                await self._search_commits(keyword, scope)
        
        # --- Gist Monitor (Global/Firehose) ---
        # Runs once per interval, not per keyword
        await self._process_gists()

    async def _search_code(self, keyword: str, scope: str):
        if not self.tokens:
            return

        query = f"{keyword} {scope} sort:indexed-desc"
        if self.include_forks:
            query += " fork:true"
        
        for excluded in self.exclude_repos:
            query += f" -repo:{excluded}"
            
        print(f"Searching Code: {query}")
        try:
            loop = asyncio.get_event_loop()
            # Run blocking search and fetch in thread pool
            results = await loop.run_in_executor(None, self._sync_search_code, query)
            await self._process_results(results, "code")
        except BadCredentialsException as e:
            await self._invalidate_current_token(str(e))
        except GithubException as e:
            if e.status == 401:
                await self._invalidate_current_token(str(e))
            else:
                print(f"GitHub Search Error: {e}")
        except Exception as e:
            print(f"GitHub Search Error: {e}")

    def _sync_search_code(self, query: str) -> List[Dict[str, Any]]:
        results = []
        try:
            from app.core.config import settings
            import time
            time.sleep(settings.GITHUB_REQUEST_DELAY)

            code_results = self.client.search_code(query=query)
            count = 0 
            for item in code_results:
                if count > 50: break
                count += 1
                
                try:
                    # decoding might fail
                    content_file = item.decoded_content.decode('utf-8')
                    results.append({
                        "content": content_file,
                        "path": item.path,
                        "html_url": item.html_url,
                        "obj": item
                    })
                except Exception:
                    continue
        except GithubException as e:
            self._handle_github_error(e)
        return results

    async def _search_issues(self, keyword: str, scope: str):
        if not self.tokens:
            return

        query = f"{keyword} {scope} type:issue sort:created-desc"
        print(f"Searching Issues: {query}")
        
        try:
            loop = asyncio.get_event_loop()
            results = await loop.run_in_executor(None, self._sync_search_issues, query)
            await self._process_results(results, "issue")
        except GithubException as e:
            if e.status == 401:
                await self._invalidate_current_token(str(e))
            else:
                self._handle_github_error(e)
        except Exception as e:
            print(f"GitHub Issue Search Error: {e}")

    def _sync_search_issues(self, query: str) -> List[Dict[str, Any]]:
        results = []
        try:
            from app.core.config import settings
            import time
            time.sleep(settings.GITHUB_REQUEST_DELAY)
            
            issue_results = self.client.search_issues(query=query)
            count = 0
            for item in issue_results:
                if count > 20: break
                count += 1
                
                content = f"{item.title}\n{item.body}"
                results.append({
                    "content": content,
                    "path": f"Issue {item.number}",
                    "html_url": item.html_url,
                    "obj": item
                })
        except GithubException as e:
            self._handle_github_error(e)
        return results

    async def _search_commits(self, keyword: str, scope: str):
        if not self.tokens:
            return

        query = f"{keyword} {scope}"
        print(f"Searching Commits: {query}")
        
        try:
            loop = asyncio.get_event_loop()
            results = await loop.run_in_executor(None, self._sync_search_commits, query)
            await self._process_results(results, "commit")
        except GithubException as e:
            if e.status == 401:
                await self._invalidate_current_token(str(e))
            else:
                self._handle_github_error(e)
        except Exception as e:
            print(f"GitHub Commit Search Error: {e}")

    def _sync_search_commits(self, query: str) -> List[Dict[str, Any]]:
        results = []
        try:
            from app.core.config import settings
            import time
            time.sleep(settings.GITHUB_REQUEST_DELAY)
            
            commit_results = self.client.search_commits(query=query)
            count = 0
            for item in commit_results:
                if count > 20: break
                count += 1
                
                content = f"{item.commit.message}"
                results.append({
                    "content": content,
                    "path": f"Commit {item.sha[:7]}",
                    "html_url": item.html_url,
                    "obj": item
                })
        except GithubException as e:
            self._handle_github_error(e)
        return results

    def _monitor_gists(self):
        # This is a sync function to be run in executor
        # Gists search API is not really available effectively for keywords.
        # We use the public gist firehose or list gists.
        # For simplicity in this monitors, we fetch recent public gists.
        # Note: This is high volume. We check 1 page (30-100 items).
        results = []
        try:
            from app.core.config import settings
            import datetime
            
            # Use last_check if available, else recent
            since = self.last_gist_check if hasattr(self, 'last_gist_check') else datetime.datetime.utcnow() - datetime.timedelta(minutes=10)
            self.last_gist_check = datetime.datetime.utcnow()
            
            # API: GET /gists/public (can pass since)
            # PyGithub: get_gists(since)
            # time.sleep(settings.GITHUB_REQUEST_DELAY) # Rate limit protection
            
            public_gists = self.client.get_gists(since=since)
            # Limit to first page/quantity to avoid blocking too long
            count = 0
            for gist in public_gists:
                if count > 50: break 
                count += 1
                
                try:
                    # Gist files
                    gist_content = ""
                    for filename, file_obj in gist.files.items():
                        # file_obj.content might be truncated or require fetch? 
                        # PyGithub loads it lazy? 
                        # file_obj.content is available if loaded.
                        # For public gists list, files content might not be fully populated? 
                        # Usually we need to fetch the gist detail or check raw_url.
                        if file_obj.content:
                             gist_content += f"\n--- File: {filename} ---\n{file_obj.content}"
                    
                    if gist_content:
                        description = gist.description or "No description"
                        results.append({
                            "content": f"{description}\n{gist_content}",
                            "path": f"Gist {gist.id}",
                            "html_url": gist.html_url,
                            "obj": gist
                        })
                except Exception:
                    continue
                    
        except GithubException as e:
             self._handle_github_error(e)
        except Exception as e:
             print(f"Gist Monitor Error: {e}")
             
        return results

    async def _process_gists(self):
        if not self.tokens:
            return
        
        print("Monitoring Gists...")
        try:
             loop = asyncio.get_event_loop()
             # Run sync fetch
             results = await loop.run_in_executor(None, self._monitor_gists)
             await self._process_results(results, "gist")
        except Exception as e:
             print(f"Failed to process gists: {e}")

    async def _process_results(self, results: List[Dict[str, Any]], source_type: str):
        for item in results:
            try:
                # Run Rule Matcher (CPU bound) in thread pool
                loop = asyncio.get_event_loop()
                matches = await loop.run_in_executor(None, self.matcher.match, item['content'], item['path'])
                
                if matches:
                    await self._report_findings(item['obj'], matches, source_type, content=item['content'])
                    
            except Exception as e:
                print(f"Failed to process result {item['html_url']}: {e}")
            
            await asyncio.sleep(0.1)

    def _handle_github_error(self, e: GithubException):
        print(f"GitHub API Error: {e}")
        if e.status == 401: # Bad Credentials
             print("Bad Credentials - Token invalid")
             raise e
        if e.status == 403:
            print("Rate limit exceeded, sleeping...")
            # Simple backoff, ideally check headers
            print("Rate limit exceeded, rotating token...")
            self._rotate_token()
            self.client = self._get_client()
            # time.sleep(60) # Don't sleep, just retry with new token in next loop iteration or let the loop continue



    async def _report_findings(self, item, matches, source_type, content: str = ""):
        from app.db.session import AsyncSessionLocal
        from app.db.crud import create_finding
        from app.core.state import state
        
        # Match Organization
        organization_id = None
        if state.organization_matcher and content:
            organization_id = state.organization_matcher.match(content)

        async with AsyncSessionLocal() as session:
            for match in matches:
                # Determine file path based on source type
                if source_type == "code":
                    file_path = item.path
                elif source_type == "issue":
                    file_path = f"Issue #{item.number}"
                elif source_type == "commit":
                    # Commit result doesn't have number, it has SHA (in obj) or path (set in _sync function)
                    file_path = f"Commit {item.sha[:7]}"
                elif source_type == "gist":
                    file_path = f"Gist {item.id}"
                else:
                    file_path = "Unknown"

                finding_data = {
                    "rule_id": match['rule_id'],
                    "description": match.get('description'),
                    "severity": match.get('severity', 'medium'),
                    "match_content": match['match'],
                    "file_path": file_path,
                    "url": item.html_url,
                    "source": "github",
                    "organization_id": organization_id,
                    "context": match.get('context')
                }
                
                new_finding = await create_finding(session, finding_data)
                
                if new_finding:
                    print(f"!!! LEAK DETECTED !!!")
                    print(f"Source: GitHub ({source_type}) - {item.html_url}")
                    print(f"Rule: {match['rule_id']}")
                    print(f"Match: {match['match']}")
                    print("-" * 30)
                    
                    # Trigger Alerts
                    if state.alert_manager:
                        # Get Org Name if exists
                        org_name = "Unknown"
                        # Optimization: We could fetch org name here or let AlertManager handle it.
                        # For now, let's pass "Unknown" or fetch it if we want to be precise.
                        # Actually, AlertManager doesn't fetch org name from ID currently.
                        # Let's update AlertManager to fetch it or pass it here.
                        # Simpler: Pass it if we have it. We don't have the name easily here without DB query.
                        # Let's rely on AlertManager to handle "Unknown" or we can do a quick lookup if needed.
                        # But wait, we are in an async session context.
                        if organization_id:
                            from app.models.organization import OrganizationModel
                            org = await session.get(OrganizationModel, organization_id)
                            if org:
                                org_name = org.name
                        
                        await state.alert_manager.process_finding(new_finding, org_name)

                else:
                    # Duplicate, maybe log debug?
                    pass
            
            try:
                await session.commit()
            except Exception as e:
                print(f"Failed to save findings to DB: {e}")
                await session.rollback()
