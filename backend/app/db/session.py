from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
import pymysql
pymysql.install_as_MySQLdb()
from app.core.config import settings

# Connection pool settings to prevent "Lost connection" errors
engine = create_async_engine(
    settings.DATABASE_URL, 
    echo=False,
    pool_pre_ping=True,       # Check connection liveness before using
    pool_recycle=1800,        # Recycle connections after 30 minutes
    pool_size=10,             # Keep 10 connections in pool
    max_overflow=20,          # Allow up to 20 temporary connections
    pool_timeout=30           # Wait up to 30 seconds for available connection
)
AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
