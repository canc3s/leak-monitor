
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
                # Comments? Maybe later.
                results.append({
                    "content": content,
                    "path": f"Issue {item.number}",
                    "html_url": item.html_url,
                    "obj": item
                })
        except GithubException as e:
            self._handle_github_error(e)
        return results
