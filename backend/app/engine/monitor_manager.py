import asyncio
from typing import Dict, Any, Optional
from app.core.state import state
from app.engine.matcher import RuleMatcher
from app.engine.organization_matcher import OrganizationMatcher
from app.engine.alert_manager import AlertManager
from app.monitors.github_monitor import GitHubMonitor
from app.monitors.gitlab_monitor import GitLabMonitor
from app.monitors.telegram_monitor import TelegramMonitor
from app.monitors.pypi_monitor import PyPIMonitor
from app.monitors.npm_monitor import NpmMonitor
from app.monitors.pastebin_monitor import PastebinMonitor
from app.db.session import AsyncSessionLocal
from app.db import crud_rules, crud_organization, crud_alert, crud_monitor

class MonitorManager:
    def __init__(self):
        self.monitors: Dict[str, Any] = {}
        self.matcher: Optional[RuleMatcher] = None
        self.organization_matcher: Optional[OrganizationMatcher] = None
        self.alert_manager: Optional[AlertManager] = None

    async def initialize(self):
        print("Initializing MonitorManager...")
        # 1. Load Core Components
        await self._load_rules()
        await self._load_organizations()
        await self._load_rules()
        await self._load_organizations()
        await self._load_alerts()
        await self._load_configs()
        
        # 2. Initialize Monitors
        self._init_monitors()
        
        # 3. Restore State (Start monitors that were running)
        await self._restore_monitor_states()
        print("MonitorManager initialized.")

    async def _load_rules(self):
        async with AsyncSessionLocal() as session:
            # Seed if empty
            db_rules = await crud_rules.get_rules(session, limit=1)
            if not db_rules:
                print("Seeding database with local gitleaks.toml...")
                from app.engine.loader import load_rules_from_toml
                local_rules, _ = load_rules_from_toml("gitleaks.toml")
                await crud_rules.sync_rules_from_list(session, local_rules, source="local")
            
            active_rules_models = await crud_rules.get_all_enabled_rules(session)
            from app.schemas.rule import Rule
            active_rules = [Rule.from_orm(r) for r in active_rules_models]
            self.matcher = RuleMatcher(active_rules)
            await self.matcher.load_global_allowlists(session)
            state.matcher = self.matcher # Expose to state for monitors
            
            # Extract unique keywords from all active rules for search monitors
            all_keywords = set()
            for rule in active_rules:
                if rule.keywords:
                    all_keywords.update(rule.keywords)
            self.rule_keywords = list(all_keywords) if all_keywords else ["password", "secret", "key", "token"]
            
            print(f"Loaded {len(active_rules)} active rules with {len(self.rule_keywords)} unique keywords.")

    async def _load_organizations(self):
        async with AsyncSessionLocal() as session:
            org_models = await crud_organization.get_organizations(session, limit=1000)
            from app.schemas.organization import Organization
            orgs = [Organization.from_orm(o) for o in org_models]
            self.organization_matcher = OrganizationMatcher(orgs)
            state.organization_matcher = self.organization_matcher # Expose to state
            print(f"Loaded {len(orgs)} organizations.")

    async def _load_alerts(self):
        self.alert_manager = AlertManager()
        async with AsyncSessionLocal() as session:
            alerts = await crud_alert.get_enabled_alerts(session)
            self.alert_manager.set_alerts(alerts)
            state.alert_manager = self.alert_manager # Expose to state
            state.alert_manager = self.alert_manager # Expose to state
            print(f"Loaded {len(alerts)} active alerts.")

    async def _load_configs(self):
        from app.db import crud_config
        async with AsyncSessionLocal() as session:
            # GitLab
            gl_settings = await crud_config.get_gitlab_settings(session)
            gl_tokens = await crud_config.get_active_gitlab_tokens(session)
            
            from app.core.config import settings
            
            self.gitlab_config = {
                "interval": settings.MONITOR_INTERVAL_GITLAB,
                "url": gl_settings.url if gl_settings else "https://gitlab.com",
                "tokens": [t.token for t in gl_tokens]
            }

    def _init_monitors(self):
        from app.core.config import settings
        
        # Get keywords from rules (loaded in _load_rules)
        keywords = getattr(self, 'rule_keywords', ["password", "secret", "key", "token"])
        
        # Initialize monitors with the matcher
        self.monitors['github'] = GitHubMonitor(
            config={
                "interval": settings.MONITOR_INTERVAL_GITHUB,
                "keywords": keywords,
                "orgs": [], 
                "repos": [],
                "include_issue_comments": True,
                "include_pr_comments": True,
                "exclude_repos": []
            },
            matcher=self.matcher
        )
        
        # Load GitLab Config
        gitlab_config = {"interval": settings.MONITOR_INTERVAL_GITLAB, "url": "https://gitlab.com"}
        # We need to load from DB synchronously or pre-load in initialize.
        # Since _init_monitors is sync, we'll rely on a pre-loaded config or just default.
        # Better: Load it in initialize and pass it here, or make _init_monitors async (refactor).
        # For now, let's keep it simple: MonitorManager.initialize is async, so we can load it there.
        
        self.monitors['gitlab'] = GitLabMonitor(
            config=self.gitlab_config if hasattr(self, 'gitlab_config') else gitlab_config,
            matcher=self.matcher
        )
        self.monitors['telegram'] = TelegramMonitor(config={"channels": []}, matcher=self.matcher)
        self.monitors['pypi'] = PyPIMonitor(config={"interval": settings.MONITOR_INTERVAL_PYPI}, matcher=self.matcher)
        self.monitors['npm'] = NpmMonitor(config={"interval": settings.MONITOR_INTERVAL_NPM}, matcher=self.matcher)
        self.monitors['pastebin'] = PastebinMonitor(config={"interval": settings.MONITOR_INTERVAL_PASTEBIN}, matcher=self.matcher)

    async def _restore_monitor_states(self):
        async with AsyncSessionLocal() as session:
            for name, monitor in self.monitors.items():
                status = await crud_monitor.get_monitor_status(session, name)
                if status and status.is_running:
                    asyncio.create_task(monitor.start())
                elif not status: # Default to running on first run
                    asyncio.create_task(monitor.start())

    async def start_monitor(self, name: str):
        if name in self.monitors:
            if not self.monitors[name].running:
                asyncio.create_task(self.monitors[name].start())

    async def stop_monitor(self, name: str):
        if name in self.monitors:
            await self.monitors[name].stop()

    async def stop_all(self):
        for monitor in self.monitors.values():
            await monitor.stop()

    def get_status(self) -> Dict[str, str]:
        return {name: ("running" if m.running else "stopped") for name, m in self.monitors.items()}
