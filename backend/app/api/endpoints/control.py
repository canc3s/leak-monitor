from fastapi import APIRouter, HTTPException
from app.core.state import state
import asyncio

router = APIRouter()

@router.post("/{monitor_name}/{action}")
async def control_monitor(monitor_name: str, action: str):
    monitor = None
    if monitor_name == "github":
        monitor = state.github_monitor
    elif monitor_name == "telegram":
        monitor = state.telegram_monitor
    else:
        raise HTTPException(status_code=404, detail="Monitor not found")
    
    if not monitor:
        raise HTTPException(status_code=503, detail="Monitor not initialized")

    if action == "start":
        if monitor.running:
            return {"message": f"{monitor_name} monitor is already running"}
        asyncio.create_task(monitor.start())
        return {"message": f"{monitor_name} monitor started"}
    
    elif action == "stop":
        if not monitor.running:
            return {"message": f"{monitor_name} monitor is already stopped"}
        await monitor.stop()
        return {"message": f"{monitor_name} monitor stopped"}
    
    else:
        raise HTTPException(status_code=400, detail="Invalid action. Use 'start' or 'stop'")
