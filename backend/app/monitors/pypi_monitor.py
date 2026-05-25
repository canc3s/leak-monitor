import asyncio
import feedparser
import aiohttp
import tarfile
import zipfile
import io
import os
import tempfile
from typing import Dict, Any
from app.monitors.base import BaseMonitor
from app.engine.matcher import RuleMatcher

class PyPIMonitor(BaseMonitor):
    def __init__(self, config: Dict[str, Any], matcher: RuleMatcher):
        super().__init__(config)
        self.matcher = matcher
        from app.core.config import settings
        self.interval = config.get("interval", settings.MONITOR_INTERVAL_PYPI)
        self.rss_url = "https://pypi.org/rss/updates.xml"
        self.processed_links = set()
        # Limit processed links set size to avoid memory leak
        self.max_processed_links = 1000

    async def start(self):
        self.running = True
        print("PyPI Monitor started.")
        while self.running:
            try:
                await self.process()
            except Exception as e:
                print(f"Error in PyPI Monitor: {e}")
            
            await asyncio.sleep(self.interval)

    async def stop(self):
        self.running = False
        print("PyPI Monitor stopped.")

    async def process(self):
        print("PyPI Monitor: Polling RSS feed...")
        async with aiohttp.ClientSession() as session:
            async with session.get(self.rss_url) as resp:
                if resp.status != 200:
                    print(f"PyPI Monitor: Failed to fetch RSS: {resp.status}")
                    return
                content = await resp.text()
        
        feed = feedparser.parse(content)
        
        new_entries = []
        for entry in feed.entries:
            if entry.link not in self.processed_links:
                new_entries.append(entry)
                self.processed_links.add(entry.link)
        
        # Cleanup old links
        if len(self.processed_links) > self.max_processed_links:
            # Keep only the ones from this feed to be safe, or just clear half
            # Simple approach: clear and re-add current feed
            self.processed_links = {e.link for e in feed.entries}

        print(f"PyPI Monitor: Found {len(new_entries)} new entries.")

        async with aiohttp.ClientSession() as session:
            for entry in new_entries:
                if not self.running:
                    break
                
                try:
                    await self._process_package(session, entry)
                except Exception as e:
                    print(f"Failed to process PyPI entry {entry.link}: {e}")

    async def _process_package(self, session, entry):
        package_name = entry.title.split(" ")[0] # Title format: "package_name version"
        version = entry.title.split(" ")[1] if len(entry.title.split(" ")) > 1 else "latest"
        
        # Check Scan History
        from app.db.session import AsyncSessionLocal
        from app.db.crud_scan import get_scan_history, create_scan_history
        
        async with AsyncSessionLocal() as db_session:
            history = await get_scan_history(db_session, package_name, version, "pypi")
            if history:
                print(f"PyPI Monitor: Skipping {package_name} {version} (Already scanned)")
                return

        print(f"PyPI Monitor: Inspecting {package_name} {version}")
        
        # Get JSON metadata to find download URL
        json_url = f"https://pypi.org/pypi/{package_name}/json"
        async with session.get(json_url) as resp:
            if resp.status != 200:
                print(f"Failed to get metadata for {package_name}")
                return
            
            data = await resp.json()
            
        # Find source distribution or wheel
        urls = data.get("urls", [])
        download_url = None
        filename = ""
        
        # Prefer sdist (.tar.gz) as it's easier to read source, but wheels (.whl) are zip files
        for u in urls:
            if u["packagetype"] == "sdist":
                download_url = u["url"]
                filename = u["filename"]
                break
        
        if not download_url and urls:
            # Fallback to any
            download_url = urls[0]["url"]
            filename = urls[0]["filename"]
            
        if not download_url:
            print(f"No download URL found for {package_name}")
            return

        # Download
        print(f"Downloading {filename}...")
        async with session.get(download_url) as resp:
            if resp.status != 200:
                print(f"Failed to download {filename}")
                return
            content = await resp.read()

        # Extract and Scan
        await self._scan_archive(content, filename, package_name, version)

        # Record Scan History
        async with AsyncSessionLocal() as db_session:
            await create_scan_history(db_session, package_name, version, "pypi")

    async def _scan_archive(self, content: bytes, filename: str, package_name: str, version: str):
        # Create a temporary directory to extract files
        # We use run_in_executor for all blocking I/O
        loop = asyncio.get_event_loop()
        
        with tempfile.TemporaryDirectory() as temp_dir:
            file_path = os.path.join(temp_dir, filename)
            
            # Write archive to disk
            await loop.run_in_executor(None, self._write_file_sync, file_path, content)
            
            try:
                if filename.endswith(".tar.gz") or filename.endswith(".tgz"):
                    await loop.run_in_executor(None, self._extract_tar_sync, file_path, temp_dir)
                elif filename.endswith(".zip") or filename.endswith(".whl"):
                    await loop.run_in_executor(None, self._extract_zip_sync, file_path, temp_dir)
                else:
                    print(f"Unsupported archive format: {filename}")
                    return
            except Exception as e:
                print(f"Failed to extract {filename}: {e}")
                return

            # List all files (blocking I/O)
            files_to_scan = await loop.run_in_executor(None, self._list_files_sync, temp_dir)

            # Scan files
            for full_path, rel_path in files_to_scan:
                # 1. Check File Size (Skip > 1MB)
                try:
                    file_size = os.path.getsize(full_path)
                    from app.core.config import settings
                    if file_size > settings.MAX_FILE_SIZE_BYTES:
                        continue
                except OSError:
                    continue

                # 2. Check Extension (Blocklist)
                # Skip common binary/media/doc files
                skip_exts = {
                    '.pyc', '.so', '.dylib', '.dll', '.exe', '.bin', 
                    '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg',
                    '.woff', '.woff2', '.ttf', '.eot',
                    '.zip', '.tar', '.gz', '.whl', '.pdf', '.md', '.rst', '.txt'
                }
                if any(full_path.lower().endswith(ext) for ext in skip_exts):
                    continue
                    
                try:
                    # Read file content (blocking I/O)
                    file_content = await loop.run_in_executor(None, self._read_file_sync, full_path)
                    
                    if not file_content:
                        continue
                        
                    # Scan (CPU bound)
                    matches = await loop.run_in_executor(None, self.matcher.match, file_content, rel_path)
                    
                    if matches:
                        await self._report_findings(package_name, version, rel_path, matches, content=file_content)
                        
                except Exception as e:
                    pass

    def _extract_tar_sync(self, file_path: str, dest: str):
        with tarfile.open(file_path, "r:gz") as tf:
            tf.extractall(path=dest)

    def _extract_zip_sync(self, file_path: str, dest: str):
        with zipfile.ZipFile(file_path, "r") as zf:
            zf.extractall(dest)

    def _write_file_sync(self, path: str, content: bytes):
        with open(path, "wb") as f:
            f.write(content)

    def _read_file_sync(self, path: str) -> str:
        try:
            with open(path, "r", encoding="utf-8", errors="ignore") as f:
                return f.read()
        except Exception:
            return ""

    def _list_files_sync(self, directory: str):
        file_list = []
        for root, _, files in os.walk(directory):
            for file in files:
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, directory)
                # Skip the archive itself
                if file.endswith(".tar.gz") or file.endswith(".zip") or file.endswith(".whl"):
                    continue
                file_list.append((full_path, rel_path))
        return file_list

    async def _report_findings(self, package_name, version, file_path, matches, content: str = ""):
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
                    "file_path": f"{package_name}@{version}/{file_path}",
                    "url": f"https://pypi.org/project/{package_name}/{version}/",
                    "source": "pypi",
                    "organization_id": organization_id,
                    "context": match.get('context')
                }
                
                new_finding = await create_finding(session, finding_data)
                
                if new_finding:
                    print(f"!!! LEAK DETECTED !!!")
                    print(f"Source: PyPI - {package_name} {version}")
                    print(f"File: {file_path}")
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
