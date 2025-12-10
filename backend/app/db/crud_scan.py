from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.scan_history import ScanHistoryModel
import time

async def get_scan_history(session: AsyncSession, package_name: str, version: str, source: str):
    stmt = select(ScanHistoryModel).where(
        ScanHistoryModel.package_name == package_name,
        ScanHistoryModel.version == version,
        ScanHistoryModel.source == source
    )
    result = await session.execute(stmt)
    return result.scalar_one_or_none()

async def create_scan_history(session: AsyncSession, package_name: str, version: str, source: str, status: str = "scanned"):
    # Check if exists first
    existing = await get_scan_history(session, package_name, version, source)
    if existing:
        return existing

    scan = ScanHistoryModel(
        package_name=package_name,
        version=version,
        source=source,
        status=status,
        timestamp=time.time()
    )
    session.add(scan)
    await session.commit()
    await session.refresh(scan)
    return scan

async def get_recent_scans(session: AsyncSession, limit: int = 10):
    stmt = select(ScanHistoryModel).order_by(ScanHistoryModel.timestamp.desc()).limit(limit)
    result = await session.execute(stmt)
    return result.scalars().all()

async def search_scan_history(session: AsyncSession, query: str, limit: int = 10):
    stmt = select(ScanHistoryModel).where(
        ScanHistoryModel.package_name.ilike(f"%{query}%")
    ).order_by(ScanHistoryModel.timestamp.desc()).limit(limit)
    result = await session.execute(stmt)
    return result.scalars().all()
