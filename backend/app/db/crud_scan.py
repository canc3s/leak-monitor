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

# --- Scan Cache (URL Deduplication) ---
import hashlib
from datetime import datetime, timedelta
from app.models.scan_cache import ScanCacheModel

async def is_url_cached(session: AsyncSession, url: str, source: str = "github") -> bool:
    """Check if URL is in cache and not expired."""
    url_hash = hashlib.md5(url.encode()).hexdigest()
    stmt = select(ScanCacheModel).where(
        ScanCacheModel.url_hash == url_hash,
        ScanCacheModel.source == source,
        ScanCacheModel.expires_at > datetime.utcnow()
    )
    result = await session.execute(stmt)
    return result.scalar_one_or_none() is not None

async def cache_url(session: AsyncSession, url: str, source: str = "github", ttl_hours: int = 24):
    """Add URL to cache with TTL."""
    url_hash = hashlib.md5(url.encode()).hexdigest()
    expires_at = datetime.utcnow() + timedelta(hours=ttl_hours)
    
    # Upsert
    existing = await session.execute(
        select(ScanCacheModel).where(
            ScanCacheModel.url_hash == url_hash,
            ScanCacheModel.source == source
        )
    )
    existing_record = existing.scalar_one_or_none()
    
    if existing_record:
        existing_record.expires_at = expires_at
    else:
        cache_entry = ScanCacheModel(
            url_hash=url_hash,
            source=source,
            expires_at=expires_at
        )
        session.add(cache_entry)
    
    await session.commit()

async def cleanup_expired_cache(session: AsyncSession):
    """Remove expired cache entries."""
    from sqlalchemy import delete
    stmt = delete(ScanCacheModel).where(ScanCacheModel.expires_at < datetime.utcnow())
    await session.execute(stmt)
    await session.commit()
