import asyncio
import aiohttp
import tarfile
import io
import os
import tempfile
from typing import Dict, Any
from app.monitors.base import BaseMonitor
from app.engine.matcher import RuleMatcher

class NpmMonitor(BaseMonitor):
    def __init__(self, config: Dict[str, Any], matcher: RuleMatcher):
        super().__init__(config)
        self.matcher = matcher
        from app.core.config import settings
        self.interval = config.get("interval", settings.MONITOR_INTERVAL_NPM)
        self.registry_url = "https://replicate.npmjs.org"
        self.changes_url = "https://replicate.npmjs.com/_changes"
        self.last_seq = None

    async def start(self):
        self.running = True
        print("npm Monitor started.")
        
        # Get initial sequence
        try:
            async with aiohttp.ClientSession() as session:
                async with session.get("https://replicate.npmjs.com/") as resp:
                    if resp.status == 200:
                        data = await resp.json()
                        self.last_seq = data.get("update_seq")
                        print(f"npm Monitor: Starting from sequence {self.last_seq}")
        except Exception as e:
            print(f"npm Monitor: Failed to get initial sequence: {e}")

        while self.running:
            try:
                await self.process()
            except Exception as e:
                print(f"Error in npm Monitor: {e}")
            
            await asyncio.sleep(self.interval)

    async def stop(self):
        self.running = False
        print("npm Monitor stopped.")

    async def process(self):
        if not self.last_seq:
            print("npm Monitor: No sequence found, attempting to fetch...")
            try:
                async with aiohttp.ClientSession() as session:
                    async with session.get("https://replicate.npmjs.com/") as resp:
                        if resp.status == 200:
                            data = await resp.json()
                            self.last_seq = data.get("update_seq")
                            print(f"npm Monitor: Starting from sequence {self.last_seq}")
                        else:
                            print(f"npm Monitor: Failed to get initial sequence: {resp.status}")
                            return
            except Exception as e:
                print(f"npm Monitor: Failed to get initial sequence: {e}")
                return

        if not self.last_seq:
            return

        print(f"npm Monitor: Polling changes since {self.last_seq}...")
        
        async with aiohttp.ClientSession() as session:
            params = {
                "since": self.last_seq,
                "limit": 100
            }
            async with session.get(self.changes_url, params=params) as resp:
                if resp.status != 200:
                    print(f"npm Monitor: Failed to fetch changes: {resp.status}")
                    return
                
                data = await resp.json()
                results = data.get("results", [])
                self.last_seq = data.get("last_seq", self.last_seq)
                
                print(f"npm Monitor: Found {len(results)} changes.")
                
                for result in results:
                    if not self.running:
                        break
                    
                    package_name = result.get("id")
                    if not package_name:
                        continue
                        
                    # Skip design docs
                    if package_name.startswith("_design/"):
                        continue

                    try:
                        await self._process_package(session, package_name)
                    except Exception as e:
                        print(f"Failed to process npm package {package_name}: {e}")

    async def _process_package(self, session, package_name):
        # Fetch metadata from main registry
        meta_url = f"https://registry.npmjs.org/{package_name}"
        async with session.get(meta_url) as resp:
            if resp.status != 200:
                # print(f"Failed to get metadata for {package_name}")
                return
            meta = await resp.json()
            
        # Get latest version
        dist_tags = meta.get("dist-tags", {})
        latest_version = dist_tags.get("latest")
        
        if not latest_version:
            return
            
        version_data = meta.get("versions", {}).get(latest_version)
        if not version_data:
            return

        # Check Scan History
        from app.db.session import AsyncSessionLocal
        from app.db.crud_scan import get_scan_history, create_scan_history
        
        async with AsyncSessionLocal() as db_session:
            history = await get_scan_history(db_session, package_name, latest_version, "npm")
            if history:
                # print(f"npm Monitor: Skipping {package_name} {latest_version} (Already scanned)")
                return

        print(f"npm Monitor: Inspecting {package_name} {latest_version}")
        
        tarball = version_data.get("dist", {}).get("tarball")
        if not tarball:
            return
            
        # Download
        # print(f"Downloading {tarball}...")
        async with session.get(tarball) as resp:
            if resp.status != 200:
                print(f"Failed to download {tarball}")
                return
            content = await resp.read()
            
        # Extract and Scan
        safe_filename = f"{package_name.replace('/', '-')}-{latest_version}.tgz"
        await self._scan_archive(content, safe_filename, package_name, latest_version)

        # Record Scan History
        async with AsyncSessionLocal() as db_session:
            await create_scan_history(db_session, package_name, latest_version, "npm")

    async def _scan_archive(self, content: bytes, filename: str, package_name: str, version: str):
        loop = asyncio.get_event_loop()
        
        with tempfile.TemporaryDirectory() as temp_dir:
            file_path = os.path.join(temp_dir, filename)
            
            # Write archive
            await loop.run_in_executor(None, self._write_file_sync, file_path, content)
            
            try:
                # npm packages are usually .tgz
                if tarfile.is_tarfile(file_path):
                    await loop.run_in_executor(None, lambda: tarfile.open(file_path, "r:*").extractall(path=temp_dir))
                else:
                    print(f"Unsupported archive format: {filename}")
                    return
            except Exception as e:
                print(f"Failed to extract {filename}: {e}")
                return

            # List files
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
                skip_exts = {
                    '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg',
                    '.woff', '.woff2', '.ttf', '.eot', '.node',
                    '.zip', '.tar', '.gz', '.pdf', '.md', '.txt',
                    '.min.js', '.min.css', '.map'
                }
                
                if any(full_path.lower().endswith(ext) for ext in skip_exts):
                    continue
                
                # Double check minified by name convention if not caught by extension
                if ".min." in full_path:
                    continue
                    
                try:
                    # Read file
                    file_content = await loop.run_in_executor(None, self._read_file_sync, full_path)
                    
                    if not file_content:
                        continue
                        
                    # Scan
                    matches = await loop.run_in_executor(None, self.matcher.match, file_content, rel_path)
                    
                    if matches:
                        await self._report_findings(package_name, version, rel_path, matches, content=file_content)
                        
                except Exception as e:
                    pass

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
                if file.endswith(".tgz"):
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
                    "url": f"https://www.npmjs.com/package/{package_name}/v/{version}",
                    "source": "npm",
                    "organization_id": organization_id,
                    "context": match.get('context')
                }
                
                new_finding = await create_finding(session, finding_data)
                
                if new_finding:
                    print(f"!!! LEAK DETECTED !!!")
                    print(f"Source: npm - {package_name} {version}")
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
            
            try:
                await session.commit()
            except Exception as e:
                print(f"Failed to save findings to DB: {e}")
                await session.rollback()
