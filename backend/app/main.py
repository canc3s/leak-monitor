import asyncio
from fastapi import FastAPI
from contextlib import asynccontextmanager
from app.schemas.rule import Rule, Severity
from app.engine.matcher import RuleMatcher
from app.engine.matcher import RuleMatcher
from app.monitors.github_monitor import GitHubMonitor
from app.monitors.telegram_monitor import TelegramMonitor
from app.core.config import settings
from app.api.endpoints import findings, rules, control, config

from app.core.state import state

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize Database
    from app.db.session import engine, AsyncSessionLocal
    from app.db.base import Base
    from app.db import crud_rules
    from app.engine.loader import load_rules_from_toml
    # Import models so they are registered with Base
    from app.models.finding import FindingModel
    from app.models.config import GitHubConfigModel, TelegramConfigModel
    
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    # Load Rules from Gitleaks config
    # Load rules from DB
    async with AsyncSessionLocal() as session:
        # 1. Seed if empty
        db_rules = await crud_rules.get_rules(session, limit=1)
        if not db_rules:
            print("Seeding database with local gitleaks.toml...")
            local_rules, _ = load_rules_from_toml("gitleaks.toml")
            await crud_rules.sync_rules_from_list(session, local_rules, source="local")
        
        # 2. Load enabled rules for Matcher
        active_rules_models = await crud_rules.get_all_enabled_rules(session)
        # Convert to Pydantic for Matcher
        from app.schemas.rule import Rule
        active_rules = [Rule.from_orm(r) for r in active_rules_models]
        
    print(f"Loaded {len(active_rules)} active rules from Database.")
    matcher = RuleMatcher(active_rules)
    state.matcher = matcher
    
    # Initialize GitHub Monitor
    state.github_monitor = GitHubMonitor(
        config={
            "interval": 60,
            # Demo Configuration for Advanced Scanning
            "orgs": [], # Add orgs here e.g. ["google"]
            "repos": [], # Add repos here e.g. ["octocat/Hello-World"]
            "include_issue_comments": True,
            "include_pr_comments": True,
            "exclude_repos": []
        },
        matcher=matcher
    )
    
    # Initialize Telegram Monitor
    state.telegram_monitor = TelegramMonitor(
        config={
            "channels": [] # Leave empty to monitor ALL joined channels and groups
        },
        matcher=matcher
    )
    
    # Start Monitors in background tasks
    asyncio.create_task(state.github_monitor.start())
    asyncio.create_task(state.telegram_monitor.start())
    
    yield
    
    # Cleanup
    if state.github_monitor:
        await state.github_monitor.stop()
    if state.telegram_monitor:
        await state.telegram_monitor.stop()

app = FastAPI(title="Public Leak Monitoring Platform", lifespan=lifespan)

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For dev only
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    gh_status = "running" if state.github_monitor and state.github_monitor.running else "stopped"
    tg_status = "running" if state.telegram_monitor and state.telegram_monitor.running else "stopped"
    
    # Aggregate status for frontend compatibility
    overall_status = "running" if gh_status == "running" or tg_status == "running" else "stopped"
    
    return {
        "message": "Leak Monitor API is running", 
        "monitor_status": overall_status,
        "github_monitor": gh_status,
        "telegram_monitor": tg_status
    }


app.include_router(findings.router, prefix="/findings", tags=["findings"])
app.include_router(rules.router, prefix="/rules", tags=["rules"])
app.include_router(control.router, prefix="/control", tags=["control"])
app.include_router(config.router, prefix="/config", tags=["config"])
