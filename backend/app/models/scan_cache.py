from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.sql import func
from app.db.base import Base

class ScanCacheModel(Base):
    __tablename__ = "scan_cache"

    id = Column(Integer, primary_key=True, autoincrement=True)
    url_hash = Column(String(64), nullable=False, default="", index=True)
    source = Column(String(50), nullable=False, default="github", index=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    expires_at = Column(DateTime, nullable=False, server_default=func.now(), index=True)
