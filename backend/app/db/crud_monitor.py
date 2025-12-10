from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.monitor_status import MonitorStatusModel

async def get_monitor_status(session: AsyncSession, monitor_name: str):
    stmt = select(MonitorStatusModel).where(MonitorStatusModel.monitor_name == monitor_name)
    result = await session.execute(stmt)
    return result.scalar_one_or_none()

async def update_monitor_status(session: AsyncSession, monitor_name: str, is_running: bool):
    status = await get_monitor_status(session, monitor_name)
    if not status:
        status = MonitorStatusModel(monitor_name=monitor_name, is_running=is_running)
        session.add(status)
    else:
        status.is_running = is_running
    
    await session.commit()
    await session.refresh(status)
    return status
