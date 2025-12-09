import asyncio
import time
from typing import List, Dict, Any
from github import Github, GithubException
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
        self.interval = config.get("interval", 60)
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

    async def _search_code(self, keyword: str, scope: str):
        if not self.tokens:
            # Code search requires authentication
            return

        query = f"{keyword} {scope} sort:indexed-desc"
        if self.include_forks:
            query += " fork:true"
        
        # Exclusions
        for excluded in self.exclude_repos:
            query += f" -repo:{excluded}"
            
        print(f"Searching Code: {query}")
        try:
            code_results = self.client.search_code(query=query)
            await self._process_results(code_results, "code")
        except GithubException as e:
            self._handle_github_error(e)

    async def _search_issues(self, keyword: str, scope: str):
        # GitHub treats PRs as Issues in search
        # We need to run separate queries for issues and PRs if both are requested
        # because GitHub search ANDs qualifiers, and we can't easily do (is:issue OR is:pr)
        
        targets = []
        if self.include_issue_comments:
            targets.append("is:issue")
        if self.include_pr_comments:
            targets.append("is:pr")
            
        for target in targets:
            if not self.running:
                break
                
            query = f"{keyword} {scope} {target} sort:updated-desc"
            print(f"Searching {target}: {query}")
            try:
                issue_results = self.client.search_issues(query=query)
                await self._process_results(issue_results, "issue")
            except GithubException as e:
                self._handle_github_error(e)

    async def _process_results(self, results, source_type: str):
        # Limit to first 10 results per query to avoid hitting limits too fast
        for i, item in enumerate(results):
            if i >= 10: 
                break
            
            try:
                content = ""
                url = item.html_url
                path = "unknown"
                
                if source_type == "code":
                    # item is ContentFile
                    content = item.decoded_content.decode('utf-8')
                    path = item.path
                elif source_type == "issue":
                    # item is Issue
                    # Check title and body
                    content = f"{item.title}\n{item.body}"
                    # Check comments? search_issues returns issues that match, 
                    # but the match might be in a comment. 
                    # We might need to fetch comments if we want to be precise, 
                    # but for now let's just check the issue body/title + maybe last comment?
                    # Fetching all comments is expensive.
                    # Let's assume the leak is in the body for now or just scan the body.
                    path = f"issue #{item.number}"

                # Run Rule Matcher
                matches = self.matcher.match(content, path)
                
                if matches:
                    await self._report_findings(item, matches, source_type)
                    
            except Exception as e:
                print(f"Failed to process result {url}: {e}")
            
            await asyncio.sleep(1)

    def _handle_github_error(self, e: GithubException):
        print(f"GitHub API Error: {e}")
        if e.status == 403:
            print("Rate limit exceeded, sleeping...")
            # Simple backoff, ideally check headers
            print("Rate limit exceeded, rotating token...")
            self._rotate_token()
            self.client = self._get_client()
            # time.sleep(60) # Don't sleep, just retry with new token in next loop iteration or let the loop continue

    async def _report_findings(self, item, matches, source_type):
        from app.db.session import AsyncSessionLocal
        from app.db.crud import create_finding
        
        async with AsyncSessionLocal() as session:
            for match in matches:
                finding_data = {
                    "rule_id": match['rule_id'],
                    "description": match.get('description'),
                    "severity": match.get('severity', 'medium'),
                    "match_content": match['match'],
                    "file_path": item.path if source_type == "code" else f"Issue #{item.number}",
                    "url": item.html_url,
                    "source": "github"
                }
                
                new_finding = await create_finding(session, finding_data)
                
                if new_finding:
                    print(f"!!! LEAK DETECTED !!!")
                    print(f"Source: GitHub ({source_type}) - {item.html_url}")
                    print(f"Rule: {match['rule_id']}")
                    print(f"Match: {match['match']}")
                    print("-" * 30)
                else:
                    # Duplicate, maybe log debug?
                    pass
            
            try:
                await session.commit()
            except Exception as e:
                print(f"Failed to save findings to DB: {e}")
                await session.rollback()
