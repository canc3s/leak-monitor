from fastapi import APIRouter, HTTPException
from app.core.state import state
import asyncio

router = APIRouter()

@router.post("/{monitor_name}/{action}")
async def control_monitor(monitor_name: str, action: str):
    if not state.monitor_manager:
        raise HTTPException(status_code=503, detail="Monitor Manager not initialized")

    if action == "start":
        await state.monitor_manager.start_monitor(monitor_name)
        
        # Update DB
        from app.db.session import AsyncSessionLocal
        from app.db.crud_monitor import update_monitor_status
        async with AsyncSessionLocal() as session:
            await update_monitor_status(session, monitor_name, True)
            
        return {"message": f"{monitor_name} monitor started"}
    
    elif action == "stop":
        await state.monitor_manager.stop_monitor(monitor_name)
        
        # Update DB
        from app.db.session import AsyncSessionLocal
        from app.db.crud_monitor import update_monitor_status
        async with AsyncSessionLocal() as session:
            await update_monitor_status(session, monitor_name, False)
            
        return {"message": f"{monitor_name} monitor stopped"}
    
    else:
        raise HTTPException(status_code=400, detail="Invalid action. Use 'start' or 'stop'")
