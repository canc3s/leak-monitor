from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from pydantic import BaseModel
from app.db.session import get_db
from app.db import crud_scan

router = APIRouter()

class ScanHistorySchema(BaseModel):
    id: int
    package_name: str
    version: str
    source: str
    status: str
    timestamp: float

    class Config:
        from_attributes = True

@router.get("/recent", response_model=List[ScanHistorySchema])
async def read_recent_history(limit: int = 10, db: AsyncSession = Depends(get_db)):
    return await crud_scan.get_recent_scans(db, limit=limit)

@router.get("/search", response_model=List[ScanHistorySchema])
async def search_history(q: str, limit: int = 10, db: AsyncSession = Depends(get_db)):
    return await crud_scan.search_scan_history(db, query=q, limit=limit)
