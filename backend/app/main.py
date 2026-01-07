import asyncio
from fastapi import FastAPI
from contextlib import asynccontextmanager
from app.api.endpoints import findings, rules, control, config, history, organizations, alerts, maintenance, allowlists, validators
from app.core.state import state

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize Database
    from app.db.session import engine
    from app.db.base import Base
    
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    # Initialize Monitor Manager (Background)
    from app.engine.monitor_manager import MonitorManager
    state.monitor_manager = MonitorManager()
    
    # Start initialization in background to not block API startup
    asyncio.create_task(state.monitor_manager.initialize())
    
    yield
    
    # Cleanup
    if state.monitor_manager:
        await state.monitor_manager.stop_all()

app = FastAPI(title="Public Leak Monitoring Platform", lifespan=lifespan)

import pymysql
pymysql.install_as_MySQLdb()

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
    monitor_status = state.monitor_manager.get_status() if state.monitor_manager else {}
    
    gh_status = monitor_status.get("github", "stopped")
    gl_status = monitor_status.get("gitlab", "stopped")
    tg_status = monitor_status.get("telegram", "stopped")
    pypi_status = monitor_status.get("pypi", "stopped")
    npm_status = monitor_status.get("npm", "stopped")
    pastebin_status = monitor_status.get("pastebin", "stopped")
    
    # Aggregate status for frontend compatibility
    overall_status = "running" if "running" in monitor_status.values() else "stopped"
    
    return {
        "message": "Leak Monitor API is running", 
        "monitor_status": overall_status,
        "github_monitor": gh_status,
        "gitlab_monitor": gl_status,
        "telegram_monitor": tg_status,
        "pypi_monitor": pypi_status,
        "npm_monitor": npm_status,
        "pastebin_monitor": pastebin_status
    }

@app.get("/api/")
@app.get("/api")
async def read_api_root():
    return read_root()


app.include_router(findings.router, prefix="/api/findings", tags=["findings"])
app.include_router(rules.router, prefix="/api/rules", tags=["rules"])
app.include_router(control.router, prefix="/api/control", tags=["control"])
app.include_router(config.router, prefix="/api/config", tags=["config"])
app.include_router(history.router, prefix="/api/history", tags=["history"])
app.include_router(organizations.router, prefix="/api/organizations", tags=["organizations"])
app.include_router(alerts.router, prefix="/api/alerts", tags=["alerts"])
app.include_router(maintenance.router, prefix="/api/maintenance", tags=["maintenance"])
app.include_router(allowlists.router, prefix="/api/allowlists", tags=["allowlists"])
app.include_router(validators.router, prefix="/api/validators", tags=["validators"])

# Trigger reload (GitHub Monitor fixes: cache cleanup, token sync, gist filter)
